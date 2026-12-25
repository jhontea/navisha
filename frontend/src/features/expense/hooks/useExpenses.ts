"use client"

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"
import { expenseApi } from "../api"
import type {
  CreateExpenseInput,
  Expense,
  ExpenseListResponse,
  ExpenseSummary,
  UpdateExpenseInput,
} from "../types"
import { tripOverviewKey, type TripOverviewResponse } from "@/features/trip/overview"
import { addToLoadedList } from "@/lib/listCache"
import { flashRow } from "@/lib/rowFlash"

const listKey = (tripId: string) => ["expenses", "list", tripId] as const
const summaryKey = (tripId: string) =>
  ["expenses", "summary", tripId] as const

export function useExpenses(tripId: string) {
  return useQuery({
    queryKey: listKey(tripId),
    queryFn: () => expenseApi.list(tripId),
    enabled: !!tripId,
  })
}

export function useExpenseSummary(tripId: string) {
  return useQuery({
    queryKey: summaryKey(tripId),
    queryFn: () => expenseApi.summary(tripId),
    enabled: !!tripId,
    staleTime: 5 * 60 * 1000,
  })
}

function invalidateAll(qc: ReturnType<typeof useQueryClient>, tripId: string) {
  qc.invalidateQueries({ queryKey: listKey(tripId), refetchType: "none" })
  qc.invalidateQueries({ queryKey: summaryKey(tripId), refetchType: "none" })
  qc.invalidateQueries({ queryKey: tripOverviewKey(tripId), refetchType: "none" })
}

export function useCreateExpense(tripId: string) {
  const qc = useQueryClient()
  return useMutation({
    meta: { handlesError: true }, // ExpenseForm shows the error inline
    mutationFn: (input: CreateExpenseInput) =>
      expenseApi.create(tripId, input),
    onSuccess: (created) => {
      // ExpenseSection lights the row: not while "Save & add another" keeps the sheet open.
      // Budget reads these. One never loaded can't take the patch, and a GET in flight may answer from before this save.
      const unsure = [listKey(tripId), summaryKey(tripId), tripOverviewKey(tripId)].filter((queryKey) => {
        const state = qc.getQueryState(queryKey)
        return state && (state.data === undefined || state.fetchStatus !== "idle")
      })
      // A list that never loaded stays empty (not "[created]", one of many); the refetch below fills it.
      qc.setQueryData<ExpenseListResponse>(listKey(tripId), (current) => addToLoadedList(current, (items) => [created, ...items]))
      updateExpenseSummaries(qc, tripId, undefined, created)
      invalidateAll(qc, tripId)
      for (const queryKey of unsure) {
        // A refetch would join a GET running on a query without data, so cancel it first.
        // The cancel keeps the patch above (setQueryData during a fetch updates what it reverts to).
        // Only shown queries reload now; the others load when their screen opens.
        void qc.cancelQueries({ queryKey })
        void qc.refetchQueries({ queryKey, type: "active" })
      }
    },
  })
}

export function useUpdateExpense(id: string, tripId: string) {
  const qc = useQueryClient()
  return useMutation({
    meta: { handlesError: true }, // ExpenseForm shows the error inline
    mutationFn: (input: UpdateExpenseInput) => expenseApi.update(id, input),
    onSuccess: (updated) => {
      flashRow(updated.id)
      const previous = qc.getQueryData<ExpenseListResponse>(listKey(tripId))?.items.find((item) => item.id === updated.id)
      qc.setQueryData<ExpenseListResponse>(listKey(tripId), (current) =>
        current ? { items: current.items.map((item) => item.id === updated.id ? updated : item) } : current,
      )
      updateExpenseSummaries(qc, tripId, previous, updated)
      invalidateAll(qc, tripId)
    },
  })
}

export function useDeleteExpense(tripId: string) {
  const qc = useQueryClient()
  return useMutation({
    meta: { handlesError: true }, // scheduleDelete (lib/pendingDeletes) toasts its own message
    mutationFn: (id: string) => expenseApi.delete(id),
    onSuccess: (_, deletedId) => {
      const previous = qc.getQueryData<ExpenseListResponse>(listKey(tripId))?.items.find((item) => item.id === deletedId)
      qc.setQueryData<ExpenseListResponse>(listKey(tripId), (current) =>
        current ? { items: current.items.filter((item) => item.id !== deletedId) } : current,
      )
      updateExpenseSummaries(qc, tripId, previous, undefined)
      invalidateAll(qc, tripId)
    },
  })
}

function patchSummary(summary: ExpenseSummary, previous?: Expense, next?: Expense): ExpenseSummary {
  const totals = new Map(summary.by_category.map((item) => [item.category, item.total]))
  if (previous) totals.set(previous.category, Math.max(0, (totals.get(previous.category) ?? 0) - previous.converted_amount))
  if (next) totals.set(next.category, (totals.get(next.category) ?? 0) + next.converted_amount)
  return {
    ...summary,
    total_base: Math.max(0, summary.total_base - (previous?.converted_amount ?? 0) + (next?.converted_amount ?? 0)),
    by_category: Array.from(totals, ([category, total]) => ({ category, total })).filter((item) => item.total > 0),
  }
}

function updateExpenseSummaries(
  qc: ReturnType<typeof useQueryClient>,
  tripId: string,
  previous?: Expense,
  next?: Expense,
) {
  qc.setQueryData<ExpenseSummary>(summaryKey(tripId), (current) =>
    current ? patchSummary(current, previous, next) : current,
  )
  qc.setQueryData<TripOverviewResponse>(tripOverviewKey(tripId), (current) =>
    current
      ? { ...current, expense_summary: patchSummary(current.expense_summary, previous, next) }
      : current,
  )
}
