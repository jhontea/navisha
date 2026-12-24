"use client"

import { useState } from "react"
import Link from "next/link"
import { useParams, useSearchParams } from "next/navigation"
import { ArrowLeftRight, ChevronRight } from "lucide-react"

import { ResponsiveSheet } from "@/components/ResponsiveSheet"
import { buttonVariants } from "@/components/ui/button"
import { BudgetForm, type BudgetFormValues } from "@/features/expense/components/BudgetForm"
import { BudgetSkeleton } from "@/features/expense/components/BudgetSkeleton"
import { BudgetSummary } from "@/features/expense/components/BudgetSummary"
import { DailySpending, DailySpendingSkeleton } from "@/features/expense/components/DailySpending"
import { ExpenseSection, type ExpenseSheet } from "@/features/expense/components/ExpenseSection"
import { useExpenses } from "@/features/expense/hooks/useExpenses"
import { buildDailyTotals } from "@/features/expense/lib/budget"
import { useTrip, useUpdateTrip } from "@/features/trip/hooks/useTrips"
import { toLocalISODate } from "@/features/trip/lib/status"
import { toast } from "@/lib/toast"
import { useNow } from "@/lib/useNow"

export function BudgetScreen() {
  const { id } = useParams<{ id: string }>()
  const { data: trip, isLoading } = useTrip(id)
  const expenses = useExpenses(id)
  const { mutateAsync: updateTrip, isPending: isUpdating } = useUpdateTrip(id)
  const [editingBudget, setEditingBudget] = useState(false)
  // `?add` opens the form at once: the "Add expense" link on the Trips page.
  const openForm = useSearchParams().has("add")
  const [sheet, setSheet] = useState<ExpenseSheet>(openForm ? { mode: "add" } : null)
  // The day whose expenses are listed; null lists them all, undefined is "not chosen yet".
  const [picked, setPicked] = useState<string | null>()
  const today = toLocalISODate(useNow())

  // A failure throws to BudgetForm, which shows it inline.
  const saveBudget = async ({ budget, budgetCategories }: BudgetFormValues) => {
    if (!trip) return
    await updateTrip({
      title: trip.title,
      description: trip.description,
      start_date: trip.start_date,
      end_date: trip.end_date,
      base_currency: trip.base_currency,
      budget,
      budget_categories: budgetCategories,
      cover_image_url: trip.cover_image_url,
      notes: trip.notes,
    })
    setEditingBudget(false)
    toast("Budget updated.")
  }

  if (isLoading || !trip) return <BudgetSkeleton />

  const items = expenses.data?.items ?? []
  const daily = buildDailyTotals(items, trip.days)
  // Start on today when something was spent today, like the itinerary does.
  const todayTotal = daily.days.find((d) => d.date === today)?.total ?? 0
  const day = picked === undefined ? (todayTotal > 0 ? today : null) : picked

  return (
    <main className="mx-auto grid w-full max-w-max-width grid-cols-[minmax(0,1fr)] gap-4 px-edge pt-4 md:grid-cols-[minmax(0,1.06fr)_minmax(0,1fr)] md:grid-rows-[auto_1fr] md:gap-6 md:pt-6">
      <BudgetSummary trip={trip} onAddExpense={() => setSheet({ mode: "add" })} onEditBudget={() => setEditingBudget(true)} />

      <div className="flex min-w-0 flex-col gap-4 md:col-start-2 md:row-span-2 md:row-start-1 md:gap-6">
        {trip.days.length > 0 &&
          (expenses.data ? (
            <DailySpending daily={daily} currency={trip.base_currency} today={today} selected={day} onSelect={setPicked} />
          ) : (
            // A failed list says so below.
            !expenses.isError && <DailySpendingSkeleton />
          ))}
        <ExpenseSection
          tripId={id}
          tripBaseCurrency={trip.base_currency}
          tripStartDate={trip.start_date}
          tripEndDate={trip.end_date}
          day={day}
          onDayChange={setPicked}
          sheet={sheet}
          onSheetChange={setSheet}
        />
      </div>

      <Link href="/currency" className={buttonVariants({ variant: "white", className: "self-start" })}>
        <ArrowLeftRight aria-hidden="true" />
        Currency converter
        <ChevronRight aria-hidden="true" />
      </Link>

      <ResponsiveSheet
        open={editingBudget}
        onOpenChange={(open) => !open && !isUpdating && setEditingBudget(false)}
        title={trip.budget > 0 ? "Edit budget" : "Set budget"}
        description={`Amounts are in ${trip.base_currency}, the trip's base currency.`}
      >
        {editingBudget && (
          <BudgetForm
            currency={trip.base_currency}
            initialBudget={trip.budget}
            initialCategories={trip.budget_categories}
            isSubmitting={isUpdating}
            onCancel={() => setEditingBudget(false)}
            onSubmit={saveBudget}
          />
        )}
      </ResponsiveSheet>
    </main>
  )
}
