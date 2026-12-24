import type {
  GenerateEvent,
  GeneratePlace,
  GenerateTravelers,
  GenerateTripInput,
  TransportMode,
  TravelStyle,
  TripNeed,
} from "../types"
import { currencyDecimals, formatAmountInput, unformatAmountInput } from "@/lib/money"
import { getInclusiveDayCount } from "./dates"

// Limits mirror backend/internal/autogen (model.go, validate.go).
export const MAX_DAYS = 10
export const MAX_DESTINATION = 60
export const MAX_DESCRIPTION = 500
export const MAX_PLACE_LABEL = 200
export const MAX_EVENT_NAME = 100
export const MAX_ADULTS = 20
export const MAX_CHILDREN = 10

export const TRANSPORT_MODES: { value: TransportMode; label: string }[] = [
  { value: "car", label: "Car" },
  { value: "train", label: "Train" },
  { value: "plane", label: "Plane" },
  { value: "bus", label: "Bus" },
]

type NeedOption = { value: TripNeed; label: string }

/** For any trip, always in view. */
export const TRIP_NEEDS: NeedOption[] = [
  { value: "halal_food", label: "Halal food" },
  { value: "prayer_times", label: "Prayer times" },
]

export const EVENT_NEEDS: NeedOption[] = [
  { value: "hotel_near_venue", label: "Hotel near the venue" },
  { value: "food_near_venue", label: "Food near the venue" },
  { value: "easy_parking", label: "Easy parking" },
]

export const CHILD_NEEDS: NeedOption[] = [{ value: "kids_playground", label: "Kids playground" }]

/** A typed place plus the suggestion the user picked for it, if any. */
export interface PlaceField {
  text: string
  picked: GeneratePlace | null
}

/** The optional parts of the AI Plan form: getting there, the main event and who is going. */
export interface TripDetailsForm {
  origin: PlaceField
  transportMode: TransportMode | ""
  /** Leave the starting point around this time (HH:MM); "" = let the plan pick. */
  departTime: string
  eventName: string
  venue: PlaceField
  eventDate: string
  eventStart: string
  eventEnd: string
  /** "" = not given. */
  adults: string
  children: number
  childAges: string[]
  needs: TripNeed[]
}

export function emptyTripDetails(eventDate = ""): TripDetailsForm {
  return {
    origin: { text: "", picked: null },
    transportMode: "",
    departTime: "",
    eventName: "",
    venue: { text: "", picked: null },
    eventDate,
    eventStart: "",
    eventEnd: "",
    adults: "",
    children: 0,
    childAges: [],
    needs: [],
  }
}

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/

/** The place sent to the API: the picked suggestion if the text still matches it, else the typed text. */
export function toPlace(field: PlaceField): GeneratePlace | undefined {
  const text = field.text.trim()
  if (!text) return undefined
  if (field.picked && field.picked.label === text) return field.picked
  return { label: text }
}

/** Resizes the child-age list to the number of children, keeping entered ages. */
export function withChildren(form: TripDetailsForm, children: number): TripDetailsForm {
  const n = Math.max(0, Math.min(MAX_CHILDREN, children))
  const childAges = Array.from({ length: n }, (_, i) => form.childAges[i] ?? "")
  // "Kids playground" only makes sense with children, so it goes when the last one does.
  const needs = n === 0 ? form.needs.filter((need) => need !== "kids_playground") : form.needs
  return { ...form, children: n, childAges, needs }
}

/** Sets the number of adults; below 1 means "not given" (empty), like the untouched field. */
export function withAdults(form: TripDetailsForm, adults: number): TripDetailsForm {
  const n = Math.min(MAX_ADULTS, adults)
  return { ...form, adults: n < 1 ? "" : String(n) }
}

function hasEventInput(f: TripDetailsForm): boolean {
  return Boolean(f.eventName.trim() || f.venue.text.trim() || f.eventStart || f.eventEnd)
}

/** One field that stops the form, in page order. `id` is the id of its control. */
export interface PlanProblem {
  id: string
  label: string
  message: string
}

/**
 * Everything that is wrong with the optional parts. The event is all-or-nothing: once any of its
 * fields is filled, every field is required and the date must fall inside the trip.
 */
export function validateTripDetails(f: TripDetailsForm, startDate: string, endDate: string): PlanProblem[] {
  const problems: PlanProblem[] = []
  const add = (id: string, label: string, message: string) => problems.push({ id, label, message })

  if (f.origin.text.trim().length > MAX_PLACE_LABEL) {
    add("plan-origin", "Starting point", `Starting point is too long (max ${MAX_PLACE_LABEL}).`)
  }
  if (f.origin.text.trim() && f.departTime && !TIME_RE.test(f.departTime)) {
    add("plan-depart", "Leave around", "Enter the departure time as HH:MM.")
  }
  if (hasEventInput(f)) {
    const name = f.eventName.trim()
    if (!name) add("plan-event-name", "Event name", "Add the event name.")
    else if (name.length > MAX_EVENT_NAME) add("plan-event-name", "Event name", `Event name is too long (max ${MAX_EVENT_NAME}).`)

    const venue = f.venue.text.trim()
    if (!venue) add("plan-venue", "Venue", "Add the event venue.")
    else if (venue.length > MAX_PLACE_LABEL) add("plan-venue", "Venue", `Venue is too long (max ${MAX_PLACE_LABEL}).`)

    if (!f.eventDate) add("plan-event-date", "Date", "Pick the event date.")
    else if (f.eventDate < startDate || f.eventDate > endDate) {
      add("plan-event-date", "Date", "The event date must be within your trip dates.")
    }

    if (!TIME_RE.test(f.eventStart)) add("plan-event-start", "Starts", "Add the start time.")
    if (!TIME_RE.test(f.eventEnd)) add("plan-event-end", "Ends", "Add the end time.")
    else if (TIME_RE.test(f.eventStart) && f.eventEnd <= f.eventStart) {
      add("plan-event-end", "Ends", `The event must end after it starts. Choose a time after ${f.eventStart}.`)
    }
  }
  if (f.adults !== "" || f.children > 0) {
    const adults = Number(f.adults)
    if (!Number.isInteger(adults) || adults < 1 || adults > MAX_ADULTS) {
      add("plan-adults", "Adults", `Number of adults must be 1–${MAX_ADULTS}.`)
    }
    f.childAges.forEach((age, i) => {
      const n = Number(age)
      if (age === "" || !Number.isInteger(n) || n < 0 || n > 17) {
        add(`plan-child-${i}`, `Child ${i + 1} age`, "Give an age from 0 to 17.")
      }
    })
  }
  return problems
}

/** Builds the optional event-trip fields of GenerateTripInput (only the ones given). */
export function tripDetailsToInput(f: TripDetailsForm): Partial<GenerateTripInput> {
  const out: Partial<GenerateTripInput> = {}
  const origin = toPlace(f.origin)
  if (origin) out.origin = origin
  if (origin && f.departTime) out.depart_time = f.departTime
  if (f.transportMode) out.transport_mode = f.transportMode
  if (hasEventInput(f)) {
    const event: GenerateEvent = {
      name: f.eventName.trim(),
      venue: toPlace(f.venue) ?? { label: f.venue.text.trim() },
      date: f.eventDate,
      start_time: f.eventStart,
      end_time: f.eventEnd,
    }
    out.event = event
  }
  if (f.adults !== "" || f.children > 0) {
    const travelers: GenerateTravelers = {
      adults: Number(f.adults),
      children: f.children,
      child_ages: f.childAges.map(Number),
    }
    out.travelers = travelers
  }
  const needs = f.needs.filter((n) => n !== "kids_playground" || f.children > 0)
  if (needs.length > 0) out.needs = needs
  return out
}

/** "2 adults, 1 child", or "" when nobody is given. */
export function travelersSummary(f: TripDetailsForm): string {
  const adults = Number(f.adults)
  return [
    adults > 0 && `${adults} ${adults === 1 ? "adult" : "adults"}`,
    f.children > 0 && `${f.children} ${f.children === 1 ? "child" : "children"}`,
  ]
    .filter(Boolean)
    .join(", ")
}

/** Everything the AI Plan form asks. */
export interface PlanAnswers {
  destination: string
  description: string
  travelStyle: TravelStyle
  startDate: string
  endDate: string
  currency: string
  /** As shown in the field, e.g. "5,000,000". */
  budgetText: string
  language: "id" | "en"
  details: TripDetailsForm
}

export function emptyPlan(initial: Partial<GenerateTripInput> = {}): PlanAnswers {
  return withPlanDates(
    {
      destination: initial.destination ?? "",
      description: "",
      travelStyle: initial.travel_style ?? "balanced",
      startDate: "",
      endDate: "",
      currency: initial.base_currency ?? "IDR",
      budgetText: "",
      language: "id",
      details: emptyTripDetails(),
    },
    initial.start_date ?? "",
    initial.end_date ?? "",
  )
}

/** New trip dates; the event keeps its day while that is still inside the trip, else it moves to the first. */
export function withPlanDates(plan: PlanAnswers, startDate: string, endDate: string): PlanAnswers {
  const { eventDate } = plan.details
  const inside = eventDate !== "" && eventDate >= startDate && eventDate <= endDate
  // Between the two taps of a new range there is no end yet, so leave the event alone.
  const details = endDate && !inside ? { ...plan.details, eventDate: startDate } : plan.details
  return { ...plan, startDate, endDate, details }
}

/** Changes the currency and re-cuts the typed budget to its decimals, like the New trip form. */
export function withPlanCurrency(plan: PlanAnswers, currency: string): PlanAnswers {
  return { ...plan, currency, budgetText: formatAmountInput(plan.budgetText, currencyDecimals(currency)) }
}

/** The budget as a number, exactly as the field shows it; 0 when empty. */
export function planBudget(plan: PlanAnswers): number {
  return Number(unformatAmountInput(plan.budgetText)) || 0
}

export function validatePlan(plan: PlanAnswers): PlanProblem[] {
  const problems: PlanProblem[] = []
  if (!plan.destination.trim()) {
    problems.push({ id: "plan-destination", label: "Where to?", message: "Enter a destination first." })
  }
  const days = getInclusiveDayCount(plan.startDate, plan.endDate)
  if (!days) {
    const message = plan.startDate ? "Choose the last day of your trip." : "Choose the first and last day of your trip."
    problems.push({ id: "plan-dates", label: "When?", message })
  } else if (days > MAX_DAYS) {
    problems.push({ id: "plan-dates", label: "When?", message: `Choose up to ${MAX_DAYS} days. This is ${days} days.` })
  }
  // Without trip dates the event has no day to choose yet; "When?" already says so.
  const details = validateTripDetails(plan.details, plan.startDate, plan.endDate)
  return [...problems, ...details.filter((p) => days || p.id !== "plan-event-date")]
}

export function planToInput(plan: PlanAnswers): GenerateTripInput {
  const budget = planBudget(plan)
  return {
    destination: plan.destination.trim(),
    description: plan.description.trim(),
    start_date: plan.startDate,
    end_date: plan.endDate,
    base_currency: plan.currency,
    travel_style: plan.travelStyle,
    language: plan.language,
    ...tripDetailsToInput(plan.details),
    ...(budget ? { budget_amount: budget } : {}),
  }
}

/** "3 days in Bali" from the dates and the first part of the destination; "Your trip" without either. */
export function planName(destination: string, startDate: string, endDate: string): string {
  const days = getInclusiveDayCount(startDate, endDate)
  const place = destination.split(",")[0].trim()
  if (!days) return place ? `Your trip to ${place}` : "Your trip"
  const length = `${days} ${days === 1 ? "day" : "days"}`
  return place ? `${length} in ${place}` : length
}
