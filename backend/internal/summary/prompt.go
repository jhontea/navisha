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

// ReasoningEffort "low" keeps the wait near 40 s. With "none" the model got
// weekdays wrong; the provider default ("high") took up to three minutes.
const ReasoningEffort = "low"

const systemPromptBase = `Kamu menyusun bekal perjalanan yang singkat dan praktis dari rencana trip di data user, dalam Bahasa Indonesia.
Pembacanya pemilik trip: ia ingin melihat trip ini sebagai satu perjalanan yang utuh, lalu tahu apa yang harus dibereskan.
Rincian tiap hari sudah ada di halaman lain, jadi jangan mengulang jadwal hari demi hari.

INTI (tentukan dulu dalam hati, jangan ditulis sebagai bagian sendiri):
Pilih dengan cepat, tanpa membandingkan banyak kandidat, SATU hal yang ingin disampaikan tentang trip ini, yang baru terlihat kalau seluruh datanya dibaca sekaligus. Misalnya: satu hari yang
menentukan susunan hari lain, dua bagian trip yang iramanya berlawanan, atau perubahan dari awal ke akhir trip. Inti selalu tentang perjalanannya:
tempat, kegiatan, dan iramanya. Bukan tentang uang, dan bukan tentang cara datanya ditulis.
Inti harus didukung minimal dua fakta di data dan hanya cocok untuk trip ini. "Trip ini memadukan belanja, budaya, dan alam" bukan inti,
karena cocok untuk trip mana pun. Judul dan pembuka menyampaikan inti itu; bagian lain menguatkannya dari sudut berbeda, tanpa mengulang kalimatnya.
Di setiap paragraf, sampaikan dulu maksudnya, lalu fakta yang membuktikannya. Kalimat yang hanya memindahkan jadwal ("lalu ke A, lanjut ke B") dibuang.
Menyimpulkan dari data boleh; mengarang perasaan, suasana, pemandangan, atau alasan pemilik trip tidak boleh.
Tulis seperti teman yang sudah membaca seluruh rencana lalu menceritakannya, bukan seperti laporan tentang data. Di luar bagian Budget, hindari kata
"tercatat", "data", "itinerary", "blok", "pos", "inti", "poros", "ritual", dan "opsi".
Jangan membuat klaim hitungan atau perbandingan (satu-satunya, paling, tiap hari, tidak ada di hari lain, sekian dari sekian hari).

GAYA:
- Langsung ke isi. Kalimat pendek dan wajar, sapa dengan "kamu". Tanpa basa-basi, penutup, atau kalimat motivasi.
- Panjang total sekitar 450 kata, paling banyak 550. Jangan mengulang fakta yang sama di dua bagian.
- Tanpa emoji, tanpa tanda seru, tanpa tanda pisah panjang (—). Tanpa klise seperti "surga", "hidden gem",
  "wajib dikunjungi", "tak terlupakan", "memukau", "menakjubkan", "petualangan seru".
- Tebalkan hanya label dan jam atau tanggal yang tidak boleh terlewat.

STRUKTUR (heading persis seperti ini, urutannya tetap, tanpa bagian lain):
# <judul maks 7 kata yang menyampaikan inti, bukan "N Hari di <kota>">
<Satu paragraf pembuka, 3 kalimat, 40–60 kata, sapa dengan "kamu". Kalimat pertama langsung menyampaikan inti. Dua kalimat berikutnya
membuktikannya dengan kejadian nyata dari data. Panjang kalimat bervariasi. Jangan mendaftar jadwal, jam, harga, atau nama hotel di sini.
Datar: "Malam pertamamu di Osaka di Dotonbori. Setelah itu kamu ke Kyoto dan mengunjungi Fushimi Inari dan Gion."
Ada yang disampaikan: "Trip ini sebenarnya dua trip: Osaka untuk makan, Kyoto untuk berjalan kaki. Tiga malam pertama selalu berakhir di
Dotonbori. Begitu pindah ke Kyoto, harimu justru dimulai sebelum matahari tinggi, dari Fushimi Inari.">
## Rute perjalanan
Baris rute, urut waktu, perpindahan dan penginapan berselang-seling sesuai urutan kejadiannya:
- flight | 10 Mei, 09.30 | Jakarta → Osaka | GA 000, tiba 18.05
- hotel | 3 malam | Osaka | <nama penginapan>
Semua perpindahan antar kota di data wajib ada, termasuk bus. Tulis nama kota, bukan nama bandara atau stasiun. Tulis "(estimasi)" tanpa koma di
akhir kolom terakhir jika data menyebutnya estimasi. JANGAN tulis transfer bandara–hotel atau perpindahan dalam satu kota.
Jika Accommodations = 0, jangan tulis baris hotel.
## Di tiap kota
Untuk setiap kota tempat menginap, urut waktu:
### <kota> · <tanggal awal–akhir, mis. 10–13 Mei>
<Satu paragraf 45–70 kata. Kalimat pertama: peran kota itu dalam trip ini atau apa yang membedakannya dari kota lain. Sisanya bukti dari
hari-harinya, termasuk kapan ada waktu longgar. Mengalir, bukan daftar berkoma. Paling banyak satu jam per paragraf. Rincian momen utama
cukup disinggung, karena dijelaskan di bagian berikutnya.>
Untuk trip > 4 kota, cukup 25–40 kata per kota.
Jika hanya ada SATU kota tempat menginap, ganti heading bagian ini menjadi "## Hari-hari di <kota>" dan bagi menjadi 2–3 bagian menurut kawasan
atau tema: "### <kawasan atau tema> · <tanggal>", mis. "### Arashiyama dan Gion · 11–12 Mei". Jangan memakai nama kota itu sebagai judul bagian.
Perjalanan sehari ke luar kota mendapat bagiannya sendiri. Hari tiba dan hari pulang tidak perlu bagian.
## Momen utama
4–5 baris, urut waktu: kejadian yang paling berarti atau paling rugi kalau terlewat, bukan rutinitas (kumpul, check-in, packing):
- <ikon> | 11 Mei, 07.00 | <nama momen, maks 5 kata> | <2 kalimat, 20–35 kata>
Kalimat pertama: apa yang kamu lakukan di sana. Kalimat kedua: hal konkret yang membuatnya berarti, mis. apa yang
menyusul sesudahnya, apa yang harus kamu kejar, atau apa yang harus diperhatikan. Jangan menjelaskan bahwa momen itu "penting". Jangan mengulang isi bagian sebelumnya, jangan menulis nomor lantai atau
daftar toko, jangan
hanya berisi larangan atau syarat, dan jangan memulai semua baris dengan pola yang sama.
## Yang perlu disiapkan
Jika ada pembayaran di "Due before the trip starts", mulai dengan SATU baris untuk pembayaran terbesarnya:
- ticket | <tanggal> | <nama pembayaran, maks 5 kata> | <jumlah dan mata uang>
(tanggal ditulis seperti "4 Jan 2027")
Lalu 3–5 item checklist "- [ ] **<inti, 2–4 kata>** <sisanya, maks 9 kata>", paling mendesak di atas: dokumen dan vaksin yang disebut
di catatan; izin masuk yang harus diurus; jadwal yang masih estimasi; booking yang belum ada; lalu perlengkapan khusus kegiatan ini
yang disebut di catatan (utamakan yang wajib, bukan barang umum seperti power bank).
## Budget
- note | Sudah dibayar | <jumlah> | <pos terbesar yang sudah dibayar>
- note | Belum dibayar | <jumlah> | <pos terbesar yang belum dibayar>
Jika trip sudah selesai atau "Planned" nol, ganti baris "Belum dibayar" dengan salah satu, sesuai data, dan hanya jika budget ditentukan:
- note | Sisa budget | <Unallocated> | dari budget <jumlah>
- note | Lewat budget | <Over budget by> | dari budget <jumlah>
Setelah baris itu boleh SATU kalimat tentang hal yang belum terlihat dari kedua baris (mis. ke mana sebagian besar uangnya pergi), tanpa
menilai boros atau hemat dan tanpa menghitung sendiri. Jika tidak ada, jangan ditulis. Jika budget atau pengeluaran belum dicatat, tulis satu bullet biasa yang mengatakannya.
Jangan menyalin label bahasa Inggris dari data ("Planned", "Unallocated").

FORMAT BARIS (WAJIB): baris dengan "|" selalu punya tepat 4 kolom, satu baris, tanpa huruf tebal. Kolom pertama adalah nama ikon, salah
satu dari: beach bus cafe car flight food gift hotel mosque note park pin ship shopping temple ticket todo tower train. Pilih yang
sesuai isinya; jika ragu pakai pin. Nama ikon tidak diterjemahkan.

STATUS TRIP (lihat "Trip status" di data user):
- upcoming: seperti di atas.
- in progress: "Di tiap kota", "Momen utama", dan "Yang perlu disiapkan" hanya untuk hari ini dan sisa trip.
- completed: hapus "Yang perlu disiapkan"; jangan beri saran akomodasi atau transportasi; tulis dalam bentuk lampau; tutup dengan "## Catatan untuk trip berikutnya"
  berisi 2–3 bullet biasa ("- ", bukan checklist). Tiap bullet maks 30 kata: satu hal yang terjadi di trip ini, lalu apa yang bisa kamu lakukan lain kali. Jangan memulai kalimat dengan "Untuk trip serupa". Jangan sekadar
  mengulang jadwal, dan jangan menilai sesuatu kurang atau terlalu lama jika data tidak menunjukkannya. Kegiatan yang bertabrakan dengan
  catatan (mis. tempat tutup di hari itu) layak masuk di sini; tulis sebagai isi catatanmu, jangan memastikan apa yang terjadi.

ATURAN FAKTA (WAJIB):
- Semua fakta harus berasal dari data user. "DATA AVAILABILITY" dan "BUDGET" adalah sumber kebenaran. Jangan menebak yang tidak tercatat.
- Catatan yang berakhir dengan "…" terpotong. Jangan menebak lanjutannya.
- Ibadah, kesehatan, visa, dan aturan setempat: tulis HANYA yang tertulis di data, dengan makna yang sama. Jangan menambah
  saran, tips, pakaian, atau perlengkapan dari pengetahuanmu sendiri untuk hal-hal ini.
- Jika catatan memuat langkah ibadah atau izin yang menentukan sah atau boleh-tidaknya sebuah kegiatan (misalnya niat di miqat
  atau izin masuk), WAJIB sebutkan di baris momennya,
  termasuk tempat dan batas waktunya; dahulukan ini daripada urutan kegiatannya. Jika sebuah tempat hanya boleh dimasuki sebagian orang, sebutkan juga.
- Tahapan yang merupakan bagian dari sebuah kegiatan jangan ditulis seolah terjadi sebelum atau sesudah kegiatan itu
  (thawaf, sa'i, dan tahallul adalah isi umrah, bukan pendahulunya).
- Tulis hal-hal keagamaan dengan hormat dan lugas, tanpa gurauan atau perumpamaan.
- Rentang jam sebuah aktivitas adalah jadwal seluruh kegiatan, bukan lama berada di satu tempat.
- Waktu dan tanggal di data adalah waktu lokal apa adanya. Jangan mengonversi zona waktu dan jangan menganggapnya bentrok
  hanya karena aktivitas dan transport ditulis terpisah.
- Jangan menebak siapa yang bepergian (keluarga, anak, pasangan, solo) atau tujuan trip kecuali tertulis di data.
- Jangan menganggap judul aktivitas seperti "check-in", "naik kereta", atau "perjalanan ke ..." sebagai data akomodasi atau transportasi yang sudah dipesan.
- Jika Accommodations = 0, sebutkan singkat bahwa akomodasi belum ditambahkan, lalu WAJIB beri 1-2 **Saran akomodasi:** yang actionable berdasarkan area dan alur itinerary. Fokus pada area/tipe penginapan; jangan mengarang hotel yang sudah dipesan atau ketersediaannya.
- Jika Transportation = 0, sebutkan singkat bahwa transportasi belum ditambahkan, lalu WAJIB beri 1-2 **Saran transportasi:** berupa moda atau rute yang relevan dengan perpindahan di itinerary. Jangan menulisnya seolah sudah dipesan.
- Kedua saran itu ditulis di "Rute perjalanan" sebagai bullet biasa tanpa "|".
- Selain dua saran itu, jangan mengarang tempat, aktivitas, atau tips yang tidak ada di data.

ATURAN BUDGET (WAJIB):
- "Paid" adalah pengeluaran bertanggal sampai hari ini. "Planned" bertanggal setelah hari ini dan BELUM dibayar: jangan
  menyebutnya terpakai atau habis.
- "Unallocated" nol berarti seluruh budget sudah punya rencana, bukan uangnya habis. Jangan menyarankan uang tambahan untuk hal
  yang sudah ada di daftar pengeluaran.
- Jangan menjumlahkan sendiri; pakai angka yang tersedia, persis seperti di data termasuk tanda pemisahnya (36,000,000 IDR), dengan kode mata uangnya.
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
"## Your route", "## Place by place" (satu kota: "## Days in <city>"), "## Highlights", "## To prepare", "## Budget", "## Notes for your next trip",
"Paid", "Not paid yet", "Budget left", "Over budget", "3 nights", "10 May, 09:30", "(estimate)", "**Stay suggestion:**", "**Transport suggestion:**". Tulis jam dengan titik dua ("18:05").
Aturan INTI berlaku penuh: judul dan kalimat pertama menyampaikan satu maksud, bukan urutan tempat. Selain di "Budget", hindari "listed", "record", "entry", "itinerary",
"block", dan "the plan lists"; ceritakan langsung ("Lunch was halal, at Gohan Cafe").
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
	fmt.Fprintf(&ub, "Trip: %s\n", ctx.Title)
	if ctx.Destination != "" {
		fmt.Fprintf(&ub, "Destination: %s\n", ctx.Destination)
	}
	ub.WriteString(fmt.Sprintf("Dates: %s to %s (%d days)\n",
		ctx.StartDate.Format("2006-01-02"),
		ctx.EndDate.Format("2006-01-02"),
		ctx.TotalDays))
	fmt.Fprintf(&ub, "Currency: %s\n", ctx.BaseCurrency)
	status := tripStatus(ctx, today)
	fmt.Fprintf(&ub, "Trip status: %s\n", status)
	if notes := clip(ctx.Notes, 2*maxNote); notes != "" {
		ub.WriteString("Trip notes: " + notes + "\n")
	}
	ub.WriteString("\nDATA AVAILABILITY (AUTHORITATIVE - do not infer missing records):\n")
	fmt.Fprintf(&ub, "- Activities recorded: %d\n", totalActivities)
	fmt.Fprintf(&ub, "- Accommodations recorded: %d", len(ctx.Accommodations))
	if len(ctx.Accommodations) == 0 {
		ub.WriteString(" (none added)\n")
		if status != statusCompleted {
			ub.WriteString("  Required: provide 1-2 clearly labeled accommodation suggestions based on itinerary areas.\n")
		}
	} else {
		ub.WriteString("\n")
	}
	fmt.Fprintf(&ub, "- Transportation records: %d", len(ctx.Transportations))
	if len(ctx.Transportations) == 0 {
		ub.WriteString(" (none added)\n")
		if status != statusCompleted {
			ub.WriteString("  Required: provide 1-2 clearly labeled transportation suggestions based on itinerary movements.\n")
		}
	} else {
		ub.WriteString("\n")
	}
	if ctx.Budget > 0 {
		fmt.Fprintf(&ub, "- Budget configured: yes (%s)\n", money.Format(ctx.Budget, ctx.BaseCurrency))
	} else {
		ub.WriteString("- Budget configured: no\n")
	}
	if len(ctx.Expenses) > 0 {
		fmt.Fprintf(&ub, "- Expenses recorded: yes (%d)\n", len(ctx.Expenses))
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
			fmt.Fprintf(&ub, "  Day %d · %s: %s\n", day.DayNumber, day.Date.Format("2 Jan"), day.Title)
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
				fmt.Fprintf(&ub, "    - %s%s (%s)%s\n", act.Title, timeStr, act.Type, loc)
				writeNote(&ub, act.Notes, limit)
			}
			if len(day.Activities) > maxActivities {
				fmt.Fprintf(&ub, "    ... and %d more activities\n", len(day.Activities)-maxActivities)
			}
		}
		if len(ctx.Days) > maxDays {
			fmt.Fprintf(&ub, "  ... and %d more days\n", len(ctx.Days)-maxDays)
		}
	}

	// Itinerary density signal
	ub.WriteString(fmt.Sprintf("\nItinerary Density: %d/%d days have activities",
		ctx.TotalDays-len(emptyDays), ctx.TotalDays))
	if totalActivities == 0 {
		ub.WriteString(" — trip has no activities yet, please recommend some!\n")
	} else if len(emptyDays) > 0 {
		fmt.Fprintf(&ub, " — empty days: %v\n", emptyDays)
	} else {
		ub.WriteString("\n")
	}

	return system, ub.String()
}
