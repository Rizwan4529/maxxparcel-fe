import { useEffect, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { CircleCheck, Link2Off, MailMinus } from "lucide-react"
import { toast } from "@/lib/toast"
import { AuthShell } from "@/components/auth/AuthShell"
import { Button } from "@/components/ui/button"
import { usePageMeta } from "@/hooks/use-page-meta"
import { errorMessage } from "@/lib/api"
import { getNewsletterPreferences, resubscribeNewsletter, unsubscribeNewsletter, type NewsletterSubscriber } from "@/lib/content"

type Loaded = { token: string; subscriber: NewsletterSubscriber | null; error: string | null }

/** Newsletter "Unsubscribe" link: asks first (mail scanners open links), then offers to undo. */
export default function NewsletterUnsubscribePage() {
  const { token = "" } = useParams()
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [busy, setBusy] = useState(false)
  const [resubscribed, setResubscribed] = useState(false)

  usePageMeta({ title: "Unsubscribe", noindex: true })

  useEffect(() => {
    let active = true
    getNewsletterPreferences(token)
      .then((subscriber) => active && setLoaded({ token, subscriber, error: null }))
      .catch((error) => active && setLoaded({ token, subscriber: null, error: errorMessage(error) }))
    return () => {
      active = false
    }
  }, [token])

  const current = loaded?.token === token ? loaded : null
  const subscriber = current?.subscriber

  const run = async (action: "unsubscribe" | "resubscribe") => {
    setBusy(true)
    try {
      const { message, data } = await (action === "unsubscribe" ? unsubscribeNewsletter(token) : resubscribeNewsletter(token))
      setLoaded({ token, subscriber: data, error: null })
      setResubscribed(action === "resubscribe")
      toast.success(message)
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  if (!current) {
    return (
      <AuthShell title="Unsubscribe" icon={<MailMinus className="size-7" aria-hidden />}>
        <div className="h-11 animate-pulse rounded-xl bg-muted" aria-busy="true" />
      </AuthShell>
    )
  }

  if (!subscriber) {
    return (
      <AuthShell title="This link isn't valid" description={current.error ?? undefined} icon={<Link2Off className="size-7" aria-hidden />}>
        <Button size="xl" className="w-full" asChild>
          <Link to="/">Back to the store</Link>
        </Button>
      </AuthShell>
    )
  }

  const email = <strong className="break-all text-foreground">{subscriber.email}</strong>

  if (subscriber.status === "unsubscribed") {
    return (
      <AuthShell
        title="You've been unsubscribed"
        description={<>We won't send newsletter emails to {email} any more. Order emails still arrive as usual.</>}
        icon={<CircleCheck className="size-7" aria-hidden />}
      >
        <div className="grid gap-3">
          <Button size="xl" variant="outline" onClick={() => run("resubscribe")} disabled={busy}>
            {busy ? "Subscribing…" : "Unsubscribed by mistake? Resubscribe"}
          </Button>
          <Button size="xl" asChild>
            <Link to="/">Back to the store</Link>
          </Button>
        </div>
      </AuthShell>
    )
  }

  if (resubscribed) {
    return (
      <AuthShell title="You're subscribed again" description={<>Welcome back. Newsletters will go to {email}.</>} icon={<CircleCheck className="size-7" aria-hidden />}>
        <Button size="xl" className="w-full" asChild>
          <Link to={`/newsletter/preferences/${token}`}>Choose what we send you</Link>
        </Button>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      title="Unsubscribe?"
      description={<>Stop all newsletter emails to {email}. You can also just get fewer.</>}
      icon={<MailMinus className="size-7" aria-hidden />}
    >
      <div className="grid gap-3">
        <Button size="xl" onClick={() => run("unsubscribe")} disabled={busy}>
          {busy ? "Unsubscribing…" : "Unsubscribe"}
        </Button>
        <Button size="xl" variant="outline" asChild>
          <Link to={`/newsletter/preferences/${token}`}>Choose topics instead</Link>
        </Button>
      </div>
    </AuthShell>
  )
}
