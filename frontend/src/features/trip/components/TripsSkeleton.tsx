import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

/** The sheet of the featured trip while its day loads. */
export function FeaturedSheetSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-hidden="true">
      <Skeleton className="h-5 w-32" />
      <Skeleton className="h-8 w-60 max-w-full" />
      <Skeleton className="h-4 w-44" />
      <div className="grid grid-cols-2 gap-2">
        <Skeleton className="h-11 rounded-full" />
        <Skeleton className="h-11 rounded-full" />
      </div>
    </div>
  )
}

/** The day card of the featured trip while its plans load; joins the sheet above it on phones. */
export function FeaturedDaySkeleton() {
  return (
    <Card className="-mx-edge flex flex-col gap-4 rounded-t-none rounded-b-3xl pt-0 md:mx-0 md:rounded-xl md:pt-pad" aria-hidden="true">
      <div className="border-t pt-3 md:border-0 md:pt-0">
        <Skeleton className="h-6 w-40" />
      </div>
      {[1, 2].map((i) => (
        <Skeleton key={i} className="h-11 rounded-lg" />
      ))}
      <Skeleton className="mt-3 h-11 w-28 self-end rounded-full" />
    </Card>
  )
}

/** Everything beside the featured trip while it loads: its day, the stay and the budget. */
export function FeaturedSideSkeleton() {
  return (
    <div className="flex min-w-0 flex-col gap-4" aria-hidden="true">
      <FeaturedDaySkeleton />
      <Skeleton className="h-24 rounded-xl" />
      <Skeleton className="h-32 rounded-xl" />
    </div>
  )
}

/** Trips page while it loads: the same layout as the page. */
export function TripsSkeleton() {
  return (
    <div role="status" aria-label="Loading your trips" className="mx-auto w-full max-w-max-width px-edge">
      <div className="gap-4 md:grid md:grid-cols-[minmax(0,1.27fr)_minmax(0,1fr)]">
        <div className="-mx-edge overflow-hidden bg-card md:mx-0 md:rounded-3xl md:shadow-card">
          <Skeleton className="h-85 rounded-none md:h-105" />
          <div className="relative -mt-8 rounded-t-3xl bg-card p-pad">
            <FeaturedSheetSkeleton />
          </div>
        </div>
        <FeaturedSideSkeleton />
      </div>
      <Skeleton className="mt-8 mb-4 h-11 rounded-full md:w-40" />
      <div className="grid gap-4 md:grid-cols-2">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i} className="flex items-center gap-3">
            <Skeleton className="h-16 w-21 rounded-lg" />
            <div className="space-y-2">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-5 w-36" />
              <Skeleton className="h-3 w-24" />
            </div>
          </Card>
        ))}
      </div>
    </div>
  )
}
