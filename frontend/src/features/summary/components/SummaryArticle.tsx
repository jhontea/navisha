import ReactMarkdown from "react-markdown"
import type { Components } from "react-markdown"
import remarkGfm from "remark-gfm"
import { ExternalLink, Square } from "lucide-react"

import { Sticker } from "@/components/Sticker"
import { sanitizeText } from "@/lib/sanitize"
import { cn } from "@/lib/utils"
import { parseBrief, type BriefRow } from "../lib/brief"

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

function Markdown({ children }: { children: string }) {
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
      {children}
    </ReactMarkdown>
  )
}

/** The way through the trip: rides on a dashed line, with a soft card for each place you sleep. */
function Route({ rows }: { rows: BriefRow[] }) {
  return (
    <ol>
      {rows.map((row, i) => (
        <li
          key={i}
          className={cn(
            "relative grid grid-cols-[3rem_minmax(0,1fr)] items-center gap-3 py-2",
            // From the middle of this picture to the middle of the next one.
            i < rows.length - 1 &&
              "before:absolute before:top-1/2 before:left-6 before:h-full before:border-l-2 before:border-dashed before:border-primary-soft-pressed",
          )}
        >
          <span className="relative grid size-12 place-items-center rounded-full bg-card">
            <Sticker name={row.sticker} className="size-10" />
          </span>
          {row.sticker === "hotel" ? (
            <div className="rounded-xl bg-primary-soft px-4 py-3">
              <p className="flex flex-wrap items-baseline justify-between gap-x-3 font-extrabold">
                <span className="text-lg text-foreground">{row.title}</span>
                <span className="text-sm text-primary-soft-foreground tabular-nums">{row.when}</span>
              </p>
              <p className="text-sm text-muted-foreground">{row.detail}</p>
            </div>
          ) : (
            <div className="px-4">
              <p className="text-lg leading-snug font-extrabold text-foreground">{row.title}</p>
              <p className="text-sm text-muted-foreground tabular-nums">
                <span className="mr-2 font-extrabold text-primary">{row.when}</span> {row.detail}
              </p>
            </div>
          )}
        </li>
      ))}
    </ol>
  )
}

/** Moments with the day as a calendar leaf, so the dates carry the list. */
function Moments({ rows }: { rows: BriefRow[] }) {
  return (
    <ul className="grid gap-5">
      {rows.map((row, i) => {
        const [, day, month, time] = /^(\d{1,2}) (\p{L}+)[^,]*(?:, (.+))?$/u.exec(row.when) ?? []
        return (
          <li key={i} className="grid grid-cols-[3.5rem_minmax(0,1fr)] items-start gap-4">
            {day ? (
              <p className="grid justify-items-center rounded-xl bg-primary-soft py-2 leading-none font-extrabold text-primary-soft-foreground">
                <span className="font-display text-2xl tabular-nums">{day}</span> <span className="mt-1 text-xs">{month}</span>
              </p>
            ) : (
              <Sticker name={row.sticker} size="lg" />
            )}
            <div className="min-w-0">
              <p className="font-display text-lg leading-snug font-extrabold text-foreground">{row.title}</p>
              <p className="text-sm leading-relaxed text-foreground">
                {(day ? time : row.when) && (
                  <span className="mr-2 font-extrabold text-primary tabular-nums">{day ? time : row.when}</span>
                )}{" "}
                {row.detail}
              </p>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

/** The payment that comes first: the one soft tile next to the checklist. */
function Due({ rows }: { rows: BriefRow[] }) {
  return rows.map((row, i) => (
    <div key={i} className="mb-3 flex items-center gap-4 rounded-xl bg-primary-soft p-4">
      <Sticker name={row.sticker} size="lg" />
      <div className="min-w-0">
        <p className="text-sm text-primary-soft-foreground">
          <span className="font-extrabold tabular-nums">{row.when}</span> · {row.title}
        </p>
        <p className="font-display text-2xl leading-snug font-extrabold text-foreground tabular-nums">{row.detail}</p>
      </div>
    </div>
  ))
}

function Money({ rows }: { rows: BriefRow[] }) {
  return (
    <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))] gap-x-6 gap-y-4">
      {rows.map((row, i) => (
        <div key={i}>
          <dt className="text-sm text-muted-foreground">{row.when}</dt>
          <dd className="font-display text-2xl font-extrabold text-foreground tabular-nums">{row.title}</dd>
          <dd className="text-sm text-muted-foreground">{row.detail}</dd>
        </div>
      ))}
    </dl>
  )
}

const ROWS = { route: Route, prepare: Due, budget: Money, other: Moments }

/** The AI summary. One written before the drawn format stays plain markdown. */
export function SummaryArticle({ content }: { content: string }) {
  const text = sanitizeText(content)
  const brief = parseBrief(text)
  if (!brief) return <Markdown>{text}</Markdown>
  return (
    <div className="grid gap-8 pb-3">
      <header className="rounded-xl bg-cover-blue p-5 text-on-cover md:p-6">
        <h3 className="font-display text-2xl leading-tight font-extrabold text-balance md:text-3xl">{brief.title}</h3>
        {brief.lead && <p className="mt-3 leading-relaxed text-on-cover">{brief.lead.replaceAll("**", "")}</p>}
      </header>
      {brief.sections.map((section) => {
        const Rows = ROWS[section.kind]
        return (
          <section key={section.heading}>
            <h3 className="mb-3 font-display text-xl font-extrabold text-foreground">{section.heading}</h3>
            {section.rows.length > 0 && <Rows rows={section.rows} />}
            {section.rest && <Markdown>{section.rest}</Markdown>}
          </section>
        )
      })}
    </div>
  )
}
