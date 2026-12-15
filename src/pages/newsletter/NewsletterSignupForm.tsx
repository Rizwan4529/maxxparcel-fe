import { MailCheck } from "lucide-react"
import { TextField } from "@/components/checkout/Fields"
import { Button } from "@/components/ui/button"
import { useNewsletterSignup } from "@/hooks/use-newsletter-signup"

/** Sign up again from an emailed-link page (expired or broken link). */
export function NewsletterSignupForm() {
  const { email, setEmail, website, setWebsite, error, sending, sentTo, onSubmit } = useNewsletterSignup("footer")

  if (sentTo) {
    return (
      <p className="flex items-start gap-3 rounded-2xl bg-secondary p-4 text-sm text-secondary-foreground" role="status">
        <MailCheck className="mt-0.5 size-5 shrink-0" aria-hidden />
        <span>
          Check your inbox. We sent a confirmation link to <strong className="break-all">{sentTo}</strong>.
        </span>
      </p>
    )
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      <TextField label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={error ?? undefined} />
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
        className="absolute -left-[9999px] size-px opacity-0"
      />
      <Button type="submit" size="xl" disabled={sending}>
        {sending ? "Sending…" : "Sign up"}
      </Button>
    </form>
  )
}
