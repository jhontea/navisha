import type { ReactNode } from "react"
import { AlertCircle } from "lucide-react"
import { cn } from "@/lib/utils"

interface FormFieldLabelProps {
  children: ReactNode
  id?: string
  htmlFor?: string
  required?: boolean
  optional?: boolean
  className?: string
}

/** "*" (required) or "Optional" after a label. The star is not red: red means an error. */
export function FieldMark({ required, optional }: { required?: boolean; optional?: boolean }) {
  return (
    <>
      {required && (
        <>
          <span className="ml-1 text-xs font-bold text-muted-foreground" aria-hidden="true">
            *
          </span>
          <span className="sr-only"> required</span>
        </>
      )}
      {optional && <span className="ml-1.5 text-xs font-bold text-muted-foreground">Optional</span>}
    </>
  )
}

export function FormFieldLabel({
  children,
  id,
  htmlFor,
  required,
  optional,
  className,
}: FormFieldLabelProps) {
  return (
    <label
      htmlFor={htmlFor}
      id={id}
      className={cn("text-sm font-extrabold text-foreground", className)}
    >
      {children}
      <FieldMark required={required} optional={optional} />
    </label>
  )
}

export function FormFieldDescription({
  id,
  children,
  className,
}: {
  id?: string
  children: ReactNode
  className?: string
}) {
  return (
    <p id={id} className={cn("text-xs text-muted-foreground md:text-sm", className)}>
      {children}
    </p>
  )
}

export function FormFieldError({
  id,
  children,
  className,
}: {
  id?: string
  children?: ReactNode
  className?: string
}) {
  if (!children) return null

  return (
    <p
      id={id}
      role="alert"
      className={cn("flex items-start gap-2 text-sm font-extrabold text-destructive", className)}
    >
      <AlertCircle className="size-5 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  )
}

export function fieldDescriptionIds(
  descriptionId: string | undefined,
  errorId: string | undefined,
  hasError: boolean,
) {
  return [descriptionId, hasError ? errorId : undefined].filter(Boolean).join(" ") || undefined
}
