"use client"

import { Button } from "@/components/ui/button"
import { fieldClass } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { useEffect, useId, useMemo, useRef, useState } from "react"
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react"
import { FormFieldLabel } from "@/components/forms/FormFieldState"
import { getInclusiveDayCount } from "../lib/dates"
import { formatTripRange } from "../lib/home"

interface DateRangeValue {
  startDate: string
  endDate: string
}

interface Props extends DateRangeValue {
  onChange: (value: DateRangeValue, complete: boolean) => void
  duration?: number | null
  hasError?: boolean
  errorId?: string
  disabled?: boolean
  required?: boolean
  label?: string
  /** Id of the trigger button. */
  id?: string
  emptyText?: string
  endText?: string
  startHint?: string
  endHint?: string
  durationUnit?: string
  /** "YYYY-MM-DD" whose month the calendar opens on while no date is picked. */
  defaultMonth?: string
  /** "YYYY-MM-DD" bounds (inclusive) outlined in the calendar, e.g. the trip's days. */
  highlightRange?: { start: string; end: string }
}

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"]

export function TravelDateRangePicker({
  startDate,
  endDate,
  onChange,
  duration,
  hasError = false,
  errorId,
  disabled = false,
  required = false,
  label = "Travel dates",
  id: idProp,
  emptyText = "Select start and end dates",
  endText = "Select end date",
  startHint = "Choose the first day of your trip",
  endHint = "Choose the last day of your trip",
  durationUnit = "day",
  defaultMonth,
  highlightRange,
}: Props) {
  const autoId = useId()
  const id = idProp ?? autoId
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const popupRef = useRef<HTMLDivElement>(null)
  const [isOpen, setIsOpen] = useState(false)
  const [visibleMonth, setVisibleMonth] = useState(() =>
    startOfMonth(parseISODate(startDate) ?? parseISODate(defaultMonth ?? "") ?? new Date()),
  )

  useEffect(() => {
    if (!isOpen) return

    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    // Capture phase: a surrounding sheet handles Escape on its popup, before it could bubble here.
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      event.stopPropagation()
      setIsOpen(false)
      triggerRef.current?.focus()
    }

    // It opens under the field, which may be low on a phone screen or in a sheet.
    popupRef.current?.scrollIntoView({ block: "nearest" })
    document.addEventListener("pointerdown", closeOnOutsideClick)
    document.addEventListener("keydown", closeOnEscape, true)
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick)
      document.removeEventListener("keydown", closeOnEscape, true)
    }
  }, [isOpen])

  const monthAnchorKey = isOpen ? `${startDate}|${defaultMonth ?? ""}` : null
  const [prevMonthAnchorKey, setPrevMonthAnchorKey] = useState<string | null>(null)
  if (monthAnchorKey !== prevMonthAnchorKey) {
    setPrevMonthAnchorKey(monthAnchorKey)
    const anchor = monthAnchorKey === null ? null : parseISODate(startDate) ?? parseISODate(defaultMonth ?? "")
    if (anchor) setVisibleMonth(startOfMonth(anchor))
  }

  const calendarDays = useMemo(
    () => buildCalendarDays(visibleMonth),
    [visibleMonth],
  )
  const selectingEnd = Boolean(startDate && !endDate)
  const displayedDuration =
    duration === undefined
      ? getInclusiveDayCount(startDate, endDate)
      : duration

  const selectDate = (date: Date) => {
    const value = toISODate(date)

    if (!selectingEnd) {
      onChange({ startDate: value, endDate: "" }, false)
      return
    }

    if (value < startDate) {
      onChange({ startDate: value, endDate: "" }, false)
      return
    }

    onChange({ startDate, endDate: value }, true)
    setIsOpen(false)
    triggerRef.current?.focus()
  }

  return (
    <div ref={containerRef} className="relative flex min-w-0 flex-col gap-2">
      <FormFieldLabel id={`${id}-label`} htmlFor={id} required={required}>
        {label}
      </FormFieldLabel>
      {/* eslint-disable-next-line no-restricted-syntax -- date range trigger styled as a field */}
      <button
        ref={triggerRef}
        id={id}
        type="button"
        onClick={() => setIsOpen((current) => !current)}
        disabled={disabled}
        className={cn(fieldClass, "flex items-center gap-3 text-left", hasError && "border-destructive shadow-[inset_0_0_0_1px_hsl(var(--destructive))]")}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        // A <label> alone would hide the chosen dates from the button's name.
        aria-labelledby={`${id}-label ${id}-value`}
        aria-describedby={hasError ? errorId : undefined}
      >
        <CalendarDays className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
        <span id={`${id}-value`} className={cn("min-w-0 flex-1 truncate tabular-nums", !startDate && "text-muted-foreground")}>
          {!startDate
            ? emptyText
            : endDate
              ? formatTripRange(startDate, endDate)
              : `${formatTripRange(startDate, startDate)}, ${endText}`}
        </span>
        {displayedDuration !== null && (
          <span className="shrink-0 rounded-full bg-primary-soft px-3 py-1 text-xs font-extrabold text-primary-soft-foreground">
            {displayedDuration}{" "}
            {displayedDuration === 1 ? durationUnit : `${durationUnit}s`}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          ref={popupRef}
          role="dialog"
          aria-label="Choose dates"
          className="absolute max-md:scroll-mb-24 -inset-x-pad top-full z-50 mt-2 rounded-xl bg-popover p-4 text-sm md:right-auto md:left-0 md:w-90 text-popover-foreground shadow-overlay"
        >
          <div className="mb-2 flex items-center justify-between">
            <Button
              type="button"
              onClick={() => setVisibleMonth(addMonths(visibleMonth, -1))}
              aria-label="Previous month"
              variant="ghost"
              size="icon"
            >
              <ChevronLeft aria-hidden="true" />
            </Button>
            <p className="font-extrabold" aria-live="polite">
              {visibleMonth.toLocaleDateString("en-US", {
                month: "long",
                year: "numeric",
              })}
            </p>
            <Button
              type="button"
              onClick={() => setVisibleMonth(addMonths(visibleMonth, 1))}
              aria-label="Next month"
              variant="ghost"
              size="icon"
            >
              <ChevronRight aria-hidden="true" />
            </Button>
          </div>

          <div className="grid grid-cols-7 gap-y-1 text-center">
            {WEEKDAYS.map((weekday) => (
              <span
                key={weekday}
                className="text-xs text-muted-foreground"
              >
                {weekday}
              </span>
            ))}
            {calendarDays.map((date, index) => {
              if (!date) return <span key={`blank-${index}`} />
              const value = toISODate(date)
              const isStart = value === startDate
              const isEnd = value === endDate
              const isInRange = Boolean(
                startDate && endDate && value > startDate && value < endDate,
              )
              const todayValue = toISODate(new Date())
              const isToday = value === todayValue
              const isHighlighted = Boolean(
                highlightRange &&
                  value >= highlightRange.start &&
                  value <= highlightRange.end,
              )
              const isSelected = isStart || isEnd
              const hasRange = Boolean(startDate && endDate && endDate > startDate)
              const column = date.getDay()
              // Soft band behind the cells: full width inside the range, the
              // inner half on start/end so the blue circles join it. Row edges
              // (Sun/Sat) round off, and a half that would only stub out of the
              // row is dropped.
              const band = isInRange
                ? `inset-x-0 ${column === 0 ? "rounded-l-full" : ""} ${column === 6 ? "rounded-r-full" : ""}`
                : hasRange && isStart && column !== 6
                  ? "left-1/2 right-0"
                  : hasRange && isEnd && column !== 0
                    ? "left-0 right-1/2"
                    : null

              return (
                <div key={value} className="relative">
                  {band && (
                    <span
                      aria-hidden="true"
                      className={`absolute inset-y-0 bg-primary-soft ${band}`}
                    />
                  )}
                  {/* eslint-disable-next-line no-restricted-syntax -- calendar day cell */}
                  <button
                    type="button"
                    onClick={() => selectDate(date)}
                    className={`relative flex h-11 w-full items-center justify-center rounded-full font-extrabold transition-colors focus-visible:z-10 ${
                      isSelected
                        ? "bg-primary text-primary-foreground"
                        : `hover:bg-primary-soft-hover ${
                            isHighlighted && isInRange
                              ? "text-primary-soft-foreground"
                              : value >= todayValue
                                ? "text-foreground"
                                : "text-muted-foreground"
                          } ${
                            isHighlighted && !isInRange
                              ? "ring-1 ring-inset ring-primary/40"
                              : ""
                          }`
                    }`}
                    aria-label={date.toLocaleDateString("en-US", {
                      weekday: "long",
                      month: "long",
                      day: "numeric",
                      year: "numeric",
                    })}
                    aria-pressed={isSelected}
                    aria-current={isToday ? "date" : undefined}
                  >
                    {date.getDate()}
                    {isToday && (
                      <span className="absolute bottom-1.5 size-1 rounded-full bg-current" aria-hidden="true" />
                    )}
                  </button>
                </div>
              )
            })}
          </div>

          <div className="mt-2 space-y-1 text-xs text-muted-foreground md:text-sm">
            {highlightRange && (
              <p>Trip: {formatTripRange(highlightRange.start, highlightRange.end)}</p>
            )}
            <p>{selectingEnd ? endHint : startHint}</p>
          </div>
        </div>
      )}
    </div>
  )
}

function parseISODate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
}

function toISODate(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1)
}

function addMonths(date: Date, amount: number) {
  return new Date(date.getFullYear(), date.getMonth() + amount, 1)
}

/** The days of the month, after a blank per weekday before the 1st. */
function buildCalendarDays(month: Date) {
  const year = month.getFullYear()
  const index = month.getMonth()
  const blanks = Array<null>(month.getDay()).fill(null)
  const count = new Date(year, index + 1, 0).getDate()
  return [...blanks, ...Array.from({ length: count }, (_, day) => new Date(year, index, day + 1))]
}
