"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { ArrowLeftRight, ChevronRight, FileText, LogOut, Mail, Shield, Sun, type LucideIcon } from "lucide-react"

import { GoogleIcon } from "@/components/GoogleIcon"
import profileScene from "@/components/illustrations/profile-scene.svg"
import { ThemeToggle } from "@/components/ThemeToggle"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { UserAvatar } from "@/components/UserAvatar"
import { useAuth, useLogout } from "@/features/auth/hooks"
import { StatsSection } from "@/features/trip/components/StatsSection"

/** The user on top of the scenery: photo, name, email and how they sign in. */
function AccountCard() {
  const { user, isLoading } = useAuth()

  return (
    <section
      aria-label="Your account"
      aria-busy={isLoading}
      className="-mx-edge overflow-hidden rounded-b-3xl bg-card text-center shadow-card md:mx-0 md:rounded-3xl"
    >
      <div className="scene-art relative isolate h-38">
        {/* eslint-disable-next-line @next/next/no-img-element -- static SVG, nothing to optimise */}
        <img src={profileScene.src} alt="" draggable={false} className="size-full object-cover" />
      </div>
      <div className="relative z-1 -mt-8 rounded-t-3xl bg-card p-pad">
        {isLoading ? (
          <div role="status" className="flex flex-col items-center">
            <span className="sr-only">Loading profile…</span>
            {/* Solid behind it, so the scenery does not show through the pulse. */}
            <span className="-mt-16 mb-2 rounded-full bg-card p-1">
              <Skeleton variant="avatar" className="size-22" />
            </span>
            <Skeleton variant="text" className="my-1 h-6 w-36 md:my-1.5 md:h-8.5" />
            <Skeleton variant="text" className="my-0.5 w-48" />
            <Skeleton variant="text" className="mt-2.5 mb-0.5 w-40" />
          </div>
        ) : (
          <>
            <UserAvatar
              key={user?.id}
              src={user?.avatar_url}
              name={user?.name}
              decorative
              className="mx-auto -mt-16 mb-2 flex size-24 border-4 border-card"
              textClassName="text-4xl font-extrabold"
            />
            <h1 className="text-2xl text-balance wrap-anywhere md:text-4xl">{user?.name || "Traveler"}</h1>
            {user?.email && <p className="text-sm wrap-anywhere text-muted-foreground">{user.email}</p>}
            <p className="mt-2 flex items-center justify-center gap-2 text-xs font-extrabold md:text-sm">
              <GoogleIcon />
              Signed in with Google
            </p>
          </>
        )}
      </div>
    </section>
  )
}

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <h2 className="text-xl">{title}</h2>
      <Card render={<ul />} className="divide-y py-1">
        {children}
      </Card>
      {note && <p className="text-xs text-muted-foreground md:text-sm">{note}</p>}
    </section>
  )
}

function LinkRow({ href, icon: Icon, label }: { href: string; icon: LucideIcon; label: string }) {
  return (
    <li>
      <Link href={href} className="flex min-h-15 items-center gap-3 text-sm font-extrabold transition-colors hover:text-primary">
        <Icon className="size-5 shrink-0 text-primary" aria-hidden="true" />
        <span className="min-w-0 flex-1">{label}</span>
        <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
      </Link>
    </li>
  )
}

export function ProfileScreen() {
  const { mutate: logout, isPending: loggingOut } = useLogout()

  return (
    <main className="mx-auto grid w-full max-w-max-width grid-cols-[minmax(0,1fr)] gap-6 px-edge md:grid-cols-[360px_minmax(0,1fr)] md:items-start md:pt-4">
      <AccountCard />

      <div className="flex min-w-0 flex-col gap-6">
        <StatsSection />

        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] md:items-start">
          <Section title="Settings" note="Appearance is saved on this device only.">
            <li className="flex min-h-15 items-center gap-3 text-sm">
              <Sun className="size-5 shrink-0 text-primary" aria-hidden="true" />
              <span className="min-w-0 flex-1 font-extrabold">Appearance</span>
              <ThemeToggle className="w-44 shrink-0" />
            </li>
            <LinkRow href="/currency" icon={ArrowLeftRight} label="Currency converter" />
            <li>
              <Button
                type="button"
                variant="ghost"
                onClick={() => logout()}
                disabled={loggingOut}
                aria-busy={loggingOut}
                className="h-auto min-h-15 w-full justify-start gap-3 px-0 text-destructive hover:bg-transparent active:bg-transparent disabled:bg-transparent"
              >
                <LogOut aria-hidden="true" />
                {loggingOut ? "Signing out…" : "Sign out"}
              </Button>
            </li>
          </Section>

          <Section title="Help and legal">
            <LinkRow href="/contact" icon={Mail} label="Contact Us" />
            <LinkRow href="/terms" icon={FileText} label="Terms of Service" />
            <LinkRow href="/privacy" icon={Shield} label="Privacy Policy" />
          </Section>
        </div>
      </div>
    </main>
  )
}
