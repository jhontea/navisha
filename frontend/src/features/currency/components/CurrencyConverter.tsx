"use client"

import { useEffect, useRef, useState } from "react"
import { ArrowUpDown, Clock } from "lucide-react"

import { Chip } from "@/components/Chip"
import { Notice } from "@/components/Notice"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { CURRENCY_NAMES, SUPPORTED_CURRENCIES } from "@/lib/currency"
import { currencyDecimals, formatAmountInput, unformatAmountInput } from "@/lib/money"
import { cn } from "@/lib/utils"

import { useConvert, useSupportedCurrencies } from "../hooks/useCurrency"
import { amountToField, formatConverted, formatDay, formatRate, lastKnownRate, type KnownRate } from "../lib/conversion"
import { useRecentConversionsStore } from "../store"
import { CurrencySelect, type CurrencyOption } from "./CurrencySelect"
import { RecentConversions } from "./RecentConversions"

// Quick-preset amounts for fast conversion without typing.
const PRESETS = [1, 10, 100, 1000]

// Wait this long after the last change before logging a conversion to history.
const RECORD_DELAY_MS = 1000

// The backend list is the real one; this keeps the form usable while it loads or when it fails.
const FALLBACK_OPTIONS: CurrencyOption[] = SUPPORTED_CURRENCIES.map((code) => ({ code, name: CURRENCY_NAMES[code] }))

// Long amounts drop a size, so they stay on one line next to the picker.
const sumSize = (text: string) => (text.length > 10 ? "text-xl" : "text-2xl md:text-4xl")

export function CurrencyConverter() {
  const { data: supported } = useSupportedCurrencies()
  const options = supported?.supported ?? FALLBACK_OPTIONS
  const [from, setFrom] = useState("USD")
  const [to, setTo] = useState("IDR")
  const [amount, setAmount] = useState("1")
  // The opening "1 USD" is not something the user converted, so it stays out of the history.
  const [changed, setChanged] = useState(false)
  const amountRef = useRef<HTMLInputElement>(null)
  const numericAmount = Number(unformatAmountInput(amount))

  const { data: result, isError, isFetching, fetchStatus, dataUpdatedAt, refetch } = useConvert(from, to, numericAmount)
  const paused = fetchStatus === "paused"
  const live = !isError && !paused ? result : undefined

  // The last rate loaded in this visit. It keeps the rate line in place while the next amount
  // converts, and is the freshest estimate when a later request fails.
  const [seen, setSeen] = useState<KnownRate | null>(null)
  if (result && (seen?.from !== result.from || seen.to !== result.to || seen.at !== dataUpdatedAt)) {
    setSeen({ from: result.from, to: result.to, rate: result.rate, at: dataUpdatedAt })
  }

  // Stays on until a rate loads, so the note does not come and go with every key typed.
  const [rateFailed, setRateFailed] = useState(false)
  if (!rateFailed && (isError || paused)) setRateFailed(true)
  if (rateFailed && live) setRateFailed(false)

  const [retrying, setRetrying] = useState(false)
  const retry = async () => {
    setRetrying(true)
    const { isSuccess } = await refetch()
    setRetrying(false)
    // The button is gone once the rate is back.
    if (isSuccess) amountRef.current?.focus()
  }

  const { records, add: addRecord, remove: removeRecord, clear: clearRecords } = useRecentConversionsStore()

  // Record the conversion once input has settled for 1s, so intermediate typing isn't logged.
  // Not while a refetch runs: an older cached rate would be saved under today's date.
  useEffect(() => {
    if (!changed || fetchStatus !== "idle" || isError || !result || numericAmount <= 0 || result.converted_amount <= 0) return
    if (result.from !== from || result.to !== to || result.amount !== numericAmount) return
    const t = setTimeout(
      () => addRecord({ from, to, amount: numericAmount, convertedAmount: result.converted_amount, rate: result.rate }),
      RECORD_DELAY_MS,
    )
    return () => clearTimeout(t)
  }, [changed, result, isError, fetchStatus, from, to, numericAmount, addRecord])

  const editAmount = (text: string) => {
    setChanged(true)
    setAmount(text)
  }

  const change = (nextFrom: string, nextTo: string, nextAmount = numericAmount) => {
    setFrom(nextFrom)
    setTo(nextTo)
    editAmount(amountToField(nextAmount, nextFrom))
  }

  const estimate = rateFailed
    ? lastKnownRate([...(seen ? [seen] : []), ...records.map((r) => ({ ...r, at: r.createdAt }))], from, to)
    : undefined
  const rate = rateFailed ? estimate?.rate : (live?.rate ?? (seen?.from === from && seen.to === to ? seen.rate : undefined))

  let output: string | undefined
  if (rateFailed && !estimate) output = undefined
  else if (numericAmount <= 0) output = "0"
  else if (estimate) output = formatConverted(numericAmount * estimate.rate, to)
  else if (live) output = formatConverted(live.converted_amount, to)
  const converting = !rateFailed && output === undefined

  const nameOf = (code: string) => options.find((o) => o.code === code)?.name ?? CURRENCY_NAMES[code]

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] md:items-start md:gap-6">
      <Card render={<section />} aria-label="Converter" className="overflow-hidden p-0">
        <div className="flex flex-col gap-3 p-pad pb-8">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-extrabold">From</span>
            <span className="text-xs text-muted-foreground md:text-sm">{nameOf(from)}</span>
          </div>
          <div className="flex items-center gap-3">
            {/* Picking the currency already on the other side swaps the two instead of allowing from === to. */}
            <CurrencySelect
              label="From currency"
              value={from}
              onChange={(code) => change(code, code === to ? from : to)}
              options={options}
            />
            <Input
              ref={amountRef}
              variant="bare"
              inputMode="decimal"
              autoComplete="off"
              maxLength={15}
              aria-label={`Amount in ${from}`}
              placeholder="0"
              value={amount}
              onChange={(e) => editAmount(formatAmountInput(e.target.value, currencyDecimals(from)))}
              className={cn(
                "min-h-12 flex-1 rounded-lg text-right font-extrabold tracking-[-0.015em] focus-visible:outline-solid",
                sumSize(amount),
              )}
            />
          </div>
          <div className="grid grid-cols-4 gap-2" role="group" aria-label="Quick amounts">
            {PRESETS.map((p) => (
              <Chip
                key={p}
                pressed={numericAmount === p}
                onClick={() => editAmount(amountToField(p, from))}
                className="justify-center px-0"
              >
                {p.toLocaleString("en-US")}
              </Chip>
            ))}
          </div>
        </div>

        {/* The lower half of a ticket: a notch on both sides, the swap button on the fold. */}
        <div className="relative flex flex-col gap-3 bg-primary-soft p-pad pt-8 before:absolute before:-top-3 before:-left-3 before:size-6 before:rounded-full before:bg-background after:absolute after:-top-3 after:-right-3 after:size-6 after:rounded-full after:bg-background">
          <Button
            type="button"
            size="icon-lg"
            onClick={() => change(to, from)}
            aria-label="Swap currencies"
            className="absolute top-0 left-1/2 z-1 -translate-1/2 border-4 border-card"
          >
            <ArrowUpDown aria-hidden="true" />
          </Button>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-extrabold">To</span>
            <span className="text-xs text-muted-foreground md:text-sm">{nameOf(to)}</span>
          </div>
          <div className="flex items-center gap-3">
            <CurrencySelect
              label="To currency"
              value={to}
              onChange={(code) => change(code === from ? to : from, code)}
              options={options}
              className="bg-card hover:bg-card"
            />
            <output
              aria-live="polite"
              className={cn(
                "flex min-h-12 min-w-0 flex-1 flex-wrap items-center justify-end gap-x-1.5 text-right font-extrabold tracking-[-0.015em] text-primary wrap-anywhere",
                sumSize(output ?? ""),
              )}
            >
              {converting ? (
                <span className="text-sm tracking-normal">Converting…</span>
              ) : output === undefined ? (
                <>
                  <span aria-hidden="true">–</span>
                  <span className="sr-only">No rate available</span>
                </>
              ) : (
                <>
                  {estimate && <span className="text-sm tracking-normal">About</span>}
                  <span className="min-w-0">{output}</span>
                </>
              )}
            </output>
          </div>
          {(rate !== undefined || converting) && (
            <div className="flex flex-wrap items-center justify-between gap-x-3 border-t-2 border-dashed border-primary-soft-pressed pt-3 text-sm">
              {rate !== undefined ? (
                <span className="font-extrabold">
                  1 {from} = {formatRate(rate)} {to}
                </span>
              ) : (
                // As tall as the line of text it stands for.
                <Skeleton variant="text" className="my-[0.1rem] w-36" />
              )}
              {estimate && <span className="text-xs text-muted-foreground md:text-sm">Loaded {formatDay(estimate.at)}</span>}
            </div>
          )}
          {rateFailed && (
            <Notice
              tone={estimate ? "warning" : "error"}
              icon={estimate ? Clock : undefined}
              title={estimate ? "Couldn't load the latest rate." : "Couldn't load exchange rates."}
              className={cn("mb-0", estimate && "bg-card")}
            >
              {estimate
                ? `This estimate uses the last rate loaded on this device, on ${formatDay(estimate.at)}.`
                : `There is no earlier ${from} to ${to} rate to use. Check your connection and try again.`}
              <Button
                type="button"
                variant={estimate ? "soft" : "white"}
                className="mt-3 flex"
                disabled={retrying && isFetching}
                onClick={() => void retry()}
              >
                {retrying && isFetching ? "Trying again…" : "Try again"}
              </Button>
            </Notice>
          )}
        </div>
      </Card>

      <RecentConversions
        records={records}
        onRemove={removeRecord}
        onClear={clearRecords}
        onReuse={(r) => change(r.from, r.to, r.amount)}
      />
    </div>
  )
}
