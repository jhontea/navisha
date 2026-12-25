"use client"

import { useEffect, useRef, useState } from "react"
import { usePathname } from "next/navigation"
import { type QueryClient, useQueryClient } from "@tanstack/react-query"
import { CalendarDays, FileText, Map, Ticket, Wallet, type LucideIcon } from "lucide-react"

import { FloatingNav } from "@/components/FloatingNav"
import { TabPills } from "@/components/TabPills"
import { cn } from "@/lib/utils"
import { accommodationApi } from "@/features/accommodation/api"
import { expenseApi } from "@/features/expense/api"
import { transportationApi } from "@/features/transportation/api"
import { tripApi } from "@/features/trip/api"
import { tripActivitiesQuery } from "@/features/activity/hooks/useActivities"
import { tripSummaryQuery } from "@/features/summary/hooks/useTripSummary"
import { tripOverviewQuery } from "@/features/trip/overview"

type Tab = { label: string; segment: string; icon: LucideIcon }

// D3 trip sections. Overview lives as a panel above the Itinerary;
// Transport + Stay are Bookings.
const TABS: Tab[] = [
  { label: "Itinerary", segment: "", icon: CalendarDays },
  { label: "Map", segment: "map", icon: Map },
  { label: "Bookings", segment: "bookings", icon: Ticket },
  { label: "Budget", segment: "budget", icon: Wallet },
  { label: "Summary", segment: "summary", icon: FileText },
]

// The data each tab loads first, fetched on tab intent.
const TAB_DATA = {
  "": ["detail"],
  map: ["detail"],
  bookings: ["detail", "transports", "stays"],
  budget: ["detail", "expenses", "expenseSummary"],
  summary: ["detail"],
} as const
// Everything the five tabs need. The overview also brings the trip and the expense summary.
const ALL_TABS_DATA = ["activities", "overview", "transports", "stays", "expenses", "summary"] as const

type PrefetchOptions = { staleTime: number; retry?: false }

function tripData(queryClient: QueryClient, tripId: string) {
  const prefetch = queryClient.prefetchQuery.bind(queryClient)
  return {
    detail: (o: PrefetchOptions) => prefetch({ queryKey: ["trips", "detail", tripId], queryFn: () => tripApi.get(tripId), ...o }),
    transports: (o: PrefetchOptions) =>
      prefetch({ queryKey: ["transportations", "list", tripId], queryFn: () => transportationApi.list(tripId), ...o }),
    stays: (o: PrefetchOptions) =>
      prefetch({ queryKey: ["accommodations", "list", tripId], queryFn: () => accommodationApi.list(tripId), ...o }),
    expenses: (o: PrefetchOptions) => prefetch({ queryKey: ["expenses", "list", tripId], queryFn: () => expenseApi.list(tripId), ...o }),
    expenseSummary: (o: PrefetchOptions) =>
      prefetch({ queryKey: ["expenses", "summary", tripId], queryFn: () => expenseApi.summary(tripId), ...o }),
    activities: (o: PrefetchOptions) => prefetch({ ...tripActivitiesQuery(tripId), ...o }),
    overview: (o: PrefetchOptions) => prefetch({ ...tripOverviewQuery(tripId), ...o }),
    summary: (o: PrefetchOptions) => prefetch({ ...tripSummaryQuery(tripId), ...o }),
  }
}

/**
 * Prefetches one tab's data, or without a tab everything the five tabs need, so each opens
 * offline (TripShell, at idle, one try each). Only what is older than 5 minutes is fetched.
 */
export function prefetchTripData(queryClient: QueryClient, tripId: string, segment?: string) {
  const data = tripData(queryClient, tripId)
  const names = segment === undefined ? ALL_TABS_DATA : (TAB_DATA[segment as keyof typeof TAB_DATA] ?? [])
  const options: PrefetchOptions = { staleTime: 5 * 60 * 1000, ...(segment === undefined && { retry: false as const }) }
  return Promise.all(names.map((name) => data[name](options)))
}

/**
 * Trip section tabs (docs/DESIGN.md §4.3). From md up: TabPills on the trip
 * cover, sticky under the top bar. On phones: the floating nav,
 * which replaces the global one inside a trip (one navigation at a time).
 * `slim`: in the row of the slim header, left of its two buttons.
 */
export function TripTabBar({ tripId, slim }: { tripId: string; slim: boolean }) {
  const pathname = usePathname()
  const queryClient = useQueryClient()
  const sentinelRef = useRef<HTMLDivElement>(null)
  const [stuck, setStuck] = useState(false)

  // The pills stick at 64px (top bar) and sit 76px (-mt-19) above the sentinel.
  useEffect(() => {
    const el = sentinelRef.current
    if (!el) return
    const io = new IntersectionObserver(([entry]) => setStuck(!entry.isIntersecting && entry.boundingClientRect.top < 140), {
      rootMargin: "-140px 0px 0px 0px",
    })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const href = (tab: Tab) => (tab.segment ? `/trips/${tripId}/${tab.segment}` : `/trips/${tripId}`)
  const isActive = (tab: Tab) =>
    tab.segment ? pathname.startsWith(`/trips/${tripId}/${tab.segment}`) : pathname === `/trips/${tripId}`

  const items = TABS.map((tab) => ({
    href: href(tab),
    label: tab.label,
    icon: tab.icon,
    active: isActive(tab),
    onIntent: () => void prefetchTripData(queryClient, tripId, tab.segment),
  }))

  return (
    <>
      {/* md+: pills on the bottom of the trip cover, then stuck under the top bar. A sibling of the
          cover, not a child: inside it they could not stick past its bottom edge. */}
      <div ref={sentinelRef} className="-mb-px hidden h-px md:block" aria-hidden="true" />
      {/* Once stuck, a page-coloured band hides the content scrolling under the pills. */}
      <div
        className={cn(
          "sticky top-16 z-30 hidden [view-transition-name:trip-tabs] md:flex",
          // The header's title and buttons stay clickable around the pills.
          slim
            ? "pointer-events-none mx-auto -mt-16 mb-3 w-full max-w-max-width justify-end pr-[calc(var(--space-edge)+7.25rem)] *:pointer-events-auto"
            : "-mt-19 mb-6 justify-center px-edge",
          stuck && "before:absolute before:inset-x-0 before:top-0 before:-bottom-2 before:bg-background/90 before:backdrop-blur-sm",
        )}
      >
        <TabPills aria-label="Trip sections" items={items} className="relative" />
      </div>

      {/* Phones: floating nav, replaces the global nav inside a trip */}
      <FloatingNav aria-label="Trip sections" items={items} />
    </>
  )
}
