"use client"

import { fieldGroupClass, Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/NativeSelect"
import { Controller, useForm, useWatch, type FieldErrors } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { lazyPreload } from "@/lib/lazyPreload"
import { useState } from "react"
import { MapPin } from "lucide-react"
import { useSupportedCurrencies } from "@/features/currency/hooks/useCurrency"
import { getCurrencyLabel } from "@/lib/currency"
import { currencyDecimals, formatAmountInput, formatAmountValue, unformatAmountInput } from "@/lib/money"
import { FormField } from "@/components/forms/FormField"
import { FormFieldDescription, FormFieldError, fieldDescriptionIds } from "@/components/forms/FormFieldState"
import { FormErrorSummary, useErrorSummary } from "@/components/forms/FormErrorSummary"
import { FormActions } from "@/components/forms/FormActions"
import { useSaveError } from "@/components/forms/useSaveError"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { getInclusiveDayCount, shiftsByDefault } from "../lib/dates"
import type { CreateTripInput, Trip } from "../types"
import { canRenderTripCover, getDefaultTripCover } from "../lib/cover"
import { ShiftPlansRow } from "./ShiftPlansRow"
import { AIPlanLink, TripPreview } from "./TripPreview"

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

const DestinationAutocomplete = lazyPreload(
  () => import("./DestinationAutocomplete").then((module) => module.DestinationAutocomplete),
  () => <div className="h-12 w-full animate-pulse rounded-lg border bg-skeleton" aria-hidden="true" />,
)

const TravelDateRangePicker = lazyPreload(
  () => import("./TravelDateRangePicker").then((module) => module.TravelDateRangePicker),
  () => <div className="h-20 animate-pulse rounded-lg bg-skeleton" aria-hidden="true" />,
)

/** Loads the pickers too, so a preloaded form opens complete. A failure shows up when they render. */
export const preloadTripFormPickers = () =>
  void Promise.allSettled([DestinationAutocomplete.preload(), TravelDateRangePicker.preload()])

const schema = z
  .object({
    title: z.string().min(1, { message: "Give this trip a name so you can find it in Trips." }).max(120),
    destination: z.string().max(200).optional(),
    start_date: z
      .string()
      .min(1, { message: "Choose the first and last day of your trip." })
      .regex(ISO_DATE, { message: "Use the date picker (YYYY-MM-DD)" }),
    end_date: z
      .string()
      .min(1, { message: "Choose the last day of your trip." })
      .regex(ISO_DATE, { message: "Use the date picker (YYYY-MM-DD)" }),
    base_currency: z.string().min(1, { message: "Currency is required" }),
    budget: z
      .string()
      .optional()
      .refine((v) => !v || Number(unformatAmountInput(v)) >= 0, "Budget must be 0 or more"),
    notes: z.string().max(2000).optional(),
  })
  .refine((d) => new Date(d.end_date) >= new Date(d.start_date), {
    message: "End date must be on or after start date",
    path: ["end_date"],
  })

type FormValues = z.infer<typeof schema>

/** Edit trip only: whether the dates differ from when the form opened, and if plans move with them. */
export interface TripDatesChange {
  changed: boolean
  shift: boolean
}

interface Props {
  initial?: Trip
  onSubmit: (input: CreateTripInput, dates: TripDatesChange) => Promise<unknown>
  onCancel: () => void
  isSubmitting: boolean
  submitLabel?: string
}

export function TripForm({ initial, onSubmit, onCancel, isSubmitting, submitLabel }: Props) {
  // Preserve an existing cover until the user explicitly removes it.
  const [coverPreview, setCoverPreview] = useState<string | null>(
    initial?.cover_image_url ?? null
  )
  const isNew = !initial
  // The values the form opened with, not `initial`: the trip can refetch while the form is open.
  const [opened] = useState(() => buildDefaults(initial))
  // null until the user taps "Move plans with the dates"; until then shiftsByDefault picks.
  const [shiftChoice, setShiftChoice] = useState<boolean | null>(null)

  const { data: currencyData, isLoading: currenciesLoading } = useSupportedCurrencies()
  const currencies = currencyData?.supported ?? []

  const {
    register,
    handleSubmit,
    control,
    clearErrors,
    setValue,
    getValues,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    // useErrorSummary moves focus: the date fields are hidden, so the form cannot do it.
    shouldFocusError: false,
    defaultValues: opened,
  })

  const startDate = useWatch({ control, name: "start_date" })
  const endDate = useWatch({ control, name: "end_date" })
  const tripDuration = getInclusiveDayCount(startDate, endDate)
  const datesChanged = startDate !== opened.start_date || endDate !== opened.end_date
  const showShift = !isNew && startDate !== opened.start_date && tripDuration !== null
  const shift =
    showShift && (shiftChoice ?? shiftsByDefault(opened.start_date, opened.end_date, startDate, endDate))
  const title = useWatch({ control, name: "title" })
  const destination = useWatch({ control, name: "destination" }) ?? ""
  const baseCurrency = useWatch({ control, name: "base_currency" })
  const { saveError, guardSave } = useSaveError(watch)

  const { summary, report } = useErrorSummary()

  const reportInvalid = (invalid: FieldErrors<FormValues>) =>
    report(
      [
        invalid.title && { id: "trip-title", label: "Title" },
        invalid.destination && { id: "destination", label: "Destination" },
        (invalid.start_date || invalid.end_date) && { id: "travel-dates", label: "Travel dates" },
        invalid.base_currency && { id: "currency", label: "Base currency" },
        invalid.budget && { id: "budget", label: "Budget" },
      ].filter((field) => !!field),
    )

  const submit = (values: FormValues) => guardSave(() =>
    onSubmit(
      {
        title: values.title,
        description: values.destination ?? "",
        start_date: values.start_date,
        end_date: values.end_date,
        base_currency: values.base_currency,
        budget: values.budget ? Number(unformatAmountInput(values.budget)) : 0,
        cover_image_url:
          coverPreview && !coverPreview.startsWith("blob:")
            ? coverPreview
            : getDefaultTripCover(values.destination),
        // No field edits notes; pass the existing value through so saving an edit keeps it.
        notes: values.notes ?? "",
      },
      { changed: datesChanged, shift },
    ),
  )

  const form = (
    <form
      onSubmit={handleSubmit((values) => {
        report([])
        return submit(values)
      }, reportInvalid)}
      noValidate
      aria-busy={isSubmitting}
    >
      <fieldset disabled={isSubmitting} className="flex min-w-0 flex-col gap-4 md:gap-6">
        {isNew && <p className="text-xs text-muted-foreground md:text-sm">Fields with * are required.</p>}
        <FormErrorSummary key={summary.key} fields={summary.fields} />

        <FormField label="Title" htmlFor="trip-title" required error={errors.title?.message} errorId="trip-title-error">
          <Input
            id="trip-title"
            aria-required="true"
            aria-invalid={Boolean(errors.title)}
            aria-describedby={errors.title ? "trip-title-error" : undefined}
            placeholder="e.g., Bali Weekend"
            {...register("title")}
          />
        </FormField>

        <FormField
          label="Destination"
          htmlFor="destination"
          optional
          error={errors.destination?.message}
          errorId="trip-destination-error"
        >
          <div className={cn(fieldGroupClass, "pl-4")}>
            <MapPin className="pointer-events-none size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
            {/* Google Places autocomplete (city/province/country only) */}
            <Controller
              name="destination"
              control={control}
              render={({ field }) => (
                <DestinationAutocomplete
                  id="destination"
                  // The wrapper draws the field border; the inner input stays bare.
                  className="min-h-11 flex-1 px-3"
                  placeholder="Search city, province, or country"
                  value={field.value ?? ""}
                  onChange={field.onChange}
                  disabled={isSubmitting}
                  ariaInvalid={Boolean(errors.destination)}
                  ariaDescribedBy={fieldDescriptionIds(
                    "trip-destination-description",
                    "trip-destination-error",
                    Boolean(errors.destination),
                  )}
                  onSelect={(place) => {
                    field.onChange(place.description)
                  }}
                />
              )}
            />
          </div>
          <FormFieldDescription id="trip-destination-description">
            Pick a city, province, or country from the suggestions.
          </FormFieldDescription>

          {/* A new trip shows its cover in TripPreview. */}
          {!isNew && canRenderTripCover(coverPreview) && (
            <div className="relative h-32 w-full overflow-hidden rounded-xl">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={coverPreview}
                alt="Trip cover preview"
                className="h-full w-full object-cover"
                onError={() => setCoverPreview(null)}
              />
              <Button type="button" variant="cover" onClick={() => setCoverPreview(null)} className="absolute top-2 right-2">
                Remove cover
              </Button>
            </div>
          )}
        </FormField>

        {/* A single field opens one calendar; first click starts the range. */}
        <div className="flex min-w-0 flex-col gap-2">
          <input type="hidden" {...register("start_date")} />
          <input type="hidden" {...register("end_date")} />
          <TravelDateRangePicker
            id="travel-dates"
            required
            startDate={startDate}
            endDate={endDate}
            duration={tripDuration}
            hasError={Boolean(errors.start_date || errors.end_date)}
            errorId="travel-dates-error"
            onChange={(range, complete) => {
              clearErrors(["start_date", "end_date"])
              setValue("start_date", range.startDate, {
                shouldDirty: true,
                shouldValidate: complete,
              })
              setValue("end_date", range.endDate, {
                shouldDirty: true,
                shouldValidate: complete,
              })
            }}
          />
          <FormFieldError id="travel-dates-error">
            {errors.start_date?.message || errors.end_date?.message}
          </FormFieldError>
          {showShift && (
            <ShiftPlansRow
              from={opened.start_date}
              to={startDate}
              checked={shift}
              onToggle={() => setShiftChoice(!shift)}
              disabled={isSubmitting}
            />
          )}
        </div>

        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 md:gap-3">
          <FormField
            label="Base currency"
            htmlFor="currency"
            required
            error={errors.base_currency?.message}
            errorId="trip-currency-error"
          >
            <Controller
              name="base_currency"
              control={control}
              render={({ field }) => (
                <NativeSelect
                  id="currency"
                  value={field.value}
                  onChange={(e) => {
                    field.onChange(e)
                    // Re-cut a typed budget to the new currency's decimals.
                    setValue("budget", formatAmountInput(getValues("budget") ?? "", currencyDecimals(e.target.value)))
                  }}
                  disabled={currenciesLoading}
                  aria-required="true"
                  aria-invalid={Boolean(errors.base_currency)}
                  aria-describedby={errors.base_currency ? "trip-currency-error" : undefined}
                >
                  {currenciesLoading ? (
                    <option value="">Loading currencies…</option>
                  ) : (
                    currencies.map((c) => (
                      <option key={c.code} value={c.code}>
                        {getCurrencyLabel(c.code, c.name)}
                      </option>
                    ))
                  )}
                </NativeSelect>
              )}
            />
          </FormField>

          <FormField label="Budget" htmlFor="budget" optional error={errors.budget?.message} errorId="trip-budget-error">
            <div className={cn(fieldGroupClass, "pl-4")}>
              <span className="shrink-0 text-sm font-extrabold text-muted-foreground" aria-hidden="true">
                {baseCurrency}
              </span>
              <Input
                id="budget"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                aria-invalid={Boolean(errors.budget)}
                aria-describedby={fieldDescriptionIds("trip-budget-description", "trip-budget-error", Boolean(errors.budget))}
                variant="bare"
                className="min-h-11 flex-1 px-3"
                placeholder="e.g., 10,000,000"
                {...register("budget", {
                  onChange: (e) => {
                    e.target.value = formatAmountInput(e.target.value, currencyDecimals(baseCurrency))
                  },
                  setValueAs: (v) => (v ? unformatAmountInput(String(v)) : ""),
                })}
              />
            </div>
            {isNew && (
              <FormFieldDescription id="trip-budget-description">You can add your budget later.</FormFieldDescription>
            )}
          </FormField>
        </div>

        <FormActions
          size={isNew ? "lg" : "default"}
          onCancel={onCancel}
          isSubmitting={isSubmitting}
          submittingLabel={isNew ? "Creating…" : "Saving…"}
          submitLabel={submitLabel ?? (isNew ? "Create trip" : "Save changes")}
          error={saveError?.message}
          errorKey={saveError?.key}
        />
      </fieldset>
    </form>
  )

  if (!isNew) return form

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.17fr)] md:grid-rows-[auto_1fr] md:gap-x-6">
      <TripPreview title={title} destination={destination} startDate={startDate} endDate={endDate} />
      <Card className="md:col-start-2 md:row-span-2 md:row-start-1 md:self-start">{form}</Card>
      <AIPlanLink
        destination={destination}
        startDate={startDate}
        endDate={endDate}
        baseCurrency={baseCurrency}
        inert={isSubmitting}
      />
    </div>
  )
}

function buildDefaults(initial?: Trip): FormValues {
  if (!initial) {
    return {
      title: "",
      destination: "",
      start_date: "",
      end_date: "",
      base_currency: "IDR",
      budget: "",
      notes: "",
    }
  }
  return {
    title: initial.title,
    destination: initial.description ?? "",
    start_date: initial.start_date,
    end_date: initial.end_date,
    base_currency: initial.base_currency ?? "IDR",
    budget: initial.budget ? formatAmountValue(initial.budget, currencyDecimals(initial.base_currency ?? "IDR")) : "",
    notes: initial.notes ?? "",
  }
}
