import { Link } from "react-router-dom"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { History, X, Zap } from "lucide-react"
import { Button } from "@/components/ui/button"
import { AdminPageHeader } from "@/components/admin/AdminPage"
import { DataTable } from "@/components/admin/DataTable"
import { BidStatePill } from "@/components/admin/auctions/AuctionPills"
import { useTableParams, type TableParams } from "@/hooks/admin/use-table-params"
import { usePageMeta } from "@/hooks/use-page-meta"
import { AUCTIONS_KEY, BID_STATES, listAuctions, listBids, type AuctionRow, type BidRow } from "@/lib/admin/auctions"
import { adminColumnHelper } from "@/lib/admin/table"
import { formatPrice, parseApiDate } from "@/lib/format"
import { cn } from "@/lib/utils"

const col = adminColumnHelper<BidRow>()
const selectClass = "h-10 rounded-xl border bg-card px-3 text-sm"
const timeFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", second: "2-digit" })

/** Bidding history: every bid on every auction, with where it stands now. */
export default function BidsPage() {
  usePageMeta({ title: "Bidding history", noindex: true })
  const params = useTableParams({ defaultSort: "-created_at", defaultSize: 50 })
  const result = useQuery({ queryKey: [...AUCTIONS_KEY, "bids", params.query], queryFn: ({ signal }) => listBids(params.query, signal), placeholderData: keepPreviousData })
  const auctions = useQuery({
    queryKey: [...AUCTIONS_KEY, "picker"],
    queryFn: async ({ signal }) => (await listAuctions({ limit: 100, offset: 0, order: "desc", order_by: "start_date" }, signal)).data,
    staleTime: 60_000,
  })
  const productTitle = params.filters.product ? result.data?.data[0]?.product.title : undefined

  const columns = [
    col.accessor("created_at", {
      header: "Time",
      meta: { label: "Time" },
      cell: ({ getValue }) => <span className="whitespace-nowrap tabular-nums">{timeFmt.format(parseApiDate(getValue()))}</span>,
    }),
    col.accessor((b) => b.customer?.email ?? "", {
      id: "customer",
      header: "Customer",
      enableSorting: false,
      meta: { label: "Customer", exportValue: (b) => (b.customer ? `${b.customer.name} <${b.customer.email}>` : "Deleted account") },
      cell: ({ row }) => {
        const c = row.original.customer
        return c ? (
          <div className="min-w-40">
            <p className="line-clamp-1 font-medium">{c.name}</p>
            <p className="line-clamp-1 text-xs text-muted-foreground">{c.email}</p>
          </div>
        ) : (
          <span className="text-muted-foreground">Deleted account</span>
        )
      },
    }),
    col.accessor((b) => b.product.title, {
      id: "lot",
      header: "Product",
      enableSorting: false,
      meta: { label: "Product", exportValue: (b) => `${b.product.title} (${b.auction.title})` },
      cell: ({ row }) => {
        const b = row.original
        return (
          <div className="min-w-56">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                params.setFilter("product", String(b.product.id))
              }}
              className="line-clamp-1 text-left font-medium hover:text-primary"
              title="Only bids on this product"
            >
              {b.product.title}
            </button>
            <Link to={b.auction.status === "Ended" ? `/admin/auctions/${b.auction.id}/results` : `/admin/auctions/${b.auction.id}`} className="line-clamp-1 text-xs text-muted-foreground hover:text-primary">
              {b.auction.title}
            </Link>
          </div>
        )
      },
    }),
    col.accessor("amount", {
      header: "Bid",
      meta: { label: "Bid", className: "text-right" },
      cell: ({ row }) => {
        const b = row.original
        return (
          <div className="text-right whitespace-nowrap">
            <p className="font-semibold tabular-nums">
              {b.is_auto && <Zap className="mr-1 inline size-3.5 text-brand-accent" aria-label="Placed automatically" />}
              {formatPrice(b.amount)}
            </p>
            {b.max_amount && b.max_amount > b.amount && <p className="text-xs text-muted-foreground tabular-nums">max {formatPrice(b.max_amount)}</p>}
          </div>
        )
      },
    }),
    col.accessor("state", {
      header: "Status",
      enableSorting: false,
      meta: { label: "Status" },
      cell: ({ getValue }) => <BidStatePill state={getValue()} />,
    }),
    col.accessor((b) => b.payment?.status ?? "", {
      id: "payment",
      header: "Payment",
      enableSorting: false,
      meta: { label: "Payment", exportValue: (b) => (b.payment ? [b.payment.status, b.payment.reason].filter(Boolean).join(": ") : "") },
      cell: ({ row }) => {
        const p = row.original.payment
        if (!p)
          return (
            <span className="text-muted-foreground/60" aria-label="No payment">
              —
            </span>
          )
        const paid = p.status === "Paid"
        return (
          <div className="max-w-56">
            <p className={cn("text-sm font-medium", paid ? "text-success-ink" : "text-error")}>
              {paid ? `Charged ${formatPrice(p.amount)}` : p.status === "requires_action" ? "Needs card check" : "Charge failed"}
            </p>
            {p.reason && !paid && <p className="line-clamp-2 text-xs text-muted-foreground">{p.reason}</p>}
          </div>
        )
      },
    }),
  ]

  return (
    <>
      <AdminPageHeader title="Bidding history" description="Every bid placed, by whom, and where it stands now." />
      {params.filters.product && (
        <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-secondary py-1 pr-1 pl-3 text-sm text-secondary-foreground">
          Product: <span className="max-w-64 truncate font-semibold">{productTitle ?? `#${params.filters.product}`}</span>
          <Button variant="ghost" size="icon-xs" className="rounded-full" aria-label="Show bids on every product" onClick={() => params.setFilter("product", null)}>
            <X />
          </Button>
        </p>
      )}
      <DataTable
        id="bids"
        columns={columns}
        rows={result.data?.data}
        count={result.data?.count ?? 0}
        loading={result.isLoading}
        fetching={result.isFetching}
        error={result.error}
        onRetry={() => void result.refetch()}
        params={params}
        getRowId={(b) => String(b.id)}
        searchPlaceholder="Search customer or product"
        filters={<BidFilters params={params} auctions={auctions.data ?? []} />}
        exportRows={async () => (await listBids({ ...params.query, limit: 1000, offset: 0 })).data}
        empty={{
          icon: <History />,
          title: Object.keys(params.filters).length || params.search ? "No bids match" : "No bids yet",
          text: Object.keys(params.filters).length || params.search ? "Try another auction, status or date range." : "Bids show up here the moment customers place them.",
        }}
      />
    </>
  )
}

function BidFilters({ params, auctions }: { params: TableParams; auctions: AuctionRow[] }) {
  const f = params.filters
  return (
    <>
      <select value={f.auction ?? ""} onChange={(e) => params.setFilter("auction", e.target.value || null)} aria-label="Auction" className={cn(selectClass, "max-w-60")}>
        <option value="">All auctions</option>
        {auctions.map((a) => (
          <option key={a.id} value={a.id}>
            {a.title}
            {a.status === "Live" ? " (live)" : ""}
          </option>
        ))}
      </select>
      <select value={f.state ?? ""} onChange={(e) => params.setFilter("state", e.target.value || null)} aria-label="Status" className={selectClass}>
        <option value="">Any status</option>
        {BID_STATES.map((s) => (
          <option key={s} value={s}>
            {s === "Won" ? "Won and charged" : s}
          </option>
        ))}
      </select>
      <div className="flex items-center gap-2">
        <input type="date" value={f.date_from ?? ""} max={f.date_to || undefined} onChange={(e) => params.setFilter("date_from", e.target.value || null)} aria-label="From date" className={cn(selectClass, "w-36")} />
        <span className="text-sm text-muted-foreground">to</span>
        <input type="date" value={f.date_to ?? ""} min={f.date_from || undefined} onChange={(e) => params.setFilter("date_to", e.target.value || null)} aria-label="To date" className={cn(selectClass, "w-36")} />
      </div>
    </>
  )
}
