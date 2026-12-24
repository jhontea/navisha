"use client"

import { useState } from "react"

import { SelectableRow } from "@/components/SelectableRow"
import { Sticker, type StickerName } from "@/components/Sticker"
import { buttonVariants } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { getCategoryColor } from "@/features/expense/categoryColors"
import { BudgetMeter } from "@/features/expense/components/BudgetMeter"
import { cn } from "@/lib/utils"
import { SessionCta } from "./SessionCta"

const STOPS: { time: string; title: string; place: string; note?: string; sticker: StickerName }[] = [
  {
    time: "10:00",
    title: "Tegallalang rice terraces",
    place: "Tegallalang",
    note: "Go early, it gets hot by noon.",
    sticker: "park",
  },
  { time: "13:00", title: "Lunch in Ubud", place: "Ubud", sticker: "food" },
  { time: "15:00", title: "Saraswati Temple", place: "Ubud", sticker: "temple" },
]

const BUDGET = 5_000_000
const SPENT = { accommodation: 1_400_000, transport: 1_800_000 }
const rupiah = (amount: number) => `Rp${amount.toLocaleString("en-US")}`

const META = "text-xs text-muted-foreground md:text-sm"

/** Sample draft, day plan and budget. Ticking a stop in the draft adds it to the plan beside it. */
export function HowItWorks() {
  const [kept, setKept] = useState(["10:00", "13:00"])
  const plan = STOPS.filter((stop) => kept.includes(stop.time))

  return (
    <section
      id="how-it-works"
      aria-labelledby="how-heading"
      className="grid scroll-mt-4 justify-items-start gap-6 py-12"
    >
      <h2 id="how-heading" className="text-2xl font-extrabold md:text-4xl">
        How it works
      </h2>
      <ol className="grid w-full gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] md:grid-rows-[auto_1fr] md:gap-x-12">
        <Card render={<li />} className="landing-reveal self-start md:row-span-2">
          <h3 className="text-xl font-extrabold">Ask AI for a draft, keep the stops you like</h3>
          <p className={META}>Bali Weekend, Day 2</p>
          {/* The rows bring their own 12px padding; pull it out so the content lines up with the title. */}
          <ul className="-mx-3 -mb-3 md:mt-2">
            {STOPS.map(({ time, title, place, note, sticker }) => {
              const selected = kept.includes(time)
              return (
                <li key={time}>
                  <SelectableRow
                    selected={selected}
                    onToggle={() => setKept((now) => (now.includes(time) ? now.filter((k) => k !== time) : [...now, time]))}
                  >
                    <Sticker name={sticker} className={cn(!selected && "opacity-45 grayscale")} />
                    <span className="min-w-0">
                      <span className={cn("block text-sm leading-6 font-extrabold", selected && "text-primary")}>{time}</span>
                      <span className="block text-base leading-tight font-extrabold">{title}</span>
                      <span className={cn("block", META)}>{place}</span>
                      {note && <span className={cn("block", META)}>{note}</span>}
                    </span>
                  </SelectableRow>
                </li>
              )
            })}
          </ul>
        </Card>

        <li className="landing-reveal grid min-w-0 content-start gap-3 md:[--i:1]">
          <div>
            <h3 className="text-xl font-extrabold">They become your plan for the day</h3>
            <p className={META}>Mon 15 Feb</p>
          </div>
          <div aria-live="polite">
            {plan.length === 0 && <p className="text-sm">No plans yet</p>}
            <ul className="grid gap-2">
              {plan.map(({ time, title, place, sticker }) => (
                <li
                  key={time}
                  className="grid grid-cols-[2.5rem_auto_minmax(0,1fr)] items-center gap-2 rounded-xl bg-card py-2 pr-1 pl-3 text-sm md:grid-cols-[3rem_auto_minmax(0,1fr)] md:gap-4 md:py-3 md:pr-3 md:pl-6"
                >
                  <span className="font-extrabold">{time}</span>
                  <Sticker name={sticker} />
                  <div className="min-w-0">
                    <h4 className="leading-[1.15] font-bold tracking-[-.02em] md:text-base md:leading-[1.15]">{title}</h4>
                    <p className={META}>{place}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </li>

        <li className="landing-reveal grid min-w-0 content-start gap-3 md:[--i:1]">
          <h3 className="text-xl font-extrabold">Every expense comes off the trip budget</h3>
          <Card className="bg-primary-soft">
            <p className={META}>Budget left</p>
            <p className="text-2xl leading-tight font-extrabold tracking-normal">
              {rupiah(BUDGET - SPENT.accommodation - SPENT.transport)}
            </p>
            <BudgetMeter label="Sample budget spent" budget={BUDGET} byCategory={SPENT} className="my-3 h-4 bg-card" />
            <ul className="grid gap-1 text-sm">
              {Object.entries(SPENT).map(([key, amount]) => (
                <li key={key} className="flex items-center gap-2">
                  <span className={cn("size-2.5 shrink-0 rounded-full", getCategoryColor(key).bar)} />
                  <span className="flex-1">{getCategoryColor(key).label}</span>
                  <b className="font-extrabold">{rupiah(amount)}</b>
                </li>
              ))}
            </ul>
          </Card>
        </li>
      </ol>
      <SessionCta className={buttonVariants({ size: "lg" })}>Plan your first trip</SessionCta>
    </section>
  )
}
