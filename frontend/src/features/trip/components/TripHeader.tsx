"use client"

import { useState, ViewTransition } from "react"
import dynamic from "next/dynamic"
import { loadOrOffline } from "@/lib/loadOrOffline"
import Link from "next/link"
import { ArrowLeft, CalendarPlus, Copy, FileDown, MoreHorizontal, Pencil, Share2, Trash2 } from "lucide-react"

import { IconButton } from "@/components/IconButton"
import { buttonVariants } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { formatTripRange } from "../lib/home"
import { HERO_COVER_SIZES, HERO_COVER_WIDTHS, resolveTripCover, TRIP_COVER_SHARE, tripCoverSrcSet } from "../lib/cover"
import { splitTripTitle } from "../lib/title"
import type { Trip } from "../types"

const TripShareDialog = dynamic(
  () => loadOrOffline(() => import("./TripShareDialog").then((m) => m.TripShareDialog)),
  { ssr: false },
)

/**
 * Trip header (docs/DESIGN.md §5 TripHeader): back, title and dates, share and ⋯ in one row on
 * the cover. From md up it leaves room at the bottom for the section tabs (TripTabBar).
 */
export function TripHeader({
  trip,
  onActionsOpen,
  onEdit,
  onDuplicate,
  onAddToCalendar,
  onDelete,
}: {
  trip: Pick<Trip, "id" | "title" | "description" | "start_date" | "end_date" | "base_currency" | "cover_image_url">
  onActionsOpen: () => void
  onEdit: () => void
  onDuplicate: () => void
  onAddToCalendar: () => void
  onDelete: () => void
}) {
  const [shareOpen, setShareOpen] = useState(false)
  const { main, rest } = splitTripTitle(trip.title)
  const cover = resolveTripCover(trip.cover_image_url, trip.description, 1600)
  const srcSet = cover ? tripCoverSrcSet(trip.cover_image_url, trip.description, HERO_COVER_WIDTHS) : undefined

  // A labelled section, not a header: outside <main> a header is a second banner landmark.
  return (
    <section aria-label="Trip details" className="md:mx-auto md:w-full md:max-w-max-width md:px-edge">
      {/* Cover morph from the trip card (DESIGN.md §6). */}
      <ViewTransition name={`trip-cover-${trip.id}`} share={TRIP_COVER_SHARE} default="none">
        <div className="bg-cover-fallback relative min-h-30 overflow-hidden rounded-b-3xl p-pad text-on-cover md:min-h-44 md:rounded-3xl md:pb-25">
          {cover && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={cover}
              srcSet={srcSet}
              sizes={HERO_COVER_SIZES}
              alt=""
              width={1904}
              height={1000}
              fetchPriority="high"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover object-[50%_62%]"
            />
          )}
          {/* Keeps the title readable on any cover. */}
          <div className="absolute inset-0 bg-linear-to-r from-shade/85 via-shade/70 via-60% to-shade/10" aria-hidden="true" />

          <div className="relative flex items-center gap-2 md:gap-3">
            <Link
              href="/trips"
              transitionTypes={["trip-leave"]}
              aria-label="Back to Trips"
              className={buttonVariants({ variant: "cover", size: "icon", className: "shrink-0" })}
            >
              <ArrowLeft aria-hidden="true" />
            </Link>
            <div className="min-w-0 flex-1">
              {/* The full title is in the edit form; an 80+ character one would fill the phone screen here. */}
              <h1 className="line-clamp-3 font-display text-xl font-extrabold text-balance md:line-clamp-2 md:max-w-3/5 md:text-2xl">
                {main}
                {rest && <span className="font-bold text-on-cover-muted"> {rest}</span>}
              </h1>
              <p className="text-sm text-on-cover-muted tabular-nums">{formatTripRange(trip.start_date, trip.end_date)}</p>
            </div>
            <IconButton label="Share trip" icon={<Share2 />} variant="cover" onClick={() => setShareOpen(true)} />
            <DropdownMenu onOpenChange={(open) => open && onActionsOpen()}>
              <DropdownMenuTrigger
                aria-label="Trip actions"
                className={buttonVariants({ variant: "cover", size: "icon", className: "shrink-0" })}
              >
                <MoreHorizontal aria-hidden="true" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuItem onClick={onEdit}>
                  <Pencil aria-hidden="true" />
                  Edit trip
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setShareOpen(true)}>
                  <Share2 aria-hidden="true" />
                  Share trip
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onDuplicate}>
                  <Copy aria-hidden="true" />
                  Duplicate trip
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onAddToCalendar}>
                  <CalendarPlus aria-hidden="true" />
                  Add to calendar
                </DropdownMenuItem>
                <DropdownMenuItem
                 
                  render={<a href={`/trips/${trip.id}/print`} target="_blank" rel="noopener noreferrer" />}
                >
                  <FileDown aria-hidden="true" />
                  Download PDF
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onClick={onDelete}>
                  <Trash2 aria-hidden="true" />
                  Delete trip
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </ViewTransition>

      {shareOpen && <TripShareDialog tripId={trip.id} open={shareOpen} onOpenChange={setShareOpen} />}
    </section>
  )
}
