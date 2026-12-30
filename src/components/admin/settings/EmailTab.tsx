import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { ChevronDown, Inbox, Loader2, MailCheck, Send, Signature } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { TextField } from "@/components/checkout/Fields"
import { DefaultNote, SaveBar, SettingsCard } from "@/components/admin/settings/SettingsKit"
import { useDraft } from "@/hooks/admin/use-draft"
import { useAdminMutation } from "@/lib/admin/query"
import {
  BUSINESS_KEY,
  EMAIL_SENDERS_KEY,
  getEmailSenders,
  saveSettings,
  sendTestEmail,
  type BusinessSettings,
  type EmailSender,
  type EmailSenderKey,
} from "@/lib/admin/settings"
import { cn } from "@/lib/utils"
import { useAdminAuthStore } from "@/stores/admin-auth"

const FIELDS = ["email_from_name", "email_reply_to", "email_footer_text"] as const
const FOOTER_MAX = 500

export function EmailTab({ settings, canEdit }: { settings: BusinessSettings; canEdit: boolean }) {
  const { draft, set, changes, dirty, reset, load } = useDraft(settings, FIELDS)
  const save = useAdminMutation(() => saveSettings(trim(changes)), { invalidate: [BUSINESS_KEY], onSuccess: load })
  const defaults = settings.defaults
  const fromName = draft.email_from_name.trim() || defaults.email_from_name
  const senders = useQuery({ queryKey: EMAIL_SENDERS_KEY, queryFn: ({ signal }) => getEmailSenders(signal) })
  const list = senders.data?.senders ?? []
  const fallbackAddress = defaults.email_from_address || "no-reply@maxxparcel.com"
  // The preview is an order email, so it shows the order sender
  const fromAddress = addressOf(list.find((x) => x.key === "order")?.from) || fallbackAddress
  const replyTo = draft.email_reply_to.trim() || defaults.email_reply_to

  const errors = {
    name: /[<>"@]/.test(draft.email_from_name) ? "Leave out < > \" and @" : undefined,
    reply: draft.email_reply_to.trim() && !/^\S+@\S+\.\S+$/.test(draft.email_reply_to.trim()) ? "Enter a valid email" : undefined,
  }
  const invalid = Object.values(errors).some(Boolean)

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 space-y-5">
        <SettingsCard icon={<Signature />} title="Sender" description="Every order, auction and account email goes out with this name and reply-to.">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Sender name"
              value={draft.email_from_name}
              onChange={(e) => set("email_from_name", e.target.value)}
              placeholder={defaults.email_from_name}
              error={errors.name}
              disabled={!canEdit}
              maxLength={100}
              hint={<DefaultNote text={`"${defaults.email_from_name}"`} using={!draft.email_from_name.trim()} onReset={() => set("email_from_name", "")} disabled={!canEdit} />}
            />
            <TextField
              label="Replies go to"
              type="email"
              value={draft.email_reply_to}
              onChange={(e) => set("email_reply_to", e.target.value)}
              placeholder={defaults.email_reply_to}
              error={errors.reply}
              disabled={!canEdit}
              hint={<DefaultNote text={defaults.email_reply_to} using={!draft.email_reply_to.trim()} onReset={() => set("email_reply_to", "")} disabled={!canEdit} />}
            />
          </div>
          <SenderList senders={list} loading={senders.isPending} failed={senders.isError} fromName={fromName} />
        </SettingsCard>

        <SettingsCard icon={<MailCheck />} title="Footer" description="A short line at the bottom of every email, above the help and policy links. Good for opening hours or a sign-off.">
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between text-sm font-medium text-foreground/85">
              <label htmlFor="email-footer-text">Footer text</label>
              <span className="font-price text-xs font-normal text-muted-foreground" aria-live="polite">
                {draft.email_footer_text.length}/{FOOTER_MAX}
              </span>
            </div>
            <Textarea
              id="email-footer-text"
              value={draft.email_footer_text}
              onChange={(e) => set("email_footer_text", e.target.value.slice(0, FOOTER_MAX))}
              disabled={!canEdit}
              rows={3}
              placeholder="Questions? We answer within one business day, Monday to Friday."
            />
          </div>
        </SettingsCard>

        <TestEmailCard dirty={dirty} canEdit={canEdit} senders={list} />
      </div>

      <aside aria-label="Email preview" className="overflow-hidden rounded-2xl border bg-card xl:sticky xl:top-20">
        <div className="flex items-center gap-2.5 border-b px-5 py-4">
          <Inbox className="size-4.5 text-primary" aria-hidden />
          <h2 className="text-base font-semibold">In the inbox</h2>
        </div>
        <div className="space-y-4 p-5">
          <div className="flex gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-gradient text-sm font-semibold text-white" aria-hidden>
              {fromName.slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0 text-sm">
              <p className="truncate font-semibold">{fromName}</p>
              <p className="truncate text-[0.8rem] text-muted-foreground">{fromAddress}</p>
              <p className="mt-1.5 truncate font-medium">Your order #001042 is confirmed</p>
              <p className="truncate text-[0.8rem] text-muted-foreground">Thanks for shopping with {settings.name}…</p>
            </div>
          </div>
          <dl className="space-y-1 rounded-xl bg-muted/50 p-3 text-[0.8rem]">
            <div className="flex gap-2">
              <dt className="w-16 shrink-0 text-muted-foreground">Reply to</dt>
              <dd className="min-w-0 truncate font-medium">{replyTo || "Nobody (no reply-to)"}</dd>
            </div>
          </dl>
          <div className="rounded-xl border bg-lavender px-4 py-3 text-center text-[0.75rem] leading-relaxed text-ink/60 dark:bg-night/60 dark:text-white/65">
            {draft.email_footer_text.trim() ? <p className="mb-2 whitespace-pre-line text-ink/85 dark:text-white/85">{draft.email_footer_text.trim()}</p> : null}
            <p>You are receiving this email because you have a {settings.name} account.</p>
            <p className="mt-1 font-semibold text-brand-deep dark:text-brand-light">Help center · Privacy policy · Terms</p>
          </div>
        </div>
      </aside>

      {canEdit && <SaveBar className="xl:col-span-2" dirty={dirty} saving={save.isPending} onSave={() => save.mutate()} onDiscard={reset} disabled={invalid} />}
    </div>
  )
}

const trim = <T extends Record<string, unknown>>(changes: T) =>
  Object.fromEntries(Object.entries(changes).map(([key, value]) => [key, typeof value === "string" ? value.trim() : value])) as T

/** "Maxxparcel <orders@maxxparcel.com>" -> "orders@maxxparcel.com" */
const addressOf = (from?: string) => (from ? (/<([^>]+)>/.exec(from)?.[1] ?? from).trim() : "")

const NAMES: Record<string, string> = {
  ContactUsTeamResponse: "Reply to a contact message",
  SettingsTestEmail: "Test email (this page)",
  hotlink: "Emails from the Embedder",
}

/** "C11-OrderPaymentSuccessful" -> "Order payment successful" */
const templateName = (template: string) =>
  NAMES[template] ??
  template
    .replace(/^[A-Z]\d+-/, "")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .replace(/^./, (c) => c.toUpperCase())
/** The emails of one sender by who gets them: customers, admins, then account and other emails */
function byAudience(templates: string[]) {
  const groups: [string, string[]][] = [
    ["To customers", templates.filter((t) => /^C\d+-/.test(t))],
    ["To admins", templates.filter((t) => /^A\d+-/.test(t))],
    ["Accounts and other", templates.filter((t) => !/^[AC]\d+-/.test(t))],
  ]
  return groups.filter(([, list]) => list.length > 0)
}

function SenderList({ senders, loading, failed, fromName }: { senders: EmailSender[]; loading: boolean; failed: boolean; fromName: string }) {
  if (loading) return <div className="mt-5 h-40 animate-pulse rounded-xl bg-muted/60" aria-label="Loading the senders" />
  if (failed) return <p className="mt-5 text-sm text-error">The senders couldn't be loaded. Reload the page to try again.</p>
  return (
    <div className="mt-5">
      <h3 className="text-sm font-semibold">Senders</h3>
      <p className="mt-0.5 text-[0.8rem] text-muted-foreground">Each kind of email has its own address, set on the server because it has to be a verified sender in Brevo.</p>
      <ul className="mt-3 divide-y rounded-xl border">
        {senders.map((sender) => {
          // The sender name above applies to order emails and everything else; newsletter and campaigns keep theirs
          const named = sender.key === "order" || sender.key === "default"
          const shown = named ? `${fromName} <${addressOf(sender.from)}>` : sender.from
          return (
            <li key={sender.key} className="px-4 py-3">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <p className="text-sm font-semibold">{sender.label}</p>
                <code className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[0.7rem] text-muted-foreground">{sender.setting}</code>
              </div>
              <p className="mt-1 text-[0.85rem] break-all text-foreground/85">{shown}</p>
              {sender.fallback && <p className="mt-1 text-[0.75rem] text-muted-foreground">Not set on the server: uses the &ldquo;Everything else&rdquo; address.</p>}
              {sender.templates.length > 0 && (
                <details className="group mt-2">
                  <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded-md text-[0.8rem] font-medium text-primary focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:outline-none [&::-webkit-details-marker]:hidden">
                    {sender.templates.length} {sender.templates.length === 1 ? "email" : "emails"}
                    <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" aria-hidden />
                  </summary>
                  <div className="mt-2 space-y-2.5">
                    {byAudience(sender.templates).map(([audience, list]) => (
                      <div key={audience}>
                        <p className="text-[0.7rem] font-semibold tracking-wide text-muted-foreground uppercase">{audience}</p>
                        <ul className="mt-1 space-y-0.5 text-[0.8rem] text-foreground/80">
                          {list.map((template) => (
                            <li key={template}>{templateName(template)}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </details>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function TestEmailCard({ dirty, canEdit, senders }: { dirty: boolean; canEdit: boolean; senders: EmailSender[] }) {
  const me = useAdminAuthStore((s) => s.user?.email ?? "")
  const [to, setTo] = useState(me)
  const [kind, setKind] = useState<EmailSenderKey>("order")
  const send = useAdminMutation(() => sendTestEmail(to.trim() || undefined, kind))
  const valid = !to.trim() || /^\S+@\S+\.\S+$/.test(to.trim())

  return (
    <SettingsCard icon={<Send />} title="Send a test" description="Sends a short email with the saved sender, reply-to and footer, so you can see it in a real inbox.">
      {senders.length > 0 && (
        <fieldset className="mb-4">
          <legend className="mb-2 text-sm font-medium text-foreground/85">Send it from</legend>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            {senders.map((sender) => (
              <label
                key={sender.key}
                className={cn(
                  "flex min-h-11 cursor-pointer items-center justify-center rounded-xl border px-3.5 text-center text-sm font-medium transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary/40",
                  kind === sender.key ? "border-primary bg-primary/8 text-primary" : "text-foreground/80 hover:bg-muted/60",
                  !canEdit && "cursor-not-allowed opacity-60",
                )}
              >
                <input type="radio" name="test-sender" value={sender.key} checked={kind === sender.key} onChange={() => setKind(sender.key)} disabled={!canEdit} className="sr-only" />
                {sender.label}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <form
        className="flex flex-col gap-3 sm:flex-row sm:items-start"
        onSubmit={(e) => {
          e.preventDefault()
          if (valid) send.mutate()
        }}
      >
        <TextField label="Send to" type="email" value={to} onChange={(e) => setTo(e.target.value)} wrapperClassName="flex-1" error={valid ? undefined : "Enter a valid email"} disabled={!canEdit} hint={dirty ? "Save your changes first: the test uses the saved settings" : undefined} />
        <Button type="submit" size="xl" className="sm:mt-7" disabled={!canEdit || send.isPending || !valid}>
          {send.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />}
          Send test
        </Button>
      </form>
    </SettingsCard>
  )
}
