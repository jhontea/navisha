import type { ReactNode } from "react"

import { CopyCode } from "@/components/CopyCode"
import { daysBetween, formatClock, formatWeekdayDate } from "@/lib/calendar"
import { cn } from "@/lib/utils"
import { parsePlace, type PlaceLabel } from "../lib/place"
import { transportTypeLabel } from "../lib/transportType"
import type { Transportation } from "../types"
import { TransportArt } from "./TransportArt"

/** The fields the ticket reads; the timeline passes a trimmed transport. */
export type BoardingPassData = Pick<
  Transportation,
  "label" | "operator" | "from_location" | "to_location" | "departure_datetime" | "arrival_datetime"
> & { type: string; reference_number?: string }

/**
 * A transport booking drawn as a ticket (docs/DESIGN.md §5): name and date, origin to
 * destination with their times, then a notched stub with the booking code and details.
 *
 * Times are wall-clock local times without a zone, so no duration is shown:
 * across time zones it would be wrong.
 */
export function BoardingPass({
  transportation: t,
  status,
  details,
  notes,
  showDate = true,
  actions,
  rowId,
  onCard,
  className,
}: {
  transportation: BoardingPassData
  /** Before the name: "Now" or "Next". */
  status?: string
  /** More facts for the stub: trip day, cost. */
  details?: string[]
  notes?: string
  /** False when the context already shows the day (itinerary timeline). */
  showDate?: boolean
  /** The ⋯ menu. */
  actions?: ReactNode
  /** Lets lib/rowFlash tint this ticket after a save or Undo (Bookings list only). */
  rowId?: string
  /** Inside a white card: page-coloured ticket, card-coloured notches. */
  onCard?: boolean
  className?: string
}) {
  const typeLabel = transportTypeLabel(t.type)
  const from = parsePlace(t.from_location)
  const to = parsePlace(t.to_location)
  const depart = formatClock(t.departure_datetime)
  const arrive = formatClock(t.arrival_datetime)
  const shift = daysBetween(t.departure_datetime, t.arrival_datetime)
  const date = showDate && formatWeekdayDate(t.departure_datetime)
  const codes = Boolean(from?.code && to?.code)
  const meta = [t.label && typeLabel, t.operator, ...(details ?? [])].filter(Boolean).join(" · ")
  const hasStub = Boolean(t.reference_number || meta || notes || actions)
  const notch = cn("absolute -top-3.25 size-6 rounded-full", onCard ? "bg-card" : "bg-background")

  return (
    <article
      data-row-id={rowId}
      aria-label={`${typeLabel}${t.label ? ` ${t.label}` : ""}${from ? ` from ${from.name}` : ""}${to ? ` to ${to.name}` : ""}`}
      className={cn("overflow-hidden rounded-xl", onCard ? "bg-background" : "bg-card shadow-card", className)}
    >
      <div className="bg-primary-soft px-pad py-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="min-w-0 truncate rounded-full bg-card px-3 py-1 text-xs font-extrabold tracking-normal text-primary-soft-foreground">
            {[status, t.label || typeLabel].filter(Boolean).join(" · ")}
          </h3>
          {date && <span className="shrink-0 text-xs text-muted-foreground tabular-nums md:text-sm">{date}</span>}
        </div>
        {(from || to || depart || arrive) && (
          <div
            className={cn(
              "mt-2 grid items-center gap-3",
              codes ? "grid-cols-[auto_minmax(0,1fr)_auto]" : "grid-cols-[minmax(0,1fr)_2.5rem_minmax(0,1fr)]",
            )}
          >
            <Endpoint place={from} label="Departs" time={depart} />
            <div className="relative grid place-items-center">
              <span className="absolute inset-x-0 top-1/2 border-t-2 border-dashed border-input" aria-hidden="true" />
              <TransportArt type={t.type} className="relative size-10 rounded-full bg-primary-soft [&_svg]:size-6" />
              <span className="sr-only">to</span>
            </div>
            <Endpoint
              place={to}
              label="Arrives"
              time={arrive}
              align="end"
              suffix={
                shift !== null && shift > 0 ? (
                  <span className="ml-0.5 align-top text-xs">
                    +{shift}
                    <span className="sr-only"> {shift === 1 ? "day" : "days"} later</span>
                  </span>
                ) : null
              }
            />
          </div>
        )}
      </div>
      {hasStub && (
        <div className="relative flex items-start gap-2 border-t-2 border-dashed border-primary-soft-pressed px-pad py-2">
          <span className={cn(notch, "-left-3")} aria-hidden="true" />
          <span className={cn(notch, "-right-3")} aria-hidden="true" />
          <div className="flex min-h-11 min-w-0 flex-1 flex-col justify-center">
            {t.reference_number && (
              <div className="flex min-w-0 items-center gap-2">
                <span className="text-xs text-muted-foreground md:text-sm">Booking</span>
                <CopyCode code={t.reference_number} name="Booking code" className="px-2" />
              </div>
            )}
            {meta && <p className="text-xs text-muted-foreground tabular-nums wrap-anywhere md:text-sm">{meta}</p>}
            {notes && <p className="mt-1 line-clamp-3 text-xs whitespace-pre-line text-foreground wrap-anywhere md:text-sm">{notes}</p>}
          </div>
          {actions}
        </div>
      )}
    </article>
  )
}

function Endpoint({
  place,
  label,
  time,
  suffix,
  align = "start",
}: {
  place: PlaceLabel | null
  label: string
  time: string | null
  suffix?: ReactNode
  align?: "start" | "end"
}) {
  // The place behind a code: its city, else its own name.
  const full = place?.code && place.name !== place.code ? (place.detail ?? place.name) : null
  return (
    <div className={cn("min-w-0 text-foreground", align === "end" && "text-right")}>
      <p
        title={place?.name}
        className={cn(
          "font-display font-extrabold",
          place?.code ? "text-2xl md:text-4xl" : "line-clamp-3 text-sm tracking-tight wrap-anywhere md:text-base",
        )}
      >
        {place ? (place.code ?? place.name) : "—"}
      </p>
      {full && <p className="line-clamp-1 max-w-28 text-xs text-muted-foreground md:max-w-40">{full}</p>}
      {time && (
        <p className="text-xl font-extrabold text-primary-soft-foreground tabular-nums">
          <span className="sr-only">{label} </span>
          {time}
          {suffix}
        </p>
      )}
    </div>
  )
}
