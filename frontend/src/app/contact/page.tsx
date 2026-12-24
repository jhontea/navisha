import { Bug, Clock3, Headset, Mail, Scale, ShieldCheck } from "lucide-react"

import { PublicPage } from "@/components/landing/PublicPage"
import { buttonVariants } from "@/components/ui/button"
import { Card } from "@/components/ui/card"

export const metadata = {
  title: "Contact",
  description: "Get in touch with the Navisha team.",
}

const CHANNELS = [
  {
    icon: Mail,
    title: "General questions",
    text: "Questions about the app, feature requests, or just want to say hi?",
    emails: ["hello@navisha.cloud"],
  },
  {
    icon: Headset,
    title: "Support",
    text: "Need help with your account or trips, or found a bug? We’ll get back to you within 24 hours on business days.",
    emails: ["support@navisha.cloud"],
  },
  {
    icon: Scale,
    title: "Privacy and legal",
    text: "Data access requests, privacy concerns, or legal inquiries.",
    emails: ["privacy@navisha.cloud", "legal@navisha.cloud"],
  },
]

const EXPECT = [
  { icon: Clock3, text: "We aim to respond to all inquiries within 24 hours on business days." },
  {
    icon: ShieldCheck,
    text: "For security issues, please do not include sensitive data (passwords, tokens) in your first email. We’ll provide a secure channel.",
  },
  { icon: Bug, text: "When reporting bugs, include your browser, device, and steps to reproduce. It helps us fix things faster." },
]

export default function ContactPage() {
  return (
    <PublicPage title="Contact" accent="us" intro="We’d love to hear from you. Choose the right channel below.">
      <div className="grid gap-4 md:grid-cols-2">
        {CHANNELS.map(({ icon: Icon, title, text, emails }) => (
          <Card key={title} render={<section />}>
            <h2 className="flex items-center gap-2 font-display text-lg font-extrabold">
              <Icon className="size-5 shrink-0 text-primary" aria-hidden="true" />
              {title}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{text}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {emails.map((email) => (
                <a key={email} href={`mailto:${email}`} className={buttonVariants({ variant: "soft" })}>
                  {email}
                </a>
              ))}
            </div>
          </Card>
        ))}
        <Card render={<section />}>
          <h2 className="font-display text-lg font-extrabold">What to expect</h2>
          <ul className="mt-2 space-y-2 text-sm text-muted-foreground">
            {EXPECT.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-2">
                <Icon className="size-5 shrink-0 text-primary" aria-hidden="true" />
                {text}
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </PublicPage>
  )
}
