"use client"

import { Copy } from "lucide-react"

import { Button } from "@/components/ui/button"
import { toast } from "@/lib/toast"
import { cn } from "@/lib/utils"

/** A booking code; pressing it copies it. */
export function CopyCode({
  code,
  name,
  variant = "ghost",
  className,
}: {
  code: string
  /** What the code is: "Booking code", "Confirmation number". */
  name: string
  variant?: "ghost" | "deep"
  className?: string
}) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      toast(`${name} copied.`)
    } catch {
      toast(`Couldn’t copy. ${name}: ${code}`, "error")
    }
  }
  return (
    <Button
      variant={variant}
      onClick={() => void copy()}
      aria-label={`Copy ${name.toLowerCase()} ${code}`}
      className={cn("h-auto min-h-11 rounded-xl min-w-0 justify-between py-2 text-left text-base tracking-wider whitespace-normal wrap-anywhere", className)}
    >
      {code}
      <Copy aria-hidden="true" />
    </Button>
  )
}
