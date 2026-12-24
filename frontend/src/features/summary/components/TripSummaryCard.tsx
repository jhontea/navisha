"use client"

import { useEffect, useState } from "react"
import ReactMarkdown from "react-markdown"
import type { Components } from "react-markdown"
import remarkGfm from "remark-gfm"
import { ExternalLink, Loader2, MoreHorizontal, Sparkles, Square, Trash2 } from "lucide-react"

import { Button, buttonVariants } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { LoadError } from "@/components/LoadError"
import { Notice } from "@/components/Notice"
import { QuotaBadge } from "@/components/QuotaBadge"
import { isOfflineError } from "@/lib/api"
import { sanitizeText } from "@/lib/sanitize"
import { NativeSelect } from "@/components/NativeSelect"
import { useDeleteSummary, useGenerateSummary, useSummaryLanguage, useTripSummary } from "../hooks/useTripSummary"
import type { SummaryLanguage } from "../types"
import { TripSummarySkeleton } from "./SummarySkeleton"

// Markdown from the AI rendered with the app's type scale.
const markdownComponents: Components = {
  table: (props) => (
    <div className="my-4 overflow-x-auto rounded-lg border">
      <table className="min-w-full text-sm">{props.children}</table>
    </div>
  ),
  thead: (props) => <thead className="bg-muted">{props.children}</thead>,
  th: (props) => <th className="px-3 py-2 text-left font-extrabold text-foreground">{props.children}</th>,
  td: (props) => <td className="border-t px-3 py-2 text-foreground tabular-nums">{props.children}</td>,
  a: (props) => (
    <a
      href={props.href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-0.5 text-primary underline underline-offset-2 hover:text-primary/80"
    >
      {props.children}
      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
    </a>
  ),
  h1: (props) => <h3 className="mt-6 mb-2 font-display text-xl font-extrabold text-foreground first:mt-0">{props.children}</h3>,
  h2: (props) => <h3 className="mt-6 mb-2 font-display text-xl font-extrabold text-foreground first:mt-0">{props.children}</h3>,
  h3: (props) => (
    <h4 className="mt-5 mb-1 text-base font-extrabold text-foreground">{props.children}</h4>
  ),
  p: (props) => <p className="my-2 leading-relaxed text-foreground">{props.children}</p>,
  // remark-gfm marks a "- [ ]" checklist with contains-task-list / task-list-item.
  ul: ({ className, children }) =>
    className?.includes("contains-task-list") ? (
      <ul className="my-2 space-y-1.5 text-foreground">{children}</ul>
    ) : (
      <ul className="my-2 ml-5 list-disc space-y-1 text-foreground">{children}</ul>
    ),
  ol: (props) => <ol className="my-2 ml-5 list-decimal space-y-1 text-foreground">{props.children}</ol>,
  li: ({ className, children }) =>
    className?.includes("task-list-item") ? (
      <li className="relative pl-7 leading-relaxed">{children}</li>
    ) : (
      <li className="pl-1 leading-relaxed">{children}</li>
    ),
  // Checklist box (read-only): an icon instead of a disabled checkbox.
  input: (props) =>
    props.type === "checkbox" ? <Square className="absolute left-0 top-1 h-4 w-4 text-primary" aria-hidden="true" /> : null,
  strong: (props) => <strong className="font-extrabold text-foreground">{props.children}</strong>,
  blockquote: (props) => (
    <blockquote className="my-4 rounded-xl bg-primary-soft px-4 py-1 text-primary-soft-foreground [&_p]:my-2">
      {props.children}
    </blockquote>
  ),
  hr: () => <hr className="my-6 border-border" />,
  code: (props) => {
    const { className, children } = props as React.HTMLAttributes<HTMLElement>
    if (!className) return <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-sm">{children}</code>
    return (
      <pre className="my-3 overflow-x-auto rounded-lg bg-muted p-4 font-mono text-sm">
        <code className={className}>{children}</code>
      </pre>
    )
  },
}

const GENERATED_AT = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
})

/** How long the AI has been writing. The app cannot know how far it is, so it shows only the time. */
function Elapsed({ className }: { className?: string }) {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    const started = Date.now()
    const id = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000)
    return () => clearInterval(id)
  }, [])
  return (
    <time role="timer" aria-label="Time so far" className={className}>
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
    </time>
  )
}

/** AI summary of the whole trip: generate, update when the trip changes, delete. */
export function TripSummaryCard({ tripId }: { tripId: string }) {
  const { data: summary, isLoading, isError, isFetching, refetch } = useTripSummary(tripId)
  const generate = useGenerateSummary(tripId)
  const [language, setLanguage] = useSummaryLanguage()
  const deleteSummary = useDeleteSummary(tripId)

  const errStatus = (generate.error as { status?: number })?.status
  const isRateLimited = generate.isError && errStatus === 429
  const isGenerateError = generate.isError && !isRateLimited && !isOfflineError(generate.error)

  // Warn before leaving while a summary is being generated.
  useEffect(() => {
    if (!generate.isPending) return
    const handler = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener("beforeunload", handler)
    return () => window.removeEventListener("beforeunload", handler)
  }, [generate.isPending])

  if (isLoading) return <TripSummarySkeleton />

  // Without this a summary that did not load would look like one that was never made.
  if (isError && summary === undefined) {
    return <LoadError title="Couldn’t load your trip summary" retrying={isFetching} onRetry={() => void refetch()} />
  }

  const errors = (
    <>
      {isRateLimited && (
        <Notice tone="warning" title="Daily AI limit reached" className="mb-0">
          You&apos;ve used today&apos;s AI uses. The limit resets at the time shown below.
        </Notice>
      )}
      {isGenerateError && (
        <Notice tone="error" title="Couldn't generate the summary" className="mb-0">
          {summary ? "The previous summary is still shown below. " : ""}Try again in a moment.
        </Notice>
      )}
    </>
  )

  const controls = (
    <>
      <div className="flex flex-wrap gap-3">
        <NativeSelect
          aria-label="Summary language"
          value={language}
          disabled={generate.isPending}
          onChange={(e) => setLanguage(e.target.value as SummaryLanguage)}
          className="min-w-0 flex-[999_1_9rem]"
        >
          <option value="id">Indonesian</option>
          <option value="en">English</option>
        </NativeSelect>
        <Button
          variant={!summary || summary.is_outdated ? "default" : "soft"}
          onClick={() => generate.mutate(language)}
          disabled={generate.isPending}
          className="h-12 flex-auto"
        >
          {generate.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Sparkles aria-hidden="true" />}
          {generate.isPending
            ? "Writing…"
            : !summary
              ? isGenerateError
                ? "Try again"
                : "Generate summary"
              : summary.is_outdated
                ? "Update summary"
                : "Regenerate"}
        </Button>
      </div>
      <QuotaBadge />
    </>
  )

  if (!summary) {
    return (
      <Card render={<section aria-labelledby="summary-heading" />} aria-busy={generate.isPending} className="flex flex-col gap-3">
        <h2 id="summary-heading" className="font-display text-xl font-extrabold text-foreground">
          {generate.isPending ? "Writing your summary" : "Trip summary"}
        </h2>
        {generate.isPending ? (
          <div role="status" className="text-sm text-muted-foreground">
            <Elapsed className="block text-2xl font-extrabold text-primary tabular-nums" />
            This can take up to a minute. Stay on this page until it’s done.
          </div>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              A short brief for this trip: what to prepare, how you&apos;re getting around, where you&apos;re staying, each
              day in one line, and how the budget looks.
            </p>
            {errors}
            {controls}
          </>
        )}
      </Card>
    )
  }

  return (
    <Card render={<section aria-labelledby="summary-heading" />} aria-busy={generate.isPending} className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="summary-heading" className="font-display text-xl font-extrabold text-foreground">
            Trip summary
          </h2>
          <p className="text-xs text-muted-foreground tabular-nums md:text-sm">
            {generate.isPending ? (
              <>
                Writing a new one, <Elapsed />
              </>
            ) : (
              <>Generated {GENERATED_AT.format(new Date(summary.updated_at))}</>
            )}
          </p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger aria-label="Summary actions" className={buttonVariants({ variant: "ghost", size: "icon", className: "-mt-2 -mr-3" })}>
            <MoreHorizontal aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuItem
              variant="destructive"
              disabled={deleteSummary.isPending || generate.isPending}
              onClick={() => deleteSummary.mutate()}
            >
              <Trash2 aria-hidden="true" />
              Delete summary
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {summary.is_outdated && !generate.isPending && (
        <Notice tone="warning" title="Your trip changed since this summary" className="mb-0">
          It may not include your latest days, bookings or expenses. Update it when you&apos;re ready.
        </Notice>
      )}
      {errors}
      {/* New key per generation: a fresh summary fades in once; loading a saved one or a refetch does not. */}
      <article
        key={summary.updated_at}
        className={
          generate.isPending
            ? "text-base wrap-anywhere opacity-60 transition-opacity"
            : `text-base wrap-anywhere ${generate.isSuccess ? "animate-fade-only" : ""}`
        }
      >
        <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
          {sanitizeText(summary.content)}
        </ReactMarkdown>
      </article>
      {controls}
    </Card>
  )
}
