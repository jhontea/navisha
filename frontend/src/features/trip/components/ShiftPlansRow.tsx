import { SelectableRow } from "@/components/SelectableRow"
import { getInclusiveDayCount } from "../lib/dates"

/** Edit trip, start date changed: should the trip's plans move with the dates? */
export function ShiftPlansRow({
  from,
  to,
  checked,
  onToggle,
  disabled,
}: {
  /** Start date when the form opened. */
  from: string
  /** New start date. */
  to: string
  checked: boolean
  onToggle: () => void
  disabled?: boolean
}) {
  const later = to > from
  const days = ((later ? getInclusiveDayCount(from, to) : getInclusiveDayCount(to, from)) ?? 1) - 1
  const move = `${days} ${days === 1 ? "day" : "days"} ${later ? "later" : "earlier"}`

  return (
    <SelectableRow selected={checked} onToggle={onToggle} disabled={disabled}>
      <span className="flex flex-col gap-0.5">
        <span className="text-sm font-bold text-foreground">Move plans with the dates</span>
        <span className="text-xs text-muted-foreground">
          {checked
            ? `Day 1 stays Day 1. Activities, notes, bookings and planned expenses move ${move}. Change tickets and stays with the provider yourself.`
            : "Plans and bookings stay on their dates."}
        </span>
      </span>
    </SelectableRow>
  )
}
