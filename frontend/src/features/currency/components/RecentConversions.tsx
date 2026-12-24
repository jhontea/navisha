"use client"

import { useRef } from "react"
import { ChevronRight, X } from "lucide-react"

import { IconButton } from "@/components/IconButton"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"

import { formatConverted, formatDay, formatRate } from "../lib/conversion"
import type { ConversionRecord } from "../store"
import { CurrencyBadge } from "./CurrencyBadge"

/** The conversions saved on this device: use one again, remove one, or clear them all. */
export function RecentConversions({
  records,
  onRemove,
  onClear,
  onReuse,
}: {
  records: ConversionRecord[]
  onRemove: (id: string) => void
  onClear: () => void
  onReuse: (record: ConversionRecord) => void
}) {
  const headingRef = useRef<HTMLHeadingElement>(null)
  const listRef = useRef<HTMLUListElement>(null)

  // The pressed button disappears, so focus moves to the next row, else to the heading.
  const remove = (id: string, index: number) => {
    const buttons = listRef.current?.querySelectorAll<HTMLElement>("[data-remove]")
    const next = buttons?.[index + 1] ?? buttons?.[index - 1] ?? headingRef.current
    onRemove(id)
    next?.focus()
  }

  return (
    <Card render={<section />} aria-labelledby="recent-conversions-heading">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h2 ref={headingRef} tabIndex={-1} id="recent-conversions-heading" className="text-xl">
          Recent conversions
        </h2>
        {records.length > 0 && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              onClear()
              headingRef.current?.focus()
            }}
          >
            Clear all
          </Button>
        )}
      </div>
      {records.length === 0 ? (
        <p className="text-xs text-muted-foreground md:text-sm">Conversions will appear here as you type.</p>
      ) : (
        <ul ref={listRef} className="divide-y">
          {records.map((r, index) => {
            const from = `${formatConverted(r.amount, r.from)} ${r.from}`
            const to = `${formatConverted(r.convertedAmount, r.to)} ${r.to}`
            return (
              <li key={r.id} className="flex items-center gap-3">
                {/* eslint-disable-next-line no-restricted-syntax -- whole-row button to reuse a past conversion */}
                <button
                  type="button"
                  onClick={() => onReuse(r)}
                  className="group flex min-h-15 min-w-0 flex-1 items-center gap-3 py-2 text-left"
                >
                  <CurrencyBadge code={r.from} />
                  <span className="min-w-0 flex-1 wrap-anywhere">
                    <span className="sr-only">Use again: </span>
                    <span className="block text-sm font-extrabold transition-colors group-hover:text-primary md:text-base">
                      {from}
                      <ChevronRight className="mx-0.5 inline size-4 align-[-3px] text-muted-foreground" aria-hidden="true" />
                      <span className="sr-only"> to </span>
                      {to}
                    </span>
                    <span className="block text-xs text-muted-foreground md:text-sm">
                      1 {r.from} = {formatRate(r.rate)} {r.to} · {formatDay(r.createdAt)}
                    </span>
                  </span>
                </button>
                <IconButton
                  type="button"
                  data-remove
                  label={`Remove ${from} to ${r.to}`}
                  title="Remove"
                  icon={<X aria-hidden="true" />}
                  onClick={() => remove(r.id, index)}
                  className="text-primary"
                />
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
