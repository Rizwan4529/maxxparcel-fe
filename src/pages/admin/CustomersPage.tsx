import { Link, useNavigate } from "react-router-dom"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { BadgeCheck, ChevronRight, Settings2, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { AdminPageHeader } from "@/components/admin/AdminPage"
import { DataTable } from "@/components/admin/DataTable"
import { StatusTabs } from "@/components/admin/StatusTabs"
import { AccountStatePill, NewsletterText, PersonAvatar } from "@/components/admin/people/PeopleBits"
import { useTableParams, type TableParams } from "@/hooks/admin/use-table-params"
import { usePageMeta } from "@/hooks/use-page-meta"
import { listCustomers, type CustomerRow } from "@/lib/admin/people"
import { adminColumnHelper } from "@/lib/admin/table"
import { formatPrice, parseApiDate } from "@/lib/format"
import { cn } from "@/lib/utils"

const col = adminColumnHelper<CustomerRow>()
const selectClass = "h-10 rounded-xl border bg-card px-3 text-sm"
const dateFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" })
const fmtDate = (v: string | null) => (v ? dateFmt.format(parseApiDate(v)) : null)

const VIEWS = [
  { key: "", label: "All" },
  { key: "active", label: "Active" },
  { key: "unverified", label: "Unverified" },
  { key: "locked", label: "Locked out" },
  { key: "deactivated", label: "Deactivated" },
]

/** Customers: everyone with a store account, with what they've bought and whether they get the newsletter. */
export default function CustomersPage() {
  usePageMeta({ title: "Customers", noindex: true })
  const params = useTableParams({ defaultSort: "-created_at" })
  const navigate = useNavigate()
  const result = useQuery({
    queryKey: ["admin", "customers", params.query],
    queryFn: ({ signal }) => listCustomers(params.query, signal),
    placeholderData: keepPreviousData,
  })
  const state = params.filters.state ?? ""

  const columns = [
    col.accessor("full_name", {
      header: "Customer",
      meta: {
        label: "Customer",
        exportValue: (c) => c.full_name,
        alsoExport: [
          { header: "Email", value: (c) => c.email },
          { header: "Phone", value: (c) => c.mobile ?? "" },
          { header: "Email verified", value: (c) => (c.is_verified ? "Yes" : "No") },
        ],
      },
      cell: ({ row }) => {
        const c = row.original
        return (
          <div className="flex min-w-56 items-center gap-3">
            <PersonAvatar name={c.full_name || c.email} src={c.profile_image} />
            <div className="min-w-0">
              <Link to={`/admin/customers/${c.id}`} onClick={(e) => e.stopPropagation()} className="flex items-center gap-1 font-semibold hover:text-primary">
                <span className="truncate">{c.full_name || "No name"}</span>
                {c.is_verified && <BadgeCheck className="size-3.5 shrink-0 text-primary" aria-label="Email verified" />}
              </Link>
              <p className="truncate text-xs text-muted-foreground">{c.email}</p>
            </div>
          </div>
        )
      },
    }),
    col.accessor("state", {
      header: "Account",
      enableSorting: false,
      meta: { label: "Account" },
      cell: ({ getValue }) => <AccountStatePill state={getValue()} />,
    }),
    col.accessor("order_count", {
      header: "Orders",
      meta: { label: "Orders", className: "text-right" },
      cell: ({ getValue }) => <span className={cn("block text-right tabular-nums", getValue() === 0 && "text-muted-foreground")}>{getValue()}</span>,
    }),
    col.accessor("total_spent", {
      header: "Spent",
      meta: { label: "Spent", className: "text-right", exportValue: (c) => c.total_spent },
      cell: ({ getValue }) => {
        const v = Number(getValue())
        return <span className={cn("block text-right font-semibold tabular-nums", v === 0 && "font-normal text-muted-foreground")}>{formatPrice(v)}</span>
      },
    }),
    col.accessor("last_order_at", {
      header: "Last order",
      meta: { label: "Last order", exportValue: (c) => c.last_order_at ?? "" },
      cell: ({ getValue }) => <span className="whitespace-nowrap text-muted-foreground tabular-nums">{fmtDate(getValue()) ?? "–"}</span>,
    }),
    col.accessor("newsletter", {
      header: "Newsletter",
      enableSorting: false,
      meta: { label: "Newsletter", exportValue: (c) => c.newsletter ?? "not signed up" },
      cell: ({ getValue }) => <NewsletterText status={getValue()} />,
    }),
    col.accessor("joined_at", {
      id: "created_at",
      header: "Joined",
      meta: { label: "Joined", exportValue: (c) => c.joined_at },
      cell: ({ getValue }) => <span className="whitespace-nowrap text-muted-foreground tabular-nums">{fmtDate(getValue())}</span>,
    }),
  ]

  return (
    <>
      <AdminPageHeader title="Customers" description="Everyone with a store account. Open a customer to see their orders, bids and account history." />

      <StatusTabs label="Account state" tabs={VIEWS} value={state} onChange={(key) => params.setFilter("state", key || null)} />

      <DataTable
        id="customers"
        columns={columns}
        rows={result.data?.data}
        count={result.data?.count ?? 0}
        loading={result.isPending}
        fetching={result.isFetching}
        error={result.error}
        onRetry={() => void result.refetch()}
        params={params}
        getRowId={(c) => String(c.id)}
        searchPlaceholder="Search name, email or phone"
        filters={<CustomerFilters params={params} />}
        onRowClick={(c) => navigate(`/admin/customers/${c.id}`)}
        tabFilter="state"
        mobileCard={(c) => (
          <div className="flex items-center gap-3">
            <PersonAvatar name={c.full_name || c.email} src={c.profile_image} />
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1 font-semibold">
                <span className="truncate">{c.full_name || "No name"}</span>
                {c.is_verified && <BadgeCheck className="size-3.5 shrink-0 text-primary" aria-label="Email verified" />}
              </p>
              <p className="truncate text-sm text-muted-foreground">{c.email}</p>
              <p className="mt-1 text-sm tabular-nums">
                {c.order_count === 0 ? <span className="text-muted-foreground">No orders yet</span> : `${c.order_count} ${c.order_count === 1 ? "order" : "orders"} · ${formatPrice(Number(c.total_spent))} spent`}
              </p>
              {c.state !== "Active" && (
                <div className="mt-1.5">
                  <AccountStatePill state={c.state} />
                </div>
              )}
            </div>
            <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
          </div>
        )}
        exportRows={async () => (await listCustomers({ ...params.query, limit: 1000, offset: 0 })).data}
        empty={{
          icon: <Users className="size-6" aria-hidden />,
          title: "No customers here",
          text: "People show up as soon as they create an account on the store.",
        }}
      />
    </>
  )
}

function CustomerFilters({ params }: { params: TableParams }) {
  const f = params.filters
  const more = ["has_orders", "date_from", "date_to"].filter((k) => f[k]).length
  return (
    <>
      <select value={f.newsletter ?? ""} onChange={(e) => params.setFilter("newsletter", e.target.value || null)} aria-label="Newsletter" className={selectClass}>
        <option value="">Any newsletter status</option>
        <option value="confirmed">Subscribed</option>
        <option value="pending">Awaiting confirmation</option>
        <option value="unsubscribed">Unsubscribed</option>
        <option value="none">Never signed up</option>
      </select>
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" className="h-10 rounded-xl bg-card">
            <Settings2 data-icon="inline-start" /> More filters
            {more > 0 && <span className="ml-1 grid size-5 place-items-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">{more}</span>}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-80 space-y-3 rounded-2xl">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-muted-foreground">Orders</span>
            <select value={f.has_orders ?? ""} onChange={(e) => params.setFilter("has_orders", e.target.value || null)} className={cn(selectClass, "w-full")}>
              <option value="">Anyone</option>
              <option value="true">Has ordered</option>
              <option value="false">Never ordered</option>
            </select>
          </label>
          <div>
            <span className="mb-1.5 block text-xs font-semibold text-muted-foreground">Joined between</span>
            <div className="flex items-center gap-2">
              <input type="date" value={f.date_from ?? ""} max={f.date_to || undefined} onChange={(e) => params.setFilter("date_from", e.target.value || null)} aria-label="Joined from" className={cn(selectClass, "min-w-0 flex-1")} />
              <span className="text-muted-foreground" aria-hidden>
                –
              </span>
              <input type="date" value={f.date_to ?? ""} min={f.date_from || undefined} onChange={(e) => params.setFilter("date_to", e.target.value || null)} aria-label="Joined to" className={cn(selectClass, "min-w-0 flex-1")} />
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </>
  )
}
