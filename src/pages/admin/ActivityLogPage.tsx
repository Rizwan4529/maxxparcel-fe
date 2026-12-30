import { useState, type ReactNode } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { toast } from "@/lib/toast"
import { ArrowRight, BookOpen, CircleAlert, Download, ExternalLink, Info, KeyRound, Loader2, Mail, ShieldAlert, TriangleAlert, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { AdminPageHeader } from "@/components/admin/AdminPage"
import { DataTable } from "@/components/admin/DataTable"
import { DetailSheet } from "@/components/admin/DetailSheet"
import { useTableParams, type TableParams } from "@/hooks/admin/use-table-params"
import { usePageMeta } from "@/hooks/use-page-meta"
import {
  ACTOR_LABELS,
  AUDIT_KEY,
  CATEGORY_LABELS,
  SEVERITY_LABELS,
  exportAudit,
  getAuditEntry,
  getAuditSummary,
  listAudit,
  listAuditActions,
  listAuditActors,
  targetHref,
  type AuditEntry,
  type Severity,
} from "@/lib/admin/audit"
import { P } from "@/lib/admin/permissions"
import { formatStore } from "@/lib/admin/store-time"
import { adminColumnHelper } from "@/lib/admin/table"
import { errorMessage } from "@/lib/api"
import { formatCount, parseApiDate, timeAgo } from "@/lib/format"
import { useCan } from "@/stores/admin-auth"
import { cn } from "@/lib/utils"

const col = adminColumnHelper<AuditEntry>()
const selectClass = "h-10 min-w-0 rounded-xl border bg-card px-3 text-sm"

const SEVERITY_TONE: Record<Severity, { pill: string; Icon: typeof Info }> = {
  info: { pill: "bg-muted text-muted-foreground", Icon: Info },
  warning: { pill: "bg-warning/12 text-warning-ink", Icon: TriangleAlert },
  critical: { pill: "bg-error/10 text-error", Icon: CircleAlert },
}

function SeverityPill({ severity, className }: { severity: Severity; className?: string }) {
  const { pill, Icon } = SEVERITY_TONE[severity] ?? SEVERITY_TONE.info
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap", pill, className)}>
      <Icon className="size-3" aria-hidden />
      {SEVERITY_LABELS[severity] ?? severity}
    </span>
  )
}

/** Who did what and when: every audited action, with filters, the field changes and CSV export. */
export default function ActivityLogPage() {
  usePageMeta({ title: "Activity log", noindex: true })
  const params = useTableParams({ defaultSort: "-created_at", defaultSize: 50 })
  const [search, setSearch] = useSearchParams()
  const canExport = useCan(P.exportAudit)
  const [exporting, setExporting] = useState(false)
  const result = useQuery({ queryKey: [...AUDIT_KEY, "list", params.query], queryFn: ({ signal }) => listAudit(params.query, signal), placeholderData: keepPreviousData })
  const openId = search.get("open")
  const openRow = result.data?.data.find((e) => String(e.id) === openId)
  const opened = useQuery({
    queryKey: [...AUDIT_KEY, "entry", openId],
    queryFn: ({ signal }) => getAuditEntry(openId ?? "", signal),
    enabled: Boolean(openId) && !openRow,
  })
  const entry = openRow ?? opened.data

  const setOpen = (id: number | null) =>
    setSearch(
      (prev) => {
        const p = new URLSearchParams(prev)
        if (id) p.set("open", String(id))
        else p.delete("open")
        return p
      },
      { replace: true },
    )

  const f = params.filters
  const columns = [
    col.accessor("created_at", {
      header: "When",
      meta: { label: "Time (UTC)", className: "w-40" },
      cell: ({ getValue }) => <When value={getValue()} />,
    }),
    col.accessor("action_label", {
      header: "What happened",
      enableSorting: false,
      meta: { label: "Action", alsoExport: [{ header: "Action code", value: (e) => e.action }, { header: "Severity", value: (e) => e.severity }] },
      cell: ({ row }) => {
        const e = row.original
        return (
          <div className="max-w-md min-w-56">
            <div className="flex flex-wrap items-center gap-1.5">
              {e.severity !== "info" && <SeverityPill severity={e.severity} />}
              <span className="font-semibold">{e.action_label}</span>
            </div>
            {e.message && <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{e.message}</p>}
          </div>
        )
      },
    }),
    col.accessor("actor_repr", {
      header: "Who",
      meta: { label: "Who", alsoExport: [{ header: "Actor type", value: (e) => e.actor_type }] },
      cell: ({ row }) => (
        <div className="max-w-52 min-w-32">
          <p className="truncate text-sm">{row.original.actor_repr || ACTOR_LABELS[row.original.actor_type]}</p>
          <p className="text-xs text-muted-foreground">{ACTOR_LABELS[row.original.actor_type] ?? row.original.actor_type}</p>
        </div>
      ),
    }),
    col.accessor("target_repr", {
      header: "About",
      enableSorting: false,
      meta: { label: "Target", alsoExport: [{ header: "Target type", value: (e) => e.target_type }, { header: "Target id", value: (e) => e.target_id }] },
      cell: ({ row }) => {
        const e = row.original
        if (!e.target_type && !e.target_repr) return <span className="text-muted-foreground">–</span>
        return (
          <div className="max-w-56 min-w-32">
            <p className="truncate text-sm">{e.target_repr || `${e.target_type} ${e.target_id}`}</p>
            <p className="text-xs text-muted-foreground capitalize">{e.target_type || "–"}</p>
          </div>
        )
      },
    }),
    col.accessor("category", {
      header: "Area",
      meta: { label: "Category" },
      cell: ({ getValue }) => <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-medium whitespace-nowrap text-secondary-foreground">{CATEGORY_LABELS[getValue()] ?? getValue()}</span>,
    }),
  ]

  return (
    <>
      <AdminPageHeader
        title="Activity log"
        description="Who did what and when: sign-ins, changes by staff, payments, emails and anything that went wrong. Open a line to see exactly what changed."
        actions={
          canExport && (
            <Button
              variant="outline"
              size="xl"
              disabled={exporting}
              onClick={async () => {
                setExporting(true)
                try {
                  // eslint-disable-next-line @typescript-eslint/no-unused-vars
                  const { limit, offset, ...filters } = params.query
                  await exportAudit(filters)
                } catch (e) {
                  toast.error(errorMessage(e))
                } finally {
                  setExporting(false)
                }
              }}
            >
              {exporting ? <Loader2 data-icon="inline-start" className="animate-spin" /> : <Download data-icon="inline-start" />}
              Full CSV
            </Button>
          )
        }
      />
      <Summary params={params} />
      {(f.target_type || f.request_id || f.ip) && <ScopeBanner params={params} rows={result.data?.data} />}
      <DataTable
        id="activity-log"
        columns={columns}
        rows={result.data?.data}
        count={result.data?.count ?? 0}
        loading={result.isPending}
        fetching={result.isFetching}
        error={result.error}
        onRetry={() => void result.refetch()}
        params={params}
        getRowId={(e) => String(e.id)}
        onRowClick={(e) => setOpen(e.id)}
        searchPlaceholder="Search messages, people, records"
        filters={<Filters params={params} />}
        empty={{ icon: <BookOpen className="size-6" aria-hidden />, title: "Nothing logged", text: "No activity matches these filters." }}
      />
      <DetailSheet
        open={Boolean(openId)}
        onOpenChange={(o) => !o && setOpen(null)}
        title={entry?.action_label ?? "Activity"}
        description={entry ? `${formatStore(parseApiDate(entry.created_at), true)}` : undefined}
        wide
      >
        {entry ? (
          <EntryDetail entry={entry} onClose={() => setOpen(null)} />
        ) : opened.isError ? (
          <p className="text-sm text-muted-foreground">{errorMessage(opened.error) || "This entry couldn't be loaded."}</p>
        ) : (
          <div className="space-y-3">
            <div className="h-6 w-2/3 animate-pulse rounded bg-muted" />
            <div className="h-24 animate-pulse rounded-xl bg-muted" />
          </div>
        )}
      </DetailSheet>
    </>
  )
}

function When({ value }: { value: string }) {
  const [now] = useState(() => new Date())
  const date = parseApiDate(value)
  return (
    <time dateTime={date.toISOString()} title={formatStore(date, true)} className="block whitespace-nowrap">
      <span className="text-sm tabular-nums">{formatStore(date).replace(" ET", "")}</span>
      <span className="block text-xs text-muted-foreground">{timeAgo(date, now)}</span>
    </time>
  )
}

/* Health strip: last 24 hours */

function Summary({ params }: { params: TableParams }) {
  const summary = useQuery({ queryKey: [...AUDIT_KEY, "summary"], queryFn: ({ signal }) => getAuditSummary(signal), refetchInterval: 60_000 })
  const s = summary.data
  // Yesterday's date: the day filter covers whole days, so this includes the last 24 hours
  const [since] = useState(() => new Date(new Date().getTime() - 86_400_000).toISOString().slice(0, 10))
  const tiles: { label: string; value: number | undefined; note: string; Icon: typeof Info; apply: Record<string, string | null>; alert?: boolean }[] = [
    {
      label: "Last 24 hours",
      value: s?.last_24h.total,
      note: s ? `${formatCount(s.last_24h.by_severity.warning)} warnings · ${formatCount(s.last_24h.by_severity.critical)} critical` : "",
      Icon: BookOpen,
      apply: { date_from: since, severity: null, action: null, category: null },
    },
    { label: "Failed sign-ins", value: s?.failed_logins_24h, note: "Last 24 hours", Icon: KeyRound, apply: { action: "auth.login_failed", date_from: since, category: null, severity: null }, alert: (s?.failed_logins_24h ?? 0) >= 5 },
    { label: "Payment failures", value: s?.payment_failures_24h, note: "Last 24 hours", Icon: ShieldAlert, apply: { category: "payment", severity: "warning,critical", date_from: since, action: null }, alert: (s?.payment_failures_24h ?? 0) > 0 },
    { label: "Emails failed", value: s?.email_failures_24h, note: "After every retry, last 24 hours", Icon: Mail, apply: { action: "email.failed", date_from: since, category: null, severity: null }, alert: (s?.email_failures_24h ?? 0) > 0 },
  ]
  return (
    <ul className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
      {tiles.map((t) => (
        <li key={t.label}>
          <button
            type="button"
            onClick={() => Object.entries(t.apply).forEach(([k, v]) => params.setFilter(k, v))}
            className="flex h-full w-full items-start justify-between gap-3 rounded-2xl border bg-card p-4 text-left shadow-soft transition-colors hover:border-primary/40 focus-visible:border-primary"
          >
            <span className="min-w-0">
              <span className="block text-xs text-muted-foreground">{t.label}</span>
              <span className={cn("mt-1 block font-price text-2xl tabular-nums", t.alert && "text-destructive")}>{t.value === undefined ? "–" : formatCount(t.value)}</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">{t.note}</span>
            </span>
            <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", t.alert ? "bg-error/10 text-error" : "bg-secondary text-primary")}>
              <t.Icon className="size-[18px]" aria-hidden />
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

/* "Showing the history of ..." when the list is narrowed to one record, request or IP */

function ScopeBanner({ params, rows }: { params: TableParams; rows?: AuditEntry[] }) {
  const f = params.filters
  const sample = rows?.find((r) => r.target_id === f.target_id)
  const label = f.target_type
    ? `the history of ${sample?.target_repr || `${f.target_type.split(",")[0]} ${f.target_id ?? ""}`.trim()}`
    : f.request_id
      ? `everything from request ${f.request_id.slice(0, 8)}`
      : `everything from IP ${f.ip}`
  const href = f.target_type && f.target_id ? targetHref(f.target_type.split(",")[0], f.target_id) : null
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/25 bg-secondary/60 px-4 py-3 text-sm">
      <p>
        Showing <span className="font-semibold">{label}</span>
        {href && (
          <Link to={href} className="ml-2 inline-flex items-center gap-1 font-semibold text-primary hover:underline">
            Open it <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        )}
      </p>
      <Button
        variant="ghost"
        className="h-8 rounded-btn"
        onClick={() => ["target_type", "target_id", "request_id", "ip"].forEach((k) => params.setFilter(k, null))}
      >
        <X data-icon="inline-start" /> Show everything
      </Button>
    </div>
  )
}

function Filters({ params }: { params: TableParams }) {
  const f = params.filters
  const actions = useQuery({ queryKey: [...AUDIT_KEY, "actions"], queryFn: ({ signal }) => listAuditActions(signal), staleTime: Infinity })
  const actors = useQuery({ queryKey: [...AUDIT_KEY, "actors"], queryFn: ({ signal }) => listAuditActors(signal), staleTime: 5 * 60_000 })
  const categories = [...new Set((actions.data ?? []).map((a) => a.category))].sort((a, b) => (CATEGORY_LABELS[a] ?? a).localeCompare(CATEGORY_LABELS[b] ?? b))
  const shownActions = (actions.data ?? []).filter((a) => !f.category || a.category === f.category)
  return (
    <>
      <select
        value={f.category ?? ""}
        onChange={(e) => {
          params.setFilter("category", e.target.value || null)
          if (f.action && e.target.value && !f.action.startsWith(`${e.target.value}.`)) params.setFilter("action", null)
        }}
        aria-label="Area"
        className={selectClass}
      >
        <option value="">Every area</option>
        {categories.map((c) => (
          <option key={c} value={c}>
            {CATEGORY_LABELS[c] ?? c}
          </option>
        ))}
      </select>
      <select value={f.action ?? ""} onChange={(e) => params.setFilter("action", e.target.value || null)} aria-label="Action" className={cn(selectClass, "max-w-60")}>
        <option value="">Any action</option>
        {f.action && !shownActions.some((a) => a.action === f.action) && <option value={f.action}>{f.action}</option>}
        {f.category
          ? shownActions.map((a) => (
              <option key={a.action} value={a.action}>
                {a.label}
              </option>
            ))
          : categories.map((c) => (
              <optgroup key={c} label={CATEGORY_LABELS[c] ?? c}>
                {shownActions
                  .filter((a) => a.category === c)
                  .map((a) => (
                    <option key={a.action} value={a.action}>
                      {a.label}
                    </option>
                  ))}
              </optgroup>
            ))}
      </select>
      <select value={f.severity ?? ""} onChange={(e) => params.setFilter("severity", e.target.value || null)} aria-label="Severity" className={selectClass}>
        <option value="">Any severity</option>
        <option value="warning,critical">Warnings and critical</option>
        <option value="critical">Critical only</option>
        <option value="info">Info only</option>
      </select>
      <select value={f.actor_id ?? ""} onChange={(e) => params.setFilter("actor_id", e.target.value || null)} aria-label="Staff member" className={cn(selectClass, "max-w-52")}>
        <option value="">Anyone</option>
        {(actors.data ?? []).map((a) => (
          <option key={a.id} value={a.id}>
            {a.name}
            {a.active ? "" : " (no longer active)"}
          </option>
        ))}
      </select>
      <div className="flex items-center gap-1.5">
        <input type="date" value={f.date_from ?? ""} max={f.date_to || undefined} onChange={(e) => params.setFilter("date_from", e.target.value || null)} aria-label="From date" className={cn(selectClass, "w-36")} />
        <span className="text-muted-foreground" aria-hidden>
          –
        </span>
        <input type="date" value={f.date_to ?? ""} min={f.date_from || undefined} onChange={(e) => params.setFilter("date_to", e.target.value || null)} aria-label="To date" className={cn(selectClass, "w-36")} />
      </div>
    </>
  )
}

/* Detail drawer */

const humanize = (key: string) => key.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase())

function plain(value: unknown): string {
  if (value === null || value === undefined || value === "") return "empty"
  if (typeof value === "boolean") return value ? "Yes" : "No"
  if (typeof value === "object") return JSON.stringify(value, null, 2)
  const text = String(value)
  // Rich text: show the words, not the tags
  return /<\/?[a-z][\s\S]*>/i.test(text) ? text.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() || "empty" : text
}

function Value({ value, tone }: { value: unknown; tone?: "old" | "new" }) {
  const text = plain(value)
  const empty = text === "empty"
  return (
    <span
      className={cn(
        "block max-h-40 overflow-auto rounded-lg px-2 py-1 text-[13px] break-words whitespace-pre-wrap",
        empty ? "text-muted-foreground italic" : tone === "old" ? "bg-error/8 text-foreground" : tone === "new" ? "bg-success/10 text-foreground" : "",
      )}
    >
      {text}
    </span>
  )
}

function EntryDetail({ entry, onClose }: { entry: AuditEntry; onClose: () => void }) {
  const [, setSearch] = useSearchParams()
  const changes = entry.metadata?.changes as Record<string, [unknown, unknown] | unknown> | undefined
  const rest = Object.entries(entry.metadata ?? {}).filter(([k]) => k !== "changes")
  const href = targetHref(entry.target_type, entry.target_id)

  const narrow = (filters: Record<string, string>) => {
    setSearch(() => new URLSearchParams(filters))
    onClose()
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <SeverityPill severity={entry.severity} />
          <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">{CATEGORY_LABELS[entry.category] ?? entry.category}</span>
          <code className="rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">{entry.action}</code>
        </div>
        {entry.message && <p className="mt-3 text-sm">{entry.message}</p>}
      </div>

      <dl className="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
        <Field label="Who">
          {entry.actor_repr || ACTOR_LABELS[entry.actor_type]}
          <span className="block text-xs text-muted-foreground">{ACTOR_LABELS[entry.actor_type]}</span>
          {entry.actor_type === "employee" && entry.actor_id && (
            <button type="button" onClick={() => narrow({ actor_id: String(entry.actor_id) })} className="mt-1 text-xs font-semibold text-primary hover:underline">
              Everything they did
            </button>
          )}
        </Field>
        <Field label="About">
          {entry.target_type ? (
            <>
              {entry.target_repr || `${entry.target_type} ${entry.target_id}`}
              <span className="block text-xs text-muted-foreground capitalize">
                {entry.target_type}
                {entry.target_id && ` #${entry.target_id}`}
              </span>
              <span className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
                {href && (
                  <Link to={href} className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
                    Open <ExternalLink className="size-3" aria-hidden />
                  </Link>
                )}
                {entry.target_id && (
                  <button type="button" onClick={() => narrow({ target_type: entry.target_type === "lot" || entry.target_type === "product" ? "product,lot" : entry.target_type, target_id: entry.target_id })} className="text-xs font-semibold text-primary hover:underline">
                    Its full history
                  </button>
                )}
              </span>
            </>
          ) : (
            <span className="text-muted-foreground">Nothing in particular</span>
          )}
        </Field>
        <Field label="When">
          {formatStore(parseApiDate(entry.created_at), true)}
          <span className="block text-xs text-muted-foreground">{entry.created_at} UTC</span>
        </Field>
        <Field label="From">
          {entry.ip ? (
            <button type="button" onClick={() => narrow({ ip: entry.ip })} className="font-mono text-[13px] hover:text-primary hover:underline">
              {entry.ip}
            </button>
          ) : (
            <span className="text-muted-foreground">–</span>
          )}
          {entry.user_agent && <span className="mt-0.5 block line-clamp-2 text-xs text-muted-foreground">{entry.user_agent}</span>}
        </Field>
        {entry.request_id && (
          <Field label="Request">
            <button type="button" onClick={() => narrow({ request_id: entry.request_id })} className="font-mono text-[13px] hover:text-primary hover:underline">
              {entry.request_id}
            </button>
            <span className="block text-xs text-muted-foreground">Everything logged by the same request</span>
          </Field>
        )}
      </dl>

      {changes && Object.keys(changes).length > 0 && (
        <section aria-labelledby="changes-title">
          <h3 id="changes-title" className="text-sm font-semibold">
            What changed
          </h3>
          <div className="mt-2 overflow-hidden rounded-xl border">
            <table className="w-full table-fixed text-sm">
              <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="w-1/4 px-3 py-2 font-medium">Field</th>
                  <th scope="col" className="px-3 py-2 font-medium">Before</th>
                  <th scope="col" className="px-3 py-2 font-medium">After</th>
                </tr>
              </thead>
              <tbody className="divide-y align-top">
                {Object.entries(changes).map(([field, value]) => {
                  const pair = Array.isArray(value) && value.length === 2
                  return (
                    <tr key={field}>
                      <th scope="row" className="px-3 py-2 text-left font-medium break-words">
                        {humanize(field)}
                      </th>
                      {pair ? (
                        <>
                          <td className="px-2 py-1.5">
                            <Value value={(value as unknown[])[0]} tone="old" />
                          </td>
                          <td className="px-2 py-1.5">
                            <Value value={(value as unknown[])[1]} tone="new" />
                          </td>
                        </>
                      ) : (
                        <td colSpan={2} className="px-2 py-1.5">
                          <Value value={value} tone="new" />
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {rest.length > 0 && (
        <section aria-labelledby="details-title">
          <h3 id="details-title" className="text-sm font-semibold">
            Details
          </h3>
          <dl className="mt-2 divide-y rounded-xl border text-sm">
            {rest.map(([key, value]) => (
              <div key={key} className="grid gap-1 px-3 py-2 sm:grid-cols-[10rem_1fr] sm:gap-3">
                <dt className="text-muted-foreground">{humanize(key)}</dt>
                <dd className="min-w-0">
                  <Value value={value} />
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </div>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 break-words">{children}</dd>
    </div>
  )
}
