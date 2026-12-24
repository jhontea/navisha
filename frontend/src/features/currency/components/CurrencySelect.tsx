"use client"

import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select"
import { getCurrencyLabel } from "@/lib/currency"
import { cn } from "@/lib/utils"

import { CurrencyBadge } from "./CurrencyBadge"

export type CurrencyOption = { code: string; name?: string }

/** Currency picker as a pill with the symbol and code; the list shows the full names. */
export function CurrencySelect({
  value,
  onChange,
  options,
  label,
  className,
}: {
  value: string
  onChange: (code: string) => void
  options: CurrencyOption[]
  /** "From currency"; the chosen currency is added for screen readers. */
  label: string
  className?: string
}) {
  const nameOf = (code: string) => getCurrencyLabel(code, options.find((o) => o.code === code)?.name)
  return (
    <Select value={value} onValueChange={(v) => v && onChange(v)}>
      <SelectTrigger
        aria-label={`${label}: ${nameOf(value)}`}
        className={cn(
          "w-auto shrink-0 rounded-full border-0 bg-primary-soft py-0 pr-3 pl-2 text-sm font-extrabold hover:bg-primary-soft-hover focus-visible:outline-offset-3 focus-visible:outline-ring [&>svg]:text-primary",
          className,
        )}
      >
        <CurrencyBadge code={value} />
        {value}
      </SelectTrigger>
      <SelectContent align="start" alignItemWithTrigger={false} className="w-72">
        {options.map((o) => (
          // `label` is what typing a letter matches; without it the symbol would come first.
          <SelectItem key={o.code} value={o.code} label={nameOf(o.code)} className="pl-2">
            <CurrencyBadge code={o.code} />
            <span className="self-center">{nameOf(o.code)}</span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
