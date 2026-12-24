import { currencyDecimals, formatAmountValue } from "@/lib/money"

/** A rate this device has loaded: 1 `from` = `rate` `to`, loaded at `at` (epoch ms). */
export interface KnownRate {
  from: string
  to: string
  rate: number
  at: number
}

/** Rounded to the decimals the currency uses. A result too small to show never reads as zero. */
export function formatConverted(amount: number, currency: string): string {
  const decimals = currencyDecimals(currency)
  if (amount > 0 && Number(amount.toFixed(decimals)) === 0) return `Less than ${decimals ? "0.01" : "1"}`
  return formatAmountValue(amount, decimals)
}

/** An amount in the history, whole amounts without decimals: "1,000 USD", "12.50 USD". */
export const formatRecorded = (amount: number, currency: string) =>
  `${formatConverted(amount, currency).replace(/\.00$/, "")} ${currency}`

/** Four decimals, or two significant digits for a rate too small for them: "108.5", "0.000061". */
export function formatRate(rate: number): string {
  return rate.toLocaleString("en-US", rate < 0.01 ? { maximumSignificantDigits: 2 } : { maximumFractionDigits: 4 })
}

/** An amount as text for the field, rounded to its currency: 1000 -> "1,000", 12.5 -> "12.50" or "13". */
export function amountToField(amount: number, currency: string): string {
  const decimals = currencyDecimals(currency)
  const rounded = Number(amount.toFixed(decimals))
  return rounded ? formatAmountValue(rounded, Number.isInteger(rounded) ? 0 : decimals) : ""
}

/** The newest known rate for the pair. A rate loaded the other way round counts, inverted. */
export function lastKnownRate(known: KnownRate[], from: string, to: string): KnownRate | undefined {
  const matches = known
    .filter((k) => k.rate > 0 && ((k.from === from && k.to === to) || (k.from === to && k.to === from)))
    .sort((a, b) => b.at - a.at)
  const last = matches[0]
  if (!last || last.from === from) return last
  return { from, to, rate: 1 / last.rate, at: last.at }
}

/** "22 Dec", with the year when it is not this year. */
export function formatDay(at: number, now = Date.now()): string {
  const date = new Date(at)
  const sameYear = date.getFullYear() === new Date(now).getFullYear()
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: sameYear ? undefined : "numeric" })
}
