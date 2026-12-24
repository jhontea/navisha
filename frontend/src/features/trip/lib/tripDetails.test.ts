import { describe, expect, it } from "vitest"

import {
  MAX_DESCRIPTION,
  emptyPlan,
  emptyTripDetails,
  planName,
  planToInput,
  toPlace,
  travelersSummary,
  tripDetailsToInput,
  validatePlan,
  validateTripDetails,
  withAdults,
  withChildren,
  withPlanCurrency,
  withPlanDates,
  MAX_ADULTS,
  type PlanAnswers,
  type TripDetailsForm,
} from "./tripDetails"

const START = "2026-11-07"
const END = "2026-11-08"

// The fan meeting trip: drive from home in Majalengka to Ancol with a child.
function fanMeeting(): TripDetailsForm {
  return {
    ...emptyTripDetails(START),
    origin: {
      text: "Majalengka",
      picked: { label: "Majalengka", address: "Majalengka, West Java", lat: -6.83, lng: 108.22 },
    },
    transportMode: "car",
    eventName: "Fan Meeting",
    venue: {
      text: "Beach City International Stadium",
      picked: { label: "Beach City International Stadium", address: "Ancol", lat: -6.12, lng: 106.84 },
    },
    eventStart: "14:00",
    eventEnd: "17:00",
    adults: "2",
    children: 1,
    childAges: ["5"],
    needs: ["hotel_near_venue", "kids_playground"],
  }
}

describe("tripDetailsToInput", () => {
  it("sends nothing when the step was left empty", () => {
    expect(tripDetailsToInput(emptyTripDetails(START))).toEqual({})
  })

  it("sends halal food and prayer times without an event or children", () => {
    const form: TripDetailsForm = { ...emptyTripDetails(START), needs: ["halal_food", "prayer_times"] }
    expect(tripDetailsToInput(form)).toEqual({ needs: ["halal_food", "prayer_times"] })
  })

  it("builds the event-trip fields", () => {
    expect(tripDetailsToInput(fanMeeting())).toEqual({
      origin: { label: "Majalengka", address: "Majalengka, West Java", lat: -6.83, lng: 108.22 },
      transport_mode: "car",
      event: {
        name: "Fan Meeting",
        venue: { label: "Beach City International Stadium", address: "Ancol", lat: -6.12, lng: 106.84 },
        date: START,
        start_time: "14:00",
        end_time: "17:00",
      },
      travelers: { adults: 2, children: 1, child_ages: [5] },
      needs: ["hotel_near_venue", "kids_playground"],
    })
  })

  it("drops a picked place once the text no longer matches it", () => {
    expect(toPlace({ text: "Cirebon", picked: { label: "Majalengka", lat: 1, lng: 2 } })).toEqual({ label: "Cirebon" })
    expect(toPlace({ text: "  ", picked: null })).toBeUndefined()
  })
})

describe("validateTripDetails", () => {
  it("accepts an empty step and the full fan meeting", () => {
    expect(validateTripDetails(emptyTripDetails(START), START, END)).toEqual([])
    expect(validateTripDetails(fanMeeting(), START, END)).toEqual([])
  })

  it.each<[string, Partial<TripDetailsForm>, string, RegExp]>([
    ["event without a venue", { venue: { text: "", picked: null } }, "plan-venue", /venue/],
    ["event without a name", { eventName: " " }, "plan-event-name", /event name/],
    ["event before the trip", { eventDate: "2026-11-06" }, "plan-event-date", /within your trip dates/],
    ["event after the trip", { eventDate: "2026-11-09" }, "plan-event-date", /within your trip dates/],
    ["event without times", { eventStart: "" }, "plan-event-start", /start time/],
    ["event ending first", { eventEnd: "13:00" }, "plan-event-end", /end after it starts.*14:00/],
    ["children without adults", { adults: "" }, "plan-adults", /adults/],
    ["missing child age", { childAges: [""] }, "plan-child-0", /from 0 to 17/],
    ["adult as a child", { childAges: ["18"] }, "plan-child-0", /from 0 to 17/],
  ])("rejects %s at its field", (_, patch, id, message) => {
    const problems = validateTripDetails({ ...fanMeeting(), ...patch }, START, END)
    expect(problems.map((p) => p.id)).toEqual([id])
    expect(problems[0].message).toMatch(message)
  })

  it("asks for the rest of the event once one field is filled", () => {
    const problems = validateTripDetails({ ...emptyTripDetails(START), eventStart: "14:00" }, START, END)
    expect(problems.map((p) => p.id)).toEqual(["plan-event-name", "plan-venue", "plan-event-end"])
  })
})

describe("withChildren", () => {
  it("keeps entered ages and resizes the list", () => {
    const two = withChildren({ ...fanMeeting() }, 2)
    expect(two.childAges).toEqual(["5", ""])
    expect(withChildren(two, 0).childAges).toEqual([])
    expect(withChildren(two, 99).children).toBe(10)
  })

  it("drops the kids playground need with the last child", () => {
    const one = fanMeeting()
    expect(one.needs).toContain("kids_playground")
    expect(withChildren(one, 2).needs).toContain("kids_playground")
    expect(withChildren(one, 0).needs).toEqual(["hotel_near_venue"])
  })

  it("never sends the kids playground need without children", () => {
    const noKids = { ...fanMeeting(), children: 0, childAges: [] }
    expect(tripDetailsToInput(noKids).needs).toEqual(["hotel_near_venue"])
    expect(tripDetailsToInput(fanMeeting()).needs).toEqual(["hotel_near_venue", "kids_playground"])
  })
})

describe("withAdults", () => {
  it("steps within 1..MAX_ADULTS and treats 0 as not given", () => {
    const form = emptyTripDetails(START)
    expect(withAdults(form, 1).adults).toBe("1")
    expect(withAdults(form, 3).adults).toBe("3")
    expect(withAdults(withAdults(form, 1), 0).adults).toBe("")
    expect(withAdults(form, 999).adults).toBe(String(MAX_ADULTS))
  })
})

describe("the whole plan", () => {
  const bali = (patch: Partial<PlanAnswers> = {}): PlanAnswers => ({
    ...emptyPlan({ destination: " Bali, Indonesia ", start_date: START, end_date: END, base_currency: "IDR" }),
    ...patch,
  })

  it("sends the same fields as before, and no budget when the field is empty", () => {
    expect(planToInput(bali())).toEqual({
      destination: "Bali, Indonesia",
      description: "",
      start_date: START,
      end_date: END,
      base_currency: "IDR",
      travel_style: "balanced",
      language: "id",
    })
  })

  it.each([
    ["IDR", "139,800,000", 139_800_000],
    ["VND", "25,000,000", 25_000_000],
    ["USD", "12.50", 12.5],
    ["USD", "1,234.05", 1234.05],
  ])("sends the %s budget exactly as shown: %s", (currency, budgetText, amount) => {
    expect(planToInput(bali({ currency, budgetText })).budget_amount).toBe(amount)
  })

  it("re-cuts the budget when the currency has no decimals", () => {
    const dollars = bali({ currency: "USD", budgetText: "1,234.50" })
    for (const code of ["JPY", "IDR", "KRW", "VND"]) {
      const next = withPlanCurrency(dollars, code)
      expect(next.budgetText).toBe("1,234")
      expect(planToInput(next).budget_amount).toBe(1234)
    }
    expect(withPlanCurrency(bali({ budgetText: "5,000,000" }), "USD").budgetText).toBe("5,000,000")
  })

  it("names each refused field", () => {
    expect(validatePlan(bali())).toEqual([])
    expect(validatePlan(emptyPlan()).map((p) => p.id)).toEqual(["plan-destination", "plan-dates"])
    expect(validatePlan(withPlanDates(bali(), START, ""))[0].message).toBe("Choose the last day of your trip.")
    expect(validatePlan(withPlanDates(bali(), START, "2026-11-16"))).toEqual([])
    expect(validatePlan(withPlanDates(bali(), START, "2026-11-17"))[0].message).toBe("Choose up to 10 days. This is 11 days.")
  })

  it("does not ask for an event date before the trip has dates", () => {
    const plan = { ...emptyPlan({ destination: "Bali" }), details: { ...fanMeeting(), eventDate: "" } }
    expect(validatePlan(plan).map((p) => p.id)).toEqual(["plan-dates"])
  })

  it("keeps the event day only while it is inside the trip", () => {
    const plan = bali({ details: { ...fanMeeting(), eventDate: END } })
    expect(withPlanDates(plan, "2026-11-08", "").details.eventDate).toBe(END)
    expect(withPlanDates(plan, "2026-11-08", "2026-11-09").details.eventDate).toBe(END)
    expect(withPlanDates(plan, "2026-12-01", "2026-12-02").details.eventDate).toBe("2026-12-01")
  })

  it("names the trip and who is going", () => {
    expect(planName("Bali, Indonesia", START, END)).toBe("2 days in Bali")
    expect(planName("", START, START)).toBe("1 day")
    expect(planName("Bali", "", "")).toBe("Your trip to Bali")
    expect(planName("", "", "")).toBe("Your trip")
    expect(travelersSummary(fanMeeting())).toBe("2 adults, 1 child")
    expect(travelersSummary(emptyTripDetails())).toBe("")
  })
})

it("allows a 500-character description, matching the backend", () => {
  expect(MAX_DESCRIPTION).toBe(500)
})

describe("departure time", () => {
  it("is sent with a starting point", () => {
    const form = { ...fanMeeting(), departTime: "07:30" }
    expect(validateTripDetails(form, START, END)).toEqual([])
    expect(tripDetailsToInput(form).depart_time).toBe("07:30")
  })

  it("is dropped without a starting point", () => {
    const form = { ...fanMeeting(), origin: { text: "", picked: null }, departTime: "07:30" }
    expect(tripDetailsToInput(form).depart_time).toBeUndefined()
    expect(validateTripDetails(form, START, END)).toEqual([])
  })

  it("must be HH:MM", () => {
    expect(validateTripDetails({ ...fanMeeting(), departTime: "7:3" }, START, END)[0].message).toMatch(/HH:MM/)
  })
})
