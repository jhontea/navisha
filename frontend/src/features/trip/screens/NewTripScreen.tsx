"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"
import dynamic from "next/dynamic"
import { loadOrOffline } from "@/lib/loadOrOffline"
import { startRouteProgress } from "@/lib/routeProgress"
import { toast } from "@/lib/toast"

import { PageHeader } from "@/components/PageHeader"
import { useCreateTrip } from "@/features/trip/hooks/useTrips"

const TripForm = dynamic(
  () => loadOrOffline(() => import("@/features/trip/components/TripForm").then((module) => module.TripForm)),
  {
    ssr: false,
    loading: () => (
      <div
        className="grid animate-pulse gap-4 *:rounded-3xl *:bg-skeleton md:grid-cols-[minmax(0,1fr)_minmax(0,1.17fr)] md:gap-x-6"
        aria-hidden="true"
      >
        <div className="h-28 md:h-75" />
        <div className="h-150" />
      </div>
    ),
  },
)

export function NewTripScreen() {
  const router = useRouter()
  const { mutateAsync, isPending } = useCreateTrip()
  // Stays true until the new trip page renders, so the button cannot create a second trip meanwhile.
  const [isNavigating, startTransition] = useTransition()

  return (
    <main className="mx-auto w-full max-w-max-width px-edge pt-4 md:pt-6">
      <PageHeader title="New trip from scratch" className="mb-4 md:mb-6">
        <p className="mt-1 text-xs text-muted-foreground md:text-sm">Choose your dates to set up a page for each day.</p>
      </PageHeader>
      <TripForm
        isSubmitting={isPending || isNavigating}
        onCancel={() => router.back()}
        onSubmit={async (input) => {
          // A failure throws to TripForm, which shows it inline and keeps its values.
          const trip = await mutateAsync(input)
          toast("Trip created.")
          startRouteProgress()
          startTransition(() => router.push(`/trips/${trip.id}`))
        }}
      />
    </main>
  )
}
