import type { ReactNode } from "react"
import { Navigation } from "lucide-react"

import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { DayRowData, DayRowEntry } from "../lib/dayRow"
import { EntryArt } from "./timeline/EntryArt"

export function DirectionsButton({ url, name, className }: { url: string; name: string; className?: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Directions to ${name}`}
      title="Directions"
      className={buttonVariants({ variant: "soft", size: "icon", className })}
    >
      <Navigation className="fill-current" aria-hidden="true" />
    </a>
  )
}

/**
 * A plan of the day, read only: Trips and the shared trip. On phones the time goes under
 * the name, before the address. With `onSelect` the whole row picks the place on a map.
 */
export function PlanRow({
  entry,
  row,
  selected = false,
  onSelect,
  children,
  ...props
}: {
  entry: DayRowEntry
  row: DayRowData
  id?: string
  selected?: boolean
  onSelect?: () => void
  /** Below the second line. */
  children?: ReactNode
}) {
  return (
    <article
      {...props}
      className={cn(
        "relative -mx-2 grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-x-2 rounded-xl px-2 py-2 transition-colors md:grid-cols-[3rem_2.5rem_minmax(0,1fr)_auto] md:gap-x-4 md:py-3",
        onSelect && !selected && "hover:bg-primary-soft/50",
        selected && "bg-primary-soft",
      )}
    >
      <p className="hidden font-extrabold text-foreground tabular-nums md:block">{row.start}</p>
      <EntryArt entry={entry} row={row} />
      <div className="wrap-anywhere">
        <h3 className="text-sm font-extrabold text-foreground md:text-base">
          {onSelect ? (
            // eslint-disable-next-line no-restricted-syntax -- the title is the button; its ::after covers the row
            <button type="button" aria-pressed={selected} onClick={onSelect} className="cursor-pointer text-left after:absolute after:inset-0 after:rounded-xl">
              {row.title}
            </button>
          ) : (
            row.title
          )}
        </h3>
        {(row.start || row.meta) && (
          <p className="flex gap-2 text-xs text-muted-foreground md:text-sm">
            {row.start && <span className="shrink-0 font-extrabold text-primary tabular-nums md:hidden">{row.start} </span>}
            <span className="line-clamp-2">{row.meta}</span>
          </p>
        )}
        {children}
      </div>
      {row.directionsUrl && <DirectionsButton url={row.directionsUrl} name={row.title} className={cn("relative", selected && "bg-card")} />}
    </article>
  )
}
