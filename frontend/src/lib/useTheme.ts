"use client"

import { useSyncExternalStore } from "react"

import { readTheme, type Theme } from "./theme"

/** The theme lives on `<html class="dark">`; watch that attribute for changes. */
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] })
  return () => observer.disconnect()
}

/** The theme on screen, for the few things CSS cannot switch (a map's own colours). */
export function useTheme(): Theme {
  return useSyncExternalStore<Theme>(subscribe, readTheme, () => "light")
}
