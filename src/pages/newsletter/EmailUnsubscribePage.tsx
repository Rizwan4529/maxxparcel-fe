import { useEffect, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { CircleCheck, Link2Off, MailMinus } from "lucide-react"
import { toast } from "@/lib/toast"
import { AuthShell } from "@/components/auth/AuthShell"
import { Button } from "@/components/ui/button"
import { usePageMeta } from "@/hooks/use-page-meta"
import { errorMessage } from "@/lib/api"
import { getEmailRecipient, unsubscribeEmail, type EmailRecipient } from "@/lib/content"

type Loaded = { token: string; recipient: EmailRecipient | null; error: string | null }

/** The Unsubscribe link of a marketing campaign email (any customer, subscribed to the newsletter or not). */
export default function EmailUnsubscribePage() {
  const { token = "" } = useParams()
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [busy, setBusy] = useState(false)
  const preview = token === "preview" || token === "test"

  usePageMeta({ title: "Unsubscribe", noindex: true })

  useEffect(() => {
    if (preview) return
    let active = true
    getEmailRecipient(token)
      .then((recipient) => active && setLoaded({ token, recipient, error: null }))
      .catch((error) => active && setLoaded({ token, recipient: null, error: errorMessage(error) }))
    return () => {
      active = false
    }
  }, [token, preview])

  if (preview) {
    return (
      <AuthShell
        title="Unsubscribe link"
        description="This is where people land from the Unsubscribe link in a campaign. Test and preview emails don't unsubscribe anyone."
        icon={<MailMinus className="size-7" aria-hidden />}
      >
        <Button size="xl" className="w-full" asChild>
          <Link to="/">Back to the store</Link>
        </Button>
      </AuthShell>
    )
  }

  const current = loaded?.token === token ? loaded : null
  const recipient = current?.recipient

  const unsubscribe = async () => {
    setBusy(true)
    try {
      const { message, data } = await unsubscribeEmail(token)
      setLoaded({ token, recipient: data, error: null })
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

  if (!recipient) {
    return (
      <AuthShell title="This link isn't valid" description={current.error ?? undefined} icon={<Link2Off className="size-7" aria-hidden />}>
        <Button size="xl" className="w-full" asChild>
          <Link to="/contact">Contact us</Link>
        </Button>
      </AuthShell>
    )
  }

  const email = <strong className="break-all text-foreground">{recipient.email}</strong>

  if (recipient.unsubscribed) {
    return (
      <AuthShell
        title="You're unsubscribed"
        description={<>We won't send marketing emails to {email}. Order and account emails still arrive as usual.</>}
        icon={<CircleCheck className="size-7" aria-hidden />}
        footer={
          <>
            Changed your mind?{" "}
            <Link to="/contact" className="font-medium text-primary hover:underline">
              Contact us
            </Link>{" "}
            to start receiving them again.
          </>
        }
      >
        <Button size="xl" className="w-full" asChild>
          <Link to="/">Back to the store</Link>
        </Button>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      title="Unsubscribe?"
      description={<>Stop marketing emails to {email}. Order updates and account emails aren't affected.</>}
      icon={<MailMinus className="size-7" aria-hidden />}
    >
      <div className="grid gap-3">
        <Button size="xl" onClick={unsubscribe} disabled={busy}>
          {busy ? "Unsubscribing…" : "Unsubscribe"}
        </Button>
        {recipient.preferences_token && (
          <Button size="xl" variant="outline" asChild>
            <Link to={`/newsletter/preferences/${recipient.preferences_token}`}>Choose topics instead</Link>
          </Button>
        )}
      </div>
    </AuthShell>
  )
}
