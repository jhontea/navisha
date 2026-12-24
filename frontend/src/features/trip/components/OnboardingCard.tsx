import Link from "next/link"

import { EmptyState } from "@/components/EmptyState"
import { Sticker } from "@/components/Sticker"
import { buttonVariants } from "@/components/ui/button"
import { Card } from "@/components/ui/card"

/** First-run state on the Trips page: the two ways to start a trip. */
export function OnboardingCard() {
  return (
    <Card>
      <EmptyState
        titleAs="h1"
        illustration={<Sticker name="flight" className="size-16 md:size-16" />}
        title="Plan your first trip"
        description="Plan each day, see it on a map, and track spending in your currency."
        action={
          <div className="flex flex-col items-center gap-2">
            <Link href="/trips/generate" className={buttonVariants()}>
              Generate with AI
            </Link>
            <Link href="/trips/new" className={buttonVariants({ variant: "ghost" })}>
              Start from scratch
            </Link>
          </div>
        }
      />
    </Card>
  )
}
