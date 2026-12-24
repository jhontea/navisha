"use client"

import { useState } from "react"

import { ActionDisabledHint } from "@/components/forms/ActionDisabledHint"
import { FormActions } from "@/components/forms/FormActions"
import { FieldMark, FormFieldLabel } from "@/components/forms/FormFieldState"
import { useSaveError } from "@/components/forms/useSaveError"
import { fieldGroupClass, Input } from "@/components/ui/input"
import { currencyDecimals, formatAmountInput, formatAmountValue, formatMoney, unformatAmountInput } from "@/lib/money"
import { cn } from "@/lib/utils"
import { getBudgetSaveDisabledReason } from "@/features/trip/lib/actionability"
import { CATEGORY_ORDER, getCategoryColor } from "../categoryColors"

export interface BudgetFormValues {
  budget: number
  budgetCategories: Record<string, number>
}

interface Props {
  currency: string
  initialBudget?: number
  initialCategories?: Record<string, number>
  isSubmitting: boolean
  onCancel: () => void
  onSubmit: (values: BudgetFormValues) => Promise<unknown>
}

const amountOf = (v: string) => {
  const n = Number(unformatAmountInput(v))
  return Number.isFinite(n) ? n : 0
}

/** Total trip budget plus optional planned amounts per category. */
export function BudgetForm({ currency, initialBudget, initialCategories, isSubmitting, onCancel, onSubmit }: Props) {
  const decimals = currencyDecimals(currency)
  const toDraft = (n?: number) => (n && n > 0 ? formatAmountValue(n, decimals) : "")
  const [total, setTotal] = useState(toDraft(initialBudget))
  const [categories, setCategories] = useState<Record<string, string>>(() =>
    Object.fromEntries(CATEGORY_ORDER.map((c) => [c, toDraft(initialCategories?.[c])])),
  )

  const totalAmount = amountOf(total)
  const plannedSum = Object.values(categories).reduce((sum, v) => sum + amountOf(v), 0)
  const categoryError =
    totalAmount > 0 && plannedSum > totalAmount ? "Category plans add up to more than the total budget." : null
  const disabledReason = getBudgetSaveDisabledReason(unformatAmountInput(total)) ?? categoryError
  const { saveError, guardSave, clearSaveError } = useSaveError()

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    if (disabledReason || isSubmitting) return
    const budgetCategories: Record<string, number> = {}
    for (const [c, v] of Object.entries(categories)) {
      if (amountOf(v) > 0) budgetCategories[c] = amountOf(v)
    }
    void guardSave(() => onSubmit({ budget: totalAmount, budgetCategories }))
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-6" aria-busy={isSubmitting}>
      <fieldset disabled={isSubmitting} className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <FormFieldLabel htmlFor="budget-total" required>
            Total budget ({currency})
          </FormFieldLabel>
          <Input
            id="budget-total"
            inputMode="decimal"
            autoFocus
            value={total}
            onChange={(e) => {
              setTotal(formatAmountInput(e.target.value, decimals))
              clearSaveError()
            }}
            placeholder="e.g. 10,000,000"
            className="tabular-nums"
          />
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-sm font-extrabold text-foreground">
              Plan by category
              <FieldMark optional />
            </p>
            <span className={cn("text-xs tabular-nums", categoryError ? "font-extrabold text-destructive" : "text-muted-foreground")}>
              {formatMoney(plannedSum, currency)} planned
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2">
            {CATEGORY_ORDER.map((category) => {
              const cfg = getCategoryColor(category)
              return (
                <label
                  key={category}
                  className={cn(fieldGroupClass, "gap-3 px-4")}
                >
                  <span className={cn("size-2.5 shrink-0 rounded-full", cfg.bar)} aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate text-sm text-foreground">{cfg.label}</span>
                  <Input
                    variant="bare"
                    inputMode="decimal"
                    value={categories[category] ?? ""}
                    onChange={(e) => {
                      setCategories((cur) => ({ ...cur, [category]: formatAmountInput(e.target.value, decimals) }))
                      clearSaveError()
                    }}
                    placeholder="0"
                    aria-label={`${cfg.label} planned amount`}
                    className="w-36 text-right tabular-nums"
                  />
                </label>
              )
            })}
          </div>
        </div>
      </fieldset>

      <ActionDisabledHint id="budget-save-disabled-reason" reason={total ? disabledReason : categoryError} />
      <FormActions
        submitLabel="Save budget"
        isSubmitting={isSubmitting}
        submitDisabled={Boolean(disabledReason)}
        submitAriaDescribedBy={disabledReason ? "budget-save-disabled-reason" : undefined}
        onCancel={onCancel}
        error={saveError?.message}
        errorKey={saveError?.key}
      />
    </form>
  )
}
