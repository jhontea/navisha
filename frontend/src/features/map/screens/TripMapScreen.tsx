"use client"

import dynamic from "next/dynamic"
import { useParams } from "next/navigation"

import { useTrip } from "@/features/trip/hooks/useTrips"
import { TripMapSkeleton } from "../components/TripMapSkeleton"

// Map libraries are heavy; load them only on this tab.
const TripMap = dynamic(() => import("../components/TripMap").then((m) => m.TripMap), { ssr: false, loading: TripMapSkeleton })

export function TripMapScreen() {
  const { id } = useParams<{ id: string }>()
  const { data: trip } = useTrip(id)

  return (
    <main className="mx-auto w-full max-w-max-width md:px-edge md:pb-8">
      {trip ? <TripMap tripId={id} days={trip.days} destination={trip.description} /> : <TripMapSkeleton />}
    </main>
  )
}
