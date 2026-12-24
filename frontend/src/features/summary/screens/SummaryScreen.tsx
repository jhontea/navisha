"use client"

import dynamic from "next/dynamic"
import { useParams } from "next/navigation"

import { LoadError } from "@/components/LoadError"
import { Skeleton } from "@/components/ui/skeleton"
import { getTripDateMetrics, toLocalISODate } from "@/features/trip/lib/status"
import { useTripOverview } from "@/features/trip/overview"
import { useNow } from "@/lib/useNow"
import { BudgetLinkCard } from "../components/BudgetLinkCard"
import { ComingUpCard } from "../components/ComingUpCard"
import { ComingUpSkeleton, TodaySkeleton, TripSummarySkeleton } from "../components/SummarySkeleton"
import { TodayCard } from "../components/TodayCard"

const TripSummaryCard = dynamic(
  () => import("@/features/summary/components/TripSummaryCard").then((m) => m.TripSummaryCard),
  { ssr: false, loading: () => <TripSummarySkeleton /> },
)

/** The trip right now: today and the AI summary, then what comes next and the budget. */
export function SummaryScreen() {
  const { id } = useParams<{ id: string }>()
  const { data: overview, isError, isFetching, refetch } = useTripOverview(id)
  const now = useNow()
  const today = toLocalISODate(now)

  const trip = overview?.trip
  const past = trip && getTripDateMetrics(trip.start_date, trip.end_date, now).status === "past"
  const day = past ? undefined : (trip?.days.find((d) => d.date === today) ?? trip?.days[0])

  return (
    <main className="mx-auto grid w-full max-w-max-width grid-cols-[minmax(0,1fr)] items-start gap-4 px-edge pt-4 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] md:gap-6 md:pt-6">
      <div className="flex min-w-0 flex-col gap-4 md:gap-6">
        {!overview && isError && <LoadError title="Couldn’t load the plans for this trip" retrying={isFetching} onRetry={() => void refetch()} />}
        {!overview && !isError && <TodaySkeleton />}
        {trip && day && <TodayCard trip={trip} day={day} />}
        <TripSummaryCard tripId={id} />
      </div>
      <aside aria-label="Coming up and budget" className="flex min-w-0 flex-col gap-4 md:gap-6">
        {overview ? (
          <>
            <ComingUpCard overview={overview} today={today} />
            <BudgetLinkCard overview={overview} today={today} />
          </>
        ) : (
          !isError && (
            <>
              <ComingUpSkeleton />
              <Skeleton className="h-28 rounded-xl" />
            </>
          )
        )}
      </aside>
    </main>
  )
}
