import { MailCheck } from "lucide-react"
import { useNewsletterSignup } from "@/hooks/use-newsletter-signup"

/** Compact sign-up on the dark footer band. */
export function FooterNewsletter() {
  const { email, setEmail, website, setWebsite, error, sending, sentTo, reset, onSubmit } = useNewsletterSignup("footer")

  if (sentTo) {
    return (
      <div className="flex items-start gap-3 rounded-2xl bg-white/8 p-4" role="status">
        <MailCheck className="mt-0.5 size-5 shrink-0 text-brand-light" aria-hidden />
        <p className="text-sm text-white/80">
          Almost done. Open the link we sent to <strong className="break-all text-white">{sentTo}</strong>.{" "}
          <button type="button" onClick={reset} className="font-semibold text-white underline-offset-4 hover:underline">
            Change email
          </button>
        </p>
      </div>
    )
  }

  return (
    <form onSubmit={onSubmit} noValidate className="w-full">
      <div className="flex gap-2 rounded-full bg-white/8 p-1.5 ring-1 ring-white/10 focus-within:ring-brand-light/60">
        <label htmlFor="footer-newsletter-email" className="sr-only">
          Email address
        </label>
        <input
          id="footer-newsletter-email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          aria-invalid={!!error}
          aria-describedby={error ? "footer-newsletter-error" : undefined}
          className="h-10 min-w-0 flex-1 bg-transparent pl-4 text-sm text-white outline-none placeholder:text-white/45"
        />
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
        <button
          type="submit"
          disabled={sending}
          className="h-10 shrink-0 rounded-full bg-brand-gradient px-5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {sending ? "Sending…" : "Subscribe"}
        </button>
      </div>
      {error && (
        <p id="footer-newsletter-error" className="mt-2 pl-4 text-xs text-[#ff8a94]">
          {error}
        </p>
      )}
    </form>
  )
}
