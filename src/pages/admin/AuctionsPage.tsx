import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { BarChart3, CalendarClock, Copy, Gavel, MoreHorizontal, Pencil, Play, Plus, Radio, Repeat, Square, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { AdminPageHeader } from "@/components/admin/AdminPage"
import { ConfirmDialog } from "@/components/admin/ConfirmDialog"
import { DataTable } from "@/components/admin/DataTable"
import { EndAuctionDialog, StartAuctionDialog } from "@/components/admin/auctions/AuctionActionDialogs"
import { AuctionStagePill } from "@/components/admin/auctions/AuctionPills"
import { StoreTime } from "@/components/admin/auctions/StoreTime"
import { useTableParams } from "@/hooks/admin/use-table-params"
import { useNow } from "@/hooks/admin/use-now"
import { usePageMeta } from "@/hooks/use-page-meta"
import {
  AUCTIONS_KEY,
  AUCTION_STAGES,
  deleteAuction,
  duplicateAuction,
  getOverview,
  listAuctions,
  type AuctionOverview,
  type AuctionRow,
  type AuctionStage,
} from "@/lib/admin/auctions"
import { P } from "@/lib/admin/permissions"
import { useAdminMutation } from "@/lib/admin/query"
import { adminColumnHelper } from "@/lib/admin/table"
import { formatPrice, parseApiDate } from "@/lib/format"
import { timeLeft } from "@/lib/admin/store-time"
import { useCan } from "@/stores/admin-auth"
import { cn } from "@/lib/utils"

const col = adminColumnHelper<AuctionRow>()
const STAGE_LABELS: Record<AuctionStage, string> = { Draft: "Drafts", Scheduled: "Scheduled", Live: "Live", Ended: "Settling", Settled: "Settled" }

/** Auctions: every auction by stage, with start / end now, duplicate, results and the automatic auction. */
export default function AuctionsPage() {
  usePageMeta({ title: "Auctions", noindex: true })
  const params = useTableParams({ defaultSort: "-start_date" })
  const navigate = useNavigate()
  const canCreate = useCan(P.createAuction)
  const canEdit = useCan(P.updateAuction)
  const canDelete = useCan(P.deleteAuction)
  const [starting, setStarting] = useState<AuctionRow | null>(null)
  const [ending, setEnding] = useState<AuctionRow | null>(null)
  const [deleting, setDeleting] = useState<AuctionRow | null>(null)

  const result = useQuery({ queryKey: [...AUCTIONS_KEY, params.query], queryFn: ({ signal }) => listAuctions(params.query, signal), placeholderData: keepPreviousData })
  const overview = useQuery({ queryKey: [...AUCTIONS_KEY, "overview"], queryFn: ({ signal }) => getOverview(signal) })
  const duplicate = useAdminMutation((id: number) => duplicateAuction(id), {
    invalidate: [AUCTIONS_KEY],
    onSuccess: (copy) => navigate(`/admin/auctions/${copy.id}`),
  })
  const remove = useAdminMutation((id: number) => deleteAuction(id), { invalidate: [AUCTIONS_KEY] })

  const stage = (params.filters.stage ?? "") as AuctionStage | ""
  const open = (a: AuctionRow) => navigate(a.status === "Ended" ? `/admin/auctions/${a.id}/results` : `/admin/auctions/${a.id}`)

  const columns = [
    col.accessor("title", {
      header: "Auction",
      meta: { label: "Auction" },
      cell: ({ row }) => {
        const a = row.original
        return (
          <div className="flex min-w-60 items-center gap-3">
            {a.image ? (
              <img src={a.image} alt="" loading="lazy" className="size-11 shrink-0 rounded-lg border bg-muted object-cover" />
            ) : (
              <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-secondary text-primary">
                <Gavel className="size-5" aria-hidden />
              </span>
            )}
            <div className="min-w-0">
              <p className="line-clamp-1 font-semibold">{a.title}</p>
              <p className="text-xs text-muted-foreground">
                {a.automatic ? (
                  <span className="inline-flex items-center gap-1">
                    <Repeat className="size-3" aria-hidden /> Automatic
                  </span>
                ) : (
                  `By ${a.created_by ?? "the system"}`
                )}
              </p>
            </div>
          </div>
        )
      },
    }),
    col.accessor("stage", {
      header: "Stage",
      enableSorting: false,
      meta: { label: "Stage" },
      cell: ({ getValue }) => <AuctionStagePill stage={getValue()} />,
    }),
    col.accessor("start_date", {
      header: "Starts",
      meta: { label: "Starts", exportValue: (a) => a.starts_at },
      cell: ({ row }) => <StoreTime at={row.original.starts_at} />,
    }),
    col.accessor("end_date", {
      header: "Ends",
      meta: { label: "Ends", exportValue: (a) => a.ends_at },
      cell: ({ row }) => <StoreTime at={row.original.ends_at} />,
    }),
    col.accessor("total_lots", {
      header: "Lots",
      meta: { label: "Lots", className: "text-right" },
      cell: ({ row }) => (
        <span className="tabular-nums">
          {row.original.sold_lots !== null ? (
            <>
              {row.original.sold_lots}
              <span className="text-muted-foreground">/{row.original.total_lots} sold</span>
            </>
          ) : (
            row.original.total_lots
          )}
        </span>
      ),
    }),
    col.accessor("total_bids", { header: "Bids", meta: { label: "Bids", className: "text-right" }, cell: ({ getValue }) => <span className="tabular-nums">{getValue()}</span> }),
    col.accessor("total_hammer", {
      header: "Hammer total",
      enableSorting: false,
      meta: { label: "Hammer total", className: "text-right" },
      cell: ({ getValue }) => (getValue() ? <span className="font-semibold tabular-nums">{formatPrice(getValue())}</span> : <span className="text-muted-foreground">None</span>),
    }),
    col.display({
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      enableHiding: false,
      meta: { noExport: true, className: "w-12 text-right" },
      cell: ({ row }) => {
        const a = row.original
        const unstarted = a.status === "Draft" || a.status === "Scheduled"
        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${a.title}`} onClick={(e) => e.stopPropagation()}>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
              <DropdownMenuItem onSelect={() => navigate(`/admin/auctions/${a.id}`)}>
                <Pencil aria-hidden /> {canEdit ? "Edit" : "View"}
              </DropdownMenuItem>
              {a.status === "Live" && (
                <DropdownMenuItem onSelect={() => navigate("/admin/live")}>
                  <Radio aria-hidden /> Live view
                </DropdownMenuItem>
              )}
              {a.status === "Ended" && (
                <DropdownMenuItem onSelect={() => navigate(`/admin/auctions/${a.id}/results`)}>
                  <BarChart3 aria-hidden /> Results
                </DropdownMenuItem>
              )}
              {canCreate && (
                <DropdownMenuItem onSelect={() => duplicate.mutate(a.id)}>
                  <Copy aria-hidden /> Duplicate
                </DropdownMenuItem>
              )}
              {canEdit && unstarted && (
                <DropdownMenuItem onSelect={() => setStarting(a)}>
                  <Play aria-hidden /> Start now
                </DropdownMenuItem>
              )}
              {canEdit && a.status !== "Ended" && a.status !== "Draft" && (
                <DropdownMenuItem onSelect={() => setEnding(a)}>
                  <Square aria-hidden /> End now
                </DropdownMenuItem>
              )}
              {canDelete && unstarted && a.total_bids === 0 && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(a)}>
                    <Trash2 aria-hidden /> Delete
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
        title="Auctions"
        description="Schedule auctions, pick their lots and follow them from first bid to settlement."
        actions={
          canCreate && (
            <Button size="xl" variant="gradient" onClick={() => navigate("/admin/auctions/new")}>
              <Plus data-icon="inline-start" /> New auction
            </Button>
          )
        }
      />

      {overview.data && <OverviewCards data={overview.data} />}

      <div role="tablist" aria-label="Auction stage" className="-mx-1 mb-4 flex gap-1 overflow-x-auto px-1 pb-1">
        {(["", ...AUCTION_STAGES] as const).map((s) => {
          const active = stage === s
          const count = s ? overview.data?.counts[s] : undefined
          return (
            <button
              key={s || "all"}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => params.setFilter("stage", s || null)}
              className={cn(
                "inline-flex h-9 shrink-0 items-center gap-2 rounded-full px-3.5 text-sm font-medium transition-colors focus-visible:ring-4 focus-visible:ring-primary/15 focus-visible:outline-none",
                active ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {s ? STAGE_LABELS[s] : "All"}
              {count !== undefined && (
                <span className={cn("rounded-full px-1.5 text-xs tabular-nums", active ? "bg-background/20" : "bg-muted text-foreground")}>{count}</span>
              )}
            </button>
          )
        })}
      </div>

      <DataTable
        id="auctions"
        columns={columns}
        rows={result.data?.data}
        count={result.data?.count ?? 0}
        loading={result.isLoading}
        fetching={result.isFetching}
        error={result.error}
        onRetry={() => void result.refetch()}
        params={params}
        getRowId={(a) => String(a.id)}
        searchPlaceholder="Search auctions"
        onRowClick={open}
        exportRows={async () => (await listAuctions({ ...params.query, limit: 500, offset: 0 })).data}
        empty={{
          icon: <Gavel />,
          title: stage ? `No ${STAGE_LABELS[stage].toLowerCase()} auctions` : "No auctions yet",
          text: "Create an auction, add products as lots and schedule it.",
          action: canCreate ? (
            <Button onClick={() => navigate("/admin/auctions/new")}>
              <Plus data-icon="inline-start" /> New auction
            </Button>
          ) : undefined,
        }}
      />

      <StartAuctionDialog auction={starting} onOpenChange={(o) => !o && setStarting(null)} otherLive={overview.data?.live} />
      <EndAuctionDialog auction={ending} onOpenChange={(o) => !o && setEnding(null)} />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete “${deleting?.title ?? ""}”?`}
        description={`Its ${deleting?.total_lots ?? 0} products go back to Buy It Now. This can't be undone.`}
        onConfirm={() => (deleting ? remove.mutateAsync(deleting.id) : Promise.resolve())}
      />
    </>
  )
}

function OverviewCards({ data }: { data: AuctionOverview }) {
  const { live, next, auto } = data
  const now = useNow(30_000)
  return (
    <div className="mb-6 grid gap-4 lg:grid-cols-2">
      <section aria-labelledby="live-now" className={cn("relative overflow-hidden rounded-2xl border bg-card p-5 shadow-soft", live && "border-brand-accent/30")}>
        {live && <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_80%_at_100%_0%,color-mix(in_oklab,var(--color-brand-accent)_10%,transparent),transparent_60%)]" aria-hidden />}
        <div className="relative flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p id="live-now" className="flex items-center gap-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              <span className={cn("size-2 rounded-full", live ? "animate-pulse bg-brand-accent" : "bg-muted-foreground/40")} aria-hidden />
              {live ? "Live now" : "Nothing live"}
            </p>
            {live ? (
              <>
                <p className="mt-2 line-clamp-1 font-heading text-lg font-bold">{live.title}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {live.total_lots} lots · {live.total_bids} bids · ends in{" "}
                  <span className="font-semibold text-foreground tabular-nums">{live.ends_at ? timeLeft(parseApiDate(live.ends_at).getTime() - now) : "?"}</span>
                </p>
              </>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">{next ? "The next auction starts on schedule." : "Schedule an auction to start taking bids."}</p>
            )}
          </div>
          {live && (
            <Button asChild variant="outline" className="shrink-0">
              <Link to="/admin/live">
                <Radio data-icon="inline-start" /> Live view
              </Link>
            </Button>
          )}
        </div>
      </section>

      <section aria-labelledby="auto-auction" className="rounded-2xl border bg-card p-5 shadow-soft">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p id="auto-auction" className="flex items-center gap-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              <Repeat className="size-3.5" aria-hidden /> Automatic auction · {auto.enabled ? <span className="text-success-ink">On</span> : "Off"}
            </p>
            {next ? (
              <>
                <p className="mt-2 line-clamp-1 font-heading text-lg font-bold">
                  <Link to={`/admin/auctions/${next.id}`} className="hover:text-primary">
                    {next.title}
                  </Link>
                </p>
                <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground">
                  <CalendarClock className="size-4" aria-hidden /> Starts <StoreTime at={next.starts_at} className="text-foreground" /> · {next.total_lots} lots
                </p>
              </>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">
                {auto.enabled
                  ? auto.queued_products
                    ? `${auto.queued_products} queued products go into the next ${auto.duration_days}-day “${auto.title}”${live ? `, ${auto.gap_hours}h after the live one ends` : " within a few minutes"}.`
                    : `When a product is queued for auction, a ${auto.duration_days}-day “${auto.title}” is scheduled for it.`
                  : "Turned off: auctions are only created by hand."}
              </p>
            )}
          </div>
          <Button asChild variant="ghost" size="sm" className="shrink-0 text-primary">
            <Link to="/admin/settings">Settings</Link>
          </Button>
        </div>
      </section>
    </div>
  )
}
