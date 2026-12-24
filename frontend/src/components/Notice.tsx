import type { ReactNode } from "react"
import { AlertCircle, type LucideIcon } from "lucide-react"

import { cn } from "@/lib/utils"

/**
 * Inline message with a title. `error` (red) is for content that is missing; `warning` (blue)
 * for anything the user can still work with, e.g. a daily limit or saved data.
 */
export function Notice({
  tone,
  title,
  icon: Icon = AlertCircle,
  className,
  children,
}: {
  tone: "warning" | "error"
  title: string
  icon?: LucideIcon
  className?: string
  children: ReactNode
}) {
  const isError = tone === "error"
  return (
    <div
      role={isError ? "alert" : "status"}
      className={cn(
        "mb-4 flex items-start gap-3 rounded-xl px-4 py-3 text-sm",
        isError ? "bg-destructive-bg text-foreground" : "bg-primary-soft text-primary-soft-foreground",
        className,
      )}
    >
      <Icon className={cn("size-5 shrink-0", isError ? "text-destructive" : "text-primary")} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className={cn("font-extrabold", isError && "text-destructive")}>{title}</p>
        <p>{children}</p>
      </div>
    </div>
  )
}
