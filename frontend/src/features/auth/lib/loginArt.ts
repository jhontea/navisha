/**
 * Chooses the login drawing on `<html data-login-art>`: calendar and map take turns per visit;
 * `?art=map` or `?art=calendar` picks one. Also runs as an inline script before first paint
 * (its source is copied into the page), so it must not use anything from outside its body.
 */
export function pickLoginArt() {
  let art = new URLSearchParams(location.search).get("art")
  if (art !== "map" && art !== "calendar") {
    art = "calendar"
    try {
      if (localStorage.getItem("loginArt") === "calendar") art = "map"
      localStorage.setItem("loginArt", art)
    } catch {
      // Storage is blocked: keep the calendar.
    }
  }
  document.documentElement.dataset.loginArt = art
}
