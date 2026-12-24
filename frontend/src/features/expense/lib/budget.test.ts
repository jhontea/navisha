import { describe, expect, it } from "vitest"

import { budgetStatus, buildCategoryRows, buildDailyTotals, dailyAllowance, splitPaid } from "./budget"

describe("budgetStatus", () => {
  it("has no ratio without a budget", () => {
    expect(budgetStatus(500, 0)).toEqual({ spent: 500, budget: null, remaining: null, ratio: null, over: false })
  })

  it("reports remaining and over", () => {
    expect(budgetStatus(250, 1000)).toMatchObject({ remaining: 750, ratio: 0.25, over: false })
    expect(budgetStatus(1200, 1000)).toMatchObject({ remaining: -200, ratio: 1.2, over: true })
  })
})

describe("buildCategoryRows", () => {
  it("keeps the fixed category order and includes planned-only categories", () => {
    const rows = buildCategoryRows(
      [
        { category: "food", total: 300 },
        { category: "accommodation", total: 900 },
        { category: "shopping", total: 0 },
      ],
      { transport: 400, food: 200 },
    )
    expect(rows.map((r) => r.category)).toEqual(["accommodation", "transport", "food"])
    expect(rows[1]).toEqual({ category: "transport", spent: 0, planned: 400, over: false })
    expect(rows[2]).toEqual({ category: "food", spent: 300, planned: 200, over: true })
    expect(rows[0].planned).toBeNull()
  })
})

describe("buildDailyTotals", () => {
  const days = [
    { date: "2026-05-11", day_number: 2 },
    { date: "2026-05-10", day_number: 1 },
  ]

  it("sums converted amounts per trip day and collects the rest", () => {
    const result = buildDailyTotals(
      [
        { expense_date: "2026-05-10", converted_amount: 100 },
        { expense_date: "2026-05-10", converted_amount: 50 },
        { expense_date: "2026-05-11", converted_amount: 30 },
        { expense_date: "2026-04-01", converted_amount: 900 },
      ],
      days,
    )
    expect(result.days).toEqual([
      { date: "2026-05-10", dayNumber: 1, total: 150 },
      { date: "2026-05-11", dayNumber: 2, total: 30 },
    ])
    expect(result.outside).toBe(900)
    expect(result.max).toBe(150)
  })

  it("returns zeros for days without spending", () => {
    const result = buildDailyTotals([], days)
    expect(result.days.map((d) => d.total)).toEqual([0, 0])
    expect(result.max).toBe(0)
  })
})

describe("dailyAllowance", () => {
  const on = (day: string) => new Date(`${day}T10:00:00`)
  const left = (remaining: number | null, day: string) => dailyAllowance(remaining, "2026-12-21", "2026-12-25", on(day))

  it("spreads what is left over the days left, today included", () => {
    expect(left(6_000_000, "2026-12-23")).toEqual({ perDay: 2_000_000, text: "a day for the 3 days left, today included" })
    expect(left(6_000_000, "2026-12-25")).toEqual({ perDay: 6_000_000, text: "for today, the last day" })
  })

  it("uses the whole trip before it starts", () => {
    expect(left(5_000_000, "2026-12-01")).toEqual({ perDay: 1_000_000, text: "a day for 5 days" })
  })

  it("is silent when over budget, without a budget, or after the trip", () => {
    expect(left(-1, "2026-12-23")).toBeNull()
    expect(left(null, "2026-12-23")).toBeNull()
    expect(left(100, "2027-01-02")).toBeNull()
  })
})

describe("splitPaid", () => {
  it("counts today as paid and later dates as planned", () => {
    const expense = (expense_date: string, converted_amount: number) => ({ expense_date, converted_amount })
    expect(splitPaid([expense("2026-05-01", 30), expense("2026-05-10", 6), expense("2026-05-11", 100)], "2026-05-10")).toEqual({
      paid: 36,
      planned: 100,
    })
  })
})
