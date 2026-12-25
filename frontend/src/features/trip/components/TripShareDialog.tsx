"use client"

import { Input } from "@/components/ui/input"
import { Chip } from "@/components/Chip"
import { Fragment, useEffect, useMemo, useRef, useState } from "react"
import { Check, Copy, Loader2, Share2, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import { tripApi } from "../api"
import type { ShareDurationDays, TripShareLink } from "../types"
import { ApiError, isOfflineError } from "@/lib/api"
import { shareTrip } from "../lib/share"

const COPY_ERROR = "Couldn't copy the link. Select it and copy it yourself."
const SHARE_ERROR = "Couldn't open the share menu. Copy the link instead."
// Copy and Share clear only their own message, so a failed Disable link stays on screen.
const clearSendError = (e: string) => (e === COPY_ERROR || e === SHARE_ERROR ? "" : e)

const durations: Array<{ value: ShareDurationDays; label: string }> = [
  { value: 1, label: "24 hours" }, { value: 3, label: "3 days" },
  { value: 7, label: "7 days" }, { value: 14, label: "14 days" },
  { value: 30, label: "30 days" },
]

type FocusTarget = "duration" | "create-new" | "send" | "create-first" | null

interface Props { tripId: string; title: string; open: boolean; onOpenChange: (open: boolean) => void }

export function TripShareDialog({ tripId, title, open, onOpenChange }: Props) {
  const [duration, setDuration] = useState<ShareDurationDays>(7)
  const [link, setLink] = useState<TripShareLink | null>(null)
  const [loading, setLoading] = useState(false)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState("")
  const [replacing, setReplacing] = useState(false)
  // Set by user actions only; the element that replaces the pressed button takes focus on mount.
  const [focusTo, setFocusTo] = useState<FocusTarget>(null)
  // Footer buttons swap in place between steps; a double click must not land on the next step's button.
  const stepChangedAt = useRef(0)
  const stepChanged = () => { stepChangedAt.current = Date.now() }
  const tooSoon = () => Date.now() - stepChangedAt.current < 500
  // Safe at render: the dialog mounts only after a click, never during server render or hydration.
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function"

  const fetchKey = open ? tripId : null
  const [prevFetchKey, setPrevFetchKey] = useState<string | null>(null)
  if (fetchKey !== prevFetchKey) {
    setPrevFetchKey(fetchKey)
    if (fetchKey) { setError(""); setLoading(true) }
  }

  useEffect(() => {
    if (!open) return
    tripApi.getActiveShareLink(tripId)
      .then(setLink)
      .catch((err) => { if (!(err instanceof ApiError && err.status === 404)) setError("Could not check the current share link.") })
      .finally(() => setLoading(false))
  }, [open, tripId])

  const url = useMemo(() => link && typeof window !== "undefined" ? `${window.location.origin}/share/${link.token}` : "", [link])

  const generate = async () => {
    if (tooSoon()) return
    setLoading(true); setError(""); setCopied(false)
    try { setLink(await tripApi.createShareLink(tripId, duration)); setReplacing(false); setFocusTo("send"); stepChanged() }
    catch (err) {
      if (!isOfflineError(err)) setError(replacing ? "Couldn't create a new link. The current link still works." : "Couldn't create the share link. Try again.")
    }
    finally { setLoading(false) }
  }

  const startReplace = () => { setDuration(7); setReplacing(true); setError(""); setCopied(false); setFocusTo("duration"); stepChanged() }
  const keepCurrent = () => { setReplacing(false); setError(""); setFocusTo("create-new"); stepChanged() }

  const copy = async () => {
    if (!url) return
    try {
      await navigator.clipboard.writeText(url)
      setError(clearSendError); setCopied(true); window.setTimeout(() => setCopied(false), 1800)
    } catch { setError(COPY_ERROR) }
  }

  const share = async () => {
    if (!url) return
    setError(clearSendError)
    if (await shareTrip(title, url) === "failed") setError(SHARE_ERROR)
  }

  const revoke = async () => {
    if (tooSoon()) return
    setLoading(true); setError("")
    try { await tripApi.revokeShareLink(tripId); setLink(null); setFocusTo("create-first"); stepChanged() }
    catch (err) { if (!isOfflineError(err)) setError("Could not disable the share link.") }
    finally { setLoading(false) }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Share itinerary</DialogTitle>
          <DialogDescription>Anyone with the link can view a read-only itinerary until it expires.</DialogDescription>
        </DialogHeader>

        {loading && !link ? (
          <div className="flex items-center justify-center gap-2 py-8 text-muted-foreground"><Loader2 className="size-5 animate-spin" aria-hidden="true" /> Checking link…</div>
        ) : link && !replacing ? (
          <div className="flex flex-col gap-2">
            <p className="font-extrabold">Active read-only link</p>
            <div className="flex gap-2">
              <Input readOnly value={url} aria-label="Share link" className="min-w-0 flex-1" />
              <Button variant={canShare ? "soft" : "default"} onClick={copy} autoFocus={focusTo === "send" && !canShare} className="h-auto">{copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}{copied ? "Copied" : "Copy"}</Button>
            </div>
            <p className="text-muted-foreground">
              Expires {new Date(link.expires_at).toLocaleString()}.
            </p>
            {canShare && <Button onClick={share} disabled={loading} autoFocus={focusTo === "send"} className="mt-1"><Share2 aria-hidden="true" /> Share</Button>}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <p className="font-extrabold">{link ? "New link duration" : "Link duration"}</p>
            <div className="flex flex-wrap gap-2">
              {durations.map((item) => (
                <Chip key={item.value} pressed={duration === item.value} onClick={() => setDuration(item.value)} disabled={loading} autoFocus={focusTo === "duration" && duration === item.value}>
                  {item.label}
                </Chip>
              ))}
            </div>
            <p className="text-muted-foreground">{link ? "The current link stops working as soon as you create a new one." : <>Notes in your itinerary are included. Place and booking notes, to-dos, budget, expenses, booking references, and profile details are not.</>}</p>
          </div>
        )}
        {error && <p role="alert" className="text-destructive">{error}</p>}
        {/* Buttons that send a request stay focusable while locked, so focus is kept if the request fails. */}
        <DialogFooter className="flex-wrap">
          {/* Keys make each step's buttons new elements, so autoFocus runs and nothing is reused. */}
          {link && replacing ? (
            <Fragment key="replace">
              <Button variant="soft" onClick={keepCurrent} disabled={loading}>Keep current link</Button>
              <Button onClick={generate} disabled={loading} focusableWhenDisabled>{loading && <Loader2 className="animate-spin" aria-hidden="true" />} Create new link</Button>
            </Fragment>
          ) : link ? (
            <Fragment key="active">
              <Button variant="destructive" onClick={revoke} disabled={loading} focusableWhenDisabled><Trash2 aria-hidden="true" /> Disable link</Button>
              <Button variant="soft" onClick={startReplace} disabled={loading} autoFocus={focusTo === "create-new"}>Create new link</Button>
            </Fragment>
          ) : (
            <Button onClick={generate} disabled={loading} focusableWhenDisabled autoFocus={focusTo === "create-first"}>{loading && <Loader2 className="animate-spin" aria-hidden="true" />} Create share link</Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
