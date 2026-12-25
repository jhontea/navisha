import { useState, type MouseEvent } from "react"
import { useSortable } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { AlertCircle, ArrowDown, ArrowUp, CalendarArrowUp, Check, ExternalLink, MapPin, MoreHorizontal, Pencil, Trash2 } from "lucide-react"

import { Button, buttonVariants } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { buildMapsPinUrl } from "@/features/trip/lib/mapsUrl"
import { cn } from "@/lib/utils"
import { dayRow } from "../../lib/dayRow"
import { normalizeExternalUrl } from "../../lib/externalUrl"
import type { Activity, LocationPayload, NotePayload, TodoPayload } from "../../types"
import { DayRow } from "./DayRow"
import { EntryArt } from "./EntryArt"

export const dragHandleId = (activityId: string) => `drag-${activityId}`

/** Clicks on a control inside the row must not also select the row. */
const stop = (event: MouseEvent) => event.stopPropagation()

/**
 * An activity on the itinerary. Its picture is the drag handle; in select mode a checkbox takes
 * its place and reordering is off.
 */
export function ActivityRow({
  activity,
  nowLabel,
  done,
  onEdit,
  onDelete,
  onMove,
  canMoveUp,
  canMoveDown,
  onMoveToDay,
  onToggleTodo,
  overlapTitles,
  selectMode,
  isSelected,
  onToggleSelect,
  isFocused,
  onFocus,
}: {
  activity: Activity
  nowLabel?: string
  done: boolean
  onEdit: () => void
  onDelete: () => void
  /** One place up (-1) or down (1). */
  onMove: (step: -1 | 1) => void
  canMoveUp: boolean
  canMoveDown: boolean
  /** Opens the day picker; left out when the trip has one day. */
  onMoveToDay?: () => void
  onToggleTodo: (itemId: string) => void
  overlapTitles: string[]
  selectMode: boolean
  isSelected: boolean
  onToggleSelect: () => void
  /** Highlighted because it is selected on the map. */
  isFocused: boolean
  onFocus: () => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging, setActivatorNodeRef } = useSortable({
    id: activity.id,
    disabled: selectMode,
  })
  const entry = { kind: "activity", activity } as const
  const row = dayRow(entry)
  const location = activity.type === "location" ? (activity.payload as LocationPayload | null) : null
  const needsReview = location?.location_verification === "needs_review"
  const { mapsUrl, linkUrl } = activityLinks(location)

  const art = selectMode ? (
    // eslint-disable-next-line no-restricted-syntax -- custom role=checkbox in the picture's place
    <button
      type="button"
      role="checkbox"
      aria-checked={isSelected}
      aria-label={`Select ${activity.title}`}
      onClick={(event) => {
        stop(event)
        onToggleSelect()
      }}
      className="-m-1.5 grid size-11 place-items-center rounded-full md:-m-0.5"
    >
      <span
        className={cn(
          "grid size-6 place-items-center rounded-md border-2",
          isSelected ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground bg-card",
        )}
      >
        {isSelected && <Check className="size-4" strokeWidth={3} aria-hidden="true" />}
      </span>
    </button>
  ) : (
    <div
      ref={setActivatorNodeRef}
      id={dragHandleId(activity.id)}
      aria-label={`Reorder ${activity.title}`}
      title="Drag to reorder"
      // The negative margin gives a 44px handle around a 32 or 40px picture.
      className={cn(
        "grid size-11 cursor-grab touch-none place-items-center rounded-full active:cursor-grabbing",
        nowLabel ? "size-12" : "-m-1.5 md:-m-0.5",
      )}
      {...attributes}
      {...listeners}
    >
      <EntryArt entry={entry} row={row} className={nowLabel && "size-12 md:size-12"} />
    </div>
  )

  return (
    <div
      ref={setNodeRef}
      id={`activity-${activity.id}`}
      // Translate only: Transform adds scaleY to match the hovered row, stretching the dragged one.
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn("scroll-my-24", isDragging && "relative z-50 opacity-60")}
    >
      <DayRow
        row={row}
        art={art}
        nowLabel={nowLabel}
        done={done && !isDragging}
        selected={isFocused || (selectMode && isSelected)}
        data-row-id={activity.id}
        onClick={selectMode ? onToggleSelect : onFocus}
        className="cursor-pointer"
        action={
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={`Actions for ${activity.title}`}
              onClick={stop}
              className={buttonVariants({ variant: "ghost", size: "icon" })}
            >
              <MoreHorizontal aria-hidden="true" />
            </DropdownMenuTrigger>
            {/* React bubbles clicks out of the portal, so stop them here too. */}
            <DropdownMenuContent align="end" className="w-60" onClick={stop}>
              <DropdownMenuItem onClick={onEdit}>
                <Pencil aria-hidden="true" />
                Edit activity
              </DropdownMenuItem>
              {mapsUrl && (
                <DropdownMenuItem render={<a href={mapsUrl} target="_blank" rel="noopener noreferrer" />}>
                  <MapPin aria-hidden="true" />
                  Open in Google Maps
                </DropdownMenuItem>
              )}
              {linkUrl && (
                <DropdownMenuItem render={<a href={linkUrl} target="_blank" rel="noopener noreferrer" />}>
                  <ExternalLink aria-hidden="true" />
                  Open link
                </DropdownMenuItem>
              )}
              {!selectMode && (
                <>
                  <DropdownMenuItem disabled={!canMoveUp} onClick={() => onMove(-1)}>
                    <ArrowUp aria-hidden="true" />
                    Move up
                  </DropdownMenuItem>
                  <DropdownMenuItem disabled={!canMoveDown} onClick={() => onMove(1)}>
                    <ArrowDown aria-hidden="true" />
                    Move down
                  </DropdownMenuItem>
                  {onMoveToDay && (
                    <DropdownMenuItem onClick={onMoveToDay}>
                      <CalendarArrowUp aria-hidden="true" />
                      Move to another day
                    </DropdownMenuItem>
                  )}
                </>
              )}
              <DropdownMenuItem variant="destructive" onClick={onDelete}>
                <Trash2 aria-hidden="true" />
                Delete activity
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        }
      >
        {(overlapTitles.length > 0 || needsReview || hasBody(activity)) && (
          <>
            {overlapTitles.length > 0 && (
              <p className="mt-1 flex items-start gap-1.5 text-xs text-warning md:text-sm" role="note">
                <AlertCircle className="mt-px size-4 shrink-0" aria-hidden="true" />
                {overlapMessage(overlapTitles)}
              </p>
            )}
            {needsReview && (
              <Button
                variant="soft"
                className="mt-2"
                onClick={(event) => {
                  stop(event)
                  onEdit()
                }}
              >
                <MapPin aria-hidden="true" />
                Review location
              </Button>
            )}
            <ActivityBody activity={activity} onToggleTodo={selectMode ? undefined : onToggleTodo} />
          </>
        )}
      </DayRow>
    </div>
  )
}

function overlapMessage(titles: string[]): string {
  if (titles.length === 1) return `Overlaps with ${titles[0]}`
  return `Overlaps with ${titles[0]} and ${titles.length - 1} more`
}

/** True when the stored external URL is a Google Maps link worth reopening directly. */
function isGoogleMapsUrl(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase()
    return host === "google.com" || host.endsWith(".google.com") || host === "goo.gl" || host.endsWith(".goo.gl")
  } catch {
    return false
  }
}

/** The place in Google Maps (not while it needs review) and the website or booking link. */
function activityLinks(p: LocationPayload | null): { mapsUrl: string | null; linkUrl: string | null } {
  if (!p) return { mapsUrl: null, linkUrl: null }
  const url = normalizeExternalUrl(p.external_url ?? "")
  const isMaps = url !== null && isGoogleMapsUrl(url)
  const pinned = p.location_verification !== "needs_review" && p.lat != null && p.lng != null
  return {
    mapsUrl: pinned ? (isMaps ? url : buildMapsPinUrl(p.lat!, p.lng!, p.location_name)) : null,
    linkUrl: isMaps ? null : url,
  }
}

/** False when there is nothing to show under the title; payloads saved through the API can be `{}`. */
export function hasBody(activity: Pick<Activity, "type" | "payload">): boolean {
  if (!activity.payload) return false
  if (activity.type === "location") return Boolean((activity.payload as LocationPayload).notes)
  if (activity.type === "note") return Boolean((activity.payload as NotePayload).content)
  return Boolean((activity.payload as Partial<TodoPayload>).items?.length)
}

function ActivityBody({ activity, onToggleTodo }: { activity: Activity; onToggleTodo?: (itemId: string) => void }) {
  if (!hasBody(activity)) return null
  if (activity.type === "location") return <LongText text={(activity.payload as LocationPayload).notes} />
  if (activity.type === "note") return <LongText text={(activity.payload as NotePayload).content} />

  return (
    <ul>
      {(activity.payload as TodoPayload).items.map((item) => (
        <li key={item.id}>
          {/* The whole row is the label, so the tap target is the full line, not the 20px box. */}
          <label onClick={stop} className={cn("flex min-h-11 items-center gap-2 text-sm md:min-h-9", onToggleTodo && "cursor-pointer")}>
            <span className="relative grid size-5 shrink-0 place-items-center">
              {/* eslint-disable-next-line no-restricted-syntax -- inline tick inside a row; a full Checkbox field is too heavy here */}
              <input
                type="checkbox"
                checked={item.completed}
                readOnly={!onToggleTodo}
                disabled={!onToggleTodo}
                onChange={() => onToggleTodo?.(item.id)}
                className="absolute inset-0 appearance-none rounded-sm border-2 border-muted-foreground bg-card transition-[background-color,border-color] duration-150 ease-out checked:border-primary checked:bg-primary disabled:opacity-60"
              />
              {/* A transition, not animate-in: stays mounted so unticking fades too and a loaded list does not replay it. */}
              <Check
                aria-hidden="true"
                strokeWidth={3}
                className={cn(
                  "pointer-events-none relative size-4 text-primary-foreground transition-[opacity,scale] duration-150 ease-out forced-colors:text-[CanvasText]",
                  !item.completed && "opacity-0 motion-safe:scale-50",
                )}
              />
            </span>
            {/* line-through stays on and only its color changes, so nothing pops or shifts. Forced colors ignore the transparent color, so it is removed there. */}
            <span
              className={cn(
                "line-through transition-[color,text-decoration-color] duration-150 ease-out",
                item.completed
                  ? "text-muted-foreground decoration-muted-foreground"
                  : "text-foreground decoration-transparent forced-colors:no-underline",
              )}
            >
              {item.text}
            </span>
          </label>
        </li>
      ))}
    </ul>
  )
}

/** Three lines of a note, with a button for the rest. */
function LongText({ text }: { text: string }) {
  const [open, setOpen] = useState(false)
  // shortcut: guesses from the length whether three lines are enough; measure the text if a button ever shows for nothing.
  const long = text.length > 160 || text.split("\n").length > 3
  return (
    <>
      <p className={cn("mt-1 text-sm whitespace-pre-wrap text-muted-foreground", long && !open && "line-clamp-3")}>{text}</p>
      {long && (
        <Button
          variant="ghost"
          aria-expanded={open}
          className="-ml-4"
          onClick={(event) => {
            stop(event)
            setOpen(!open)
          }}
        >
          {open ? "Show less" : "Show more"}
        </Button>
      )}
    </>
  )
}
