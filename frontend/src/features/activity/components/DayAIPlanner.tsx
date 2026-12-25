"use client"

import { SelectableRow } from "@/components/SelectableRow"
import { Chip } from "@/components/Chip"
import { useState } from "react"
import { Loader2, Sparkles } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Sticker } from "@/components/Sticker"
import { panelActionsClass } from "@/components/ui/dialog"
import { NativeSelect } from "@/components/NativeSelect"
import { Textarea } from "@/components/ui/textarea"
import { GeneratingIndicator } from "@/components/GeneratingIndicator"
import { useSummaryLanguage } from "@/features/summary/hooks/useTripSummary"
import { tripApi } from "@/features/trip/api"
import type { ActivityDraft, DayPreview, TripDraft } from "@/features/trip/types"
import { resolveDraftLocations } from "@/features/trip/lib/resolveDraftLocations"
import { suggestionKey } from "@/features/trip/lib/suggestionKey"
import { isOfflineError } from "@/lib/api"
import { toast } from "@/lib/toast"
import { REVEAL_CLASS, revealDelay } from "@/lib/reveal"
import { useCreateActivitiesBatch } from "../hooks/useActivities"
import { activitySticker } from "../lib/activitySticker"
import type { CreateActivityInput } from "../types"

interface Props {
  tripId: string
  dayId: string
  date: string
  dayNumber: number
  destination?: string
  existingCount: number
  /** Cancelled, or the suggestions were added. */
  onClose: () => void
}

const DAY_GENERATION_MESSAGES = [
  "Reading your day…",
  "Finding open time slots…",
  "Matching places to your route…",
  "Balancing activities and breaks…",
  "Preparing your day plan…",
]

const DAY_INTENTS = [
  { id: "relaxed", label: "Relaxed pace", prompt: "Use a relaxed pace with enough breaks." },
  { id: "food", label: "More local food", prompt: "Include more authentic local food experiences." },
  { id: "indoor", label: "Mostly indoor", prompt: "Prefer mostly indoor activities." },
  { id: "budget", label: "Budget-friendly", prompt: "Prioritize budget-friendly places and activities." },
  { id: "family", label: "Family-friendly", prompt: "Keep the plan family-friendly." },
  { id: "less-travel", label: "Less travel", prompt: "Minimize travel time between activities." },
] as const

const MAX_DAY_INSTRUCTION_LENGTH = 500

function intentInstruction(selected: Set<string>) {
  return DAY_INTENTS
    .filter((intent) => selected.has(intent.id))
    .map((intent) => intent.prompt)
    .join(" ")
}

export function DayAIPlanner({
  tripId,
  dayId,
  date,
  dayNumber,
  destination = "",
  existingCount,
  onClose,
}: Props) {
  const createBatch = useCreateActivitiesBatch(dayId, tripId)
  // Shared with the Summary language pick, remembered by this browser.
  const [language, setLanguage] = useSummaryLanguage()
  const [instruction, setInstruction] = useState("")
  const [selectedIntents, setSelectedIntents] = useState<Set<string>>(new Set())
  const [preview, setPreview] = useState<DayPreview | null>(null)
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set())
  const [isGenerating, setIsGenerating] = useState(false)
  const [isApplying, setIsApplying] = useState(false)
  const selectedActivities = preview?.activities.filter((activity) =>
    selectedKeys.has(suggestionKey(activity)),
  ) ?? []
  const allSelected = Boolean(
    preview?.activities.length && selectedActivities.length === preview.activities.length,
  )
  const selectedIntentInstruction = intentInstruction(selectedIntents)
  const customInstructionLimit = Math.max(
    0,
    MAX_DAY_INSTRUCTION_LENGTH - selectedIntentInstruction.length - (selectedIntentInstruction ? 1 : 0),
  )
  const hasPlanningInput = selectedIntents.size > 0 || instruction.trim().length > 0

  const generate = async () => {
    if (!hasPlanningInput) return
    setIsGenerating(true)
    try {
      const customInstruction = instruction.trim().slice(0, customInstructionLimit)
      const combinedInstruction = [
        selectedIntentInstruction,
        ...(customInstruction ? [customInstruction] : []),
      ].filter(Boolean).join(" ")
      const nextPreview = await tripApi.generateDayPreview(tripId, dayId, combinedInstruction, language)
      setPreview(nextPreview)
      setSelectedKeys(new Set(nextPreview.activities.map(suggestionKey)))
    } catch (error) {
      if (!isOfflineError(error)) toast(error instanceof Error ? error.message : "Couldn't generate suggestions for this day. Try again.", "error")
    } finally {
      setIsGenerating(false)
    }
  }

  const apply = async () => {
    if (!preview || selectedActivities.length === 0) return
    setIsApplying(true)
    try {
      const wrapper: TripDraft = {
        title: "Day preview",
        destination,
        total_days: 1,
        travel_style: "",
        summary: "",
        base_currency: "",
        budget: 0,
        tips: [],
        days: [{ day_number: dayNumber, date, theme: preview.theme, activities: selectedActivities }],
      }
      const resolved = await resolveDraftLocations(wrapper, destination)
      const items: CreateActivityInput[] = resolved.days[0].activities.map((suggestion) => ({
        type: "location",
        title: suggestion.title,
        start_time: suggestion.start_time,
        end_time: suggestion.end_time,
        payload: {
          location_name: suggestion.location_name || suggestion.title,
          address: suggestion.address,
          lat: suggestion.lat,
          lng: suggestion.lng,
          google_place_id: suggestion.google_place_id,
          notes: suggestion.notes,
          location_verification: suggestion.location_verification ?? "needs_review",
          location_confidence: suggestion.location_confidence ?? null,
          place_kind: suggestion.place_kind,
          image_urls: [],
        },
      }))
      const needsReview = resolved.days[0].activities.filter((s) => s.location_verification === "needs_review").length

      // All-or-nothing: on failure nothing was saved and the planner stays open to retry.
      try {
        await createBatch.mutateAsync(items)
      } catch (error) {
        if (!isOfflineError(error)) toast(error instanceof Error ? error.message : "Couldn't add the suggestions. Nothing was saved. Try again.", "error")
        return
      }

      const added = items.length
      toast(
        needsReview > 0
          ? `${added} suggestions added. ${needsReview} location${needsReview === 1 ? "" : "s"} need review.`
          : `${added} AI suggestion${added === 1 ? "" : "s"} added to Day ${dayNumber}.`,
      )
      onClose()
    } finally {
      setIsApplying(false)
    }
  }

  const toggleSuggestion = (activity: ActivityDraft) => {
    const key = suggestionKey(activity)
    setSelectedKeys((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const toggleAllSuggestions = () => {
    if (!preview) return
    setSelectedKeys(
      allSelected ? new Set() : new Set(preview.activities.map(suggestionKey)),
    )
  }

  const toggleIntent = (intentID: string) => {
    const next = new Set(selectedIntents)
    if (next.has(intentID)) next.delete(intentID)
    else next.add(intentID)
    const nextIntentInstruction = intentInstruction(next)
    const nextCustomLimit = Math.max(
      0,
      MAX_DAY_INSTRUCTION_LENGTH - nextIntentInstruction.length - (nextIntentInstruction ? 1 : 0),
    )
    setSelectedIntents(next)
    setInstruction((value) => value.slice(0, nextCustomLimit))
  }

  return (
    <section className="flex flex-col gap-4" aria-label="AI day planner">
      {existingCount > 0 && (
        <p className="rounded-xl bg-primary-soft px-4 py-3 text-sm text-primary-soft-foreground">
          Your {existingCount} existing {existingCount === 1 ? "activity stays" : "activities stay"} unchanged.
        </p>
      )}

      {!preview ? (
        isGenerating ? (
          <GeneratingIndicator
            messages={DAY_GENERATION_MESSAGES}
            rotateIntervalMs={1800}
            helperText="Existing activities will stay unchanged."
          />
        ) : (
          <div className="flex flex-col gap-4">
            <div className="space-y-2">
              <p className="text-sm font-extrabold text-foreground">What should AI focus on?</p>
              <div className="flex flex-wrap gap-2" aria-label="AI planning preferences">
                {DAY_INTENTS.map((intent) => {
                  const selected = selectedIntents.has(intent.id)
                  return (
                    <Chip key={intent.id} pressed={selected} onClick={() => toggleIntent(intent.id)}>
                      {intent.label}
                    </Chip>
                  )
                })}
              </div>
            </div>
            <Textarea
              value={instruction}
              onChange={(event) => setInstruction(event.target.value.slice(0, customInstructionLimit))}
              maxLength={customInstructionLimit}
              placeholder="Add details, e.g. prioritize the Shibuya area…"
              aria-label="Additional AI planning details"
              rows={2}
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label htmlFor="day-plan-language" className="text-sm font-extrabold">
                Write it in
              </label>
              <NativeSelect
                id="day-plan-language"
                value={language}
                onChange={(e) => setLanguage(e.target.value === "en" ? "en" : "id")}
                className="w-auto"
              >
                <option value="id">Indonesian</option>
                <option value="en">English</option>
              </NativeSelect>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm text-muted-foreground tabular-nums">
                {hasPlanningInput
                  ? `${instruction.length}/${customInstructionLimit}`
                  : "Choose a focus or add your own instruction"}
              </span>
              <Button type="button" onClick={generate} disabled={!hasPlanningInput}>
                <Sparkles aria-hidden="true" />
                Generate plan
              </Button>
            </div>
          </div>
        )
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            {preview.theme ? (
              <p className="font-extrabold text-foreground">{preview.theme}</p>
            ) : (
              <span />
            )}
            <Button variant="ghost" onClick={toggleAllSuggestions} disabled={isApplying}>
              {allSelected ? "Clear all" : "Select all"}
            </Button>
          </div>
          <ul className="space-y-2">
            {preview.activities.map((activity, i) => (
              <li key={suggestionKey(activity)} className={REVEAL_CLASS} style={revealDelay(i)}>
                <SelectableRow
                  selected={selectedKeys.has(suggestionKey(activity))}
                  onToggle={() => toggleSuggestion(activity)}
                  disabled={isApplying}
                >
                  <Sticker name={activitySticker({ payload: activity })} className="md:size-8" />
                  <span className="min-w-0">
                    <span className="block text-sm font-extrabold text-foreground">{activity.title}</span>
                    <span className="block text-xs text-muted-foreground">{activity.start_time}–{activity.end_time} · {activity.location_name}</span>
                    {activity.notes && <span className="mt-1 block text-xs text-muted-foreground">{activity.notes}</span>}
                  </span>
                </SelectableRow>
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted-foreground">
            {selectedActivities.length} of {preview.activities.length} selected. Existing activities will not be changed.
          </p>
          <div className={panelActionsClass}>
            <Button type="button" variant="soft" onClick={onClose} disabled={isApplying}>
              Cancel
            </Button>
            <Button type="button" onClick={apply} disabled={isApplying || selectedActivities.length === 0}>
              {isApplying && <Loader2 className="animate-spin" aria-hidden="true" />}
              {isApplying
                ? "Adding…"
                : selectedActivities.length === 0
                  ? "Select at least one"
                  : `Add ${selectedActivities.length} to Day ${dayNumber}`}
            </Button>
          </div>
        </div>
      )}
    </section>
  )
}
