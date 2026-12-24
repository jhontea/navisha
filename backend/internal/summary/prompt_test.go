package summary

import (
	"strings"
	"testing"
	"time"
)

func date(y int, m time.Month, d int) time.Time { return time.Date(y, m, d, 0, 0, 0, 0, time.UTC) }

func setNow(t *testing.T, at time.Time) {
	t.Helper()
	old := now
	now = func() time.Time { return at }
	t.Cleanup(func() { now = old })
}

func assertContains(t *testing.T, text string, wants ...string) {
	t.Helper()
	for _, want := range wants {
		if !strings.Contains(text, want) {
			t.Errorf("prompt missing %q\n---\n%s", want, text)
		}
	}
}

// Expenses dated after today are plans. Counting them as spent made a fully
// planned trip read as "no money left". Amounts keep the currency's precision.
func TestBuildPrompt_SeparatesPaidFromPlanned(t *testing.T) {
	setNow(t, date(2026, 6, 10))
	ctx := newTripContext() // starts 1 July 2026
	ctx.Budget = 10_000_000
	ctx.Expenses = []ExpenseContext{
		{Title: "Deposit", Amount: 2_000_000.4, Date: date(2026, 6, 10)},
		{Title: "Final payment", Amount: 5_000_000, Date: date(2026, 6, 20), Note: "3 people"},
		{Title: "Souvenirs", Amount: 1_000_000, Date: date(2026, 7, 3)},
	}
	_, user := BuildPrompt(*ctx)
	assertContains(t, user,
		"Paid (dated up to today): 2,000,000 IDR",
		"Planned (dated after today, not paid yet): 6,000,000 IDR",
		"Unallocated: 2,000,000 IDR",
		"Due before the trip starts:\n  - 2026-06-20 Final payment: 5,000,000 IDR (note: 3 people)\nExpenses, largest first:\n  - 2026-06-20 Final payment",
	)
}

func TestBuildPrompt_SendsWholeNotesAndBookingDetails(t *testing.T) {
	ctx := newTripContext()
	long := strings.Repeat("a", 900) + " END"
	ctx.Notes = "trip " + long
	ctx.Days = []DayContext{{DayNumber: 1, Date: ctx.StartDate, Title: "Arrival", Notes: "day note",
		Activities: []ActivityContext{{Type: "note", Title: "Docs", Notes: long}}}}
	ctx.Accommodations = []AccommodationContext{{Name: "Hotel A", CheckIn: ctx.StartDate, CheckOut: ctx.EndDate, CheckInTime: "14:00", Notes: "breakfast included"}}
	ctx.Transportations = []TransportationContext{{Type: "train", Label: "KA 1", Operator: "KAI", FromLocation: "A", ToLocation: "B", Notes: "time is an estimate"}}
	_, user := BuildPrompt(*ctx)
	assertContains(t, user, "Trip notes: trip "+long, "note: "+long, "Day 1 · 1 Jul: Arrival", "day note",
		"2026-07-01 14:00 to", "breakfast included", "[KA 1, KAI]", "time is an estimate")
}

func TestNoteLimit_ShrinksWhenNotesAreHuge(t *testing.T) {
	day := func(n int) []DayContext {
		var acts []ActivityContext
		for range n {
			acts = append(acts, ActivityContext{Notes: strings.Repeat("é", maxNote)})
		}
		return []DayContext{{Activities: acts}}
	}
	if got := noteLimit(day(2)); got != maxNote {
		t.Errorf("small trip limit = %d, want %d", got, maxNote)
	}
	if got := noteLimit(day(100)); got*100 > maxNotesTotal {
		t.Errorf("limit %d lets 100 notes exceed %d", got, maxNotesTotal)
	}
}

func TestBuildPrompt_PracticalBrief(t *testing.T) {
	ctx := newTripContext()
	system, _ := BuildPrompt(*ctx)
	assertContains(t, system, "## Rute perjalanan", "## Di tiap kota", "## Hari-hari di <kota>", "## Momen utama", "## Yang perlu disiapkan", "## Budget",
		"- [ ]", "sekitar 450 kata", "Tanpa emoji", "HANYA yang tertulis di data")

	ctx.Language = LanguageEnglish
	system, _ = BuildPrompt(*ctx)
	assertContains(t, system, "## Your route", "## Place by place", "## Days in <city>", "## Highlights", "## To prepare")
}

func TestBuildPrompt_CompletedTripGetsNoBookingSuggestions(t *testing.T) {
	ctx := newTripContext()
	setNow(t, ctx.EndDate.AddDate(0, 0, 3))
	_, user := BuildPrompt(*ctx)
	if strings.Contains(user, "Required: provide") {
		t.Errorf("a finished trip needs no booking suggestions\n---\n%s", user)
	}
}

func TestTripStatus(t *testing.T) {
	ctx := *newTripContext()
	ctx.StartDate = time.Date(2026, 5, 10, 0, 0, 0, 0, time.UTC)
	ctx.EndDate = time.Date(2026, 5, 19, 0, 0, 0, 0, time.UTC)
	ctx.TotalDays = 10
	cases := map[string]time.Time{
		"upcoming (starts in 9 days)":        time.Date(2026, 5, 1, 15, 0, 0, 0, time.UTC),
		"in progress (today is day 3 of 10)": time.Date(2026, 5, 12, 8, 0, 0, 0, time.UTC),
		"completed":                          time.Date(2026, 10, 13, 0, 0, 0, 0, time.UTC),
	}
	for want, today := range cases {
		if got := tripStatus(ctx, today); got != want {
			t.Errorf("tripStatus(%s) = %q, want %q", today.Format("2006-01-02"), got, want)
		}
	}
}

func TestBuildPrompt_TransportTimesAreNotShifted(t *testing.T) {
	ctx := *newTripContext()
	dep := time.Date(2026, 5, 10, 6, 30, 0, 0, time.UTC).In(time.FixedZone("WIB", 7*3600))
	ctx.Transportations = []TransportationContext{{Type: "flight", FromLocation: "CGK", ToLocation: "NRT", DepartureDatetime: &dep}}
	_, user := BuildPrompt(ctx)
	if !strings.Contains(user, "departs 2026-05-10 06:30") {
		t.Errorf("departure time shifted by the time zone\n---\n%s", user)
	}
}
