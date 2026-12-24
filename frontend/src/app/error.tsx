"use client"

import { useEffect } from "react"

import { ErrorPage } from "@/components/ErrorPage"
import { reportError } from "@/lib/errorReporting"

/** Pages outside the signed-in layouts (landing, login, share); those layouts have their own ErrorBoundary. */
export default function AppError({ error }: { error: Error }) {
  useEffect(() => reportError(error), [error])
  return <ErrorPage />
}
