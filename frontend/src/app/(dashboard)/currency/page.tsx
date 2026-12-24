import type { Metadata } from "next"

import { PageHeader } from "@/components/PageHeader"
import { LazyCurrencyConverter } from "@/features/currency/components/LazyCurrencyConverter"

export const metadata: Metadata = { title: "Currency converter" }

export default function CurrencyPage() {
  return (
    <main className="mx-auto w-full max-w-max-width px-edge pt-4 md:pt-10">
      <PageHeader title="Currency converter" className="mb-4 md:mb-6" />
      <LazyCurrencyConverter />
    </main>
  )
}
