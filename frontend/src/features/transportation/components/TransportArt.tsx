import { Sticker } from "@/components/Sticker"
import { cn } from "@/lib/utils"
import { transportSticker } from "../lib/transportType"
import { TransportIcon } from "./TransportIcon"

/** The picture of a transport: its sticker, or a line icon of the same size. */
export function TransportArt({ type, className }: { type: string; className?: string }) {
  const sticker = transportSticker(type)
  if (sticker) return <Sticker name={sticker} className={className} />
  return (
    <span className={cn("grid size-8 shrink-0 place-items-center text-primary md:size-10 [&_svg]:size-5 md:[&_svg]:size-6", className)}>
      <TransportIcon type={type} aria-hidden="true" />
    </span>
  )
}
