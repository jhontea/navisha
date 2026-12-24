"use client"

import { useState } from "react"
import { MapPin, Plus, Sparkles } from "lucide-react"

import { Chip } from "@/components/Chip"
import { FormErrorSummary, useErrorSummary } from "@/components/forms/FormErrorSummary"
import { FormField } from "@/components/forms/FormField"
import { FormFieldDescription, FormFieldError } from "@/components/forms/FormFieldState"
import { NativeSelect } from "@/components/NativeSelect"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { fieldGroupClass, Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useSupportedCurrencies } from "@/features/currency/hooks/useCurrency"
import { currencyDecimals, formatAmountInput, formatMoney } from "@/lib/money"
import { cn } from "@/lib/utils"
import {
  MAX_DAYS,
  MAX_DESCRIPTION,
  MAX_DESTINATION,
  TRIP_NEEDS,
  emptyPlan,
  planBudget,
  planName,
  planToInput,
  validatePlan,
  withPlanCurrency,
  withPlanDates,
  type PlanAnswers,
} from "../lib/tripDetails"
import type { GenerateTripInput, TravelStyle } from "../types"
import { DateTiles } from "./DateTiles"
import { NeedChips, PlanDetails } from "./PlanDetails"
import { TravelDateRangePicker } from "./TravelDateRangePicker"

/** Id of the form, for a submit button outside it ("Try again"). */
export const PLAN_FORM_ID = "plan-form"

// Values are short, so a few ideas fit within MAX_DESCRIPTION.
const IDEAS = [
  { label: "Outdoors", value: "outdoor activities and nature" },
  { label: "With kids", value: "family-friendly, with kids" },
  { label: "Off the main sights", value: "quieter places away from the main tourist sights" },
  { label: "Slow pace", value: "relaxed pace, fewer stops per day" },
  { label: "Nightlife", value: "nightlife and evening entertainment" },
]

// One style shapes the whole itinerary (pace, kinds of places, tips).
const TRAVEL_STYLES: { value: TravelStyle; label: string }[] = [
  { value: "balanced", label: "Balanced" },
  { value: "foodie", label: "Food" },
  { value: "cultural", label: "Culture" },
  { value: "nature", label: "Nature" },
  { value: "family", label: "Family" },
  { value: "relaxed", label: "Relaxed" },
  { value: "backpacker", label: "Budget" },
  { value: "luxury", label: "Luxury" },
]

/** Everything AI Plan needs, on one page. Only the destination and the dates are required. */
export function PlanForm({
  initialValues,
  limitReached,
  onSubmit,
  onStartOver,
}: {
  initialValues?: Partial<GenerateTripInput>
  /** No AI uses left today. */
  limitReached: boolean
  onSubmit: (input: GenerateTripInput) => void
  onStartOver: () => void
}) {
  const { data: currencyData } = useSupportedCurrencies()
  const currencies = currencyData?.supported ?? []
  const [plan, setPlan] = useState<PlanAnswers>(() => emptyPlan(initialValues))
  const set = (patch: Partial<PlanAnswers>) => setPlan((current) => ({ ...current, ...patch }))

  // Fields refused by the last submit: their messages follow the answers from then on.
  const [refused, setRefused] = useState<string[]>([])
  const { summary, report } = useErrorSummary()
  const problems = refused.length > 0 ? validatePlan(plan) : []
  const errorOf = (id: string) => (refused.includes(id) ? problems.find((p) => p.id === id)?.message : undefined)

  const submit = () => {
    const found = validatePlan(plan)
    setRefused(found.map((p) => p.id))
    report(found)
    if (found.length === 0) onSubmit(planToInput(plan))
  }

  const addIdea = (value: string) => {
    const current = plan.description.trim()
    const next = current ? `${current}, ${value}` : value
    if (next.length <= MAX_DESCRIPTION) set({ description: next })
  }

  const budget = planBudget(plan)
  const destinationError = errorOf("plan-destination")
  const datesError = errorOf("plan-dates")

  return (
    <form
      id={PLAN_FORM_ID}
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
      // A plan uses one of the day's AI uses, so Enter in a field (or on a place suggestion) must not start one.
      onKeyDown={(event) => {
        if (event.key === "Enter" && event.target instanceof HTMLInputElement) event.preventDefault()
      }}
      className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-[minmax(0,1fr)_23.75rem] md:items-start md:gap-6"
    >
      <div className="flex min-w-0 flex-col gap-4">
        <FormErrorSummary key={summary.key} fields={summary.fields} />

        <Card className="flex flex-col gap-4 md:gap-6">
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
            <FormField label="Where to?" htmlFor="plan-destination" required error={destinationError} errorId="plan-destination-error">
              <div className={cn(fieldGroupClass, "pl-4")}>
                <MapPin className="pointer-events-none size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <Input
                  id="plan-destination"
                  variant="bare"
                  className="min-h-11 flex-1 px-3"
                  placeholder="City or country"
                  autoComplete="off"
                  maxLength={MAX_DESTINATION}
                  aria-required="true"
                  aria-invalid={Boolean(destinationError)}
                  aria-describedby={destinationError ? "plan-destination-error" : undefined}
                  value={plan.destination}
                  onChange={(e) => set({ destination: e.target.value })}
                />
              </div>
            </FormField>
            <div className="flex min-w-0 flex-col gap-2">
              <TravelDateRangePicker
                id="plan-dates"
                label="When?"
                required
                startDate={plan.startDate}
                endDate={plan.endDate}
                hasError={Boolean(datesError)}
                errorId="plan-dates-error"
                onChange={(range) => setPlan((current) => withPlanDates(current, range.startDate, range.endDate))}
              />
              <FormFieldError id="plan-dates-error">{datesError}</FormFieldError>
            </div>
          </div>

          <div role="group" aria-labelledby="plan-style-label" className="flex flex-col gap-2">
            <p id="plan-style-label" className="text-sm font-extrabold text-foreground">
              What kind of trip?
            </p>
            <div className="flex flex-wrap gap-2">
              {TRAVEL_STYLES.map((style) => (
                <Chip key={style.value} pressed={plan.travelStyle === style.value} onClick={() => set({ travelStyle: style.value })}>
                  {style.label}
                </Chip>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <NeedChips
              label="Needs"
              options={TRIP_NEEDS}
              value={plan.details.needs}
              onChange={(needs) => set({ details: { ...plan.details, needs } })}
            />
            {/* The AI has no certificate data, so it can only suggest. */}
            {plan.details.needs.includes("halal_food") && (
              <FormFieldDescription>Please check halal certificates with the restaurant.</FormFieldDescription>
            )}
          </div>
        </Card>

        <Card className="flex flex-col gap-3">
          <FormField label="Anything we should know?" htmlFor="plan-notes" optional>
            <Textarea
              id="plan-notes"
              placeholder="Food you love, places to skip, how early you start"
              maxLength={MAX_DESCRIPTION}
              value={plan.description}
              onChange={(e) => set({ description: e.target.value })}
            />
          </FormField>
          <div role="group" aria-label="Add an idea" className="flex flex-wrap gap-2">
            {IDEAS.map((idea) => (
              <Chip key={idea.value} icon={Plus} onClick={() => addIdea(idea.value)}>
                {idea.label}
              </Chip>
            ))}
          </div>
        </Card>

        <Card className="grid grid-cols-2 gap-3">
          <FormField label="Currency" htmlFor="plan-currency">
            <NativeSelect
              id="plan-currency"
              value={plan.currency}
              onChange={(e) => setPlan(withPlanCurrency(plan, e.target.value))}
            >
              {currencies.length === 0 ? (
                <option value={plan.currency}>{plan.currency}</option>
              ) : (
                currencies.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code}
                  </option>
                ))
              )}
            </NativeSelect>
          </FormField>
          <FormField label="Total budget" htmlFor="plan-budget" optional>
            <Input
              id="plan-budget"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0"
              value={plan.budgetText}
              onChange={(e) => set({ budgetText: formatAmountInput(e.target.value, currencyDecimals(plan.currency)) })}
            />
          </FormField>
        </Card>

        <PlanDetails
          value={plan.details}
          onChange={(details) => set({ details })}
          destination={plan.destination}
          startDate={plan.startDate}
          endDate={plan.endDate}
          errorOf={errorOf}
        />
      </div>

      <Card render={<aside aria-label="Your trip" />} className="flex flex-col gap-4 md:sticky md:top-20 md:gap-6">
        {/* On phones the answers are right above, so only the actions stay. */}
        <div className="hidden flex-col gap-6 md:flex">
          <h2 className="font-display text-2xl font-extrabold wrap-anywhere text-foreground">
            {planName(plan.destination, plan.startDate, plan.endDate)}
          </h2>
          <DateTiles start={plan.startDate} end={plan.endDate} max={MAX_DAYS} />
          <dl className="flex flex-col gap-2 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Style</dt>
              <dd className="font-extrabold">{TRAVEL_STYLES.find((s) => s.value === plan.travelStyle)?.label}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Budget</dt>
              <dd className="text-right font-extrabold wrap-anywhere tabular-nums">
                {budget ? formatMoney(budget, plan.currency) : "Not set"}
              </dd>
            </div>
          </dl>
        </div>
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="plan-language" className="text-sm font-extrabold">
            Write it in
          </label>
          <NativeSelect
            id="plan-language"
            value={plan.language}
            onChange={(e) => set({ language: e.target.value === "en" ? "en" : "id" })}
            className="w-auto"
          >
            <option value="id">Indonesian</option>
            <option value="en">English</option>
          </NativeSelect>
        </div>
        <div className="flex flex-col gap-2">
          <Button type="submit" size="lg" disabled={limitReached}>
            <Sparkles aria-hidden="true" />
            Generate itinerary
          </Button>
          <Button type="button" variant="soft" onClick={onStartOver}>
            Start over
          </Button>
        </div>
      </Card>
    </form>
  )
}
