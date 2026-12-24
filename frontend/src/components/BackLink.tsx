import Link from "next/link"
import { ChevronLeft } from "lucide-react"

import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/** Back-navigation link shown above a page title. */
export function BackLink({
  href,
  label = "Back to Home",
  className,
}: {
  href: string
  label?: string
  className?: string
}) {
  return (
    <Link href={href} className={cn(buttonVariants({ variant: "white" }), className)}>
      <ChevronLeft aria-hidden="true" />
      {label}
    </Link>
  )
}
