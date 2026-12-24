"use client"

import { useEffect, useEffectEvent, useRef } from "react"

import { cn } from "@/lib/utils"

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]

export interface DateCircleDay {
  id: string
  /** "YYYY-MM-DD" */
  date: string
  /** Read out to screen readers ("has plans"); not drawn. */
  hasItems?: boolean
}

/** Put first in `days` for a choice of every day at once. */
export const ALL_DAYS: DateCircleDay = { id: "all", date: "" }

function parts(date: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date)
  if (!m) return null
  const y = Number(m[1])
  const mo = Number(m[2]) - 1
  const d = Number(m[3])
  const weekday = WEEKDAYS[new Date(Date.UTC(y, mo, d)).getUTCDay()]
  return { d, month: MONTHS[mo], weekday, short: weekday.slice(0, 3) }
}

/**
 * Day picker: one pill per trip day with the weekday and the date
 * (docs/DESIGN.md §5). The selected day is solid blue.
 * A radiogroup: Tab enters the selected day, arrow keys move and select.
 */
export function DateCircles({
  days,
  value,
  onChange,
  today,
  floating = false,
  className,
  "aria-label": ariaLabel = "Day",
}: {
  days: DateCircleDay[]
  value: string | null
  onChange: (id: string) => void
  /** "YYYY-MM-DD": that day reads "Today" instead of its weekday. */
  today?: string
  /** Over a map: narrower pills, each with its own shadow. */
  floating?: boolean
  className?: string
  "aria-label"?: string
}) {
  const groupRef = useRef<HTMLDivElement>(null)
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const selectedIndex = Math.max(0, days.findIndex((d) => d.id === value))

  // Keep the selected day in view when it changes (e.g. today on a long trip).
  useEffect(() => {
    refs.current[selectedIndex]?.scrollIntoView({ block: "nearest", inline: "nearest" })
  }, [selectedIndex])

  const onPick = useEffectEvent((index: number) => onChange(days[index].id))
  const onKeyDown = useEffectEvent((event: KeyboardEvent, index: number) => {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0
    if (!step) return
    event.preventDefault()
    const next = Math.min(days.length - 1, Math.max(0, index + step))
    onChange(days[next].id)
    refs.current[next]?.focus()
  })

  // Native listeners, not onClick/onKeyDown: React drops DOM events for about a frame
  // while it starts a View Transition (the day crossfade), so a quick pick could be lost.
  useEffect(() => {
    const group = groupRef.current
    if (!group) return
    const indexOf = (target: EventTarget | null) => refs.current.findIndex((b) => !!b && b.contains(target as Node))
    const click = (event: MouseEvent) => {
      const index = indexOf(event.target)
      if (index >= 0) onPick(index)
    }
    const keydown = (event: KeyboardEvent) => {
      const index = indexOf(event.target)
      if (index >= 0) onKeyDown(event, index)
    }
    group.addEventListener("click", click)
    group.addEventListener("keydown", keydown)
    return () => {
      group.removeEventListener("click", click)
      group.removeEventListener("keydown", keydown)
    }
  }, [])

  return (
    <div
      ref={groupRef}
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn("-mx-1.5 flex gap-2 overflow-x-auto px-1.5 pt-1.5 pb-4 scrollbar-none", className)}
    >
      {days.map((day, index) => {
        const p = parts(day.date)
        const selected = index === selectedIndex
        const isToday = day.date === today
        const all = day.id === ALL_DAYS.id
        const number = days[0].id === ALL_DAYS.id ? index : index + 1
        return (
          <button
            key={day.id}
            ref={(el) => {
              refs.current[index] = el
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={
              all ? "All days" : p ? `Day ${number}, ${isToday ? "today, " : ""}${p.weekday} ${p.d} ${p.month}${day.hasItems ? ", has plans" : ""}` : `Day ${number}`
            }
            tabIndex={selected ? 0 : -1}
            className={cn(
              "flex min-h-14 flex-col items-center justify-center rounded-xl py-1 text-xs transition-colors",
              floating ? "flex-[1_0_2.75rem] md:flex-[1_0_3.5rem]" : "flex-[1_0_3.5rem]",
              floating && !selected && "shadow-card",
              selected
                ? "bg-primary text-primary-foreground shadow-active"
                : "bg-card text-muted-foreground hover:bg-primary-soft",
            )}
          >
            <span>{all ? "All" : isToday ? "Today" : (p?.short ?? "")}</span>
            <span className={cn("font-extrabold tabular-nums", all ? "text-base" : "text-xl")}>{all ? "days" : (p?.d ?? number)}</span>
          </button>
        )
      })}
    </div>
  )
}
