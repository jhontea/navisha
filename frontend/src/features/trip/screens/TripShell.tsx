"use client"

import type { ReactNode } from "react"
import { useEffect, useState, useTransition, ViewTransition } from "react"
import { lazyPreload } from "@/lib/lazyPreload"
import { usePrefetchOnIdle } from "@/lib/usePrefetchOnIdle"
import { isGoneError } from "@/lib/queryPersistence"
import { startRouteProgress } from "@/lib/routeProgress"
import { useOnline } from "@/lib/useOnline"
import Link from "next/link"
import { useParams, usePathname, useRouter } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import { AlertTriangle, RefreshCw } from "lucide-react"
import { ConfirmDialog } from "@/components/ConfirmDialog"
import { EmptyState } from "@/components/EmptyState"
import { Notice } from "@/components/Notice"
import { ResponsiveSheet } from "@/components/ResponsiveSheet"
import { preloadStickers, Sticker } from "@/components/Sticker"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { TripHeader } from "@/features/trip/components/TripHeader"
import { preloadTabParts } from "@/features/trip/components/tabParts"
import { prefetchTripData, TripTabBar } from "@/features/trip/components/TripTabBar"
import { TripMapSkeleton } from "@/features/map/components/TripMapSkeleton"
import { droppedDays, formatDayNumbers } from "@/features/trip/lib/dates"
import { buildTripIcs, icsFileName } from "@/features/trip/lib/ics"
import { tripActivitiesQuery } from "@/features/activity/hooks/useActivities"
import { accommodationApi } from "@/features/accommodation/api"
import { transportationApi } from "@/features/transportation/api"
import { tripApi } from "@/features/trip/api"
import { useDeleteTrip, useDuplicateTrip, useTripHero, useUpdateTrip } from "@/features/trip/hooks/useTrips"
import { tripOverviewApi } from "@/features/trip/overview"
import type { UpdateTripInput } from "@/features/trip/types"
import { isOfflineError } from "@/lib/api"
import { toast } from "@/lib/toast"
import { cn } from "@/lib/utils"

const TripForm = lazyPreload(
  () =>
    import("@/features/trip/components/TripForm").then((m) => {
      m.preloadTripFormPickers()
      return m.TripForm
    }),
  () => <div className="h-96 animate-pulse rounded-xl bg-skeleton" aria-hidden="true" />,
)

const DuplicateTripForm = lazyPreload(
  () => import("@/features/trip/components/DuplicateTripForm").then((m) => m.DuplicateTripForm),
  () => <div className="h-72 animate-pulse rounded-xl bg-skeleton" aria-hidden="true" />,
)

/**
 * Trip shell (V3): header on the trip cover, section tabs
 * (pills on the cover on desktop, floating nav on phones), and the single
 * edit path — a sheet with the full trip form.
 */
export function TripShell({ children }: { children: ReactNode }) {
  const { id: tripId } = useParams<{ id: string }>()
  const router = useRouter()
  const pathname = usePathname()
  // The map takes the height the cover would use.
  const slim = pathname.endsWith("/map")
  const { data: trip, isLoading, isError, error, refetch, isFetching } = useTripHero(tripId)
  const { mutateAsync: updateTrip, isPending: isUpdating } = useUpdateTrip(tripId)
  const { mutate: deleteTrip, isPending: isDeleteRunning, isSuccess: isDeleted } = useDeleteTrip()
  // Stays busy after success too, so the button cannot re-arm while the dialog animates out.
  const isDeleting = isDeleteRunning || isDeleted
  const { mutateAsync: duplicateTrip, isPending: isDuplicatingCopy } = useDuplicateTrip(tripId)
  // The duplicate sheet stays busy until the copy's page renders, so it cannot make a second copy.
  const [isOpeningCopy, startTransition] = useTransition()
  const isDuplicating = isDuplicatingCopy || isOpeningCopy

  const [editOpen, setEditOpen] = useState(false)
  const [duplicateOpen, setDuplicateOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [checkingDays, setCheckingDays] = useState(false)
  // Kept after closing so the dialog's text holds still while it animates out.
  const [dropDays, setDropDays] = useState<{
    open: boolean
    count: number
    names: string
    answer: (confirmed: boolean) => void
  } | null>(null)
  const queryClient = useQueryClient()
  const online = useOnline()
  // 403 too: the trip is no longer yours, and its saved copy is dropped the same way.
  const isNotFound = isGoneError(error)
  // The data of all five tabs (every day too, for instant day switches), saved so each opens offline.
  usePrefetchOnIdle(() => prefetchTripData(queryClient, tripId))
  usePrefetchOnIdle(preloadTabParts)
  usePrefetchOnIdle(preloadStickers)
  // Offline, from the service worker's cache, so the first day switch shows icons, not placeholders.
  useEffect(() => {
    if (!navigator.onLine) void preloadStickers().catch(() => {})
  }, [])

  // During persisted-query restoration there can briefly be no data while
  // isLoading is false. Keep the skeleton until data or a real error arrives.
  if (!trip && (isLoading || !isError)) {
    if (slim) {
      return (
        <div className="mx-auto w-full max-w-max-width md:px-edge">
          <div className="flex h-17 items-center gap-3 px-edge md:h-19 md:px-0">
            <Skeleton variant="circle" className="size-11" />
            <Skeleton className="h-8 w-48" />
          </div>
          <TripMapSkeleton />
        </div>
      )
    }
    return (
      <div className="mx-auto w-full max-w-max-width md:px-edge">
        <Skeleton className="h-30 w-full rounded-none rounded-b-3xl md:h-44 md:rounded-3xl" />
        {/* Tall enough that the desktop footer stays off screen until the tab renders (no layout shift). */}
        <div className="mt-6 space-y-3 px-edge md:px-0">
          <Skeleton className="h-14 w-full rounded-xl" />
          <Skeleton className="h-112 w-full rounded-xl" />
        </div>
      </div>
    )
  }

  // A trip deleted on another device is gone even when a saved copy is still here. Deleting it
  // from this page also refetches it to a 404, but isDeleting is already true by then.
  if (!trip || (isNotFound && !isDeleting)) {
    return (
      <div className="mx-auto w-full max-w-xl px-edge py-6">
        <Card>
          <EmptyState
            titleAs="h1"
            illustration={isNotFound ? <Sticker name="beach" className="size-16 md:size-16" /> : undefined}
            icon={AlertTriangle}
            title={isNotFound ? "Trip not found" : "Couldn't load this trip"}
            description={
              isNotFound
                ? "This trip may have been deleted or you no longer have access to it."
                : "There may be a temporary connection or server problem. Try loading it again."
            }
            action={
              <div className="flex flex-col items-center gap-2">
                {!isNotFound && isError && (
                  <Button type="button" disabled={isFetching} aria-busy={isFetching} onClick={() => void refetch()}>
                    <RefreshCw className={cn(isFetching && "animate-spin")} aria-hidden="true" />
                    {isFetching ? "Trying again…" : "Try again"}
                  </Button>
                )}
                <Link href="/trips" className={buttonVariants({ variant: isNotFound ? "default" : "ghost" })}>
                  Back to Trips
                </Link>
              </div>
            }
          />
        </Card>
      </div>
    )
  }

  const onDelete = () => {
    if (isDeleting) return
    deleteTrip(tripId, {
      onSuccess: () => {
        // Closed right away (not held until /trips renders): nothing is left to click. The refetch
        // of the deleted trip ends in a 404 after the mutation turned isPending into isSuccess
        // (it starts in useDeleteTrip's onSuccess), so isDeleting stays true and "Trip not found" never shows.
        setConfirmDelete(false)
        toast("Trip deleted.")
        startRouteProgress()
        router.push("/trips")
      },
      onError: (error) => {
        if (!isOfflineError(error)) toast("Couldn't delete this trip. Try again.", "error")
      },
    })
  }

  // Fetched on click (same query keys as the tabs) so the page doesn't load bookings it isn't showing.
  const onAddToCalendar = async () => {
    if (exporting) return
    setExporting(true)
    try {
      const [fullTrip, activities, transports, stays] = await Promise.all([
        // The hero's trip can still be the list item, which has no days.
        queryClient.ensureQueryData({
          queryKey: ["trips", "detail", tripId],
          queryFn: () => tripApi.get(tripId),
        }),
        queryClient.fetchQuery(tripActivitiesQuery(tripId)),
        queryClient.fetchQuery({
          queryKey: ["transportations", "list", tripId],
          queryFn: () => transportationApi.list(tripId),
        }),
        queryClient.fetchQuery({
          queryKey: ["accommodations", "list", tripId],
          queryFn: () => accommodationApi.list(tripId),
        }),
      ])
      const { text, count } = buildTripIcs({
        trip: fullTrip,
        activitiesByDay: activities.items_by_day ?? {},
        transports: transports.items ?? [],
        stays: stays.items ?? [],
      })
      if (count === 0) {
        toast("No timed plans to add yet. Add times to activities or bookings first.")
        return
      }
      const url = URL.createObjectURL(new Blob([text], { type: "text/calendar;charset=utf-8" }))
      const link = document.createElement("a")
      link.href = url
      link.download = icsFileName(trip.title)
      document.body.appendChild(link)
      link.click()
      link.remove()
      // Safari may start the download after click() returns; revoke later.
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      toast("Calendar file downloaded.")
    } catch {
      toast("Couldn't export your calendar. Try again.", "error")
    } finally {
      setExporting(false)
    }
  }

  // New dates delete the days left outside. The server refuses when one still has
  // activities, but drops titles and notes silently, so ask before those go.
  // Always read the saved days: a stale page may not show days added elsewhere.
  const confirmDroppedDays = async (input: UpdateTripInput) => {
    if (!input.start_date || !input.end_date) return true
    setCheckingDays(true)
    let overview
    try {
      overview = await tripOverviewApi.get(tripId)
    } finally {
      setCheckingDays(false)
    }
    const dropped = droppedDays(
      overview.trip.days,
      overview.trip.start_date,
      input.start_date,
      input.end_date,
      !!input.shift_plans,
    )
    if (dropped.some((day) => overview.activity_count_by_day[day.id] > 0)) return true
    if (!dropped.some((day) => day.title || day.notes)) return true
    return new Promise<boolean>((resolve) =>
      setDropDays({
        open: true,
        count: dropped.length,
        names: formatDayNumbers(dropped.map((day) => day.day_number)),
        answer: resolve,
      }),
    )
  }

  // A promise settles once, so a later answer (close after confirm) changes nothing.
  const answerDropDays = (confirmed: boolean) => {
    if (!dropDays) return
    dropDays.answer(confirmed)
    setDropDays({ ...dropDays, open: false })
  }

  return (
    <>
      <TripHeader
        trip={trip}
        slim={slim}
        // These are rare actions, so fetch their forms only once the menu shows intent.
        onActionsOpen={() => {
          void TripForm.preload().catch(() => {})
          void DuplicateTripForm.preload().catch(() => {})
        }}
        onEdit={() => setEditOpen(true)}
        onDuplicate={() => setDuplicateOpen(true)}
        onAddToCalendar={() => void onAddToCalendar()}
        onDelete={() => setConfirmDelete(true)}
      />
      <TripTabBar tripId={tripId} slim={slim} />

      {/* Offline, the OfflineBanner already says why nothing is new. */}
      {isError && online && (
        <div className="mx-auto w-full max-w-max-width px-edge pt-4 md:pt-6">
          <Notice tone="warning" title="Showing the last loaded trip" className="mb-0">
            Recent changes may not be visible yet.
            {/* Every list on screen that failed, not just the trip: they show saved data without their own retry. */}
            <Button
              type="button"
              variant="white"
              className="mt-3 flex"
              disabled={isFetching}
              onClick={() => void queryClient.refetchQueries({ type: "active", predicate: (q) => q.state.status === "error" })}
            >
              <RefreshCw className={cn(isFetching && "animate-spin")} aria-hidden="true" />
              {isFetching ? "Refreshing…" : "Refresh"}
            </Button>
          </Notice>
        </div>
      )}

      {/* Tab switch crossfade (DESIGN.md §6): a new key per tab pairs old and new content. */}
      <ViewTransition key={pathname} name="trip-tab" share="auto" enter="auto" default="none">
        <div data-vt-fallback>{children}</div>
      </ViewTransition>

      <ResponsiveSheet
        open={editOpen}
        // Stay open while checking the days, so the warning cannot appear after the form is gone.
        onOpenChange={(open) => !checkingDays && setEditOpen(open)}
        title="Edit trip"
      >
        <TripForm
          initial={trip}
          isSubmitting={isUpdating || checkingDays}
          onCancel={() => setEditOpen(false)}
          // A failure throws to TripForm, which shows it inline.
          onSubmit={async ({ start_date, end_date, ...rest }, dates) => {
            // Unchanged dates stay out, so a stale page cannot undo dates saved elsewhere.
            const input: UpdateTripInput = dates.changed
              ? { ...rest, start_date, end_date, ...(dates.shift && { shift_plans: true }) }
              : rest
            if (!(await confirmDroppedDays(input))) return
            await updateTrip(input)
            setEditOpen(false)
            toast("Trip details updated.")
          }}
        />
      </ResponsiveSheet>

      <ResponsiveSheet
        open={duplicateOpen}
        // Stay open while the copy is being made; closing would not cancel it.
        onOpenChange={(open) => !isDuplicating && setDuplicateOpen(open)}
        title="Duplicate trip"
      >
        <DuplicateTripForm
          trip={trip}
          isSubmitting={isDuplicating}
          onCancel={() => setDuplicateOpen(false)}
          // A failure throws to DuplicateTripForm, which shows it inline.
          onSubmit={async (input) => {
            const copy = await duplicateTrip(input)
            toast("Trip duplicated.")
            startRouteProgress()
            // Closing inside the transition keeps the sheet up until the copy's page commits.
            startTransition(() => {
              setDuplicateOpen(false)
              router.push(`/trips/${copy.id}`)
            })
          }}
        />
      </ResponsiveSheet>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={`Delete "${trip.title}"?`}
        description="This permanently removes the trip with all its days, activities, bookings and expenses."
        confirmLabel="Delete trip"
        destructive
        isPending={isDeleting}
        closeOnConfirm={false}
        onConfirm={onDelete}
      />

      <ConfirmDialog
        open={dropDays?.open ?? false}
        onOpenChange={(open) => !open && answerDropDays(false)}
        title={`Delete ${dropDays?.names ?? ""}?`}
        description={
          dropDays?.count === 1
            ? "It falls outside the new dates. Its title and notes will be lost."
            : "They fall outside the new dates. Their titles and notes will be lost."
        }
        confirmLabel="Delete and save"
        cancelLabel="Keep editing"
        destructive
        // The confirm button does not close the dialog by itself.
        onConfirm={() => answerDropDays(true)}
        // The locked Save button lost focus; without this, focus can land behind the sheet.
        finalFocus={() => document.getElementById("travel-dates")}
      />
    </>
  )
}
