"use client"

import { useEffect, useState, type MouseEvent } from "react"

import { GoogleIcon } from "@/components/GoogleIcon"
import { buttonVariants } from "@/components/ui/button"

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8090/api/v1"

export function LoginButton({ next }: { next?: string | null }) {
  const [busy, setBusy] = useState(false)

  // Usable again after the browser's Back or Stop button.
  useEffect(() => {
    if (!busy) return
    const reset = () => setBusy(false)
    const timer = setTimeout(reset, 8000)
    window.addEventListener("pageshow", reset)
    return () => {
      clearTimeout(timer)
      window.removeEventListener("pageshow", reset)
    }
  }, [busy])

  const onClick = (event: MouseEvent) => {
    if (busy) event.preventDefault()
    // A modified click opens a new tab; this page stays as it is.
    else if (!event.metaKey && !event.ctrlKey && !event.shiftKey) setBusy(true)
  }

  return (
    <a
      href={`${API_BASE}/auth/google${next ? `?next=${encodeURIComponent(next)}` : ""}`}
      onClick={onClick}
      aria-disabled={busy || undefined}
      className={buttonVariants({ size: "lg", className: "w-full" })}
    >
      <span className="grid size-7 place-items-center rounded-full bg-white">
        <GoogleIcon className="size-4.5" />
      </span>
      {busy ? "Signing you in…" : "Continue with Google"}
    </a>
  )
}
