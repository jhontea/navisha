"use client"

import { useEffect } from "react"

import { LoadError } from "@/components/LoadError"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

import { useTrips } from "../hooks/useTrips"
import { groupTrips, tripStats } from "../lib/home"

/** Travel numbers on the Profile page, from the user's real trips only. */
export function StatsSection() {
  const { data, isError, fetchStatus, isFetching, refetch, hasNextPage, isFetchingNextPage, fetchNextPage } = useTrips()

  // The list comes in pages; the numbers are only true once every page is here.
  useEffect(() => {
    if (hasNextPage && !isFetching && !isError) void fetchNextPage()
  }, [hasNextPage, isFetching, isError, fetchNextPage])

  const complete = !!data && !hasNextPage
  const failed = !complete && (isError || fetchStatus === "paused")

  const trips = data?.pages.flatMap((p) => p.items) ?? []
  const { upcoming, past } = groupTrips(trips)
  const { days, currencies } = tripStats(trips)

  const stats: [value: number, one: string, many: string][] = [
    [past.length, "trip completed", "trips completed"],
    [upcoming.length, "trip now or ahead", "trips now or ahead"],
    [days, "day planned", "days planned"],
    [currencies, "currency used", "currencies used"],
  ]

  return (
    <>
      <Card
        render={<ul />}
        aria-label="Your travel so far"
        aria-busy={!complete && !failed}
        className="grid grid-cols-2 gap-x-3 gap-y-4 md:grid-cols-4"
      >
        {stats.map(([value, one, many]) => (
          <li key={many}>
            <span className="block text-2xl leading-[1.1] font-extrabold">
              {complete ? (
                value.toLocaleString("en-US")
              ) : failed ? (
                <>
                  <span aria-hidden="true">–</span>
                  <span className="sr-only">Unknown number of</span>
                </>
              ) : (
                // As tall as the number it stands for.
                <Skeleton className="my-[0.1em] h-[0.9em] w-10 rounded-full" />
              )}
            </span>
            <span className="block text-xs text-muted-foreground md:text-sm">{complete && value === 1 ? one : many}</span>
          </li>
        ))}
      </Card>
      {failed && (
        <LoadError
          title="Couldn't load your travel numbers"
          retrying={isFetching}
          onRetry={() => void (isFetchingNextPage || data ? fetchNextPage() : refetch())}
        />
      )}
    </>
  )
}
