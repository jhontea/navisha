import { getTripDateMetrics } from "@/features/trip/lib/status"
import { categoryRank } from "../categoryColors"
import type { CategoryTotal, Expense } from "../types"

export interface BudgetStatus {
  spent: number
  budget: number | null
  /** budget - spent; negative when over. Null without a budget. */
  remaining: number | null
  /** spent / budget, uncapped (1.2 = 20% over). Null without a budget. */
  ratio: number | null
  over: boolean
}

export function budgetStatus(spent: number, budget?: number | null): BudgetStatus {
  if (!budget || budget <= 0) {
    return { spent, budget: null, remaining: null, ratio: null, over: false }
  }
  const remaining = budget - spent
  return { spent, budget, remaining, ratio: spent / budget, over: remaining < 0 }
}

/**
 * Splits expenses by date: up to today is paid, later is planned. People enter the whole trip
 * budget as expenses before leaving; the AI summary uses the same rule (summary/prompt.go).
 */
export function splitPaid(
  expenses: Pick<Expense, "expense_date" | "converted_amount">[],
  today: string,
): { paid: number; planned: number } {
  let paid = 0
  let planned = 0
  for (const e of expenses) {
    if (e.expense_date <= today) paid += e.converted_amount
    else planned += e.converted_amount
  }
  return { paid, planned }
}

export interface CategoryRow {
  category: string
  spent: number
  /** Planned amount for this category, or null when none was set. */
  planned: number | null
  over: boolean
}

/**
 * One row per category that has spending or a plan, in the fixed category
 * order (the palette is validated for that order).
 */
export function buildCategoryRows(
  byCategory: CategoryTotal[],
  planned: Record<string, number> = {},
): CategoryRow[] {
  const spentBy = new Map(byCategory.map((c) => [c.category as string, c.total]))
  const categories = new Set<string>([
    ...byCategory.filter((c) => c.total > 0).map((c) => c.category as string),
    ...Object.entries(planned).filter(([, v]) => v > 0).map(([k]) => k),
  ])
  return Array.from(categories)
    .sort((a, b) => categoryRank(a) - categoryRank(b))
    .map((category) => {
      const spent = spentBy.get(category) ?? 0
      const plan = planned[category] > 0 ? planned[category] : null
      return { category, spent, planned: plan, over: plan !== null && spent > plan }
    })
}

/**
 * What is left of the budget, spread over the days left (today included). Null when over
 * budget, without a budget, or after the trip.
 */
export function dailyAllowance(
  remaining: number | null,
  startDate: string,
  endDate: string,
  now: Date,
): { perDay: number; text: string } | null {
  if (remaining === null || remaining <= 0) return null
  const { status, totalDays, currentDay } = getTripDateMetrics(startDate, endDate, now)
  if (status === "past") return null
  const days = status === "active" ? totalDays - currentDay + 1 : totalDays
  if (status === "active" && days === 1) return { perDay: remaining, text: "for today, the last day" }
  return {
    perDay: remaining / days,
    text: status === "active" ? `a day for the ${days} days left, today included` : days === 1 ? "for your 1-day trip" : `a day for ${days} days`,
  }
}

export interface DailyTotal {
  date: string
  dayNumber: number
  total: number
}

export interface DailyTotals {
  days: DailyTotal[]
  /** Spending dated before the first or after the last trip day. */
  outside: number
  max: number
}

/** Spending per trip day in the base currency (converted_amount). */
export function buildDailyTotals(
  expenses: Pick<Expense, "expense_date" | "converted_amount">[],
  days: { date: string; day_number: number }[],
): DailyTotals {
  const byDate = new Map<string, number>()
  for (const e of expenses) {
    byDate.set(e.expense_date, (byDate.get(e.expense_date) ?? 0) + e.converted_amount)
  }
  const tripDates = new Set(days.map((d) => d.date))
  const result = [...days]
    .sort((a, b) => a.day_number - b.day_number)
    .map((d) => ({ date: d.date, dayNumber: d.day_number, total: byDate.get(d.date) ?? 0 }))
  let outside = 0
  byDate.forEach((total, date) => {
    if (!tripDates.has(date)) outside += total
  })
  const max = result.reduce((m, d) => Math.max(m, d.total), 0)
  return { days: result, outside, max }
}
