import { StatusPage } from "./StatusPage"
import { Button, buttonVariants } from "./ui/button"

/** Shown when a page crashes. Both buttons do a full page load, which also clears the error. */
export function ErrorPage() {
  return (
    <StatusPage
      title="This page couldn’t load"
      description="An unexpected error stopped this page. Your saved trips are not affected."
      action={
        <div className="flex flex-wrap justify-center gap-3">
          <Button onClick={() => window.location.reload()}>Try again</Button>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a client-side <Link> would leave the crashed layout on screen */}
          <a href="/trips" className={buttonVariants({ variant: "soft" })}>
            Go to Trips
          </a>
        </div>
      }
    />
  )
}
