// ponytail: minimal toast — plain DOM, no library, no React state.
// Shows a transient message near the bottom of the viewport and
// auto-dismisses after a few seconds. Safe to call from anywhere
// (api.ts, hooks, components). Idempotent container.

type ToastKind = "info" | "error"

let container: HTMLDivElement | null = null

function getContainer(): HTMLDivElement {
  if (container && document.body.contains(container)) return container
  container = document.createElement("div")
  container.className = "navisha-toast-container"
  container.setAttribute("aria-live", "polite")
  document.body.appendChild(container)
  return container
}

// Lucide "check" and "circle-alert" paths; this file has no React to render them with.
const ICONS: Record<ToastKind, string> = {
  info: '<path d="M20 6 9 17l-5-5"/>',
  error: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>',
}

export interface ToastAction {
  label: string
  onClick: () => void
}

/**
 * Show a toast. With `action` (e.g. Undo) the toast gets a button; clicking
 * it runs the action and closes the toast. Returns a handle to close it early.
 */
export function toast(
  message: string,
  kind: ToastKind = "info",
  durationMs = 3500,
  action?: ToastAction,
): { dismiss: () => void } {
  if (typeof document === "undefined") return { dismiss: () => {} }
  const host = getContainer()
  const el = document.createElement("div")
  el.className = `navisha-toast navisha-toast-${kind}`
  el.setAttribute("role", kind === "error" ? "alert" : "status")

  let closed = false
  const dismiss = () => {
    if (closed) return
    closed = true
    window.clearTimeout(timer)
    el.style.opacity = "0"
    el.style.transform = "translateY(8px) scale(0.98)"
    window.setTimeout(() => el.remove(), 200)
  }

  const icon = document.createElement("span")
  icon.className = "navisha-toast-icon"
  icon.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[kind]}</svg>`
  el.appendChild(icon)
  const text = document.createElement("span")
  text.className = "navisha-toast-text"
  text.textContent = message
  el.appendChild(text)
  if (action) {
    el.classList.add("navisha-toast-with-action")
    const button = document.createElement("button")
    button.type = "button"
    button.className = "navisha-toast-action"
    button.textContent = action.label
    button.addEventListener("click", () => {
      action.onClick()
      dismiss()
    })
    el.appendChild(button)
  }

  host.appendChild(el)
  requestAnimationFrame(() => {
    el.style.opacity = "1"
    el.style.transform = "translateY(0) scale(1)"
  })
  const timer = window.setTimeout(dismiss, durationMs)
  return { dismiss }
}
