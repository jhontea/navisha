"use client"
// ══════════════════════════════════════════════════════════════════════════════
// AI Generate Trip Page — Critical Patterns (DO NOT REGRESS)
// ══════════════════════════════════════════════════════════════════════════════
//
// 1. Generation is a background job (useGenerateJob): start returns at once and
//    the hook polls until done. The user may leave and come back; the hook
//    resumes the latest job. NEVER await a long request in a click handler.
//
// 2. Double guard: submittedRef + result !== null
//    Prevents concurrent calls AND re-generation after success.
//
// 3. Hide, don't unmount: the form stays mounted (hidden) while the plan is made,
//    so a failure gives every answer back.
//
// 4. useCallback on handleGenerate + handleCreate: stable references prevent
//    unnecessary child re-renders and callback identity changes.
//
// See: /memories/navisha-frontend-patterns.md

import { Suspense, useState, useEffect, useRef, useCallback, useMemo, useTransition } from "react"
import { startRouteProgress } from "@/lib/routeProgress"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { LocationProviderBoundary } from "@/features/location/components/LocationProviderBoundary"
import { DraftPreview } from "@/features/trip/components/DraftPreview"
import { PLAN_FORM_ID, PlanForm } from "@/features/trip/components/PlanForm"
import { PlanWaiting } from "@/features/trip/components/PlanWaiting"
import { useCreateTripFromDraft, useAutogenQuota } from "@/features/trip/hooks/useTrips"
import { useGenerateJob } from "@/features/trip/hooks/useGenerateJob"
import { ignoreJob, jobToResponse, loadSnapshot, snapshotFromInput } from "@/features/trip/lib/generateJob"
import { resolveDraftLocations } from "@/features/trip/lib/resolveDraftLocations"
import { flagFarFromVenue, type VenueAnchor } from "@/features/trip/lib/venueRadius"
import { resolveDestinationMeta } from "@/features/trip/lib/resolveDestinationMeta"
import { getDefaultTripCover } from "@/features/trip/lib/cover"
import { curateDraft } from "@/features/trip/lib/draftBookings"
import { Clock } from "lucide-react"
import { Notice } from "@/components/Notice"
import { PageHeader } from "@/components/PageHeader"
import { Button, buttonVariants } from "@/components/ui/button"
import { MAX_DAYS, MAX_DESTINATION } from "@/features/trip/lib/tripDetails"
import { formatWIB } from "@/lib/calendar"
import type { GenerateTripInput, GenerateTripResponse } from "@/features/trip/types"
import { ApiError, isOfflineError } from "@/lib/api"
import { toast } from "@/lib/toast"
import { QuotaBadge } from "@/components/QuotaBadge"

/** Takes focus when the wait, the result or a failure replaces what was on screen. */
const FOCUS_ID = "plan-focus"

export function GenerateTripScreen() {
  return (
    <Suspense fallback={<GenerateTripPageFallback />}>
      <GenerateTripPageContent />
    </Suspense>
  )
}

function GenerateTripPageContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const initialValues = useMemo<Partial<GenerateTripInput>>(() => ({
    destination: searchParams.get("destination")?.slice(0, MAX_DESTINATION) ?? "",
    start_date: searchParams.get("start_date") ?? "",
    end_date: searchParams.get("end_date") ?? "",
    base_currency: searchParams.get("base_currency") ?? "IDR",
  }), [searchParams])

  const [formError, setFormError] = useState<string | null>(null)
  // What was sent, for the wait and for creating the trip.
  const [typed, setTyped] = useState<GenerateTripInput | null>(null)
  const [resolving, setResolving] = useState(false)

  const generate = useGenerateJob()
  const create = useCreateTripFromDraft()
  const quota = useAutogenQuota()
  // Stays true until the new trip page renders, so "Create trip" cannot save a second copy meanwhile.
  const [isNavigating, startTransition] = useTransition()

  // Prevent concurrent generate calls AND re-generation after success.
  const submittedRef = useRef(false) // true from the click until that generation stops running

  // Stable refs so useCallback doesn't depend on hook objects.
  const startRef = useRef(generate.start)
  const quotaRef = useRef(quota)
  useEffect(() => { startRef.current = generate.start }, [generate.start])
  useEffect(() => { quotaRef.current = quota }, [quota])

  const dismissRef = useRef(generate.dismiss)
  useEffect(() => { dismissRef.current = generate.dismiss }, [generate.dismiss])
  useEffect(() => {
    // Also after a start that failed offline, which reports no error of its own.
    if (!generate.running) submittedRef.current = false
  }, [generate.running])

  // A new key mounts an empty form.
  const [formKey, setFormKey] = useState(0)
  const startOver = useCallback(() => {
    dismissRef.current()
    setFormError(null)
    setFormKey((k) => k + 1)
    requestAnimationFrame(() => document.getElementById("plan-destination")?.focus())
  }, [])

  // A finished job (also one resumed after leaving the page) is the draft to review.
  const { job } = generate
  const result: GenerateTripResponse | null = useMemo(() => jobToResponse(job), [job])
  // After coming back, the form input is gone; the job's snapshot has what the
  // create step needs (destination for geocoding, event venue for the radius flag).
  const jobId = job?.job_id
  const snapshot = useMemo(() => (jobId ? loadSnapshot(jobId) : null), [jobId])
  const destination = snapshot?.destination ?? typed?.destination ?? ""
  // The event venue, when picked with coordinates: places pinned far from it
  // while the trip stays there are flagged for review.
  const typedVenue = useMemo<VenueAnchor | null>(() => (typed ? snapshotFromInput(typed).venue : null), [typed])
  const venue = snapshot ? snapshot.venue : typedVenue
  const jobStatus = job?.status
  useEffect(() => {
    if (jobStatus === "done") quotaRef.current.refetch()
  }, [jobStatus])

  const resultRef = useRef(result)
  useEffect(() => { resultRef.current = result }, [result])

  const handleGenerate = useCallback((input: GenerateTripInput) => {
    // Triple guard — prevents any possibility of double-submit
    if (submittedRef.current) return
    if (resultRef.current !== null) return

    submittedRef.current = true
    setTyped(input)
    // A failed job from before must not come back.
    dismissRef.current()
    startRef.current(input)
  }, []) // stable — no deps that change on re-render

  const handleCreate = useCallback(async (selectedKeys: Set<string>) => {
    if (!result) return
    setFormError(null)
    try {
      setResolving(true)
      // Filter the AI draft to only the user's selected places before
      // resolving/creating. Days are preserved (contiguity required) but
      // may end up empty if the user deselected everything in a day.
      const curatedDraft = curateDraft(result.draft, selectedKeys)
      // The AI's destination is already a clean place name ("Makkah & Madinah,
      // Saudi Arabia"); the typed text ("Umroh") can geocode to a street.
      const tripDestination = result.draft.destination?.trim() || destination
      let draft = curatedDraft
      let description = tripDestination
      try {
        draft = flagFarFromVenue(await resolveDraftLocations(curatedDraft, tripDestination), venue)
        if (!result.draft.destination?.trim()) {
          const meta = await resolveDestinationMeta(destination)
          if (meta) description = meta.description
        }
      } catch {
        // Ignore resolution failures — fall back to the unresolved draft.
      } finally {
        setResolving(false)
      }

      const { trip_id } = await create.mutateAsync({
        start_date: result.start_date,
        end_date: result.end_date,
        draft,
        cover_image_url: getDefaultTripCover(tripDestination),
        description,
      })
      // This draft is used; do not offer it again on the next visit. Only storage:
      // the review screen stays up until the route changes (no empty form flash).
      if (job) ignoreJob(job.job_id)
      toast("Trip created.")
      startRouteProgress()
      startTransition(() => router.push(`/trips/${trip_id}`))
    } catch (err) {
      setResolving(false)
      if (isOfflineError(err)) return
      setFormError(
        err instanceof ApiError ? err.message : "Couldn't create the trip. Nothing was saved, so try again.",
      )
    }
  }, [result, destination, venue, create, router, job])

  const savingLabel = resolving ? "Finding the places…" : create.isPending || isNavigating ? "Creating the trip…" : null

  // Warn before leaving while the trip is being saved (generation keeps running without us).
  const busy = create.isPending || resolving // not isNavigating: the trip is saved, a hard-nav fallback must not prompt
  useEffect(() => {
    if (!busy) return
    const handler = (e: BeforeUnloadEvent) => { e.preventDefault() }
    window.addEventListener("beforeunload", handler)
    return () => window.removeEventListener("beforeunload", handler)
  }, [busy])

  const view = result ? "result" : generate.running ? "wait" : generate.error ? "failed" : "form"
  useEffect(() => {
    if (view === "form") return
    window.scrollTo(0, 0)
    document.getElementById(FOCUS_ID)?.focus({ preventScroll: true })
  }, [view])

  const uses = quota.data
  const limitReached = Boolean(uses && !uses.disabled && uses.limit > 0 && uses.remaining <= 0)

  return (
    <LocationProviderBoundary>
      <main className="mx-auto w-full max-w-max-width px-edge pt-4 md:pt-6">
        {view === "wait" && (
          <PlanWaiting
            headingId={FOCUS_ID}
            destination={destination}
            startDate={job?.start_date ?? typed?.start_date ?? ""}
            endDate={job?.end_date ?? typed?.end_date ?? ""}
            startedAt={job?.created_at}
          />
        )}

        {result ? (
          <DraftPreview
            key={jobId}
            draft={result.draft}
            startDate={result.start_date}
            endDate={result.end_date}
            headingId={FOCUS_ID}
            savingLabel={savingLabel}
            error={formError}
            onCreate={handleCreate}
            onStartOver={startOver}
          />
        ) : (
          <div hidden={view === "wait"}>
            <div className="mb-4 flex flex-col items-start gap-3 md:mb-6 md:flex-row md:items-end md:justify-between">
              <PageHeader
                title="Plan a trip with AI"
                description={`Get a draft for up to ${MAX_DAYS} days, then keep what you like.`}
                className="mb-0"
              />
              <QuotaBadge className="shrink-0 rounded-full bg-card px-3 py-1 font-extrabold text-primary-soft-foreground md:text-xs" />
            </div>

            {generate.error && (
              <div id={FOCUS_ID} tabIndex={-1} className="outline-hidden">
                <Notice tone="error" title={generate.error.title}>
                  {generate.error.message}
                  <Button type="submit" form={PLAN_FORM_ID} variant="white" className="mt-3 flex" disabled={limitReached}>
                    Try again
                  </Button>
                </Notice>
              </div>
            )}
            {limitReached && uses && (
              <Notice tone="warning" icon={Clock} title="Daily AI limit reached">
                The limit resets at {formatWIB(uses.resets_at)} WIB. You can still start a trip from scratch.
                <Link href="/trips/new" className={buttonVariants({ variant: "white", className: "mt-3 flex w-fit" })}>
                  Start from scratch
                </Link>
              </Notice>
            )}

            <PlanForm
              key={formKey}
              initialValues={formKey === 0 ? initialValues : undefined}
              limitReached={limitReached}
              onSubmit={handleGenerate}
              onStartOver={startOver}
            />
          </div>
        )}
      </main>
    </LocationProviderBoundary>
  )
}

function GenerateTripPageFallback() {
  return (
    <div className="mx-auto w-full max-w-max-width px-edge pt-4 *:animate-pulse *:bg-skeleton md:pt-6" aria-hidden="true">
      <div className="h-8 w-56 rounded-lg" />
      <div className="mt-6 h-72 rounded-xl" />
    </div>
  )
}
