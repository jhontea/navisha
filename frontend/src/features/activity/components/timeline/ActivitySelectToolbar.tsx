import { Copy, X } from "lucide-react"

import { IconButton } from "@/components/IconButton"
import { buttonVariants, Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import type { Day } from "@/features/trip/types"
import type { ActivitySelection } from "../../hooks/useActivitySelection"

/** Select-mode bar: count, Select all/Clear, Copy to… and exit. */
export function ActivitySelectToolbar({
  selection,
  activityCount,
  dayId,
  days,
}: {
  selection: ActivitySelection
  activityCount: number
  dayId: string
  days: Day[]
}) {
  const { selectedIds, copying } = selection

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl bg-card py-2 pr-2 pl-4 shadow-card">
      <span className="text-sm font-extrabold text-foreground tabular-nums">{selectedIds.size} selected</span>
      <Button
        type="button"
        variant="ghost"
        onClick={selectedIds.size === activityCount ? selection.clearSelection : selection.selectAll}
      >
        {selectedIds.size === activityCount ? "Clear" : "Select all"}
      </Button>
      <div className="ml-auto flex items-center gap-1">
        <DropdownMenu>
          <DropdownMenuTrigger
            disabled={selectedIds.size === 0 || copying}
            className={buttonVariants()}
          >
            <Copy aria-hidden="true" />
            {copying ? "Copying…" : "Copy to…"}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Copy to day</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {days
                .filter((d) => d.id !== dayId)
                .map((d) => (
                  <DropdownMenuItem key={d.id} onClick={() => selection.copyToDay(d.id)}>
                    Day {d.day_number}
                    <span className="ml-auto text-xs text-muted-foreground">
                      {new Date(d.date + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                    </span>
                  </DropdownMenuItem>
                ))}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
        <IconButton label="Exit select mode" icon={<X />} onClick={selection.exitSelectMode} />
      </div>
    </div>
  )
}
