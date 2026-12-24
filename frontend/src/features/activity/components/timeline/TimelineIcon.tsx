import { createElement } from "react"
import { Hotel, ListChecks, MapPin, StickyNote, type LucideProps } from "lucide-react"

import { cn } from "@/lib/utils"
import { TransportIcon } from "@/features/transportation/components/TransportIcon"

type Kind = "location" | "note" | "todo" | "transport" | "stay"

// One soft blue for places and bookings, neutral for notes and to-dos (DESIGN.md §2.1).
const STYLE: Record<Kind, string> = {
  location: "bg-primary-soft text-primary-soft-foreground",
  transport: "bg-primary-soft text-primary-soft-foreground",
  stay: "bg-primary-soft text-primary-soft-foreground",
  note: "bg-muted text-muted-foreground",
  todo: "bg-muted text-muted-foreground",
}

const KIND_ICON: Record<Exclude<Kind, "transport">, typeof MapPin> = {
  location: MapPin,
  stay: Hotel,
  note: StickyNote,
  todo: ListChecks,
}

/** Icon for a timeline item; picked at module level, not during render. */
function KindIcon({ kind, transportType, ...props }: { kind: Kind; transportType?: string } & LucideProps) {
  if (kind === "transport") return <TransportIcon type={transportType} {...props} />
  return createElement(KIND_ICON[kind], props)
}

/** Round icon on the timeline rail of a shared trip. */
export function TimelineIcon({ kind, transportType }: { kind: Kind; transportType?: string }) {
  return (
    <div className="flex h-11 w-11 items-center justify-center">
      <span className={cn("flex h-9 w-9 items-center justify-center rounded-full ring-4 ring-background", STYLE[kind])}>
        <KindIcon kind={kind} transportType={transportType} className="h-4 w-4" aria-hidden="true" />
      </span>
    </div>
  )
}
