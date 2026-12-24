import Link from "next/link"

import { MoneyText } from "@/components/MoneyText"
import { Card } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { budgetStatus } from "@/features/expense/lib/budget"
import type { TripOverviewResponse } from "@/features/trip/overview"

/** What is left of the budget; opens the Budget tab. */
export function BudgetLinkCard({ overview }: { overview: TripOverviewResponse }) {
  const { id, base_currency: currency } = overview.trip
  const { spent, budget, remaining, over } = budgetStatus(overview.expense_summary?.total_base ?? 0, overview.trip.budget)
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
