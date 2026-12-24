import type { ReactNode } from "react"
import Link from "next/link"

import { BrandLogo } from "@/components/BrandLogo"
import { buttonVariants } from "@/components/ui/button"
import { SessionCta } from "./SessionCta"

/** Top row of every public page: the logo, then whatever the page needs. */
export function PublicHeader({ children }: { children: ReactNode }) {
  return (
    <header className="mx-auto flex min-h-17 w-full max-w-max-width items-center justify-between gap-2 px-edge md:min-h-19 md:pb-3">
      <Link href="/" className="flex min-h-11 shrink-0 items-center rounded-full" aria-label="Navisha home">
        <BrandLogo />
      </Link>
      {children}
    </header>
  )
}

export function Navbar() {
  return (
    <PublicHeader>
      <nav className="hidden items-center gap-3 md:flex" aria-label="Main navigation">
        {/* "/#…", not "#…": Privacy, Terms and Contact use this header too. */}
        <Link href="/#features" className={buttonVariants({ variant: "ghost" })}>
          Features
        </Link>
        <Link href="/#how-it-works" className={buttonVariants({ variant: "ghost" })}>
          How it works
        </Link>
      </nav>
      <SessionCta className={buttonVariants({ variant: "white" })}>Sign in</SessionCta>
    </PublicHeader>
  )
}
