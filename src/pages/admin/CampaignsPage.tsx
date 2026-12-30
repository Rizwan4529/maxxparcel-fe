import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { BarChart3, Ban, Copy, Megaphone, MoreHorizontal, Pause, PencilLine, Play, Plus, Sparkles, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { AdminPageHeader } from "@/components/admin/AdminPage"
import { ConfirmDialog } from "@/components/admin/ConfirmDialog"
import { useForceDelete } from "@/hooks/admin/use-force-delete"
import { DataTable } from "@/components/admin/DataTable"
import { PermissionGate } from "@/components/admin/PermissionGate"
import { CampaignStatusPill, ProgressBar } from "@/components/admin/campaigns/CampaignBits"
import { useTableParams } from "@/hooks/admin/use-table-params"
import { usePageMeta } from "@/hooks/use-page-meta"
import {
  CAMPAIGNS_KEY,
  STATUS_LABELS,
  TYPE_INFO,
  buildDigest,
  campaignAction,
  campaignHref,
  isEditable,
  deleteCampaign,
  listCampaigns,
  num,
  rate,
  type CampaignAction,
  type CampaignRow,
  type CampaignStatus,
} from "@/lib/admin/campaigns"
import { P } from "@/lib/admin/permissions"
import { runForEach, useAdminMutation } from "@/lib/admin/query"
import { adminColumnHelper } from "@/lib/admin/table"
import { formatStore } from "@/lib/admin/store-time"
import { parseApiDate } from "@/lib/format"
import { cn } from "@/lib/utils"
import { useCan } from "@/stores/admin-auth"

const col = adminColumnHelper<CampaignRow>()
const dateFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" })
const VIEWS: ("" | CampaignStatus)[] = ["", "draft", "scheduled", "sending", "paused", "completed", "cancelled"]

/** Email campaigns: drafts, scheduled and sent emails with how they did, and the weekly "New this week" digest. */
export default function CampaignsPage() {
  usePageMeta({ title: "Campaigns", noindex: true })
  const navigate = useNavigate()
  const canCreate = useCan(P.createCampaign)
  const canSend = useCan(P.sendCampaign)
  const params = useTableParams({ defaultSort: "-created_at" })
  const status = (params.filters.status ?? "") as "" | CampaignStatus
  const [deleting, setDeleting] = useState<CampaignRow[] | null>(null)
  const [cancelling, setCancelling] = useState<CampaignRow | null>(null)

  const result = useQuery({
    queryKey: [...CAMPAIGNS_KEY, params.query],
    queryFn: ({ signal }) => listCampaigns(params.query, signal),
    placeholderData: keepPreviousData,
    // Follow a campaign while it sends
    refetchInterval: (q) => (q.state.data?.data.some((c) => c.status === "sending") ? 5000 : false),
  })
  const act = useAdminMutation(({ id, action }: { id: number; action: CampaignAction }) => campaignAction(id, action), {
    invalidate: [CAMPAIGNS_KEY],
    onSuccess: (data, vars) => vars.action === "duplicate" && navigate(`/admin/campaigns/${data.id}/edit`),
  })
  // A sent or sending campaign stays: the second dialog says why
  const remove = useForceDelete({ run: (ids) => (ids.length === 1 ? deleteCampaign(ids[0]) : runForEach(ids, deleteCampaign, (n) => `${n} drafts deleted`)), noun: { one: "campaign", many: "campaigns" }, invalidate: [CAMPAIGNS_KEY] })
  const digest = useAdminMutation(() => buildDigest(), {
    invalidate: [CAMPAIGNS_KEY],
    onSuccess: (data) => data.built && data.id && navigate(`/admin/campaigns/${data.id}/edit`),
  })

  const columns = [
    col.accessor("name", {
      header: "Campaign",
      enableSorting: false,
      meta: { label: "Campaign", alsoExport: [{ header: "Subject", value: (c) => c.subject }] },
      cell: ({ row }) => {
        const c = row.original
        return (
          <div className="max-w-md min-w-56">
            <p className="flex items-center gap-2 font-semibold">
              <span className="truncate">{c.name}</span>
              {c.is_digest && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-lavender px-1.5 py-0.5 text-[11px] font-bold text-brand-deep dark:bg-brand-deep/35 dark:text-white">
                  <Sparkles className="size-3" aria-hidden /> Weekly
                </span>
              )}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {TYPE_INFO[c.type].label} · {c.subject || "No subject yet"}
            </p>
          </div>
        )
      },
    }),
    col.accessor("status", {
      header: "Status",
      enableSorting: false,
      meta: { label: "Status", exportValue: (c) => STATUS_LABELS[c.status] },
      cell: ({ row }) => {
        const c = row.original
        return (
          <div className="min-w-32 space-y-1">
            <CampaignStatusPill status={c.status} />
            {c.status === "scheduled" && c.scheduled_at && <p className="text-xs whitespace-nowrap text-muted-foreground">{formatStore(parseApiDate(c.scheduled_at))}</p>}
            {(c.status === "sending" || c.status === "paused") && (
              <div className="flex items-center gap-2">
                <ProgressBar value={c.progress} label={`${c.name} progress`} className="w-20" />
                <span className="text-xs text-muted-foreground tabular-nums">{c.progress}%</span>
              </div>
            )}
          </div>
        )
      },
    }),
    col.accessor("total", {
      header: "Audience",
      enableSorting: false,
      meta: { label: "Audience", className: "text-right" },
      cell: ({ row }) => <span className="tabular-nums">{row.original.total ? num(row.original.total) : "–"}</span>,
    }),
    col.accessor("sent", {
      header: "Sent",
      enableSorting: false,
      meta: { label: "Sent", className: "text-right" },
      cell: ({ row }) => <span className="tabular-nums">{row.original.sent ? num(row.original.sent) : "–"}</span>,
    }),
    col.accessor("opened", {
      header: "Opened",
      enableSorting: false,
      meta: { label: "Opened", className: "text-right" },
      cell: ({ row }) => <Metric value={row.original.opened} of={row.original.sent} />,
    }),
    col.accessor("clicked", {
      header: "Clicked",
      enableSorting: false,
      meta: { label: "Clicked", className: "text-right" },
      cell: ({ row }) => <Metric value={row.original.clicked} of={row.original.sent} />,
    }),
    col.accessor((c) => c.completed_at ?? c.started_at ?? c.updated_at, {
      id: "when",
      header: "Last change",
      enableSorting: false,
      meta: { label: "Last change" },
      cell: ({ getValue }) => <span className="whitespace-nowrap text-muted-foreground tabular-nums">{dateFmt.format(parseApiDate(getValue()))}</span>,
    }),
    col.display({
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      enableHiding: false,
      meta: { noExport: true, className: "w-12 text-right" },
      cell: ({ row }) => {
        const c = row.original
        const send = canSend
        const create = canCreate
        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${c.name}`} onClick={(e) => e.stopPropagation()}>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52" onClick={(e) => e.stopPropagation()}>
              {isEditable(c) && create && (
                <DropdownMenuItem asChild>
                  <Link to={`/admin/campaigns/${c.id}/edit`}>
                    <PencilLine aria-hidden /> Edit
                  </Link>
                </DropdownMenuItem>
              )}
              {!isEditable(c) && (
                <DropdownMenuItem asChild>
                  <Link to={`/admin/campaigns/${c.id}`}>
                    <BarChart3 aria-hidden /> Report
                  </Link>
                </DropdownMenuItem>
              )}
              {send && c.status === "sending" && (
                <DropdownMenuItem onSelect={() => act.mutate({ id: c.id, action: "pause" })}>
                  <Pause aria-hidden /> Pause
                </DropdownMenuItem>
              )}
              {send && c.status === "paused" && (
                <DropdownMenuItem onSelect={() => act.mutate({ id: c.id, action: "resume" })}>
                  <Play aria-hidden /> Resume
                </DropdownMenuItem>
              )}
              {create && (
                <DropdownMenuItem onSelect={() => act.mutate({ id: c.id, action: "duplicate" })}>
                  <Copy aria-hidden /> Duplicate
                </DropdownMenuItem>
              )}
              {send && ["scheduled", "sending", "paused"].includes(c.status) && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onSelect={() => setCancelling(c)}>
                    <Ban aria-hidden /> Cancel sending
                  </DropdownMenuItem>
                </>
              )}
              {create && c.status === "draft" && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onSelect={() => setDeleting([c])}>
                    <Trash2 aria-hidden /> Delete draft
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )
      },
    }),
  ]

  return (
    <>
      <AdminPageHeader
        title="Campaigns"
        description="Emails to your subscribers and customers. Everyone gets one copy, and people who unsubscribed or bounced are left out."
        actions={
          <PermissionGate permission={P.createCampaign} fallback={null}>
            <Button size="xl" variant="outline" onClick={() => digest.mutate(undefined)} disabled={digest.isPending}>
              <Sparkles data-icon="inline-start" /> Build "New this week"
            </Button>
            <Button size="xl" asChild>
              <Link to="/admin/campaigns/new">
                <Plus data-icon="inline-start" /> New campaign
              </Link>
            </Button>
          </PermissionGate>
        }
      />

      <nav aria-label="Campaign status" className="-mx-1 mb-4 flex gap-1 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
        {VIEWS.map((v) => (
          <button
            key={v || "all"}
            type="button"
            onClick={() => params.setFilter("status", v || null)}
            aria-current={status === v ? "page" : undefined}
            className={cn(
              "inline-flex h-9 shrink-0 items-center rounded-full px-4 text-sm font-medium transition-colors",
              status === v ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {v ? STATUS_LABELS[v] : "All"}
          </button>
        ))}
      </nav>

      <DataTable
        id="campaigns"
        columns={columns}
        rows={result.data?.data}
        count={result.data?.count ?? 0}
        loading={result.isPending}
        fetching={result.isFetching}
        error={result.error}
        onRetry={() => void result.refetch()}
        params={params}
        getRowId={(c) => String(c.id)}
        searchPlaceholder="Search name or subject"
        bulkActions={
          canCreate
            ? (selected) => {
                const drafts = selected.filter((c) => c.status === "draft")
                return drafts.length > 0 ? (
                  <Button size="sm" variant="outline" className="bg-card text-error hover:text-error" onClick={() => setDeleting(drafts)}>
                    <Trash2 data-icon="inline-start" /> Delete {drafts.length} {drafts.length === 1 ? "draft" : "drafts"}
                  </Button>
                ) : null
              }
            : undefined
        }
        onRowClick={(c) => navigate(campaignHref(c))}
        empty={{
          icon: <Megaphone className="size-6" aria-hidden />,
          title: status ? `No ${STATUS_LABELS[status].toLowerCase()} campaigns` : "No campaigns yet",
          text: 'Write a campaign, or build "New this week" from the products added in the last seven days.',
          action: canCreate ? (
            <Button asChild>
              <Link to="/admin/campaigns/new">
                <Plus data-icon="inline-start" /> New campaign
              </Link>
            </Button>
          ) : undefined,
        }}
      />

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={deleting && deleting.length > 1 ? `Delete ${deleting.length} drafts?` : `Delete "${deleting?.[0]?.name ?? "this draft"}"?`}
        description={deleting && deleting.length > 1 ? "The drafts and their content are removed for good." : "The draft and its content are removed for good."}
        confirmLabel={deleting && deleting.length > 1 ? "Delete drafts" : "Delete draft"}
        onConfirm={() => remove.start(deleting?.map((c) => c.id) ?? [])}
      />
      {remove.dialog}
      <ConfirmDialog
        open={!!cancelling}
        onOpenChange={(o) => !o && setCancelling(null)}
        title={`Stop "${cancelling?.name ?? "this campaign"}"?`}
        description="Nobody else gets it. Emails already sent stay sent. A cancelled campaign can't be restarted, but you can duplicate it."
        confirmLabel="Cancel sending"
        cancelLabel="Keep sending"
        onConfirm={async () => cancelling && act.mutateAsync({ id: cancelling.id, action: "cancel" })}
      />
    </>
  )
}

function Metric({ value, of }: { value: number; of: number }) {
  if (!of) return <span className="text-muted-foreground">–</span>
  return (
    <span className="whitespace-nowrap tabular-nums">
      {rate(value, of)}
      <span className="ml-1.5 text-xs text-muted-foreground">{num(value)}</span>
    </span>
  )
}
