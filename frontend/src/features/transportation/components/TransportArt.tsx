import { Sticker } from "@/components/Sticker"
import { cn } from "@/lib/utils"
import { TransportIcon } from "./TransportIcon"

/** The picture of a transport: the flight or train sticker, or a line icon of the same size. */
export function TransportArt({ type, className }: { type: string; className?: string }) {
  if (type === "flight" || type === "train") return <Sticker name={type} className={className} />
  return (
    <span className={cn("grid size-8 shrink-0 place-items-center text-primary md:size-10 [&_svg]:size-5 md:[&_svg]:size-6", className)}>
      <TransportIcon type={type} aria-hidden="true" />
    </span>
  )
}
