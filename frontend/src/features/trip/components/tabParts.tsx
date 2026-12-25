"use client"

import { DayActivitiesSkeleton } from "@/features/activity/components/DayActivitiesSkeleton"
import { TripMapSkeleton } from "@/features/map/components/TripMapSkeleton"
import { TripSummarySkeleton } from "@/features/summary/components/SummarySkeleton"
import { lazyPreload } from "@/lib/lazyPreload"

// The parts the tabs load with dynamic(), declared once for the tabs and TripShell: the bundler
// gives each import() site its own files, so a preload from anywhere else would fetch other files
// than the ones the tab loads. lazyPreload: offline without the saved file, a note, not an error page.
export const DayActivities = lazyPreload(
  () => import("@/features/activity/components/DayActivities").then((m) => m.DayActivities),
  () => <DayActivitiesSkeleton />,
)
export const DayMap = lazyPreload(
  () => import("@/features/map/components/DayMap").then((m) => m.DayMap),
  () => <div className="h-full animate-pulse bg-skeleton" aria-hidden="true" />,
)
// Map libraries are heavy; they load only inside the map itself.
export const TripMap = lazyPreload(() => import("@/features/map/components/TripMap").then((m) => m.TripMap), () => <TripMapSkeleton />)
export const TripSummaryCard = lazyPreload(
  () => import("@/features/summary/components/TripSummaryCard").then((m) => m.TripSummaryCard),
  () => <TripSummarySkeleton />,
)

/** Fetched at idle by TripShell so the service worker keeps them. Not the map library, nor the forms. */
export const preloadTabParts = () => Promise.all([DayActivities, DayMap, TripMap, TripSummaryCard].map((part) => part.preload()))
