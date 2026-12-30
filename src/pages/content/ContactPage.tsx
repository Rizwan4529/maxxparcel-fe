import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react"
import { Link } from "react-router-dom"
import { CheckCircle2, ChevronDown, Clock, HelpCircle, Mail, MapPin, MessageSquareText, Phone } from "lucide-react"
import { toast } from "@/lib/toast"
import { PageHero } from "@/components/content/PageHero"
import { FieldShell, TextField, inputClass } from "@/components/checkout/Fields"
import { Button } from "@/components/ui/button"
import { usePageMeta } from "@/hooks/use-page-meta"
import { errorMessage } from "@/lib/api"
import { getContactSubjects, sendContactMessage, useBusiness, type ContactSubject } from "@/lib/content"
import { STORE } from "@/lib/store-config"
import { useUser } from "@/stores/auth"
import { cn } from "@/lib/utils"

const MESSAGE_MAX = 500
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type Errors = Partial<Record<"full_name" | "email" | "mobile" | "subject" | "message", string>>

function InfoRow({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <li className="flex gap-3.5">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-primary">{icon}</span>
      <div className="min-w-0 text-sm">
        <p className="font-semibold">{label}</p>
        <div className="mt-0.5 break-words text-muted-foreground">{children}</div>
      </div>
    </li>
  )
}

export default function ContactPage() {
  const user = useUser()
  const business = useBusiness()
  const [subjects, setSubjects] = useState<ContactSubject[]>([])
  const [form, setForm] = useState({
    full_name: user?.full_name?.trim() || "",
    email: user?.email || "",
    mobile: user?.mobile || "",
    subject: "",
    message: "",
  })
  const [errors, setErrors] = useState<Errors>({})
  const [sending, setSending] = useState(false)
  const [sentTo, setSentTo] = useState<string | null>(null)
  const formCard = useRef<HTMLElement>(null)

  usePageMeta({
    title: "Contact us",
    description: "Questions about an order, a product or a web or design project? Send the Maxxparcel team a message.",
  })

  useEffect(() => {
    const controller = new AbortController()
    getContactSubjects(controller.signal)
      .then(setSubjects)
      .catch((e) => {
        const message = errorMessage(e)
        if (message) toast.error(message)
      })
    return () => controller.abort()
  }, [])

  const set = (key: keyof typeof form, value: string) => {
    setForm((f) => ({ ...f, [key]: value }))
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }))
  }

  const validate = () => {
    const next: Errors = {}
    if (!form.full_name.trim()) next.full_name = "Enter your name."
    if (!EMAIL_RE.test(form.email.trim())) next.email = "Enter a valid email address, like name@example.com."
    if (form.mobile.trim() && !/^\+?[0-9 ()-]{6,}$/.test(form.mobile.trim())) next.mobile = "Use numbers only, with an optional leading +."
    if (!form.subject) next.subject = "Choose what your message is about."
    if (form.message.trim().length < 10) next.message = "Tell us a little more (at least 10 characters)."
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!validate()) {
      toast.error("Please check the highlighted fields.")
      return
    }
    setSending(true)
    try {
      const { message } = await sendContactMessage({
        full_name: form.full_name.trim(),
        email: form.email.trim(),
        mobile: form.mobile.trim() ? form.mobile.replace(/[^+\d ]/g, "").trim() : undefined,
        subject: Number(form.subject),
        message: form.message.trim(),
      })
      toast.success(message || "Message sent")
      setSentTo(form.email.trim())
      // The thank-you card is shorter than the form: bring it into view
      requestAnimationFrame(() => formCard.current?.scrollIntoView({ behavior: "smooth", block: "start" }))
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setSending(false)
    }
  }

  const supportEmail = business?.support_email || STORE.supportEmail
  const phone = business?.phone || STORE.supportPhone
  const hours = business?.support_hours || "Monday to Friday, 9am to 6pm"
  const subjectError = errors.subject

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 md:py-10 lg:px-8">
      <PageHero
        crumbs={[{ label: "Home", to: "/" }, { label: "Contact us" }]}
        eyebrow="We're here to help"
        title="Get in touch"
        description="Ask about an order, a product before you buy, or a website or design project. A real person replies, usually within one business day."
        icon={<MessageSquareText className="size-7" aria-hidden />}
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-8">
        <section ref={formCard} aria-labelledby="contact-form-title" className="scroll-mt-24 rounded-3xl border bg-card p-5 shadow-soft sm:p-8">
          {sentTo ? (
            <div className="py-8 text-center sm:py-12" role="status">
              <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-success/12 text-success">
                <CheckCircle2 className="size-8" aria-hidden />
              </span>
              <h2 id="contact-form-title" className="mt-5 text-2xl">
                Thanks, your message is on its way
              </h2>
              <p className="mx-auto mt-2 max-w-md text-muted-foreground">
                We'll reply to <strong className="text-foreground">{sentTo}</strong>. While you wait, the answer might already be in our help centre.
              </p>
              <div className="mt-7 flex flex-wrap justify-center gap-3 max-sm:w-full max-sm:action-row">
                <Button size="xl" asChild>
                  <Link to="/faq">Browse the FAQ</Link>
                </Button>
                <Button
                  size="xl"
                  variant="outline"
                  className="bg-card"
                  onClick={() => {
                    setSentTo(null)
                    setForm((f) => ({ ...f, subject: "", message: "" }))
                  }}
                >
                  Send another message
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={onSubmit} noValidate>
              <h2 id="contact-form-title" className="text-xl sm:text-2xl">
                Send us a message
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">Fields marked optional can be left blank.</p>
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <TextField
                  label="Full name"
                  autoComplete="name"
                  value={form.full_name}
                  onChange={(e) => set("full_name", e.target.value)}
                  error={errors.full_name}
                  maxLength={105}
                />
                <TextField
                  label="Email"
                  type="email"
                  autoComplete="email"
                  value={form.email}
                  onChange={(e) => set("email", e.target.value)}
                  error={errors.email}
                />
                <TextField
                  label="Phone"
                  type="tel"
                  autoComplete="tel"
                  optional
                  value={form.mobile}
                  onChange={(e) => set("mobile", e.target.value)}
                  error={errors.mobile}
                  maxLength={35}
                />
                <FieldShell label="What's it about?" error={subjectError}>
                  {({ id, describedBy, invalid }) => (
                    <div className="relative">
                      <select
                        id={id}
                        aria-invalid={invalid}
                        aria-describedby={describedBy}
                        value={form.subject}
                        onChange={(e) => set("subject", e.target.value)}
                        className={cn(inputClass, "appearance-none pr-10", !form.subject && "text-muted-foreground")}
                      >
                        <option value="" disabled>
                          {subjects.length ? "Choose a topic" : "Loading topics…"}
                        </option>
                        {subjects.map((s) => (
                          <option key={s.id} value={s.id} className="text-foreground">
                            {s.name}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                    </div>
                  )}
                </FieldShell>
                <FieldShell
                  label="Message"
                  error={errors.message}
                  className="sm:col-span-2"
                  hint={
                    <span className="flex justify-between gap-3">
                      <span>Order number, product name or project details help us answer faster.</span>
                      <span className="shrink-0 tabular-nums">
                        {form.message.length}/{MESSAGE_MAX}
                      </span>
                    </span>
                  }
                >
                  {({ id, describedBy, invalid }) => (
                    <textarea
                      id={id}
                      rows={6}
                      aria-invalid={invalid}
                      aria-describedby={describedBy}
                      value={form.message}
                      maxLength={MESSAGE_MAX}
                      onChange={(e) => set("message", e.target.value)}
                      placeholder="How can we help?"
                      className={cn(inputClass, "h-auto min-h-36 resize-y py-3 leading-relaxed")}
                    />
                  )}
                </FieldShell>
              </div>
              <div className="mt-6 flex flex-col-reverse gap-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-muted-foreground">
                  We only use these details to answer you. See our{" "}
                  <Link to="/privacy" className="font-medium text-primary hover:underline">
                    privacy policy
                  </Link>
                  .
                </p>
                <Button type="submit" size="xl" disabled={sending} className="sm:min-w-44">
                  {sending ? "Sending…" : "Send message"}
                </Button>
              </div>
            </form>
          )}
        </section>

        <aside className="space-y-6">
          <div className="rounded-3xl border bg-card p-5 shadow-soft sm:p-6">
            <h2 className="text-lg">Other ways to reach us</h2>
            <ul className="mt-5 space-y-5">
              <InfoRow icon={<Mail className="size-5" aria-hidden />} label="Email">
                <a href={`mailto:${supportEmail}`} className="text-primary hover:underline">
                  {supportEmail}
                </a>
              </InfoRow>
              <InfoRow icon={<Phone className="size-5" aria-hidden />} label="Phone">
                <a href={`tel:${phone.replace(/[^+\d]/g, "")}`} className="hover:text-foreground">
                  {phone}
                </a>
              </InfoRow>
              <InfoRow icon={<Clock className="size-5" aria-hidden />} label="Support hours">
                <span className="whitespace-pre-line">{hours}</span>
              </InfoRow>
              {business?.store_address && (
                <InfoRow icon={<MapPin className="size-5" aria-hidden />} label="Address">
                  <span className="whitespace-pre-line">{business.store_address}</span>
                </InfoRow>
              )}
            </ul>
          </div>
          <Link
            to="/faq"
            className="group flex items-center gap-4 rounded-3xl bg-night p-5 text-white shadow-soft transition-transform hover:-translate-y-0.5 sm:p-6"
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-gradient shadow-glow">
              <HelpCircle className="size-5" aria-hidden />
            </span>
            <span>
              <span className="block font-heading font-bold">Quick answers</span>
              <span className="text-sm text-white/70">Shipping, returns, payments and more in the FAQ.</span>
            </span>
          </Link>
        </aside>
      </div>
    </div>
  )
}
