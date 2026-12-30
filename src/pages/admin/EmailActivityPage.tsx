import { useState, type ReactNode } from "react"
import { Link } from "react-router-dom"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { Activity, CheckCircle2, CircleAlert, Download, Loader2, MailSearch, MessageSquareText, Search, ShieldAlert, Unplug, XCircle } from "lucide-react"
import { toast } from "@/lib/toast"
import { Button } from "@/components/ui/button"
import { AdminPageHeader } from "@/components/admin/AdminPage"
import { DataTable } from "@/components/admin/DataTable"
import { useTableParams, type TableParams } from "@/hooks/admin/use-table-params"
import { usePageMeta } from "@/hooks/use-page-meta"
import {
  ACTIVITY_KEY,
  EVENT_LABELS,
  KIND_LABELS,
  REASON_LABELS,
  emailActivitySummary,
  exportEmailActivity,
  getEmailHealth,
  getEmailHistory,
  listEmailActivity,
  listSms,
  num,
  people,
  smsSummary,
  type EmailEventName,
  type EmailEventRow,
  type EmailHealth,
  type EmailKind,
  type HistoryMessage,
  type SmsRow,
} from "@/lib/admin/campaigns"
import { adminColumnHelper } from "@/lib/admin/table"
import { errorMessage } from "@/lib/api"
import { parseApiDate } from "@/lib/format"
import { cn } from "@/lib/utils"

const col = adminColumnHelper<EmailEventRow>()
const smsCol = adminColumnHelper<SmsRow>()
const selectClass = "h-10 rounded-xl border bg-card px-3 text-sm"
const timeFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
const fmtApi = (v: string | null) => (v ? timeFmt.format(parseApiDate(v)) : "–")
const fmtIso = (v: string | null) => (v ? timeFmt.format(new Date(v)) : "–")

const eventTone = (e: string) =>
  e === "clicked" ? "bg-primary/12 text-primary" : e === "opened" ? "bg-success/12 text-success-ink" : e === "unsubscribed" ? "bg-muted text-muted-foreground" : "bg-destructive/10 text-destructive"

const TABS = [
  ["events", "Activity"],
  ["types", "By email"],
  ["health", "Delivery health"],
  ["lookup", "Look up an address"],
  ["sms", "Text messages"],
] as const
type Tab = (typeof TABS)[number][0]

/** Opens, clicks and delivery problems of every email the store sends, Brevo's health figures and the text message log. */
export default function EmailActivityPage() {
  usePageMeta({ title: "Email activity", noindex: true })
  const [tab, setTab] = useState<Tab>("events")
  return (
    <>
      <AdminPageHeader title="Email activity" description="Who opened and clicked, which emails bounced, and how delivery is doing overall." />
      <div role="tablist" aria-label="Email activity" className="-mx-1 mb-5 flex gap-1 overflow-x-auto border-b px-1 [scrollbar-width:none]">
        {TABS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={cn("relative h-11 shrink-0 px-3 text-sm font-medium transition-colors", tab === key ? "text-foreground" : "text-muted-foreground hover:text-foreground")}
          >
            {label}
            {tab === key && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-primary" aria-hidden />}
          </button>
        ))}
      </div>
      {tab === "events" && <EventsView />}
      {tab === "types" && <TypesView />}
      {tab === "health" && <HealthView />}
      {tab === "lookup" && <LookupView />}
      {tab === "sms" && <SmsView />}
    </>
  )
}

function Pill({ children, className }: { children: ReactNode; className: string }) {
  return <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap", className)}>{children}</span>
}

function DaysSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} aria-label="Period" className={selectClass}>
      <option value="7">Last 7 days</option>
      <option value="30">Last 30 days</option>
      <option value="90">Last 90 days</option>
      <option value="">All time</option>
    </select>
  )
}

/* ---------- Activity ---------- */

function EventsView() {
  const params = useTableParams({ defaultSort: "-occurred_at" })
  const [downloading, setDownloading] = useState(false)
  const result = useQuery({ queryKey: [...ACTIVITY_KEY, params.query], queryFn: ({ signal }) => listEmailActivity(params.query, signal), placeholderData: keepPreviousData })
  const columns = [
    col.accessor("occurred_at", {
      header: "When",
      enableSorting: false,
      meta: { label: "When" },
      cell: ({ getValue }) => <span className="whitespace-nowrap text-muted-foreground tabular-nums">{fmtApi(getValue())}</span>,
    }),
    col.accessor("event", {
      header: "What happened",
      enableSorting: false,
      meta: { label: "Event", exportValue: (e) => EVENT_LABELS[e.event] ?? e.event },
      cell: ({ row }) => (
        <div className="max-w-64">
          <Pill className={eventTone(row.original.event)}>{EVENT_LABELS[row.original.event] ?? row.original.event}</Pill>
          {row.original.reason && <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{row.original.reason}</p>}
          {row.original.link && row.original.event === "clicked" && <p className="mt-1 truncate text-xs text-muted-foreground">{row.original.link}</p>}
        </div>
      ),
    }),
    col.accessor("email", { header: "Address", enableSorting: false, meta: { label: "Email" }, cell: ({ getValue }) => <span className="font-medium">{getValue()}</span> }),
    col.accessor("name", {
      header: "Email",
      enableSorting: false,
      meta: { label: "Email type", alsoExport: [{ header: "Subject", value: (e) => e.subject }] },
      cell: ({ row }) => {
        const e = row.original
        return (
          <div className="max-w-xs min-w-40">
            <p className="truncate text-sm">
              {e.campaign ? (
                <Link to={`/admin/campaigns/${e.campaign}`} className="font-medium text-primary hover:underline" onClick={(ev) => ev.stopPropagation()}>
                  {e.name}
                </Link>
              ) : (
                e.name
              )}
            </p>
            <p className="text-xs text-muted-foreground">
              {KIND_LABELS[e.kind]}
              {e.audience && e.audience !== KIND_LABELS[e.kind] && ` · ${e.audience}`}
            </p>
          </div>
        )
      },
    }),
  ]
  return (
    <DataTable
      id="email-activity"
      columns={columns}
      rows={result.data?.data}
      count={result.data?.count ?? 0}
      loading={result.isPending}
      fetching={result.isFetching}
      error={result.error}
      onRetry={() => void result.refetch()}
      params={params}
      getRowId={(e) => String(e.id)}
      searchPlaceholder="Search an address or subject"
      filters={
        <>
          <EventFilters params={params} />
          <Button
            variant="outline"
            className="h-10 rounded-xl bg-card"
            disabled={downloading}
            onClick={async () => {
              setDownloading(true)
              try {
                const { event = "", kind = "", days = "" } = params.filters
                await exportEmailActivity({ event, kind, days, search: String(params.query.search ?? "") })
              } catch (e) {
                toast.error(errorMessage(e))
              } finally {
                setDownloading(false)
              }
            }}
          >
            {downloading ? <Loader2 data-icon="inline-start" className="animate-spin" /> : <Download data-icon="inline-start" />}
            Full CSV
          </Button>
        </>
      }
      exportRows={async () => (await listEmailActivity({ ...params.query, limit: 5000, offset: 0 })).data}
      empty={{ icon: <Activity className="size-6" aria-hidden />, title: "No activity yet", text: "Opens, clicks and bounces show up here as Brevo reports them." }}
    />
  )
}

function EventFilters({ params }: { params: TableParams }) {
  const f = params.filters
  return (
    <>
      <select value={f.event ?? ""} onChange={(e) => params.setFilter("event", e.target.value || null)} aria-label="Event" className={selectClass}>
        <option value="">Any event</option>
        {(Object.keys(EVENT_LABELS) as EmailEventName[]).map((e) => (
          <option key={e} value={e}>
            {EVENT_LABELS[e]}
          </option>
        ))}
      </select>
      <select value={f.kind ?? ""} onChange={(e) => params.setFilter("kind", e.target.value || null)} aria-label="Kind of email" className={selectClass}>
        <option value="">Any kind</option>
        {(Object.keys(KIND_LABELS) as EmailKind[]).map((k) => (
          <option key={k} value={k}>
            {KIND_LABELS[k]}
          </option>
        ))}
      </select>
      <DaysSelect value={f.days ?? ""} onChange={(v) => params.setFilter("days", v || null)} />
    </>
  )
}

/* ---------- By email type ---------- */

function TypesView() {
  const [days, setDays] = useState("30")
  const result = useQuery({ queryKey: [...ACTIVITY_KEY, "summary", days], queryFn: ({ signal }) => emailActivitySummary(Number(days) || 0, signal), placeholderData: keepPreviousData })
  const rows = result.data ?? []
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Each email counted once, however often it was opened.</p>
        <DaysSelect value={days} onChange={setDays} />
      </div>
      <div className="overflow-x-auto rounded-2xl border bg-card">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-semibold">Email</th>
              <th className="px-4 py-3 text-right font-semibold">Opened</th>
              <th className="px-4 py-3 text-right font-semibold">Clicked</th>
              <th className="px-4 py-3 text-right font-semibold">Problems</th>
              <th className="px-4 py-3 text-right font-semibold">Unsubscribed</th>
              <th className="px-4 py-3 text-right font-semibold">Last activity</th>
            </tr>
          </thead>
          <tbody className={cn("divide-y transition-opacity", result.isFetching && "opacity-60")}>
            {result.isPending ? (
              <tr>
                <td colSpan={6} className="px-4 py-10">
                  <div className="h-24 animate-pulse rounded-xl bg-muted" />
                </td>
              </tr>
            ) : !rows.length ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-muted-foreground">
                  No email activity in this period.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={`${r.kind}-${r.label}`}>
                  <td className="px-4 py-3">
                    <p className="font-medium">{r.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {KIND_LABELS[r.kind]}
                      {r.audience && r.audience !== KIND_LABELS[r.kind] && ` · ${r.audience}`}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{num(r.opened)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{num(r.clicked)}</td>
                  <td className={cn("px-4 py-3 text-right tabular-nums", r.problems > 0 && "font-semibold text-destructive")}>{num(r.problems)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{num(r.unsubscribed)}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap text-muted-foreground tabular-nums">{fmtApi(r.last_at)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/* ---------- Delivery health ---------- */

function NotConnected({ what }: { what: string }) {
  return (
    <div className="rounded-3xl border border-dashed bg-card px-6 py-14 text-center">
      <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-secondary text-primary">
        <Unplug className="size-7" aria-hidden />
      </span>
      <h2 className="mt-4 text-xl">Brevo isn't connected</h2>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">{what}</p>
    </div>
  )
}

function HealthView() {
  const [days, setDays] = useState("30")
  const result = useQuery({ queryKey: ["admin", "email-health", Number(days)], queryFn: ({ signal }) => getEmailHealth(Number(days), signal), placeholderData: keepPreviousData, staleTime: 300_000 })
  const h = result.data
  if (result.isPending) return <div className="h-72 animate-pulse rounded-3xl bg-muted" />
  if (result.isError) return <p className="text-sm text-destructive">{errorMessage(result.error)}</p>
  if (!h?.configured) return <NotConnected what="With the Brevo API key on the server, this shows delivery, bounce and spam rates, credits left on the plan and whether the sending domain is set up." />
  return (
    <div className={cn("space-y-5 transition-opacity", result.isFetching && "opacity-60")}>
      <div className="flex justify-end">
        <select value={days} onChange={(e) => setDays(e.target.value)} aria-label="Period" className={selectClass}>
          <option value="7">Last 7 days</option>
          <option value="30">Last 30 days</option>
          <option value="90">Last 90 days</option>
        </select>
      </div>
      {h.warnings.length > 0 && (
        <ul className="space-y-2">
          {h.warnings.map((w) => (
            <li key={w} className="flex gap-2.5 rounded-2xl border border-warning/40 bg-warning/10 p-4 text-sm">
              <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warning-ink" aria-hidden /> {w}
            </li>
          ))}
        </ul>
      )}
      {h.stats ? <HealthStats stats={h.stats} /> : <p className="text-sm text-muted-foreground">{h.errors.stats || "No figures yet."}</p>}
      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-2xl border bg-card p-5">
          <h3 className="text-xs font-bold tracking-[0.12em] text-muted-foreground uppercase">Credits left</h3>
          <dl className="mt-3 grid grid-cols-2 gap-3">
            <div>
              <dt className="text-sm text-muted-foreground">Emails</dt>
              <dd className="font-display text-2xl font-bold tabular-nums">{h.email_credits == null ? "–" : num(h.email_credits)}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Text messages</dt>
              <dd className="font-display text-2xl font-bold tabular-nums">{h.sms_enabled ? (h.sms_credits == null ? "–" : num(h.sms_credits)) : "Off"}</dd>
            </div>
          </dl>
          {h.errors.account && <p className="mt-2 text-xs text-destructive">{h.errors.account}</p>}
        </section>
        <section className="rounded-2xl border bg-card p-5">
          <h3 className="text-xs font-bold tracking-[0.12em] text-muted-foreground uppercase">Sending domains</h3>
          {h.domains.length ? (
            <ul className="mt-3 space-y-3">
              {h.domains.map((d) => (
                <li key={d.name}>
                  <p className="flex items-center gap-2 font-medium">
                    {d.authenticated ? <CheckCircle2 className="size-4 text-success" aria-hidden /> : <CircleAlert className="size-4 text-warning" aria-hidden />}
                    {d.name}
                    <span className="sr-only">{d.authenticated ? "authenticated" : "not authenticated"}</span>
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {(["spf", "dkim", "dmarc", "brevo_code"] as const).map((r) => (
                      <span key={r} className={cn("inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold", d.records[r] ? "bg-success/12 text-success-ink" : d.records[r] === false ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground")}>
                        {d.records[r] ? <CheckCircle2 className="size-3" aria-hidden /> : d.records[r] === false ? <XCircle className="size-3" aria-hidden /> : null}
                        {r === "brevo_code" ? "Brevo code" : r.toUpperCase()}
                      </span>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">{h.errors.domains || "No domain added in Brevo yet."}</p>
          )}
        </section>
      </div>
    </div>
  )
}

function HealthStats({ stats }: { stats: NonNullable<EmailHealth["stats"]> }) {
  const items = [
    { label: "Sent", value: num(stats.sent), note: `${num(stats.delivered)} delivered` },
    { label: "Delivered", value: `${stats.delivery_rate}%`, note: "Of sent", good: stats.delivery_rate >= 97 },
    { label: "Opened", value: `${stats.opened_rate}%`, note: people(stats.opened) },
    { label: "Clicked", value: `${stats.clicked_rate}%`, note: people(stats.clicked) },
    { label: "Bounced", value: `${stats.bounce_rate}%`, note: `${num(stats.bounced)} emails`, bad: stats.bounce_rate >= 2 },
    { label: "Spam reports", value: `${stats.spam_rate}%`, note: `${num(stats.spam)} emails`, bad: stats.spam_rate >= 0.1 },
  ]
  return (
    <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      {items.map((s) => (
        <div key={s.label} className={cn("rounded-2xl border bg-card p-4", s.bad && "border-destructive/40 bg-destructive/5")}>
          <dt className="text-xs font-medium text-muted-foreground">{s.label}</dt>
          <dd className={cn("mt-1 font-display text-2xl font-bold tabular-nums", s.bad && "text-destructive", s.good && "text-success-ink")}>{s.value}</dd>
          <dd className="text-xs text-muted-foreground">{s.note}</dd>
        </div>
      ))}
    </dl>
  )
}

/* ---------- Look up an address ---------- */

function LookupView() {
  const [input, setInput] = useState("")
  const [email, setEmail] = useState("")
  const result = useQuery({ queryKey: ["admin", "email-history", email], queryFn: ({ signal }) => getEmailHistory(email, signal), enabled: !!email, retry: false })
  const h = result.data
  return (
    <div className="max-w-4xl space-y-5">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          setEmail(input.trim().toLowerCase())
        }}
      >
        <label className="relative flex-1">
          <span className="sr-only">Email address</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input type="email" required value={input} onChange={(e) => setInput(e.target.value)} placeholder="customer@example.com" className="h-11 w-full rounded-xl border bg-card pr-3 pl-9 text-sm outline-none focus:border-primary focus:ring-4 focus:ring-primary/15" />
        </label>
        <Button type="submit" size="xl" disabled={result.isFetching}>
          {result.isFetching ? <Loader2 data-icon="inline-start" className="animate-spin" /> : <MailSearch data-icon="inline-start" />}
          Look up
        </Button>
      </form>

      {!email ? (
        <p className="rounded-2xl border border-dashed bg-card px-5 py-10 text-center text-sm text-muted-foreground">Every email sent to an address, whether it arrived, and whether it was opened. Handy when a customer says "I never got it".</p>
      ) : result.isError ? (
        <p className="text-sm text-destructive">{errorMessage(result.error)}</p>
      ) : h ? (
        <>
          <div className="flex flex-wrap gap-2">
            {h.blocked ? (
              <Pill className="bg-destructive/10 text-destructive">Blocked by Brevo: {h.blocked.reason || h.blocked.reason_code}</Pill>
            ) : (
              h.configured && <Pill className="bg-success/12 text-success-ink">Brevo can send to it</Pill>
            )}
            {h.suppressed ? <Pill className="bg-warning/15 text-warning-ink">Campaigns skip it: {REASON_LABELS[h.suppressed.reason]}</Pill> : <Pill className="bg-muted text-muted-foreground">Not on the suppression list</Pill>}
            {h.source === "local" && <Pill className="bg-info/12 text-info-ink">From our own records{h.configured ? "" : " (Brevo isn't connected)"}</Pill>}
          </div>
          {h.error && <p className="text-sm text-destructive">{h.error}</p>}
          {h.messages.length ? (
            <ol className="space-y-3">
              {h.messages.map((m) => (
                <HistoryItem key={m.message_id} m={m} />
              ))}
            </ol>
          ) : (
            <p className="rounded-2xl border border-dashed bg-card px-5 py-10 text-center text-sm text-muted-foreground">No emails found for {h.email}.</p>
          )}
        </>
      ) : (
        <div className="h-40 animate-pulse rounded-2xl bg-muted" />
      )}
    </div>
  )
}

function HistoryItem({ m }: { m: HistoryMessage }) {
  const steps: [string, string | null][] = [
    ["Sent", m.sent_at],
    ["Delivered", m.delivered_at],
    ["Opened", m.opened_at],
    ["Clicked", m.clicked_at],
  ]
  return (
    <li className={cn("rounded-2xl border bg-card p-4", m.problem && "border-destructive/40")}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold">{m.name || m.subject || "Email"}</p>
          {m.subject && m.name && <p className="truncate text-sm text-muted-foreground">{m.subject}</p>}
        </div>
        {m.problem && <Pill className="bg-destructive/10 text-destructive">{EVENT_LABELS[m.problem.event as EmailEventName] ?? m.problem.event.replace("_", " ")}</Pill>}
      </div>
      <ol className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {steps.map(([label, at]) => (
          <li key={label} className={cn("rounded-xl px-3 py-2 text-xs", at ? "bg-lavender/60 dark:bg-brand-deep/20" : "bg-muted/50 text-muted-foreground")}>
            <p className="font-semibold">{label}</p>
            <p className="tabular-nums">{fmtIso(at)}</p>
          </li>
        ))}
      </ol>
      {m.problem?.reason && <p className="mt-2 text-xs text-destructive">{m.problem.reason}</p>}
      {(m.opens > 1 || m.clicks > 0) && (
        <p className="mt-2 text-xs text-muted-foreground">
          Opened {m.opens} {m.opens === 1 ? "time" : "times"}, {m.clicks} {m.clicks === 1 ? "click" : "clicks"}
        </p>
      )}
    </li>
  )
}

/* ---------- Text messages ---------- */

function SmsView() {
  const params = useTableParams({ defaultSort: "-created_at" })
  const summary = useQuery({ queryKey: ["admin", "sms-summary"], queryFn: ({ signal }) => smsSummary(signal) })
  const result = useQuery({ queryKey: ["admin", "sms", params.query], queryFn: ({ signal }) => listSms(params.query, signal), placeholderData: keepPreviousData })
  const s = summary.data
  const columns = [
    smsCol.accessor("created_at", { header: "When", enableSorting: false, meta: { label: "When" }, cell: ({ getValue }) => <span className="whitespace-nowrap text-muted-foreground tabular-nums">{fmtApi(getValue())}</span> }),
    smsCol.accessor("customer", {
      header: "To",
      enableSorting: false,
      meta: { label: "Customer", alsoExport: [{ header: "Phone", value: (r) => r.phone }] },
      cell: ({ row }) => (
        <div className="min-w-40">
          <p className="font-medium">{row.original.customer || row.original.phone}</p>
          <p className="text-xs text-muted-foreground tabular-nums">{row.original.phone}</p>
        </div>
      ),
    }),
    smsCol.accessor("content", {
      header: "Message",
      enableSorting: false,
      meta: { label: "Message" },
      cell: ({ row }) => (
        <div className="max-w-md">
          <p className="line-clamp-2 text-sm">{row.original.content}</p>
          {row.original.auction && <p className="text-xs text-muted-foreground">{row.original.auction}</p>}
        </div>
      ),
    }),
    smsCol.accessor("status", {
      header: "Status",
      enableSorting: false,
      meta: { label: "Status" },
      cell: ({ row }) => (
        <div className="max-w-56">
          <Pill className={row.original.status === "failed" ? "bg-destructive/10 text-destructive" : "bg-success/12 text-success-ink"}>{row.original.status.replace("_", " ")}</Pill>
          {row.original.error && <p className="mt-1 line-clamp-2 text-xs text-destructive">{row.original.error}</p>}
        </div>
      ),
    }),
  ]
  return (
    <div className="space-y-4">
      {s && (
        <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            ["Text alerts", s.available ? "On" : "Off"],
            ["Customers opted in", num(s.opted_in)],
            ["Sent, last 30 days", num(s.sent_30d)],
            ["Failed, last 30 days", num(s.failed_30d)],
          ].map(([label, value]) => (
            <div key={label} className="rounded-2xl border bg-card p-4">
              <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
              <dd className="mt-1 font-display text-2xl font-bold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      <DataTable
        id="sms-messages"
        columns={columns}
        rows={result.data?.data}
        count={result.data?.count ?? 0}
        loading={result.isPending}
        fetching={result.isFetching}
        error={result.error}
        onRetry={() => void result.refetch()}
        params={params}
        getRowId={(r) => String(r.id)}
        searchPlaceholder="Search a phone, name or email"
        filters={
          <select value={params.filters.status ?? ""} onChange={(e) => params.setFilter("status", e.target.value || null)} aria-label="Status" className={selectClass}>
            <option value="">Any status</option>
            <option value="sent">Sent</option>
            <option value="failed">Failed</option>
          </select>
        }
        empty={{ icon: <MessageSquareText className="size-6" aria-hidden />, title: "No text messages yet", text: "Auction alerts sent by text to customers who opted in show up here." }}
      />
    </div>
  )
}
