"use client"

import { useState, type ReactNode } from "react"
import { useForm } from "react-hook-form"
import {
  ArrowLeft,
  ArrowLeftRight,
  CalendarDays,
  Check,
  FileText,
  Home,
  Hotel,
  Map as MapIcon,
  MapPin,
  MoreHorizontal,
  Pencil,
  Plus,
  Share,
  Sparkles,
  Ticket,
  Trash2,
  UserRound,
  Wallet,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { fieldGroupClass, Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { FormActions } from "@/components/forms/FormActions"
import { FormFieldDescription, FormFieldError, FormFieldLabel } from "@/components/forms/FormFieldState"
import { TimeField } from "@/components/forms/TimeField"
import { Chip } from "@/components/Chip"
import { ConfirmDialog } from "@/components/ConfirmDialog"
import { DateCircles, type DateCircleDay } from "@/components/DateCircles"
import { MapMarker } from "@/features/map/components/MapMarker"
import type { MapMarkerData, MarkerLevel } from "@/features/map/lib/markers"
import { EmptyState } from "@/components/EmptyState"
import { FactBox } from "@/components/FactBox"
import { FloatingAddButton } from "@/components/FloatingAddButton"
import { FloatingNav } from "@/components/FloatingNav"
import { IconButton } from "@/components/IconButton"
import { MoneyText } from "@/components/MoneyText"
import { NativeSelect } from "@/components/NativeSelect"
import { Notice } from "@/components/Notice"
import { PageHeader } from "@/components/PageHeader"
import { ResponsiveSheet } from "@/components/ResponsiveSheet"
import { SegmentedControl } from "@/components/SegmentedControl"
import { SelectableRow } from "@/components/SelectableRow"
import { StatusChip } from "@/components/StatusChip"
import { Sticker, STICKER_NAMES } from "@/components/Sticker"
import { TabPills } from "@/components/TabPills"
import { ThemeToggle } from "@/components/ThemeToggle"
import { UserAvatar } from "@/components/UserAvatar"
import { PlaceKindPicker } from "@/features/activity/components/form/PlaceKindPicker"
import { addMinutesToTime, getDurationMinutes } from "@/features/activity/lib/time"
import { CurrencyBadge } from "@/features/currency/components/CurrencyBadge"
import { CATEGORY_COLORS, CATEGORY_ORDER } from "@/features/expense/categoryColors"
import { BudgetMeter } from "@/features/expense/components/BudgetMeter"
import type { PlaceKind } from "@/features/location/placeKind"
import { BoardingPass } from "@/features/transportation/components/BoardingPass"
import type { Transportation } from "@/features/transportation/types"
import { toast } from "@/lib/toast"

const marker = { ids: [], lat: 0, lng: 0, stay: false, number: null, selected: false }
const MARKERS: (MapMarkerData & { level: MarkerLevel })[] = [
  { ...marker, id: "selected", sticker: "temple", number: 1, label: "10:00", ariaLabel: "Selected place", selected: true, level: "full" },
  { ...marker, id: "place", sticker: "food", number: 2, label: "12:30", ariaLabel: "Place", level: "full" },
  { ...marker, id: "stay", sticker: "hotel", label: "Stay", ariaLabel: "Stay", stay: true, level: "full" },
  { ...marker, id: "label", sticker: "tower", label: "Tokyo Skytree", ariaLabel: "Place without its sticker", level: "label" },
  { ...marker, id: "dot", sticker: "tower", number: 3, label: "15:00", ariaLabel: "Place as a dot", level: "dot" },
]

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4">
      <h2 className="text-2xl text-foreground">{title}</h2>
      {children}
    </section>
  )
}

const COLORS = [
  ["background", "bg-background border"],
  ["card", "bg-card"],
  ["foreground", "bg-foreground"],
  ["muted-foreground", "bg-muted-foreground"],
  ["border", "bg-border"],
  ["input (field line)", "bg-input"],
  ["primary", "bg-primary"],
  ["primary-hover", "bg-primary-hover"],
  ["primary-pressed", "bg-primary-pressed"],
  ["primary-soft", "bg-primary-soft"],
  ["primary-soft-hover", "bg-primary-soft-hover"],
  ["primary-soft-pressed", "bg-primary-soft-pressed"],
  ["ring", "bg-ring"],
  ["destructive", "bg-destructive"],
  ["destructive-bg", "bg-destructive-bg"],
  ["success", "bg-success"],
  ["success-bg", "bg-success-bg"],
  ["warning", "bg-warning"],
  ["warning-bg", "bg-warning-bg"],
  ["cover-fallback", "bg-cover-fallback"],
] as const

const TYPE = [
  ["text-xs", "Meta and small labels"],
  ["text-sm", "Card text, forms, buttons"],
  ["text-base", "Main text and field values"],
  ["text-xl", "Card title"],
  ["text-2xl", "Section title, page title on phones"],
  ["text-4xl", "Page title from 960px"],
  ["text-6xl", "Landing title"],
] as const

const RADII = ["rounded-sm", "rounded-md", "rounded-lg", "rounded-xl", "rounded-3xl", "rounded-full"] as const

const QUICK = [
  { label: "30 min", minutes: 30 },
  { label: "1 hr", minutes: 60 },
  { label: "2 hr", minutes: 120 },
]

// Demo data: the "Dream Tour Umrah 9 Hari" trip used in the mockups.
const DEMO_DAYS: DateCircleDay[] = [10, 11, 12, 13, 14, 15, 16, 17, 18].map((d, i) => ({
  id: `d${i + 1}`,
  date: `2027-01-${d}`,
  hasItems: [0, 1, 2, 4].includes(i),
}))


const DEMO_BASE = { trip_id: "demo", notes: "", created_at: "", updated_at: "" }
const DEMO_FLIGHT: Transportation = {
  ...DEMO_BASE,
  id: "f1",
  type: "flight",
  label: "SV 817",
  operator: "Saudia Airlines",
  reference_number: "",
  from_location: "Bandara Soekarno-Hatta (CGK), Jakarta",
  to_location: "Bandara King Abdulaziz (JED), Jeddah",
  departure_datetime: "2027-01-10T10:00:00",
  arrival_datetime: "2027-01-10T15:55:00",
}
const DEMO_TRAIN: Transportation = {
  ...DEMO_BASE,
  id: "t1",
  type: "train",
  label: "Kereta Cepat Haramain",
  operator: "Haramain High Speed Railway",
  reference_number: "HHR-2741",
  from_location: "Stasiun Haramain Makkah",
  to_location: "Stasiun Haramain Madinah",
  departure_datetime: "2027-01-14T09:00:00",
  arrival_datetime: null,
}

const DEMO_SPEND = { accommodation: 2680000, transport: 400000, food: 1147000, souvenir: 640000 }

const NAV = [
  { href: "/dev/ui", label: "Itinerary", icon: CalendarDays, active: true },
  { href: "/dev/ui#map", label: "Map", icon: MapIcon },
  { href: "/dev/ui#bookings", label: "Bookings", icon: Ticket },
  { href: "/dev/ui#budget", label: "Budget", icon: Wallet },
  { href: "/dev/ui#summary", label: "Summary", icon: FileText },
]

function TimeFieldDemo() {
  const [start, setStart] = useState("10:00")
  const [end, setEnd] = useState("12:00")
  const minutes = getDurationMinutes(start, end)
  return (
    <TimeField
      label="Time"
      optional
      start={{ label: "Starts", value: start, onChange: (e) => setStart(e.target.value) }}
      end={{ label: "Ends", value: end, onChange: (e) => setEnd(e.target.value) }}
      durations={[
        ...QUICK.map((d) => ({
          label: d.label,
          pressed: minutes === d.minutes,
          disabled: !addMinutesToTime(start, d.minutes),
          onSelect: () => setEnd(addMinutesToTime(start, d.minutes) ?? end),
        })),
        { label: "Custom", pressed: !QUICK.some((d) => d.minutes === minutes), onSelect: () => {} },
      ]}
    />
  )
}

function FormDemo({ onDone }: { onDone: () => void }) {
  const { register, handleSubmit } = useForm({ defaultValues: { title: "", amount: "" } })
  return (
    <form onSubmit={handleSubmit(onDone)} className="grid gap-4">
      <div className="space-y-2">
        <FormFieldLabel htmlFor="demo-title" required>Title</FormFieldLabel>
        <Input id="demo-title" placeholder="e.g. Lunch at Tsukiji" {...register("title")} />
      </div>
      <div className="space-y-2">
        <FormFieldLabel htmlFor="demo-amount" optional>Amount</FormFieldLabel>
        <Input id="demo-amount" inputMode="decimal" placeholder="e.g. 150,000" {...register("amount")} />
      </div>
      <FormActions onCancel={onDone} submitLabel="Add expense" />
    </form>
  )
}

export function UiCatalog() {
  const [sheetOpen, setSheetOpen] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [day, setDay] = useState("d1")
  const [view, setView] = useState<"list" | "map">("list")
  const [chip, setChip] = useState("All")
  const [placeKind, setPlaceKind] = useState<PlaceKind>("temple")
  const [ticked, setTicked] = useState(true)

  return (
    <main className="mx-auto max-w-5xl space-y-12 px-edge pt-10 pb-40">
      <PageHeader
        title="UI catalog"
        accent="development only"
        description="Tokens and components from docs/DESIGN.md (V3)."
      >
        <ThemeToggle className="mt-4 w-56" />
      </PageHeader>

      <Section title="Colors">
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
          {COLORS.map(([name, cls]) => (
            <div key={name} className="min-w-0 space-y-1">
              <div className={`h-12 rounded-lg ${cls}`} />
              <p className="text-xs text-muted-foreground">{name}</p>
            </div>
          ))}
        </div>
        <h3 className="text-sm">Expense categories (fixed order)</h3>
        <div className="flex flex-wrap gap-4">
          {CATEGORY_ORDER.map((c) => (
            <span key={c} className="inline-flex items-center gap-2 text-sm">
              <span className={`size-3 rounded-full ${CATEGORY_COLORS[c].bar}`} aria-hidden="true" />
              {CATEGORY_COLORS[c].label}
            </span>
          ))}
        </div>
      </Section>

      <Section title="Type, radius, shadow">
        <div className="space-y-2">
          {TYPE.map(([cls, desc]) => (
            <div key={cls} className="flex items-baseline gap-4">
              <code className="w-16 shrink-0 text-xs text-muted-foreground">{cls}</code>
              <span className={`${cls} min-w-0 font-extrabold`}>{desc}</span>
            </div>
          ))}
          <p className="text-sm">Two weights: <span className="font-bold">bold</span> for text, <span className="font-extrabold">extrabold</span> for titles and labels.</p>
        </div>
        <div className="flex flex-wrap items-end gap-4">
          {RADII.map((r) => (
            <div key={r} className="space-y-1 text-center">
              <div className={`h-16 w-20 bg-card shadow-card ${r}`} />
              <code className="text-xs text-muted-foreground">{r}</code>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-4">
          <div className="rounded-xl bg-card p-pad text-sm shadow-card">shadow-card</div>
          <div className="rounded-xl bg-card p-pad text-sm shadow-overlay">shadow-overlay</div>
          <div className="rounded-xl bg-primary p-pad text-sm text-primary-foreground shadow-active">shadow-active</div>
        </div>
      </Section>

      <Section title="Stickers">
        <div className="grid grid-cols-3 gap-4 rounded-xl bg-card p-pad shadow-card sm:grid-cols-5">
          {STICKER_NAMES.map((name) => (
            <div key={name} className="flex flex-col items-center gap-2 text-xs text-muted-foreground">
              <div className="flex items-end gap-2">
                <Sticker name={name} />
                <Sticker name={name} size="lg" />
              </div>
              {name}
            </div>
          ))}
        </div>
      </Section>

      <Section title="Buttons">
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Button><Plus />Add expense</Button>
            <Button variant="soft"><Pencil />Edit</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="destructive"><Trash2 />Remove</Button>
            <Button variant="danger">Delete trip</Button>
            <Button variant="link">Link</Button>
            <Button disabled>Disabled</Button>
            <Button variant="soft" disabled>Disabled</Button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button size="lg">Large (52)</Button>
            <Button>Default (44)</Button>
            <Button size="sm" variant="soft">sm (older pages)</Button>
            <Button size="xs" variant="soft">xs (older pages)</Button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <IconButton label="Delete" icon={<Trash2 />} />
            <IconButton label="Edit" icon={<Pencil />} variant="soft" />
            <IconButton label="Add" icon={<Plus />} variant="default" />
            <IconButton label="Add, unavailable" icon={<Plus />} variant="default" disabled />
          </div>
        </Card>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="white"><ArrowLeft />White, on the page</Button>
          <IconButton label="Back" icon={<ArrowLeft />} variant="white" />
        </div>
        <div className="bg-cover-fallback flex h-32 items-start gap-2 rounded-3xl p-3">
          <IconButton label="Back to trips" icon={<ArrowLeft />} variant="cover" />
          <span className="flex-1" />
          <IconButton label="Share" icon={<Share />} variant="cover" />
          <IconButton label="More actions" icon={<MoreHorizontal />} variant="cover" />
        </div>
      </Section>

      <Section title="Fields">
        <Card className="grid grid-cols-1 items-start gap-5 md:grid-cols-2">
          <div className="space-y-2">
            <FormFieldLabel htmlFor="demo-name" required>Name</FormFieldLabel>
            <Input id="demo-name" defaultValue="Senso-ji Temple" />
          </div>
          <div className="space-y-2">
            <FormFieldLabel htmlFor="demo-empty" optional>Destination</FormFieldLabel>
            <Input id="demo-empty" placeholder="e.g. Tokyo, Japan" aria-describedby="demo-empty-help" />
            <FormFieldDescription id="demo-empty-help">City, province or country.</FormFieldDescription>
          </div>
          <div className="space-y-2">
            <FormFieldLabel htmlFor="demo-error" required>Title</FormFieldLabel>
            <Input id="demo-error" aria-invalid aria-describedby="demo-error-text" />
            <FormFieldError id="demo-error-text">Add a title.</FormFieldError>
          </div>
          <div className="space-y-2">
            <FormFieldLabel htmlFor="demo-disabled">Disabled</FormFieldLabel>
            <Input id="demo-disabled" defaultValue="Rp 150,000" disabled />
          </div>
          <div className="space-y-2">
            <FormFieldLabel htmlFor="demo-group" optional>With an icon</FormFieldLabel>
            <div className={fieldGroupClass}>
              <MapPin className="ml-4 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
              <Input id="demo-group" variant="bare" className="flex-1 px-3" placeholder="Search a place" />
            </div>
          </div>
          <div className="space-y-2">
            <FormFieldLabel htmlFor="demo-native">Native select</FormFieldLabel>
            <NativeSelect id="demo-native" defaultValue="IDR">
              <option value="IDR">IDR, Indonesian Rupiah</option>
              <option value="JPY">JPY, Japanese Yen</option>
            </NativeSelect>
          </div>
          <div className="space-y-2">
            <FormFieldLabel htmlFor="demo-select">Select</FormFieldLabel>
            <Select defaultValue="JPY">
              <SelectTrigger id="demo-select" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {["IDR", "JPY", "USD"].map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <FormFieldLabel htmlFor="demo-notes" optional>Notes</FormFieldLabel>
            <Textarea id="demo-notes" rows={3} placeholder="e.g. Bring cash" />
          </div>
        </Card>
      </Section>

      <Section title="Time field">
        <Card className="grid grid-cols-1 items-start gap-5 md:grid-cols-2">
          <TimeFieldDemo />
          <TimeField
            label="Time"
            required
            start={{ label: "Starts", defaultValue: "12:00" }}
            end={{ label: "Ends", defaultValue: "10:00", "aria-invalid": true, "aria-describedby": "demo-time-error" }}
            errors={[{ id: "demo-time-error", message: "End time must be after the start time." }]}
          />
          <TimeField
            label="Stay times"
            optional
            start={{ label: "Check-in", defaultValue: "15:00" }}
            end={{ label: "Check-out", defaultValue: "11:00" }}
          />
          <TimeField
            label="Disabled"
            start={{ label: "Starts", disabled: true }}
            end={{ label: "Ends", disabled: true }}
          />
        </Card>
      </Section>

      <Section title="Kind of place">
        <Card className="max-w-lg">
          <PlaceKindPicker value={placeKind} onChange={setPlaceKind} />
        </Card>
      </Section>

      <Section title="Navigation and pickers">
        <div><TabPills aria-label="Trip sections (demo)" items={NAV} /></div>
        <DateCircles days={DEMO_DAYS} value={day} onChange={setDay} today="2027-01-12" aria-label="Trip day (demo)" />
        <div className="flex flex-wrap items-end gap-6 rounded-xl bg-map-land p-pad">
          {MARKERS.map(({ level, ...marker }) => (
            <MapMarker key={marker.id} marker={marker} level={level} large={false} />
          ))}
        </div>
        <SegmentedControl
          surface="page"
          aria-label="View on the page (demo)"
          className="max-w-xs"
          options={[{ value: "list", label: "List" }, { value: "map", label: "Map" }]}
          value={view}
          onChange={setView}
        />
        <Card className="space-y-4">
          <SegmentedControl
            aria-label="View in a card (demo)"
            className="max-w-xs"
            options={[{ value: "list", label: "List" }, { value: "map", label: "Map" }]}
            value={view}
            onChange={setView}
          />
          <div className="flex flex-wrap gap-2">
            {["All", "Stay", "Food"].map((c) => (
              <Chip key={c} pressed={chip === c} onClick={() => setChip(c)}>{c}</Chip>
            ))}
            <Chip icon={Hotel}>Hotel</Chip>
            <Chip disabled>Disabled</Chip>
          </div>
        </Card>
        <p className="text-sm text-muted-foreground md:hidden">The floating nav and add button sit at the bottom of this page.</p>
      </Section>

      <Section title="Cards, status, facts">
        <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
          <Card className="space-y-3">
            <h3 className="text-xl">Card</h3>
            <p className="text-sm">White, 24px corners, soft shadow, no border.</p>
            <div className="flex flex-wrap gap-2">
              <StatusChip tone="success" icon={Check}>4/6 ready</StatusChip>
              <StatusChip tone="warning">97% used</StatusChip>
              <StatusChip tone="danger">Over budget</StatusChip>
              <StatusChip tone="info">88 days to go</StatusChip>
              <StatusChip>Completed</StatusChip>
            </div>
          </Card>
          <Card className="grid grid-cols-3 gap-2">
            <FactBox label="Check-in" value="10 Jan" />
            <FactBox label="Nights" value="4" />
            <FactBox label="To Haram" value="± 250 m" />
          </Card>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <BoardingPass transportation={DEMO_FLIGHT} dayNumber={1} />
          <BoardingPass transportation={DEMO_TRAIN} dayNumber={5} />
        </div>
        <Card>
          <SelectableRow selected={ticked} onToggle={() => setTicked(!ticked)}>
            <span className="text-sm"><span className="font-extrabold">Ueno Park</span><br />A walk before the museum opens</span>
          </SelectableRow>
          <SelectableRow selected={false} onToggle={() => {}} disabled>
            <span className="text-sm">Unavailable row</span>
          </SelectableRow>
        </Card>
      </Section>

      <Section title="Budget and money">
        <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
          <Card className="space-y-2">
            <p className="text-sm text-muted-foreground">Spent</p>
            <p className="text-2xl font-extrabold"><MoneyText amount={4867000} currency="IDR" /></p>
            <BudgetMeter byCategory={DEMO_SPEND} budget={5000000} label="Budget used (demo)" />
            <p className="text-sm text-muted-foreground">Over budget</p>
            <BudgetMeter byCategory={DEMO_SPEND} budget={4000000} label="Budget used, over (demo)" />
          </Card>
          <Card className="space-y-4">
            <Progress value={40} label="Progress (demo)" />
            <Progress value={100} tone="danger" label="Progress, over (demo)" />
            <div className="flex flex-wrap gap-4">
              <MoneyText amount={12.5} currency="USD" />
              <MoneyText amount={1200} currency="JPY" />
              <MoneyText amount={-3340303.69} currency="IDR" className="text-destructive" />
            </div>
            <div className="flex flex-wrap gap-2">
              {["IDR", "USD", "JPY", "EUR"].map((c) => <CurrencyBadge key={c} code={c} className="bg-muted" />)}
              <UserAvatar name="Navisha" className="h-10 w-10" textClassName="text-base" />
            </div>
          </Card>
        </div>
      </Section>

      <Section title="Messages">
        <Notice tone="warning" title="You’re offline.">Showing saved data, updated 5 min ago.</Notice>
        <Notice tone="error" title="Couldn’t load this trip.">Check your connection and try again.</Notice>
        <div className="flex flex-wrap gap-3">
          <Button variant="white" onClick={() => toast("Trip details updated.")}>Show toast</Button>
          <Button variant="white" onClick={() => toast("Activity deleted.", "info", 5000, { label: "Undo", onClick: () => {} })}>Show toast with Undo</Button>
          <Button variant="white" onClick={() => toast("You’re offline. Changes can’t be saved right now.", "error")}>Show error toast</Button>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button variant="white" onClick={() => setSheetOpen(true)}>Open sheet / dialog</Button>
          <Button variant="white" onClick={() => setConfirmOpen(true)}>Open confirm dialog</Button>
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="white">Open menu</Button>} />
            <DropdownMenuContent className="w-56">
              <DropdownMenuItem><Pencil />Edit trip</DropdownMenuItem>
              <DropdownMenuItem variant="destructive"><Trash2 />Delete trip</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </Section>

      <Section title="Empty and loading">
        <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
          <Card>
            <EmptyState
              size="sm"
              illustration={<Sticker name="flight" size="lg" />}
              title="No transport yet"
              description="Add flights, trains, buses, or transfers to see them in your itinerary."
              action={<Button><Plus />Add transport</Button>}
            />
          </Card>
          <Card className="space-y-3">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-24 w-full" />
          </Card>
        </div>
      </Section>

      <ResponsiveSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title="Add expense"
        description="Bottom sheet on phones, dialog on wider screens."
      >
        <FormDemo onDone={() => setSheetOpen(false)} />
      </ResponsiveSheet>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Delete this trip?"
        description="Its itinerary, bookings and expenses go too. This can’t be undone."
        confirmLabel="Delete trip"
        destructive
        onConfirm={() => {}}
      />

      <FloatingAddButton label="Add (demo)" onClick={() => toast("Add tapped.")} />
      <FloatingNav
        aria-label="Main (demo)"
        items={[
          { href: "/dev/ui", label: "Trips", icon: Home, active: true },
          { href: "/dev/ui#ai", label: "Plan", icon: Sparkles },
          { href: "/dev/ui#currency", label: "Currency", icon: ArrowLeftRight },
          { href: "/dev/ui#profile", label: "Profile", icon: UserRound },
        ]}
      />
    </main>
  )
}
