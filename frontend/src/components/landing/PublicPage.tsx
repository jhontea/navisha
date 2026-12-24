import type { ReactNode } from "react"

import { PageHeader } from "@/components/PageHeader"
import { Card } from "@/components/ui/card"
import { Footer } from "./Footer"
import { Navbar } from "./Navbar"
import { LandingSessionProvider } from "./session"

/** Shell for public text pages (Privacy, Terms, Contact): the landing header and footer around a plain title. */
export function PublicPage({
  title,
  accent,
  intro,
  meta,
  children,
}: {
  title: string
  /** Muted second part of the title. */
  accent?: string
  intro?: ReactNode
  /** Small line under the title, e.g. "Last updated: 14 Oct 2026". */
  meta?: string
  children: ReactNode
}) {
  return (
    <LandingSessionProvider>
      <div className="flex min-h-screen flex-col bg-background">
        <Navbar />
        <main className="mx-auto w-full max-w-4xl flex-1 px-edge pt-4 pb-8">
          <PageHeader title={title} accent={accent} description={intro}>
            {meta && <p className="mt-1 text-sm text-muted-foreground">{meta}</p>}
          </PageHeader>
          {children}
        </main>
        <Footer />
      </div>
    </LandingSessionProvider>
  )
}

/** Article body for legal text, in one white card. */
export function LegalArticle({ children }: { children: ReactNode }) {
  return (
    <Card
      render={<article />}
      className="space-y-7 text-sm leading-relaxed md:p-8 md:text-base [&_h2]:font-display [&_h2]:text-lg [&_h2]:font-extrabold [&_p]:mt-2 [&_p.font-medium]:mt-4 [&_p.font-medium]:font-extrabold [&_p.font-medium]:text-foreground [&_table]:mt-3 [&_td]:align-top [&_td:not(:last-child)]:pr-3 [&_th:not(:last-child)]:pr-3 [&_ul]:mt-2"
    >
      {children}
    </Card>
  )
}
