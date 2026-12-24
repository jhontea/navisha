# Navisha — Design Foundation V3

> **Status:** token, komponen bersama, dan stiker sudah memakai tampilan V3. Halaman menyusul satu per satu. Semua komponen bisa dilihat di `/dev/ui` (light dan dark).
> **Sejarah:** V2 "Soft" (2026-10-14) menjadi dasar konsep, motion, cover, dan peta di dokumen ini. Rencana lama: [PLANNING_REDESIGN_V2.md](PLANNING_REDESIGN_V2.md) · cover: [design/COVER_PROMPTS.md](design/COVER_PROMPTS.md)

---

## 1. Konsep

**Lembut di bentuk, padat di isi.**

Navisha adalah teman perjalanan yang tenang. UI-nya terang dan membulat dengan tint biru yang lembut, sedangkan **cover ilustrasi senja menjadi satu-satunya bagian yang "berwarna penuh"**. Kontras antara UI pastel dan cover malam itulah karakter Navisha.

### Prinsip

1. **Cover adalah bintangnya.** UI tidak bersaing dengan cover: tanpa gradasi dekoratif, tanpa blok warna besar.
2. **Satu warna: biru.** Aksi utama, hari, dan chip terpilih berwarna biru solid. Tab dan menu aktif memakai *tint* biru muda. Hijau dan merah hanya untuk status, dan warna kategori hanya untuk data budget.
3. **Bulat dan lembut.** Tidak ada sudut tajam. Kartu putih tanpa garis tepi; hanya kolom isian yang bergaris. Bayangan sangat tipis dengan nuansa biru.
4. **Padat tanpa terasa sesak.** Tanggal, jam, dan tiket langsung terlihat tanpa scroll. Jarak dikurangi dengan menyusun elemen berdampingan, bukan dengan memperkecil teks.
5. **Tenang.** Satu elemen menonjol per layar. Tidak ada animasi dekoratif.

---

## 2. Warna

Token adalah CSS variable di `globals.css` (format HSL seperti sekarang), dipetakan di `tailwind.config.ts`. Nama semantik lama (`background`, `card`, `primary`, `muted`, …) dipertahankan agar coss ui tetap jalan. Nama baru ditandai ✚.

### 2.1 Inti

| Token | Peran | Light | Dark |
|---|---|---|---|
| `--background` | Latar halaman | `#F2F7FC` | `#121A2B` |
| `--card` | Kartu, sheet, menu | `#FFFFFF` | `#1A2438` |
| `--foreground` | Teks utama | `#142E50` | `#E6ECF7` |
| `--muted-foreground` | Teks pendukung | `#516783` | `#A3AFC5` |
| `--primary` | Tombol utama, link, pilihan aktif | `#1957C7` | `#86B2FF` |
| `--primary-hover` / `--primary-pressed` | Tombol utama saat hover / ditekan | `#164CAE` / `#123F8F` | `#A1C3FF` / `#BCD4FF` |
| `--primary-foreground` | Teks di atas primary | `#FFFFFF` | `#0E1626` |
| `--primary-soft` (= `--muted`, `--accent`, `--secondary`) | Tombol lembut, tab aktif, catatan | `#E5EFFE` | `#1F3254` |
| `--primary-soft-hover` / `-pressed` | Soft saat hover (juga `--skeleton`) / ditekan | `#D3E6FD` / `#B5CCE9` | `#29406A` / `#365181` |
| `--primary-soft-foreground` | Teks di atas soft | `#123F8F` | `#BCD4FF` |
| `--border` | Garis pemisah, latar kontrol nonaktif | `#E0EAF5` | `#2A3650` |
| `--input` | Garis kolom isian | `#768DAE` | `#6C80A4` |
| `--ring` | Garis fokus | `#123F8F` | `#BCD4FF` |

`THEME_COLOR` (`lib/theme.ts`), `manifest.ts`, dan `public/offline.html` menyalin `--background`; ubah bersama.

### 2.2 Status

| Token | Light | Latar lembut | Dark | Latar lembut dark |
|---|---|---|---|---|
| `--success` | `#1F7548` | `#E7F6EE` | `#6ED7A1` | `#173327` |
| `--warning` | `#9A5B00` | `#FFF3E0` | `#F5B451` | `#3A2A12` |
| `--destructive` | `#B42218` | `#FDECEA` | `#FF9DB0` | `#3A1A22` |

Status selalu berupa **chip bulat** (teks + latar lembut), misalnya `4/6 siap`. Tidak boleh hanya warna.

### 2.3 Kategori expense

Urutan dan aturannya ada di §12.1. Varian dark: Stay `#5b9be6`, Transport `#2fcb93`, Food `#f08457`, Activity `#8b7ce0`, Gift `#ee95b7`, Shopping `#35c3da`, Other `#9aa1ab`.

### 2.4 Cover & area di atas cover

Cover selalu gelap (senja), **di light maupun dark mode**. Elemen di atasnya memakai token tetap:

| Token | Nilai | Pakai |
|---|---|---|
| ✚ `--on-cover` | `#FFFFFF` | Judul dan teks di atas cover |
| `--on-cover-muted` | `#DBE8FF` | Baris kedua di atas cover |
| `--shade` | `#071C3D` | Lapisan gelap di atas cover, latar belakang dialog |
| ✚ `--cover-button` | `#FFFFFF` + teks `#123F8F` | Tombol bulat (back, share, more) di atas cover |
| ✚ `--cover-fallback` | `linear-gradient(#071C3D, #123F8F)` | Trip tanpa cover |

### 2.5 Peta

| Token | Light | Dark |
|---|---|---|
| ✚ `--map-land` | `#F6F5F5` | `#1C2A40` |
| ✚ `--map-route` | `#3A78D0` | `#86B1F5` |
| ✚ `--map-hole` | `#FFFFFF` | `#3B5684` |

`--map-land` = warna daratan gaya Google yang sedang dipakai, untuk latar sebelum peta termuat dan di balik sudut panel. Saat map ID V3 dipasang (`MAP_ID` di `GoogleMapCanvas.tsx`), ganti ke `#E0EBFD` / `#22375C`. `--map-route` = garis rute, `--map-hole` = isi titik.

### 2.6 Elevasi

| Token | Pakai |
|---|---|
| `shadow-card` | Kartu dan bar tab |
| `shadow-active` | Tombol utama, hari terpilih |
| `shadow-overlay` | Menu, dialog, sheet, toast, nav mengambang. Di dark ditambah garis 1px |

Kartu **tidak** memakai border.

---

## 3. Tipografi

Dua huruf: **Figtree** (`font-sans`) untuk teks, **Gabarito** (`font-display`) untuk judul dan angka mulai 20px; `h1`, `h2`, dan `text-lg` ke atas otomatis Gabarito. Dua bobot: `font-bold` (500) untuk teks, `font-extrabold` (700) untuk judul, tombol, dan label. `font-normal`–`font-semibold` jatuh ke 500. `h1`–`h3` otomatis 700.

| Token | Ukuran | Pakai |
|---|---|---|
| `text-xs` | 12 | Meta, tag, label menu. **Batas minimum** |
| `text-sm` | 14 | Isi kartu, tombol, label |
| `text-base` | 16 | Teks utama, isi kolom (mencegah zoom iOS) |
| `text-xl` | 20 | Judul kartu |
| `text-2xl` | 28 | Judul bagian, judul halaman di HP |
| `text-4xl` | 40 | Judul halaman dari 960px |
| `text-6xl` | 64 | Judul landing di desktop |

- `text-lg`, `text-3xl` hanya alias untuk halaman lama. Jangan dipakai di kode baru.
- Angka selalu `tabular-nums` (diset global di `body`).
- **Judul dua nada**: bagian kedua `font-bold text-muted-foreground`, mis. "Umrah **9 Hari**".

---

## 4. Bentuk, spasi, layout

### 4.1 Radius

| Token | Nilai | Pakai |
|---|---|---|
| `rounded-full` | 999px | Tombol, tab, chip, nav, avatar |
| `rounded-lg` | 16px | Kolom isian, thumbnail, fact box |
| `rounded-xl` | 24px | Kartu, catatan, hari, menu, toast (`rounded-2xl` sama) |
| `rounded-3xl` | 32px | Cover, dialog, sheet |

### 4.2 Spasi & titik ganti

- Skala jarak: 4, 8, 12, 16, 24, 32.
- `p-pad` (isi kartu) dan `px-edge` (tepi halaman): 16px, menjadi 24px dari 960px.
- **Satu titik ganti: `md` = 960px.** Di bawahnya tampilan HP, termasuk tablet tegak. `sm` dan `lg` hanya untuk penyesuaian kecil.
- Lebar isi maksimal 1200px (`max-w-container-max` termasuk tepi). Target sentuh ≥ 44px.

### 4.3 Shell

```
Desktop                                         Mobile (di dalam trip)
┌─────────────────────────────────────────┐     ┌──────────────────────┐
│ Logo  [Trips] AI  Kurs        +Trip  (A)│     │ ┌ cover, bulat bawah ┐│
├─────────────────────────────────────────┤     │ │ (<)         (⇪)(…) ││
│ ┌ hero: cover ilustrasi ──────────────┐ │     │ └────────────────────┘│
│ │ 88 hari lagi                  (⇪)(…)│ │     │ Umrah 9 Hari          │
│ │ Dream Tour Umrah 9 Hari             │ │     │ (10)(11)(12)(13)(14)  │
│ │ 10–18 Mar 2027                      │ │     │ baris kegiatan        │
│ └──────[Itinerary|Peta|Bookings|…]────┘ │     │ + Add activity        │
│ ┌ itinerary       ┐ ┌ peta ───────────┐ │     │                       │
│ │ (10)(11)(12)…   │ │ [Hari 1][Hari 2]│ │     │ ╭ nav mengambang ───╮ │
│ │ baris kegiatan  │ │  pin + label    │ │     │ │[▣ Itinerary] ◫ ▤ ▣│ │
│ │                 │ │     ┌ kartu ┐   │ │     │ ╰───────────────────╯ │
│ └─────────────────┘ └─────┴───────┴───┘ │     └──────────────────────┘
└─────────────────────────────────────────┘
```

- **Desktop:** top bar (logo, nav pill global, avatar) → hero cover → tab pill di dalam hero, tengah bawah → split itinerary (kiri) dan peta (kanan). Lebar isi maksimal **1200px**.
- **Mobile:** nav mengambang di bawah. Di luar trip isinya global (Trips · AI · Kurs · Profil). Di dalam trip isinya tab trip (Itinerary · Peta · Bookings · Budget · Ringkasan), dan keduanya tidak pernah tampil bersamaan. Itinerary di HP tidak memuat peta, hanya tautan "Day map". Halaman Trips di HP tanpa top bar. Tab Peta di mobile memakai peta penuh dengan detail di bottom sheet.
- Top bar global versi lama dan bottom nav berlapis dihapus.

---

## 5. Komponen inti

Pakai komponen ini; jangan membuat versi sendiri di halaman. Semuanya ada di `/dev/ui`.

| Komponen | Spesifikasi |
|---|---|
| **Button** | Pill 44px; `lg` 52px hanya untuk satu aksi terpenting (New trip, AI, Login, Landing). `default` = satu aksi utama per bagian. `soft` di kartu putih. `white` di latar halaman, catatan, atau cover. `ghost` = tombol teks. `destructive` = tint merah, `danger` = hapus permanen. `deep` = tombol di atas kartu biru `cover-blue`. `outline`/`secondary` dan ukuran `sm`/`xs` hanya untuk halaman lama. |
| **IconButton** | Lingkaran 44px, `label` wajib. `cover` untuk di atas cover. |
| **Card** | `rounded-xl`, `p-pad`, `shadow-card`, tanpa border. |
| **Field** (Input, Textarea, Select, NativeSelect) | Tinggi 48px, `rounded-lg`, garis `--input`. Error: garis merah 2px dari `aria-invalid`. Jangan menulis kelas border/latar sendiri. Ikon + input: `fieldGroupClass` + `<Input variant="bare">`. Tombol yang berbentuk kolom: `fieldClass`. |
| **FormField / FormFieldLabel** | Label 700. Wajib = `*`, tidak wajib = `Optional`. Error memakai ikon + teks. |
| **TimeField** | Jam mulai dan selesai dalam satu kotak; `durations` untuk pintasan durasi, kosongkan untuk check-in/check-out. Label dalam: `Starts`/`Ends` atau `Check-in`/`Check-out`. |
| **Chip** | Pilihan 44px. Terpilih = biru solid. |
| **StatusChip** | Tag 12px yang tidak bisa ditekan. |
| **SegmentedControl** | Pilihan setara (List/Map). `surface="card"` (bawaan) di kartu, `surface="page"` di latar halaman. |
| **TabPills** / **FloatingNav** | Tab trip di desktop / nav mengambang di HP. Aktif = tint + `aria-current`. |
| **DateCircles** | Pil hari di latar halaman. Aktif = biru solid. `today` membuat hari itu bertulis "Today" (tidak di Share). `ALL_DAYS` = pil "All days". `floating` = berbayang, di atas peta. |
| **TripHeader** | Cover trip dengan judul, tanggal, Share, dan menu. Di desktop `TabPills` ada di dalam cover, tengah bawah. Pil hari lengket saat digulir. `slim` (halaman Map) = tanpa cover, satu baris dengan tab. |
| **DayRow** | Satu baris itinerary: jam, stiker (`EntryArt`), nama, satu tombol bulat. `nowLabel` ("Now", "Next in 40 min") membuatnya besar dengan garis biru dan tombol Directions. Jeda dan waktu tempuh memakai `GapLine`. |
| **PlanRow** | Baris kegiatan yang hanya dibaca (Trips, Share): jam, stiker, nama, alamat, tombol Directions. `onSelect` = seluruh baris memilih tempat di peta. |
| **MapMarker** / **MapLayer** | Penanda peta (Map, Itinerary, Share) untuk Google dan MapLibre: stiker, label (nomor + jam, nama, atau hari), titik di koordinat. Saat rapat, stiker lalu label dilepas (`pickLevels`); yang terpilih selalu lengkap. Hotel = "Stay", satu penanda. Semua penanda tombol 44px biasa. Rute = garis lurus satu warna. Jangan memakai `AdvancedMarkerElement`: tombol di dalamnya tidak terjangkau keyboard. |
| **FeaturedTrip** | Trip yang berjalan, atau yang berikutnya, di atas daftar Trips: cover, kegiatan sekarang/berikutnya, sisa hari ini, catatan, budget, hotel. |
| **Notice** | `warning` = catatan biru untuk hal yang masih bisa dipakai (offline, batas AI). `error` = merah untuk isi yang gagal dimuat. `icon` mengganti ikon bawaan. |
| **toast()** | Kartu putih dengan ikon. Berhasil hijau, gagal merah; `action` untuk Undo atau View. |
| **Dialog / ResponsiveSheet / ConfirmDialog** | Dialog 32px di desktop, sheet dari bawah di HP. Latar `--shade`. |
| **PageHeader** | Judul dua nada, keterangan, tombol kembali. |
| **EmptyState** | Stiker (`illustration`) atau ikon, judul, satu kalimat, satu tombol utama. |
| **Skeleton / Progress / SelectableRow / FactBox** | Lihat `/dev/ui`. |
| **Sticker** | 19 gambar: `beach bus cafe car flight food gift hotel mosque note park pin ship shopping temple ticket todo tower train`. 32px di HP, 40px di desktop; `size="lg"` 48/64px. Hiasan (`aria-hidden`) kecuali diberi `alt`. **Jangan digambar ulang atau diwarnai ulang.** Stiker kegiatan: `activitySticker(activity)` dari `features/activity/lib/activitySticker.ts` (tanpa jenis: ditebak dari nama tempat, selain itu `pin`; bandara = `flight`, hotel = `hotel`). |
| **TripCover** | Gambar cover (§7). `rounded-3xl` di FeaturedTrip dan TripHeader, `rounded-lg` di kartu daftar. Tanpa cover: `--cover-fallback`. |
| **BoardingPass** | Tiket: bagian atas biru muda dengan kode besar (atau nama tempat), jam, dan stikernya (`TransportArt`; "other" memakai ikon garis); bagian bawah kode booking, operator, dan menu. `status` = "Now"/"Next". `onCard` bila tiket ada di dalam kartu putih. **Tanpa durasi**: waktu disimpan sebagai jam lokal tanpa zona. Kode bandara dari teks lokasi, mis. "(CGK)". |
| **NightsCard** | Hari trip dengan batang hotel per malam dan transport di ujungnya. Trip panjang digeser ke samping, mulai dari hari ini. |
| **Kartu hotel** (`AccommodationCard`) | Hotel malam ini di kartu biru `cover-blue`, teks `on-cover`. Hanya satu per layar; hotel lain memakai `Fold` ("Earlier", "Later"). |
| **Fold** | Kartu putih yang bisa dibuka (`<details>`): stiker, satu baris kecil, satu baris tebal. |
| **BookingActions / CopyCode** | Menu "⋯" ubah dan hapus / kode booking yang disalin saat ditekan. |
| **BudgetMeter** | Bar bulat dengan celah 2px antar segmen kategori. Tinggi lewat `className` (`h-4` di halaman Budget). |
| **DailySpending** | Batang per hari, sekaligus tombol untuk memilih hari di daftar pengeluaran. Terpilih = biru solid. |
| **LoadError** | `Notice` merah dengan tombol "Try again" untuk bagian yang gagal dimuat. |
| **FormErrorSummary** (`useErrorSummary`) | Dua kesalahan atau lebih: kotak merah di atas form berisi tautan ke tiap kolom, dan fokus pindah ke kotak itu. Satu kesalahan: fokus langsung ke kolomnya. Kolom di dalam lipatan tertutup dibuka dulu. |
| **FormActions** | Baris tombol simpan dengan pesan gagal di atasnya. `size="lg"` untuk halaman penuh (New trip), tanpa ukuran untuk dialog. |
| **TravelDateRangePicker / DateTiles** | Pemilih rentang tanggal dengan labelnya sendiri dan tombol hari 44px / dua kotak tanggal (berangkat, pulang) di pratinjau. |
| **TripPreview** | Pratinjau kartu trip di New trip: cover, nama, tanggal, budget, ikut berubah saat mengetik. |
| **PlanForm / PlanDetails / PlanWaiting / DraftPreview** | Halaman AI Plan: form dengan ringkasan "Your trip", tiga lipatan opsional, layar tunggu (stiker `flight`, `.animate-drift`), dan hasil yang dicentang. Gaya perjalanan berupa pilihan teks tanpa stiker. Enter di form AI Plan tidak mengirim, karena satu kiriman memakai jatah harian. |

Ikon: Lucide stroke 2, ukuran 20 (16 di tag). Ilustrasi hanya untuk cover dan empty state, dengan gaya lembut yang selaras dengan cover. Ilustrasi boleh memakai warna kategori sebagai aksen; pengecualian dari aturan warna kategori di atas. Gambar yang sudah disetujui untuk Landing (`TripMapArt`) dan Login (`LoginArt`, kalender dan peta bergantian tiap kunjungan) ada di `components/illustrations/`; **jangan digambar ulang**. Warnanya `.map-art` dan `.login-art` di `globals.css`.

---

## 6. Motion

| Durasi | Token | Pakai |
|---|---|---|
| 150ms `ease-out` | `duration-150 ease-out` · `var(--motion-fast)` | hover, tekan (skala 0.96 pada tombol dan kartu; varian link tidak berskala), toggle tint, sorotan keluar |
| 250ms `cubic-bezier(.2,.8,.2,1)` | `duration-250 ease-soft` (transisi) · `animation-duration-250 ease-soft` (animasi tw-animate; `duration-*` juga mengubah durasi transisi) · `var(--motion-base)` | sheet, dialog, reveal, scroll ke kegiatan |
| View Transition 250ms `ease-soft` | `<ViewTransition>` dari `react` | pindah tab, pindah hari (crossfade) |
| View Transition 380ms `ease-soft` | `<ViewTransition>` dari `react` | morph cover kartu trip → hero (hanya maju) |
| Spring ringan | — | Bottom sheet peta saat ditarik |
| Reveal landing | `.landing-hero-text` (250ms naik 8px) · `.landing-hero-demo` (400ms naik 16px, jeda 80ms) · `.landing-reveal` (naik 16px saat discroll, `animation-timeline: view()`, `--i` = indeks kolom) | hanya landing (Q6); tanpa `view()` atau dengan reduced motion konten tampil biasa |
| Pesan error simpan | `.animate-save-error` (fade 150ms + getar `translate` ±2px 200ms) | pesan inline di atas tombol form (`FormActions` `error`/`errorKey`); setelah gagal, fokus kembali ke tombol simpan bila sempat jatuh ke body; reduced motion: tanpa gerak, pesan tetap tampil |

`--motion-fast`/`--motion-base` (di `:root`, `globals.css`) dipakai di CSS murni; di className pakai utility Tailwind (`ease-soft` dari `tailwind.config.ts`). Popover kecil (select, menu) tetap 100ms bawaan coss.

Tidak ada animasi dekoratif, kecuali reveal landing. Semua mengikuti `prefers-reduced-motion`: aturan global di `globals.css` membuat animasi/transisi CSS dan `::view-transition-*` instan (termasuk `animation-delay`); transform baru (tekan, slide) memakai prefix `motion-safe:`. Feedback yang membawa informasi (sorotan baris, toast) tetap terlihat, hanya tanpa gerak.

Aturan teknis:
- Tailwind v4 `translate-*`/`scale-*` mengubah properti CSS `translate`/`scale`, bukan `transform`. Pakai `transition-transform` atau `transition-[translate,scale,opacity]`, bukan `transition-[transform,…]`.
- Pembungkus yang berisi elemen `fixed`/`sticky` (tombol sticky) tidak boleh punya transform/filter, bahkan sesaat. `animate-in fade-in` (tw-animate) memasang `transform` + `filter`; pakai `.animate-fade-only` (opacity saja). Stagger `fill-mode-backwards` hanya di item yang bukan/tidak berisi `fixed`/`sticky`.
- File coss di `components/ui/` tidak diubah (kecuali `button.tsx`, yang sudah dikustom Navisha). Durasi dialog/alert-dialog/sheet diatur dari blok `[data-slot="…dialog…"]` tak-berlayer di `globals.css` (`--tw-duration`/`--tw-ease`), jadi `duration-*` lewat className tidak bisa menimpa durasi **animasi** masuk/keluar coss; bila satu dialog perlu durasi animasi lain, pakai selector lebih spesifik di `globals.css`. Durasi **transisi** (`transition-*`) tetap dari className, mis. slide `ResponsiveSheet` memakai `duration-250 ease-soft`.
- Animasi hanya `opacity`/`transform`/`translate`/`scale`/`background-color`; tinggi baris daftar lewat `motion`. Tidak ada perubahan layout baru (CLS).
- Morph cover: `trip-cover-<id>` di kartu trip, FeaturedTrip, dan hero, hanya untuk link ber-transition type `trip-open` (`useOpenTripLink`). Hero harus ada di commit navigasi, jadi `TripShell` memakai `useTripHero` (data awal dari cache daftar, tanpa `days`; halaman yang butuh `days` tetap `useTrip`). Tombol kembali di hero (`trip-leave`) memudarkan daftar 250ms tanpa morph; back browser instan (React tidak memakai View Transition untuk `popstate`).
- View Transition: konten tab (`trip-tab`, `TripShell`) dan panel hari (`trip-day`, `ItineraryScreen`; `setActiveDayId` lewat `startTransition`) crossfade 250ms ease-soft. `view-transition-name` harus unik per dokumen (nama ganda membatalkan transisi). Selama transisi, snapshot konten bernama digambar di atas seluruh halaman, jadi elemen yang harus tetap di atas dijangkar di `globals.css` (grup `animation: none; z-index: 100`, snapshot lama `display: none`): `site-header`, `trip-tabs`, `floating-nav`, `toast`, dan overlay coss (dialog, sheet, menu, select) lewat `match-element` + kelas `anchor`. Elemen `fixed`/`sticky` baru yang tampil di atas konten trip ikut dijangkar. Bar hari sticky (`trip-days`) hanya diberi nama + `z-index: 99` (tetap di atas panel hari yang crossfade, tetap memudar bersama konten saat pindah tab); saat ganti hari (transition type `trip-day`) bar hari tampil langsung tanpa crossfade. React mengabaikan event DOM ±1 frame saat memulai View Transition, jadi kontrol yang bisa diklik beruntun selama transisi (pemilih hari `DateCircles`) memakai listener native. Elemen bernama tidak bisa diklik selama transisi (±250ms, cover kartu → hero 380ms). Browser tanpa View Transitions: `[data-vt-fallback]` memakai `fade-only`; reduced motion: `animation: none`.

## 7. Cover

- Sumber berurutan: cover custom trip → katalog destinasi (`coverCatalog.ts`) → **`navisha-default.png`** (dibuat dari [COVER_PROMPTS.md](design/COVER_PROMPTS.md)) → `--cover-fallback` (CSS).
- Kotak abu-abu dengan ikon pin **dihapus**.
- Teks di atas cover selalu memakai `--on-cover` dan diletakkan di sisi kiri yang memang kosong di setiap cover.

## 8. Brand

- Wordmark "Navisha" memakai Gabarito 700, tracking −0.02em.
- Logomark (`BrandMark`): huruf "n" yang juga pintu terbuka, dengan matahari pagi di ambangnya. Biru `#1957C7` (dark `#A9C8F2`), coral `#FF8974`. Ikon aplikasi: "n" putih di kotak biru (`app/icon.svg`, `app/apple-icon.png`, `public/icons/`). Jangan digambar ulang atau diwarnai ulang.

## 9. Aksesibilitas

- **Light adalah tema bawaan**; dark adalah pilihan user.
- Kontras AA di light **dan** dark (semua pasangan teks ≥ 4.5:1).
- Fokus: satu aturan global `:focus-visible` (garis 3px `--ring`, jarak 3px). Komponen tidak membuat ring sendiri.
- Target sentuh ≥ 44px di mobile. Ikon tanpa label wajib punya `aria-label`.
- Warna (status, kategori, hari aktif) selalu didampingi teks atau angka.

## 10. Checklist review

- [ ] Cover menjadi satu-satunya area yang berwarna penuh di layar ini.
- [ ] Tab dan menu aktif memakai tint. Biru solid hanya untuk aksi utama, chip/hari terpilih, dan pin aktif.
- [ ] Semua kontrol bulat (pill atau lingkaran); kartu memakai radius dari §4.1.
- [ ] Tanggal, jam, dan informasi utama terlihat tanpa scroll di 390px.
- [ ] Dicek di light dan dark, 390px, 800px, dan 1280px.
- [ ] Tidak ada kelas border, tinggi, atau ring yang menimpa komponen bersama.
- [ ] Tidak ada hex di komponen, tidak ada teks < 12px.

## 11. Implementasi (ringkas)

1. `app/layout.tsx`: Figtree dan Gabarito (variable).
2. `globals.css`: token §2 di `:root` (light) dan `.dark`. **Tema bawaan: light**, tidak mengikuti pengaturan OS. Dark hanya aktif jika user memilihnya lewat toggle (Terang / Gelap). Pilihan disimpan di cookie agar SSR tidak berkedip.
3. `tailwind.config.ts`: `primary-soft`, `on-cover`, `map-*`, radius §4.1, fontSize §3.
4. `/dev/ui` menampilkan semua token dan komponen §5 di light dan dark.
5. Cover: `getDefaultTripCover()` memakai default + fallback CSS (§7).

## 12. Aturan kategori expense & larangan

Bagian ini dipindahkan dari dokumen V1 (`DESIGN_SYSTEM.md`, sudah dihapus) dan tetap berlaku.

### 12.1 Palet kategori

Satu palet untuk chip, ikon, chart, dan peta, **dalam urutan tetap** (sudah divalidasi untuk pemisahan warna pada buta warna).

| Urutan | Kategori | Class | Hex (light) |
|---|---|---|---|
| 1 | Stay (`accommodation`) | `bg-cat-stay` / `text-cat-stay` | `#2a78d6` |
| 2 | Transport | `cat-transport` | `#1baf7a` |
| 3 | Food | `cat-food` | `#eb6834` |
| 4 | Activity | `cat-activity` | `#4a3aa7` |
| 5 | Gift (`souvenir`) | `cat-gift` | `#e87ba4` |
| 6 | Shopping | `cat-shopping` | `#0b9fb8` |
| 7 | Other | `cat-other` | `#7d8590` (netral) |

- Pakai map di `features/expense/categoryColors.ts` (`CATEGORY_COLORS`, `CATEGORY_ORDER`, `categoryRank`). Jangan tulis warna kategori sendiri.
- Chart **tidak boleh mengurutkan ulang** segmen berdasarkan jumlah. Pakai `CATEGORY_ORDER`, dengan celah 2px antar segmen.
- Warna kategori hanya untuk **tanda** (titik, ikon, batang). Teks label dan angka tetap `foreground` / `muted-foreground`. Transport, Gift, dan Shopping kontrasnya < 3:1 di atas putih, jadi selalu ada label teks.

### 12.2 Larangan

- Hex di komponen (`bg-[#FFEDD5]`, `text-[#7C3AED]`). Lint memberi warning. Tambahkan token jika memang perlu warna baru.
- Token warna di luar daftar §2. Token lama (`chromatic-*`, `on-*`, `surface-*` sisa MD3) sudah dihapus dari config.
- `text-[Npx]`. Pakai skala §3. Teks di bawah 12px dilarang.
- Utilitas lama `glass*`, `shadow-soft`, `soft-shadow`, `shadow-chromatic`, `trip-card-shadow`, `text-gradient*`, dan `input-base` sudah dihapus dari `globals.css`. Jangan dipakai lagi.
