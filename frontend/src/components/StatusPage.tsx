import Link from "next/link"

import { BrandLogo } from "./BrandLogo"
import { EmptyState } from "./EmptyState"
import { Sticker, type StickerName } from "./Sticker"
import { Card } from "./ui/card"

/** A whole page with one message, e.g. page not found or an unexpected error. */
export function StatusPage({
  title,
  description,
  action,
  sticker = "pin",
}: {
  title: string
  description: string
  action: React.ReactNode
  sticker?: StickerName
}) {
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
            illustration={<Sticker name={sticker} className="size-16 md:size-16" />}
            title={title}
            description={description}
            action={action}
          />
        </Card>
      </main>
    </div>
  )
}
