"use client"

import { SUPPORTED_CURRENCIES } from "@/lib/currency"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/NativeSelect"
import { Chip } from "@/components/Chip"
import React, { useEffect, useRef, useState } from "react"
import { ArrowLeftRight } from "lucide-react"
import { Controller, useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { currencyDecimals, formatAmountInput, formatAmountValue, formatMoney, unformatAmountInput } from "@/lib/money"
import {
  FormFieldError,
  FormFieldLabel,
} from "@/components/forms/FormFieldState"
import { FormActions } from "@/components/forms/FormActions"
import { useSaveError } from "@/components/forms/useSaveError"
import { useConvert } from "@/features/currency/hooks/useCurrency"
import {
  EXPENSE_CATEGORIES,
  type CreateExpenseInput,
  type Expense,
  type ExpenseCategory,
} from "../types"
import { defaultTripDate } from "@/lib/calendar"
import { getCategoryColor } from "../categoryColors"
import { isCategoryTitle, titleToSave } from "../lib/expenseForm"

// A second click of a double click lands on the emptied form: ignore it instead of saying "Amount is required".
const DOUBLE_CLICK_MS = 500

const schema = z.object({
  title: z.string().max(200),
  amount: z
    .string()
    .min(1, "Amount is required")
    .refine((v) => Number(v) > 0, "Amount must be > 0"),
  currency: z.enum(SUPPORTED_CURRENCIES),
  category: z.enum(["accommodation", "transport", "food", "activity", "souvenir", "shopping", "other"]),
  expense_date: z.string().optional(),
  note: z.string().max(500).optional(),
})

type FormValues = z.infer<typeof schema>

interface Props {
  initial?: Expense
  tripBaseCurrency: string
  /** Trip dates, so a new expense starts on a trip day instead of today. */
  tripStartDate?: string
  tripEndDate?: string
  /** Currency of the expense added last; follows the list while nothing is typed or picked. */
  defaultCurrency?: string | null
  onSubmit: (input: CreateExpenseInput) => Promise<unknown>
  /** Adds "Save & add another" in place of Cancel: saves and keeps the form open. */
  onSaveAnother?: (input: CreateExpenseInput) => Promise<unknown>
  onCancel: () => void
  isSubmitting: boolean
}

export function ExpenseForm({
  initial,
  tripBaseCurrency,
  tripStartDate,
  tripEndDate,
  defaultCurrency,
  onSubmit,
  onSaveAnother,
  onCancel,
  isSubmitting,
}: Props) {
  const { register, handleSubmit, control, setValue, getValues, reset, watch, formState: { errors } } =
    useForm<FormValues>({
      resolver: zodResolver(schema),
      defaultValues: {
        // A title that is only the category name shows empty, so it follows a new category.
        title: initial && !isCategoryTitle(initial.title, initial.category) ? initial.title : "",
        amount: initial ? String(initial.amount) : "",
        currency: (initial?.currency as FormValues["currency"]) ??
          (defaultCurrency as FormValues["currency"] | null | undefined) ??
          (SUPPORTED_CURRENCIES.includes(tripBaseCurrency as FormValues["currency"])
            ? (tripBaseCurrency as FormValues["currency"])
            : "IDR"),
        category: initial?.category ?? "food",
        expense_date: initial?.expense_date ?? defaultTripDate(tripStartDate, tripEndDate),
        note: initial?.note ?? "",
      },
    })

  const [displayAmount, setDisplayAmount] = useState(
    initial ? formatAmountValue(initial.amount, currencyDecimals(initial.currency)) : ""
  )

  const rawAmount = useWatch({ control, name: "amount" })
  const amount = Number(rawAmount)
  const currency = useWatch({ control, name: "currency" })
  const selectedCategory = useWatch({ control, name: "category" })
  const previewEnabled = currency !== tripBaseCurrency && amount > 0
  const { data: preview } = useConvert(
    currency,
    tripBaseCurrency,
    previewEnabled ? amount : 0,
  )

  const { saveError, guardSave } = useSaveError(watch)
  const [action, setAction] = useState<"close" | "another">("close")
  const currencyPicked = useRef(false)
  const clearedAt = useRef(0)
  const amountRef = useRef<HTMLInputElement>(null)
  const focusAmount = useRef(false)
  const [savedCount, setSavedCount] = useState(0)

  // `?add` opens the form before the list arrives, and the list may reload while it is open:
  // follow the last used currency only while nothing is typed and no currency was picked.
  useEffect(() => {
    if (defaultCurrency && !currencyPicked.current && !getValues("amount")) {
      setValue("currency", defaultCurrency as FormValues["currency"])
    }
  }, [defaultCurrency, getValues, setValue])

  // The fieldset is disabled while saving and its fields can't take focus: wait until it opens.
  useEffect(() => {
    if (!isSubmitting && focusAmount.current) {
      focusAmount.current = false
      amountRef.current?.focus()
    }
  }, [isSubmitting, savedCount])

  const toInput = (v: FormValues): CreateExpenseInput => ({
    title: titleToSave(v.title, v.category),
    amount: Number(v.amount),
    currency: v.currency,
    category: v.category as ExpenseCategory,
    expense_date: v.expense_date || undefined,
    note: v.note || undefined,
  })

  const submit = (v: FormValues) => {
    setAction("close")
    return guardSave(() => onSubmit(toInput(v)))
  }

  // Keeps currency, date and category for the next expense; empties the rest.
  const submitAnother = (v: FormValues) => {
    setAction("another")
    return guardSave(async () => {
      await onSaveAnother!(toInput(v))
      currencyPicked.current = true
      reset({ ...v, amount: "", title: "", note: "" })
      setDisplayAmount("")
      clearedAt.current = Date.now()
      focusAmount.current = true
      setSavedCount((n) => n + 1)
    })
  }

  return (
    <form onSubmit={handleSubmit(submit)} className="flex flex-col gap-5" aria-busy={isSubmitting}>
      <fieldset disabled={isSubmitting} className="flex flex-col gap-5">
      {/* Amount and currency, with what it is in the trip currency */}
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-2">
          <FormFieldLabel htmlFor="expense-amount" required>Amount</FormFieldLabel>
          <input {...register("amount")} type="hidden" />
          <Input
            ref={amountRef}
            id="expense-amount"
            aria-required="true"
            type="text"
            inputMode="decimal"
            aria-invalid={Boolean(errors.amount)}
            aria-describedby={errors.amount ? "expense-amount-error" : undefined}
            value={displayAmount}
            placeholder="0"
            onChange={(e) => {
              const formatted = formatAmountInput(e.target.value, currencyDecimals(currency))
              setDisplayAmount(formatted)
              setValue("amount", unformatAmountInput(formatted), { shouldValidate: true })
            }}
          />
          <FormFieldError id="expense-amount-error">{errors.amount?.message}</FormFieldError>
        </div>
        <div className="flex flex-col gap-2">
          <FormFieldLabel htmlFor="expense-currency" required>Currency</FormFieldLabel>
          <Controller
            control={control}
            name="currency"
            render={({ field }) => (
              <NativeSelect
                id="expense-currency"
                aria-required="true"
                {...field}
                onChange={(e) => {
                  currencyPicked.current = true
                  field.onChange(e)
                  // Re-cut what was typed to the new currency's decimals.
                  const formatted = formatAmountInput(displayAmount, currencyDecimals(e.target.value))
                  setDisplayAmount(formatted)
                  setValue("amount", unformatAmountInput(formatted), { shouldValidate: Boolean(formatted) })
                }}
                aria-invalid={Boolean(errors.currency)}
                aria-describedby={errors.currency ? "expense-currency-error" : undefined}
              >
                {SUPPORTED_CURRENCIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </NativeSelect>
            )}
          />
          <FormFieldError id="expense-currency-error">{errors.currency?.message}</FormFieldError>
        </div>
        {previewEnabled && preview && (
          <p className="col-span-2 flex items-center gap-3 rounded-xl bg-primary-soft px-4 py-3 text-sm text-primary-soft-foreground tabular-nums">
            <ArrowLeftRight className="size-5 shrink-0 text-primary" aria-hidden="true" />
            <span>
              About <b className="font-extrabold">{formatMoney(preview.converted_amount, tripBaseCurrency)}</b> (1 {currency} ={" "}
              {preview.rate.toLocaleString("en-US", { maximumFractionDigits: 4 })} {tripBaseCurrency})
            </span>
          </p>
        )}
      </div>

      {/* Category */}
      <div className="flex flex-col gap-2">
        <FormFieldLabel id="expense-category-label" required>Category</FormFieldLabel>
        <Controller
          control={control}
          name="category"
          render={({ field }) => (
            <div
              className="flex flex-wrap gap-2"
              role="group"
              aria-labelledby="expense-category-label"
              aria-describedby={errors.category ? "expense-category-error" : undefined}
            >
              {EXPENSE_CATEGORIES.map((cat) => (
                <Chip key={cat} pressed={field.value === cat} onClick={() => field.onChange(cat)}>
                  {getCategoryColor(cat).label}
                </Chip>
              ))}
            </div>
          )}
        />
        <FormFieldError id="expense-category-error">{errors.category?.message}</FormFieldError>
      </div>

      {/* Title (optional: empty saves the category name) */}
      <div className="flex flex-col gap-2">
        <FormFieldLabel htmlFor="expense-title" optional>Title</FormFieldLabel>
        <Input
          id="expense-title"
          {...register("title")}
          aria-invalid={Boolean(errors.title)}
          aria-describedby={errors.title ? "expense-title-error" : undefined}
          placeholder={getCategoryColor(selectedCategory).label}
        />
        <FormFieldError id="expense-title-error">{errors.title?.message}</FormFieldError>
      </div>

      {/* Date */}
      <div className="flex flex-col gap-2">
        <FormFieldLabel htmlFor="expense-date" optional>Date</FormFieldLabel>
        <Input
          id="expense-date"
          {...register("expense_date")}
          type="date"
          onClick={(e) => { try { (e.currentTarget as HTMLInputElement).showPicker?.() } catch {} }}
        />
      </div>

      {/* Note (optional) */}
      <div className="flex flex-col gap-2">
        <FormFieldLabel htmlFor="expense-note" optional>Note</FormFieldLabel>
        <Textarea
          id="expense-note"
          aria-invalid={Boolean(errors.note)}
          aria-describedby={errors.note ? "expense-note-error" : undefined}
          {...register("note")}
          rows={2}
          placeholder="e.g., Split with 3 friends, or referral code used"
          className="resize-none"
        />
        <FormFieldError id="expense-note-error">{errors.note?.message}</FormFieldError>
      </div>

      {/* Actions */}
      <FormActions
        onCancel={onCancel}
        secondary={onSaveAnother && {
          label: "Save & add another",
          busy: action === "another",
          onClick: () => {
            if (Date.now() - clearedAt.current < DOUBLE_CLICK_MS) return
            void handleSubmit(submitAnother)()
          },
        }}
        isSubmitting={isSubmitting}
        submitLabel={initial ? "Save changes" : "Add expense"}
        error={saveError?.message}
        errorKey={saveError?.key}
      />
      </fieldset>
    </form>
  )
}
