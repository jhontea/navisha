import { buttonVariants } from "@/components/ui/button"
import { SampleTrip } from "./SampleTrip"
import { SessionCta } from "./SessionCta"

export function Hero() {
  return (
    <section className="grid gap-6 pt-4 pb-8 md:grid-cols-[minmax(0,.93fr)_minmax(0,1fr)] md:items-center md:gap-12 md:pt-6 md:pb-12">
      <div className="landing-hero-text grid justify-items-center gap-4 text-center md:justify-items-start md:gap-6 md:text-left">
        <h1 className="text-4xl leading-none font-extrabold tracking-[-.025em] md:text-6xl md:leading-none md:tracking-[-.025em]">
          Your trip,
          <span className="block text-primary">day by day.</span>
        </h1>
        <p className="max-w-[36ch] text-base text-muted-foreground md:text-xl md:leading-[1.4] md:tracking-normal">
          See your plans on a map, keep bookings close and track what you spend in your currency.
        </p>
        <div className="flex flex-wrap justify-center gap-3 md:justify-start">
          <SessionCta className={buttonVariants({ size: "lg", className: "px-4 md:px-6" })}>Start planning</SessionCta>
          <a href="#how-it-works" className={buttonVariants({ variant: "white", size: "lg", className: "px-4 md:px-6" })}>
            How it works
          </a>
        </div>
      </div>
      <SampleTrip />
    </section>
  )
}
