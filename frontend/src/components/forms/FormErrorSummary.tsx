import { useEffect, useRef, useState } from "react"
import { AlertCircle } from "lucide-react"

export interface InvalidField {
  /** Id of the control, so the summary can move focus to it. */
  id: string
  label: string
}

function focusField(id: string) {
  const field = document.getElementById(id)
  // A field inside a closed fold cannot take focus.
  field?.closest("details")?.setAttribute("open", "")
  field?.focus()
}

/**
 * Where focus goes after a refused submit: one invalid field gets it directly, two or more get
 * the FormErrorSummary that links to each. Call `report` with every invalid field, in page order.
 */
export function useErrorSummary() {
  const [summary, setSummary] = useState<{ key: number; fields: InvalidField[] }>({ key: 0, fields: [] })
  // In an effect, so the field already has its message when a screen reader lands on it.
  useEffect(() => {
    if (summary.fields.length === 1) focusField(summary.fields[0].id)
  }, [summary])
  const report = (fields: InvalidField[]) => setSummary(({ key }) => ({ key: key + 1, fields }))
  return { summary, report }
}

/** "Fix 2 fields first:" with a link per field. It takes focus when it appears; a new `key` repeats that. */
export function FormErrorSummary({ fields }: { fields: InvalidField[] }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => ref.current?.focus(), [])
  if (fields.length < 2) return null

  return (
    <div
      ref={ref}
      role="alert"
      tabIndex={-1}
      className="flex items-start gap-3 rounded-xl bg-destructive-bg px-4 py-3 text-sm font-extrabold text-destructive"
    >
      <AlertCircle className="size-5 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p>Fix {fields.length} fields first:</p>
        <ul>
          {fields.map(({ id, label }) => (
            <li key={id}>
              <a
                href={`#${id}`}
                onClick={(event) => {
                  event.preventDefault()
                  focusField(id)
                }}
                className="flex min-h-11 items-center underline underline-offset-3"
              >
                {label}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
