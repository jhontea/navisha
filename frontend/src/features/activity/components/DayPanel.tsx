"use client"

import { Input } from "@/components/ui/input"
import { useState } from "react"
import dynamic from "next/dynamic"
import { ArrowDownUp, Check, CheckSquare, Hotel, LoaderCircle, MoreHorizontal, Pencil, Plane, StickyNote, X } from "lucide-react"

import { IconButton } from "@/components/IconButton"
import { Sticker } from "@/components/Sticker"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useUpdateDayTitle } from "@/features/trip/hooks/useTrips"
import type { Day } from "@/features/trip/types"
import { WeatherChip } from "@/features/trip/components/WeatherChip"
import type { TripWeatherDay } from "@/features/trip/weather"
import { useSortDayByTime } from "../hooks/useActivities"
import { saveErrorMessage } from "@/lib/saveError"
import { usePendingDeletes } from "@/lib/pendingDeletes"
import { useDayTimeline } from "../hooks/useDayTimeline"
import type { DaySheet } from "./DayActivities"
import { DayActivitiesSkeleton } from "./DayActivitiesSkeleton"
import { DayNoteSheet } from "./DayNoteSheet"

const DayActivities = dynamic(
  () => import("./DayActivities").then((module) => module.DayActivities),
  {
    ssr: false,
    loading: DayActivitiesSkeleton,
  },
)

interface Props {
  tripId: string
  dayId: string
  dayNumber: number
  date: string
  title: string
  notes: string
  destination?: string
  tripBaseCurrency: string
  days: Day[]
  isToday: boolean
  /** This day's forecast, when it is within range. */
  weather?: TripWeatherDay
}

/**
 * The selected day, one at a time: the date and day title with a ⋯ menu, the
 * day's note, and its rows.
 */
export function DayPanel({
  tripId,
  dayId,
  dayNumber,
  date,
  title,
  notes,
  destination,
  tripBaseCurrency,
  days,
  isToday,
  weather,
}: Props) {
  const [selectMode, setSelectMode] = useState(false)
  const [sheet, setSheet] = useState<DaySheet | null>(null)
  const [editingNote, setEditingNote] = useState(false)
  const pendingDeletes = usePendingDeletes()
  const timeline = useDayTimeline(tripId, dayId, date)
  const isEmpty =
    !timeline.isLoading && !timeline.failure && timeline.staticItems.length === 0 && timeline.activities.every((a) => pendingDeletes.has(a.id))
  const hasActivities = timeline.activities.some((a) => !pendingDeletes.has(a.id))
  // Select mode without activities has no toolbar to leave it and hides Add, so it ends with the last one.
  if (selectMode && !timeline.isLoading && !hasActivities) setSelectMode(false)
  const [editingTitle, setEditingTitle] = useState(false)
  const [currentTitle, setCurrentTitle] = useState(title)
  const [titleDraft, setTitleDraft] = useState(title)
  const [titleError, setTitleError] = useState("")
  const updateTitle = useUpdateDayTitle(tripId)
  const sortByTime = useSortDayByTime(dayId, tripId)

  // Outside edit mode the title follows the prop (after a save or a refetch).
  // `null` while editing, so leaving edit mode also re-syncs.
  const syncedTitle = editingTitle ? null : title
  const [prevSyncedTitle, setPrevSyncedTitle] = useState(syncedTitle)
  if (syncedTitle !== prevSyncedTitle) {
    setPrevSyncedTitle(syncedTitle)
    if (syncedTitle !== null) {
      setCurrentTitle(syncedTitle)
      setTitleDraft(syncedTitle)
    }
  }

  const startTitleEdit = () => {
    setTitleDraft(currentTitle)
    setTitleError("")
    setEditingTitle(true)
  }

  const cancelTitleEdit = () => {
    setTitleDraft(currentTitle)
    setTitleError("")
    setEditingTitle(false)
  }

  const saveTitle = async () => {
    const normalized = titleDraft.trim()
    if (normalized.length > 80) {
      setTitleError("Day title must be 80 characters or less.")
      return
    }
    if (normalized === currentTitle) {
      setEditingTitle(false)
      return
    }

    setTitleError("")
    try {
      const updated = await updateTitle.mutateAsync({ dayId, title: normalized })
      setCurrentTitle(updated.title)
      setTitleDraft(updated.title)
      setEditingTitle(false)
    } catch (error) {
      const message = saveErrorMessage(error)
      if (message) setTitleError(message)
    }
  }

  // "10 May"
  const dayLabel = new Date(date + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" })
  return (
    // Not `day-<id>`: that is the URL hash of the picked day, and a matching id makes Back and links jump to it.
    <section id={`day-panel-${dayId}`} aria-labelledby={`day-heading-${dayId}`} className="flex flex-col gap-4 pt-2">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground md:text-sm">
            {["Day " + dayNumber, dayLabel, isToday && "Today"].filter(Boolean).join(" · ")}
            {weather && <WeatherChip weather={weather} />}
          </p>
          <h2
            id={`day-heading-${dayId}`}
            className="font-display text-2xl font-extrabold text-balance wrap-anywhere text-foreground md:text-4xl"
          >
            {currentTitle || (isEmpty ? "No plans yet" : "Your plans")}
          </h2>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger
            id={`day-actions-${dayId}`}
            aria-label={`Day ${dayNumber} actions`}
            className={buttonVariants({ variant: "white", size: "icon" })}
          >
            <MoreHorizontal aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuItem onClick={startTitleEdit}>
              <Pencil aria-hidden="true" />
              {currentTitle ? "Edit day title" : "Add day title"}
            </DropdownMenuItem>
            <DropdownMenuItem disabled={!hasActivities || days.length < 2} onClick={() => setSelectMode(true)}>
              <CheckSquare aria-hidden="true" />
              Select activities
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={!sortByTime.canSort || sortByTime.isPending}
              onClick={() => void sortByTime.sort().catch(() => undefined)}
            >
              <ArrowDownUp aria-hidden="true" />
              Sort by time
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setEditingNote(true)}>
              <StickyNote aria-hidden="true" />
              {notes ? "Edit note" : "Add note"}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => setSheet({ mode: "transport" })}>
              <Plane aria-hidden="true" />
              Add transport
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setSheet({ mode: "stay" })}>
              <Hotel aria-hidden="true" />
              Add stay
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {editingTitle && (
        <div>
          <div className="flex items-center gap-2">
            <Input
              value={titleDraft}
              onChange={(event) => setTitleDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault()
                  void saveTitle()
                }
                if (event.key === "Escape") cancelTitleEdit()
              }}
              maxLength={80}
              autoFocus
              disabled={updateTitle.isPending}
              aria-label={`Title for Day ${dayNumber}`}
              aria-invalid={Boolean(titleError)}
              aria-describedby={titleError ? `day-title-error-${dayId}` : undefined}
              placeholder="e.g. Arrival & Shibuya nights"
              className="min-w-0 flex-1"
            />
            <IconButton
              label="Save day title"
              variant="default"
              icon={updateTitle.isPending ? <LoaderCircle className="animate-spin" /> : <Check />}
              onClick={() => void saveTitle()}
              disabled={updateTitle.isPending}
            />
            <IconButton label="Cancel editing day title" variant="white" icon={<X />} onClick={cancelTitleEdit} disabled={updateTitle.isPending} />
          </div>
          {titleError && (
            <p id={`day-title-error-${dayId}`} className="mt-1 text-sm text-destructive" role="alert">
              {titleError}
            </p>
          )}
        </div>
      )}

      {notes && (
        <Button
          variant="soft"
          onClick={() => setEditingNote(true)}
          className="h-auto w-full justify-start gap-3 rounded-xl py-3 text-left text-sm font-bold whitespace-normal"
        >
          <Sticker name="note" />
          <span className="sr-only">Edit note: </span>
          <span className="line-clamp-4 min-w-0 whitespace-pre-wrap wrap-anywhere">{notes}</span>
        </Button>
      )}
      {editingNote && (
        <DayNoteSheet tripId={tripId} dayId={dayId} dayNumber={dayNumber} note={notes} onClose={() => setEditingNote(false)} />
      )}

      <DayActivities
        tripId={tripId}
        dayId={dayId}
        date={date}
        dayNumber={dayNumber}
        destination={destination}
        tripBaseCurrency={tripBaseCurrency}
        days={days}
        selectMode={selectMode}
        onSelectModeChange={setSelectMode}
        sheet={sheet}
        onSheetChange={setSheet}
      />
    </section>
  )
}
