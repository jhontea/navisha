"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import { ChevronDown, Info } from "lucide-react"
import { Controller, type UseFormReturn } from "react-hook-form"

import { FormField } from "@/components/forms/FormField"
import { FormFieldDescription, fieldDescriptionIds } from "@/components/forms/FormFieldState"
import { TimeField } from "@/components/forms/TimeField"
import { Sticker } from "@/components/Sticker"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { placeKindFromName } from "@/features/location/placeKind"

import { pickedPlaceKind, type ActivityFormValues } from "../../lib/activityFormValues"
import { activitySticker } from "../../lib/activitySticker"
import { addMinutesToTime, getDurationMinutes, QUICK_DURATIONS } from "../../lib/time"
import { LocationAutocomplete } from "../LocationAutocomplete"
import { PLACE_KIND_LABELS, PlaceKindPicker } from "./PlaceKindPicker"

const FOLD = "group rounded-xl bg-background"
const FOLD_SUMMARY =
  "flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-4 py-2 text-left transition-colors hover:bg-primary-soft [&::-webkit-details-marker]:hidden"

const validate = { shouldDirty: true, shouldValidate: true } as const

/** Times, place search and optional details of a location activity. */
export function LocationFields({
  form,
  isSubmitting,
  destination,
  title,
  needsReview,
}: {
  form: UseFormReturn<ActivityFormValues>
  isSubmitting: boolean
  /** Trip destination, to bias place search. */
  destination?: string
  /** The Title field, rendered right after Location name. */
  title: ReactNode
  /** Editing a place that is not pinned on the map yet. */
  needsReview?: boolean
}) {
  const {
    control,
    register,
    watch,
    getValues,
    setValue,
    setFocus,
    formState: { errors },
  } = form
  const startTime = watch("start_time") ?? ""
  const endTime = watch("end_time") ?? ""
  const durationMinutes = getDurationMinutes(startTime, endTime)
  const placeKind = watch("place_kind") ?? placeKindFromName(watch("location_name"))
  const showReviewHint = Boolean(needsReview) && !watch("lat")

  useEffect(() => {
    // The place search forwards no ref, so RHF setFocus cannot reach it.
    if (!needsReview) return
    // A frame later: the sheet records its opener after this effect, and focusing now leaves Escape nothing to return to.
    const frame = requestAnimationFrame(() => document.getElementById("activity-location")?.focus())
    return () => cancelAnimationFrame(frame)
  }, [needsReview])

  const v = getValues()
  // Typing clears google_place_id, so remember which place the kind belongs to.
  const kindPlaceId = useRef(v.google_place_id)
  const [detailsOpen, setDetailsOpen] = useState(
    Boolean(v.address?.trim() || v.location_notes?.trim() || v.external_url?.trim()),
  )

  const updateStartTime = (value: string) => {
    setValue("start_time", value, validate)
    if (!value) setValue("end_time", "", validate)
  }

  const applyDuration = (minutes: number) => {
    const end = addMinutesToTime(startTime, minutes)
    if (end) setValue("end_time", end, validate)
  }

  return (
    <>
      <FormField label="Location name" htmlFor="activity-location" required error={errors.location_name?.message} errorId="activity-location-error">
        <Controller
          control={control}
          name="location_name"
          render={({ field }) => (
            <LocationAutocomplete
              id="activity-location"
              value={field.value ?? ""}
              onChange={(value) => {
                // Typing replaces the picked place, so drop its coordinates.
                field.onChange(value)
                setValue("lat", "")
                setValue("lng", "")
                setValue("address", "")
                setValue("google_place_id", "")
              }}
              disabled={isSubmitting}
              ariaInvalid={Boolean(errors.location_name)}
              ariaRequired
              ariaDescribedBy={fieldDescriptionIds(showReviewHint ? "activity-location-hint" : undefined, "activity-location-error", Boolean(errors.location_name))}
              searchContext={destination}
              placeholder="Search a place…"
              onPlaceSelect={(p) => {
                field.onChange(p.location_name)
                if (!getValues("title").trim()) setValue("title", p.location_name, validate)
                setValue("lat", String(p.lat), { shouldValidate: true })
                setValue("lng", String(p.lng), { shouldValidate: true })
                setValue("address", p.address)
                setValue("google_place_id", p.google_place_id)
                setValue("place_kind", pickedPlaceKind(getValues("place_kind"), kindPlaceId.current, p))
                kindPlaceId.current = p.google_place_id
                setValue("location_verification", "verified")
                // Keep the original Google Maps link so "Open in Google Maps"
                // reopens the exact place, not a coordinate approximation.
                if (p.source_url) setValue("external_url", p.source_url)
              }}
            />
          )}
        />
        {showReviewHint && (
          <FormFieldDescription id="activity-location-hint" className="flex items-start gap-1.5">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
            <span>Not on the map yet. Pick a place from the suggestions to pin it.</span>
          </FormFieldDescription>
        )}
      </FormField>

      {/* Coordinates come from the place search only. */}
      <input type="hidden" {...register("lat")} />
      <input type="hidden" {...register("lng")} />
      <input type="hidden" {...register("google_place_id")} />

      {title}

      <Controller
        control={control}
        name="start_time"
        render={({ field: startField }) => (
          <Controller
            control={control}
            name="end_time"
            render={({ field: endField }) => (
              <TimeField
                label="Time"
                optional
                start={{
                  label: "Starts",
                  id: "activity-start-time",
                  ...startField,
                  value: startField.value ?? "",
                  "aria-invalid": Boolean(errors.start_time),
                  "aria-describedby": errors.start_time ? "activity-start-time-error" : undefined,
                  onChange: (event) => updateStartTime(event.target.value),
                }}
                end={{
                  label: "Ends",
                  id: "activity-end-time",
                  ...endField,
                  value: endField.value ?? "",
                  "aria-invalid": Boolean(errors.end_time),
                  "aria-describedby": errors.end_time ? "activity-end-time-error" : undefined,
                  onChange: (event) => setValue("end_time", event.target.value, validate),
                }}
                durationsLabel="Activity duration"
                durations={[
                  ...QUICK_DURATIONS.map((d) => ({
                    label: d.label,
                    pressed: durationMinutes === d.minutes,
                    disabled: !addMinutesToTime(startTime, d.minutes),
                    onSelect: () => applyDuration(d.minutes),
                  })),
                  {
                    label: "Custom",
                    pressed: durationMinutes !== null && !QUICK_DURATIONS.some((d) => d.minutes === durationMinutes),
                    disabled: !startTime,
                    onSelect: () => setFocus("end_time"),
                  },
                ]}
                description={!startTime && <FormFieldDescription>Set a start time first.</FormFieldDescription>}
                errors={[
                  { id: "activity-start-time-error", message: errors.start_time?.message },
                  { id: "activity-end-time-error", message: errors.end_time?.message },
                ]}
              />
            )}
          />
        )}
      />

      {/* Closed: search fills the kind, so most people only glance at the sticker. */}
      <details className={FOLD}>
        <summary className={FOLD_SUMMARY}>
          <span className="flex min-w-0 items-center gap-3">
            <Sticker
              name={activitySticker({ payload: { place_kind: placeKind, location_name: watch("location_name") } })}
              className="md:size-8"
            />
            <span>
              <span className="block text-sm font-extrabold text-foreground">Kind of place</span>
              <span className="block text-xs text-muted-foreground">{PLACE_KIND_LABELS[placeKind]}</span>
            </span>
          </span>
          <ChevronDown className="size-5 shrink-0 text-primary transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="px-4 pt-2 pb-4">
          <PlaceKindPicker value={placeKind} onChange={(kind) => setValue("place_kind", kind, { shouldDirty: true })} />
        </div>
      </details>

      <details
        className={FOLD}
        open={detailsOpen}
        onToggle={(event) => setDetailsOpen(event.currentTarget.open)}
      >
        <summary className={FOLD_SUMMARY}>
          <span>
            <span className="block text-sm font-extrabold text-foreground">Additional details</span>
            <span className="block text-xs text-muted-foreground">Address, link, and notes</span>
          </span>
          <ChevronDown className="size-5 shrink-0 text-primary transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="space-y-4 px-4 pt-2 pb-4">
          <FormField label="Address" htmlFor="activity-address" optional>
            <Input id="activity-address" placeholder="Auto-filled from location search" {...register("address")} />
          </FormField>
          <FormField label="Website or booking link" htmlFor="activity-external-url" optional error={errors.external_url?.message} errorId="activity-external-url-error">
            <Input
              id="activity-external-url"
              type="text"
              inputMode="url"
              placeholder="e.g. teamlab.art/tickets"
              aria-invalid={Boolean(errors.external_url)}
              aria-describedby={errors.external_url ? "activity-external-url-error" : undefined}
              {...register("external_url")}
            />
          </FormField>
          <FormField label="Notes" htmlFor="activity-location-notes" optional>
            <Textarea id="activity-location-notes" rows={2} placeholder="Any notes about this place…" {...register("location_notes")} />
          </FormField>
        </div>
      </details>
    </>
  )
}
