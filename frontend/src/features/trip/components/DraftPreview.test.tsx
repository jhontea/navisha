import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import type { TripDraft } from "../types"
import { DraftPreview } from "./DraftPreview"

const draft = (extra: Partial<TripDraft>): TripDraft => ({
  title: "Tokyo",
  destination: "Tokyo",
  total_days: 1,
  travel_style: "",
  summary: "",
  base_currency: "IDR",
  budget: 0,
  days: [],
  tips: [],
  ...extra,
})

const render = (d: TripDraft) =>
  renderToStaticMarkup(
    <DraftPreview
      draft={d}
      startDate="2027-01-01"
      endDate="2027-01-01"
      headingId="h"
      savingLabel={null}
      error={null}
      onCreate={() => {}}
      onStartOver={() => {}}
    />,
  )

describe("DraftPreview tips", () => {
  it("lists every tip after the budget, before Start over", () => {
    const html = render(draft({ budget: 1000, tips: ["Carry cash.", "  Bow when greeting. "] }))
    expect(html).toContain("<li class=\"leading-relaxed wrap-anywhere\">Carry cash.</li>")
    expect(html).toContain(">Bow when greeting.</li>")
    const budget = html.indexOf("Estimated budget")
    const tips = html.indexOf("Good to know")
    expect(budget).toBeGreaterThan(-1)
    expect(tips).toBeGreaterThan(budget)
    expect(html.indexOf("Start over")).toBeGreaterThan(tips)
  })

  it.each([
    ["empty", []],
    ["blank", ["", "   "]],
    ["null", null],
    ["missing", undefined],
  ])("shows no tips card when tips are %s", (_, tips) => {
    const html = render(draft({ tips: tips as unknown as string[] }))
    expect(html).not.toContain("Good to know")
    expect(html).toContain("Start over")
  })
})
