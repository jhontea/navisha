"use client"

import * as React from "react"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { XIcon } from "lucide-react"

/** Dims the page behind every dialog and sheet. */
export const scrimClass =
  "fixed inset-0 isolate z-50 bg-shade/50 duration-100 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0"

/**
 * One panel for dialogs, form sheets and confirmations (docs/DESIGN.md §5): a sheet from the
 * bottom edge on phones, centered from `md` up.
 */
export const panelClass = cn(
  // The grid track may shrink (minmax(0,1fr)) so a wide child, e.g. an iOS date/time input,
  // cannot widen the panel and make it scroll sideways.
  "fixed inset-x-0 bottom-0 z-50 mx-auto grid max-h-[90dvh] w-full max-w-140 grid-cols-[minmax(0,1fr)] gap-6 overflow-x-hidden overflow-y-auto rounded-t-3xl bg-popover p-pad pb-[max(var(--space-pad),env(safe-area-inset-bottom))] text-sm text-popover-foreground shadow-overlay outline-hidden",
  "md:top-1/2 md:bottom-auto md:max-h-[85vh] md:-translate-y-1/2 md:rounded-3xl md:pb-pad",
  // Enter/exit: on phones the panel slides up (translate transition) under coss's fade, with
  // coss's zoom off and its exit fade off (a fading panel reads as dissolving, not sliding
  // down); from `md` up coss's fade + zoom alone. No opacity-0 on data-ending-style: coss's
  // exit keyframe would start from it and the dialog would vanish in one frame. Base UI sets
  // data-starting/ending-style.
  "transition-[translate] duration-250 ease-soft motion-reduce:transition-none",
  "data-starting-style:translate-y-full data-ending-style:translate-y-full md:data-starting-style:-translate-y-1/2 md:data-ending-style:-translate-y-1/2",
  "data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 max-md:data-open:zoom-in-[1] max-md:data-closed:zoom-out-[1] max-md:data-closed:fade-out-100",
)

/** Buttons share the row on phones and sit at the right from `md` up. */
export const panelActionsClass = "flex gap-3 *:flex-1 *:px-3 md:justify-end md:*:flex-none md:*:px-4"

function Dialog({ ...props }: DialogPrimitive.Root.Props) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />
}

function DialogTrigger({ ...props }: DialogPrimitive.Trigger.Props) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}

function DialogPortal({ ...props }: DialogPrimitive.Portal.Props) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />
}

function DialogClose({ ...props }: DialogPrimitive.Close.Props) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

function DialogOverlay({
  className,
  ...props
}: DialogPrimitive.Backdrop.Props) {
  return (
    <DialogPrimitive.Backdrop
      data-slot="dialog-overlay"
      className={cn(scrimClass, className)}
      {...props}
    />
  )
}

function DialogContent({
  className,
  children,
  showCloseButton = true,
  ...props
}: DialogPrimitive.Popup.Props & {
  showCloseButton?: boolean
}) {
  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Popup
        data-slot="dialog-content"
        className={cn(panelClass, className)}
        {...props}
      >
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close
            data-slot="dialog-close"
            render={
              <Button
                variant="soft"
                className="absolute top-3 right-3 md:top-5 md:right-5"
                size="icon"
              />
            }
          >
            <XIcon
            />
            <span className="sr-only">Close</span>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Popup>
    </DialogPortal>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex flex-col gap-1 pr-12", className)}
      {...props}
    />
  )
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  showCloseButton?: boolean
}) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(panelActionsClass, className)}
      {...props}
    >
      {children}
      {showCloseButton && (
        <DialogPrimitive.Close render={<Button variant="outline" />}>
          Close
        </DialogPrimitive.Close>
      )}
    </div>
  )
}

function DialogTitle({ className, ...props }: DialogPrimitive.Title.Props) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn(
        "font-heading text-xl font-extrabold",
        className
      )}
      {...props}
    />
  )
}

function DialogDescription({
  className,
  ...props
}: DialogPrimitive.Description.Props) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn(
        "text-sm text-muted-foreground [a]:*:underline [a]:*:underline-offset-3 hover:[a]:*:text-foreground",
        className
      )}
      {...props}
    />
  )
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
}
