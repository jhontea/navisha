"use client"

import { Plus, X } from "lucide-react"
import { useFieldArray, type UseFormReturn } from "react-hook-form"

import { FormFieldError, FormFieldLabel } from "@/components/forms/FormFieldState"
import { IconButton } from "@/components/IconButton"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

import type { ActivityFormValues } from "../../lib/activityFormValues"

/** Editable checklist for a todo activity. */
export function TodoFields({ form }: { form: UseFormReturn<ActivityFormValues> }) {
  const {
    control,
    register,
    formState: { errors },
  } = form
  const items = useFieldArray({ control, name: "todo_items" })
  const newItem = () => ({ id: crypto.randomUUID(), text: "", completed: false })

  return (
    <div className="flex flex-col gap-2">
      <FormFieldLabel id="activity-todo-label" required>
        Todo items
      </FormFieldLabel>
      <div
        className="space-y-2"
        role="group"
        aria-labelledby="activity-todo-label"
        aria-describedby={errors.todo_items ? "activity-todo-error" : undefined}
      >
        {items.fields.map((field, i) => (
          <div key={field.id} className="flex items-center gap-1">
            <Input
              aria-label={`Todo item ${i + 1}`}
              placeholder={`Item ${i + 1}…`}
              className="flex-1"
              {...register(`todo_items.${i}.text`)}
              onKeyDown={(event) => {
                if (event.key !== "Enter") return
                // Enter never submits the form; it adds an item below (unless the item is empty or IME is composing).
                event.preventDefault()
                if (event.nativeEvent.isComposing || !event.currentTarget.value.trim()) return
                items.insert(i + 1, newItem())
              }}
            />
            <IconButton label={`Remove item ${i + 1}`} icon={<X />} onClick={() => items.remove(i)} />
          </div>
        ))}
      </div>
      <FormFieldError id="activity-todo-error">{errors.todo_items?.message}</FormFieldError>
      <Button
        type="button"
        onClick={() => items.append(newItem())}
        variant="soft"
        className="self-start"
      >
        <Plus aria-hidden="true" />
        Add item
      </Button>
    </div>
  )
}
