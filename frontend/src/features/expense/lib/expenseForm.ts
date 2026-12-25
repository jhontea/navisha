import { SUPPORTED_CURRENCIES } from "@/lib/currency"
import { getCategoryColor } from "../categoryColors"
import type { Expense } from "../types"

/** Currency of the expense added last, skipping transport/stay costs; null when none fits. */
export function lastUsedCurrency(items: Expense[]): string | null {
  let last: Expense | null = null
  for (const e of items) {
    if (e.transportation_id || e.accommodation_id) continue
    if (!SUPPORTED_CURRENCIES.includes(e.currency as (typeof SUPPORTED_CURRENCIES)[number])) continue
    if (!last || Date.parse(e.created_at) > Date.parse(last.created_at)) last = e
  }
  return last?.currency ?? null
}

/** An empty title is saved as the category's name ("Food"). */
export function titleToSave(title: string, category: string): string {
  return title.trim() || getCategoryColor(category).label
}

/** A title that is just the category's name says nothing more than the category. */
export function isCategoryTitle(title: string, category: string): boolean {
  return title === getCategoryColor(category).label
}
