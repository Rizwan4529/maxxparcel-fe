import { useEffect, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { Link2Off, MailOpen, SlidersHorizontal } from "lucide-react"
import { toast } from "@/lib/toast"
import { AuthShell } from "@/components/auth/AuthShell"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { usePageMeta } from "@/hooks/use-page-meta"
import { errorMessage } from "@/lib/api"
import {
  NEWSLETTER_PREFERENCES,
  getNewsletterPreferences,
  resubscribeNewsletter,
  saveNewsletterPreferences,
  type NewsletterSubscriber,
} from "@/lib/content"

type Loaded = { token: string; subscriber: NewsletterSubscriber | null; error: string | null }

export default function NewsletterPreferencesPage() {
  const { token = "" } = useParams()
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [choices, setChoices] = useState<NewsletterSubscriber["preferences"]>({})
  const [saving, setSaving] = useState(false)

  usePageMeta({ title: "Email preferences", noindex: true })

  useEffect(() => {
    let active = true
    getNewsletterPreferences(token)
      .then((subscriber) => {
        if (!active) return
        setLoaded({ token, subscriber, error: null })
        setChoices(subscriber.preferences ?? {})
      })
      .catch((error) => active && setLoaded({ token, subscriber: null, error: errorMessage(error) }))
    return () => {
      active = false
    }
  }, [token])

  const current = loaded?.token === token ? loaded : null
  const subscriber = current?.subscriber

  if (!current) {
    return (
      <AuthShell title="Email preferences" icon={<SlidersHorizontal className="size-7" aria-hidden />}>
        <div className="space-y-3" aria-busy="true">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="h-16 animate-pulse rounded-2xl bg-muted" />
          ))}
        </div>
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

  const unsubscribed = subscriber.status === "unsubscribed"

  const save = async () => {
    setSaving(true)
    try {
      const { message, data } = await saveNewsletterPreferences(token, choices)
      setLoaded({ token, subscriber: data, error: null })
      toast.success(message)
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  const resubscribe = async () => {
    setSaving(true)
    try {
      const { message, data } = await resubscribeNewsletter(token)
      setLoaded({ token, subscriber: data, error: null })
      toast.success(message)
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  if (unsubscribed) {
    return (
      <AuthShell
        title="You're unsubscribed"
        description={
          <>
            <strong className="text-foreground">{subscriber.email}</strong> doesn't get our newsletter. Changed your mind?
          </>
        }
        icon={<MailOpen className="size-7" aria-hidden />}
      >
        <Button size="xl" className="w-full" onClick={resubscribe} disabled={saving}>
          {saving ? "Subscribing…" : "Subscribe again"}
        </Button>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      title="Email preferences"
      description={
        <>
          Choose what we send to <strong className="break-all text-foreground">{subscriber.email}</strong>.
        </>
      }
      icon={<SlidersHorizontal className="size-7" aria-hidden />}
      footer={
        <>
          Rather not hear from us?{" "}
          <Link to={`/newsletter/unsubscribe/${token}`} className="font-medium text-primary hover:underline">
            Unsubscribe from everything
          </Link>
        </>
      }
    >
      {subscriber.status === "pending" && (
        <p className="mb-4 rounded-xl bg-warning/10 px-4 py-3 text-sm text-warning-ink">
          Your subscription isn't confirmed yet. Open the confirmation email we sent to start receiving these.
        </p>
      )}
      <ul className="space-y-2.5">
        {NEWSLETTER_PREFERENCES.map((p) => {
          const id = `pref-${p.key}`
          return (
            <li key={p.key}>
              <label
                htmlFor={id}
                className="flex cursor-pointer items-center gap-4 rounded-2xl border p-4 transition-colors hover:bg-accent/50 has-[[data-state=checked]]:border-primary/40"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{p.label}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">{p.hint}</span>
                </span>
                <Switch
                  id={id}
                  checked={choices[p.key] ?? true}
                  onCheckedChange={(checked) => setChoices((c) => ({ ...c, [p.key]: checked }))}
                />
              </label>
            </li>
          )
        })}
      </ul>
      <Button size="xl" className="mt-6 w-full" onClick={save} disabled={saving}>
        {saving ? "Saving…" : "Save preferences"}
      </Button>
    </AuthShell>
  )
}
