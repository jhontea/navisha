import { Button } from "@/components/ui/button"
import { Notice } from "./Notice"

/** One part of a page that did not load, with a way to try again. */
export function LoadError({ title, retrying, onRetry }: { title: string; retrying: boolean; onRetry: () => void }) {
  return (
    <Notice tone="error" title={title} className="mb-0">
      Check your connection and try again.
      <Button variant="white" className="mt-3 flex" disabled={retrying} onClick={onRetry}>
        {retrying ? "Trying again…" : "Try again"}
      </Button>
    </Notice>
  )
}
