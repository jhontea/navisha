"use client"

import { useEffect } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { CalendarDays, ListChecks, MapPin, StickyNote } from "lucide-react"
import { useForm, useWatch } from "react-hook-form"

import { FormActions } from "@/components/forms/FormActions"
import { FormField } from "@/components/forms/FormField"
import { useSaveError } from "@/components/forms/useSaveError"
import { SegmentedControl } from "@/components/SegmentedControl"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"

import {
  ACTIVITY_TYPES,
  activityFormDefaults,
  activityFormSchema,
  activityPayload,
  type ActivityFormValues,
} from "../lib/activityFormValues"
import type { Activity, ActivityType, CreateActivityInput, LocationPayload } from "../types"
import { LocationFields } from "./form/LocationFields"
import { TodoFields } from "./form/TodoFields"

const TYPE_META: Record<ActivityType, { label: string; Icon: typeof MapPin; titlePlaceholder: string }> = {
  location: { label: "Location", Icon: MapPin, titlePlaceholder: "e.g. Kuta Beach" },
  note: { label: "Note", Icon: StickyNote, titlePlaceholder: "e.g. Reminders" },
  todo: { label: "Todo", Icon: ListChecks, titlePlaceholder: "e.g. Packing checklist" },
}

interface Props {
  /** When provided, renders as an edit form (type locked). */
  initial?: Activity
  lockType?: boolean
  onSubmit: (input: CreateActivityInput) => Promise<unknown>
  onCancel: () => void
  isSubmitting: boolean
  context?: {
    dayNumber: number
    date: string
    destination?: string
  }
  /** Times to start a new activity with, e.g. a gap to fill. */
  time?: { start?: string; end?: string }
  /** Told whether anything was typed, so closing can ask before discarding it. */
  onDirtyChange?: (dirty: boolean) => void
}

/**
 * ActivityForm — used in two contexts:
 * 1. Inline add form in the timeline (no `initial`, all 3 type tabs visible)
 * 2. Edit dialog (pass `initial` + `lockType=true`)
 */
export function ActivityForm({ initial, lockType, onSubmit, onCancel, isSubmitting, context, time, onDirtyChange }: Props) {
  const form = useForm<ActivityFormValues>({
    resolver: zodResolver(activityFormSchema),
    defaultValues: {
      ...activityFormDefaults(initial),
      ...(time?.start && { start_time: time.start, end_time: time.end ?? "" }),
    },
  })
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isDirty },
  } = form
  const type = useWatch({ control: form.control, name: "type" })

  useEffect(() => {
    onDirtyChange?.(isDirty)
  }, [isDirty, onDirtyChange])

  const { saveError, guardSave } = useSaveError(watch)

  const submit = (v: ActivityFormValues) => guardSave(() =>
    onSubmit({
      type: v.type,
      title: v.title,
      start_time: v.start_time,
      end_time: v.end_time,
      payload: activityPayload(v),
    }),
  )

  const titleField = (
    <FormField label="Title" htmlFor="activity-title" required error={errors.title?.message} errorId="activity-title-error">
      <Input
        id="activity-title"
        aria-required="true"
        aria-invalid={Boolean(errors.title)}
        aria-describedby={errors.title ? "activity-title-error" : undefined}
        placeholder={TYPE_META[type].titlePlaceholder}
        {...register("title")}
      />
    </FormField>
  )

  return (
    <form onSubmit={handleSubmit(submit)} className="flex flex-col gap-6" aria-busy={isSubmitting}>
      <fieldset disabled={isSubmitting} className="flex flex-col gap-6">
        {!initial && context && <AddingTo context={context} />}

        {!lockType && (
          <SegmentedControl
            aria-label="Activity type"
            value={type}
            onChange={(t) => setValue("type", t)}
            options={ACTIVITY_TYPES.map((t) => ({ value: t, label: TYPE_META[t].label, icon: TYPE_META[t].Icon }))}
          />
        )}

        {type === "location" ? (
          <LocationFields
            form={form}
            isSubmitting={isSubmitting}
            destination={context?.destination}
            needsReview={(initial?.payload as LocationPayload | null)?.location_verification === "needs_review"}
            title={titleField}
          />
        ) : (
          titleField
        )}

        {type === "note" && (
          <FormField label="Note" htmlFor="activity-note" required error={errors.note_content?.message} errorId="activity-note-error">
            <Textarea
              id="activity-note"
              rows={4}
              aria-invalid={Boolean(errors.note_content)}
              aria-describedby={errors.note_content ? "activity-note-error" : undefined}
              placeholder="Write your notes here…"
              {...register("note_content")}
            />
          </FormField>
        )}

        {type === "todo" && <TodoFields form={form} />}

        <FormActions
          onCancel={onCancel}
          isSubmitting={isSubmitting}
          submitLabel={initial ? "Save changes" : "Add activity"}
          error={saveError?.message}
          errorKey={saveError?.key}
        />
      </fieldset>
    </form>
  )
}

/** Which day (and near which destination) a new activity is added to. */
function AddingTo({ context }: { context: NonNullable<Props["context"]> }) {
  return (
    <p className="flex items-center gap-3 rounded-xl bg-primary-soft px-4 py-3 text-sm text-primary-soft-foreground">
      <CalendarDays className="size-5 shrink-0 text-primary" aria-hidden="true" />
      <span className="min-w-0 wrap-anywhere">
        Adding to{" "}
        <span className="font-extrabold">
          Day {context.dayNumber} · {formatContextDate(context.date)}
        </span>
        {context.destination && ` near ${context.destination}`}
      </span>
    </p>
  )
}

function formatContextDate(date: string) {
  const parsed = new Date(`${date}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return date
  return parsed.toLocaleDateString("en-GB", { day: "numeric", month: "short" })
}

export type { ActivityType }
