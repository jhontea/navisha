import { Sticker } from "@/components/Sticker"
import { TransportArt } from "@/features/transportation/components/TransportArt"
import type { DayRowData, DayRowEntry } from "../../lib/dayRow"

/** The picture of a timeline entry: its sticker, or a line icon of the same size. */
export function EntryArt({ entry, row, className }: { entry: DayRowEntry; row: DayRowData; className?: string }) {
  if (entry.kind === "transport") return <TransportArt type={entry.data.type} className={className} />
  return <Sticker name={row.sticker ?? "note"} className={className} />
}
