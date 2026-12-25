import { WifiOff } from "lucide-react"

import { LoadError } from "@/components/LoadError"
import { Notice } from "@/components/Notice"
import type { DayLoadFailure } from "../lib/timeline"

/** Says part of a day did not load; `partial` when some of its plans are on screen. */
export function DayLoadNotice({
  failure,
  partial,
  onRetry,
}: {
  failure: Exclude<DayLoadFailure, null>
  partial: boolean
  onRetry: () => void
}) {
  if (failure === "offline") {
    return (
      <Notice
        tone="warning"
        icon={WifiOff}
        title={partial ? "Some plans for this day aren’t saved on this device" : "This day isn’t saved on this device"}
        className="mb-0"
      >
        {partial ? "Connect to the internet to see the rest." : "Connect to the internet to see its plans."}
      </Notice>
    )
  }
  // A retry with no data goes back to loading (skeleton), so "Trying again…" never shows here.
  return (
    <LoadError
      title={partial ? "Couldn’t load all the plans for this day" : "Couldn’t load the plans for this day"}
      retrying={false}
      onRetry={onRetry}
    />
  )
}
