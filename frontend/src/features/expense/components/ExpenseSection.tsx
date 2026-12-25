"use client"

import { useRef, useState } from "react"
import { AnimatePresence } from "motion/react"
import { ChevronDown, MoreHorizontal, Pencil, Trash2 } from "lucide-react"

import { Chip } from "@/components/Chip"
import { Collapse } from "@/components/Collapse"
import { EmptyState } from "@/components/EmptyState"
import { LoadError } from "@/components/LoadError"
import { MoneyText } from "@/components/MoneyText"
import { NativeSelect } from "@/components/NativeSelect"
import { ResponsiveSheet } from "@/components/ResponsiveSheet"
import { Sticker } from "@/components/Sticker"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { defaultTripDate } from "@/lib/calendar"
import { lazyPreload } from "@/lib/lazyPreload"
import { formatMoney } from "@/lib/money"
import { scheduleDelete, usePendingDeletes } from "@/lib/pendingDeletes"
import { flashRow } from "@/lib/rowFlash"
import { usePrefetchOnIdle } from "@/lib/usePrefetchOnIdle"
import { cn } from "@/lib/utils"
import { categoryRank, getCategoryColor } from "../categoryColors"
import { useCreateExpense, useDeleteExpense, useExpenses, useUpdateExpense } from "../hooks/useExpenses"
import { isCategoryTitle, lastUsedCurrency } from "../lib/expenseForm"
import type { CreateExpenseInput, Expense } from "../types"
import { ExpenseRowsSkeleton } from "./BudgetSkeleton"

const ExpenseForm = lazyPreload(
  () => import("./ExpenseForm").then((module) => module.ExpenseForm),
  () => <div className="h-64 animate-pulse rounded-xl bg-skeleton" />,
)

export type ExpenseSheet = { mode: "add" } | { mode: "edit"; expense: Expense } | null

// date-* keep the per-date grouping; amount-* / category-* flatten into a single list.
type SortMode = "date-desc" | "date-asc" | "amount-desc" | "amount-asc" | "category-asc"

const SORT_OPTIONS: { value: SortMode; label: string }[] = [
  { value: "date-desc", label: "Newest" },
  { value: "date-asc", label: "Oldest" },
  { value: "amount-desc", label: "Highest" },
  { value: "amount-asc", label: "Lowest" },
  { value: "category-asc", label: "Category" },
]

function formatShortDate(dateStr: string): string {
  if (!dateStr) return ""
  return new Date(dateStr + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" })
}

function formatGroupDate(dateStr: string): string {
  if (!dateStr) return "Unknown date"
  const d = new Date(dateStr + "T00:00:00")
  // Guard against zero/invalid dates (e.g. old expenses before migration)
  if (isNaN(d.getTime()) || d.getFullYear() < 2000) return "Unknown date"
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const yesterday = new Date(today)
  yesterday.setDate(today.getDate() - 1)
  if (d.getTime() === today.getTime()) return "Today"
  if (d.getTime() === yesterday.getTime()) return "Yesterday"
  return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })
}

interface Props {
  tripId: string
  tripBaseCurrency: string
  tripStartDate?: string
  tripEndDate?: string
  /** Only this day's expenses; null shows all, by date. */
  day: string | null
  onDayChange: (day: string | null) => void
  sheet: ExpenseSheet
  onSheetChange: (sheet: ExpenseSheet) => void
}

/** Expense list with category filter and sort; add and edit open in a sheet. */
export function ExpenseSection({
  tripId,
  tripBaseCurrency,
  tripStartDate,
  tripEndDate,
  day,
  onDayChange,
  sheet,
  onSheetChange: setSheet,
}: Props) {
  usePrefetchOnIdle(ExpenseForm.preload)
  const { data, isLoading, isError, isFetching, refetch } = useExpenses(tripId)
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set())
  const [pickedSort, setPickedSort] = useState<SortMode | null>(null)
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null)

  const createMut = useCreateExpense(tripId)
  const updateMut = useUpdateExpense(sheet?.mode === "edit" ? sheet.expense.id : "", tripId)
  const deleteMut = useDeleteExpense(tripId)

  const pendingDeletes = usePendingDeletes()
  const tripItems = (data?.items ?? []).filter((e) => !pendingDeletes.has(e.id))
  const allItems = day ? tripItems.filter((e) => e.expense_date === day) : tripItems
  const presentCategories = Array.from(new Set(allItems.map((e) => e.category as string))).sort(
    (a, b) => categoryRank(a) - categoryRank(b),
  )
  const activeFilter = categoryFilter && presentCategories.includes(categoryFilter) ? categoryFilter : null
  const items = activeFilter ? allItems.filter((e) => e.category === activeFilter) : allItems
  // One day has nothing to sort by date.
  const sortOptions = day ? SORT_OPTIONS.filter((o) => !o.value.startsWith("date")) : SORT_OPTIONS
  const sortMode = sortOptions.find((o) => o.value === pickedSort)?.value ?? sortOptions[0].value
  const isDateSort = sortMode === "date-desc" || sortMode === "date-asc"
  const total = items.reduce((sum, e) => sum + e.converted_amount, 0)

  // A saved expense of another day would not be in this list: show its day.
  const followSaved = (saved: Expense) => {
    if (day && saved.expense_date !== day) onDayChange(saved.expense_date)
  }

  // "Save & add another": a line under the sheet title, and the rows light up once the sheet closes
  // (flashRow scrolls the page, which must not jump behind an open sheet).
  const [savedNote, setSavedNote] = useState<string | null>(null)
  const savedIds = useRef<string[]>([])
  // Bumped on every close, so a save that ends after the sheet closed leaves nothing for the next opening.
  const sheetSession = useRef(0)
  const closeSheet = () => {
    sheetSession.current++
    setSheet(null)
    setSavedNote(null)
    savedIds.current.forEach((id) => flashRow(id))
    savedIds.current = []
  }
  const createExpense = async (input: CreateExpenseInput) => {
    const session = sheetSession.current
    try {
      const saved = await createMut.mutateAsync(input)
      followSaved(saved)
      return { saved, open: session === sheetSession.current }
    } catch (err) {
      setSavedNote(null) // not read out together with the error
      throw err
    }
  }

  const grouped: { date: string; expenses: Expense[] }[] = []
  if (isDateSort) {
    for (const e of items) {
      const group = grouped.find((g) => g.date === e.expense_date)
      if (group) group.expenses.push(e)
      else grouped.push({ date: e.expense_date, expenses: [e] })
    }
    grouped.sort((a, b) => (sortMode === "date-asc" ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)))
  }

  // converted_amount is normalised to the base currency, so amounts compare across currencies.
  const flatSorted = isDateSort
    ? []
    : [...items].sort((a, b) => {
        if (sortMode === "amount-desc") return b.converted_amount - a.converted_amount
        if (sortMode === "amount-asc") return a.converted_amount - b.converted_amount
        return categoryRank(a.category) - categoryRank(b.category) || a.title.localeCompare(b.title)
      })

  const toggleGroup = (date: string) =>
    setCollapsedGroups((prev) => {
      const next = new Set(prev)
      if (next.has(date)) next.delete(date)
      else next.add(date)
      return next
    })

  function renderRow(e: Expense) {
    const cfg = getCategoryColor(e.category)
    const sameCurrency = e.currency === e.base_currency
    const meta = [!isCategoryTitle(e.title, e.category) && cfg.label, !isDateSort && !day ? formatShortDate(e.expense_date) : null, e.note || null]
      .filter(Boolean)
      .join(" · ")

    return (
      <Collapse key={e.id} as="li" rowId={e.id}>
        <div className="flex items-center gap-2 border-t py-2 md:gap-3">
          <Sticker name={cfg.sticker} />
          <div className="min-w-0 flex-1 wrap-anywhere">
            <h3 className="line-clamp-3 text-sm tracking-tight text-foreground md:text-base">{e.title}</h3>
            <p className="line-clamp-2 text-xs text-muted-foreground md:text-sm">{meta}</p>
          </div>
          <div className="shrink-0 text-right">
            <MoneyText amount={e.amount} currency={e.currency} className="block text-sm font-extrabold text-foreground md:text-base" />
            {!sameCurrency && (
              <span className="block text-xs text-muted-foreground">
                ≈ <MoneyText amount={e.converted_amount} currency={e.base_currency} />
              </span>
            )}
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger aria-label={`${e.title} options`} className={buttonVariants({ variant: "ghost", size: "icon", className: "-mr-3" })}>
              <MoreHorizontal aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuItem onClick={() => setSheet({ mode: "edit", expense: e })}>
                <Pencil aria-hidden="true" />
                Edit expense
              </DropdownMenuItem>
              <DropdownMenuItem
                variant="destructive"
                onClick={() =>
                  scheduleDelete({
                    id: e.id,
                    message: "Expense deleted.",
                    errorMessage: "Couldn’t delete this expense. It’s back in the list.",
                    commit: () => deleteMut.mutateAsync(e.id),
                  })
                }
              >
                <Trash2 aria-hidden="true" />
                Delete expense
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </Collapse>
    )
  }

  return (
    <Card render={<section aria-labelledby="expenses-heading" />} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 id="expenses-heading" className="font-display text-xl font-extrabold text-foreground">
          Expenses {day && <span className="font-bold text-muted-foreground">{formatShortDate(day)}</span>}
        </h2>
        {day ? (
          <MoneyText amount={total} currency={tripBaseCurrency} className="text-xl font-extrabold tracking-tight text-primary" />
        ) : (
          allItems.length > 0 && (
            <p className="text-xs text-muted-foreground md:text-sm">
              {allItems.length} {allItems.length === 1 ? "expense" : "expenses"}
            </p>
          )
        )}
      </div>

      {(presentCategories.length > 1 || allItems.length > 1) && (
        <div className="flex flex-wrap items-start justify-between gap-2">
          {presentCategories.length > 1 && (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by category">
              {[null, ...presentCategories].map((category) => (
                <Chip key={category ?? "all"} pressed={activeFilter === category} onClick={() => setCategoryFilter(category)} className="px-3">
                  {category ? getCategoryColor(category).label : "All"}
                </Chip>
              ))}
            </div>
          )}
          {allItems.length > 1 && (
            <NativeSelect
              value={sortMode}
              onChange={(e) => setPickedSort(e.target.value as SortMode)}
              aria-label="Sort expenses"
              className="ml-auto min-h-11 w-auto rounded-full border-transparent bg-primary-soft py-0 pr-10 pl-3.5 text-sm font-extrabold text-primary-soft-foreground md:text-sm"
            >
              {sortOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </NativeSelect>
          )}
        </div>
      )}

      {isLoading && <ExpenseRowsSkeleton />}

      {isError && !data && <LoadError title="Couldn’t load your expenses" retrying={isFetching} onRetry={() => void refetch()} />}

      {/* Keyed by day and sort kind, so switching swaps lists without animating. */}
      {data && (
        <div key={day ?? (isDateSort ? "date" : "flat")}>
          <AnimatePresence initial={false}>
            {tripItems.length === 0 && (
              <Collapse key="empty">
                <EmptyState
                  illustration={<Sticker name="shopping" className="size-16 md:size-16" />}
                  size="sm"
                  title="No expenses yet"
                  description="Add what you spend on food, transport and activities to track your budget."
                />
              </Collapse>
            )}
            {day && tripItems.length > 0 && items.length === 0 && (
              <Collapse key="day-empty">
                <p role="status" className="text-sm text-muted-foreground">
                  No expenses for this day.
                </p>
              </Collapse>
            )}
            {grouped.map((group) => {
              const groupTotal = group.expenses.reduce((sum, e) => sum + e.converted_amount, 0)
              const baseCurrency = group.expenses[0]?.base_currency ?? tripBaseCurrency
              const isCollapsed = collapsedGroups.has(group.date)
              return (
                <Collapse key={group.date}>
                  {/* eslint-disable-next-line no-restricted-syntax -- collapsible date-group header row */}
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.date)}
                    aria-expanded={!isCollapsed}
                    className="flex min-h-11 w-full items-center justify-between gap-3 border-t text-sm font-extrabold text-foreground transition-colors hover:text-primary focus-visible:-outline-offset-3"
                  >
                    <span className="flex items-center gap-2">
                      <ChevronDown
                        className={cn("size-5 text-primary transition-[rotate] duration-150", isCollapsed && "-rotate-90")}
                        aria-hidden="true"
                      />
                      {formatGroupDate(group.date)}
                    </span>
                    <MoneyText amount={groupTotal} currency={baseCurrency} className="text-muted-foreground" />
                  </button>
                  {!isCollapsed && (
                    <ul className="pb-2">
                      <AnimatePresence initial={false}>{group.expenses.map(renderRow)}</AnimatePresence>
                    </ul>
                  )}
                </Collapse>
              )
            })}
            {!isDateSort && flatSorted.length > 0 && (
              <Collapse key="flat">
                <ul>
                  <AnimatePresence initial={false}>{flatSorted.map(renderRow)}</AnimatePresence>
                </ul>
              </Collapse>
            )}
          </AnimatePresence>
        </div>
      )}

      {day && tripItems.length > allItems.length && (
        <Button variant="soft" onClick={() => onDayChange(null)}>
          Show all {tripItems.length} expenses
        </Button>
      )}

      <ResponsiveSheet
        open={sheet !== null}
        onOpenChange={(open) => !open && closeSheet()}
        title={sheet?.mode === "edit" ? "Edit expense" : "Add expense"}
        description={sheet?.mode === "add" ? (savedNote ?? undefined) : undefined}
      >
        {sheet?.mode === "add" && (
          <>
            {/* Inside the sheet: the dialog hides the rest of the page from screen readers.
                Empty while saving, so the same text is read again after the next save. */}
            <p role="status" className="sr-only">{createMut.isPending ? "" : savedNote}</p>
            <ExpenseForm
              tripBaseCurrency={tripBaseCurrency}
              // Read once when the sheet opens: following a saved expense to its day leaves the form's date alone.
              defaultDate={day ?? defaultTripDate(tripStartDate, tripEndDate)}
              defaultCurrency={lastUsedCurrency(tripItems)}
              isSubmitting={createMut.isPending}
              onCancel={closeSheet}
              onSubmit={async (input) => {
                const { saved, open } = await createExpense(input)
                if (open) closeSheet()
                flashRow(saved.id) // last, so the page ends on this row
              }}
              onSaveAnother={async (input) => {
                const { saved, open } = await createExpense(input)
                if (!open) return flashRow(saved.id)
                savedIds.current.push(saved.id)
                setSavedNote(`${formatMoney(saved.amount, saved.currency)} saved in ${getCategoryColor(saved.category).label}.`)
              }}
            />
          </>
        )}
        {sheet?.mode === "edit" && (
          <ExpenseForm
            initial={sheet.expense}
            tripBaseCurrency={tripBaseCurrency}
            isSubmitting={updateMut.isPending}
            onCancel={closeSheet}
            onSubmit={async (input) => {
              followSaved(await updateMut.mutateAsync(input))
              closeSheet()
            }}
          />
        )}
      </ResponsiveSheet>
    </Card>
  )
}
