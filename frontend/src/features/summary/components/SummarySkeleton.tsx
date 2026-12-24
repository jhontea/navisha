import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

export function TodaySkeleton() {
  return (
    <Card role="status" aria-label="Loading this day" className="overflow-hidden p-0">
      <div className="h-37 bg-primary-soft md:h-45" />
      <div className="flex flex-col gap-3 p-pad">
        <Skeleton variant="text" className="w-32" />
        <Skeleton variant="text" className="h-8 w-56 md:h-10" />
        <Skeleton variant="text" className="h-6" />
        <Skeleton variant="text" className="h-6 w-2/3" />
        <Skeleton variant="text" className="h-2" />
        <Skeleton className="h-11 w-64 max-w-full rounded-full" />
      </div>
    </Card>
  )
}

export function TripSummarySkeleton() {
  return (
    <Card role="status" aria-label="Loading summary" className="flex flex-col gap-3">
      <Skeleton variant="text" className="h-6 w-36" />
      {["w-full", "w-11/12", "w-full", "w-2/3"].map((width, i) => (
        <Skeleton key={i} variant="text" className={width} />
      ))}
      <Skeleton className="h-12 rounded-full" />
    </Card>
  )
}

export function ComingUpSkeleton() {
  return (
    <Card aria-hidden="true" className="flex flex-col gap-3">
      <Skeleton variant="text" className="h-6 w-32" />
      <Skeleton className="h-17 rounded-xl" />
      <Skeleton className="h-12" />
      <Skeleton className="h-12" />
      <Skeleton className="h-11 rounded-full" />
    </Card>
  )
}
