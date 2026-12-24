"use client"

import { Moon, Sun } from "lucide-react"

import { SegmentedControl } from "@/components/SegmentedControl"
import { applyTheme } from "@/lib/theme"
import { useTheme } from "@/lib/useTheme"

const OPTIONS = [
  { value: "light" as const, label: "Light", icon: Sun },
  { value: "dark" as const, label: "Dark", icon: Moon },
]

/** Light / Dark switch. Light is the default; the choice is remembered in a cookie. */
export function ThemeToggle({ className }: { className?: string }) {
  const theme = useTheme()

  return (
    <SegmentedControl
      aria-label="Theme"
      options={OPTIONS}
      value={theme}
      onChange={(next) => applyTheme(next)}
      className={className}
    />
  )
}
