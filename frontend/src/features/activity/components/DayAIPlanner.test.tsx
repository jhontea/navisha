import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { DayAIPlanner } from "./DayAIPlanner"

describe("DayAIPlanner", () => {
  it("offers the language, Indonesian first", () => {
    const html = renderToStaticMarkup(
      <QueryClientProvider client={new QueryClient()}>
        <DayAIPlanner tripId="t" dayId="d" date="2027-01-01" dayNumber={1} existingCount={0} onClose={() => {}} />
      </QueryClientProvider>,
    )
    expect(html).toContain(">Write it in</label>")
    expect(html).toMatch(/<option value="id" selected="">Indonesian<\/option>/)
  })
})
