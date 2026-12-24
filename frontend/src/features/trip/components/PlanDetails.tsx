"use client"

import type { ReactNode } from "react"
import { Check, ChevronDown, MapPin, Minus, Plus } from "lucide-react"

import { Chip } from "@/components/Chip"
import { FormField } from "@/components/forms/FormField"
import { FormFieldDescription, FormFieldError } from "@/components/forms/FormFieldState"
import { TimeField } from "@/components/forms/TimeField"
import { NativeSelect } from "@/components/NativeSelect"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { addMinutesToTime, getDurationMinutes, QUICK_DURATIONS } from "@/features/activity/lib/time"
import { locationProvider, type PlaceData } from "@/features/location/provider"
import { formatWeekdayDate } from "@/lib/calendar"
import { addDaysISO, getInclusiveDayCount } from "../lib/dates"
import {
  CHILD_NEEDS,
  EVENT_NEEDS,
  MAX_ADULTS,
  MAX_CHILDREN,
  MAX_DAYS,
  MAX_EVENT_NAME,
  TRANSPORT_MODES,
  travelersSummary,
  withAdults,
  withChildren,
  type PlaceField,
  type TripDetailsForm,
} from "../lib/tripDetails"
import type { TripNeed } from "../types"

function pickedPlace(p: PlaceData): PlaceField {
  const label = p.location_name || p.address
  return { text: label, picked: { label, address: p.address, lat: p.lat, lng: p.lng } }
}

/** The optional parts of the AI Plan form, closed until someone needs them. */
export function PlanDetails({
  value,
  onChange,
  destination,
  startDate,
  endDate,
  errorOf,
}: {
  value: TripDetailsForm
  onChange: (value: TripDetailsForm) => void
  destination: string
  startDate: string
  endDate: string
  /** Message of a refused field, by control id. */
  errorOf: (id: string) => string | undefined
}) {
  const { PlaceSearch } = locationProvider
  const set = (patch: Partial<TripDetailsForm>) => onChange({ ...value, ...patch })
  const describe = (id: string) => ({
    "aria-invalid": Boolean(errorOf(id)),
    "aria-describedby": errorOf(id) ? `${id}-error` : undefined,
  })
  const placeError = (id: string) => ({
    ariaInvalid: Boolean(errorOf(id)),
    ariaDescribedBy: errorOf(id) ? `${id}-error` : undefined,
  })
  const field = (id: string) => ({ htmlFor: id, error: errorOf(id), errorId: `${id}-error` })

  const tripDays = Array.from({ length: Math.min(getInclusiveDayCount(startDate, endDate) ?? 0, MAX_DAYS) }, (_, i) =>
    addDaysISO(startDate, i),
  )
  const duration = getDurationMinutes(value.eventStart, value.eventEnd)

  return (
    <Card className="flex flex-col divide-y">
      <Section title="Getting there" note="Optional">
        <FormField label="Starting point" {...field("plan-origin")}>
          <WithPin>
            <PlaceSearch
              id="plan-origin"
              value={value.origin.text}
              onChange={(text) => set({ origin: { text, picked: value.origin.picked } })}
              onPlaceSelect={(p) => set({ origin: pickedPlace(p) })}
              placeholder="Address or Google Maps link"
              {...placeError("plan-origin")}
            />
          </WithPin>
        </FormField>
        {value.origin.text.trim() && (
          <TimeField
            label="Leave around"
            start={{
              label: "Time",
              id: "plan-depart",
              value: value.departTime,
              onChange: (e) => set({ departTime: e.target.value }),
              ...describe("plan-depart"),
            }}
            errors={[{ id: "plan-depart-error", message: errorOf("plan-depart") }]}
          />
        )}
        <ChipGroup label="Transport">
          <Chip pressed={value.transportMode === ""} onClick={() => set({ transportMode: "" })}>
            Any
          </Chip>
          {TRANSPORT_MODES.map((mode) => (
            <Chip key={mode.value} pressed={value.transportMode === mode.value} onClick={() => set({ transportMode: mode.value })}>
              {mode.label}
            </Chip>
          ))}
        </ChipGroup>
      </Section>

      <Section title="Main event" note="Optional">
        <p className="text-xs text-muted-foreground md:text-sm">
          Going for a concert or a wedding? The plan is built around it. Fill in every field.
        </p>
        <FormField label="Event name" {...field("plan-event-name")}>
          <Input
            id="plan-event-name"
            value={value.eventName}
            maxLength={MAX_EVENT_NAME}
            placeholder="Concert, wedding, fan meeting"
            autoComplete="off"
            onChange={(e) => set({ eventName: e.target.value })}
            {...describe("plan-event-name")}
          />
        </FormField>
        <FormField label="Venue" {...field("plan-venue")}>
          <WithPin>
            <PlaceSearch
              id="plan-venue"
              value={value.venue.text}
              onChange={(text) => set({ venue: { text, picked: value.venue.picked } })}
              onPlaceSelect={(p) => set({ venue: pickedPlace(p) })}
              placeholder="Name or Google Maps link"
              searchContext={destination}
              {...placeError("plan-venue")}
            />
          </WithPin>
        </FormField>
        <FormField label="Date" {...field("plan-event-date")}>
          <NativeSelect
            id="plan-event-date"
            value={value.eventDate}
            disabled={tripDays.length === 0}
            onChange={(e) => set({ eventDate: e.target.value })}
            {...describe("plan-event-date")}
          >
            {tripDays.length === 0 && <option value={value.eventDate}>Choose your trip dates first</option>}
            {tripDays.map((date) => (
              <option key={date} value={date}>
                {formatWeekdayDate(date)}
              </option>
            ))}
          </NativeSelect>
        </FormField>
        <TimeField
          label="Time"
          start={{
            label: "Starts",
            id: "plan-event-start",
            value: value.eventStart,
            onChange: (e) => set({ eventStart: e.target.value }),
            ...describe("plan-event-start"),
          }}
          end={{
            label: "Ends",
            id: "plan-event-end",
            value: value.eventEnd,
            onChange: (e) => set({ eventEnd: e.target.value }),
            ...describe("plan-event-end"),
          }}
          durationsLabel="Event duration"
          durations={[
            ...QUICK_DURATIONS.map(({ label, minutes }) => {
              const end = addMinutesToTime(value.eventStart, minutes)
              return { label, pressed: duration === minutes, disabled: !end, onSelect: () => end && set({ eventEnd: end }) }
            }),
            {
              label: "Custom",
              pressed: duration !== null && !QUICK_DURATIONS.some((d) => d.minutes === duration),
              disabled: !value.eventStart,
              onSelect: () => document.getElementById("plan-event-end")?.focus(),
            },
          ]}
          description={!value.eventStart && <FormFieldDescription>Set a start time first.</FormFieldDescription>}
          errors={[
            { id: "plan-event-start-error", message: errorOf("plan-event-start") },
            { id: "plan-event-end-error", message: errorOf("plan-event-end") },
          ]}
        />
        <NeedChips label="Needs for the event" options={EVENT_NEEDS} value={value.needs} onChange={(needs) => set({ needs })} />
      </Section>

      <Section title="Who is going" note={travelersSummary(value) || "Not set"}>
        <div className="flex flex-col gap-2">
          <Stepper
            // Errors move focus to the button that fixes them.
            id="plan-adults"
            label="Adults"
            noun="adults"
            count={Number(value.adults)}
            canLower={value.adults !== "" && !(value.children > 0 && Number(value.adults) <= 1)}
            canRaise={Number(value.adults) < MAX_ADULTS}
            describedBy={errorOf("plan-adults") ? "plan-adults-error" : undefined}
            onChange={(n) => onChange(withAdults(value, n))}
          />
          <FormFieldError id="plan-adults-error">{errorOf("plan-adults")}</FormFieldError>
        </div>
        <Stepper
          id="plan-children"
          label="Children"
          noun="children"
          count={value.children}
          canLower={value.children > 0}
          canRaise={value.children < MAX_CHILDREN}
          onChange={(n) => onChange(withChildren(value, n))}
        />
        {value.children > 0 && (
          <>
            <div className="grid grid-cols-2 gap-3">
              {value.childAges.map((age, i) => (
                <FormField key={i} label={`Child ${i + 1} age`} {...field(`plan-child-${i}`)}>
                  <Input
                    id={`plan-child-${i}`}
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={2}
                    value={age}
                    onChange={(e) => set({ childAges: value.childAges.map((a, j) => (j === i ? e.target.value : a)) })}
                    {...describe(`plan-child-${i}`)}
                  />
                </FormField>
              ))}
            </div>
            <NeedChips label="Needs for children" options={CHILD_NEEDS} value={value.needs} onChange={(needs) => set({ needs })} />
          </>
        )}
      </Section>
    </Card>
  )
}

/** One closed part of the card: its name, and what is in it so far. */
function Section({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <details className="group/section">
      <summary className="flex min-h-15 cursor-pointer list-none items-center gap-3 rounded-lg text-sm [&::-webkit-details-marker]:hidden">
        <h2 className="font-extrabold text-foreground">{title}</h2>
        <span className="min-w-0 flex-1 text-xs text-muted-foreground md:text-sm">{note}</span>
        <ChevronDown
          className="size-5 shrink-0 text-primary transition-[rotate] duration-150 group-open/section:rotate-180"
          aria-hidden="true"
        />
      </summary>
      <div className="flex flex-col gap-4 pt-3 pb-4 md:gap-6">{children}</div>
    </details>
  )
}

function ChipGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-extrabold text-foreground">{label}</legend>
      <div className="flex flex-wrap gap-2">{children}</div>
    </fieldset>
  )
}

/** On/off chips for some of the trip's needs; `value` holds all of them. */
export function NeedChips({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: { value: TripNeed; label: string }[]
  value: TripNeed[]
  onChange: (value: TripNeed[]) => void
}) {
  return (
    <ChipGroup label={label}>
      {options.map((need) => {
        const pressed = value.includes(need.value)
        return (
          <Chip
            key={need.value}
            icon={pressed ? Check : Plus}
            pressed={pressed}
            onClick={() => onChange(pressed ? value.filter((n) => n !== need.value) : [...value, need.value])}
          >
            {need.label}
          </Chip>
        )
      })}
    </ChipGroup>
  )
}

/** A pin inside a place search, which draws its own field. */
function WithPin({ children }: { children: ReactNode }) {
  return (
    <div className="relative [&_input]:pl-12">
      <MapPin className="pointer-events-none absolute top-3.5 left-4 z-1 size-5 text-muted-foreground" aria-hidden="true" />
      {children}
    </div>
  )
}

function Stepper({
  id,
  label,
  noun,
  count,
  canLower,
  canRaise,
  describedBy,
  onChange,
}: {
  id: string
  label: string
  /** For the button names: "Fewer adults", "More adults". */
  noun: string
  count: number
  canLower: boolean
  canRaise: boolean
  describedBy?: string
  onChange: (count: number) => void
}) {
  return (
    <div role="group" aria-label={label} className="flex items-center gap-3 text-sm font-extrabold">
      <span className="min-w-0 flex-1">{label}</span>
      <Button type="button" variant="soft" size="icon" aria-label={`Fewer ${noun}`} disabled={!canLower} onClick={() => onChange(count - 1)}>
        <Minus aria-hidden="true" />
      </Button>
      <output className="min-w-6 text-center text-xl tabular-nums">{count}</output>
      <Button
        id={id}
        type="button"
        variant="soft"
        size="icon"
        aria-label={`More ${noun}`}
        aria-describedby={describedBy}
        disabled={!canRaise}
        onClick={() => onChange(count + 1)}
      >
        <Plus aria-hidden="true" />
      </Button>
    </div>
  )
}
