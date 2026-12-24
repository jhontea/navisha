"use client"

import type { ComponentType } from "react"
import { Plus } from "lucide-react"

import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { useOnline } from "@/lib/useOnline"

type Action = { label: string; icon: ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" }>; onSelect: () => void }

// Phones only, bottom right, just above the floating tab bar (FloatingNav: 58px
// at bottom max(0.75rem, safe area)).
const POSITION =
  "fixed right-4 bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+4.75rem)] z-40 [view-transition-name:fab] md:hidden"
const BUTTON =
  "flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-overlay transition-[scale,background-color] duration-150 ease-out motion-safe:active:scale-[.92] hover:bg-primary-hover active:bg-primary-pressed disabled:bg-border disabled:text-muted-foreground motion-reduce:transition-none"

/**
 * The page's main "add" action as a floating button on phones, so it is in reach
 * without scrolling. One action opens it directly; several open a small menu.
 * Disabled offline, where writes are refused anyway.
 */
export function FloatingAddButton({ label, onClick, actions }: { label: string; onClick?: () => void; actions?: Action[] }) {
  const online = useOnline()

  if (!actions) {
    return (
      <div className={POSITION}>
        <button type="button" aria-label={label} title={label} onClick={onClick} disabled={!online} className={BUTTON}>
          <Plus className="size-6" aria-hidden="true" />
        </button>
      </div>
    )
  }

  return (
    <div className={POSITION}>
      <DropdownMenu>
        <DropdownMenuTrigger aria-label={label} title={label} disabled={!online} className={BUTTON}>
          <Plus className="size-6" aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="end" sideOffset={10} className="w-56">
          {actions.map(({ label: itemLabel, icon: Icon, onSelect }) => (
            <DropdownMenuItem key={itemLabel} onClick={onSelect}>
              <Icon className="size-5 text-primary" aria-hidden="true" />
              {itemLabel}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

/** Keeps the last card clear of the floating button on phones. */
export function FloatingAddSpacer() {
  return <div className="h-16 md:hidden" aria-hidden="true" />
}
