"use client"

import { memo } from "react"

import { BookingActions } from "@/components/BookingActions"
import { Fold } from "@/components/Fold"
import { formatClock, formatShortRange, tripDayNumber } from "@/lib/calendar"
import { parsePlace } from "../lib/place"
import { transportTypeLabel } from "../lib/transportType"
import type { Transportation } from "../types"
import { BoardingPass } from "./BoardingPass"
import { TransportArt } from "./TransportArt"

interface Props {
  transportation: Transportation
  days?: { date: string; day_number: number }[]
  cost?: string | null
  /** "Now" or "Next" on the first ticket. */
  status?: string
  /** Over: folded into one line that opens the ticket. */
  earlier?: boolean
  onEdit: () => void
  onDelete: () => void
}

/** One transport booking as a ticket, with the ⋯ menu and its notes. */
export const TransportationCard = memo(function TransportationCard({
  transportation: t,
  days = [],
  cost,
  status,
  earlier,
  onEdit,
  onDelete,
}: Props) {
  const name = t.label || transportTypeLabel(t.type)
  const day = tripDayNumber(t.departure_datetime, days)
  const ticket = (
    <BoardingPass
      rowId={earlier ? undefined : t.id}
      transportation={t}
      status={status}
      details={[day && `Day ${day}`, cost].filter((d): d is string => Boolean(d))}
      notes={t.notes}
      onCard={earlier}
      actions={<BookingActions label={`${name} options`} noun="transport" className="-mr-3" onEdit={onEdit} onDelete={onDelete} />}
    />
  )
  if (!earlier) return ticket

  const end = (location: string, time: string | null) => {
    const place = parsePlace(location)
    return [place && (place.code ?? place.name), formatClock(time)].filter(Boolean).join(" ")
  }
  return (
    <Fold
      rowId={t.id}
      art={<TransportArt type={t.type} />}
      meta={["Earlier", formatShortRange(t.departure_datetime ?? t.arrival_datetime, null), name].filter(Boolean).join(" · ")}
      title={[end(t.from_location, t.departure_datetime), end(t.to_location, t.arrival_datetime)].filter(Boolean).join(" – ")}
    >
      {ticket}
    </Fold>
  )
})
