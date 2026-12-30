import { useState } from "react"
import { Link } from "react-router-dom"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { Download, Loader2, Mail, MailCheck, MoreHorizontal, Send, Settings2, Trash2, UserRound } from "lucide-react"
import { toast } from "@/lib/toast"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { AdminPageHeader } from "@/components/admin/AdminPage"
import { ConfirmDialog } from "@/components/admin/ConfirmDialog"
import { DataTable } from "@/components/admin/DataTable"
import { DetailSheet } from "@/components/admin/DetailSheet"
import { useTableParams, type TableParams } from "@/hooks/admin/use-table-params"
import { usePageMeta } from "@/hooks/use-page-meta"
import {
  SOURCES,
  SUBSCRIBERS_KEY,
  TOPICS,
  deleteSubscriber,
  exportSubscribers,
  listSubscribers,
  resendSubscriberConfirmation,
  type SubscriberRow,
  type SubscriberStatus,
} from "@/lib/admin/marketing"
import { runForEach, useAdminMutation } from "@/lib/admin/query"
import { adminColumnHelper } from "@/lib/admin/table"
import { errorMessage } from "@/lib/api"
import { parseApiDate } from "@/lib/format"
import { cn } from "@/lib/utils"

const col = adminColumnHelper<SubscriberRow>()
const selectClass = "h-10 rounded-xl border bg-card px-3 text-sm"
const dateFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" })
const timeFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })
const fmtDate = (v: string | null) => (v ? dateFmt.format(parseApiDate(v)) : "–")

const STATUS: Record<SubscriberStatus, { label: string; className: string }> = {
  confirmed: { label: "Subscribed", className: "bg-success/12 text-success" },
  pending: { label: "Awaiting confirmation", className: "bg-warning/15 text-warning-ink" },
  unsubscribed: { label: "Unsubscribed", className: "bg-muted text-muted-foreground" },
}
const VIEWS: { key: "" | SubscriberStatus; label: string }[] = [
  { key: "", label: "All" },
  { key: "confirmed", label: "Subscribed" },
  { key: "pending", label: "Awaiting confirmation" },
  { key: "unsubscribed", label: "Unsubscribed" },
]

function StatusPill({ status }: { status: SubscriberStatus }) {
  const s = STATUS[status]
  return <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap", s.className)}>{s.label}</span>
}

function Topics({ row }: { row: SubscriberRow }) {
  const on = TOPICS.filter((t) => row[t.key])
  if (!on.length) return <span className="text-xs text-muted-foreground">No topics</span>
  return (
    <div className="flex flex-wrap gap-1">
      {on.map((t) => (
        <span key={t.key} className="rounded-md bg-lavender px-1.5 py-0.5 text-[11px] font-semibold whitespace-nowrap text-brand-deep dark:bg-brand-deep/35 dark:text-white">
          {t.label}
        </span>
      ))}
    </div>
  )
}

/** Newsletter subscribers: who signed up where, who confirmed, their topics, and the consent record. */
export default function SubscribersPage() {
  usePageMeta({ title: "Newsletter subscribers", noindex: true })
  const params = useTableParams({ defaultSort: "-created_at" })
  const status = (params.filters.status ?? "") as "" | SubscriberStatus
  const [open, setOpen] = useState<SubscriberRow | null>(null)
  const [deleting, setDeleting] = useState<SubscriberRow[] | null>(null)
  const [downloading, setDownloading] = useState(false)

  const result = useQuery({ queryKey: [...SUBSCRIBERS_KEY, params.query], queryFn: ({ signal }) => listSubscribers(params.query, signal), placeholderData: keepPreviousData })
  const counts = result.data?.counts
  const total = counts ? counts.confirmed + counts.pending + counts.unsubscribed : null
  const resend = useAdminMutation((id: number) => resendSubscriberConfirmation(id), { invalidate: [SUBSCRIBERS_KEY] })
  const remove = useAdminMutation((list: SubscriberRow[]) => (list.length === 1 ? deleteSubscriber(list[0].id) : runForEach(list, (s) => deleteSubscriber(s.id), (n) => `${n} subscribers deleted`)), { invalidate: [SUBSCRIBERS_KEY], onSuccess: () => setOpen(null) })

  const download = async () => {
    setDownloading(true)
    try {
      const paging = new Set(["limit", "offset", "order", "order_by"])
      await exportSubscribers(Object.fromEntries(Object.entries(params.query).filter(([k]) => !paging.has(k))))
      toast.success("Subscriber list downloaded")
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setDownloading(false)
    }
  }

  const columns = [
    col.accessor("email", {
      header: "Subscriber",
      enableSorting: false,
      meta: { label: "Email", alsoExport: [{ header: "Account", value: (s) => s.account?.name ?? "" }] },
      cell: ({ row }) => {
        const s = row.original
        return (
          <div className="min-w-56">
            <p className="font-semibold">{s.email}</p>
            <p className="text-xs text-muted-foreground">{s.account ? `Customer: ${s.account.name}` : "No store account"}</p>
          </div>
        )
      },
    }),
    col.accessor("status", {
      header: "Status",
      enableSorting: false,
      meta: { label: "Status", exportValue: (s) => STATUS[s.status].label },
      cell: ({ getValue }) => <StatusPill status={getValue()} />,
    }),
    col.display({
      id: "topics",
      header: "Topics",
      meta: { label: "Topics", exportValue: (s) => TOPICS.filter((t) => s[t.key]).map((t) => t.label).join(", ") },
      cell: ({ row }) => <Topics row={row.original} />,
    }),
    col.accessor("source", {
      header: "Signed up from",
      enableSorting: false,
      meta: { label: "Source", exportValue: (s) => SOURCES[s.source] ?? s.source },
      cell: ({ getValue }) => <span className="text-sm whitespace-nowrap">{SOURCES[getValue()] ?? getValue()}</span>,
    }),
    col.accessor("created_at", {
      header: "Signed up",
      enableSorting: false,
      meta: { label: "Signed up", exportValue: (s) => s.created_at },
      cell: ({ getValue }) => <span className="whitespace-nowrap text-muted-foreground tabular-nums">{fmtDate(getValue())}</span>,
    }),
    col.accessor((s) => s.unsubscribed_at ?? s.confirmed_at, {
      id: "changed",
      header: "Confirmed / left",
      enableSorting: false,
      meta: { label: "Confirmed or unsubscribed", exportValue: (s) => s.unsubscribed_at ?? s.confirmed_at ?? "" },
      cell: ({ getValue }) => <span className="whitespace-nowrap text-muted-foreground tabular-nums">{fmtDate(getValue())}</span>,
    }),
    col.display({
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      enableHiding: false,
      meta: { noExport: true, className: "w-12 text-right" },
      cell: ({ row }) => {
        const s = row.original
        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${s.email}`} onClick={(e) => e.stopPropagation()}>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56" onClick={(e) => e.stopPropagation()}>
              {s.status === "pending" && (
                <DropdownMenuItem onSelect={() => resend.mutate(s.id)}>
                  <Send aria-hidden /> Send the confirmation again
                </DropdownMenuItem>
              )}
              {s.account && (
                <DropdownMenuItem asChild>
                  <Link to={`/admin/customers/${s.account.id}`}>
                    <UserRound aria-hidden /> Open the customer
                  </Link>
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={() => setDeleting([s])}>
                <Trash2 aria-hidden /> Delete for good
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )
      },
    }),
  ]

  return (
    <>
      <AdminPageHeader
        title="Newsletter subscribers"
        description="People who signed up for the newsletter. They get emails only after confirming their address."
        actions={
          <Button size="xl" variant="outline" onClick={download} disabled={downloading}>
            {downloading ? <Loader2 data-icon="inline-start" className="animate-spin" /> : <Download data-icon="inline-start" />}
            Consent records
          </Button>
        }
      />

      <nav aria-label="Subscription status" className="-mx-1 mb-4 flex gap-1 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
        {VIEWS.map((v) => {
          const n = v.key ? counts?.[v.key] : total
          return (
            <button
              key={v.key || "all"}
              type="button"
              onClick={() => params.setFilter("status", v.key || null)}
              aria-current={status === v.key ? "page" : undefined}
              className={cn(
                "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-medium transition-colors",
                status === v.key ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {v.label}
              {n != null && <span className={cn("text-xs tabular-nums", status === v.key ? "text-background/70" : "text-muted-foreground/70")}>{n}</span>}
            </button>
          )
        })}
      </nav>

      <DataTable
        id="subscribers"
        columns={columns}
        rows={result.data?.data}
        count={result.data?.count ?? 0}
        loading={result.isPending}
        fetching={result.isFetching}
        error={result.error}
        onRetry={() => void result.refetch()}
        params={params}
        getRowId={(s) => String(s.id)}
        searchPlaceholder="Search email or name"
        filters={<SubscriberFilters params={params} />}
        bulkActions={(selected) => (
          <Button size="sm" variant="outline" className="bg-card text-error hover:text-error" onClick={() => setDeleting(selected)}>
            <Trash2 data-icon="inline-start" /> Delete for good
          </Button>
        )}
        onRowClick={setOpen}
        exportRows={async () => (await listSubscribers({ ...params.query, limit: 5000, offset: 0 })).data}
        empty={{
          icon: <Mail className="size-6" aria-hidden />,
          title: "No subscribers here",
          text: "Sign-ups from the footer, the home page, checkout and accounts show up here.",
        }}
      />

      <DetailSheet
        open={!!open}
        onOpenChange={(o) => !o && setOpen(null)}
        title={open?.email ?? ""}
        description={open ? (open.account ? `Store customer ${open.account.name}` : "Signed up without a store account") : undefined}
        footer={
          open && (
            <div className="flex flex-wrap justify-end gap-2 max-sm:w-full max-sm:action-row-end">
              <Button variant="outline" className="text-destructive" onClick={() => setDeleting([open])}>
                <Trash2 data-icon="inline-start" /> Delete for good
              </Button>
              {open.status === "pending" && (
                <Button onClick={() => resend.mutate(open.id)} disabled={resend.isPending}>
                  <Send data-icon="inline-start" /> Send confirmation again
                </Button>
              )}
            </div>
          )
        }
      >
        {open && <SubscriberDetail s={open} />}
      </DetailSheet>

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={deleting && deleting.length > 1 ? `Delete ${deleting.length} subscribers?` : `Delete ${deleting?.[0]?.email ?? "this subscriber"}?`}
        description={
          deleting && deleting.length > 1
            ? "Removes these addresses, their sign-up records and their Brevo contacts for good (a data deletion request). To stop emails but keep the records, let them unsubscribe instead."
            : "Removes the address, its sign-up record and its Brevo contact for good (a data deletion request). To stop emails but keep the record, let them unsubscribe instead."
        }
        confirmLabel="Delete for good"
        destructive
        onConfirm={async () => deleting && remove.mutateAsync(deleting)}
      />
    </>
  )
}

function SubscriberDetail({ s }: { s: SubscriberRow }) {
  const steps = [
    { label: `Signed up from ${(SOURCES[s.source] ?? s.source).toLowerCase()}`, at: s.created_at, note: s.consent_ip ? `Consent given from ${s.consent_ip}` : null },
    { label: "Confirmed the address", at: s.confirmed_at, note: null },
    { label: "Unsubscribed", at: s.unsubscribed_at, note: null },
    { label: "Synced to Brevo", at: s.brevo_synced_at, note: null },
  ].filter((step) => step.at)
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <StatusPill status={s.status} />
        {s.account && (
          <Link to={`/admin/customers/${s.account.id}`} className="text-sm font-semibold text-primary hover:underline">
            Open the customer
          </Link>
        )}
      </div>
      <section>
        <h3 className="mb-2 text-xs font-bold tracking-[0.12em] text-muted-foreground uppercase">Topics</h3>
        <ul className="grid grid-cols-2 gap-2">
          {TOPICS.map((t) => (
            <li key={t.key} className={cn("flex items-center gap-2 rounded-xl border px-3 py-2.5 text-sm", s[t.key] ? "font-medium" : "text-muted-foreground")}>
              <MailCheck className={cn("size-4", s[t.key] ? "text-primary" : "opacity-40")} aria-hidden />
              {t.label}
              <span className="sr-only">{s[t.key] ? "on" : "off"}</span>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h3 className="mb-3 text-xs font-bold tracking-[0.12em] text-muted-foreground uppercase">History</h3>
        <ol className="relative space-y-4 border-l pl-5">
          {steps.map((step) => (
            <li key={step.label} className="relative">
              <span className="absolute top-1.5 -left-[25px] size-2.5 rounded-full border-2 border-card bg-primary" aria-hidden />
              <p className="text-sm font-medium">{step.label}</p>
              <p className="text-xs text-muted-foreground tabular-nums">{timeFmt.format(parseApiDate(step.at!))}</p>
              {step.note && <p className="text-xs text-muted-foreground">{step.note}</p>}
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}

function SubscriberFilters({ params }: { params: TableParams }) {
  const f = params.filters
  const more = ["date_from", "date_to"].filter((k) => f[k]).length
  return (
    <>
      <select value={f.source ?? ""} onChange={(e) => params.setFilter("source", e.target.value || null)} aria-label="Signed up from" className={selectClass}>
        <option value="">Any source</option>
        {Object.entries(SOURCES).map(([key, label]) => (
          <option key={key} value={key}>
            {label}
          </option>
        ))}
      </select>
      <select value={f.preference ?? ""} onChange={(e) => params.setFilter("preference", e.target.value || null)} aria-label="Topic" className={selectClass}>
        <option value="">Any topic</option>
        {TOPICS.map((t) => (
          <option key={t.key} value={t.key}>
            {t.label}
          </option>
        ))}
      </select>
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" className="h-10 rounded-xl bg-card">
            <Settings2 data-icon="inline-start" /> Dates
            {more > 0 && <span className="ml-1 grid size-5 place-items-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">{more}</span>}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-80 rounded-2xl">
          <span className="mb-1.5 block text-xs font-semibold text-muted-foreground">Signed up between</span>
          <div className="flex items-center gap-2">
            <input type="date" value={f.date_from ?? ""} max={f.date_to || undefined} onChange={(e) => params.setFilter("date_from", e.target.value || null)} aria-label="Signed up from" className={cn(selectClass, "min-w-0 flex-1")} />
            <span className="text-muted-foreground" aria-hidden>
              –
            </span>
            <input type="date" value={f.date_to ?? ""} min={f.date_from || undefined} onChange={(e) => params.setFilter("date_to", e.target.value || null)} aria-label="Signed up to" className={cn(selectClass, "min-w-0 flex-1")} />
          </div>
        </PopoverContent>
      </Popover>
    </>
  )
}
