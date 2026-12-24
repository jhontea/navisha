import type { Metadata } from "next"
import Link from "next/link"

import { StatusPage } from "@/components/StatusPage"
import { buttonVariants } from "@/components/ui/button"

export const metadata: Metadata = { title: "Page not found" }

export default function NotFound() {
  return (
    <StatusPage
      title="Page not found"
      description="The link may be wrong, or the page may have moved."
      action={
        <Link href="/trips" className={buttonVariants()}>
          Go to Trips
        </Link>
      }
    />
  )
}
