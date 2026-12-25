"use client"

import { useParams } from "next/navigation"

import { useTrip } from "@/features/trip/hooks/useTrips"
import { TripMap } from "@/features/trip/components/tabParts"
import { TripMapSkeleton } from "../components/TripMapSkeleton"

export function TripMapScreen() {
  const { id } = useParams<{ id: string }>()
  const { data: trip } = useTrip(id)

  return (
    <main className="mx-auto w-full max-w-max-width md:px-edge md:pb-8">
      {trip ? <TripMap tripId={id} days={trip.days} destination={trip.description} /> : <TripMapSkeleton />}
    </main>
  )
}
