"use client"

import { useEffect, useRef, type CSSProperties } from "react"

import { MoneyText } from "@/components/MoneyText"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { formatShortRange, formatWeekdayDate } from "@/lib/calendar"
import { compactAmount, formatMoney } from "@/lib/money"
import { cn } from "@/lib/utils"
import type { DailyTotals } from "../lib/budget"

/** One column per trip day; pressing one shows that day's expenses, pressing it again shows all. */
export function DailySpending({
  daily,
  currency,
  today,
  selected,
  onSelect,
}: {
  daily: DailyTotals
  currency: string
  today: string
  selected: string | null
  onSelect: (date: string | null) => void
}) {
  const scroller = useRef<HTMLDivElement>(null)
  const range = formatShortRange(daily.days[0]?.date, daily.days.at(-1)?.date)

  // A long trip scrolls sideways: keep the chosen day in view.
  useEffect(() => {
    const el = scroller.current
    const day = el?.querySelector<HTMLElement>("[aria-pressed=true]")
    if (el && day) el.scrollLeft = day.offsetLeft - (el.clientWidth - day.offsetWidth) / 2
  }, [selected])

  return (
    <Card render={<section aria-labelledby="daily-heading" />} className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="daily-heading" className="font-display text-xl font-extrabold text-foreground">
          Daily spending
        </h2>
        <p className="text-xs text-muted-foreground md:text-sm">{[currency, range].filter(Boolean).join(" · ")}</p>
      </div>
      <div ref={scroller} role="group" aria-label="Daily spending, choose a day" className="relative -m-1.5 flex gap-1 overflow-x-auto p-1.5 scrollbar-none">
        {daily.days.map((d) => {
          const isToday = d.date === today
          const pressed = d.date === selected
          const date = formatShortRange(d.date, null)
          return (
            // eslint-disable-next-line no-restricted-syntax -- a chart column that selects its day
            <button
              key={d.date}
              type="button"
              aria-pressed={pressed}
              aria-label={`${isToday ? "Today, " : ""}${formatWeekdayDate(d.date)}, ${formatMoney(d.total, currency)}`}
              onClick={() => onSelect(pressed ? null : d.date)}
              className={cn(
                "flex min-w-12 flex-1 flex-col items-center justify-end gap-2 rounded-lg py-2 text-xs transition-colors md:text-sm",
                pressed ? "bg-primary-soft text-primary" : "text-muted-foreground hover:bg-primary-soft",
              )}
            >
              <span className="flex h-27 flex-col items-center justify-end gap-2 md:h-37">
                <span className="tabular-nums">{compactAmount(d.total)}</span>
                <span
                  className={cn(
                    "h-[calc(var(--share)*5.25rem)] min-h-1 w-6 shrink-0 rounded-t-full transition-colors md:h-[calc(var(--share)*7.5rem)]",
                    pressed ? "bg-primary" : "bg-primary-soft-pressed",
                  )}
                  style={{ "--share": daily.max > 0 ? d.total / daily.max : 0 } as CSSProperties}
                />
              </span>
              <span className="font-extrabold whitespace-nowrap">{isToday ? "Today" : date}</span>
            </button>
          )
        })}
      </div>
      {daily.outside > 0 && (
        <p className="border-t pt-3 text-xs text-muted-foreground md:text-sm">
          Before or after the trip: <MoneyText amount={daily.outside} currency={currency} className="font-extrabold text-foreground" />
        </p>
      )}
    </Card>
  )
}

export function DailySpendingSkeleton() {
  return (
    <Card aria-hidden="true" className="flex flex-col gap-3">
      <Skeleton variant="text" className="h-6 w-36" />
      <div className="flex h-38 items-end justify-around md:h-48.5">
        {["h-2/3", "h-1/3", "h-1/2", "h-1/4", "h-1/3"].map((height, i) => (
          <Skeleton key={i} className={cn("w-6 rounded-full", height)} />
        ))}
      </div>
    </Card>
  )
}
