import { Skeleton } from "@/components/ui/skeleton"

const TITLE_WIDTHS = ["w-40", "w-28", "w-44", "w-32"]

/**
 * A day's rows and buttons while they load, in the same layout as the real ones (no layout
 * shift). `data-day-loading` lets ItineraryScreen hold back the trip overview meanwhile.
 */
export function DayActivitiesSkeleton() {
  return (
    <div role="status" aria-label="Loading this day" className="flex flex-col gap-2" data-day-loading>
      {TITLE_WIDTHS.map((width) => (
        <div
          key={width}
          className="grid min-h-15 grid-cols-[2.5rem_2rem_minmax(0,1fr)] items-center gap-x-2 rounded-xl bg-card px-3 md:min-h-18 md:grid-cols-[3rem_2.5rem_minmax(0,1fr)] md:gap-x-4 md:px-6"
        >
          <Skeleton className="h-4 w-9" />
          <Skeleton variant="circle" className="size-8 md:size-10" />
          <div className="space-y-1.5">
            <Skeleton className={`h-4 max-w-full ${width}`} />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
      ))}
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Skeleton className="h-11 rounded-full" />
        <Skeleton className="h-11 rounded-full" />
      </div>
    </div>
  )
}

/** The itinerary tab while the trip loads: day pills, the day's heading and its rows. */
export function ItinerarySkeleton() {
  return (
    <div className="mx-auto grid w-full max-w-max-width gap-6 px-edge pt-4 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] md:pt-6" aria-hidden="true">
      <div className="md:-mt-1.5">
        <div className="flex gap-2 pt-1.5 pb-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-14 flex-1 rounded-xl" />
          ))}
        </div>
        <Skeleton className="mt-2 h-4 w-32" />
        <Skeleton className="mt-1.5 mb-4 h-8 w-52 md:h-11" />
        <DayActivitiesSkeleton />
      </div>
      <Skeleton className="hidden h-120 rounded-xl md:block" />
    </div>
  )
}
