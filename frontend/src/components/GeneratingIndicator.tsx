"use client"

import { useEffect, useState } from "react"
import { Sparkles } from "lucide-react"

interface GeneratingIndicatorProps {
  helperText: string
  messages: string[]
  rotateIntervalMs: number
}

export function GeneratingIndicator({ helperText, messages, rotateIntervalMs }: GeneratingIndicatorProps) {
  const [index, setIndex] = useState(0)

  useEffect(() => {
    const id = setInterval(() => setIndex((prev) => (prev + 1) % messages.length), rotateIntervalMs)
    return () => clearInterval(id)
  }, [messages.length, rotateIntervalMs])

  const message = messages[index % messages.length]

  return (
    <div
      className="flex flex-col items-center justify-center gap-3 py-4 text-center"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="relative flex h-12 w-12 items-center justify-center">
        <span className="absolute inset-0 animate-ping rounded-full bg-primary/20" />
        <span className="relative flex h-12 w-12 items-center justify-center rounded-full bg-primary-soft">
          <Sparkles className="h-6 w-6 animate-pulse text-primary" />
        </span>
      </div>
      <p
        key={message}
        className="animate-in fade-in slide-in-from-bottom-1 text-sm font-medium text-foreground duration-500"
      >
        {message}
      </p>
      <p className="text-xs text-muted-foreground">{helperText}</p>
    </div>
  )
}
