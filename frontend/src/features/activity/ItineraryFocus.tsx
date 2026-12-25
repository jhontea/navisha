"use client"

import {
  addTransitionType,
  createContext,
  startTransition,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useOptimistic,
  useState,
  type ReactNode,
} from "react"

import { toLocalISODate } from "@/features/trip/lib/status"
import type { Day } from "@/features/trip/types"

/** The day a `#day-<id>` hash names (a link, or the day last picked), else today's while the trip runs, else Day 1. */
export function initialDay(days: Day[], hash: string, today: string): string | null {
  const linked = days.find((d) => hash === `#day-${d.id}`)
  return (linked ?? days.find((d) => d.date === today) ?? days[0])?.id ?? null
}

/** The URL hash for a picked day: none for the day the page opens on anyway, so a tab reloaded tomorrow opens tomorrow. */
export function dayHash(days: Day[], dayId: string, today: string): string {
  return dayId === initialDay(days, "", today) ? "" : `#day-${dayId}`
}

/**
 * Shared focus between the itinerary timeline and the side map (desktop):
 * which day the map shows, and which activity is highlighted on both.
 */
type ItineraryFocus = {
  activeDayId: string | null
  /** The day the picker marks: the new day at once, while the panel's transition runs. */
  pickedDayId: string | null
  setActiveDayId: (dayId: string) => void
  selectedActivityId: string | null
  selectActivity: (activityId: string | null) => void
}

const ItineraryFocusContext = createContext<ItineraryFocus | null>(null)

export function ItineraryFocusProvider({
  days,
  children,
}: {
  days: Day[]
  children: ReactNode
}) {
  const [activeDayId, setActiveDay] = useState(() => initialDay(days, window.location.hash, toLocalISODate()))
  // A Link (Map, Summary) renders this page before Next writes its URL in the same commit, so the
  // render above can read the previous page's hash. Read it again before paint, once, without a crossfade.
  useLayoutEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the new URL exists only after Next's commit
    setActiveDay(initialDay(days, window.location.hash, toLocalISODate()))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once on mount: afterwards the picked day owns the hash
  }, [])
  const [pickedDayId, setPickedDay] = useOptimistic(activeDayId)
  // A Transition, so <ViewTransition> crossfades the day panel (DESIGN.md §6) for every caller;
  // its type keeps the day bar still (globals.css). React queues it behind a running
  // crossfade, so the picker takes the optimistic day.
  const setActiveDayId = useCallback(
    (dayId: string) => {
      // Back and reload reopen this day (initialDay). Next keeps its router state
      // on replaceState; no history step, no scroll.
      // A full path: replaceState with "" keeps the old hash.
      const { pathname, search } = window.location
      window.history.replaceState(null, "", pathname + search + dayHash(days, dayId, toLocalISODate()))
      startTransition(() => {
        addTransitionType("trip-day")
        setPickedDay(dayId)
        setActiveDay(dayId)
      })
    },
    [days, setPickedDay],
  )
  const [selectedActivityId, selectActivity] = useState<string | null>(null)

  const value = useMemo(
    () => ({ activeDayId, pickedDayId, setActiveDayId, selectedActivityId, selectActivity }),
    [activeDayId, pickedDayId, setActiveDayId, selectedActivityId],
  )
  return <ItineraryFocusContext.Provider value={value}>{children}</ItineraryFocusContext.Provider>
}

/** Focus state, or a no-op fallback when rendered outside the itinerary page. */
export function useItineraryFocus(): ItineraryFocus {
  return (
    useContext(ItineraryFocusContext) ?? {
      activeDayId: null,
      pickedDayId: null,
      setActiveDayId: () => {},
      selectedActivityId: null,
      selectActivity: () => {},
    }
  )
}
