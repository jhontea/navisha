"use client"

import { Input } from "@/components/ui/input"
import { Chip } from "@/components/Chip"
import { useEffect, useMemo, useState } from "react"
import { Check, Copy, Loader2, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import { tripApi } from "../api"
import type { ShareDurationDays, TripShareLink } from "../types"
import { ApiError, isOfflineError } from "@/lib/api"

const durations: Array<{ value: ShareDurationDays; label: string }> = [
  { value: 1, label: "24 hours" }, { value: 3, label: "3 days" },
  { value: 7, label: "7 days" }, { value: 14, label: "14 days" },
  { value: 30, label: "30 days" },
]

interface Props { tripId: string; open: boolean; onOpenChange: (open: boolean) => void }

export function TripShareDialog({ tripId, open, onOpenChange }: Props) {
  const [duration, setDuration] = useState<ShareDurationDays>(7)
  const [link, setLink] = useState<TripShareLink | null>(null)
  const [loading, setLoading] = useState(false)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState("")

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
    setLoading(true); setError(""); setCopied(false)
    try { setLink(await tripApi.createShareLink(tripId, duration)) }
    catch (err) { if (!isOfflineError(err)) setError("Couldn't create the share link. Try again.") }
    finally { setLoading(false) }
  }

  const copy = async () => {
    if (!url) return
    await navigator.clipboard.writeText(url)
    setCopied(true); window.setTimeout(() => setCopied(false), 1800)
  }

  const revoke = async () => {
    setLoading(true); setError("")
    try { await tripApi.revokeShareLink(tripId); setLink(null) }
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
        ) : link ? (
          <div className="flex flex-col gap-2">
            <p className="font-extrabold">Active read-only link</p>
            <div className="flex gap-2">
              <Input readOnly value={url} aria-label="Share link" className="min-w-0 flex-1" />
              <Button onClick={copy} className="h-auto">{copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}{copied ? "Copied" : "Copy"}</Button>
            </div>
            <p className="text-muted-foreground">
              Expires {new Date(link.expires_at).toLocaleString()}. Creating another link disables this one right away.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <p className="font-extrabold">Link duration</p>
            <div className="flex flex-wrap gap-2">
              {durations.map((item) => (
                <Chip key={item.value} pressed={duration === item.value} onClick={() => setDuration(item.value)}>
                  {item.label}
                </Chip>
              ))}
            </div>
            <p className="text-muted-foreground">Notes in your itinerary are included. Place and booking notes, to-dos, budget, expenses, booking references, and profile details are not.</p>
          </div>
        )}
        {error && <p role="alert" className="text-destructive">{error}</p>}
        <DialogFooter>
          {link ? (
            <>
              <Button variant="destructive" onClick={revoke} disabled={loading}><Trash2 aria-hidden="true" /> Disable link</Button>
              <Button variant="soft" onClick={generate} disabled={loading}>Create new link</Button>
            </>
          ) : (
            <Button onClick={generate} disabled={loading}>{loading && <Loader2 className="animate-spin" aria-hidden="true" />} Create share link</Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
