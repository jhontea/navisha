import { type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"

interface EmptyStateProps {
  icon?: LucideIcon
  /** Shown instead of the icon, normally `<Sticker name="…" className="size-16" />`. */
  illustration?: React.ReactNode
  title: string
  /** `h1` when this is the whole page. */
  titleAs?: "p" | "h1"
  description?: string
  action?: React.ReactNode
  className?: string
  /** Space around it: `sm` inside a list or card. */
  size?: "sm" | "md" | "lg"
}

const SPACE = { sm: "py-6", md: "py-8", lg: "py-16" }

/** Nothing here yet: one sticker or icon, a title, one sentence, one main button. */
export function EmptyState({ icon: Icon, illustration, title, titleAs: Title = "p", description, action, className, size = "md" }: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-2 px-pad text-center", SPACE[size], className)}>
      {illustration ??
        (Icon && (
          <span className="grid size-16 place-items-center rounded-full bg-primary-soft text-primary">
            <Icon className="size-7" aria-hidden="true" />
          </span>
        ))}
      <Title className="font-display text-xl font-extrabold text-foreground">{title}</Title>
      {description && <p className="max-w-[34ch] text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}
