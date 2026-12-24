"use client"

import { useIsRestoring } from "@tanstack/react-query"
import { Plus } from "lucide-react"

import { LoadError } from "@/components/LoadError"
import { MoneyText } from "@/components/MoneyText"
import { Sticker } from "@/components/Sticker"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { toLocalISODate } from "@/features/trip/lib/status"
import type { Trip } from "@/features/trip/types"
import { formatMoney } from "@/lib/money"
import { useNow } from "@/lib/useNow"
import { cn } from "@/lib/utils"
import { getCategoryColor } from "../categoryColors"
import { useExpenses, useExpenseSummary } from "../hooks/useExpenses"
import { budgetStatus, buildCategoryRows, dailyAllowance, splitPaid, type CategoryRow } from "../lib/budget"
import { BudgetMeter } from "./BudgetMeter"
import { UnplannedBudget } from "./UnplannedBudget"

/** What is left of the budget (or paid, while some costs are still ahead), what that is per day, and what went where. */
export function BudgetSummary({ trip, onAddExpense, onEditBudget }: { trip: Trip; onAddExpense: () => void; onEditBudget: () => void }) {
  const summary = useExpenseSummary(trip.id)
  const expenses = useExpenses(trip.id)
  const now = useNow()
  // While the persisted cache restores, the query waits with no data and isLoading false:
  // without this the error below flashes, then the card pushes the page down.
  const isRestoring = useIsRestoring()

  if (summary.isLoading || expenses.isLoading || (isRestoring && (summary.isPending || expenses.isPending))) return <BudgetSummarySkeleton />

  const actions = (
    <div className="mt-4 flex gap-3 *:flex-auto">
      <Button onClick={onAddExpense}>
        <Plus aria-hidden="true" />
        Add expense
      </Button>
      <Button variant="white" onClick={onEditBudget}>
        {trip.budget > 0 ? "Edit budget" : "Set budget"}
      </Button>
    </div>
  )

  if (!summary.data) {
    return (
      <Card>
        <LoadError title="Couldn’t load the budget" retrying={summary.isFetching} onRetry={() => void summary.refetch()} />
        {actions}
      </Card>
    )
  }

  const { total_base: spent, base_currency: currency, by_category } = summary.data
  const { budget, remaining, ratio, over } = budgetStatus(spent, trip.budget)
  // Without the list everything counts as spent, as in the total.
  const items = expenses.data?.items ?? []
  const today = toLocalISODate(now)
  const { paid, planned } = splitPaid(items, today)
  const split = planned > 0
  const byCategory = by_category.map((c) => ({ ...c, ...splitPaid(items.filter((e) => e.category === c.category), today) }))
  const rows = buildCategoryRows(by_category, trip.budget_categories)
  // "Rp 139,800,000" does not fit half a phone.
  const hasLongAmount = rows.some((r) => formatMoney(r.spent, currency).length > 13)
  const allowance = dailyAllowance(remaining, trip.start_date, trip.end_date, now)

  return (
    <Card render={<section aria-labelledby="budget-heading" />} className="bg-primary-soft">
      <h2 id="budget-heading" className="text-sm font-bold tracking-normal text-muted-foreground">
        {split ? "Paid so far" : remaining === null ? "Spent" : over ? "Over budget by" : "Budget left"}
      </h2>
      <MoneyText
        amount={split ? paid : remaining === null ? spent : Math.abs(remaining)}
        currency={currency}
        className={cn("mt-1 block font-display text-2xl font-extrabold md:text-4xl", over && !split ? "text-destructive" : "text-foreground")}
      />
      {(allowance || budget === null) && (
        <p className="mt-3 flex items-center gap-3 rounded-xl bg-card px-4 py-3 text-sm text-primary-soft-foreground">
          {allowance ? (
            <>
              <MoneyText amount={allowance.perDay} currency={currency} className="text-xl font-extrabold tracking-tight" />
              <span>{allowance.text}</span>
            </>
          ) : (
            "Set a budget to see how much you have left."
          )}
        </p>
      )}
      {(budget !== null || spent > 0) && (
        <BudgetMeter
          byCategory={Object.fromEntries(byCategory.map((c) => [c.category, split ? c.paid : c.total]))}
          budget={budget}
          label={budget === null ? "Spending by category" : split ? "Budget paid" : "Budget used"}
          className="mt-4 h-4 bg-card"
        />
      )}
      {split && (
        <p className="mt-2 text-xs text-muted-foreground md:text-sm">
          <span className="block">
            <MoneyText amount={planned} currency={currency} /> not paid yet
          </span>
          {remaining !== null && <UnplannedBudget remaining={remaining} currency={currency} />}
        </p>
      )}
      {!split && budget !== null && ratio !== null && (
        <p className="mt-2 flex items-baseline justify-between gap-3">
          <span className="text-xs text-muted-foreground md:text-sm">
            <MoneyText amount={spent} currency={currency} /> of <MoneyText amount={budget} currency={currency} />
          </span>
          <span className={cn("shrink-0 text-sm font-extrabold", over ? "text-destructive" : "text-primary")}>
            {Math.round(ratio * 100)}% spent
          </span>
        </p>
      )}
      {rows.length > 0 && (
        <ul aria-label={split ? "Costs by category" : "Spent by category"} className={cn("mt-4 grid grid-cols-2 gap-2 md:gap-3", hasLongAmount && "max-sm:grid-cols-1")}>
          {rows.map((row) => (
            <CategoryTile
              key={row.category}
              row={row}
              unpaid={byCategory.find((c) => c.category === row.category)?.planned ?? 0}
              currency={currency}
            />
          ))}
        </ul>
      )}
      {actions}
    </Card>
  )
}

function CategoryTile({ row, unpaid, currency }: { row: CategoryRow; unpaid: number; currency: string }) {
  const { bar, sticker, label } = getCategoryColor(row.category)
  return (
    <li className="flex items-center gap-2 rounded-lg bg-card p-2 md:gap-3 md:p-3">
      <Sticker name={sticker} />
      <div className="min-w-0 text-xs text-muted-foreground md:text-sm">
        <p className="flex items-center gap-1">
          <span className={cn("size-2.5 shrink-0 rounded-full", bar)} aria-hidden="true" />
          {label}
        </p>
        <MoneyText amount={row.spent} currency={currency} className="block text-sm font-extrabold whitespace-normal text-foreground md:text-base" />
        {row.planned !== null && (
          <p>
            of <MoneyText amount={row.planned} currency={currency} className="whitespace-normal" /> planned
            {row.over && <span className="block font-extrabold text-destructive">Over plan</span>}
          </p>
        )}
        {unpaid > 0 && (
          <p>
            {unpaid === row.spent ? (
              "Not paid yet"
            ) : (
              <>
                <MoneyText amount={unpaid} currency={currency} className="whitespace-normal" /> not paid yet
              </>
            )}
          </p>
        )}
      </div>
    </li>
  )
}

/** Same size as the card with four categories in it. */
export function BudgetSummarySkeleton() {
  return (
    <Card role="status" aria-label="Loading budget" className="bg-primary-soft">
      <Skeleton variant="text" className="h-5 w-24" />
      <Skeleton variant="text" className="mt-1 h-8 w-52 md:h-11.5" />
      <Skeleton className="mt-3 h-12 rounded-xl md:h-13" />
      <Skeleton variant="text" className="mt-4" />
      <Skeleton variant="text" className="mt-2 h-5 w-48" />
      <div className="mt-4 grid grid-cols-2 gap-2 md:gap-3">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-13 md:h-17" />
        ))}
      </div>
      <Skeleton className="mt-4 h-11 rounded-full" />
    </Card>
  )
}
