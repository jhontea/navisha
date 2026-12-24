import { CalendarArrowUp, Copy, X } from "lucide-react"

import { IconButton } from "@/components/IconButton"
import { Button } from "@/components/ui/button"
import type { ActivitySelection } from "../../hooks/useActivitySelection"

/** Select-mode bar: count, Select all/Clear, Move to…, Copy to… and exit. */
export function ActivitySelectToolbar({
  selection,
  activityCount,
  onMove,
  onCopy,
}: {
  selection: ActivitySelection
  activityCount: number
  onMove: () => void
  onCopy: () => void
}) {
  const count = selection.selected.length
  const all = count === activityCount

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl bg-card py-2 pr-2 pl-4 shadow-card">
      <span className="text-sm font-extrabold text-foreground tabular-nums">{count} selected</span>
      <Button type="button" variant="ghost" onClick={all ? selection.clearSelection : selection.selectAll}>
        {all ? "Clear" : "Select all"}
      </Button>
      <div className="ml-auto flex flex-wrap items-center justify-end gap-1">
        <Button type="button" disabled={count === 0} onClick={onMove}>
          <CalendarArrowUp aria-hidden="true" />
          Move to…
        </Button>
        <Button type="button" variant="soft" disabled={count === 0} onClick={onCopy}>
          <Copy aria-hidden="true" />
          Copy to…
        </Button>
        <IconButton label="Exit select mode" icon={<X />} onClick={selection.exitSelectMode} />
      </div>
    </div>
  )
}
