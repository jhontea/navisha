"use client"

import Link from "next/link"
import { useEffect, useState } from "react"

import { Sticker } from "@/components/Sticker"
import { buttonVariants } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { formatElapsed } from "../lib/generateJob"
import { planName } from "../lib/tripDetails"

/** The wait for an itinerary: the real time since the job started, not rotating filler. */
export function PlanWaiting({
  headingId,
  destination,
  startDate,
  endDate,
  startedAt,
}: {
  headingId: string
  destination: string
  startDate: string
  endDate: string
  /** When the job started (ISO). Counts from now when not known yet. */
  startedAt?: string
}) {
  const [mountedAt] = useState(() => Date.now())
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  const parsed = startedAt ? Date.parse(startedAt) : Number.NaN
  const origin = Number.isFinite(parsed) ? parsed : mountedAt
  const name = planName(destination, startDate, endDate)

  return (
    <Card
      render={<section aria-labelledby={headingId} />}
      className="mx-auto flex max-w-190 flex-col items-center gap-3 py-8 text-center md:py-10"
    >
      <Sticker name="flight" size="lg" className="animate-drift" />
      <h1
        id={headingId}
        tabIndex={-1}
        className="font-display text-2xl font-extrabold text-balance wrap-anywhere text-foreground outline-hidden md:text-4xl"
      >
        Planning {name.startsWith("Your") ? "your trip" : name}
      </h1>
      <p role="timer" className="text-2xl font-extrabold text-primary tabular-nums">
        {formatElapsed(now - origin)}
      </p>
      <p className="max-w-72 text-xs text-muted-foreground md:text-sm">
        This usually takes 1 to 3 minutes. You can leave this page and come back, it keeps going.
      </p>
      <Link href="/trips" className={buttonVariants({ variant: "soft", className: "mt-1" })}>
        Go to Trips
      </Link>
    </Card>
  )
}
