import { useState } from "react"
import { useQueryClient } from "@tanstack/react-query"

import { toast } from "@/lib/toast"
import type { Day } from "@/features/trip/types"
import { activityApi } from "../api"
import { refreshTripActivities } from "./useActivities"
import type { Activity } from "../types"

/**
 * Multi-select on a day's activities (W-PLAN-09) and copying the selection
 * to another day. Select mode is controlled by the caller (the day header
 * menu turns it on); reorder is disabled while it is on.
 */
export function useActivitySelection(
  activities: Activity[],
  selectMode: boolean,
  setSelectMode: (on: boolean) => void,
) {
  const qc = useQueryClient()
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  // Select mode can also end from outside (the day ran out of activities); start the next one empty.
  if (!selectMode && selectedIds.size > 0) setSelectedIds(new Set())

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  // Ids can outlive their rows (deleted, waiting on Undo, moved); count only the rows shown.
  const selected = activities.filter((a) => selectedIds.has(a.id))

  const selectAll = () => setSelectedIds(new Set(activities.map((a) => a.id)))
  const clearSelection = () => setSelectedIds(new Set())

  const exitSelectMode = () => {
    setSelectMode(false)
    setSelectedIds(new Set())
  }

  // Copy selected activities to a target day. Each activity is duplicated via
  // the existing create endpoint (no backend change). Payload is preserved
  // verbatim; start/end times carry over so the copied slot keeps its time.
  // Throws when nothing was copied, so the caller keeps the sheet and the selection.
  const copyToDay = async (target: Day) => {
    if (selected.length === 0) return // the rows went away on another device while the picker was open
    let ok = 0
    let fail = 0
    for (const a of selected) {
      try {
        await activityApi.create(target.id, {
          type: a.type,
          title: a.title,
          start_time: a.start_time || undefined,
          end_time: a.end_time || undefined,
          payload: a.payload ?? undefined,
        })
        ok++
      } catch (error) {
        if (ok === 0) throw error
        fail++
      }
    }

    // Refresh the target day, the map pins and the "has plans" dots on the day circles.
    qc.invalidateQueries({ queryKey: ["activities", "list", target.id], refetchType: "active" })
    refreshTripActivities(qc, target.trip_id)
    qc.invalidateQueries({ queryKey: ["trips", "overview", target.trip_id], refetchType: "active" })
    qc.invalidateQueries({ queryKey: ["trips", "weather", target.trip_id] })
    qc.invalidateQueries({ queryKey: ["trips", "travel", target.trip_id] })

    if (fail === 0) {
      toast(`Copied ${ok} ${ok === 1 ? "activity" : "activities"} to Day ${target.day_number}.`)
    } else {
      toast(`Copied ${ok}, ${fail} failed.`, "error")
    }

    exitSelectMode()
  }

  return {
    selectMode,
    selectedIds,
    selected,
    toggleSelect,
    selectAll,
    clearSelection,
    exitSelectMode,
    copyToDay,
  }
}

export type ActivitySelection = ReturnType<typeof useActivitySelection>
