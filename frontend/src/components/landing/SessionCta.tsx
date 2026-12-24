"use client"

import Link from "next/link"
import type { ComponentProps } from "react"

import { useLandingSignedIn } from "./session"

/**
 * Landing call to action: "Go to my trips" for a signed-in visitor, otherwise a link to
 * the sign-in page with `children` as its label.
 */
export function SessionCta({ children, ...props }: Omit<ComponentProps<typeof Link>, "href" | "prefetch">) {
  const signedIn = useLandingSignedIn()

  return (
    <Link href={signedIn ? "/trips" : "/login"} prefetch={false} {...props}>
      {signedIn ? "Go to my trips" : children}
    </Link>
  )
}
