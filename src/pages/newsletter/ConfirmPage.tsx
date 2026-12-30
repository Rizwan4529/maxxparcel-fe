import { useEffect, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { Link2Off, MailCheck, MailWarning, PartyPopper } from "lucide-react"
import { toast } from "@/lib/toast"
import { AuthShell } from "@/components/auth/AuthShell"
import { Button } from "@/components/ui/button"
import { usePageMeta } from "@/hooks/use-page-meta"
import { ApiError, errorMessage } from "@/lib/api"
import { confirmNewsletter, resendNewsletterConfirmation } from "@/lib/content"
import { NewsletterSignupForm } from "@/pages/newsletter/NewsletterSignupForm"

type Outcome =
  | { kind: "confirmed" | "already"; email: string; message: string; preferencesToken?: string }
  | { kind: "expired"; message: string }
  | { kind: "invalid"; message: string }
  | { kind: "error"; message: string }

// One request per token, even when React runs the effect twice in development
const requests = new Map<string, Promise<Outcome>>()

function confirmOnce(token: string) {
  if (!requests.has(token)) {
    requests.set(
      token,
      confirmNewsletter(token)
        .then(({ message, data }): Outcome => ({
          kind: data.result === "already_confirmed" ? "already" : "confirmed",
          email: data.email,
          message,
          preferencesToken: data.unsubscribe_token,
        }))
        .catch((error): Outcome => {
          if (error instanceof ApiError && error.status === 400) return { kind: "expired", message: error.message }
          if (error instanceof ApiError && error.status === 404) return { kind: "invalid", message: error.message }
          requests.delete(token)
          return { kind: "error", message: errorMessage(error) }
        }),
    )
  }
  return requests.get(token)!
}

export default function NewsletterConfirmPage() {
  const { token = "" } = useParams()
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [resending, setResending] = useState(false)
  const [resent, setResent] = useState(false)

  usePageMeta({ title: "Confirm your subscription", noindex: true })

  useEffect(() => {
    let active = true
    confirmOnce(token).then((o) => active && setOutcome(o))
    return () => {
      active = false
    }
  }, [token])

  const resend = async () => {
    setResending(true)
    try {
      const { message } = await resendNewsletterConfirmation(token)
      toast.success(message)
      setResent(true)
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setResending(false)
    }
  }

  if (!outcome) {
    return (
      <AuthShell title="Confirming…" description="One moment while we confirm your email." icon={<MailCheck className="size-7" aria-hidden />}>
        <div className="h-11 animate-pulse rounded-xl bg-muted" aria-busy="true" />
      </AuthShell>
    )
  }

  if (outcome.kind === "confirmed" || outcome.kind === "already") {
    return (
      <AuthShell
        title={outcome.kind === "confirmed" ? "You're subscribed!" : "You're already subscribed"}
        description={
          <>
            Deals, new drops and auctions will go to <strong className="text-foreground">{outcome.email}</strong>.
          </>
        }
        icon={<PartyPopper className="size-7" aria-hidden />}
      >
        <div className="grid gap-3">
          <Button size="xl" asChild>
            <Link to="/shop">Start shopping</Link>
          </Button>
          {outcome.preferencesToken && (
            <Button size="xl" variant="outline" asChild>
              <Link to={`/newsletter/preferences/${outcome.preferencesToken}`}>Choose what we send you</Link>
            </Button>
          )}
        </div>
      </AuthShell>
    )
  }

  if (outcome.kind === "expired") {
    return (
      <AuthShell
        title={resent ? "New link sent" : "This link has expired"}
        description={resent ? "Check your inbox and open the newest email from us." : "Confirmation links last a few days. We can send you a fresh one."}
        icon={<MailWarning className="size-7" aria-hidden />}
      >
        {resent ? (
          <Button size="xl" variant="outline" className="w-full" asChild>
            <Link to="/">Back to the store</Link>
          </Button>
        ) : (
          <Button size="xl" className="w-full" onClick={resend} disabled={resending}>
            {resending ? "Sending…" : "Send me a new link"}
          </Button>
        )}
      </AuthShell>
    )
  }

  return (
    <AuthShell
      title={outcome.kind === "invalid" ? "This link isn't valid" : "Something went wrong"}
      description={outcome.kind === "invalid" ? "It may have been used already or copied incompletely. Enter your email to sign up again." : outcome.message}
      icon={<Link2Off className="size-7" aria-hidden />}
    >
      <NewsletterSignupForm />
    </AuthShell>
  )
}
