import { useState, type FormEvent } from "react"
import { Mail } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Reveal } from "@/components/shop/Reveal"

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function Newsletter() {
  const [email, setEmail] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [subscribed, setSubscribed] = useState(false)

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!EMAIL_RE.test(email.trim())) {
      setError("Enter a valid email address, like name@example.com.")
      return
    }
    setError(null)
    setSubscribed(true)
    toast.success("You're subscribed", { description: "Use code MAXX10 at checkout for 10% off." })
  }

  return (
    <section aria-labelledby="newsletter-title" className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 md:pb-20 lg:px-8">
      <Reveal>
        <div className="rounded-[28px] bg-brand-gradient p-px shadow-glow">
          <div className="grid gap-6 rounded-[27px] bg-card p-6 sm:p-10 md:grid-cols-[1fr_1.1fr] md:items-center">
            <div>
              <h2 id="newsletter-title" className="text-2xl leading-tight sm:text-3xl">
                Get 10% off your first order
              </h2>
              <p className="mt-2 text-muted-foreground">
                Join the newsletter for daily deals and new drops. Your code arrives right away.
              </p>
            </div>
            {subscribed ? (
              <p className="rounded-2xl bg-secondary p-5 text-secondary-foreground" role="status">
                You're in. Use code <strong className="font-price">MAXX10</strong> at checkout.
              </p>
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
                      onChange={(e) => {
                        setEmail(e.target.value)
                        if (error) setError(null)
                      }}
                      placeholder="you@example.com"
                      aria-invalid={!!error}
                      aria-describedby={error ? "newsletter-error" : undefined}
                      className="h-11 w-full rounded-btn border border-input bg-background pr-4 pl-11 outline-none focus:border-primary focus:ring-4 focus:ring-primary/15 aria-invalid:border-destructive aria-invalid:ring-destructive/15"
                    />
                  </div>
                  <Button type="submit" size="xl">
                    Subscribe
                  </Button>
                </div>
                {error && (
                  <p id="newsletter-error" className="mt-2 text-sm text-destructive">
                    {error}
                  </p>
                )}
                <p className="mt-3 text-xs text-muted-foreground">No spam. Unsubscribe with one click.</p>
              </form>
            )}
          </div>
        </div>
      </Reveal>
    </section>
  )
}
