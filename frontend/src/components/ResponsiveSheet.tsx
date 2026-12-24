"use client"

import { useRef, useState, type ComponentProps, type ReactNode } from "react"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

/**
 * One container for forms and detail panels: a bottom sheet on phones and a
 * centered dialog from `md` up (both come from DialogContent). Built on the base-ui Dialog, so focus
 * trapping, Escape and outside-click closing come for free.
 */
export function ResponsiveSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  className,
  finalFocus,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  children: ReactNode
  className?: string
  /** Where focus goes on close, when the opener is gone (default: back to it). */
  finalFocus?: ComponentProps<typeof DialogContent>["finalFocus"]
}) {
  // Callers usually clear their state when closing (title flips to "Add", children
  // become null), so keep showing the last open content until the exit animation
  // ends. Adjusted during render, like RouteProgress.
  const [held, setHeld] = useState<{ title: string; description?: string; children: ReactNode } | null>(null)
  if (open && (held?.title !== title || held.description !== description || held.children !== children)) {
    setHeld({ title, description, children })
  }
  const shown = !open && held ? held : { title, description, children }
  const popupRef = useRef<HTMLDivElement>(null)

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      onOpenChangeComplete={(isOpen) => {
        if (!isOpen) setHeld(null)
      }}
    >
      <DialogContent
        ref={popupRef}
        // Base UI only spares the first input on a touch-opened trigger, and these sheets are
        // controlled, so on touch focus the popup or the phone keyboard pops up on open.
        initialFocus={() => (window.matchMedia("(pointer: coarse)").matches ? popupRef.current : true)}
        finalFocus={finalFocus}
        className={className}
      >
        <DialogHeader className="min-h-9 justify-center">
          <DialogTitle>{shown.title}</DialogTitle>
          {shown.description && <DialogDescription>{shown.description}</DialogDescription>}
        </DialogHeader>
        {shown.children}
      </DialogContent>
    </Dialog>
  )
}
