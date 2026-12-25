"use client"

import { useState, type ComponentProps } from "react"

import { ConfirmDialog } from "@/components/ConfirmDialog"
import { ResponsiveSheet } from "@/components/ResponsiveSheet"
import { sheetCloseAction } from "@/lib/discardGuard"
import { useCreateActivity, useUpdateActivity } from "../hooks/useActivities"
import type { Activity, CreateActivityInput } from "../types"
import { ActivityForm } from "./ActivityForm"

export type ActivityFormTarget = { mode: "add"; start?: string; end?: string } | { mode: "edit"; activity: Activity }

/**
 * The add / edit activity sheet of one day, used by the itinerary and by the Map's "Place it".
 * Closing with X / Escape asks first when input was typed.
 */
export function ActivityFormSheet({
  tripId,
  dayId,
  dayNumber,
  date,
  destination,
  form,
  onClose,
  onSaved,
  finalFocus,
}: {
  tripId: string
  dayId: string
  dayNumber: number
  date: string
  destination?: string
  form: ActivityFormTarget | null
  onClose: () => void
  /** After an edit is saved, before the sheet closes. */
  onSaved?: (activity: Activity) => void
  finalFocus?: ComponentProps<typeof ResponsiveSheet>["finalFocus"]
}) {
  const [formDirty, setFormDirty] = useState(false)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const close = () => {
    onClose()
    setFormDirty(false)
    setConfirmDiscard(false)
  }
  const requestClose = () => {
    if (sheetCloseAction(formDirty) === "confirm") setConfirmDiscard(true)
    else close()
  }

  const createMut = useCreateActivity(dayId, tripId)
  const updateMut = useUpdateActivity(form?.mode === "edit" ? form.activity.id : "", dayId, tripId)
  const context = { dayNumber, date, destination }

  return (
    <>
      <ResponsiveSheet
        open={form !== null}
        onOpenChange={(open) => !open && requestClose()}
        title={form?.mode === "edit" ? "Edit activity" : `Add activity to Day ${dayNumber}`}
        finalFocus={finalFocus}
      >
        {form?.mode === "add" && (
          <ActivityForm
            context={context}
            time={{ start: form.start, end: form.end }}
            onCancel={close}
            onDirtyChange={setFormDirty}
            isSubmitting={createMut.isPending}
            onSubmit={async (input: CreateActivityInput) => {
              await createMut.mutateAsync(input)
              close()
            }}
          />
        )}
        {form?.mode === "edit" && (
          <ActivityForm
            initial={form.activity}
            lockType
            // Only the place search reads it here: results near the trip come first.
            context={context}
            onCancel={close}
            onDirtyChange={setFormDirty}
            isSubmitting={updateMut.isPending}
            onSubmit={async (input: CreateActivityInput) => {
              const saved = await updateMut.mutateAsync({
                title: input.title,
                start_time: input.start_time,
                end_time: input.end_time,
                payload: input.payload,
              })
              onSaved?.(saved)
              close()
            }}
          />
        )}
      </ResponsiveSheet>

      <ConfirmDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        title={form?.mode === "edit" ? "Discard your changes?" : "Discard this activity?"}
        description="What you typed will be lost."
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        destructive
        onConfirm={close}
      />
    </>
  )
}
