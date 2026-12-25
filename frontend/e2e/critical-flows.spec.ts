import { expect, test } from "@playwright/test"

import { API, createTrip, isoDate, signIn } from "./helpers"

test.describe("critical flows", () => {
  test.beforeEach(async ({ page }, testInfo) => {
    await signIn(page, testInfo)
  })

  test("create a trip from scratch", async ({ page }) => {
    await page.goto("/trips")
    await page.getByRole("link", { name: "Start from scratch" }).click()
    await expect(page).toHaveURL(/\/trips\/new$/)

    await page.locator("#trip-title").fill("E2E weekend in Kyoto")

    // Pick the 10th to the 12th of next month in the travel date picker.
    const next = new Date()
    next.setMonth(next.getMonth() + 1, 10)
    const label = (day: number) =>
      new Date(next.getFullYear(), next.getMonth(), day).toLocaleDateString("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
      })
    await page.getByRole("button", { name: /Travel dates/ }).click()
    const picker = page.getByRole("dialog")
    await picker.getByRole("button", { name: "Next month" }).click()
    await picker.getByRole("button", { name: label(10), exact: true }).click()
    // The end date may open a second picker step; pick it in whichever dialog is shown.
    await page.getByRole("dialog").getByRole("button", { name: label(12), exact: true }).click()

    await page.getByRole("button", { name: "Create trip" }).click()

    await expect(page).toHaveURL(/\/trips\/[0-9a-f-]{36}$/)
    // TripHeader renders one h1 for phones and one for desktop; check the shown one.
    await expect(page.locator("h1:visible", { hasText: "E2E weekend in Kyoto" })).toBeVisible()
    await expect(page.getByRole("radio", { name: /^Day 1,/ })).toBeVisible()
  })

  test("add an activity to a day", async ({ page }) => {
    const tripId = await createTrip(page, {
      title: "E2E activity trip",
      start_date: isoDate(20),
      end_date: isoDate(21),
    })
    await page.goto(`/trips/${tripId}`)

    // An empty day shows its add actions inline instead of the "Add to Day" menu.
    await page.getByRole("button", { name: "Add activity", exact: true }).click()

    const sheet = page.getByRole("dialog")
    await sheet.getByRole("radiogroup", { name: "Activity type" }).getByRole("radio", { name: "Note" }).click()
    await sheet.locator("#activity-title").fill("Pack the rail pass")
    await sheet.getByPlaceholder("Write your notes here…").fill("Passport and charger too.")
    await sheet.getByRole("button", { name: "Add activity" }).click()

    await expect(sheet).toBeHidden()
    await expect(page.getByText("Pack the rail pass")).toBeVisible()

    // Saved on the server, not only in the cache.
    await page.reload()
    await expect(page.getByText("Pack the rail pass")).toBeVisible()
  })

  test("add an expense and see the budget total", async ({ page }) => {
    const tripId = await createTrip(page, {
      title: "E2E budget trip",
      start_date: isoDate(30),
      end_date: isoDate(32),
      budget: 1_000_000,
    })
    await page.goto(`/trips/${tripId}/budget`)
    await expect(page.getByText("No expenses yet")).toBeVisible()

    await page.getByRole("button", { name: "Add expense" }).click()
    const sheet = page.getByRole("dialog")
    await sheet.getByRole("button", { name: /^Food/ }).click()
    await sheet.locator("#expense-title").fill("Ramen dinner")
    await sheet.locator("#expense-amount").fill("150000")
    await sheet.getByRole("button", { name: "Add expense" }).click()
    await expect(sheet).toBeHidden()

    await expect(page.getByText("Ramen dinner")).toBeVisible()
    // The trip is a month away, so its costs count as planned, not paid.
    const budget = page.locator("section", { has: page.getByRole("heading", { name: "Paid so far" }) })
    await expect(budget).toContainText("Rp 150,000 not paid yet")
    await expect(budget).toContainText("Rp 850,000 of the budget not planned")
  })

  test("move plans with the dates keeps each activity on its day", async ({ page }) => {
    // Mid next month, so the date picker opens on the trip's month and every day is in it.
    const next = new Date()
    next.setMonth(next.getMonth() + 1, 1)
    const iso = (day: number) =>
      `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`
    const label = (day: number) =>
      new Date(next.getFullYear(), next.getMonth(), day).toLocaleDateString("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
      })
    const tripId = await createTrip(page, { title: "E2E shift trip", start_date: iso(10), end_date: iso(11) })
    const days = async () => {
      const res = await page.request.get(`${API}/trips/${tripId}`)
      expect(res.ok()).toBeTruthy()
      return ((await res.json()) as { days: { id: string; date: string; day_number: number }[] }).days
    }
    const [day1] = await days()
    const created = await page.request.post(`${API}/days/${day1.id}/activities`, {
      data: { type: "note", title: "Visit the night market", payload: { content: "Bring cash." } },
    })
    expect(created.ok(), await created.text()).toBeTruthy()

    // Move it to Day 2 first, so the trip has a plan away from Day 1.
    await page.goto(`/trips/${tripId}`)
    await page.getByRole("button", { name: "Actions for Visit the night market" }).click()
    await page.getByRole("menuitem", { name: "Move to another day" }).click()
    await page.getByRole("dialog").getByRole("button", { name: /^Day 2\b/ }).click()
    await expect(page.getByRole("dialog")).toBeHidden()

    // Same length, one day later: "Move plans with the dates" starts ticked.
    await page.locator("button[aria-label='Trip actions']:visible").click()
    await page.getByRole("menuitem", { name: "Edit trip" }).click()
    const sheet = page.getByRole("dialog", { name: "Edit trip" })
    await sheet.getByRole("button", { name: /Travel dates/ }).click()
    const picker = page.getByRole("dialog", { name: "Choose dates" })
    await picker.getByRole("button", { name: label(11), exact: true }).click()
    // Half a range: no choice to make yet.
    await expect(sheet.getByRole("button", { name: /Move plans with the dates/ })).toBeHidden()
    await page.getByRole("dialog", { name: "Choose dates" }).getByRole("button", { name: label(12), exact: true }).click()
    await expect(sheet.getByRole("button", { name: /Move plans with the dates/ })).toHaveAttribute("aria-pressed", "true")
    await expect(sheet).toContainText("move 1 day later")
    await sheet.getByRole("button", { name: "Save changes" }).click()
    await expect(sheet).toBeHidden()

    // Saved on the server: the days moved and the activity is still on Day 2.
    expect((await days()).map((day) => day.date)).toEqual([iso(11), iso(12)])
    await page.reload()
    const day2 = page.getByRole("radio", { name: /^Day 2,/ })
    await expect(day2).toHaveAccessibleName(new RegExp(`^Day 2, \\w+ 12 `))
    await day2.click()
    await expect(page.getByText("Visit the night market")).toBeVisible()
  })
})
