import { QueryClient, QueryClientProvider, QueryObserver, type QueryKey } from "@tanstack/react-query"
import { renderToStaticMarkup } from "react-dom/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { expenseApi } from "../api"
import type { CreateExpenseInput, Expense, ExpenseListResponse, ExpenseSummary } from "../types"
import { useCreateExpense } from "./useExpenses"
import { tripOverviewApi, tripOverviewQuery, type TripOverviewResponse } from "@/features/trip/overview"

vi.mock("../api", () => ({ expenseApi: { list: vi.fn(), summary: vi.fn(), create: vi.fn() } }))
vi.mock("@/lib/rowFlash", () => ({ flashRow: vi.fn() }))

const expense = (id: string, amount = 10) => ({ id, category: "food", converted_amount: amount }) as Expense
const summary = (total: number) => ({ total_base: total, by_category: [{ category: "food", total }] }) as ExpenseSummary
const listKey = ["expenses", "list", "t1"]
const summaryKey = ["expenses", "summary", "t1"]
const overviewKey = ["trips", "overview", "t1"]

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((r) => (resolve = r))
  return { promise, resolve }
}

let qc: QueryClient
const fetchList = () => qc.fetchQuery({ queryKey: listKey, queryFn: () => expenseApi.list("t1") }).catch(() => {})
const fetchSummary = () => qc.fetchQuery({ queryKey: summaryKey, queryFn: () => expenseApi.summary("t1") }).catch(() => {})

// A screen showing the query (Budget, the trip shell): only shown queries are refetched at once, others load when opened.
const show = (queryKey: QueryKey, queryFn: () => Promise<unknown>) => new QueryObserver(qc, { queryKey, queryFn }).subscribe(() => {})

function create(created: Expense) {
  vi.mocked(expenseApi.create).mockResolvedValueOnce(created)
  let mutation!: ReturnType<typeof useCreateExpense>
  function Form() {
    mutation = useCreateExpense("t1")
    return null
  }
  renderToStaticMarkup(<QueryClientProvider client={qc}><Form /></QueryClientProvider>)
  return mutation.mutateAsync({} as CreateExpenseInput)
}

beforeEach(() => {
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  vi.mocked(expenseApi.list).mockReset()
  vi.mocked(expenseApi.summary).mockReset()
  vi.restoreAllMocks()
})

describe("useCreateExpense", () => {
  it("reloads a list that failed to load, instead of showing only the new expense", async () => {
    vi.mocked(expenseApi.list).mockRejectedValueOnce(new Error("500")).mockResolvedValueOnce({ items: [expense("new"), expense("a"), expense("b")] })
    const shown = show(listKey, () => expenseApi.list("t1"))
    await vi.waitFor(() => expect(qc.getQueryState(listKey)?.status).toBe("error"))
    qc.setQueryData(summaryKey, summary(20))

    await create(expense("new"))

    await vi.waitFor(() => expect(qc.getQueryData<ExpenseListResponse>(listKey)?.items.map((e) => e.id)).toEqual(["new", "a", "b"]))
    expect(qc.getQueryData(summaryKey)).toEqual(summary(30))
    expect(expenseApi.summary).not.toHaveBeenCalled()
    shown()
  })

  it.each([
    ["without data", undefined],
    ["with older data", { items: [expense("a")] }],
  ])("does not let a list GET answered before the save (%s) drop the new expense", async (_, older) => {
    const first = deferred<ExpenseListResponse>()
    vi.mocked(expenseApi.list).mockReturnValueOnce(first.promise).mockResolvedValueOnce({ items: [expense("new"), expense("a")] })
    if (older) qc.setQueryData(listKey, older)
    const running = fetchList()
    const shown = show(listKey, () => expenseApi.list("t1"))

    await create(expense("new"))
    first.resolve({ items: [expense("a")] })
    await running

    await vi.waitFor(() => expect(qc.getQueryData<ExpenseListResponse>(listKey)?.items.map((e) => e.id)).toEqual(["new", "a"]))
    expect(expenseApi.list).toHaveBeenCalledTimes(2)
    shown()
  })

  it("does not let a summary or overview GET answered before the save undo the new total", async () => {
    qc.setQueryData(listKey, { items: [expense("a", 20)] })
    qc.setQueryData(summaryKey, summary(20))
    const oldSummary = deferred<ExpenseSummary>()
    vi.mocked(expenseApi.summary).mockReturnValueOnce(oldSummary.promise).mockResolvedValueOnce(summary(30))
    const oldOverview = deferred<TripOverviewResponse>()
    const overviewApi = vi.spyOn(tripOverviewApi, "get")
      .mockReturnValueOnce(oldOverview.promise)
      .mockResolvedValueOnce({ expense_summary: summary(30) } as TripOverviewResponse)
    const running = [fetchSummary(), qc.fetchQuery(tripOverviewQuery("t1")).catch(() => {})]
    const shownOverview = new QueryObserver(qc, tripOverviewQuery("t1")).subscribe(() => {})
    const shownSummary = show(summaryKey, () => expenseApi.summary("t1"))

    await create(expense("new"))
    expect(qc.getQueryData(summaryKey)).toEqual(summary(30))
    oldSummary.resolve(summary(20))
    oldOverview.resolve({ expense_summary: summary(20) } as TripOverviewResponse)
    await Promise.all(running)

    await vi.waitFor(() => expect(overviewApi).toHaveBeenCalledTimes(2))
    await vi.waitFor(() => expect(qc.getQueryState(summaryKey)?.fetchStatus).toBe("idle"))
    expect(qc.getQueryData(summaryKey)).toEqual(summary(30))
    expect(expenseApi.summary).toHaveBeenCalledTimes(2)
    shownOverview()
    shownSummary()
  })

  it("asks nothing more when everything is loaded, and counts the new expense once", async () => {
    qc.setQueryData(listKey, { items: [expense("a", 20)] })
    qc.setQueryData(summaryKey, summary(20))
    qc.setQueryData(overviewKey, { expense_summary: summary(20) })

    await create(expense("new"))

    expect(qc.getQueryData<ExpenseListResponse>(listKey)?.items.map((e) => e.id)).toEqual(["new", "a"])
    expect(qc.getQueryData(summaryKey)).toEqual(summary(30))
    expect(qc.getQueryData(overviewKey)).toEqual({ expense_summary: summary(30) })
    expect(expenseApi.list).not.toHaveBeenCalled()
    expect(expenseApi.summary).not.toHaveBeenCalled()
  })
})
