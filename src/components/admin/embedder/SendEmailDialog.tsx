import { useMemo, useState, type KeyboardEvent } from "react"
import { useNavigate } from "react-router-dom"
import { Loader2, Mail, Save, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { TextField } from "@/components/checkout/Fields"
import { HtmlWorkbench } from "@/components/admin/embedder/HtmlWorkbench"
import { ProductList } from "@/components/admin/embedder/ProductList"
import { PermissionGate } from "@/components/admin/PermissionGate"
import { P } from "@/lib/admin/permissions"
import { useAdminMutation } from "@/lib/admin/query"
import { IMAGES_KEY, SAVED_KEY, buildEmailHtml, linksOf, saveHtml, sendEmbedderEmail, withLinks, type EmailMode, type EmbedderImage } from "@/lib/admin/embedder"
import { cn } from "@/lib/utils"

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MAX_RECIPIENTS = 100

const MODES: { id: EmailMode; label: string; hint: string }[] = [
  { id: "template", label: "Products", hint: "The product cards" },
  { id: "both", label: "Message + products", hint: "Your note above the cards" },
  { id: "normal", label: "Message only", hint: "Plain text, no cards" },
]

/**
 * Emails the chosen products (or a saved email) from our email account: recipients, subject, an optional message and
 * the HTML, which can be edited and previewed. The email can also be saved to the embedder's Saved HTML.
 */
export function SendEmailDialog({
  open,
  onOpenChange,
  images = [],
  saved,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Products for the cards */
  images?: EmbedderImage[]
  /** A saved email instead: sent as it is */
  saved?: { name: string; subject: string; html: string }
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[94dvh] w-full flex-col gap-0 p-0 sm:max-w-4xl">
        <DialogHeader className="border-b px-6 py-5 pr-14">
          <DialogTitle className="font-heading text-xl font-extrabold">Send email</DialogTitle>
          <DialogDescription>
            {saved ? `“${saved.name}”, as saved.` : `${images.length} product${images.length === 1 ? "" : "s"}, sent from the store's email account.`}
          </DialogDescription>
        </DialogHeader>
        {open && <SendEmailForm images={images} saved={saved} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function SendEmailForm({ images: chosen, saved, onDone }: { images: EmbedderImage[]; saved?: { name: string; subject: string; html: string }; onDone: () => void }) {
  const navigate = useNavigate()
  const [images, setImages] = useState(() => withLinks(chosen))
  const [emails, setEmails] = useState<string[]>([])
  const [draft, setDraft] = useState("")
  const [emailError, setEmailError] = useState<string | null>(null)
  const [mode, setMode] = useState<EmailMode>("template")
  const [subject, setSubject] = useState(saved?.subject || "Your selected products from Maxxparcel")
  const [message, setMessage] = useState("")
  // Hand edits to the HTML, kept until the message or the type changes (then the HTML is built again)
  const [edited, setEdited] = useState<string | null>(saved?.html ?? null)

  const generated = useMemo(() => buildEmailHtml(images, mode === "both" ? message : ""), [images, mode, message])
  const html = edited ?? generated
  const needsMessage = !saved && mode !== "template"
  const showsHtml = saved || mode !== "normal"

  const addEmails = (raw: string) => {
    const parts = raw.split(/[\s,;]+/).map((p) => p.trim().toLowerCase()).filter(Boolean)
    if (!parts.length) return
    // Good addresses become chips; bad ones stay in the box to be fixed
    const bad = parts.filter((p) => !EMAIL_RE.test(p))
    const next = [...new Set([...emails, ...parts.filter((p) => EMAIL_RE.test(p))])]
    if (next.length > MAX_RECIPIENTS) return setEmailError(`Send to ${MAX_RECIPIENTS} addresses at most. For more, use a campaign.`)
    setEmails(next)
    setDraft(bad.join(", "))
    setEmailError(
      bad.length === 0 ? null : bad.length === 1 ? `“${bad[0]}” isn't a valid email address.` : `${bad.length} of these aren't valid email addresses.`,
    )
  }
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === "," || e.key === ";") {
      e.preventDefault()
      addEmails(draft)
    } else if (e.key === "Backspace" && !draft && emails.length) {
      setEmails(emails.slice(0, -1))
    }
  }

  const pending = draft.trim()
  // The chips plus a valid address still in the box (sending adds it, no need to press Enter first)
  const recipients = [...new Set([...emails, ...(EMAIL_RE.test(pending) ? [pending.toLowerCase()] : [])])]
  const send = useAdminMutation(
    () => {
      const plain = !saved && mode === "normal"
      return sendEmbedderEmail({
        emails: recipients,
        subject: subject.trim(),
        body: plain ? message.trim() : html,
        templated: !plain,
        hotlinks: saved ? [] : images.map((i) => i.id),
      })
    },
    { invalidate: [IMAGES_KEY], onSuccess: onDone },
  )
  const keep = useAdminMutation(
    () => saveHtml({ name: subject.trim() || "Email", kind: "Email", html, subject: subject.trim(), images: images.map((i) => i.id), links: linksOf(images) }),
    { invalidate: [SAVED_KEY], onSuccess: (data) => (onDone(), navigate(`/admin/embedder/saved/${data.id}`)) },
  )

  const canSend = recipients.length > 0 && subject.trim() && (!needsMessage || message.trim())

  return (
    <>
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
        <div className="space-y-1.5">
          <label htmlFor="embed-recipients" className="text-sm font-medium text-foreground/85">
            Recipients
          </label>
          <div
            className={cn(
              "flex min-h-11 flex-wrap items-center gap-1.5 rounded-lg border bg-card px-2 py-1.5 focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/15",
              emailError ? "border-destructive" : "border-input",
            )}
          >
            {emails.map((email) => (
              <span key={email} className="inline-flex items-center gap-1 rounded-full bg-lavender py-1 pr-1 pl-2.5 text-xs font-medium text-brand-deep">
                {email}
                <button type="button" onClick={() => setEmails(emails.filter((e) => e !== email))} aria-label={`Remove ${email}`} className="grid size-5 place-items-center rounded-full hover:bg-primary/15">
                  <X className="size-3" aria-hidden />
                </button>
              </span>
            ))}
            <input
              id="embed-recipients"
              type="text"
              inputMode="email"
              autoComplete="off"
              spellCheck={false}
              value={draft}
              onChange={(e) => (setDraft(e.target.value), setEmailError(null))}
              onKeyDown={onKeyDown}
              onBlur={() => draft.trim() && addEmails(draft)}
              onPaste={(e) => {
                const text = e.clipboardData.getData("text")
                if (/[\s,;]/.test(text.trim())) {
                  e.preventDefault()
                  addEmails(text)
                }
              }}
              placeholder={emails.length ? "Add another" : "name@example.com"}
              className="h-8 min-w-48 flex-1 bg-transparent px-1.5 text-[0.95rem] outline-none placeholder:text-muted-foreground/70"
            />
          </div>
          <p className={cn("text-xs", emailError ? "text-error" : "text-muted-foreground")}>
            {emailError ?? "Press Enter or comma after each address. You can paste a list too."}
          </p>
        </div>

        {!saved && (
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-foreground/85">What to send</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {MODES.map((m) => (
                <label
                  key={m.id}
                  className={cn(
                    "flex cursor-pointer flex-col rounded-xl border px-3.5 py-2.5 transition-colors",
                    mode === m.id ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:border-foreground/25",
                  )}
                >
                  <input type="radio" name="embed-mode" value={m.id} checked={mode === m.id} onChange={() => (setMode(m.id), setEdited(null))} className="sr-only" />
                  <span className="text-sm font-semibold">{m.label}</span>
                  <span className="text-xs text-muted-foreground">{m.hint}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <TextField label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={255} />

        {needsMessage && (
          <div className="space-y-1.5">
            <label htmlFor="embed-message" className="text-sm font-medium text-foreground/85">
              Message
            </label>
            <textarea
              id="embed-message"
              rows={4}
              value={message}
              onChange={(e) => (setMessage(e.target.value), setEdited(null))}
              placeholder="Hi Sam, here are the cards we talked about…"
              className="w-full rounded-lg border border-input bg-card px-3.5 py-2.5 text-[0.95rem] outline-none placeholder:text-muted-foreground/70 focus:border-primary focus:ring-4 focus:ring-primary/15"
            />
            {edited !== null && mode === "both" && <p className="text-xs text-warning-ink">Changing the message rebuilds the email and replaces your code edits.</p>}
          </div>
        )}

        {showsHtml && !saved && (
          <div className="space-y-2">
            <p className="text-sm font-medium text-foreground/85">Products</p>
            <ProductList inDialog images={images} onChange={(list) => (setImages(list), setEdited(null))} />
            {edited !== null && <p className="text-xs text-warning-ink">Changing the products rebuilds the email and replaces your code edits.</p>}
          </div>
        )}

        {showsHtml && (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium text-foreground/85">Email</p>
              {edited !== null && !saved && (
                <button type="button" onClick={() => setEdited(null)} className="text-xs font-semibold text-primary hover:underline">
                  Undo code edits
                </button>
              )}
            </div>
            <HtmlWorkbench html={html} onChange={setEdited} kind="Email" title={subject || "Email"} />
          </div>
        )}
      </div>

      <div className="flex flex-col-reverse gap-2 border-t bg-card px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          {showsHtml && !saved && (
            <PermissionGate permission={P.createHotlink} fallback={null}>
              <Button type="button" variant="ghost" size="lg" onClick={() => keep.mutate(undefined)} disabled={keep.isPending}>
                {keep.isPending ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <Save data-icon="inline-start" />} Save to Saved HTML
              </Button>
            </PermissionGate>
          )}
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="xl" onClick={onDone}>
            Cancel
          </Button>
          <Button
            type="button"
            size="xl"
            disabled={!canSend || send.isPending}
            onClick={() => {
              // An address still being typed is sent to as well
              if (pending && !EMAIL_RE.test(pending)) return setEmailError(`“${pending}” isn't a valid email address.`)
              send.mutate(undefined)
            }}
          >
            {send.isPending ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <Mail data-icon="inline-start" />}
            Send{recipients.length > 1 ? ` to ${recipients.length}` : ""}
          </Button>
        </div>
      </div>
    </>
  )
}
