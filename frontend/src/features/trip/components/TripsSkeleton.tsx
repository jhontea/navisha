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

/** Trips page while it loads: the same layout as the page. */
export function TripsSkeleton() {
  return (
    <div role="status" aria-label="Loading your trips" className="mx-auto w-full max-w-max-width px-edge">
      <div className="gap-4 md:grid md:grid-cols-[minmax(0,1.27fr)_minmax(0,1fr)]">
        <div className="-mx-edge overflow-hidden rounded-b-3xl bg-card shadow-card md:mx-0 md:rounded-3xl">
          <Skeleton className="h-85 rounded-none md:h-105" />
          <div className="relative -mt-8 rounded-t-3xl bg-card p-pad">
            <FeaturedSheetSkeleton />
          </div>
        </div>
        <Skeleton className="hidden rounded-xl md:block" />
      </div>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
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
