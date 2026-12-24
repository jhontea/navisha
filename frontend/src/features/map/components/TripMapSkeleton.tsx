import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

/** The Map page's map: a fixed part of the phone screen, most of the desktop one. */
export const MAP_HEIGHT = "h-98 md:h-[clamp(35rem,calc(100dvh-10.5rem),43.125rem)]"

export function TripMapSkeleton() {
  return (
    <div aria-hidden="true">
      <Skeleton className={cn("rounded-none md:rounded-t-3xl md:rounded-b-lg", MAP_HEIGHT)} />
      {/* Keeps the rows, and the footer below them, from moving when the places arrive. */}
      <div className="flex min-h-96 flex-col gap-4 rounded-t-3xl bg-card p-4 md:hidden">
        <Skeleton className="h-7 w-40" />
        {[1, 2, 3].map((row) => (
          <Skeleton key={row} className="h-16 w-full rounded-xl" />
        ))}
      </div>
    </div>
  )
}
