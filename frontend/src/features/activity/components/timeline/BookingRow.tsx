import Link from "next/link"
import { ChevronRight } from "lucide-react"

import { buttonVariants } from "@/components/ui/button"
import { dayRow } from "../../lib/dayRow"
import type { TimelineEntry } from "../../lib/timeline"
import { DayRow } from "./DayRow"
import { EntryArt } from "./EntryArt"

/** Transport or a stay on the itinerary. Read-only here: it is edited in Bookings. */
export function BookingRow({
  entry,
  tripId,
  nowLabel,
  done,
}: {
  entry: Exclude<TimelineEntry, { kind: "activity" }>
  tripId: string
  nowLabel?: string
  done: boolean
}) {
  const row = dayRow(entry)
  return (
    <DayRow
      row={row}
      nowLabel={nowLabel}
      done={done}
      art={<EntryArt entry={entry} row={row} className={nowLabel && "size-12 md:size-12"} />}
      action={
        <Link
          href={`/trips/${tripId}/bookings#booking-${entry.data.id}`}
          aria-label={`Open ${row.title} in Bookings`}
          title="Open in Bookings"
          className={buttonVariants({ variant: "ghost", size: "icon" })}
        >
          <ChevronRight aria-hidden="true" />
        </Link>
      }
    />
  )
}
