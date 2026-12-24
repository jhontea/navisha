"use client"

import { useState } from "react"
import { useParams } from "next/navigation"
import { BedDouble, Plane, Plus } from "lucide-react"

import { buttonVariants } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { AccommodationSection } from "@/features/accommodation/components/AccommodationSection"
import { AddStaySheet } from "@/features/accommodation/components/AddStaySheet"
import { useAccommodations } from "@/features/accommodation/hooks/useAccommodations"
import { PasteConfirmation } from "@/features/bookingimport/components/PasteConfirmation"
import { AddTransportationSheet } from "@/features/transportation/components/AddTransportationSheet"
import { TransportationSection } from "@/features/transportation/components/TransportationSection"
import { useTransportations } from "@/features/transportation/hooks/useTransportations"
import { NightsCard, NightsSkeleton } from "@/features/trip/components/NightsCard"
import { useTrip } from "@/features/trip/hooks/useTrips"
import { toLocalISODate } from "@/features/trip/lib/status"
import { usePendingDeletes } from "@/lib/pendingDeletes"
import { useNow } from "@/lib/useNow"

/** Bookings = the nights at a glance, then stays and transport. */
export function BookingsScreen() {
  const { id } = useParams<{ id: string }>()
  const { data: trip } = useTrip(id)
  const stays = useAccommodations(id)
  const transports = useTransportations(id)
  const pendingDeletes = usePendingDeletes()
  const today = toLocalISODate(useNow())
  const [adding, setAdding] = useState<"transport" | "stay" | null>(null)

  const baseCurrency = trip?.base_currency ?? "IDR"
  const days = trip?.days ?? []
  const kept = <T extends { id: string }>(items: T[] = []) => items.filter((x) => !pendingDeletes.has(x.id))
  const section = { tripId: id, tripBaseCurrency: baseCurrency, days }

  return (
    <main className="mx-auto flex w-full max-w-max-width flex-col gap-4 px-edge pt-4 md:gap-6 md:pt-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <h2 className="font-display text-2xl font-extrabold text-foreground md:text-4xl">Travel bookings</h2>
        <div className="flex gap-3 *:flex-auto *:px-3 md:*:px-4">
          <PasteConfirmation tripId={id} tripBaseCurrency={baseCurrency} days={days} destination={trip?.description} />
          <DropdownMenu>
            <DropdownMenuTrigger className={buttonVariants()}>
              <Plus aria-hidden="true" />
              Add booking
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuItem onClick={() => setAdding("transport")}>
                <Plane aria-hidden="true" />
                Add transport
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setAdding("stay")}>
                <BedDouble aria-hidden="true" />
                Add stay
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {stays.data && transports.data && days.length > 0 ? (
        <NightsCard days={days} stays={kept(stays.data.items)} transports={kept(transports.data.items)} today={today} />
      ) : (
        // A list that failed says so below; half a count here would be wrong.
        !stays.isError && !transports.isError && <NightsSkeleton />
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 md:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)] md:gap-6">
        <AccommodationSection {...section} destination={trip?.description} onAdd={() => setAdding("stay")} />
        <TransportationSection {...section} onAdd={() => setAdding("transport")} />
      </div>

      <AddTransportationSheet
        tripId={id}
        tripBaseCurrency={baseCurrency}
        open={adding === "transport"}
        onOpenChange={(open) => !open && setAdding(null)}
      />
      <AddStaySheet
        tripId={id}
        tripBaseCurrency={baseCurrency}
        open={adding === "stay"}
        onOpenChange={(open) => !open && setAdding(null)}
        days={days}
        destination={trip?.description}
      />
    </main>
  )
}
