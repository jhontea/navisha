"use client"

import { useEffect, useRef, useState } from "react"
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core"
import { SortableContext, arrayMove, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable"
import { useQueryClient } from "@tanstack/react-query"
import { AnimatePresence } from "motion/react"
import { Clock, Plus, Sparkles } from "lucide-react"

import { Collapse } from "@/components/Collapse"
import { ConfirmDialog } from "@/components/ConfirmDialog"
import { Notice } from "@/components/Notice"
import { ResponsiveSheet } from "@/components/ResponsiveSheet"
import { useSaveError } from "@/components/forms/useSaveError"
import { ApiError } from "@/lib/api"
import { sheetCloseAction } from "@/lib/discardGuard"
import { Sticker } from "@/components/Sticker"
import { cn } from "@/lib/utils"
import { scheduleDelete, UNDO_WINDOW_MS, usePendingDeletes } from "@/lib/pendingDeletes"
import { flashRow } from "@/lib/rowFlash"
import { toast } from "@/lib/toast"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { AddStaySheet } from "@/features/accommodation/components/AddStaySheet"
import { AddTransportationSheet } from "@/features/transportation/components/AddTransportationSheet"
import { toLocalISODate } from "@/features/trip/lib/status"
import type { Day } from "@/features/trip/types"
import { useNow } from "@/lib/useNow"
import {
  useCreateActivity,
  useDeleteActivity,
  useMoveActivities,
  useReorderActivities,
  useToggleTodoItem,
  useUpdateActivity,
} from "../hooks/useActivities"
import { useDayTimeline } from "../hooks/useDayTimeline"
import { DayActivitiesSkeleton } from "./DayActivitiesSkeleton"
import { useActivitySelection } from "../hooks/useActivitySelection"
import { useTripTravel } from "../hooks/useTripTravel"
import { useItineraryFocus } from "../ItineraryFocus"
import { reorderAnnouncements, reorderInstructions } from "../lib/order"
import { dayProgress, dayRow, gapBetween } from "../lib/dayRow"
import { interleaveTimeline, type TimelineEntry } from "../lib/timeline"
import { legBetween, legsByPair } from "../lib/travel"
import type { Activity, ActivityListResponse, CreateActivityInput } from "../types"
import { ActivityForm } from "./ActivityForm"
import { DayAIPlanner } from "./DayAIPlanner"
import { DayPickerSheet } from "./DayPickerSheet"
import { ActivitySelectToolbar } from "./timeline/ActivitySelectToolbar"
import { ActivityRow, dragHandleId } from "./timeline/ActivityRow"
import { BookingRow } from "./timeline/BookingRow"
import { GapLine } from "./timeline/GapLine"

interface Props {
  tripId: string
  dayId: string
  date: string
  dayNumber: number
  destination?: string
  tripBaseCurrency: string
  days: Day[]
  /** Select mode, turned on from the day header menu. */
  selectMode: boolean
  onSelectModeChange: (on: boolean) => void
  /** Opened from the day header menu, which offers transport and stays too. */
  sheet: DaySheet | null
  onSheetChange: (sheet: DaySheet | null) => void
}

/** The sheet open on a day: a form, the AI suggestions, or the day picker for Move to / Copy to. */
export type DaySheet =
  | { mode: "add"; start?: string; end?: string }
  | { mode: "edit"; activity: Activity }
  | { mode: "move" | "copy"; ids: string[] }
  | { mode: "ai" | "transport" | "stay" }

/**
 * One day's timeline: activities in their saved order with transport and
 * stays placed between them by time, plus Add activity and AI suggestions.
 */
export function DayActivities({
  tripId,
  dayId,
  date,
  dayNumber,
  destination,
  tripBaseCurrency,
  days,
  selectMode,
  onSelectModeChange,
  sheet,
  onSheetChange: setSheet,
}: Props) {
  const qc = useQueryClient()
  const timeline = useDayTimeline(tripId, dayId, date)
  const { isLoading, staticItems, overlapByActivity } = timeline
  const pendingDeletes = usePendingDeletes()
  const activities = timeline.activities.filter((a) => !pendingDeletes.has(a.id))
  const selection = useActivitySelection(activities, selectMode, onSelectModeChange)
  const { selectedActivityId, selectActivity, setActiveDayId } = useItineraryFocus()
  const { data: travel } = useTripTravel(tripId)
  const now = useNow()
  const legs = legsByPair(travel?.days.find((d) => d.day_id === dayId)?.legs)

  const [reorderKey, setReorderKey] = useState(0)
  // Gap lines would sit between the old neighbours while a row is dragged;
  // they are kept invisible (not removed) so the rows do not shift under the pointer.
  const [dragging, setDragging] = useState(false)
  // The DndContext remounts after a drop; keyboard users get focus back on
  // the handle they moved so they can keep reordering.
  const refocusIdRef = useRef<string | null>(null)
  // dnd-kit's own live region goes with the remount, so the drop is announced here.
  const [dropStatus, setDropStatus] = useState("")
  // Closing the activity sheet with X / Escape asks first when input was typed.
  const [formDirty, setFormDirty] = useState(false)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const closeSheet = () => {
    setSheet(null)
    setFormDirty(false)
    setConfirmDiscard(false)
  }
  const requestCloseFormSheet = () => {
    if (sheetCloseAction(formDirty) === "confirm") setConfirmDiscard(true)
    else closeSheet()
  }

  const createMut = useCreateActivity(dayId, tripId)
  const toggleTodo = useToggleTodoItem(dayId, tripId)
  const updateMut = useUpdateActivity(sheet?.mode === "edit" ? sheet.activity.id : "", dayId, tripId)
  const deleteMut = useDeleteActivity(dayId, tripId)
  const reorderMut = useReorderActivities(dayId, tripId)
  const moveMut = useMoveActivities(dayId, tripId)

  // Day picker (Move to / Copy to). One save at a time: every row ignores taps while busyDayId is set.
  const { saveError: pickError, guardSave, clearSaveError } = useSaveError()
  const [busyDayId, setBusyDayId] = useState<string | null>(null)
  // The rows that opened the picker leave after a save, so focus goes to this element id instead.
  // Base UI reads it after the close animation, so it is reset when the picker opens, not when it closes.
  const focusAfterRef = useRef<string | null>(null)
  const dismissViewToast = useRef<(() => void) | null>(null)
  const openPicker = (mode: "move" | "copy", ids: string[]) => {
    clearSaveError()
    focusAfterRef.current = null
    setSheet({ mode, ids })
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  // When an activity of this day is picked on the map, bring its row into view.
  useEffect(() => {
    if (!selectedActivityId || !activities.some((a) => a.id === selectedActivityId)) return
    document.getElementById(`activity-${selectedActivityId}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" })
  }, [selectedActivityId, activities])

  // After a keyboard reorder the list remounts (key={reorderKey}); give focus
  // back to the moved item's handle.
  useEffect(() => {
    const id = refocusIdRef.current
    if (!id) return
    refocusIdRef.current = null
    document.getElementById(dragHandleId(id))?.focus({ preventScroll: true })
  }, [reorderKey])

  // "View" would open a day this screen no longer shows; the toast goes with it.
  useEffect(() => () => dismissViewToast.current?.(), [])

  if (isLoading) {
    return <DayActivitiesSkeleton />
  }

  /** Save the activity at `from` in the place of the one at `to`. */
  const moveActivity = (from: number, to: number, after?: () => void) => {
    const reordered = arrayMove(activities, from, to)
    // Put activities waiting on Undo back at their old index: the server only
    // accepts the day's full id set, and Undo must find them in the cache.
    const full = [...reordered]
    timeline.activities.forEach((a, i) => {
      if (pendingDeletes.has(a.id)) full.splice(Math.min(i, full.length), 0, a)
    })

    // Defer to next frame: @dnd-kit resets internal transform state
    // asynchronously after onDragEnd. If setQueryData runs synchronously,
    // @dnd-kit's pending state reset may override our optimistic reorder.
    requestAnimationFrame(() => {
      qc.setQueryData<ActivityListResponse>(["activities", "list", dayId], { items: full })
      after?.()
      setDropStatus(`${activities[from].title} moved to position ${to + 1} of ${activities.length}.`)
      reorderMut.mutate(
        { ids: full.map((a) => a.id) },
        // The failure toast comes from the global mutation handler (components/providers.tsx).
        { onError: () => qc.invalidateQueries({ queryKey: ["activities", "list", dayId], refetchType: "active" }) },
      )
    })
  }

  const onDragEnd = (e: DragEndEvent) => {
    const { active, over } = e
    const keyboard = e.activatorEvent instanceof KeyboardEvent
    const oldIdx = activities.findIndex((a) => a.id === active.id)
    const newIdx = over ? activities.findIndex((a) => a.id === over.id) : -1
    if (!over || active.id === over.id || oldIdx < 0 || newIdx < 0) {
      setDragging(false)
      return
    }
    moveActivity(oldIdx, newIdx, () => {
      // With the new order, so the lines never show between the old neighbours.
      setDragging(false)
      setReorderKey((k) => k + 1)
      if (keyboard) refocusIdRef.current = String(active.id)
    })
  }

  const picking = sheet?.mode === "move" || sheet?.mode === "copy" ? sheet : null
  const dayActionsId = `day-actions-${dayId}`

  const pickDay = async (target: Day) => {
    if (!picking || busyDayId) return
    const { mode, ids } = picking
    const index = activities.findIndex((a) => a.id === ids[0])
    setBusyDayId(target.id)
    await guardSave(async () => {
      try {
        if (mode === "copy") {
          await selection.copyToDay(target) // toasts and leaves select mode
          focusAfterRef.current = dayActionsId
        } else {
          const { items } = await moveMut.mutateAsync({ targetDayId: target.id, ids })
          if (selectedActivityId && ids.includes(selectedActivityId)) selectActivity(null)
          if (selectMode) {
            selection.exitSelectMode()
            focusAfterRef.current = dayActionsId
          } else {
            const neighbour = activities[index + 1] ?? activities[index - 1]
            focusAfterRef.current = neighbour ? dragHandleId(neighbour.id) : dayActionsId
          }
          showMovedToast(target, ids, items)
        }
        setSheet(null)
      } catch (error) {
        if (!(error instanceof ApiError && error.status === 404)) throw error
        // An activity or the day was deleted on another device: nothing was saved, so reload the trip.
        focusAfterRef.current = dayActionsId
        setSheet(null)
        toast(`Couldn't ${mode}. This trip was changed somewhere else, so check the day and try again.`, "error")
        qc.invalidateQueries({ queryKey: ["trips", "detail", tripId] })
        qc.invalidateQueries({ queryKey: ["trips", "overview", tripId] })
        qc.invalidateQueries({ queryKey: ["activities", "list", dayId] })
        qc.invalidateQueries({ queryKey: ["activities", "trip", tripId] })
      }
    })
    setBusyDayId(null)
  }

  const showMovedToast = (target: Day, ids: string[], targetItems: Activity[]) => {
    const order = new Map(targetItems.map((a, i) => [a.id, i]))
    dismissViewToast.current?.()
    dismissViewToast.current = toast(
      ids.length === 1 ? `Moved to Day ${target.day_number}.` : `Moved ${ids.length} activities to Day ${target.day_number}.`,
      "info",
      UNDO_WINDOW_MS,
      {
        label: "View",
        onClick: () => {
          selectActivity(null)
          setActiveDayId(target.id)
          // flashRow also scrolls and the last call wins, so end on the topmost row.
          ;[...ids].sort((a, b) => (order.get(b) ?? 0) - (order.get(a) ?? 0)).forEach((id) => flashRow(id))
        },
      },
    ).dismiss
  }

  const pickedOne = picking?.ids.length === 1 ? activities.find((a) => a.id === picking.ids[0]) : undefined
  const verb = picking?.mode === "copy" ? "Copy" : "Move"

  const entries = interleaveTimeline(activities, staticItems)
  const rows = entries.map(dayRow)
  const isToday = date === toLocalISODate(now)
  const { done, current } = dayProgress(rows, isToday && !selectMode ? now.toTimeString().slice(0, 5) : null)

  const renderEntry = (entry: TimelineEntry, key: string) => {
    const state = { done: done.has(key), nowLabel: current?.key === key ? current.label : undefined }
    if (entry.kind !== "activity") return <BookingRow entry={entry} tripId={tripId} {...state} />
    const a = entry.activity
    const index = activities.indexOf(a)
    return (
      <ActivityRow
        activity={a}
        {...state}
        onEdit={() => setSheet({ mode: "edit", activity: a })}
        onDelete={() =>
          scheduleDelete({
            id: a.id,
            message: "Activity deleted.",
            errorMessage: "Couldn’t delete this activity. It’s back on the day.",
            commit: () => deleteMut.mutateAsync(a.id),
          })
        }
        onMove={(step) => moveActivity(index, index + step)}
        canMoveUp={index > 0}
        canMoveDown={index < activities.length - 1}
        onMoveToDay={days.length > 1 ? () => openPicker("move", [a.id]) : undefined}
        onToggleTodo={(itemId) => toggleTodo.mutate({ activityId: a.id, itemId })}
        overlapTitles={overlapByActivity.get(a.id) ?? []}
        selectMode={selectMode}
        isSelected={selection.selectedIds.has(a.id)}
        onToggleSelect={() => selection.toggleSelect(a.id)}
        isFocused={selectedActivityId === a.id}
        onFocus={() => selectActivity(selectedActivityId === a.id ? null : a.id)}
      />
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <p role="status" className="sr-only">
        {dropStatus}
      </p>
      {selectMode && activities.length > 0 && (
        <ActivitySelectToolbar
          selection={selection}
          activityCount={activities.length}
          onMove={() => openPicker("move", selection.selected.map((a) => a.id))}
          onCopy={() => openPicker("copy", selection.selected.map((a) => a.id))}
        />
      )}

      {overlapByActivity.size > 0 && (
        <Notice tone="warning" icon={Clock} title={`${overlapByActivity.size} activities overlap in time`} className="mb-0">
          Keep them if that is intentional.
        </Notice>
      )}

      {/* One wrapper, so the gap is not added to a leaving copy (it would jump at unmount). */}
      <div>
        <AnimatePresence initial={false}>
          {entries.length === 0 ? (
            <Collapse key="empty">
              <Card className="flex flex-col items-center gap-2 py-8 text-center">
                <Sticker name="pin" className="size-16 md:size-16" />
                <p className="max-w-[34ch] text-muted-foreground">Pick a place or ask AI to plan your day.</p>
                {!selectMode && (
                  <>
                    <Button className="mt-2" onClick={() => setSheet({ mode: "add" })}>
                      Add activity
                    </Button>
                    <Button variant="ghost" onClick={() => setSheet({ mode: "ai" })}>
                      Suggest with AI
                    </Button>
                  </>
                )}
              </Card>
            </Collapse>
          ) : (
            <Collapse key="list">
              <DndContext
                key={reorderKey}
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragStart={() => setDragging(true)}
                onDragEnd={onDragEnd}
                onDragCancel={() => setDragging(false)}
                accessibility={{ announcements: reorderAnnouncements(activities), screenReaderInstructions: reorderInstructions }}
              >
                <SortableContext items={activities.map((a) => a.id)} strategy={verticalListSortingStrategy}>
                  <div>
                    {/* Height + opacity only (no layout/transform, which dnd-kit owns). A drop remounts
                        this with the DndContext, and initial={false} keeps the rows from entering again. */}
                    <AnimatePresence initial={false}>
                      {entries.map((entry, i) => {
                        const row = rows[i]
                        const leg = selectMode ? undefined : legBetween(legs, entry, entries[i + 1])
                        const gap = isToday && !selectMode && !done.has(row.key) ? gapBetween(row, rows[i + 1]) : null
                        const last = i === entries.length - 1
                        return (
                          <Collapse key={row.key} instant={dragging}>
                            <div className={cn(!last && !leg && !gap && "pb-2")}>{renderEntry(entry, row.key)}</div>
                            {(leg || gap) && (
                              <GapLine
                                leg={leg}
                                gap={gap}
                                hidden={dragging}
                                onFill={() => setSheet({ mode: "add", ...gap })}
                              />
                            )}
                          </Collapse>
                        )
                      })}
                    </AnimatePresence>
                  </div>
                </SortableContext>
              </DndContext>
            </Collapse>
          )}
        </AnimatePresence>
      </div>

      {!selectMode && entries.length > 0 && (
        <div className="flex flex-wrap gap-2 *:flex-1">
          <Button onClick={() => setSheet({ mode: "add" })}>
            <Plus aria-hidden="true" />
            Add activity
          </Button>
          <Button variant="white" onClick={() => setSheet({ mode: "ai" })}>
            <Sparkles aria-hidden="true" />
            Suggest with AI
          </Button>
        </div>
      )}

      <ResponsiveSheet
        open={sheet?.mode === "add" || sheet?.mode === "edit"}
        onOpenChange={(open) => !open && requestCloseFormSheet()}
        title={sheet?.mode === "edit" ? "Edit activity" : `Add activity to Day ${dayNumber}`}
      >
        {sheet?.mode === "add" && (
          <ActivityForm
            context={{ dayNumber, date, destination }}
            time={{ start: sheet.start, end: sheet.end }}
            onCancel={closeSheet}
            onDirtyChange={setFormDirty}
            isSubmitting={createMut.isPending}
            onSubmit={async (input: CreateActivityInput) => {
              await createMut.mutateAsync(input)
              closeSheet()
            }}
          />
        )}
        {sheet?.mode === "edit" && (
          <ActivityForm
            initial={sheet.activity}
            lockType
            onCancel={closeSheet}
            onDirtyChange={setFormDirty}
            isSubmitting={updateMut.isPending}
            onSubmit={async (input: CreateActivityInput) => {
              await updateMut.mutateAsync({
                title: input.title,
                start_time: input.start_time,
                end_time: input.end_time,
                payload: input.payload,
              })
              closeSheet()
            }}
          />
        )}
      </ResponsiveSheet>

      <ConfirmDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        title={sheet?.mode === "edit" ? "Discard your changes?" : "Discard this activity?"}
        description="What you typed will be lost."
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        destructive
        onConfirm={closeSheet}
      />

      <AddTransportationSheet
        tripId={tripId}
        tripBaseCurrency={tripBaseCurrency}
        open={sheet?.mode === "transport"}
        onOpenChange={(open) => !open && setSheet(null)}
        defaultDeparture={`${date}T00:00`}
      />
      <AddStaySheet
        tripId={tripId}
        tripBaseCurrency={tripBaseCurrency}
        open={sheet?.mode === "stay"}
        onOpenChange={(open) => !open && setSheet(null)}
        days={days}
        checkIn={date}
        destination={destination}
      />

      <DayPickerSheet
        open={picking !== null}
        // Stays open while saving: closing would hide the outcome.
        onOpenChange={(open) => !open && !busyDayId && setSheet(null)}
        title={picking?.ids.length === 1 ? `${verb} to another day` : `${verb} ${picking?.ids.length ?? 0} activities`}
        description={pickedOne?.title}
        days={days.filter((d) => d.id !== dayId)}
        busyDayId={busyDayId}
        error={pickError}
        onPick={(day) => void pickDay(day)}
        finalFocus={() => (focusAfterRef.current && document.getElementById(focusAfterRef.current)) || true}
      />

      <ResponsiveSheet
        open={sheet?.mode === "ai"}
        onOpenChange={(open) => !open && setSheet(null)}
        title={`Suggest activities for Day ${dayNumber}`}
        description="Suggestions are only added after you review and pick them."
      >
        {sheet?.mode === "ai" && (
          <DayAIPlanner
            tripId={tripId}
            dayId={dayId}
            date={date}
            dayNumber={dayNumber}
            destination={destination}
            existingCount={activities.length}
            onClose={() => setSheet(null)}
          />
        )}
      </ResponsiveSheet>
    </div>
  )
}
