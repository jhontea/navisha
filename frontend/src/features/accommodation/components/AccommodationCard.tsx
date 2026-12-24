"use client"

import { memo } from "react"
import { Navigation } from "lucide-react"

import { BookingActions } from "@/components/BookingActions"
import { CopyCode } from "@/components/CopyCode"
import { Fold } from "@/components/Fold"
import { Sticker } from "@/components/Sticker"
import { buttonVariants } from "@/components/ui/button"
import { buildMapsDirectionsToUrl } from "@/features/trip/lib/mapsUrl"
import { formatShortRange, formatWeekdayDate, nightsBetween } from "@/lib/calendar"
import { cn } from "@/lib/utils"
import { ACCOMMODATION_TYPE_LABELS, type Accommodation } from "../types"

interface Props {
  accommodation: Accommodation
  /** Formatted cost of the linked expense, when the stay has one. */
  cost?: string | null
  /** Folded into one line that opens the card, with its dates ("Earlier", "Later"). */
  folded?: string
  onEdit: () => void
  onDelete: () => void
}

/** One stay on solid blue (both themes): check-in, nights, check-out, code and directions. */
export const AccommodationCard = memo(function AccommodationCard({ accommodation: a, cost, folded, onEdit, onDelete }: Props) {
  const type = ACCOMMODATION_TYPE_LABELS[a.accommodation_type] ?? "Stay"
  const nights = nightsBetween(a.check_in, a.check_out)
  const address = a.location_name !== a.name && a.location_name
  const directions = buildMapsDirectionsToUrl({ lat: a.lat, lng: a.lng, name: a.name, address: a.location_name })

  const card = (
    <article data-row-id={folded ? undefined : a.id} className={cn("grid gap-4 bg-cover-blue p-pad text-on-cover md:gap-6", folded ? "rounded-xl" : "rounded-3xl")}>
      <div className="flex items-center gap-3">
        <Sticker name="hotel" size="lg" />
        <div className="min-w-0 flex-1 wrap-anywhere">
          <h3 className="line-clamp-3 font-display text-xl font-extrabold md:text-2xl">{a.name}</h3>
          <p className="text-sm text-on-cover-muted">{[type, cost].filter(Boolean).join(" · ")}</p>
          {address && <p className="line-clamp-2 text-xs text-on-cover-muted md:text-sm">{address}</p>}
        </div>
        <BookingActions label={`${a.name} options`} noun="stay" variant="deep" className="self-start" onEdit={onEdit} onDelete={onDelete} />
      </div>
      <dl className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 tabular-nums">
        <StayEnd label="Check-in" time={a.check_in_time} date={a.check_in} />
        <div>
          <dt className="sr-only">Length</dt>
          {nights !== null && (
            <dd className="rounded-full bg-cover-button-foreground px-3 py-1 text-xs font-extrabold whitespace-nowrap">
              {nights} {nights === 1 ? "night" : "nights"}
            </dd>
          )}
        </div>
        <StayEnd label="Check-out" time={a.check_out_time} date={a.check_out} className="text-right" />
      </dl>
      {a.notes && <p className="line-clamp-3 text-sm whitespace-pre-line text-on-cover-muted wrap-anywhere">{a.notes}</p>}
      {(a.confirmation_number || directions) && (
        <div className="flex flex-wrap gap-3">
          {a.confirmation_number && (
            <CopyCode code={a.confirmation_number} name="Confirmation number" variant="deep" className="flex-1" />
          )}
          {directions && (
            <a
              href={directions}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Directions to ${a.name}`}
              className={buttonVariants({ variant: "cover", className: a.confirmation_number ? undefined : "flex-1" })}
            >
              <Navigation className="fill-current" aria-hidden="true" />
              Directions
            </a>
          )}
        </div>
      )}
    </article>
  )
  if (!folded) return card
  return (
    <Fold
      rowId={a.id}
      art={<Sticker name="hotel" />}
      meta={[folded, formatShortRange(a.check_in, a.check_out), type].filter(Boolean).join(" · ")}
      title={a.name}
    >
      {card}
    </Fold>
  )
})

/** The time in large with its date under it; the date alone when the stay has no time. */
function StayEnd({ label, time, date, className }: { label: string; time?: string | null; date: string; className?: string }) {
  const clock = time?.slice(0, 5)
  const day = formatWeekdayDate(date)
  return (
    <div className={className}>
      <dt className="text-xs text-on-cover-muted md:text-sm">{label}</dt>
      <dd className="text-xl leading-tight font-extrabold md:text-2xl">
        {clock ?? day ?? "—"}
        {clock && day && <span className="block text-xs font-bold tracking-normal text-on-cover-muted md:text-sm">{day}</span>}
      </dd>
    </div>
  )
}
