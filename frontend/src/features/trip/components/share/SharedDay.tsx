import { ExternalLink, StickyNote } from "lucide-react"

import { Card } from "@/components/ui/card"
import { PlanRow } from "@/features/activity/components/PlanRow"
import { dayRow } from "@/features/activity/lib/dayRow"
import { normalizeExternalUrl } from "@/features/activity/lib/externalUrl"
import { buildStaticItems, interleaveTimeline } from "@/features/activity/lib/timeline"
import { hasValidCoords } from "../../lib/mapsUrl"
import type { PublicAccommodation, PublicTransportation, PublicTripDay } from "../../types"

/**
 * The selected day of a shared trip, read only: transport and stays placed between
 * activities by time, the same rule as the itinerary.
 */
export function SharedDay({
  day,
  transportations,
  accommodations,
  selectedActivityId,
  onSelectActivity,
}: {
  day: PublicTripDay
  transportations: PublicTransportation[]
  accommodations: PublicAccommodation[]
  selectedActivityId: string | null
  /** Set while the map is next to the list. */
  onSelectActivity?: (activityId: string) => void
}) {
  // Links made before notes were shared omit the type: a place.
  const activities = day.activities.map((a) => ({ ...a, type: a.type ?? "location" }))
  const entries = interleaveTimeline(activities, buildStaticItems(transportations, accommodations, day.date))
  const date = new Date(`${day.date}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" })

  return (
    <Card render={<section aria-labelledby={`day-heading-${day.id}`} />}>
      <p className="text-xs text-muted-foreground md:text-sm">
        Day {day.day_number} · {date}
      </p>
      <h2
        id={`day-heading-${day.id}`}
        className="mb-2 font-display text-2xl font-extrabold text-balance wrap-anywhere text-foreground md:mb-3 md:text-4xl"
      >
        {day.title || (entries.length === 0 ? "No plans yet" : "Plans for the day")}
      </h2>
      {entries.length === 0 && <p className="text-muted-foreground">Nothing planned for this day.</p>}
      <div className="flex flex-col gap-3">
        {entries.map((entry) => {
          const row = dayRow(entry)
          if (entry.kind !== "activity") return <PlanRow key={row.key} entry={entry} row={row} />
          const { id, type, title, payload } = entry.activity
          if (type === "note") {
            return (
              <div key={row.key} className="flex items-start gap-3 rounded-xl bg-primary-soft px-4 py-3 text-sm text-primary-soft-foreground">
                <StickyNote className="size-5 shrink-0 text-primary" aria-hidden="true" />
                <div className="min-w-0 wrap-anywhere">
                  <h3 className="tracking-normal">
                    {row.start && <span className="tabular-nums">{row.start} </span>}
                    {title}
                  </h3>
                  {payload.content && <p className="whitespace-pre-line">{payload.content}</p>}
                </div>
              </div>
            )
          }
          const website = payload.external_url ? normalizeExternalUrl(payload.external_url) : null
          return (
            <PlanRow
              key={row.key}
              id={`activity-${id}`}
              entry={entry}
              row={{ ...row, meta: [row.end && `Until ${row.end}`, row.meta].filter(Boolean).join(" · ") }}
              selected={selectedActivityId === id}
              onSelect={onSelectActivity && hasValidCoords(payload.lat, payload.lng) ? () => onSelectActivity(id) : undefined}
            >
              {website && (
                <a
                  href={website}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Website of ${title}`}
                  className="relative inline-flex min-h-11 items-center gap-1.5 text-sm font-extrabold text-primary hover:underline"
                >
                  <ExternalLink className="size-4" aria-hidden="true" />
                  Website
                </a>
              )}
            </PlanRow>
          )
        })}
      </div>
    </Card>
  )
}
