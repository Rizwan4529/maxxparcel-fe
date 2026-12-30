import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { BarChart3, CalendarClock, Copy, Gavel, MoreHorizontal, Pencil, Play, Plus, Radio, Repeat, Square, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { AdminPageHeader } from "@/components/admin/AdminPage"
import { ConfirmDialog } from "@/components/admin/ConfirmDialog"
import { useForceDelete } from "@/hooks/admin/use-force-delete"
import { DataTable } from "@/components/admin/DataTable"
import { StatusTabs } from "@/components/admin/StatusTabs"
import { EndAuctionDialog, StartAuctionDialog } from "@/components/admin/auctions/AuctionActionDialogs"
import { AuctionStagePill } from "@/components/admin/auctions/AuctionPills"
import { StoreTime } from "@/components/admin/auctions/StoreTime"
import { useTableParams } from "@/hooks/admin/use-table-params"
import { useNow } from "@/hooks/admin/use-now"
import { usePageMeta } from "@/hooks/use-page-meta"
import {
  AUCTIONS_KEY,
  AUCTION_STAGES,
  deleteAuctions,
  duplicateAuction,
  getOverview,
  listAuctions,
  type AuctionOverview,
  type AuctionRow,
  type AuctionStage,
} from "@/lib/admin/auctions"
import { G } from "@/lib/admin/guide-targets"
import { P } from "@/lib/admin/permissions"
import { useAdminMutation } from "@/lib/admin/query"
import { PRODUCTS_KEY } from "@/lib/admin/catalogue"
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
  const [deleting, setDeleting] = useState<AuctionRow[] | null>(null)

  const result = useQuery({ queryKey: [...AUCTIONS_KEY, params.query], queryFn: ({ signal }) => listAuctions(params.query, signal), placeholderData: keepPreviousData })
  const overview = useQuery({ queryKey: [...AUCTIONS_KEY, "overview"], queryFn: ({ signal }) => getOverview(signal) })
  const duplicate = useAdminMutation((id: number) => duplicateAuction(id), {
    invalidate: [AUCTIONS_KEY],
    onSuccess: (copy) => navigate(`/admin/auctions/${copy.id}`),
  })
  // Auctions that ran (or have bids) are refused with why, and can then be deleted anyway
  const remove = useForceDelete({ run: deleteAuctions, noun: { one: "auction", many: "auctions" }, invalidate: [AUCTIONS_KEY, PRODUCTS_KEY] })
  const notStarted = (a: AuctionRow) => (a.status === "Draft" || a.status === "Scheduled") && a.total_bids === 0

  const stage = (params.filters.stage ?? "") as AuctionStage | ""
  const open = (a: AuctionRow) => navigate(a.status === "Ended" ? `/admin/auctions/${a.id}/results` : `/admin/auctions/${a.id}`)

  const rowMenu = (a: AuctionRow) => {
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
          {canDelete && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={() => setDeleting([a])}>
                <Trash2 aria-hidden /> Delete
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    )
  }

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
      header: "Products",
      meta: { label: "Products", className: "text-right" },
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
      header: "Winning bids",
      enableSorting: false,
      meta: { label: "Winning bids", className: "text-right" },
      cell: ({ getValue }) => (getValue() ? <span className="font-semibold tabular-nums">{formatPrice(getValue())}</span> : <span className="text-muted-foreground">None</span>),
    }),
    col.display({
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      enableHiding: false,
      meta: { noExport: true, className: "w-12 text-right" },
      cell: ({ row }) => rowMenu(row.original),
    }),
  ]

  const card = (a: AuctionRow) => (
    <div className="space-y-3">
      <div className="flex items-start gap-3">
        {a.image ? (
          <img src={a.image} alt="" loading="lazy" className="size-14 shrink-0 rounded-xl border bg-muted object-cover" />
        ) : (
          <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
            <Gavel className="size-6" aria-hidden />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 leading-snug font-semibold">{a.title}</p>
          <div className="mt-1.5">
            <AuctionStagePill stage={a.stage} />
          </div>
        </div>
        <div className="-mt-1.5 -mr-2">{rowMenu(a)}</div>
      </div>
      <dl className="grid grid-cols-2 gap-x-3 gap-y-2 border-t pt-3 text-sm">
        <CardFact label={a.status === "Live" || a.status === "Ended" ? "Started" : "Starts"}>
          <StoreTime at={a.starts_at} className="whitespace-normal" />
        </CardFact>
        <CardFact label={a.status === "Ended" ? "Ended" : "Ends"}>
          <StoreTime at={a.ends_at} className="whitespace-normal" />
        </CardFact>
        <CardFact label="Products">{a.sold_lots !== null ? `${a.sold_lots} of ${a.total_lots} sold` : a.total_lots}</CardFact>
        <CardFact label="Bids">
          {a.total_bids}
          {a.total_hammer ? ` · ${formatPrice(a.total_hammer)}` : ""}
        </CardFact>
      </dl>
    </div>
  )

  return (
    <>
      <AdminPageHeader
        title="Auctions"
        description="Pick products and dates, then follow the bids."
        actions={
          canCreate && (
            <Button size="xl" variant="gradient" data-guide={G.auctionNew} onClick={() => navigate("/admin/auctions/new")}>
              <Plus data-icon="inline-start" /> New auction
            </Button>
          )
        }
      />

      {overview.data && <OverviewCards data={overview.data} />}

      <StatusTabs
        label="Auction stage"
        tabs={(["", ...AUCTION_STAGES] as const).map((s) => ({ key: s, label: s ? STAGE_LABELS[s] : "All", count: s ? overview.data?.counts[s] : undefined }))}
        value={stage}
        onChange={(key) => params.setFilter("stage", key || null)}
      />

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
        mobileCard={card}
        tabFilter="stage"
        bulkActions={
          canDelete
            ? (selected) => {
                const list = selected
                return list.length > 0 ? (
                  <Button size="sm" variant="outline" className="bg-card text-error hover:text-error" onClick={() => setDeleting(list)}>
                    <Trash2 data-icon="inline-start" /> Delete
                  </Button>
                ) : null
              }
            : undefined
        }
        exportRows={async () => (await listAuctions({ ...params.query, limit: 500, offset: 0 })).data}
        empty={{
          icon: <Gavel />,
          title: stage ? `No ${STAGE_LABELS[stage].toLowerCase()} auctions` : "No auctions yet",
          text: "Create an auction, add products and schedule it.",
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
        title={deleting && deleting.length > 1 ? `Delete ${deleting.length} auctions?` : `Delete “${deleting?.[0]?.title ?? ""}”?`}
        description={
          deleting?.every(notStarted)
            ? `${deleting.length > 1 ? "Their" : "Its"} ${deleting.reduce((n, a) => n + a.total_lots, 0)} products go back to Buy It Now. This can't be undone.`
            : "Auctions that haven't started are deleted and their products go back to Buy It Now. For live or ended ones you'll see what happens first, and can choose."
        }
        onConfirm={() => remove.start(deleting?.map((a) => a.id) ?? [])}
      />
      {remove.dialog}
    </>
  )
}

function CardFact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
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
                  {live.total_lots} products · {live.total_bids} bids · ends in{" "}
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
                  <CalendarClock className="size-4" aria-hidden /> Starts <StoreTime at={next.starts_at} className="text-foreground" /> · {next.total_lots} products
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
