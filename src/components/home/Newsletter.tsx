import { Link } from "react-router-dom"
import { Mail, MailCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Reveal } from "@/components/shop/Reveal"
import { useNewsletterSignup } from "@/hooks/use-newsletter-signup"

export function Newsletter() {
  const { email, setEmail, website, setWebsite, error, sending, sentTo, reset, onSubmit } = useNewsletterSignup("home")

  return (
    <section aria-labelledby="newsletter-title" className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 md:pb-20 lg:px-8">
      <Reveal>
        <div className="rounded-[28px] bg-brand-gradient p-px shadow-glow">
          <div className="grid gap-6 rounded-[27px] bg-card p-6 sm:p-10 md:grid-cols-[1fr_1.1fr] md:items-center">
            <div>
              <h2 id="newsletter-title" className="text-2xl leading-tight sm:text-3xl">
                Deals and new drops, first
              </h2>
              <p className="mt-2 text-muted-foreground">
                One short email a week with new stock, price drops and auctions. Pick the topics you want.
              </p>
            </div>
            {sentTo ? (
              <div className="flex gap-4 rounded-2xl bg-secondary p-5 text-secondary-foreground" role="status">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-gradient text-white">
                  <MailCheck className="size-5" aria-hidden />
                </span>
                <div className="min-w-0">
                  <p className="font-semibold">Check your inbox</p>
                  <p className="mt-0.5 text-sm break-words opacity-85">
                    We sent a confirmation link to <strong>{sentTo}</strong>. Open it to finish signing up.
                  </p>
                  <button type="button" onClick={reset} className="mt-2 text-sm font-semibold underline-offset-4 hover:underline">
                    Use a different email
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={onSubmit} noValidate className="w-full">
                <div className="flex flex-col gap-3 sm:flex-row">
                  <div className="relative flex-1">
                    <Mail className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-muted-foreground" aria-hidden />
                    <label htmlFor="newsletter-email" className="sr-only">
                      Email address
                    </label>
                    <input
                      id="newsletter-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      aria-invalid={!!error}
                      aria-describedby={error ? "newsletter-error" : undefined}
                      className="h-11 w-full rounded-btn border border-input bg-background pr-4 pl-11 outline-none focus:border-primary focus:ring-4 focus:ring-primary/15 aria-invalid:border-destructive aria-invalid:ring-destructive/15"
                    />
                  </div>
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
                    {sending ? "Sending…" : "Subscribe"}
                  </Button>
                </div>
                {error && (
                  <p id="newsletter-error" className="mt-2 text-sm text-destructive">
                    {error}
                  </p>
                )}
                <p className="mt-3 text-xs text-muted-foreground">
                  We'll email you a link to confirm. Unsubscribe any time. See our{" "}
                  <Link to="/privacy" className="underline-offset-4 hover:text-foreground hover:underline">
                    privacy policy
                  </Link>
                  .
                </p>
              </form>
            )}
          </div>
        </div>
      </Reveal>
    </section>
  )
}
