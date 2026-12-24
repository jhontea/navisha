"use client"

import { useState } from "react"

import { ConfirmDialog } from "@/components/ConfirmDialog"
import { FormActions } from "@/components/forms/FormActions"
import { FormField } from "@/components/forms/FormField"
import { useSaveError } from "@/components/forms/useSaveError"
import { ResponsiveSheet } from "@/components/ResponsiveSheet"
import { Textarea } from "@/components/ui/textarea"
import { useUpdateDayNotes } from "@/features/trip/hooks/useTrips"
import { sheetCloseAction } from "@/lib/discardGuard"

/** The server refuses longer notes. */
const MAX_LENGTH = 10_000

/** Add, change or (by emptying it) remove the note of a day. Mount it while it is open. */
export function DayNoteSheet({
  tripId,
  dayId,
  dayNumber,
  note,
  onClose,
}: {
  tripId: string
  dayId: string
  dayNumber: number
  note: string
  onClose: () => void
}) {
  const [draft, setDraft] = useState(note)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const { mutateAsync, isPending } = useUpdateDayNotes(tripId)
  const { saveError, guardSave, clearSaveError } = useSaveError()
  const requestClose = () => {
    if (isPending) return
    if (sheetCloseAction(draft !== note) === "confirm") setConfirmDiscard(true)
    else onClose()
  }

  return (
    <>
      <ResponsiveSheet open onOpenChange={(open) => !open && requestClose()} title={`Note for Day ${dayNumber}`}>
        <form
          className="flex flex-col gap-6"
          aria-busy={isPending}
          onSubmit={(event) => {
            event.preventDefault()
            void guardSave(async () => {
              await mutateAsync({ dayId, notes: draft.trim() })
              onClose()
            })
          }}
        >
          <FormField label="Day note" htmlFor="day-note" optional>
            <Textarea
              id="day-note"
              rows={4}
              maxLength={MAX_LENGTH}
              value={draft}
              disabled={isPending}
              placeholder="e.g. Bring cash for the market"
              onChange={(event) => {
                setDraft(event.target.value)
                clearSaveError()
              }}
            />
          </FormField>
          <FormActions onCancel={onClose} isSubmitting={isPending} submitLabel="Save note" error={saveError?.message} errorKey={saveError?.key} />
        </form>
      </ResponsiveSheet>
      <ConfirmDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        title="Discard your changes?"
        description="What you typed will be lost."
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        destructive
        onConfirm={onClose}
      />
    </>
  )
}
