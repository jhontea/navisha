"use client"

import dynamic from "next/dynamic"

import { Skeleton } from "@/components/ui/skeleton"

const CurrencyConverter = dynamic(
  () => import("./CurrencyConverter").then((module) => module.CurrencyConverter),
  {
    ssr: false,
    loading: () => (
      <div
        role="status"
        aria-label="Loading currency converter"
        className="grid gap-4 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] md:gap-6"
      >
        <Skeleton className="h-89 rounded-xl md:h-93" />
        <Skeleton className="h-28 rounded-xl" />
      </div>
    ),
  },
)

export function LazyCurrencyConverter() {
  return <CurrencyConverter />
}
