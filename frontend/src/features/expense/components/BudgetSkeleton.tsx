import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { BudgetSummarySkeleton } from "./BudgetSummary"
import { DailySpendingSkeleton } from "./DailySpending"

/** The Budget tab while the trip loads. */
export function BudgetSkeleton() {
  return (
    <div className="mx-auto grid w-full max-w-max-width grid-cols-[minmax(0,1fr)] items-start gap-4 px-edge pt-4 md:grid-cols-[minmax(0,1.06fr)_minmax(0,1fr)] md:gap-6 md:pt-6">
      <BudgetSummarySkeleton />
      <div className="flex flex-col gap-4 md:gap-6">
        <DailySpendingSkeleton />
        <Card>
          <ExpenseRowsSkeleton />
        </Card>
      </div>
    </div>
  )
}

export function ExpenseRowsSkeleton() {
  return (
    <div role="status" aria-label="Loading expenses" className="flex flex-col gap-3">
      <Skeleton variant="text" className="h-6 w-32" />
      {[1, 2, 3].map((i) => (
        <div key={i} className="flex h-14 items-center gap-3 border-t">
          <Skeleton variant="circle" className="hidden size-10 md:block" />
          <Skeleton variant="text" className="w-36" />
          <Skeleton variant="text" className="ml-auto w-20" />
        </div>
      ))}
    </div>
  )
}
