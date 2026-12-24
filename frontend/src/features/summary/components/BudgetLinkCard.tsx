import Link from "next/link"

import { MoneyText } from "@/components/MoneyText"
import { Card } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Skeleton } from "@/components/ui/skeleton"
import { useExpenses } from "@/features/expense/hooks/useExpenses"
import { budgetStatus, splitPaid } from "@/features/expense/lib/budget"
import type { TripOverviewResponse } from "@/features/trip/overview"

/** What is left of the budget, or what is paid while some costs are still ahead; opens the Budget tab. */
export function BudgetLinkCard({ overview, today }: { overview: TripOverviewResponse; today: string }) {
  const { id, base_currency: currency } = overview.trip
  const { spent, budget, remaining, over } = budgetStatus(overview.expense_summary?.total_base ?? 0, overview.trip.budget)
  const expenses = useExpenses(id)
  if (expenses.isLoading) return <Skeleton className="h-28 rounded-xl" />

  const { paid, planned } = splitPaid(expenses.data?.items ?? [], today)
  if (planned > 0) {
    return (
      <Card render={<Link href={`/trips/${id}/budget`} />} className="block text-xs text-muted-foreground md:text-sm">
        <span className="block">Paid so far</span>
        <MoneyText amount={paid} currency={currency} className="block font-display text-2xl font-extrabold text-foreground" />
        <Progress value={paid} max={Math.max(budget ?? 0, paid + planned)} label="Paid so far" className="my-2 mt-3" />
        <span className="block">
          <MoneyText amount={planned} currency={currency} /> not paid yet
        </span>
        {remaining !== null && (
          <span className={over ? "block text-destructive" : "block"}>
            {remaining === 0 ? (
              "The whole budget is planned"
            ) : (
              <>
                <MoneyText amount={Math.abs(remaining)} currency={currency} /> {over ? "over budget" : "of the budget not planned"}
              </>
            )}
          </span>
        )}
      </Card>
    )
  }
  return (
    <Card render={<Link href={`/trips/${id}/budget`} />} className="block text-xs text-muted-foreground md:text-sm">
      <span className="block">{remaining === null ? "Spent" : over ? "Over budget by" : "Budget left"}</span>
      <MoneyText
        amount={remaining === null ? spent : Math.abs(remaining)}
        currency={currency}
        className="block font-display text-2xl font-extrabold text-foreground"
      />
      {budget !== null && (
        <Progress value={spent} max={budget} label="Budget used" tone={over ? "danger" : "default"} className="my-2 mt-3" />
      )}
      <span className="block">
        {budget === null ? (
          "No budget set"
        ) : (
          <>
            <MoneyText amount={spent} currency={currency} /> of <MoneyText amount={budget} currency={currency} /> spent
          </>
        )}
      </span>
    </Card>
  )
}
