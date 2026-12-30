import { useState } from "react"
import { Link, Navigate, useNavigate, useParams } from "react-router-dom"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { ArrowLeft, Ban, Copy, Download, Eye, Loader2, Mail, Pause, Play } from "lucide-react"
import { toast } from "@/lib/toast"
import { Button } from "@/components/ui/button"
import { AdminPageHeader } from "@/components/admin/AdminPage"
import { ConfirmDialog } from "@/components/admin/ConfirmDialog"
import { DataTable } from "@/components/admin/DataTable"
import { DetailSheet } from "@/components/admin/DetailSheet"
import { EmailFrame, EmailWidthToggle, emailBackdrop, type EmailWidth } from "@/components/admin/EmailFrame"
import { CampaignStatusPill, ProgressBar } from "@/components/admin/campaigns/CampaignBits"
import { useTableParams, type TableParams } from "@/hooks/admin/use-table-params"
import { usePageMeta } from "@/hooks/use-page-meta"
import {
  BANNER_FIELDS,
  CAMPAIGNS_KEY,
  RECIPIENTS_KEY,
  RECIPIENT_STATUS,
  SOURCE_LABELS,
  TYPE_INFO,
  campaignAction,
  exportRecipients,
  getCampaign,
  listRecipients,
  num,
  people,
  previewCampaign,
  rate,
  type Campaign,
  type CampaignAction,
  type RecipientRow,
  type RecipientStatus,
} from "@/lib/admin/campaigns"
import { P } from "@/lib/admin/permissions"
import { useAdminMutation } from "@/lib/admin/query"
import { adminColumnHelper } from "@/lib/admin/table"
import { formatStore } from "@/lib/admin/store-time"
import { errorMessage } from "@/lib/api"
import { parseApiDate } from "@/lib/format"
import { cn } from "@/lib/utils"
import { useCan } from "@/stores/admin-auth"

const col = adminColumnHelper<RecipientRow>()
const selectClass = "h-10 rounded-xl border bg-card px-3 text-sm"
const timeFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
const when = (v: string | null) => (v ? timeFmt.format(parseApiDate(v)) : "")

const RECIPIENT_TONE: Record<RecipientStatus, string> = {
  queued: "bg-muted text-muted-foreground",
  sending: "bg-primary/12 text-primary",
  sent: "bg-success/12 text-success-ink",
  failed: "bg-destructive/10 text-destructive",
  skipped_suppressed: "bg-warning/15 text-warning-ink",
  skipped_duplicate: "bg-muted text-muted-foreground",
  cancelled: "bg-muted text-muted-foreground",
}

/** /admin/campaigns/:campaignId: how a campaign did, everyone it went to, and pause / resume / cancel. */
export default function CampaignReportPage() {
  const id = Number(useParams().campaignId) || 0
  usePageMeta({ title: "Campaign report", noindex: true })
  const navigate = useNavigate()
  const canSend = useCan(P.sendCampaign)
  const canCreate = useCan(P.createCampaign)
  const [cancelling, setCancelling] = useState(false)
  const [viewing, setViewing] = useState(false)

  const campaign = useQuery({
    queryKey: [...CAMPAIGNS_KEY, "one", id],
    queryFn: ({ signal }) => getCampaign(id, signal),
    refetchInterval: (q) => (q.state.data?.status === "sending" ? 4000 : false),
  })
  const act = useAdminMutation(({ action }: { action: CampaignAction }) => campaignAction(id, action), {
    invalidate: [CAMPAIGNS_KEY, RECIPIENTS_KEY],
    onSuccess: (data, vars) => vars.action === "duplicate" && navigate(`/admin/campaigns/${data.id}/edit`),
  })

  const c = campaign.data
  if (campaign.isPending)
    return (
      <div className="space-y-4">
        <div className="h-10 w-72 animate-pulse rounded-xl bg-muted" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-muted" />
          ))}
        </div>
      </div>
    )
  if (!c)
    return (
      <div className="rounded-2xl border border-dashed bg-card px-6 py-14 text-center">
        <p className="font-semibold">This campaign didn't load</p>
        <p className="mt-1 text-sm text-muted-foreground">{errorMessage(campaign.error)}</p>
        <Button className="mt-4" variant="outline" asChild>
          <Link to="/admin/campaigns">Back to campaigns</Link>
        </Button>
      </div>
    )
  if (c.status === "draft") return <Navigate to={`/admin/campaigns/${c.id}/edit`} replace />

  const delivered = c.report?.delivered ?? c.sent
  const stats = [
    { label: "Recipients", value: num(c.total - c.duplicates), note: c.skipped - c.duplicates > 0 ? `${num(c.skipped - c.duplicates)} left out` : "Everyone it was going to" },
    { label: "Delivered", value: num(delivered), note: c.sent ? `${rate(delivered, c.sent)} of sent` : "Nothing sent yet" },
    { label: "Opened", value: rate(c.opened, delivered), note: people(c.opened), accent: true },
    { label: "Clicked", value: rate(c.clicked, delivered), note: people(c.clicked), accent: true },
    { label: "Bounced or failed", value: num((c.report?.bounced ?? 0) + c.failed), note: c.failed ? `${num(c.failed)} couldn't be sent` : "Addresses that didn't take it" },
    { label: "Unsubscribed", value: num(c.report?.unsubscribed ?? 0), note: delivered ? `${rate(c.report?.unsubscribed ?? 0, delivered)} of delivered` : "From this email" },
  ]

  return (
    <>
      <Link to="/admin/campaigns" className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Campaigns
      </Link>
      <AdminPageHeader
        title={c.name}
        description={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <CampaignStatusPill status={c.status} />
            <span>
              {TYPE_INFO[c.type].label} · {c.subject}
            </span>
          </span>
        }
        actions={
          <>
            <Button size="xl" variant="outline" onClick={() => setViewing(true)}>
              <Eye data-icon="inline-start" /> View email
            </Button>
            {canSend && c.status === "sending" && (
              <Button size="xl" variant="outline" onClick={() => act.mutate({ action: "pause" })} disabled={act.isPending}>
                <Pause data-icon="inline-start" /> Pause
              </Button>
            )}
            {canSend && c.status === "paused" && (
              <Button size="xl" onClick={() => act.mutate({ action: "resume" })} disabled={act.isPending}>
                <Play data-icon="inline-start" /> Resume
              </Button>
            )}
            {canSend && ["scheduled", "sending", "paused"].includes(c.status) && (
              <Button size="xl" variant="outline" className="text-destructive" onClick={() => setCancelling(true)}>
                <Ban data-icon="inline-start" /> Cancel
              </Button>
            )}
            {canCreate && (
              <Button size="xl" variant="outline" onClick={() => act.mutate({ action: "duplicate" })} disabled={act.isPending}>
                <Copy data-icon="inline-start" /> Duplicate
              </Button>
            )}
          </>
        }
      />

      {(c.status === "sending" || c.status === "paused" || c.status === "scheduled") && (
        <section className="mb-5 rounded-2xl border bg-card p-5" aria-live="polite">
          {c.status === "scheduled" ? (
            <p className="text-sm">
              Goes out <strong>{c.scheduled_at ? formatStore(parseApiDate(c.scheduled_at), true) : "soon"}</strong>.{" "}
              <Link to={`/admin/campaigns/${c.id}/edit`} className="font-semibold text-primary hover:underline">
                Edit it
              </Link>{" "}
              until then.
            </p>
          ) : (
            <>
              <div className="mb-2 flex items-center justify-between text-sm">
                <span className="font-semibold">{c.status === "paused" ? "Paused" : "Sending"}</span>
                <span className="text-muted-foreground tabular-nums">
                  {num(c.sent + c.failed)} of {num(c.total - c.skipped)} · {c.progress}%
                </span>
              </div>
              <ProgressBar value={c.progress} label="Sending progress" className="h-2" />
              <p className="mt-2 text-xs text-muted-foreground">{num(c.queued)} still to send. Emails go out a few at a time so inboxes trust them.</p>
            </>
          )}
        </section>
      )}

      <dl className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {stats.map((s) => (
          <div key={s.label} className={cn("rounded-2xl border bg-card p-4", s.accent && "bg-lavender/50 dark:bg-brand-deep/15")}>
            <dt className="text-xs font-medium text-muted-foreground">{s.label}</dt>
            <dd className="mt-1 font-display text-2xl font-bold tabular-nums">{s.value}</dd>
            <dd className="text-xs text-muted-foreground">{s.note}</dd>
          </div>
        ))}
      </dl>

      <h2 className="mb-3 text-xl">Recipients</h2>
      <Recipients campaign={c} />

      <ConfirmDialog
        open={cancelling}
        onOpenChange={setCancelling}
        title={`Stop "${c.name}"?`}
        description="Nobody else gets it. Emails already sent stay sent. A cancelled campaign can't be restarted, but you can duplicate it."
        confirmLabel="Cancel sending"
        cancelLabel="Keep sending"
        onConfirm={() => act.mutateAsync({ action: "cancel" })}
      />
      <DetailSheet open={viewing} onOpenChange={setViewing} title={c.subject} description="The email as sent, for a reader called Alex" wide>
        {viewing && <SentEmail campaign={c} />}
      </DetailSheet>
    </>
  )
}

function SentEmail({ campaign }: { campaign: Campaign }) {
  const [width, setWidth] = useState<EmailWidth>("desktop")
  const body = { subject: campaign.subject, preheader: campaign.preheader, body_html: campaign.body_html, ...Object.fromEntries(BANNER_FIELDS.map((k) => [k, campaign[k]])) }
  const preview = useQuery({ queryKey: ["admin", "campaign-preview", "sent", campaign.id], queryFn: ({ signal }) => previewCampaign(body as Parameters<typeof previewCampaign>[0], signal), staleTime: Infinity })
  return (
    <div className="space-y-3">
      <EmailWidthToggle value={width} onChange={setWidth} />
      <div className={cn(emailBackdrop, "-mx-6 px-3 py-5")}>
        {preview.data ? <EmailFrame html={preview.data.html} title="Campaign email" width={width} /> : <div className="mx-auto h-[520px] max-w-[640px] animate-pulse rounded-xl bg-muted" />}
      </div>
    </div>
  )
}

function Recipients({ campaign }: { campaign: Campaign }) {
  const params = useTableParams({ defaultSort: "created_at" })
  const [downloading, setDownloading] = useState(false)
  const query = { ...params.query, campaign: campaign.id }
  const result = useQuery({
    queryKey: [...RECIPIENTS_KEY, query],
    queryFn: ({ signal }) => listRecipients(query, signal),
    placeholderData: keepPreviousData,
    refetchInterval: campaign.status === "sending" ? 5000 : false,
  })

  const columns = [
    col.accessor("email", {
      header: "Recipient",
      enableSorting: false,
      meta: { label: "Email", alsoExport: [{ header: "First name", value: (r) => r.first_name }] },
      cell: ({ row }) => (
        <div className="min-w-52">
          <p className="font-medium">{row.original.email}</p>
          <p className="text-xs text-muted-foreground">
            {row.original.first_name || "No name"} · {SOURCE_LABELS[row.original.source] ?? row.original.source}
          </p>
        </div>
      ),
    }),
    col.accessor("status", {
      header: "Status",
      enableSorting: false,
      meta: { label: "Status", exportValue: (r) => RECIPIENT_STATUS[r.status] },
      cell: ({ row }) => (
        <div className="max-w-64">
          <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap", RECIPIENT_TONE[row.original.status])}>{RECIPIENT_STATUS[row.original.status]}</span>
          {row.original.error && <p className="mt-1 line-clamp-2 text-xs text-destructive">{row.original.error}</p>}
        </div>
      ),
    }),
    col.accessor("sent_at", {
      header: "Sent",
      enableSorting: false,
      meta: { label: "Sent" },
      cell: ({ getValue }) => <span className="whitespace-nowrap text-muted-foreground tabular-nums">{when(getValue()) || "–"}</span>,
    }),
    col.accessor("opened_at", {
      header: "Opened",
      enableSorting: false,
      meta: { label: "Opened", alsoExport: [{ header: "Opens", value: (r) => String(r.open_count) }] },
      cell: ({ row }) => <Activity at={row.original.opened_at} times={row.original.open_count} />,
    }),
    col.accessor("clicked_at", {
      header: "Clicked",
      enableSorting: false,
      meta: { label: "Clicked", alsoExport: [{ header: "Clicks", value: (r) => String(r.click_count) }] },
      cell: ({ row }) => <Activity at={row.original.clicked_at} times={row.original.click_count} />,
    }),
  ]

  return (
    <DataTable
      id="campaign-recipients"
      columns={columns}
      rows={result.data?.data}
      count={result.data?.count ?? 0}
      loading={result.isPending}
      fetching={result.isFetching}
      error={result.error}
      onRetry={() => void result.refetch()}
      params={params}
      getRowId={(r) => String(r.id)}
      searchPlaceholder="Search an email"
      filters={
        <>
          <RecipientFilters params={params} />
          <Button
            variant="outline"
            className="h-10 rounded-xl bg-card"
            disabled={downloading}
            onClick={async () => {
              setDownloading(true)
              try {
                await exportRecipients({ campaign: campaign.id, status: params.filters.status ?? "", activity: params.filters.activity ?? "", search: String(params.query.search ?? "") })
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
      exportRows={async () => (await listRecipients({ ...query, limit: 5000, offset: 0 })).data}
      empty={{ icon: <Mail className="size-6" aria-hidden />, title: "Nobody here", text: "Recipients show up once the campaign starts sending." }}
    />
  )
}

function Activity({ at, times }: { at: string | null; times: number }) {
  if (!at) return <span className="text-muted-foreground">–</span>
  return (
    <span className="whitespace-nowrap tabular-nums">
      {when(at)}
      {times > 1 && <span className="ml-1.5 rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-semibold">×{times}</span>}
    </span>
  )
}

function RecipientFilters({ params }: { params: TableParams }) {
  const f = params.filters
  return (
    <>
      <select value={f.status ?? ""} onChange={(e) => params.setFilter("status", e.target.value || null)} aria-label="Status" className={selectClass}>
        <option value="">Any status</option>
        {(Object.keys(RECIPIENT_STATUS) as RecipientStatus[]).map((s) => (
          <option key={s} value={s}>
            {RECIPIENT_STATUS[s]}
          </option>
        ))}
      </select>
      <select value={f.activity ?? ""} onChange={(e) => params.setFilter("activity", e.target.value || null)} aria-label="Activity" className={selectClass}>
        <option value="">Any activity</option>
        <option value="opened">Opened</option>
        <option value="clicked">Clicked</option>
        <option value="not_opened">Sent, not opened</option>
      </select>
    </>
  )
}
