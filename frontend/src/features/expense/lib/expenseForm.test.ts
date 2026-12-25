import { describe, expect, it } from "vitest"

import type { Expense } from "../types"
import { isCategoryTitle, lastUsedCurrency, titleToSave } from "./expenseForm"

const expense = (over: Partial<Expense>) => ({ currency: "IDR", created_at: "2026-01-01T00:00:00Z", ...over }) as Expense

describe("lastUsedCurrency", () => {
  it("takes the latest created, not the first in the list", () => {
    expect(
      lastUsedCurrency([
        expense({ currency: "JPY", created_at: "2026-01-01T10:00:00Z" }),
        expense({ currency: "SGD", created_at: "2026-01-03T10:00:00Z" }),
        expense({ currency: "IDR", created_at: "2026-01-02T10:00:00Z" }),
      ]),
    ).toBe("SGD")
  })

  it("skips transport and stay costs and unsupported currencies", () => {
    expect(
      lastUsedCurrency([
        expense({ currency: "JPY", created_at: "2026-01-01T10:00:00Z" }),
        expense({ currency: "SGD", created_at: "2026-01-02T10:00:00Z", transportation_id: "t1" }),
        expense({ currency: "SGD", created_at: "2026-01-03T10:00:00Z", accommodation_id: "a1" }),
        expense({ currency: "XXX", created_at: "2026-01-04T10:00:00Z" }),
      ]),
    ).toBe("JPY")
  })

  it("is null without a usable expense", () => {
    expect(lastUsedCurrency([])).toBeNull()
    expect(lastUsedCurrency([expense({ transportation_id: "t1" })])).toBeNull()
  })
})

describe("titleToSave", () => {
  it("saves an empty or blank title as the category name", () => {
    expect(titleToSave("", "food")).toBe("Food")
    expect(titleToSave("   ", "souvenir")).toBe("Gift")
  })

  it("trims a real title", () => {
    expect(titleToSave("  Ramen ", "food")).toBe("Ramen")
  })
})

describe("isCategoryTitle", () => {
  it("matches only the expense's own category name", () => {
    expect(isCategoryTitle("Food", "food")).toBe(true)
    expect(isCategoryTitle("Ramen", "food")).toBe(false)
    expect(isCategoryTitle("Food", "transport")).toBe(false)
  })
})
