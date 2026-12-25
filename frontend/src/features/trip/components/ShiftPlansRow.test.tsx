import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { ShiftPlansRow } from "./ShiftPlansRow"

const render = (from: string, to: string, checked = true) =>
  renderToStaticMarkup(<ShiftPlansRow from={from} to={to} checked={checked} onToggle={() => {}} />)

describe("ShiftPlansRow", () => {
  it("says how far the plans move", () => {
    expect(render("2027-01-24", "2027-01-31")).toContain("move 7 days later.")
    expect(render("2027-01-24", "2027-01-25")).toContain("move 1 day later.")
    expect(render("2027-01-24", "2026-12-24")).toContain("move 31 days earlier.")
  })

  it("counts across months, years and 29 February", () => {
    expect(render("2027-01-31", "2027-03-01")).toContain("move 29 days later.")
    expect(render("2028-02-28", "2028-03-01")).toContain("move 2 days later.")
    expect(render("2027-01-02", "2026-12-31")).toContain("move 2 days earlier.")
  })

  it("is a pressed toggle with the moving text when ticked", () => {
    const html = render("2027-01-24", "2027-01-31")
    expect(html).toContain('aria-pressed="true"')
    expect(html).toContain("Day 1 stays Day 1.")
  })

  it("says the plans stay when unticked", () => {
    const html = render("2027-01-24", "2027-01-31", false)
    expect(html).toContain('aria-pressed="false"')
    expect(html).toContain("Plans and bookings stay on their dates.")
    expect(html).not.toContain("Day 1 stays Day 1.")
  })
})
