import { describe, expect, it } from "vitest"

import { amountToField, formatConverted, formatDay, formatRate, formatRecorded, lastKnownRate } from "./conversion"

describe("formatConverted", () => {
  it("shows no decimals for yen, rupiah, won and dong, two for the others", () => {
    expect(["JPY", "IDR", "KRW", "VND"].map((c) => formatConverted(108_500.4, c))).toEqual(Array(4).fill("108,500"))
    expect(["USD", "EUR", "SAR"].map((c) => formatConverted(1234.5, c))).toEqual(Array(3).fill("1,234.50"))
  })

  it("never shows a small result as zero", () => {
    expect(formatConverted(0.4, "IDR")).toBe("Less than 1")
    expect(formatConverted(0.0000393, "USD")).toBe("Less than 0.01")
    expect(formatConverted(0, "IDR")).toBe("0")
  })

  it("keeps very large results readable", () => {
    expect(formatConverted(26_000_000_000_000, "VND")).toBe("26,000,000,000,000")
  })
})

describe("formatRecorded", () => {
  it("drops the decimals of whole amounts only", () => {
    expect(formatRecorded(1000, "USD")).toBe("1,000 USD")
    expect(formatRecorded(12.5, "USD")).toBe("12.50 USD")
    expect(formatRecorded(18_455_000, "IDR")).toBe("18,455,000 IDR")
    expect(formatRecorded(0.001, "USD")).toBe("Less than 0.01 USD")
  })
})

describe("formatRate", () => {
  it("keeps four decimals and does not round a tiny rate to zero", () => {
    expect([108.5, 16275.12345, 0.0092165, 0.0000614].map(formatRate)).toEqual(["108.5", "16,275.1235", "0.0092", "0.000061"])
  })
})

describe("amountToField", () => {
  it("rounds to the currency and leaves whole amounts short", () => {
    expect(amountToField(1000, "USD")).toBe("1,000")
    expect(amountToField(12.5, "USD")).toBe("12.50")
    expect(amountToField(12.5, "IDR")).toBe("13")
    expect(amountToField(0, "USD")).toBe("")
  })
})

describe("lastKnownRate", () => {
  const usd = { from: "USD", to: "IDR", rate: 16_000, at: 1 }

  it("takes the newest rate of the pair", () => {
    expect(lastKnownRate([usd, { ...usd, rate: 16_275, at: 2 }], "USD", "IDR")?.rate).toBe(16_275)
  })

  it("inverts a rate loaded the other way round and keeps its date", () => {
    expect(lastKnownRate([usd], "IDR", "USD")).toEqual({ from: "IDR", to: "USD", rate: 1 / 16_000, at: 1 })
  })

  it("never invents a rate", () => {
    expect(lastKnownRate([usd], "USD", "JPY")).toBeUndefined()
    expect(lastKnownRate([{ ...usd, rate: 0 }], "USD", "IDR")).toBeUndefined()
    expect(lastKnownRate([], "USD", "IDR")).toBeUndefined()
  })
})

describe("formatDay", () => {
  it("adds the year only when it is another one", () => {
    const now = new Date(2026, 11, 24).getTime()
    expect(formatDay(new Date(2026, 11, 22).getTime(), now)).toBe("22 Dec")
    expect(formatDay(new Date(2025, 11, 22).getTime(), now)).toBe("22 Dec 2025")
  })
})
