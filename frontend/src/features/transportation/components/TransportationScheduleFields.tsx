"use client"

import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Chip } from "@/components/Chip"
import { useRef, useState } from "react"
import { Plus, X } from "lucide-react"
import {
  FormFieldDescription,
  FormFieldError,
  FormFieldLabel,
} from "@/components/forms/FormFieldState"
import { cn } from "@/lib/utils"

interface Props {
  departure: string
  arrival: string
  onDepartureChange: (value: string) => void
  onArrivalChange: (value: string) => void
  departureError?: string
  arrivalError?: string
  disabled?: boolean
}

export function TransportationScheduleFields({
  departure,
  arrival,
  onDepartureChange,
  onArrivalChange,
  departureError,
  arrivalError,
  disabled = false,
}: Props) {
  const arrivalInputRef = useRef<HTMLInputElement>(null)
  const [showArrival, setShowArrival] = useState(Boolean(arrival))

  if (arrival && !showArrival) setShowArrival(true)

  const addArrival = () => {
    setShowArrival(true)
    window.setTimeout(() => arrivalInputRef.current?.focus(), 0)
  }

  return (
    <fieldset className="space-y-2">
      <legend className="sr-only">Schedule</legend>
      <div className={cn("grid gap-4 md:gap-6", showArrival && "md:grid-cols-2")}>
        <div className="space-y-2">
          <FormFieldLabel
            required
            htmlFor="departure-datetime"
          >
            Departure
          </FormFieldLabel>
          <Input
            id="departure-datetime"
            type="datetime-local"
            aria-required="true"
            value={departure}
            disabled={disabled}
            aria-invalid={Boolean(departureError)}
            aria-describedby={departureError ? "departure-error" : undefined}
            onChange={(event) => onDepartureChange(event.target.value)}
            onClick={(event) => {
              try {
                event.currentTarget.showPicker?.()
              } catch {
                // Native picker remains available through the input control.
              }
            }}
          />
          <FormFieldError id="departure-error">{departureError}</FormFieldError>
        </div>

        {showArrival ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <FormFieldLabel
                optional
                    htmlFor="arrival-datetime"
              >
                Arrival
              </FormFieldLabel>
              <Button
                type="button"
                disabled={disabled}
                onClick={() => {
                  onArrivalChange("")
                  setShowArrival(false)
                }}
                aria-label="Remove arrival time"
                variant="ghost"
                size="icon"
                className="-my-3 -mr-2"
              >
                <X aria-hidden="true" />
              </Button>
            </div>
            <Input
              ref={arrivalInputRef}
              id="arrival-datetime"
              type="datetime-local"
              value={arrival}
              disabled={disabled}
              aria-invalid={Boolean(arrivalError)}
              aria-describedby={arrivalError ? "arrival-error" : undefined}
              onChange={(event) => onArrivalChange(event.target.value)}
              onClick={(event) => {
                try {
                  event.currentTarget.showPicker?.()
                } catch {
                  // Native picker remains available through the input control.
                }
              }}
            />
            <div className="flex flex-wrap gap-2">
              <Chip
                disabled={disabled || !departure || !arrival}
                onClick={() => onArrivalChange(moveArrivalToDay(departure, arrival, 0))}
              >
                Same day
              </Chip>
              <Chip
                disabled={disabled || !departure || !arrival}
                onClick={() => onArrivalChange(moveArrivalToDay(departure, arrival, 1))}
              >
                +1 day
              </Chip>
            </div>
            <FormFieldError id="arrival-error">{arrivalError}</FormFieldError>
          </div>
        ) : (
          <Button
            type="button"
            disabled={disabled}
            onClick={addArrival}
            variant="soft"
            className="justify-self-start"
          >
            <Plus aria-hidden="true" />
            Add arrival time
          </Button>
        )}
      </div>
      <FormFieldDescription>Enter the local time shown at each station, port, or airport.</FormFieldDescription>
    </fieldset>
  )
}

function moveArrivalToDay(departure: string, arrival: string, dayOffset: number) {
  const departureDate = parseLocalDateTime(departure)
  if (!departureDate) return arrival

  const arrivalDate = parseLocalDateTime(arrival)
  if (!arrivalDate) return arrival

  const hour = arrivalDate.getHours()
  const minute = arrivalDate.getMinutes()
  departureDate.setDate(departureDate.getDate() + dayOffset)
  departureDate.setHours(hour, minute, 0, 0)
  return toLocalDateTime(departureDate)
}

function parseLocalDateTime(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

function toLocalDateTime(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  const hour = String(date.getHours()).padStart(2, "0")
  const minute = String(date.getMinutes()).padStart(2, "0")
  return `${year}-${month}-${day}T${hour}:${minute}`
}
