import { ListChecks, StickyNote } from "lucide-react"

import { Sticker } from "@/components/Sticker"
import { TransportIcon } from "@/features/transportation/components/TransportIcon"
import { cn } from "@/lib/utils"
import type { DayRowData } from "../../lib/dayRow"
import type { TimelineEntry } from "../../lib/timeline"

/** The picture of a timeline entry: its sticker, or a line icon of the same size. */
export function EntryArt({ entry, row, className }: { entry: TimelineEntry; row: DayRowData; className?: string }) {
  if (row.sticker) return <Sticker name={row.sticker} className={className} />
  return (
    <span className={cn("grid size-8 shrink-0 place-items-center text-primary md:size-10 [&_svg]:size-5 md:[&_svg]:size-6", className)}>
      {entry.kind === "transport" ? (
        <TransportIcon type={entry.data.type} aria-hidden="true" />
      ) : entry.kind === "activity" && entry.activity.type === "todo" ? (
        <ListChecks aria-hidden="true" />
      ) : (
        <StickyNote aria-hidden="true" />
      )}
    </span>
  )
}
