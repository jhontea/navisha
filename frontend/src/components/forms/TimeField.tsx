import { type ComponentProps, type MouseEvent, type ReactNode } from "react"
import { ChevronRight } from "lucide-react"

import { Chip } from "@/components/Chip"
import { cn } from "@/lib/utils"
import { FieldMark, FormFieldError } from "./FormFieldState"

type TimeInputProps = Omit<ComponentProps<"input">, "type" | "className"> & { label: string }

export interface TimeFieldDuration {
  label: string
  pressed: boolean
  disabled?: boolean
  onSelect: () => void
}

/** Open the native time picker on click (where the browser supports it). */
function openPicker(e: MouseEvent<HTMLInputElement>) {
  try {
    e.currentTarget.showPicker?.()
  } catch {
    // Not supported or not allowed here; typing still works.
  }
}

function TimeInput({ label, ...props }: TimeInputProps) {
  return (
    <label className="group min-w-0 flex-1 cursor-pointer rounded-lg px-4 py-2 focus-within:outline-3 focus-within:-outline-offset-1 focus-within:outline-primary has-disabled:cursor-not-allowed">
      <span className="block text-xs text-muted-foreground group-has-aria-invalid:text-destructive">{label}</span>
      <input
        {...props}
        type="time"
        onClick={openPicker}
        className="block min-h-8 w-full cursor-[inherit] bg-transparent text-xl font-extrabold text-inherit focus-visible:outline-hidden [&::-webkit-calendar-picker-indicator]:hidden"
      />
    </label>
  )
}

/**
 * Start and end time in one box, with optional duration shortcuts below (docs/DESIGN.md §5).
 * Leave out `end` for a single time and `durations` for check-in / check-out. Spread React Hook
 * Form's `register()` (or a Controller's field) into `start` and `end`.
 */
export function TimeField({
  label,
  required,
  optional,
  start,
  end,
  durations,
  durationsLabel = "Duration",
  description,
  errors = [],
}: {
  label: string
  required?: boolean
  optional?: boolean
  start: TimeInputProps
  end?: TimeInputProps
  durations?: TimeFieldDuration[]
  durationsLabel?: string
  /** Help line under the box; give it an id and point `aria-describedby` at it. */
  description?: ReactNode
  /** Point each input's `aria-describedby` at the matching id. */
  errors?: { id: string; message?: string }[]
}) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      <legend className="mb-2 text-sm font-extrabold text-foreground">
        {label}
        <FieldMark required={required} optional={optional} />
      </legend>
      <div className="rounded-lg border border-input bg-card transition-colors has-aria-invalid:border-destructive has-aria-invalid:shadow-[inset_0_0_0_1px_hsl(var(--destructive))] has-[input:disabled]:border-border has-[input:disabled]:bg-border has-[input:disabled]:text-muted-foreground">
        <div className="flex items-center">
          <TimeInput {...start} />
          {end && (
            <>
              <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
              <TimeInput {...end} />
            </>
          )}
        </div>
        {durations && (
          <div role="group" aria-label={durationsLabel} className="grid grid-cols-4 gap-1 border-t p-1">
            {durations.map((d) => (
              <Chip
                key={d.label}
                pressed={d.pressed}
                disabled={d.disabled}
                onClick={d.onSelect}
                className={cn("justify-center rounded-md px-0 focus-visible:outline-offset-0", !d.pressed && "bg-transparent disabled:bg-transparent")}
              >
                {d.label}
              </Chip>
            ))}
          </div>
        )}
      </div>
      {description}
      {errors.map((e) => (
        <FormFieldError key={e.id} id={e.id}>
          {e.message}
        </FormFieldError>
      ))}
    </fieldset>
  )
}
