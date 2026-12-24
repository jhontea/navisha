"use client"

import { MoreHorizontal, Pencil, Trash2 } from "lucide-react"

import { buttonVariants } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"

/** ⋯ menu of a booking: "Edit stay", "Delete stay". */
export function BookingActions({
  label,
  noun,
  variant = "ghost",
  className,
  onEdit,
  onDelete,
}: {
  label: string
  noun: "stay" | "transport"
  /** `deep` on the blue stay card. */
  variant?: "ghost" | "deep"
  className?: string
  onEdit: () => void
  onDelete: () => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label={label} className={buttonVariants({ variant, size: "icon", className })}>
        <MoreHorizontal aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuItem onClick={onEdit}>
          <Pencil aria-hidden="true" />
          Edit {noun}
        </DropdownMenuItem>
        <DropdownMenuItem variant="destructive" onClick={onDelete}>
          <Trash2 aria-hidden="true" />
          Delete {noun}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
