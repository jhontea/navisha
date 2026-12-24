import Link from "next/link"

import { buttonVariants } from "@/components/ui/button"

const LINKS = [
  { label: "Privacy", href: "/privacy" },
  { label: "Terms", href: "/terms" },
  { label: "Contact", href: "/contact" },
]

export function Footer() {
  return (
    <footer className="mx-auto flex w-full max-w-max-width flex-wrap items-center justify-center px-edge py-3 text-xs text-muted-foreground md:justify-between md:text-sm">
      <span>© {new Date().getFullYear()} Navisha</span>
      <div className="flex items-center gap-3">
        {LINKS.map(({ label, href }) => (
          <Link key={href} href={href} className={buttonVariants({ variant: "ghost" })}>
            {label}
          </Link>
        ))}
      </div>
    </footer>
  )
}
