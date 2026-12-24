"use client"

import Link from "next/link"

import { buttonVariants } from "@/components/ui/button"
import { useExpenses } from "@/features/expense/hooks/useExpenses"
import { splitPaid } from "@/features/expense/lib/budget"
import { overviewTodos } from "@/features/trip/lib/overviewTodos"
import { toLocalISODate } from "@/features/trip/lib/status"
import { useTripOverview } from "@/features/trip/overview"
import { formatMoney } from "@/lib/money"
import { useNow } from "@/lib/useNow"

import { TodoList } from "./overview/TodoList"

const count = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"}`

/** Beside the itinerary: links to the bookings and the budget, and what is still missing. */
export function TripOverview({ tripId }: { tripId: string }) {
  const { data: overview, isSuccess: countsLoaded } = useTripOverview(tripId)
  const expenses = useExpenses(tripId)
  const today = toLocalISODate(useNow())
  const trip = overview?.trip
  if (!trip) return null

  const summary = overview.expense_summary
  const activitiesByDay = overview.activity_count_by_day ?? {}
  const spent = summary?.total_base ?? 0
  const left = trip.budget - spent
  const { paid, planned } = splitPaid(expenses.data?.items ?? [], today)

  const todos = overviewTodos({
    tripId,
    activityCount: Object.values(activitiesByDay).reduce((sum, n) => sum + n, 0),
    stayCount: overview.accommodation_count,
    transportCount: overview.transportation_count,
    budget: trip.budget,
    spent,
    emptyDayCount: countsLoaded ? trip.days.filter((day) => (activitiesByDay[day.id] ?? 0) === 0).length : null,
    overCategoryCount: Object.entries(trip.budget_categories ?? {}).filter(
      ([category, planned]) =>
        planned > 0 && (summary?.by_category.find((item) => item.category === category)?.total ?? 0) > planned,
    ).length,
  })

  return (
    <div className="flex flex-col gap-3 pt-3">
      <div className="flex flex-wrap gap-2 *:flex-1">
        <Link href={`/trips/${tripId}/bookings`} className={buttonVariants({ variant: "ghost" })}>
          {count(overview.transportation_count, "transport")} · {count(overview.accommodation_count, "stay")}
        </Link>
        <Link href={`/trips/${tripId}/budget`} className={buttonVariants({ variant: "soft", className: "tabular-nums" })}>
          {expenses.isLoading
            ? "Budget"
            : planned > 0
              ? `Paid ${formatMoney(paid, trip.base_currency)} of ${formatMoney(spent, trip.base_currency)}`
              : trip.budget <= 0
                ? `Spent ${formatMoney(spent, trip.base_currency)}`
                : left < 0
                  ? `Over budget by ${formatMoney(-left, trip.base_currency)}`
                  : `Budget left ${formatMoney(left, trip.base_currency)}`}
        </Link>
      </div>
      <TodoList todos={todos} />
    </div>
  )
}
