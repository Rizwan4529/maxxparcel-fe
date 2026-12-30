import { useMemo, useState, type ReactNode } from "react"
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom"
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query"
import { ArrowLeft, ArrowRight, CalendarClock, Check, ChevronDown, FlaskConical, Loader2, Save, Send, TriangleAlert, Users } from "lucide-react"
import { toast } from "@/lib/toast"
import { Button } from "@/components/ui/button"
import { TextField } from "@/components/checkout/Fields"
import { AdminPageHeader } from "@/components/admin/AdminPage"
import { ConfirmDialog } from "@/components/admin/ConfirmDialog"
import { EmailFrame, EmailWidthToggle, emailBackdrop, type EmailWidth } from "@/components/admin/EmailFrame"
import { PermissionGate } from "@/components/admin/PermissionGate"
import { AudienceBuilder } from "@/components/admin/campaigns/AudienceBuilder"
import { CampaignContentEditor } from "@/components/admin/campaigns/CampaignContentEditor"
import { useDebounced } from "@/hooks/use-debounced"
import { usePageMeta } from "@/hooks/use-page-meta"
import {
  BANNER_FIELDS,
  CAMPAIGNS_KEY,
  EMPTY_AUDIENCE,
  TYPE_INFO,
  campaignAction,
  countAudience,
  createCampaign,
  estimateText,
  getCampaign,
  hasBody,
  num,
  previewCampaign,
  sendTestCampaign,
  updateCampaign,
  type Audience,
  type BannerField,
  type Campaign,
  type CampaignBody,
  type CampaignType,
} from "@/lib/admin/campaigns"
import { P } from "@/lib/admin/permissions"
import { dateToStore, formatLocal, formatStore, storeToDate, visitorIsElsewhere } from "@/lib/admin/store-time"
import { errorMessage } from "@/lib/api"
import { parseApiDate } from "@/lib/format"
import { cn } from "@/lib/utils"
import { useAdminAuthStore, useCan } from "@/stores/admin-auth"

const STEPS = ["Details", "Content", "Audience", "Send"] as const

const BANNER: { key: BannerField; label: string; placeholder: string; max: number }[] = [
  { key: "banner_kicker", label: "Small label", placeholder: "Weekend deals", max: 60 },
  { key: "banner_title", label: "Big title", placeholder: "Up to 30% off graphics cards", max: 80 },
  { key: "banner_subtitle", label: "Line under the title", placeholder: "Friday to Sunday only", max: 140 },
  { key: "banner_strip", label: "Strip under the banner", placeholder: "PC parts · Tech · Digital services", max: 160 },
  { key: "banner_url", label: "Banner opens", placeholder: "https://maxxparcel.com/shop (else the shop)", max: 500 },
]

const fromCampaign = (c?: Campaign): CampaignBody => ({
  name: c?.name ?? "",
  type: c?.type ?? "marketing",
  subject: c?.subject ?? "",
  preheader: c?.preheader ?? "",
  body_html: c?.body_html ?? "",
  ...(Object.fromEntries(BANNER_FIELDS.map((k) => [k, c?.[k] ?? ""])) as Record<BannerField, string>),
  audience: { ...EMPTY_AUDIENCE, ...(c?.audience ?? {}) },
})

/** /admin/campaigns/new and /admin/campaigns/:campaignId/edit */
export default function CampaignEditorPage() {
  const { campaignId } = useParams()
  const id = Number(campaignId) || null
  usePageMeta({ title: id ? "Edit campaign" : "New campaign", noindex: true })
  const campaign = useQuery({ queryKey: [...CAMPAIGNS_KEY, "one", id], queryFn: ({ signal }) => getCampaign(id!, signal), enabled: !!id })

  return (
    <PermissionGate permission={P.createCampaign}>
      {id && campaign.isPending ? (
        <div className="space-y-4">
          <div className="h-10 w-72 animate-pulse rounded-xl bg-muted" />
          <div className="h-[480px] animate-pulse rounded-3xl bg-muted" />
        </div>
      ) : id && campaign.isError ? (
        <div className="rounded-2xl border border-dashed bg-card px-6 py-14 text-center">
          <p className="font-semibold">This campaign didn't load</p>
          <p className="mt-1 text-sm text-muted-foreground">{errorMessage(campaign.error)}</p>
          <Button className="mt-4" variant="outline" asChild>
            <Link to="/admin/campaigns">Back to campaigns</Link>
          </Button>
        </div>
      ) : campaign.data && !["draft", "scheduled"].includes(campaign.data.status) ? (
        <Navigate to={`/admin/campaigns/${campaign.data.id}`} replace />
      ) : (
        <Editor key={id ?? "new"} id={id} saved={campaign.data} />
      )}
    </PermissionGate>
  )
}

function Editor({ id, saved }: { id: number | null; saved?: Campaign }) {
  const navigate = useNavigate()
  const client = useQueryClient()
  const [search, setSearch] = useSearchParams()
  const step = Math.min(3, Math.max(0, Number(search.get("step")) || 0))
  const [form, setForm] = useState<CampaignBody>(() => fromCampaign(saved))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const set = (patch: Partial<CampaignBody>) => setForm((f) => ({ ...f, ...patch }))

  /** Saves the draft (creating it the first time). Returns its id. */
  const save = async (quiet = true) => {
    setSaving(true)
    try {
      if (!id) {
        const { data, message } = await createCampaign(form)
        client.setQueryData([...CAMPAIGNS_KEY, "one", data.id], data)
        if (!quiet && message) toast.success(message)
        return data.id
      }
      const { data, message } = await updateCampaign(id, form)
      client.setQueryData([...CAMPAIGNS_KEY, "one", id], data)
      if (!quiet && message) toast.success(message)
      return id
    } finally {
      setSaving(false)
      void client.invalidateQueries({ queryKey: CAMPAIGNS_KEY, exact: false, refetchType: "none" })
    }
  }

  const validate = (index: number) => {
    const next: Record<string, string> = {}
    if (index >= 0) {
      if (!form.name.trim()) next.name = "Give the campaign a name (only the team sees it)"
      if (!form.subject.trim()) next.subject = "Write a subject line"
    }
    if (index >= 1 && !hasBody(form.body_html)) next.body_html = "Write the email first"
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const goTo = async (target: number) => {
    if (target > step && !validate(Math.min(step, 1))) {
      if (step > 0 && !form.name.trim()) setSearch({ step: "0" }, { replace: true })
      return
    }
    try {
      const savedId = await save()
      if (!id) navigate(`/admin/campaigns/${savedId}/edit?step=${target}`, { replace: true })
      else setSearch({ step: String(target) }, { replace: true })
      window.scrollTo({ top: 0, behavior: "smooth" })
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }

  return (
    <>
      <Link to="/admin/campaigns" className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Campaigns
      </Link>
      <AdminPageHeader
        title={id ? form.name || "Campaign" : "New campaign"}
        description={saved?.status === "scheduled" && saved.scheduled_at ? `Scheduled for ${formatStore(parseApiDate(saved.scheduled_at), true)}. Changes apply to the scheduled send.` : "Saved as a draft each time you move to the next step."}
        actions={
          <Button
            size="xl"
            variant="outline"
            disabled={saving}
            onClick={async () => {
              if (!form.name.trim()) return validate(0)
              try {
                const savedId = await save(false)
                if (!id) navigate(`/admin/campaigns/${savedId}/edit?step=${step}`, { replace: true })
              } catch (e) {
                toast.error(errorMessage(e))
              }
            }}
          >
            {saving ? <Loader2 data-icon="inline-start" className="animate-spin" /> : <Save data-icon="inline-start" />}
            Save draft
          </Button>
        }
      />

      <ol className="mb-6 flex gap-1 overflow-x-auto rounded-2xl border bg-card p-1 [scrollbar-width:none]" aria-label="Steps">
        {STEPS.map((label, i) => {
          const done = i < step
          const current = i === step
          return (
            <li key={label} className="min-w-fit flex-1">
              <button
                type="button"
                onClick={() => void goTo(i)}
                disabled={!id && i > 0 && i !== step + 1}
                aria-current={current ? "step" : undefined}
                className={cn(
                  "flex h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium transition-colors disabled:opacity-50",
                  current ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <span className={cn("grid size-5 place-items-center rounded-full border text-[11px] font-bold", current ? "border-background/40" : done ? "border-primary bg-primary text-primary-foreground" : "border-current")}>
                  {done ? <Check className="size-3" aria-hidden /> : i + 1}
                </span>
                {label}
              </button>
            </li>
          )
        })}
      </ol>

      {step === 0 && <DetailsStep form={form} set={set} errors={errors} />}
      {step === 1 && <ContentStep id={id} form={form} set={set} error={errors.body_html} />}
      {step === 2 && <AudienceStep form={form} set={set} />}
      {step === 3 && id && <SendStep id={id} form={form} save={save} />}

      {step < 3 && (
        <div className="mt-8 flex items-center justify-between gap-3 border-t pt-5">
          {step > 0 ? (
            <Button variant="ghost" size="xl" onClick={() => void goTo(step - 1)}>
              <ArrowLeft data-icon="inline-start" /> {STEPS[step - 1]}
            </Button>
          ) : (
            <span />
          )}
          <Button size="xl" onClick={() => void goTo(step + 1)} disabled={saving}>
            {saving && <Loader2 data-icon="inline-start" className="animate-spin" />}
            Next: {STEPS[step + 1]} <ArrowRight data-icon="inline-end" />
          </Button>
        </div>
      )}
    </>
  )
}

type StepProps = { form: CampaignBody; set: (patch: Partial<CampaignBody>) => void }

function Card({ title, text, children, className }: { title?: string; text?: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-3xl border bg-card p-5 sm:p-6", className)}>
      {title && <h2 className={cn("text-lg", !text && "mb-4")}>{title}</h2>}
      {text && <p className="mt-0.5 mb-4 text-sm text-muted-foreground">{text}</p>}
      {children}
    </section>
  )
}

function DetailsStep({ form, set, errors }: StepProps & { errors: Record<string, string> }) {
  const [bannerOpen, setBannerOpen] = useState(() => BANNER.some((b) => form[b.key]))
  return (
    <div className="grid max-w-3xl gap-5">
      <Card>
        <div className="grid gap-4">
          <TextField label="Campaign name" hint="Only the team sees this." value={form.name} onChange={(e) => set({ name: e.target.value })} error={errors.name} maxLength={150} placeholder="Weekend GPU deals" />
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Kind of email</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {(Object.keys(TYPE_INFO) as CampaignType[]).map((t) => (
                <label
                  key={t}
                  className={cn(
                    "relative cursor-pointer rounded-2xl border p-4 transition-[border-color,box-shadow] has-focus-visible:ring-4 has-focus-visible:ring-primary/20",
                    form.type === t ? "border-primary bg-lavender/50 dark:bg-brand-deep/15" : "hover:border-primary/50",
                  )}
                >
                  <input
                    type="radio"
                    name="campaign-type"
                    value={t}
                    checked={form.type === t}
                    onChange={() => set({ type: t, audience: t === "marketing" ? { ...form.audience, all_customers: false } : form.audience })}
                    className="sr-only"
                  />
                  <span className="flex items-center justify-between font-semibold">
                    {TYPE_INFO[t].label}
                    <span className={cn("grid size-5 place-items-center rounded-full border-2", form.type === t ? "border-primary bg-primary text-primary-foreground" : "border-border")} aria-hidden>
                      {form.type === t && <Check className="size-3" />}
                    </span>
                  </span>
                  <span className="mt-1 block text-sm text-muted-foreground">{TYPE_INFO[t].hint}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      </Card>

      <Card title="Inbox" text="What people see before they open it. The email comes from Maxxparcel.">
        <div className="grid gap-4">
          <TextField label="Subject" value={form.subject} onChange={(e) => set({ subject: e.target.value })} error={errors.subject} maxLength={200} placeholder="New graphics cards just landed, {{first_name}}" hint="Add {{first_name}} to greet each reader by name." />
          <TextField label="Preview text" optional value={form.preheader} onChange={(e) => set({ preheader: e.target.value })} maxLength={200} placeholder="RTX 40 series, mechanical keyboards and more" hint="The grey line shown after the subject in most inboxes." />
          <InboxPreview subject={form.subject} preheader={form.preheader} />
        </div>
      </Card>

      <section className="rounded-3xl border bg-card">
        <button type="button" aria-expanded={bannerOpen} onClick={() => setBannerOpen((o) => !o)} className="flex w-full items-center justify-between gap-3 p-5 text-left sm:p-6">
          <span>
            <span className="block text-lg font-semibold">Top banner</span>
            <span className="text-sm text-muted-foreground">An optional purple banner above the email, with a title and a short line.</span>
          </span>
          <ChevronDown className={cn("size-5 shrink-0 text-muted-foreground transition-transform", bannerOpen && "rotate-180")} aria-hidden />
        </button>
        {bannerOpen && (
          <div className="grid gap-4 border-t p-5 sm:grid-cols-2 sm:p-6">
            {BANNER.map((b) => (
              <TextField key={b.key} label={b.label} optional value={form[b.key]} maxLength={b.max} placeholder={b.placeholder} onChange={(e) => set({ [b.key]: e.target.value })} wrapperClassName={b.key === "banner_title" || b.key === "banner_url" ? "sm:col-span-2" : undefined} />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

function InboxPreview({ subject, preheader }: { subject: string; preheader: string }) {
  const fill = (s: string) => s.replace(/\{\{\s*first_name\s*\}\}/g, "Alex")
  return (
    <div className="rounded-2xl border bg-background p-3" aria-label="How it looks in an inbox">
      <div className="flex items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary font-display text-sm font-bold text-primary-foreground" aria-hidden>
          M
        </span>
        <div className="min-w-0 flex-1 text-sm">
          <p className="flex justify-between gap-2">
            <span className="font-semibold">Maxxparcel</span>
            <span className="text-xs text-muted-foreground">9:41 AM</span>
          </p>
          <p className="truncate">
            <span className="font-semibold">{fill(subject) || "Your subject"}</span>
            <span className="text-muted-foreground"> – {fill(preheader) || "Preview text"}</span>
          </p>
        </div>
      </div>
    </div>
  )
}

function ContentStep({ id, form, set, error }: StepProps & { id: number | null; error?: string }) {
  const [width, setWidth] = useState<EmailWidth>("desktop")
  const body = useMemo(
    () => ({ subject: form.subject, preheader: form.preheader, body_html: form.body_html, ...(Object.fromEntries(BANNER_FIELDS.map((k) => [k, form[k]])) as Record<BannerField, string>) }),
    [form],
  )
  const debounced = useDebounced(body, 600)
  const preview = useQuery({ queryKey: ["admin", "campaign-preview", debounced], queryFn: ({ signal }) => previewCampaign(debounced, signal), placeholderData: keepPreviousData })

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="space-y-4">
        <CampaignContentEditor value={form.body_html} onChange={(html) => set({ body_html: html })} invalid={!!error} />
        {error && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {error}
          </p>
        )}
        <TestSend id={id} body={body} />
      </div>
      <div className="overflow-hidden rounded-3xl border bg-card xl:sticky xl:top-20">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">Live preview</p>
            <p className="flex items-center gap-2 truncate text-sm font-semibold">
              {preview.data?.subject || form.subject || "No subject yet"}
              {preview.isFetching && <Loader2 className="size-3.5 animate-spin text-muted-foreground" aria-label="Updating" />}
            </p>
          </div>
          <EmailWidthToggle value={width} onChange={setWidth} />
        </div>
        <div className={cn(emailBackdrop, "max-h-[calc(100dvh-12rem)] overflow-y-auto px-3 py-5")}>
          {preview.data ? (
            <EmailFrame html={preview.data.html} title="Campaign email preview" width={width} />
          ) : preview.isError ? (
            <p className="py-16 text-center text-sm text-muted-foreground">The preview couldn't be built.</p>
          ) : (
            <div className="mx-auto h-[520px] max-w-[640px] animate-pulse rounded-xl bg-muted" />
          )}
        </div>
        <p className="border-t px-5 py-3 text-xs text-muted-foreground">Shown for a reader called Alex. The real email has each person's name and their own unsubscribe link.</p>
      </div>
    </div>
  )
}

function TestSend({ id, body }: { id: number | null; body: Parameters<typeof sendTestCampaign>[1] }) {
  const me = useAdminAuthStore((s) => s.user?.email ?? "")
  const [to, setTo] = useState(me)
  const [sending, setSending] = useState(false)
  return (
    <form
      className="flex flex-col gap-3 rounded-2xl border bg-card p-4 sm:flex-row sm:items-end"
      onSubmit={async (e) => {
        e.preventDefault()
        setSending(true)
        try {
          const { message } = await sendTestCampaign(to.trim(), body, id ?? undefined)
          toast.success(message || `Test sent to ${to}`)
        } catch (err) {
          toast.error(errorMessage(err))
        } finally {
          setSending(false)
        }
      }}
    >
      <TextField label="Send a test to" type="email" required value={to} onChange={(e) => setTo(e.target.value)} wrapperClassName="flex-1" hint="The subject starts with [Test]. Nobody else gets it." />
      <Button type="submit" variant="outline" size="xl" disabled={sending || !to.trim()} className="sm:mb-6">
        {sending ? <Loader2 data-icon="inline-start" className="animate-spin" /> : <FlaskConical data-icon="inline-start" />}
        Send test
      </Button>
    </form>
  )
}

function useAudienceCount(type: CampaignType, audience: Audience) {
  const key = useDebounced(JSON.stringify([type, audience]), 400)
  return useQuery({
    queryKey: ["admin", "campaign-audience", key],
    queryFn: ({ signal }) => {
      const [t, a] = JSON.parse(key) as [CampaignType, Audience]
      return countAudience(t, a, signal)
    },
    placeholderData: keepPreviousData,
    retry: false,
  })
}

function AudienceStep({ form, set }: StepProps) {
  const count = useAudienceCount(form.type, form.audience)
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <AudienceBuilder type={form.type} value={form.audience} onChange={(audience) => set({ audience })} />
      <aside className="rounded-3xl border bg-card p-5 lg:sticky lg:top-20" aria-live="polite">
        <p className="text-xs font-bold tracking-[0.12em] text-muted-foreground uppercase">Recipients</p>
        {count.isError ? (
          <p className="mt-2 flex gap-2 text-sm text-destructive">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            {errorMessage(count.error)}
          </p>
        ) : (
          <>
            <p className={cn("mt-1 font-display text-4xl font-bold tabular-nums transition-opacity", count.isFetching && "opacity-50")}>{count.data ? num(count.data.data.recipients) : "–"}</p>
            <p className="text-sm text-muted-foreground">{count.data?.data.recipients === 1 ? "person gets it" : "people get it"}</p>
            {count.data && (
              <dl className="mt-4 space-y-1.5 border-t pt-4 text-sm">
                <Row label="Left out (unsubscribed, bounced or blocked)" value={count.data.data.skipped_suppressed} />
                <Row label="Counted once (in more than one group)" value={count.data.data.duplicates} />
                <Row label="Typed addresses that aren't valid" value={count.data.data.invalid_manual_count} />
              </dl>
            )}
            {!!count.data?.data.invalid_manual.length && <p className="mt-2 text-xs break-all text-destructive">{count.data.data.invalid_manual.slice(0, 5).join(", ")}</p>}
            {count.data && <p className="mt-4 rounded-xl bg-muted/60 p-3 text-xs text-muted-foreground">{estimateText(count.data.data.estimate) || "Choose who gets it."}</p>}
          </>
        )}
      </aside>
    </div>
  )
}

const Row = ({ label, value }: { label: string; value: number }) => (
  <div className="flex justify-between gap-3">
    <dt className="text-muted-foreground">{label}</dt>
    <dd className="font-medium tabular-nums">{num(value)}</dd>
  </div>
)

function SendStep({ id, form, save }: { id: number; form: CampaignBody; save: () => Promise<number> }) {
  const navigate = useNavigate()
  const client = useQueryClient()
  const canSend = useCan(P.sendCampaign)
  const count = useAudienceCount(form.type, form.audience)
  const [mode, setMode] = useState<"now" | "schedule">("now")
  const [{ date, time }, setWhen] = useState(() => dateToStore(new Date(Date.now() + 3_600_000)))
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState("")
  const recipients = count.data?.data.recipients ?? 0
  const at = mode === "schedule" ? storeToDate(date, time) : null
  const elsewhere = visitorIsElsewhere()

  const send = async () => {
    setError("")
    if (mode === "schedule" && (!at || at.getTime() <= new Date().getTime())) {
      setError("Choose a time in the future")
      throw new Error("bad time")
    }
    try {
      await save()
      const { message } = await campaignAction(id, "send", at ? { scheduled_at: at.toISOString() } : undefined)
      toast.success(message)
      await client.invalidateQueries({ queryKey: CAMPAIGNS_KEY })
      navigate(`/admin/campaigns/${id}`)
    } catch (e) {
      toast.error(errorMessage(e))
      throw e
    }
  }

  return (
    <div className="grid max-w-3xl gap-5">
      <Card title="Check before sending">
        <dl className="grid gap-3 text-sm sm:grid-cols-[160px_1fr]">
          <dt className="text-muted-foreground">Kind</dt>
          <dd className="font-medium">{TYPE_INFO[form.type].label}</dd>
          <dt className="text-muted-foreground">Subject</dt>
          <dd className="font-medium">{form.subject}</dd>
          {form.preheader && (
            <>
              <dt className="text-muted-foreground">Preview text</dt>
              <dd>{form.preheader}</dd>
            </>
          )}
          <dt className="text-muted-foreground">Recipients</dt>
          <dd className="flex items-center gap-2 font-medium">
            <Users className="size-4 text-primary" aria-hidden />
            {count.isPending ? "Counting…" : count.isError ? <span className="text-destructive">{errorMessage(count.error)}</span> : `${num(recipients)} ${recipients === 1 ? "person" : "people"}`}
          </dd>
          {count.data && recipients > 0 && (
            <>
              <dt className="text-muted-foreground">Sending speed</dt>
              <dd className="text-muted-foreground">{estimateText(count.data.data.estimate)}</dd>
            </>
          )}
        </dl>
      </Card>

      <Card title="When">
        <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="When to send">
          {(
            [
              ["now", Send, "Send now", "Starts within a minute."],
              ["schedule", CalendarClock, "Schedule", "Pick a day and time (New York time)."],
            ] as const
          ).map(([key, Icon, label, hint]) => (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={mode === key}
              onClick={() => setMode(key)}
              className={cn("flex gap-3 rounded-2xl border p-4 text-left transition-colors", mode === key ? "border-primary bg-lavender/50 dark:bg-brand-deep/15" : "hover:border-primary/50")}
            >
              <Icon className={cn("mt-0.5 size-5 shrink-0", mode === key ? "text-primary" : "text-muted-foreground")} aria-hidden />
              <span>
                <span className="block font-semibold">{label}</span>
                <span className="text-sm text-muted-foreground">{hint}</span>
              </span>
            </button>
          ))}
        </div>
        {mode === "schedule" && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <TextField label="Day" type="date" value={date} min={dateToStore(new Date()).date} onChange={(e) => setWhen({ date: e.target.value, time })} />
            <TextField label="Time (ET)" type="time" value={time} onChange={(e) => setWhen({ date, time: e.target.value })} hint={at && elsewhere ? `${formatLocal(at)} where you are` : undefined} />
          </div>
        )}
        {error && (
          <p role="alert" className="mt-3 text-sm font-medium text-destructive">
            {error}
          </p>
        )}
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-5">
        <Button variant="ghost" size="xl" asChild>
          <Link to={`/admin/campaigns/${id}/edit?step=2`}>
            <ArrowLeft data-icon="inline-start" /> Audience
          </Link>
        </Button>
        {canSend ? (
          <Button size="xl" disabled={!recipients || count.isFetching} onClick={() => setConfirming(true)}>
            {mode === "now" ? <Send data-icon="inline-start" /> : <CalendarClock data-icon="inline-start" />}
            {mode === "now" ? `Send to ${num(recipients)}` : "Schedule"}
          </Button>
        ) : (
          <p className="text-sm text-muted-foreground">Your role can prepare campaigns. Someone with "Send campaigns" sends it.</p>
        )}
      </div>

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        destructive={false}
        title={mode === "now" ? `Send "${form.subject}" now?` : "Schedule this campaign?"}
        description={
          mode === "now"
            ? `${num(recipients)} ${recipients === 1 ? "person gets" : "people get"} it. You can pause or cancel while it sends, but emails already sent can't be taken back.`
            : `It goes out ${at ? formatStore(at, true) : ""}. You can still edit or cancel it until then.`
        }
        confirmLabel={mode === "now" ? "Send now" : "Schedule"}
        onConfirm={send}
      />
    </div>
  )
}
