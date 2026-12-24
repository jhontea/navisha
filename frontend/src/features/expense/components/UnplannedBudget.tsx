import { MoneyText } from "@/components/MoneyText"

/** What paid and planned costs together leave of the budget, in words. */
export function UnplannedBudget({ remaining, currency }: { remaining: number; currency: string }) {
  if (remaining === 0) return <span className="block">The whole budget is planned</span>
  return (
    <span className={remaining < 0 ? "block text-destructive" : "block"}>
      <MoneyText amount={Math.abs(remaining)} currency={currency} /> {remaining < 0 ? "over budget" : "of the budget not planned"}
    </span>
  )
}
