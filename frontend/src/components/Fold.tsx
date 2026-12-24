import type { ReactNode } from "react"
import { ChevronDown } from "lucide-react"

import { Card } from "@/components/ui/card"

/** A card that opens on press, e.g. transport that is over: picture, two lines, then `children`. */
export function Fold({
  rowId,
  art,
  meta,
  title,
  children,
}: {
  /** Lets lib/rowFlash tint this card after a save or Undo. */
  rowId?: string
  art: ReactNode
  meta: string
  title: string
  children: ReactNode
}) {
  return (
    <Card render={<details data-row-id={rowId} />} className="group/fold">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 rounded-lg [&::-webkit-details-marker]:hidden">
        {art}
        <span className="min-w-0 flex-1 text-sm text-foreground wrap-anywhere">
          <span className="block text-xs text-muted-foreground tabular-nums md:text-sm">{meta}</span>
          <span className="line-clamp-2">{title}</span>
        </span>
        <ChevronDown className="size-5 shrink-0 text-primary transition-[rotate] duration-150 group-open/fold:rotate-180" aria-hidden="true" />
      </summary>
      <div className="mt-3">{children}</div>
    </Card>
  )
}
