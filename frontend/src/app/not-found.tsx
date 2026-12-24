import type { Metadata } from "next"
import Link from "next/link"

import { BrandLogo } from "@/components/BrandLogo"
import { EmptyState } from "@/components/EmptyState"
import { Sticker } from "@/components/Sticker"
import { buttonVariants } from "@/components/ui/button"
import { Card } from "@/components/ui/card"

export const metadata: Metadata = { title: "Page not found" }

export default function NotFound() {
  return (
    <div className="mx-auto min-h-screen max-w-max-width px-edge">
      <div className="flex min-h-17 items-center md:min-h-19">
        <Link href="/" className="flex min-h-11 items-center rounded-full" aria-label="Navisha home">
          <BrandLogo />
        </Link>
      </div>
      <main className="pb-8">
        <Card className="mx-auto mt-8 max-w-140">
          <EmptyState
            titleAs="h1"
            illustration={<Sticker name="pin" className="size-16 md:size-16" />}
            title="Page not found"
            description="The link may be wrong, or the page may have moved."
            action={
              <Link href="/trips" className={buttonVariants()}>
                Go to Trips
              </Link>
            }
          />
        </Card>
      </main>
    </div>
  )
}
