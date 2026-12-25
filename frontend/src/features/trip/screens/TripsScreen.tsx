"use client"

import { useMemo } from "react"
import { ChevronDown } from "lucide-react"

import { Notice } from "@/components/Notice"
import { Button } from "@/components/ui/button"
import { toast } from "@/lib/toast"
import { FeaturedTrip } from "@/features/trip/components/FeaturedTrip"
import { OnboardingCard } from "@/features/trip/components/OnboardingCard"
import { TripCard } from "@/features/trip/components/TripCard"
import { TripCTAs } from "@/features/trip/components/TripCTAs"
import { TripsSkeleton } from "@/features/trip/components/TripsSkeleton"
import { useDashboardTrips, useTrips } from "@/features/trip/hooks/useTrips"
import { groupTrips, pickNextUp } from "@/features/trip/lib/home"

/**
 * Trips home: the trip in progress or next up with its day, then every other trip, the
 * coming ones first. /dashboard redirects here.
 */
export function TripsScreen() {
  const dashboard = useDashboardTrips()
  const { data, isLoading, isError, isFetching, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } = useTrips()
  // Saved trips stay on screen, so a failed page needs its own word (offline, the banner says it).
  const loadMore = async () => {
    const result = await fetchNextPage()
    if (result.isFetchNextPageError && navigator.onLine) toast("Couldn't load more trips. Try again.", "error")
  }

  const allTrips = useMemo(() => data?.pages.flatMap((p) => p.items) ?? [], [data])
  // The upcoming endpoint is ordered by start date, so it finds the next trip
  // even when it is not on the first page of the list.
  const featured = useMemo(
    () => pickNextUp(dashboard.data?.upcoming.items ?? []) ?? pickNextUp(allTrips),
    [dashboard.data, allTrips],
  )
  const others = useMemo(() => {
    const { upcoming, past } = groupTrips(allTrips)
    return [...upcoming, ...past].filter((t) => t.id !== featured?.id)
  }, [allTrips, featured])

  if (isLoading) return <TripsSkeleton />

  // Saved trips stay on screen when their refresh fails.
  const failed = isError && !data
  if (failed || allTrips.length === 0) {
    return (
      <main className="mx-auto w-full max-w-max-width px-edge pt-6">
        {failed ? (
          <Notice tone="error" title="Couldn't load your trips">
            Check your connection and try again.
            <Button variant="white" className="mt-3 flex" disabled={isFetching} onClick={() => void refetch()}>
              {isFetching ? "Trying again…" : "Try again"}
            </Button>
          </Notice>
        ) : (
          <OnboardingCard />
        )}
      </main>
    )
  }

  const Heading = featured ? "h2" : "h1"
  return (
    <main className="mx-auto w-full max-w-max-width px-edge">
      {featured && <FeaturedTrip key={featured.id} trip={featured} />}

      <section aria-labelledby="trips-heading" className={featured ? "mt-8" : "pt-6"}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <Heading id="trips-heading" className="font-display text-xl font-extrabold text-foreground">
            {featured ? "Other trips" : "Your trips"}
          </Heading>
          <TripCTAs />
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
          {others.map((t) => (
            <TripCard key={t.id} trip={t} titleAs={featured ? "h3" : "h2"} />
          ))}
        </div>
        {hasNextPage && (
          <Button variant="white" className="mx-auto mt-6 flex" onClick={() => void loadMore()} disabled={isFetchingNextPage}>
            <ChevronDown aria-hidden="true" />
            {isFetchingNextPage ? "Loading…" : "Load more trips"}
          </Button>
        )}
      </section>
    </main>
  )
}
