"use client"

import { useEffect, useState } from "react"
import Link from "next/link"

import { BrandLogo } from "@/components/BrandLogo"
import { EmptyState } from "@/components/EmptyState"
import { Sticker } from "@/components/Sticker"
import { buttonVariants } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { sharedTripUrl } from "../../lib/sharedTrip"
import type { PublicItinerary } from "../../types"
import { SharedTripView } from "./SharedTripView"

export type SharedTripResult =
  | { status: "ready"; trip: PublicItinerary }
  | { status: "expired" | "missing" }

/**
 * Public, read-only view of a trip opened from a share link. The route
 * renders it with the trip already fetched on the server (`initial`); the
 * client fetch is only a fallback when the server could not reach the API.
 */
export function SharedTripPage({ token, initial }: { token: string; initial?: SharedTripResult }) {
  const [trip, setTrip] = useState<PublicItinerary | null>(initial?.status === "ready" ? initial.trip : null)
  const [status, setStatus] = useState<"loading" | "ready" | "expired" | "missing">(initial?.status ?? "loading")

  useEffect(() => {
    if (!token || initial) return
    fetch(sharedTripUrl(token), {
      cache: "no-store",
      referrerPolicy: "no-referrer",
    })
      .then(async (response) => {
        if (response.status === 410) return setStatus("expired")
        if (!response.ok) return setStatus("missing")
        setTrip(await response.json())
        setStatus("ready")
      })
      .catch(() => setStatus("missing"))
  }, [token, initial])

  const ready = status === "ready" && trip
  return (
    <div className="mx-auto min-h-screen max-w-max-width px-edge">
      <div className="flex min-h-17 items-center justify-between gap-3 md:min-h-19">
        <Link href="/" className="flex min-h-11 items-center rounded-full" aria-label="Navisha home">
          <BrandLogo />
        </Link>
        {ready && (
          <Link href="/" className={buttonVariants({ variant: "white" })}>
            Plan your own trip
          </Link>
        )}
      </div>
      <main className="pb-8" aria-busy={status === "loading"}>
        {ready ? (
          <SharedTripView trip={trip} />
        ) : status === "loading" ? (
          <SharedTripSkeleton />
        ) : (
          <Card className="mx-auto mt-8 max-w-140">
            <EmptyState
              titleAs="h1"
              illustration={status === "expired" ? <Sticker name="ticket" className="size-16 md:size-16" /> : undefined}
              title={status === "expired" ? "This link has expired" : "This trip isn’t available"}
              description="Ask the trip owner to send you a new share link."
              action={
                <Link href="/" className={buttonVariants()}>
                  Go to Navisha
                </Link>
              }
            />
          </Card>
        )}
      </main>
    </div>
  )
}

function SharedTripSkeleton() {
  return (
    <div role="status" className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.12fr)] md:gap-6">
      <span className="sr-only">Loading trip…</span>
      <div className="flex flex-col gap-4">
        <Skeleton className="h-50 rounded-3xl md:h-65" />
        <Skeleton className="h-14 rounded-xl" />
        <Card className="flex flex-col gap-4">
          <Skeleton className="h-10 w-3/5" />
          {[1, 2, 3].map((row) => (
            <Skeleton key={row} className="h-14 rounded-xl" />
          ))}
        </Card>
      </div>
      <Skeleton className="hidden min-h-140 rounded-xl md:block" />
    </div>
  )
}
