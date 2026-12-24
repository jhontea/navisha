import { Footer } from "@/components/landing/Footer"
import { Hero } from "@/components/landing/Hero"
import { HowItWorks } from "@/components/landing/HowItWorks"
import { Navbar } from "@/components/landing/Navbar"
import { LandingSessionProvider } from "@/components/landing/session"

export default function LandingPage() {
  return (
    <LandingSessionProvider>
      <Navbar />
      <main className="mx-auto w-full max-w-max-width px-edge pb-6">
        <Hero />
        <HowItWorks />
      </main>
      <Footer />
    </LandingSessionProvider>
  )
}
