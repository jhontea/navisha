import { useEffect, useRef, type ReactNode, type Ref } from "react"
import { AlertCircle, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { panelActionsClass } from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

type FormActionsProps = {
  submitLabel: string
  submittingLabel?: string
  cancelLabel?: string
  isSubmitting?: boolean
  submitDisabled?: boolean
  submitAriaDescribedBy?: string
  onCancel?: () => void
  onSubmit?: () => void
  submitType?: "submit" | "button"
  submitIcon?: ReactNode
  className?: string
  /**
   * Inline save error shown above the buttons (E2); a new `errorKey` replays the shake.
   * An `errorKey` without a message (offline) still marks a failed save, so focus returns to Save.
   */
  error?: string | null
  errorKey?: number
  /** `lg` (52px) for the form of a whole page; sheets keep the default 44px. */
  size?: "default" | "lg"
  /** A second save button in place of Cancel; `busy` when it started the running save. */
  secondary?: { label: string; onClick: () => void; busy?: boolean }
}

/** Focus fell to an ancestor of the button (body, sheet, form) because the disabled fieldset/button blurred it. */
export function focusWasDropped(active: Element | null, button: Element | null) {
  return Boolean(button) && (!active || active.contains(button))
}

// Module-level so the ref is stable: it runs once per mount (a new errorKey remounts), not on every re-render.
// The message pushes the buttons down; keep them on screen in a scrolled sheet.
const scrollActionsIntoView = (el: HTMLParagraphElement | null) => el?.parentElement?.scrollIntoView({ block: "nearest" })

export function FormActions({
  submitLabel,
  submittingLabel = "Saving…",
  cancelLabel = "Cancel",
  isSubmitting = false,
  submitDisabled = false,
  submitAriaDescribedBy,
  onCancel,
  onSubmit,
  submitType = "submit",
  submitIcon,
  className,
  error,
  errorKey,
  size = "default",
  secondary,
}: FormActionsProps) {
  const submitRef = useRef<HTMLButtonElement>(null)
  const secondaryRef = useRef<HTMLButtonElement>(null)
  const secondaryBusy = Boolean(secondary?.busy)
  // After a failed save give focus back to the button that saved, unless the user already moved it elsewhere.
  useEffect(() => {
    const button = secondaryBusy ? secondaryRef.current : submitRef.current
    if (errorKey && !isSubmitting && focusWasDropped(document.activeElement, button)) button?.focus()
  }, [errorKey, isSubmitting, secondaryBusy])

  return (
    <div className={cn(className)}>
      {error && <SaveErrorAlert key={errorKey} ref={scrollActionsIntoView} message={error} className="mb-4" />}
      <div className={cn(panelActionsClass, size === "lg" && "md:*:px-6")}>
        {secondary ? (
          // Wraps instead of clipping on the narrowest phones.
          <Button ref={secondaryRef} type="button" variant="soft" size={size} onClick={secondary.onClick} disabled={isSubmitting || submitDisabled} className="h-auto min-h-11 whitespace-normal text-balance">
            {isSubmitting && secondaryBusy && <Loader2 className="animate-spin" aria-hidden="true" />}
            {isSubmitting && secondaryBusy ? submittingLabel : secondary.label}
          </Button>
        ) : onCancel && (
          <Button type="button" variant="soft" size={size} onClick={onCancel} disabled={isSubmitting}>
            {cancelLabel}
          </Button>
        )}
        <Button ref={submitRef} type={submitType} size={size} onClick={onSubmit} disabled={isSubmitting || submitDisabled} aria-describedby={submitAriaDescribedBy} className="md:min-w-32">
          {isSubmitting && !secondaryBusy ? <Loader2 className="animate-spin" aria-hidden="true" /> : submitIcon}
          {isSubmitting && !secondaryBusy ? submittingLabel : submitLabel}
        </Button>
      </div>
    </div>
  )
}

/** A failed save, said inline; give it a new `key` per attempt so the shake replays. */
export function SaveErrorAlert({ message, className, ref }: { message: string; className?: string; ref?: Ref<HTMLParagraphElement> }) {
  return (
    <p
      ref={ref}
      role="alert"
      className={cn("animate-save-error flex items-start gap-3 rounded-xl bg-destructive-bg px-4 py-3 text-sm font-extrabold text-destructive", className)}>
      <AlertCircle className="size-5 shrink-0" aria-hidden="true" />
      {message}
    </p>
  )
}
