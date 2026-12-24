"use client"

import { useState } from "react"

import { TripMapArt } from "@/components/illustrations/TripMapArt"
import { SegmentedControl } from "@/components/SegmentedControl"
import { Sticker, type StickerName } from "@/components/Sticker"
import { Progress } from "@/components/ui/progress"
import { cn } from "@/lib/utils"

// Where each stop's label ends, on top of its dot in TripMapArt.
const STOPS: { time: string; sticker: StickerName; className: string }[] = [
  { time: "08:00", sticker: "cafe", className: "left-[18.8%] top-[41.9%]" },
  { time: "10:00", sticker: "park", className: "left-[47.1%] top-[69.8%]" },
  { time: "13:00", sticker: "food", className: "left-[78%] top-[40.2%]" },
]

const VIEWS = [
  { value: "itinerary" as const, label: "Itinerary" },
  { value: "bookings" as const, label: "Bookings" },
  { value: "budget" as const, label: "Budget" },
]

/** Made-up trip in the hero: a drawn map and three small views of the same trip. */
export function SampleTrip() {
  const [view, setView] = useState<(typeof VIEWS)[number]["value"]>("itinerary")

  return (
    <section
      id="features"
      aria-labelledby="sample-heading"
      className="landing-hero-demo mx-auto w-full max-w-140 scroll-mt-4 overflow-hidden rounded-3xl bg-card shadow-card"
    >
      <div className="relative" aria-hidden="true">
        <TripMapArt className="block w-full" />
        {STOPS.map(({ time, sticker, className }) => (
          <div
            key={time}
            className={cn(
              "absolute grid min-w-11 -translate-x-1/2 -translate-y-full justify-items-center text-xs font-extrabold whitespace-nowrap md:text-sm",
              className,
            )}
          >
            <Sticker name={sticker} />
            <span className="relative flex min-h-7 items-center rounded-full bg-card px-3 shadow-overlay">{time}</span>
          </div>
        ))}
      </div>

      <div className="relative -mt-8 rounded-t-3xl bg-card p-pad">
        <div className="flex items-center justify-between gap-3">
          <h2 id="sample-heading" className="text-xl font-extrabold md:text-2xl">
            Bali <span className="font-bold text-muted-foreground">Weekend</span>
          </h2>
          <span className="text-xs text-muted-foreground md:text-sm">14–16 Feb 2027 · Sample</span>
        </div>
        <SegmentedControl aria-label="Sample trip" options={VIEWS} value={view} onChange={setView} className="mt-3" />
        <div className="mt-2 flex min-h-22 items-center gap-3">
          {view === "itinerary" && <Fact sticker="park" meta="Day 2 · 10:00" title="Tegallalang rice terraces" />}
          {view === "bookings" && <Fact sticker="hotel" meta="14–16 Feb · 2 nights" title="Beach hotel in Sanur" />}
          {view === "budget" && (
            <div className="min-w-0 flex-1">
              <Fact meta="Budget left" title="Rp1,800,000" />
              <p className="text-xs text-muted-foreground md:text-sm">Rp3,200,000 of Rp5,000,000 spent</p>
              <Progress value={64} label="Sample budget spent" className="mt-2" />
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

function Fact({ sticker, meta, title }: { sticker?: StickerName; meta: string; title: string }) {
  return (
    <>
      {sticker && <Sticker name={sticker} />}
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground md:text-sm">{meta}</p>
        <p className="text-xl leading-[1.4] font-extrabold tracking-normal">{title}</p>
      </div>
    </>
  )
}
