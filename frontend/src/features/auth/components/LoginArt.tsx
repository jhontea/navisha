"use client"

import { useLayoutEffect } from "react"

import { CalendarArt, FoldedMapArt } from "@/components/illustrations/LoginArt"
import { pickLoginArt } from "../lib/loginArt"

/**
 * Both drawings are in the HTML and `<html data-login-art>` hides one, so nothing shifts and
 * the server markup matches. Fills its positioned parent.
 */
export function LoginArt({ script }: { script: string }) {
  // The inline script covers a page load; React does not run it after an in-app navigation.
  useLayoutEffect(() => {
    const { dataset } = document.documentElement
    if (!dataset.loginArt) pickLoginArt()
    return () => {
      delete dataset.loginArt
    }
  }, [])

  return (
    <>
      {/* The browser render marks it as plain text: React warns about a script it would not run. */}
      <script
        type={typeof window === "undefined" ? undefined : "text/plain"}
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: script }}
      />
      <CalendarArt className="absolute inset-0 size-full in-data-[login-art=map]:hidden" />
      <FoldedMapArt className="absolute inset-0 hidden size-full in-data-[login-art=map]:block" />
    </>
  )
}
