import Link from "next/link"
import { ArrowLeft, Clock3 } from "lucide-react"

import { Footer } from "@/components/landing/Footer"
import { PublicHeader } from "@/components/landing/Navbar"
import { Notice } from "@/components/Notice"
import { buttonVariants } from "@/components/ui/button"
import { LoginArt } from "@/features/auth/components/LoginArt"
import { LoginButton } from "@/features/auth/components/LoginButton"
import { pickLoginArt } from "@/features/auth/lib/loginArt"
import { safeNextPath } from "@/lib/nextPath"

export const metadata = { title: "Sign in" }

interface Props {
  searchParams: Promise<{ error?: string; reason?: string; next?: string | string[] }>
}

const LEGAL_LINK = "inline-flex min-h-11 items-center font-extrabold text-primary underline underline-offset-3"

export default async function LoginPage({ searchParams }: Props) {
  const { error, reason, next } = await searchParams
  const notAllowed = error === "not_allowed"

  return (
    <>
      <PublicHeader>
        <Link href="/" className={buttonVariants({ variant: "ghost" })}>
          <ArrowLeft aria-hidden="true" />
          Back to home
        </Link>
      </PublicHeader>

      <main className="mx-auto w-full max-w-272 px-edge pb-4">
        <div className="grid overflow-hidden rounded-3xl bg-card shadow-card md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          <div className="relative h-50 md:h-auto md:min-h-130">
            <LoginArt script={`(${pickLoginArt.toString()})()`} />
          </div>

          {/* A ticket stub: dashed tear line with a notch in the page colour at each end. */}
          <section className="relative grid content-center gap-4 border-t-2 border-dashed border-primary-soft-pressed px-pad py-6 text-sm before:absolute before:-top-4.25 before:-left-4 before:size-8 before:rounded-full before:bg-background after:absolute after:-top-4.25 after:-right-4 after:size-8 after:rounded-full after:bg-background md:gap-6 md:border-t-0 md:border-l-2 md:px-8 md:py-12 md:before:-top-4 md:after:top-auto md:after:right-auto md:after:-bottom-4 md:after:-left-4">
            <h1 className="text-2xl font-extrabold md:text-4xl">Sign in to Navisha</h1>
            <p className="text-muted-foreground">Your itinerary, bookings and budget in one place.</p>

            {notAllowed && (
              <Notice tone="error" title="This account doesn’t have access yet." className="mb-0">
                Navisha is invite-only for now. Ask the administrator to add your Google account, or try a different
                account.
              </Notice>
            )}
            {error === "email_unverified" && (
              <Notice tone="error" title="Google hasn’t verified this email yet." className="mb-0">
                Verify the email address in your Google account, then sign in again.
              </Notice>
            )}
            {error === "cancelled" && (
              <Notice tone="warning" title="Sign-in was cancelled." className="mb-0">
                Continue with Google whenever you’re ready.
              </Notice>
            )}
            {error === "expired" && (
              <Notice tone="warning" title="That sign-in expired." className="mb-0">
                Continue with Google to start again.
              </Notice>
            )}
            {error === "failed" && (
              <Notice tone="error" title="Google sign-in didn’t work." className="mb-0">
                Wait a moment, then try again.
              </Notice>
            )}
            {reason === "session-expired" && (
              <Notice tone="warning" title="Your session expired." icon={Clock3} className="mb-0">
                Sign in again to pick up where you left off.
              </Notice>
            )}

            <LoginButton next={safeNextPath(next)} />

            {!notAllowed && (
              <p className="text-center text-xs text-muted-foreground md:text-sm">
                New here? Signing in creates your account.
              </p>
            )}
            {/* The links share a line of their own, so both get a 44px tap area without overlapping. */}
            <p className="-mb-3 border-t pt-4 text-center text-xs text-muted-foreground md:text-sm">
              <span className="-mb-2 block">By continuing, you agree to the</span>
              <Link href="/terms" className={LEGAL_LINK}>
                Terms of Service
              </Link>{" "}
              and{" "}
              <Link href="/privacy" className={LEGAL_LINK}>
                Privacy Policy
              </Link>
              .
            </p>
          </section>
        </div>
      </main>
      <Footer />
    </>
  )
}
