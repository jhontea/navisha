/** Opens the device share menu with the trip title and link only. A dismissed menu is not a failure. */
export async function shareTrip(title: string, url: string): Promise<"shared" | "cancelled" | "failed"> {
  try {
    // `text` too: Android sends `title` as a subject, which WhatsApp drops.
    await navigator.share({ title, text: title, url })
    return "shared"
  } catch (err) {
    // AbortError: menu closed. InvalidStateError: a second tap while the menu is already open.
    return err instanceof DOMException && (err.name === "AbortError" || err.name === "InvalidStateError") ? "cancelled" : "failed"
  }
}
