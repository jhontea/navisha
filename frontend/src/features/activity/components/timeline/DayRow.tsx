import type { ComponentPropsWithRef, ReactNode } from "react"
import { Navigation } from "lucide-react"

import { StatusChip } from "@/components/StatusChip"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { DayRowData } from "../../lib/dayRow"

/** Second line of a row: "Until 11:30 · 2-3-1 Asakusa". */
function RowMeta({ row }: { row: DayRowData }) {
  if (!row.meta && !row.end) return null
  return (
    <p className="line-clamp-2 text-xs text-muted-foreground tabular-nums md:text-sm">
      {[row.end && `Until ${row.end}`, row.meta].filter(Boolean).join(" · ")}
    </p>
  )
}

/**
 * One row of the itinerary (docs/DESIGN.md §5 DayRow): time, picture, name and one round
 * action. `nowLabel` turns it into the current row: larger, outlined, with Directions.
 * `children` (notes, to-dos, warnings) go below the name.
 */
export function DayRow({
  row,
  art,
  action,
  nowLabel,
  done = false,
  selected = false,
  children,
  className,
  ...props
}: ComponentPropsWithRef<"div"> & {
  row: DayRowData
  art: ReactNode
  action: ReactNode
  /** "Now" or "Next in 40 min". */
  nowLabel?: string
  done?: boolean
  selected?: boolean
}) {
  if (nowLabel) {
    return (
      <div
        className={cn(
          "grid grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-x-3 rounded-xl border-2 border-primary bg-card p-3 shadow-active transition-colors md:grid-cols-[3rem_minmax(0,1fr)_auto_auto] md:px-6 md:py-4",
          selected && "bg-primary-soft",
          className,
        )}
        {...props}
      >
        <div className="row-span-2">{art}</div>
        <p className="flex flex-wrap items-center gap-x-2 self-end text-xl font-extrabold text-primary tabular-nums">
          {row.start}
          <StatusChip tone="info">{nowLabel}</StatusChip>
        </p>
        <div className="row-span-2">{action}</div>
        <div className="col-start-2 self-start wrap-anywhere">
          <h3 className="text-xl font-extrabold text-foreground">{row.title}</h3>
          <RowMeta row={row} />
        </div>
        {children && <div className="col-start-2 col-end-4 md:row-start-3 md:col-end-5">{children}</div>}
        {row.directionsUrl && (
          <a
            href={row.directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Directions to ${row.title}`}
            onClick={(event) => event.stopPropagation()}
            className={buttonVariants({ className: "col-span-full mt-3 md:col-span-1 md:col-start-4 md:row-span-2 md:row-start-1 md:mt-0" })}
          >
            <Navigation className="fill-current" aria-hidden="true" />
            Directions
          </a>
        )}
      </div>
    )
  }

  return (
    <div
      className={cn(
        "grid grid-cols-[2.5rem_2rem_minmax(0,1fr)_auto] items-center gap-x-2 rounded-xl py-2 pr-1 pl-3 transition-colors md:grid-cols-[3rem_2.5rem_minmax(0,1fr)_auto] md:gap-x-4 md:py-3 md:pr-3 md:pl-6",
        done ? "bg-transparent" : "bg-card",
        selected && "bg-primary-soft",
        className,
      )}
      {...props}
    >
      <p className={cn("text-sm font-extrabold tabular-nums md:text-base", done ? "text-muted-foreground" : "text-foreground")}>{row.start}</p>
      <div className={cn(done && "opacity-70 saturate-50")}>{art}</div>
      <div className="wrap-anywhere">
        <h3 className={cn("text-sm md:text-base", done ? "font-bold text-muted-foreground" : "font-extrabold text-foreground")}>{row.title}</h3>
        <RowMeta row={row} />
      </div>
      {action}
      {children && <div className="col-start-3 col-end-5 pr-2">{children}</div>}
    </div>
  )
}
