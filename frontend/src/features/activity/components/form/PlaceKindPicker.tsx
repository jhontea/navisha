"use client"

import { useId } from "react"

import { Sticker } from "@/components/Sticker"
import { PLACE_KINDS, type PlaceKind } from "@/features/location/placeKind"

export const PLACE_KIND_LABELS: Record<PlaceKind, string> = {
  food: "Food",
  cafe: "Cafe",
  mosque: "Mosque",
  temple: "Temple",
  ticket: "Attraction",
  park: "Nature",
  beach: "Beach",
  tower: "Tower",
  shopping: "Shopping",
  gift: "Gifts",
  pin: "Other",
}

/** Picks the sticker of a location activity. Native radios, so arrow keys work by themselves. */
export function PlaceKindPicker({
  value,
  onChange,
  disabled,
}: {
  value: PlaceKind
  onChange: (kind: PlaceKind) => void
  disabled?: boolean
}) {
  const name = useId()
  return (
    <fieldset disabled={disabled} className="min-w-0">
      <legend className="sr-only">Kind of place</legend>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {PLACE_KINDS.map((kind) => (
          <label
            key={kind}
            className="relative flex h-11 cursor-pointer items-center gap-2 rounded-full bg-primary-soft pr-4 pl-2 text-sm font-extrabold text-primary-soft-foreground transition-colors hover:bg-primary-soft-hover has-checked:bg-primary has-checked:text-primary-foreground has-checked:hover:bg-primary-hover has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ring has-disabled:cursor-not-allowed has-disabled:bg-border has-disabled:text-muted-foreground"
          >
            {/* eslint-disable-next-line no-restricted-syntax -- sticker radio, no shared component has one */}
            <input
              type="radio"
              name={name}
              value={kind}
              checked={kind === value}
              onChange={() => onChange(kind)}
              className="sr-only"
            />
            <Sticker name={kind} className="size-8 md:size-8" />
            {PLACE_KIND_LABELS[kind]}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
