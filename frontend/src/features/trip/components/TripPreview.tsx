import Link from "next/link"
import { ChevronRight } from "lucide-react"

import { Sticker } from "@/components/Sticker"
import { Card } from "@/components/ui/card"
import { getInclusiveDayCount } from "../lib/dates"
import { formatTripRange } from "../lib/home"
import { DateTiles } from "./DateTiles"
import { TripCover } from "./TripCard"

/** The cover a new trip will get, filled in while the form is typed. */
export function TripPreview({
  title,
  destination,
  startDate,
  endDate,
}: {
  title: string
  destination: string
  startDate: string
  endDate: string
}) {
  const days = getInclusiveDayCount(startDate, endDate)
  return (
    <section
      aria-label="Trip preview"
      className="relative flex min-h-28 items-start justify-between gap-3 overflow-hidden rounded-3xl p-pad text-on-cover md:min-h-75 md:flex-col"
    >
      <TripCover
        trip={{ cover_image_url: "", description: destination }}
        priority
        sizes="(min-width: 60rem) 560px, 100vw"
        className="absolute inset-0 h-full w-full"
      />
      <div className="absolute inset-0 bg-linear-to-b from-shade/80 to-shade/55 md:via-shade/55 md:to-shade/10" aria-hidden="true" />
      <div className="relative min-w-0">
        <p className="hidden text-sm text-on-cover-muted md:block">Trip preview</p>
        <h2 className="line-clamp-3 font-display text-xl font-extrabold wrap-anywhere md:text-2xl">
          {title.trim() || destination.split(",")[0].trim() || "New trip"}
        </h2>
        <p className="text-sm text-on-cover-muted tabular-nums">
          {days ? formatTripRange(startDate, endDate) : "Choose your dates"}
          {days && (
            <span className="hidden md:inline">
              {" "}
              · {days} {days === 1 ? "day" : "days"}
            </span>
          )}
        </p>
      </div>
      <DateTiles
        start={startDate}
        end={endDate}
        max={5}
        className="relative shrink-0 *:*:bg-cover-button *:*:text-cover-button-foreground max-md:*:nth-[n+4]:hidden"
      />
    </section>
  )
}

/** Link to AI Plan that takes along what the New trip form already holds. */
export function AIPlanLink({
  destination,
  startDate,
  endDate,
  baseCurrency,
  inert,
}: {
  destination: string
  startDate: string
  endDate: string
  baseCurrency: string
  /** While the trip is being created, so leaving cannot race with opening it. */
  inert?: boolean
}) {
  const params = new URLSearchParams()
  if (destination.trim()) params.set("destination", destination.trim())
  if (startDate) params.set("start_date", startDate)
  if (endDate) params.set("end_date", endDate)
  if (baseCurrency) params.set("base_currency", baseCurrency)

  return (
    <Card
      inert={inert}
      render={<Link href={`/trips/generate?${params}`} />}
      className="flex items-center gap-3 md:self-start"
    >
      <Sticker name="flight" />
      <span className="min-w-0 flex-1">
        <span className="block font-display text-xl leading-tight font-extrabold text-foreground">Prefer an AI draft?</span>
        <span className="block text-xs text-muted-foreground md:text-sm">Use these dates and destination</span>
      </span>
      <span className="flex shrink-0 items-center gap-1 text-sm font-extrabold text-primary">
        AI Plan
        <ChevronRight className="size-5" aria-hidden="true" />
      </span>
    </Card>
  )
}
