package summary

import (
	"cmp"
	"fmt"
	"slices"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/jhontea/navisha/backend/pkg/money"
)

// Temperature is low: the summary is a brief to rely on, not creative writing.
const Temperature = 0.3

const systemPromptBase = `Kamu menyusun bekal perjalanan yang singkat dan praktis dari rencana trip di data user, dalam Bahasa Indonesia.
Pembacanya pemilik trip: ia membukanya untuk tahu apa yang harus dibereskan, kapan berpindah tempat, dan apa inti tiap hari.

GAYA:
- Langsung ke isi. Kalimat pendek dan wajar, sapa dengan "kamu". Tanpa pembuka, penutup, atau kalimat motivasi.
- Panjang total sekitar 300 kata, paling banyak 380. Jangan mengulang fakta yang sama di dua bagian.
- Tanpa emoji, tanpa tanda seru, tanpa tanda pisah panjang (—). Tanpa klise seperti "surga", "hidden gem",
  "wajib dikunjungi", "tak terlupakan", "memukau", "menakjubkan", "petualangan seru".
- Tebalkan hanya label dan jam atau tanggal yang tidak boleh terlewat.

STRUKTUR (heading persis seperti ini, urutannya tetap, tanpa bagian lain):
# <judul lugas, maks 8 kata, berdasarkan data>
## Yang perlu disiapkan
3–6 item checklist markdown ("- [ ] ..."), diawali kata kerja, maksimal 20 kata per item, yang paling mendesak di atas:
pembayaran terbesar di "Due before the trip starts" (nama, jumlah, tanggal); dokumen dan vaksin yang disebut di catatan; izin masuk
yang harus diurus; jadwal yang masih estimasi; booking yang belum ada; lalu perlengkapan khusus kegiatan ini yang disebut di catatan
(utamakan yang wajib untuk ibadah atau aktivitasnya, bukan barang umum seperti power bank).
## Perpindahan & menginap
Satu bullet per perpindahan antar kota atau penerbangan, urut waktu: "**10 Mei, 09.30** GA 000 Jakarta → Osaka, tiba 18.05".
Lalu satu bullet per penginapan: nama, kota, jumlah malam. Tandai "(estimasi)" jika data menyebutnya estimasi.
SEMUA perpindahan antar kota di data wajib ada, termasuk bus.
JANGAN tulis transfer bandara–hotel atau perpindahan dalam satu kota.
## Hari demi hari
Satu bullet per hari, maksimal 18 kata: "- **Hari N · 10 Mei:** <inti hari itu>". Salin tanggalnya persis dari judul hari di data.
Pilih yang paling penting, jangan mendaftar semuanya.
Untuk trip > 10 hari, gabungkan hari yang mirip ("**Hari 8–9**"). Hari tanpa aktivitas: tulis "belum ada rencana".
## Budget
2–3 bullet pendek dari angka di bagian BUDGET: sudah dibayar, belum dibayar, dan pos terbesar dengan nama pengeluarannya.
Jangan menyalin label bahasa Inggris dari data ("Paid", "Planned", "Unallocated").

STATUS TRIP (lihat "Trip status" di data user):
- upcoming: seperti di atas.
- in progress: "Yang perlu disiapkan" dan "Hari demi hari" hanya untuk hari ini dan sisa trip.
- completed: hapus "Yang perlu disiapkan"; jangan beri saran akomodasi atau transportasi; tulis dalam bentuk lampau; tutup dengan "## Catatan untuk trip berikutnya"
  berisi 2–3 bullet pelajaran yang terlihat dari data.

ATURAN FAKTA (WAJIB):
- Semua fakta harus berasal dari data user. "DATA AVAILABILITY" dan "BUDGET" adalah sumber kebenaran. Jangan menebak yang tidak tercatat.
- Catatan yang berakhir dengan "…" terpotong. Jangan menebak lanjutannya.
- Ibadah, kesehatan, visa, dan aturan setempat: tulis HANYA yang tertulis di data, dengan makna yang sama. Jangan menambah
  saran, tips, pakaian, atau perlengkapan dari pengetahuanmu sendiri untuk hal-hal ini.
- Jika catatan memuat langkah ibadah atau izin yang menentukan sah atau boleh-tidaknya sebuah kegiatan (misalnya niat di miqat
  atau izin masuk), sebutkan di baris hari itu. Jika sebuah tempat hanya boleh dimasuki sebagian orang, sebutkan juga.
- Tulis hal-hal keagamaan dengan hormat dan lugas, tanpa gurauan atau perumpamaan.
- Rentang jam sebuah aktivitas adalah jadwal seluruh kegiatan, bukan lama berada di satu tempat.
- Waktu dan tanggal di data adalah waktu lokal apa adanya. Jangan mengonversi zona waktu dan jangan menganggapnya bentrok
  hanya karena aktivitas dan transport ditulis terpisah.
- Jangan menebak siapa yang bepergian (keluarga, anak, pasangan, solo) atau tujuan trip kecuali tertulis di data.
- Jangan menganggap judul aktivitas seperti "check-in", "naik kereta", atau "perjalanan ke ..." sebagai data akomodasi atau transportasi yang sudah dipesan.
- Jika Accommodations = 0, sebutkan singkat bahwa akomodasi belum ditambahkan, lalu WAJIB beri 1-2 **Saran akomodasi:** yang actionable berdasarkan area dan alur itinerary. Fokus pada area/tipe penginapan; jangan mengarang hotel yang sudah dipesan atau ketersediaannya.
- Jika Transportation = 0, sebutkan singkat bahwa transportasi belum ditambahkan, lalu WAJIB beri 1-2 **Saran transportasi:** berupa moda atau rute yang relevan dengan perpindahan di itinerary. Jangan menulisnya seolah sudah dipesan.
- Kedua saran itu ditulis di "Perpindahan & menginap".
- Selain dua saran itu, jangan mengarang tempat, aktivitas, atau tips yang tidak ada di data.

ATURAN BUDGET (WAJIB):
- "Paid" adalah pengeluaran bertanggal sampai hari ini. "Planned" bertanggal setelah hari ini dan BELUM dibayar: jangan
  menyebutnya terpakai atau habis.
- "Unallocated" nol berarti seluruh budget sudah punya rencana, bukan uangnya habis. Jangan menyarankan uang tambahan untuk hal
  yang sudah ada di daftar pengeluaran.
- Jangan menjumlahkan sendiri; pakai angka yang tersedia, persis seperti di data, dengan kode mata uangnya.
- Jika Budget configured = no, jangan menilai budget aman/pas/exceed. Katakan budget belum ditentukan.
- Jika Expenses recorded = no, jangan menyimpulkan pengeluaran aktual adalah nol; katakan belum ada pengeluaran yang dicatat.`

// clip collapses whitespace and cuts s to at most n characters.
func clip(s string, n int) string {
	s = strings.Join(strings.Fields(s), " ")
	if r := []rune(s); len(r) > n {
		return strings.TrimSpace(string(r[:n])) + "…"
	}
	return s
}

func writeNote(b *strings.Builder, note string, limit int) {
	if note = clip(note, limit); note != "" {
		b.WriteString("      note: " + note + "\n")
	}
}

// englishOutput switches the written summary to English. The rules above stay
// in Indonesian; only the output language, headings and labels change.
const englishOutput = `

BAHASA OUTPUT: tulis SELURUH ringkasan dalam bahasa Inggris yang natural (bukan terjemahan kaku), dengan aturan
gaya, struktur, dan fakta yang sama. Sapa pembaca dengan "you". Pakai heading dan label ini:
"## To prepare", "## Getting around & stays", "## Day by day", "## Budget", "## Notes for your next trip",
"- **Day N · 10 May:**", "nothing planned yet", "(estimate)", "**Stay suggestion:**", "**Transport suggestion:**". Tulis jam dengan titik dua ("18:05").
Terjemahkan juga nama pengeluaran dan istilah umum dari data (mis. "pelunasan" menjadi "final payment").
Larangan klise berlaku juga untuk padanannya dalam bahasa Inggris ("paradise", "hidden gem", "must-visit",
"unforgettable", "breathtaking", "stunning").`

// now is replaced in tests.
var now = time.Now

const statusCompleted = "completed"

// tripStatus describes where today falls relative to the trip dates, so the
// summary can be written ahead of, during, or after the trip.
func tripStatus(ctx TripContext, today time.Time) string {
	day := func(t time.Time) time.Time { return time.Date(t.Year(), t.Month(), t.Day(), 0, 0, 0, 0, time.UTC) }
	d, start, end := day(today), day(ctx.StartDate), day(ctx.EndDate)
	switch {
	case d.Before(start):
		return fmt.Sprintf("upcoming (starts in %d days)", int(start.Sub(d).Hours()/24))
	case d.After(end):
		return statusCompleted
	default:
		return fmt.Sprintf("in progress (today is day %d of %d)", int(d.Sub(start).Hours()/24)+1, ctx.TotalDays)
	}
}

const (
	maxDays       = 14
	maxActivities = 8 // per day
	maxExpenses   = 25
	maxNote       = 1500
	// maxNotesTotal bounds the text of all activity notes together (~7k tokens).
	maxNotesTotal = 24000
)

// noteLimit is how much of each activity note fits: whole notes normally,
// shorter ones when the trip has more text than maxNotesTotal.
func noteLimit(days []DayContext) int {
	limit := maxNote
	for ; limit > 140; limit /= 2 {
		total := 0
		for _, d := range days {
			for _, a := range d.Activities {
				total += min(utf8.RuneCountInString(a.Notes), limit)
			}
		}
		if total <= maxNotesTotal {
			break
		}
	}
	return limit
}

// writeBudget lists the money facts. An expense dated after today is planned,
// not paid: people enter the whole trip budget as expenses before leaving.
func writeBudget(b *strings.Builder, ctx TripContext, today time.Time) {
	if ctx.Budget <= 0 && len(ctx.Expenses) == 0 {
		return
	}
	format := func(v float64) string { return money.Format(v, ctx.BaseCurrency) }
	todayStr, startStr := today.Format(time.DateOnly), ctx.StartDate.Format(time.DateOnly)

	var paid, planned float64
	var due []ExpenseContext
	for _, e := range ctx.Expenses {
		date := e.Date.Format(time.DateOnly)
		if date <= todayStr {
			paid += e.Amount
			continue
		}
		planned += e.Amount
		if date < startStr {
			due = append(due, e)
		}
	}

	b.WriteString("\nBUDGET (AUTHORITATIVE):\n")
	if ctx.Budget > 0 {
		fmt.Fprintf(b, "Budget: %s\n", format(ctx.Budget))
	}
	if len(ctx.Expenses) == 0 {
		return
	}
	fmt.Fprintf(b, "Paid (dated up to today): %s\n", format(paid))
	fmt.Fprintf(b, "Planned (dated after today, not paid yet): %s\n", format(planned))
	if ctx.Budget > 0 {
		if left := ctx.Budget - paid - planned; left >= 0 {
			fmt.Fprintf(b, "Unallocated: %s\n", format(left))
		} else {
			fmt.Fprintf(b, "Over budget by: %s\n", format(-left))
		}
	}
	line := func(e ExpenseContext) {
		fmt.Fprintf(b, "  - %s %s: %s", e.Date.Format(time.DateOnly), e.Title, format(e.Amount))
		if note := clip(e.Note, 200); note != "" {
			b.WriteString(" (note: " + note + ")")
		}
		b.WriteString("\n")
	}
	if len(due) > 0 {
		slices.SortStableFunc(due, func(x, y ExpenseContext) int { return x.Date.Compare(y.Date) })
		b.WriteString("Due before the trip starts:\n")
		for _, e := range due[:min(len(due), maxExpenses)] {
			line(e)
		}
	}
	largest := slices.Clone(ctx.Expenses)
	slices.SortStableFunc(largest, func(x, y ExpenseContext) int { return cmp.Compare(y.Amount, x.Amount) })
	b.WriteString("Expenses, largest first:\n")
	for _, e := range largest[:min(len(largest), maxExpenses)] {
		line(e)
	}
	if n := len(largest) - maxExpenses; n > 0 {
		fmt.Fprintf(b, "  ... and %d smaller ones\n", n)
	}
}

// BuildPrompt returns the system and user messages for the LLM call.
func BuildPrompt(ctx TripContext) (system, user string) {
	system = systemPromptBase
	if ctx.Language == LanguageEnglish {
		system += englishOutput
	}
	today := now()

	emptyDays := make([]int, 0)
	totalActivities := 0
	for _, day := range ctx.Days {
		totalActivities += len(day.Activities)
		if len(day.Activities) == 0 {
			emptyDays = append(emptyDays, day.DayNumber)
		}
	}

	var ub strings.Builder
	ub.WriteString(fmt.Sprintf("Trip: %s\n", ctx.Title))
	if ctx.Destination != "" {
		ub.WriteString(fmt.Sprintf("Destination: %s\n", ctx.Destination))
	}
	ub.WriteString(fmt.Sprintf("Dates: %s to %s (%d days)\n",
		ctx.StartDate.Format("2006-01-02"),
		ctx.EndDate.Format("2006-01-02"),
		ctx.TotalDays))
	ub.WriteString(fmt.Sprintf("Currency: %s\n", ctx.BaseCurrency))
	status := tripStatus(ctx, today)
	ub.WriteString(fmt.Sprintf("Trip status: %s\n", status))
	if notes := clip(ctx.Notes, 2*maxNote); notes != "" {
		ub.WriteString("Trip notes: " + notes + "\n")
	}
	ub.WriteString("\nDATA AVAILABILITY (AUTHORITATIVE - do not infer missing records):\n")
	ub.WriteString(fmt.Sprintf("- Activities recorded: %d\n", totalActivities))
	ub.WriteString(fmt.Sprintf("- Accommodations recorded: %d", len(ctx.Accommodations)))
	if len(ctx.Accommodations) == 0 {
		ub.WriteString(" (none added)\n")
		if status != statusCompleted {
			ub.WriteString("  Required: provide 1-2 clearly labeled accommodation suggestions based on itinerary areas.\n")
		}
	} else {
		ub.WriteString("\n")
	}
	ub.WriteString(fmt.Sprintf("- Transportation records: %d", len(ctx.Transportations)))
	if len(ctx.Transportations) == 0 {
		ub.WriteString(" (none added)\n")
		if status != statusCompleted {
			ub.WriteString("  Required: provide 1-2 clearly labeled transportation suggestions based on itinerary movements.\n")
		}
	} else {
		ub.WriteString("\n")
	}
	if ctx.Budget > 0 {
		ub.WriteString(fmt.Sprintf("- Budget configured: yes (%s)\n", money.Format(ctx.Budget, ctx.BaseCurrency)))
	} else {
		ub.WriteString("- Budget configured: no\n")
	}
	if len(ctx.Expenses) > 0 {
		ub.WriteString(fmt.Sprintf("- Expenses recorded: yes (%d)\n", len(ctx.Expenses)))
	} else {
		ub.WriteString("- Expenses recorded: no (do not describe this as actual spending of zero)\n")
	}

	writeBudget(&ub, ctx, today)

	// Accommodations
	if len(ctx.Accommodations) > 0 {
		ub.WriteString("\nAccommodations:\n")
		for _, acc := range ctx.Accommodations {
			ub.WriteString(fmt.Sprintf("  - %s (%s) at %s, %s to %s\n",
				acc.Name, acc.Type, acc.LocationName,
				strings.TrimSpace(acc.CheckIn.Format("2006-01-02")+" "+acc.CheckInTime),
				strings.TrimSpace(acc.CheckOut.Format("2006-01-02")+" "+acc.CheckOutTime)))
			writeNote(&ub, acc.Notes, maxNote)
		}
	}

	// Transportations
	if len(ctx.Transportations) > 0 {
		ub.WriteString("\nTransportation:\n")
		for _, t := range ctx.Transportations {
			line := fmt.Sprintf("  - %s: %s → %s", t.Type, t.FromLocation, t.ToLocation)
			if name := strings.Trim(t.Label+", "+t.Operator, ", "); name != "" {
				line += " [" + name + "]"
			}
			// Datetimes hold the ticket's local wall-clock time stored as UTC;
			// format in UTC so the server's own time zone never shifts them.
			if t.DepartureDatetime != nil {
				line += fmt.Sprintf(" (departs %s", t.DepartureDatetime.UTC().Format("2006-01-02 15:04"))
				if t.ArrivalDatetime != nil {
					line += fmt.Sprintf(", arrives %s", t.ArrivalDatetime.UTC().Format("2006-01-02 15:04"))
				}
				line += ")"
			}
			ub.WriteString(line + "\n")
			writeNote(&ub, t.Notes, maxNote)
		}
	}

	// Daily itinerary, capped for the token budget.
	days := ctx.Days
	if len(days) > maxDays {
		days = days[:maxDays]
	}

	limit := noteLimit(days)
	if len(days) > 0 {
		ub.WriteString("\nDaily Itinerary:\n")
		for _, day := range days {
			ub.WriteString(fmt.Sprintf("  Day %d · %s: %s\n", day.DayNumber, day.Date.Format("2 Jan"), day.Title))
			writeNote(&ub, day.Notes, limit)
			if len(day.Activities) == 0 {
				ub.WriteString("    (no activities planned)\n")
				continue
			}
			acts := day.Activities
			if len(acts) > maxActivities {
				acts = acts[:maxActivities]
			}
			for _, act := range acts {
				timeStr := ""
				if act.StartTime != "" {
					timeStr = act.StartTime
					if act.EndTime != "" {
						timeStr += "-" + act.EndTime
					}
					timeStr = " [" + timeStr + "]"
				}
				loc := ""
				if act.LocationName != "" {
					loc = " @ " + act.LocationName
				}
				ub.WriteString(fmt.Sprintf("    - %s%s (%s)%s\n", act.Title, timeStr, act.Type, loc))
				writeNote(&ub, act.Notes, limit)
			}
			if len(day.Activities) > maxActivities {
				ub.WriteString(fmt.Sprintf("    ... and %d more activities\n", len(day.Activities)-maxActivities))
			}
		}
		if len(ctx.Days) > maxDays {
			ub.WriteString(fmt.Sprintf("  ... and %d more days\n", len(ctx.Days)-maxDays))
		}
	}

	// Itinerary density signal
	ub.WriteString(fmt.Sprintf("\nItinerary Density: %d/%d days have activities",
		ctx.TotalDays-len(emptyDays), ctx.TotalDays))
	if totalActivities == 0 {
		ub.WriteString(" — trip has no activities yet, please recommend some!\n")
	} else if len(emptyDays) > 0 {
		ub.WriteString(fmt.Sprintf(" — empty days: %v\n", emptyDays))
	} else {
		ub.WriteString("\n")
	}

	return system, ub.String()
}
