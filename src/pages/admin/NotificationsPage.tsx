import { useMemo, useRef, useState } from "react"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { Bell, BellRing, Mail, Monitor, Search, Smartphone } from "lucide-react"
import { Button } from "@/components/ui/button"
import { NoticeText } from "@/components/account/NotificationItem"
import { AdminPageHeader } from "@/components/admin/AdminPage"
import { DataTable } from "@/components/admin/DataTable"
import { useTableParams, type TableParams } from "@/hooks/admin/use-table-params"
import { usePageMeta } from "@/hooks/use-page-meta"
import { SENT_KEY, TEMPLATES_KEY, listSent, listTemplates, previewTemplate, type SentRow, type TemplateRow } from "@/lib/admin/marketing"
import { adminColumnHelper } from "@/lib/admin/table"
import { parseApiDate } from "@/lib/format"
import { cn } from "@/lib/utils"

const col = adminColumnHelper<SentRow>()
const selectClass = "h-10 rounded-xl border bg-card px-3 text-sm"
const timeFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
const dateFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" })

const GROUPS: { key: string; title: string; text: string; match: (t: TemplateRow) => boolean }[] = [
  { key: "customer", title: "To customers", text: "In the bell, as a push and by email", match: (t) => t.kind === "notification" && t.audience === "Customer" },
  { key: "team", title: "To the team", text: "Admins and staff whose role receives them", match: (t) => t.kind === "notification" && t.audience === "Admin" },
  { key: "newsletter", title: "Newsletter", text: "Sign-up confirmation and welcome", match: (t) => t.kind === "newsletter" },
  { key: "account", title: "Account emails", text: "Sign-in, passwords and team invitations", match: (t) => t.kind === "account" },
]
const CHANNEL_ICONS = { in_app: { Icon: Bell, label: "In the bell" }, push: { Icon: BellRing, label: "Push" }, email: { Icon: Mail, label: "Email" } }

/** Notifications: every message the store sends, with a preview of each email, and the notifications sent so far. */
export default function NotificationsPage() {
  usePageMeta({ title: "Notifications", noindex: true })
  const [tab, setTab] = useState<"templates" | "sent">("templates")
  const templates = useQuery({ queryKey: TEMPLATES_KEY, queryFn: ({ signal }) => listTemplates(signal), staleTime: 60_000 })

  return (
    <>
      <AdminPageHeader
        title="Notifications"
        description="Every notification and email the store sends on its own, how each one looks, and who has had them."
      />
      <div role="tablist" aria-label="Notifications" className="mb-5 flex gap-1 border-b">
        {(
          [
            ["templates", "Emails & notifications"],
            ["sent", "Sent"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={cn("relative h-11 px-3 text-sm font-medium transition-colors", tab === key ? "text-foreground" : "text-muted-foreground hover:text-foreground")}
          >
            {label}
            {tab === key && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-primary" aria-hidden />}
          </button>
        ))}
      </div>
      {tab === "templates" ? <TemplatesView templates={templates.data} loading={templates.isPending} error={templates.isError} onRetry={() => void templates.refetch()} /> : <SentView templates={templates.data ?? []} />}
    </>
  )
}

function TemplatesView({ templates, loading, error, onRetry }: { templates?: TemplateRow[]; loading: boolean; error: boolean; onRetry: () => void }) {
  const [selected, setSelected] = useState("C01")
  const [query, setQuery] = useState("")
  const previewRef = useRef<HTMLDivElement>(null)
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (templates ?? []).filter((t) => !q || `${t.code} ${t.name} ${t.description} ${t.email_subject}`.toLowerCase().includes(q))
  }, [templates, query])
  const current = templates?.find((t) => t.code === selected)

  if (error)
    return (
      <div className="rounded-2xl border border-dashed bg-card px-6 py-14 text-center">
        <p className="font-semibold">The list didn't load</p>
        <Button className="mt-4" variant="outline" onClick={onRetry}>
          Try again
        </Button>
      </div>
    )

  const pick = (code: string) => {
    setSelected(code)
    if (window.matchMedia("(max-width: 1023px)").matches) requestAnimationFrame(() => previewRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }))
  }

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(300px,380px)_minmax(0,1fr)]">
      <div className="overflow-hidden rounded-2xl border bg-card lg:sticky lg:top-20">
        <div className="border-b p-3">
          <label className="relative block">
            <span className="sr-only">Search notifications</span>
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name, code or subject"
              className="h-10 w-full rounded-xl border bg-background pr-3 pl-9 text-sm"
            />
          </label>
        </div>
        <div className="max-h-[calc(100dvh-14rem)] overflow-y-auto overscroll-contain">
          {loading
            ? Array.from({ length: 8 }, (_, i) => <div key={i} className="mx-3 my-2 h-12 animate-pulse rounded-xl bg-muted" />)
            : GROUPS.map((g) => {
                const rows = visible.filter(g.match)
                if (!rows.length) return null
                return (
                  <section key={g.key} aria-labelledby={`group-${g.key}`}>
                    <div className="sticky top-0 z-10 border-b bg-card/95 px-4 pt-3 pb-2 backdrop-blur">
                      <h2 id={`group-${g.key}`} className="text-xs font-bold tracking-[0.12em] text-muted-foreground uppercase">
                        {g.title} <span className="font-semibold tabular-nums">{rows.length}</span>
                      </h2>
                      <p className="text-xs text-muted-foreground/80">{g.text}</p>
                    </div>
                    <ul className="p-1.5">
                      {rows.map((t) => (
                        <li key={t.code}>
                          <button
                            type="button"
                            onClick={() => pick(t.code)}
                            aria-current={t.code === selected ? "true" : undefined}
                            className={cn(
                              "flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors",
                              t.code === selected ? "bg-primary/8 ring-1 ring-primary/25" : "hover:bg-muted",
                            )}
                          >
                            <span
                              className={cn(
                                "grid h-7 min-w-11 shrink-0 place-items-center rounded-lg px-1.5 font-mono text-[11px] font-bold",
                                t.code === selected ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
                              )}
                            >
                              {t.code.length > 4 ? t.code.slice(0, 3) : t.code}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-medium">{t.name}</span>
                              <span className="block truncate text-xs text-muted-foreground">{t.description}</span>
                            </span>
                            <span className="flex shrink-0 gap-1 text-muted-foreground/70">
                              {t.channels.includes("email") ? <Mail className="size-3.5" aria-label="Has an email" /> : <Bell className="size-3.5" aria-label="In-app only" />}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                )
              })}
          {!loading && !visible.length && <p className="px-4 py-10 text-center text-sm text-muted-foreground">Nothing matches "{query}"</p>}
        </div>
      </div>
      <div ref={previewRef} className="scroll-mt-20">
        {current ? <TemplatePreviewPanel key={current.code} template={current} /> : !loading && <p className="text-sm text-muted-foreground">Pick a notification to preview it.</p>}
      </div>
    </div>
  )
}

function TemplatePreviewPanel({ template }: { template: TemplateRow }) {
  const [width, setWidth] = useState<"desktop" | "phone">("desktop")
  const [height, setHeight] = useState(900)
  const preview = useQuery({ queryKey: [...TEMPLATES_KEY, "preview", template.code], queryFn: ({ signal }) => previewTemplate(template.code, signal), staleTime: 60_000 })
  const p = preview.data
  const doc = p?.html ? p.html.replace(/<head([^>]*)>/i, '<head$1><base target="_blank">') : ""

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border bg-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono text-xs font-bold text-primary">{template.code}</p>
            <h2 className="mt-0.5 text-lg font-semibold">{template.name}</h2>
            <p className="text-sm text-muted-foreground">{template.description}</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {template.channels.map((c) => {
              const { Icon, label } = CHANNEL_ICONS[c]
              return (
                <span key={c} className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium">
                  <Icon className="size-3.5 text-primary" aria-hidden /> {label}
                </span>
              )
            })}
          </div>
        </div>
        <dl className="mt-4 grid gap-3 border-t pt-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs text-muted-foreground">Goes to</dt>
            <dd className="font-medium">{{ Customer: "Customers", Admin: "The team", Subscriber: "Newsletter subscribers" }[template.audience]}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Sent so far</dt>
            <dd className="font-medium tabular-nums">{template.sent_count == null ? "Email only, not counted" : template.sent_count.toLocaleString()}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Last sent</dt>
            <dd className="font-medium">{template.last_sent_at ? dateFmt.format(parseApiDate(template.last_sent_at)) : "Not yet"}</dd>
          </div>
        </dl>
      </div>

      {template.kind === "notification" && (
        <div className="rounded-2xl border bg-card p-5">
          <p className="mb-3 text-xs font-bold tracking-[0.12em] text-muted-foreground uppercase">In the bell</p>
          {p ? (
            <div className="flex gap-3 rounded-xl border bg-background p-3.5 shadow-xs">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                <Bell className="size-4" aria-hidden />
              </span>
              <div className="min-w-0 text-sm">
                <p className="font-semibold">{p.title}</p>
                <p className="mt-0.5 text-muted-foreground">
                  <NoticeText text={p.body} />
                </p>
                <p className="mt-1 font-mono text-[11px] text-muted-foreground/70">Opens {p.url}</p>
              </div>
            </div>
          ) : (
            <div className="h-20 animate-pulse rounded-xl bg-muted" />
          )}
        </div>
      )}

      {template.channels.includes("email") ? (
        <div className="overflow-hidden rounded-2xl border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3">
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Subject</p>
              <p className="truncate text-sm font-semibold">{p?.subject || "…"}</p>
            </div>
            <div className="inline-flex rounded-xl border p-0.5" role="group" aria-label="Preview width">
              {(
                [
                  ["desktop", Monitor, "Desktop"],
                  ["phone", Smartphone, "Phone"],
                ] as const
              ).map(([key, Icon, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={width === key}
                  onClick={() => setWidth(key)}
                  className={cn("inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium", width === key ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground")}
                >
                  <Icon className="size-3.5" aria-hidden /> {label}
                </button>
              ))}
            </div>
          </div>
          <div className="bg-[repeating-linear-gradient(45deg,var(--color-muted)_0_1px,transparent_1px_12px)] px-3 py-6">
            {preview.isPending ? (
              <div className="mx-auto h-[600px] max-w-[640px] animate-pulse rounded-xl bg-muted" />
            ) : preview.isError ? (
              <p className="py-16 text-center text-sm text-muted-foreground">The preview couldn't be built.</p>
            ) : (
              <iframe
                key={width}
                title={`${template.name} email preview`}
                srcDoc={doc}
                sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
                scrolling="no"
                onLoad={(e) => {
                  const d = e.currentTarget.contentDocument
                  if (!d) return
                  const measure = () => setHeight(Math.max(400, Math.max(d.body?.scrollHeight ?? 0, d.documentElement.scrollHeight) + 8))
                  measure()
                  d.querySelectorAll("img").forEach((img) => img.addEventListener("load", measure, { once: true }))
                }}
                style={{ height }}
                className={cn("mx-auto block w-full rounded-xl border bg-white shadow-sm transition-[max-width] duration-300", width === "desktop" ? "max-w-[680px]" : "max-w-[375px]")}
              />
            )}
          </div>
          <p className="border-t px-5 py-3 text-xs text-muted-foreground">Filled in with sample values and your latest auction, product and order, so the pictures show.</p>
        </div>
      ) : (
        <p className="rounded-2xl border border-dashed bg-card px-5 py-8 text-center text-sm text-muted-foreground">This one only shows in the bell. It has no email.</p>
      )}
    </div>
  )
}

function SentView({ templates }: { templates: TemplateRow[] }) {
  const params = useTableParams({ defaultSort: "-created_at" })
  const result = useQuery({ queryKey: [...SENT_KEY, params.query], queryFn: ({ signal }) => listSent(params.query, signal), placeholderData: keepPreviousData })
  const names = Object.fromEntries(templates.map((t) => [t.code, t.name]))

  const columns = [
    col.accessor((r) => r.user.name, {
      id: "user",
      header: "Sent to",
      enableSorting: false,
      meta: { label: "Name", alsoExport: [{ header: "Email", value: (r) => r.user.email }] },
      cell: ({ row }) => (
        <div className="min-w-44">
          <p className="font-medium">{row.original.user.name || row.original.user.email}</p>
          <p className="text-xs text-muted-foreground">
            {row.original.user.email}
            {row.original.audience === "Admin" && <span className="ml-1.5 rounded bg-muted px-1 py-px text-[10px] font-bold text-muted-foreground uppercase">Team</span>}
          </p>
        </div>
      ),
    }),
    col.accessor("title", {
      header: "Notification",
      enableSorting: false,
      meta: { label: "Title", alsoExport: [{ header: "Text", value: (r) => r.body }, { header: "Code", value: (r) => r.code ?? "" }] },
      cell: ({ row }) => (
        <div className="max-w-md min-w-64">
          <p className="flex items-center gap-2 font-medium">
            {row.original.code && <span className="rounded bg-muted px-1.5 py-px font-mono text-[10px] font-bold text-muted-foreground">{row.original.code}</span>}
            <span className="truncate">{row.original.title}</span>
          </p>
          <p className="line-clamp-1 text-xs text-muted-foreground">
            <NoticeText text={row.original.body} />
          </p>
        </div>
      ),
    }),
    col.accessor("is_read", {
      header: "Read",
      enableSorting: false,
      meta: { label: "Read", exportValue: (r) => (r.is_read ? "Yes" : "No") },
      cell: ({ row }) =>
        row.original.is_read ? (
          <span className="text-xs whitespace-nowrap text-muted-foreground">Read {row.original.read_at ? timeFmt.format(parseApiDate(row.original.read_at)) : ""}</span>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
            <span className="size-1.5 rounded-full bg-primary" aria-hidden /> Unread
          </span>
        ),
    }),
    col.accessor("created_at", {
      header: "Sent",
      enableSorting: false,
      meta: { label: "Sent", exportValue: (r) => r.created_at },
      cell: ({ getValue }) => <span className="whitespace-nowrap text-muted-foreground tabular-nums">{timeFmt.format(parseApiDate(getValue()))}</span>,
    }),
  ]

  return (
    <DataTable
      id="notifications-sent"
      columns={columns}
      rows={result.data?.data}
      count={result.data?.count ?? 0}
      loading={result.isPending}
      fetching={result.isFetching}
      error={result.error}
      onRetry={() => void result.refetch()}
      params={params}
      getRowId={(r) => String(r.id)}
      searchPlaceholder="Search person, title or text"
      filters={<SentFilters params={params} templates={templates} names={names} />}
      exportRows={async () => (await listSent({ ...params.query, limit: 5000, offset: 0 })).data}
      empty={{ icon: <Bell className="size-6" aria-hidden />, title: "Nothing sent here", text: "Notifications show up as orders, auctions and messages happen." }}
    />
  )
}

function SentFilters({ params, templates, names }: { params: TableParams; templates: TemplateRow[]; names: Record<string, string> }) {
  const f = params.filters
  return (
    <>
      <select value={f.audience ?? ""} onChange={(e) => params.setFilter("audience", e.target.value || null)} aria-label="Sent to" className={selectClass}>
        <option value="">Customers and team</option>
        <option value="Customer">Customers</option>
        <option value="Admin">Team</option>
      </select>
      <select value={f.code ?? ""} onChange={(e) => params.setFilter("code", e.target.value || null)} aria-label="Notification" className={cn(selectClass, "max-w-56")}>
        <option value="">Every notification</option>
        {templates
          .filter((t) => t.kind === "notification")
          .map((t) => (
            <option key={t.code} value={t.code}>
              {t.code} · {names[t.code]}
            </option>
          ))}
      </select>
      <select value={f.is_read ?? ""} onChange={(e) => params.setFilter("is_read", e.target.value || null)} aria-label="Read" className={selectClass}>
        <option value="">Read and unread</option>
        <option value="false">Unread</option>
        <option value="true">Read</option>
      </select>
    </>
  )
}
