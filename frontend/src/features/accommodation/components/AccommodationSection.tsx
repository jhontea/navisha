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
import { stayHeading } from "@/features/trip/lib/bookings"
import { featuredStay } from "@/features/trip/lib/home"
import { toLocalISODate } from "@/features/trip/lib/status"
import { dateSortKey } from "@/lib/calendar"
import { linkedCost, linkedCostText } from "@/lib/linkedCost"
import { scheduleDelete, usePendingDeletes } from "@/lib/pendingDeletes"
import { useNow } from "@/lib/useNow"
import { useExpenses } from "@/features/expense/hooks/useExpenses"
import {
  useAccommodations,
  useDeleteAccommodation,
  useUpdateAccommodation,
} from "../hooks/useAccommodations"
import type { Accommodation } from "../types"
import { AccommodationForm } from "./AddStaySheet"
import { AccommodationCard } from "./AccommodationCard"

interface Props {
  tripId: string
  tripBaseCurrency: string
  /** Trip days: the date picker opens on the trip. */
  days?: { date: string }[]
  /** Trip destination, to bias the location search. */
  destination?: string
  onAdd: () => void
}

/** Tonight's stay (or the next one) in full, the others folded; edit opens in a sheet. */
export function AccommodationSection({ tripId, tripBaseCurrency, days = [], destination, onAdd }: Props) {
  const { data, isLoading, isError, isFetching, refetch } = useAccommodations(tripId)
  const [editing, setEditing] = useState<Accommodation | null>(null)
  const today = toLocalISODate(useNow())

  const updateMut = useUpdateAccommodation(editing?.id ?? "", tripId)
  const deleteMut = useDeleteAccommodation(tripId)
  // The edit form shows the cost only once the expenses are known, so a
  // save can never clear a cost it did not load.
  const expenses = useExpenses(tripId)
  // The date picker opens on the trip, not on today's month.
  const tripDates = days.map((d) => d.date).sort()
  const tripStart = tripDates[0]
  const tripEnd = tripDates[tripDates.length - 1]

  // Chronological; undated entries last.
  const pendingDeletes = usePendingDeletes()
  const items = (data?.items ?? []).filter((x) => !pendingDeletes.has(x.id)).sort((x, y) =>
    dateSortKey(x.check_in).localeCompare(dateSortKey(y.check_in)),
  )

  // The one to show in full goes first; the rest stay in date order.
  const featured = featuredStay(items, today)
  const ordered = featured ? [featured, ...items.filter((x) => x !== featured)] : items

  return (
    <section aria-labelledby="stays-heading" className="flex min-w-0 flex-col gap-3">
      <h2 id="stays-heading" className="font-display text-xl font-extrabold text-foreground">
        {featured ? stayHeading(featured, today) : "Stays"}
      </h2>

      {isLoading && (
        <div role="status" aria-label="Loading stays">
          <Skeleton className="h-58 rounded-3xl md:h-72" />
        </div>
      )}

      {isError && !data && <LoadError title="Couldn’t load your stays" retrying={isFetching} onRetry={() => void refetch()} />}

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
                      illustration={<Sticker name="hotel" className="size-16 md:size-16" />}
                      size="sm"
                      title="No stay booked"
                      description="Add a stay so every night of your trip is covered."
                      action={<Button onClick={onAdd}>Add stay</Button>}
                    />
                  </Card>
                </div>
              </Collapse>
            )}
            {ordered.map((a) => (
              <Collapse key={a.id}>
                <div className="pb-3">
                  <AccommodationCard
                    accommodation={a}
                    cost={linkedCostText(expenses.data?.items, "accommodation", a.id)}
                    folded={a === featured ? undefined : a.check_out <= today ? "Earlier" : "Later"}
                    onEdit={() => setEditing(a)}
                    onDelete={() =>
                      scheduleDelete({
                        id: a.id,
                        message: linkedCost(expenses.data?.items, "accommodation", a.id)
                          ? "Stay deleted. Its cost stays in Budget."
                          : "Stay deleted.",
                        errorMessage: "Couldn’t delete this stay. It’s back in the list.",
                        commit: () => deleteMut.mutateAsync(a.id),
                      })
                    }
                  />
                </div>
              </Collapse>
            ))}
          </AnimatePresence>
        </div>
      )}

      <ResponsiveSheet open={editing !== null} onOpenChange={(open) => !open && setEditing(null)} title="Edit stay">
        {/* Wait for the expenses: the form reads the linked cost once, and an empty cost on save deletes it. */}
        {editing && !expenses.isPending && (
          <AccommodationForm
            initial={editing}
            tripBaseCurrency={tripBaseCurrency}
            withCost={expenses.isSuccess}
            initialCost={linkedCost(expenses.data?.items, "accommodation", editing.id)}
            defaultDate={tripStart}
            tripEnd={tripEnd}
            searchContext={destination}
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
