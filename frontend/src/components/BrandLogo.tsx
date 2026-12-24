import { BrandMark } from "@/components/BrandMark"
import { cn } from "@/lib/utils"

/** Navisha logomark + wordmark (docs/DESIGN.md §8). Wrap in a Link where it navigates. */
export function BrandLogo({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2", className)}>
      <BrandMark />
      <span className="font-display text-xl font-black tracking-tight text-foreground">
        Navisha
      </span>
    </span>
  )
}
