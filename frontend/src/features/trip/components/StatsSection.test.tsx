import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { StatsSection } from "./StatsSection"

const trip = (id: string, year: number) => ({
  id,
  title: id,
  start_date: `${year}-01-01`,
  end_date: `${year}-01-03`,
  base_currency: "IDR",
})

/** Numbers shown, in order; an empty string is a number that is not known (yet). */
function numbers(client: QueryClient): string[] {
  const html = renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <StatsSection />
    </QueryClientProvider>,
  )
  return [...html.matchAll(/<li><span[^>]*>(.*?)<\/span><span class="[^"]*text-xs/g)].map((m) => m[1].replace(/<[^>]*>/g, ""))
}

const withPages = (pages: unknown[]) => {
  const client = new QueryClient()
  client.setQueryData(["trips", "list"], { pages, pageParams: pages.map(() => "") })
  return client
}

describe("StatsSection", () => {
  it("counts the user's trips", () => {
    expect(numbers(withPages([{ items: [trip("a", 2000), trip("b", 2900)], next_cursor: "" }]))).toEqual(["1", "1", "6", "1"])
  })

  it("shows real zeros for a new account", () => {
    expect(numbers(withPages([{ items: [], next_cursor: "" }]))).toEqual(["0", "0", "0", "0"])
  })

  it("does not show a number before every trip is loaded", () => {
    expect(numbers(new QueryClient())).toEqual(["", "", "", ""])
    expect(numbers(withPages([{ items: [trip("a", 2000)], next_cursor: "next" }]))).toEqual(["", "", "", ""])
  })

  it("does not show 0 when the trips cannot be loaded", async () => {
    // Keep the error on mount instead of trying again, as it is once the retry has failed too.
    const client = new QueryClient({ defaultOptions: { queries: { retryOnMount: false } } })
    await client.prefetchInfiniteQuery({
      queryKey: ["trips", "list"],
      queryFn: () => Promise.reject(new Error("down")),
      initialPageParam: "",
      retry: false,
    })
    expect(numbers(client)).toEqual(Array(4).fill("–Unknown number of"))
  })
})
