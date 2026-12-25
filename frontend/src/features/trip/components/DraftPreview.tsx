"use client"

import { useMemo, useState, type ReactNode } from "react"
import { AlertCircle, Loader2 } from "lucide-react"

import { SelectableRow } from "@/components/SelectableRow"
import { Sticker } from "@/components/Sticker"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { activitySticker } from "@/features/activity/lib/activitySticker"
import { aiPlaceKind } from "@/features/location/placeKind"
import { TransportArt } from "@/features/transportation/components/TransportArt"
import { formatShortRange, formatWeekdayDate } from "@/lib/calendar"
import { formatMoney } from "@/lib/money"
import { REVEAL_CLASS, revealDelay } from "@/lib/reveal"
import { cn } from "@/lib/utils"
import { activityKey, budgetRows, draftKeys, legKey, nights, stayKey } from "../lib/draftBookings"
import { formatTripRange } from "../lib/home"
import { placeNames } from "../lib/resolveDraftLocations"
import type { ActivityDraft, TripDraft } from "../types"

const range = (start: string, end = start) => formatShortRange(start, end) ?? start

/**
 * A generated itinerary to review: everything starts ticked, and only what stays ticked is saved
 * with Create trip. No data fetching here.
 */
export function DraftPreview({
  draft,
  startDate,
  endDate,
  headingId,
  savingLabel,
  error,
  onCreate,
  onStartOver,
}: {
  draft: TripDraft
  startDate: string
  endDate: string
  headingId: string
  /** What is happening while the trip is saved; everything is locked meanwhile. */
  savingLabel: string | null
  error: string | null
  onCreate: (selectedKeys: Set<string>) => void
  onStartOver: () => void
}) {
  const allKeys = useMemo(() => new Set(draftKeys(draft)), [draft])
  const [selected, setSelected] = useState(allKeys)
  const legs = draft.transport_legs ?? []
  const stays = draft.lodging ?? []
  const costs = budgetRows(draft.budget_breakdown)
  // Older or sparse drafts can lack tips or hold blank ones.
  const tips = (draft.tips ?? []).map((tip) => tip.trim()).filter(Boolean)
  const money = (amount: number) => formatMoney(amount, draft.base_currency)
  const locked = savingLabel !== null

  const setKeys = (keys: string[], keep: boolean) =>
    setSelected((current) => {
      const next = new Set(current)
      for (const key of keys) {
        if (keep) next.add(key)
        else next.delete(key)
      }
      return next
    })
  const row = (key: string) => ({
    kept: selected.has(key),
    disabled: locked,
    onToggle: () => setKeys([key], !selected.has(key)),
  })
  const group = (keys: string[]) => {
    const all = keys.every((key) => selected.has(key))
    return { empty: keys.length === 0, all, disabled: locked, onToggleAll: () => setKeys(keys, !all) }
  }

  const transport = legs.length === 0 ? "" : legs.every((leg) => leg.mode === "flight") ? "Flights" : "Transport"
  const bookingsTitle = [transport, stays.length > 0 && (transport ? "stay" : "Stay")].filter(Boolean).join(" and ")

  return (
    // Not a grid on phones: a sticky grid item cannot leave its own row.
    <div className="flex flex-col gap-4 md:grid md:grid-cols-[20rem_minmax(0,1fr)] md:grid-rows-[auto_auto_auto_auto_1fr] md:items-start md:gap-x-6">
      <header className="flex min-w-0 flex-col gap-1">
        <h1
          id={headingId}
          tabIndex={-1}
          className="font-display text-2xl font-extrabold text-balance wrap-anywhere text-foreground outline-hidden md:text-4xl"
        >
          {draft.title}
        </h1>
        {draft.summary && <p className="text-sm wrap-anywhere text-foreground">{draft.summary}</p>}
        <p className="text-xs text-muted-foreground tabular-nums md:text-sm">{formatTripRange(startDate, endDate)}</p>
      </header>

      <div className="sticky top-[calc(env(safe-area-inset-top)+4.5rem)] z-10 flex animate-fade-only flex-col gap-2 md:static">
        <div className="flex items-center justify-between gap-2 rounded-full bg-card p-1 pl-4 shadow-overlay md:shadow-card">
          <p className="text-sm text-foreground tabular-nums" aria-live="polite">
            <b className="text-xl font-extrabold">{selected.size}</b> of {allKeys.size} kept
          </p>
          <Button onClick={() => onCreate(selected)} disabled={locked || selected.size === 0}>
            {locked && <Loader2 className="animate-spin" aria-hidden="true" />}
            {savingLabel ?? (selected.size === 0 ? "Keep at least one" : "Create trip")}
          </Button>
        </div>
        {error && (
          <p
            role="alert"
            className="flex items-start gap-3 rounded-xl bg-destructive-bg px-4 py-3 text-sm font-extrabold text-destructive"
          >
            <AlertCircle className="size-5 shrink-0" aria-hidden="true" />
            <span className="min-w-0">{error}</span>
          </p>
        )}
      </div>

      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 md:col-start-2 md:row-span-5 md:row-start-1 md:grid-cols-3 md:items-start">
        {/* Saved as transport and stay records, not activities. */}
        {bookingsTitle && (
          <Group
            title={bookingsTitle}
            index={0}
            className="md:col-span-full"
            listClassName="md:grid md:grid-cols-3 md:gap-x-1"
            {...group([...legs.map((_, i) => legKey(i)), ...stays.map((_, i) => stayKey(i))])}
          >
            {legs.map((leg, i) => (
              <Item
                key={legKey(i)}
                {...row(legKey(i))}
                art={<TransportArt type={leg.mode} />}
                when={`${range(leg.departure_date)}, ${leg.departure_time}–${
                  leg.arrival_date === leg.departure_date ? "" : `${range(leg.arrival_date)}, `
                }${leg.arrival_time}`}
                name={leg.label}
                details={[leg.estimated_cost > 0 && `About ${money(leg.estimated_cost)}`, leg.notes]}
              />
            ))}
            {stays.map((stay, i) => {
              const count = nights(stay.check_in_date, stay.check_out_date)
              return (
                <Item
                  key={stayKey(i)}
                  {...row(stayKey(i))}
                  art={<Sticker name="hotel" />}
                  when={`${range(stay.check_in_date, stay.check_out_date)}, ${count} ${count === 1 ? "night" : "nights"}`}
                  name={stay.name}
                  details={[
                    stay.check_in_time && `Check-in ${stay.check_in_time}`,
                    stay.check_out_time && `Check-out ${stay.check_out_time}`,
                    stay.estimated_cost_per_night > 0 && `About ${money(stay.estimated_cost_per_night)}/night`,
                    stay.notes,
                  ]}
                />
              )
            })}
          </Group>
        )}

        {draft.days.map((d, i) => (
          <Group
            key={d.day_number}
            title={`Day ${d.day_number}`}
            date={formatWeekdayDate(d.date) ?? d.date}
            index={i + 1}
            {...group(d.activities.map((_, j) => activityKey(d.day_number, j)))}
          >
            {d.activities.map((activity, j) => (
              <Item
                key={j}
                {...row(activityKey(d.day_number, j))}
                art={<ActivityArt activity={activity} />}
                when={[activity.start_time, activity.end_time].filter(Boolean).join("–")}
                name={activity.title}
                details={[activity.type === "location" && activity.location_name, activity.notes]}
              />
            ))}
          </Group>
        ))}
      </div>

      {(draft.budget > 0 || costs.length > 0) && (
        <Card render={<section aria-labelledby="draft-budget" />}>
          <h2 id="draft-budget" className="font-display text-xl font-extrabold text-foreground">
            Estimated budget
            {draft.budget > 0 && <span className="block wrap-anywhere tabular-nums">{money(draft.budget)}</span>}
          </h2>
          {costs.length > 0 && (
            <dl className="mt-3 flex flex-col gap-2 text-sm">
              {costs.map((cost) => (
                <div key={cost.label} className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">{cost.label}</dt>
                  <dd className="text-right font-extrabold wrap-anywhere tabular-nums">{money(cost.amount)}</dd>
                </div>
              ))}
            </dl>
          )}
        </Card>
      )}

      {tips.length > 0 && (
        <Card render={<section aria-labelledby="draft-tips" />}>
          <h2 id="draft-tips" className="font-display text-xl font-extrabold text-foreground">
            Good to know
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">These aren&apos;t saved with your trip, so copy any you want to keep.</p>
          <ul className="mt-3 ml-5 list-disc space-y-1 text-sm text-foreground">
            {tips.map((tip, i) => (
              <li key={i} className="leading-relaxed wrap-anywhere">
                {tip}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Button variant="white" onClick={onStartOver} disabled={locked}>
        Start over
      </Button>
    </div>
  )
}

function Group({
  title,
  date,
  index,
  empty,
  all,
  disabled,
  onToggleAll,
  className,
  listClassName,
  children,
}: {
  title: string
  date?: string
  /** Order of appearance. */
  index: number
  empty: boolean
  /** Every item is ticked. */
  all: boolean
  disabled: boolean
  onToggleAll: () => void
  className?: string
  listClassName?: string
  children: ReactNode
}) {
  return (
    <Card render={<section aria-label={title} />} className={cn(REVEAL_CLASS, className)} style={revealDelay(index)}>
      <div className="flex min-h-11 items-center justify-between gap-2">
        <h2 className="min-w-0 font-display text-xl font-extrabold text-foreground">
          {title}
          {date && (
            <span className="ml-2 text-xl font-bold tracking-normal text-muted-foreground md:ml-0 md:block md:text-sm">{date}</span>
          )}
        </h2>
        {!empty && (
          <Button variant="ghost" className="-mr-4 disabled:bg-transparent" onClick={onToggleAll} disabled={disabled}>
            {all ? "Untick all" : "Tick all"}
            <span className="sr-only"> in {title}</span>
          </Button>
        )}
      </div>
      {empty ? (
        <p className="mt-1 text-sm text-muted-foreground">No activities for this day</p>
      ) : (
        <ul className={cn("-mx-3 -mb-3 flex flex-col", listClassName)}>{children}</ul>
      )}
    </Card>
  )
}

/** One suggestion, ticked while it is kept. */
function Item({
  art,
  when,
  name,
  details,
  kept,
  disabled,
  onToggle,
}: {
  art: ReactNode
  when: string
  name: string
  details: (string | false | undefined)[]
  kept: boolean
  disabled: boolean
  onToggle: () => void
}) {
  return (
    <li className="min-w-0">
      <SelectableRow selected={kept} onToggle={onToggle} disabled={disabled}>
        <span className={cn("shrink-0", !kept && "opacity-50 grayscale")}>{art}</span>
        <span className="min-w-0 flex-1 wrap-anywhere">
          {when && (
            <span className={cn("block text-sm font-extrabold tabular-nums", kept && !disabled && "text-primary")}>{when}</span>
          )}
          <span className="block text-base leading-tight font-extrabold">{name}</span>
          {details.map((detail, i) => detail && (
            <span key={i} className="block text-xs text-muted-foreground tabular-nums md:text-sm">
              {detail}
            </span>
          ))}
        </span>
      </SelectableRow>
    </li>
  )
}

function ActivityArt({ activity }: { activity: ActivityDraft }) {
  if (activity.type === "location") {
    const name = placeNames(activity)
    return <Sticker name={activitySticker({ payload: { place_kind: aiPlaceKind(activity.category, name), location_name: name } })} />
  }
  return <Sticker name="note" />
}
