"use client"

import { useState } from "react"
import { AnimatePresence } from "motion/react"

import { Collapse } from "@/components/Collapse"
import { EmptyState } from "@/components/EmptyState"
import { LoadError } from "@/components/LoadError"
import { ResponsiveSheet } from "@/components/ResponsiveSheet"
import { Sticker } from "@/components/Sticker"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { bookingCounts, splitTransport } from "@/features/trip/lib/bookings"
import { toLocalISODate } from "@/features/trip/lib/status"
import { dateSortKey } from "@/lib/calendar"
import { linkedCost, linkedCostText } from "@/lib/linkedCost"
import { scheduleDelete, usePendingDeletes } from "@/lib/pendingDeletes"
import { useNow } from "@/lib/useNow"
import { useExpenses } from "@/features/expense/hooks/useExpenses"
import {
  useDeleteTransportation,
  useTransportations,
  useUpdateTransportation,
} from "../hooks/useTransportations"
import type { Transportation } from "../types"
import { TransportationForm } from "./AddTransportationSheet"
import { TransportationCard } from "./TransportationCard"

interface Props {
  tripId: string
  tripBaseCurrency: string
  /** Trip days, to label bookings with their day number. */
  days?: { date: string; day_number: number }[]
  onAdd: () => void
}

/** Tickets still to come, then the ones that are over, folded; edit opens in a sheet. */
export function TransportationSection({ tripId, tripBaseCurrency, days = [], onAdd }: Props) {
  const { data, isLoading, isError, isFetching, refetch } = useTransportations(tripId)
  const [editing, setEditing] = useState<Transportation | null>(null)
  const now = useNow()

  const updateMut = useUpdateTransportation(editing?.id ?? "", tripId)
  const deleteMut = useDeleteTransportation(tripId)
  // The edit form shows the cost only once the expenses are known, so a
  // save can never clear a cost it did not load.
  const expenses = useExpenses(tripId)

  // Chronological; undated entries last.
  const pendingDeletes = usePendingDeletes()
  const items = (data?.items ?? []).filter((x) => !pendingDeletes.has(x.id)).sort((x, y) =>
    dateSortKey(x.departure_datetime).localeCompare(dateSortKey(y.departure_datetime)),
  )

  const at = `${toLocalISODate(now)}T${now.toTimeString().slice(0, 5)}`
  const { ahead, earlier } = splitTransport(items, at)
  const first = ahead.find((t) => t.departure_datetime)

  return (
    <section aria-labelledby="transport-heading" className="flex min-w-0 flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="transport-heading" className="font-display text-xl font-extrabold text-foreground">
          Transport
        </h2>
        {items.length > 0 && <p className="text-right text-xs text-muted-foreground md:text-sm">{bookingCounts(items, 0)}</p>}
      </div>

      {isLoading && (
        <div className="space-y-3" role="status" aria-label="Loading transport">
          <Skeleton className="h-52 rounded-xl" />
          <Skeleton className="h-19 rounded-xl" />
        </div>
      )}

      {isError && !data && <LoadError title="Couldn’t load your transport" retrying={isFetching} onRetry={() => void refetch()} />}

      {/* Each card pads its own bottom (pb-3) so a leaving one shrinks to 0; -mb-3 drops the last gap. */}
      {/* Only real data: a list paused offline without data must not read as "nothing booked". */}
      {data && (
        <div className="-mb-3">
          <AnimatePresence initial={false}>
            {items.length === 0 && (
              <Collapse key="empty">
                <div className="pb-3">
                  <Card>
                    <EmptyState
                      illustration={<Sticker name="flight" className="size-16 md:size-16" />}
                      size="sm"
                      title="No transport booked"
                      description="Add a flight, train or bus to see its times here."
                      action={<Button onClick={onAdd}>Add transport</Button>}
                    />
                  </Card>
                </div>
              </Collapse>
            )}
            {[...ahead, ...earlier].map((t) => (
              <Collapse key={t.id}>
                <div className="pb-3">
                  <TransportationCard
                    transportation={t}
                    days={days}
                    status={t === first ? ((t.departure_datetime ?? "") <= at ? "Now" : "Next") : undefined}
                    earlier={earlier.includes(t)}
                    cost={linkedCostText(expenses.data?.items, "transportation", t.id)}
                    onEdit={() => setEditing(t)}
                    onDelete={() =>
                      scheduleDelete({
                        id: t.id,
                        message: linkedCost(expenses.data?.items, "transportation", t.id)
                          ? "Transport deleted. Its cost stays in Budget."
                          : "Transport deleted.",
                        errorMessage: "Couldn’t delete this transport. It’s back in the list.",
                        commit: () => deleteMut.mutateAsync(t.id),
                      })
                    }
                  />
                </div>
              </Collapse>
            ))}
          </AnimatePresence>
        </div>
      )}

      <ResponsiveSheet open={editing !== null} onOpenChange={(open) => !open && setEditing(null)} title="Edit transport">
        {/* Wait for the expenses: the form reads the linked cost once, and an empty cost on save deletes it. */}
        {editing && !expenses.isPending && (
          <TransportationForm
            initial={editing}
            lockType
            tripBaseCurrency={tripBaseCurrency}
            withCost={expenses.isSuccess}
            initialCost={linkedCost(expenses.data?.items, "transportation", editing.id)}
            isSubmitting={updateMut.isPending}
            onCancel={() => setEditing(null)}
            onSubmit={async (input) => {
              await updateMut.mutateAsync(input)
              setEditing(null)
            }}
          />
        )}
      </ResponsiveSheet>
    </section>
  )
}
