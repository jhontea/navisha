import type { ComponentProps } from "react"
import { LoaderCircle } from "lucide-react"

import { ResponsiveSheet } from "@/components/ResponsiveSheet"
import { SaveErrorAlert } from "@/components/forms/FormActions"
import { Button } from "@/components/ui/button"
import { DateTile } from "@/features/trip/components/DateTiles"
import type { Day } from "@/features/trip/types"
import { cn } from "@/lib/utils"

// Module-level so the ref runs once per alert (a new key remounts it): keep it in view in a scrolled list.
const scrollIntoView = (el: HTMLParagraphElement | null) => el?.scrollIntoView({ block: "nearest" })

/** Move to / Copy to: the trip's other days, one tap each. */
export function DayPickerSheet({
  open,
  onOpenChange,
  title,
  description,
  days,
  busyDayId,
  error,
  onPick,
  finalFocus,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  days: Day[]
  /** The day being saved to; every row ignores taps until it settles. */
  busyDayId: string | null
  error: { message: string | null; key: number } | null
  onPick: (day: Day) => void
  finalFocus?: ComponentProps<typeof ResponsiveSheet>["finalFocus"]
}) {
  return (
    <ResponsiveSheet open={open} onOpenChange={onOpenChange} title={title} description={description} finalFocus={finalFocus}>
      <div className="flex flex-col gap-4">
        {error?.message && <SaveErrorAlert key={error.key} ref={scrollIntoView} message={error.message} />}
        <ul className="-mx-2 flex flex-col gap-1">
          {days.map((day) => {
            const busy = busyDayId === day.id
            return (
              <li key={day.id}>
                <Button
                  variant="ghost"
                  // aria-disabled, not disabled: a disabled button drops focus, which must stay on the tapped row.
                  aria-disabled={busyDayId !== null}
                  aria-busy={busy}
                  onClick={() => busyDayId === null && onPick(day)}
                  className={cn(
                    "h-auto w-full justify-start gap-3 rounded-xl p-2 text-left font-bold whitespace-normal text-foreground focus-visible:bg-primary-soft focus-visible:outline-offset-0",
                    "aria-disabled:scale-100 aria-disabled:cursor-progress aria-disabled:bg-transparent aria-disabled:text-foreground",
                    busy && "bg-primary-soft aria-disabled:bg-primary-soft",
                  )}
                >
                  <span aria-hidden="true">
                    <DateTile
                      date={day.date}
                      className={cn("group-hover/button:bg-card group-focus-visible/button:bg-card", busy && "bg-card")}
                    />
                  </span>
                  <span className="min-w-0 flex-1 wrap-anywhere">
                    <span className="block font-extrabold">
                      Day {day.day_number}
                      <span className="sr-only">
                        , {new Date(`${day.date}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })}
                      </span>
                    </span>
                    {day.title && <span className="block text-sm text-muted-foreground">{day.title}</span>}
                  </span>
                  {/* Always there, so the spinner does not push the title onto another line. */}
                  <span className="grid size-5 place-items-center" aria-hidden="true">
                    {busy && <LoaderCircle className="size-5 animate-spin text-primary" />}
                  </span>
                </Button>
              </li>
            )
          })}
        </ul>
      </div>
    </ResponsiveSheet>
  )
}
