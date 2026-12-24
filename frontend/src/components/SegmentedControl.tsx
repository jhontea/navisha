"use client"

import { useRef, type ComponentType, type KeyboardEvent } from "react"

import { cn } from "@/lib/utils"

export interface SegmentedOption<T extends string> {
  value: T
  label: string
  icon?: ComponentType<{ className?: string }>
}

const COLS: Record<number, string> = { 2: "grid-cols-2", 3: "grid-cols-3", 4: "grid-cols-4", 5: "grid-cols-5" }
const SM_COLS: Record<number, string> = { 2: "sm:grid-cols-2", 3: "sm:grid-cols-3", 4: "sm:grid-cols-4", 5: "sm:grid-cols-5" }

/**
 * Single choice among a few options (List / Map, Location / Note / Todo).
 * A radiogroup: Tab enters the selected option, arrow keys move and select.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  className,
  stackOnMobile = false,
  surface = "card",
  ...aria
}: {
  options: SegmentedOption<T>[]
  value: T
  onChange: (value: T) => void
  className?: string
  /** Stack the options vertically below sm (long labels on narrow screens). */
  stackOnMobile?: boolean
  /** What it sits on: a white card or sheet (soft track), or the page (white track). */
  surface?: "card" | "page"
} & ({ "aria-label": string } | { "aria-labelledby": string })) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const step = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0
    if (!step) return
    event.preventDefault()
    const next = (index + step + options.length) % options.length
    onChange(options[next].value)
    refs.current[next]?.focus()
  }

  return (
    <div
      role="radiogroup"
      {...aria}
      className={cn(
        "gap-1 rounded-full p-1",
        surface === "page" ? "bg-card shadow-card" : "bg-primary-soft",
        stackOnMobile ? cn("flex flex-col sm:grid", SM_COLS[options.length]) : cn("grid", COLS[options.length]),
        className,
      )}
    >
      {options.map((option, index) => {
        const selected = option.value === value
        const Icon = option.icon
        return (
          <button
            key={option.value}
            ref={(el) => {
              refs.current[index] = el
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={cn(
              "flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-full px-2 text-sm font-extrabold transition-colors focus-visible:-outline-offset-3",
              selected
                ? cn("text-primary", surface === "page" ? "bg-primary-soft" : "bg-card shadow-card")
                : "text-muted-foreground hover:text-primary",
            )}
          >
            {Icon && <Icon className="size-5 shrink-0" />}
            <span className="truncate">{option.label}</span>
          </button>
        )
      })}
    </div>
  )
}
