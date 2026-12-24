import type { Metadata, Viewport } from "next"
import localFont from "next/font/local"
import { ErrorReporting } from "@/components/ErrorReporting"
import { WebVitalsReporter } from "@/components/WebVitalsReporter"
import { THEME_COLOR, THEME_INIT_SCRIPT } from "@/lib/theme"
import "./globals.css"

// docs/DESIGN.md §3: Figtree for text, Gabarito for large titles and amounts. Self-hosted from @fontsource-variable (OFL)
// so builds never depend on fetching Google Fonts at build time (that fetch broke the CI build).
const sans = localFont({
  src: "../../node_modules/@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2",
  weight: "300 900",
  variable: "--font-sans",
  display: "swap",
})
const display = localFont({
  src: "../../node_modules/@fontsource-variable/gabarito/files/gabarito-latin-wght-normal.woff2",
  weight: "400 900",
  variable: "--font-display",
  display: "swap",
})

export const metadata: Metadata = {
  title: {
    default: "Navisha — Travel Planner",
    template: "%s | Navisha",
  },
  description:
    "Plan each day, see it on a map, and track spending in your currency. Build day-by-day itineraries with flights and hotels, or let AI draft a trip for you to review.",
  keywords: ["travel", "itinerary", "trip planner", "budget tracker", "AI travel"],
  openGraph: {
    title: "Navisha — Travel Planner",
    description: "Plan each day, see it on a map, and track spending in your currency.",
    type: "website",
  },
  // iOS takes its home-screen icon from apple-icon.png in this folder, not from the manifest.
  appleWebApp: { capable: true, title: "Navisha", statusBarStyle: "black-translucent" },
}

export const viewport: Viewport = {
  themeColor: THEME_COLOR.light, // dark mode swaps it in lib/theme.ts
  // Draw under the iOS status bar and the Android navigation bar; globals.css
  // pads the page and paints the status-bar strip with the theme background.
  viewportFit: "cover",
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    // The theme script may add `dark` before React hydrates.
    <html lang="en" className={`${sans.variable} ${display.variable}`} data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="font-sans antialiased">
        <WebVitalsReporter />
        <ErrorReporting />
        {children}
      </body>
    </html>
  )
}
