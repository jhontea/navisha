import type { ReactNode } from "react"

import { PageHeader } from "@/components/PageHeader"
import { Footer } from "./Footer"
import { Navbar } from "./Navbar"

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
  )
}

/** Article body for legal text, inside a soft card. */
export function LegalArticle({ children }: { children: ReactNode }) {
  return (
    <article className="relative space-y-7 rounded-3xl border bg-card p-6 text-sm leading-relaxed shadow-card sm:text-base sm:p-10 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-extrabold [&_h2]:text-foreground [&_p]:mt-2 [&_p]:text-muted-foreground [&_p.font-medium]:font-bold [&_p.font-medium]:text-foreground [&_section>h2+p]:mt-2 [&_table]:mt-3 [&_ul]:mt-2">
      {children}
    </article>
  )
}
