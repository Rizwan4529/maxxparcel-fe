import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { ArrowRight, ChevronDown, ChevronRight, Printer, Receipt, Settings2, Truck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { AdminPageHeader } from "@/components/admin/AdminPage"
import { ConfirmDialog } from "@/components/admin/ConfirmDialog"
import { DataTable } from "@/components/admin/DataTable"
import { StatusTabs } from "@/components/admin/StatusTabs"
import { ContentsTag, OrderStatusPill, PaymentText } from "@/components/admin/orders/OrderPills"
import { useTableParams, type TableParams } from "@/hooks/admin/use-table-params"
import { usePageMeta } from "@/hooks/use-page-meta"
import { ORDERS_KEY, ORDER_STATUSES, TRACKING_LABELS, bulkStatus, getStoreConfig, listOrders, orderStatusText, type OrderRow, type OrderStatus } from "@/lib/admin/orders"
import { G } from "@/lib/admin/guide-targets"
import { nextStep } from "@/lib/admin/next-step"
import { P } from "@/lib/admin/permissions"
import { useAdminMutation } from "@/lib/admin/query"
import { adminColumnHelper } from "@/lib/admin/table"
import { formatPrice, parseApiDate } from "@/lib/format"
import { useCan } from "@/stores/admin-auth"
import { cn } from "@/lib/utils"

const col = adminColumnHelper<OrderRow>()
const selectClass = "h-10 rounded-xl border bg-card px-3 text-sm"
const dateFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" })
const timeFmt = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" })

const VIEWS: { key: string; label: string; status?: OrderStatus }[] = [
  { key: "", label: "All" },
  { key: "Pending", label: "Not paid yet", status: "Pending" },
  { key: "Processing", label: "To do", status: "Processing" },
  { key: "Shipped", label: "Shipped", status: "Shipped" },
  { key: "Delivered", label: "Delivered", status: "Delivered" },
  { key: "Cancelled", label: "Cancelled", status: "Cancelled" },
  { key: "Returned", label: "Returned", status: "Returned" },
]

/** Orders: every sale and auction order, with payment, fulfilment and shipping at a glance. */
export default function OrdersPage() {
  usePageMeta({ title: "Orders", noindex: true })
  const params = useTableParams({ defaultSort: "-created_at" })
  const navigate = useNavigate()
  const canEdit = useCan(P.updateOrder)
  const canShip = useCan(P.shippingLabel)
  const [bulk, setBulk] = useState<{ rows: OrderRow[]; status: OrderStatus; clear: () => void } | null>(null)

  const result = useQuery({ queryKey: [...ORDERS_KEY, params.query], queryFn: ({ signal }) => listOrders(params.query, signal), placeholderData: keepPreviousData })
  const setStatus = useAdminMutation(({ ids, status }: { ids: number[]; status: OrderStatus }) => bulkStatus(ids, status), { invalidate: [ORDERS_KEY] })

  const columns = [
    col.accessor("order_number", {
      header: "Order",
      meta: { label: "Order", exportValue: (o) => o.order_number },
      cell: ({ row }) => {
        const o = row.original
        const at = parseApiDate(o.created_at)
        return (
          <div className="whitespace-nowrap">
            <Link to={`/admin/orders/${o.id}`} onClick={(e) => e.stopPropagation()} className="font-semibold tabular-nums hover:text-primary">
              {o.order_number}
            </Link>
            <p className="text-xs text-muted-foreground tabular-nums">
              {dateFmt.format(at)} · {timeFmt.format(at)}
            </p>
          </div>
        )
      },
    }),
    col.accessor((o) => o.customer?.name ?? "", {
      id: "customer",
      header: "Customer",
      enableSorting: false,
      meta: { label: "Customer", exportValue: (o) => (o.customer ? `${o.customer.name} <${o.customer.email}>` : "") },
      cell: ({ row }) => {
        const c = row.original.customer
        if (!c) return <span className="text-muted-foreground">Guest</span>
        return (
          <div className="max-w-48 min-w-0">
            <p className="truncate font-medium">{c.name}</p>
            <p className="truncate text-xs text-muted-foreground">{c.email}</p>
          </div>
        )
      },
    }),
    col.accessor("item_count", {
      header: "Items",
      enableSorting: false,
      meta: { label: "Items", exportValue: (o) => o.items.map((i) => `${i.quantity} × ${i.title}`).join("; ") },
      cell: ({ row }) => <ItemStack order={row.original} />,
    }),
    col.accessor("type", {
      header: "Type",
      enableSorting: false,
      meta: { label: "Type", exportValue: (o) => `${o.type} · ${o.contents}` },
      cell: ({ row }) => (
        <div className="flex flex-col items-start gap-1">
          <span className="text-sm">{row.original.type}</span>
          <ContentsTag contents={row.original.contents} />
        </div>
      ),
    }),
    col.accessor("total_amount", {
      header: "Total",
      meta: { label: "Total", className: "text-right" },
      cell: ({ row }) => (
        <div className="text-right whitespace-nowrap">
          <p className="font-semibold tabular-nums">{formatPrice(Number(row.original.total_amount))}</p>
          <PaymentText state={row.original.payment_state} />
        </div>
      ),
    }),
    col.accessor("status", {
      header: "Status",
      meta: { label: "Status", exportValue: (o) => orderStatusText(o.status, o.status_label) },
      cell: ({ row }) => (
        <div className="flex flex-col items-start gap-1">
          <OrderStatusPill status={row.original.status} label={row.original.status_label} />
          {row.original.open_request && (
            <Link
              to={`/admin/requests?open=${row.original.open_request.id}`}
              onClick={(e) => e.stopPropagation()}
              className="text-xs font-medium whitespace-nowrap text-warning-ink hover:underline"
            >
              {row.original.open_request.type} requested
            </Link>
          )}
        </div>
      ),
    }),
    col.accessor((o) => o.label?.state ?? "", {
      id: "shipping",
      header: "Shipping",
      enableSorting: false,
      meta: {
        label: "Shipping",
        exportValue: (o) => (!o.label ? "Nothing to ship" : [o.label.state === "bought" ? "Label bought" : "No label", o.label.tracking_number, o.tracking_status].filter(Boolean).join(" · ")),
      },
      cell: ({ row }) => <ShippingCell order={row.original} />,
    }),
  ]

  const status = params.filters.status ?? ""

  return (
    <>
      <AdminPageHeader
        title="Orders"
        description="Open an order to see what to do next."
        actions={
          canShip ? (
            <Button asChild size="xl" variant="outline" className="max-md:hidden">
              <Link to="/admin/shipping-labels">
                <Printer data-icon="inline-start" /> Ship in bulk
              </Link>
            </Button>
          ) : null
        }
      />
      <StoreCharges />

      <StatusTabs label="Order status" tabs={VIEWS} value={status} onChange={(key) => params.setFilter("status", key || null)} />

      <DataTable
        id="orders"
        columns={columns}
        rows={result.data?.data}
        count={result.data?.count ?? 0}
        loading={result.isPending}
        fetching={result.isFetching}
        error={result.error}
        onRetry={() => void result.refetch()}
        params={params}
        getRowId={(o) => String(o.id)}
        searchPlaceholder="Search orders or customers"
        filters={<OrderFilters params={params} />}
        onRowClick={(o) => navigate(`/admin/orders/${o.id}`)}
        mobileCard={(o) => <OrderCard order={o} />}
        cardGuide={G.orderCard}
        tabFilter="status"
        exportRows={async () => (await listOrders({ ...params.query, limit: 1000, offset: 0 })).data}
        bulkActions={
          canEdit
            ? (selected, clear) => (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button size="sm" variant="outline" className="bg-card">
                      Set status <ChevronDown data-icon="inline-end" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start">
                    <DropdownMenuLabel className="text-xs text-muted-foreground">Move {selected.length === 1 ? "this order" : `${selected.length} orders`} to</DropdownMenuLabel>
                    {bulkStatuses(selected).map((s) => (
                      <DropdownMenuItem key={s} onSelect={() => setBulk({ rows: selected, status: s, clear })}>
                        <OrderStatusPill status={s} />
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              )
            : undefined
        }
        empty={{
          icon: <Receipt className="size-6" aria-hidden />,
          title: "No orders yet",
          text: "Orders from checkout and auction wins show up here as soon as they're placed.",
        }}
      />

      <ConfirmDialog
        open={bulk !== null}
        onOpenChange={(o) => !o && setBulk(null)}
        title={bulk ? `Mark ${bulk.rows.length === 1 ? bulk.rows[0].order_number : `${bulk.rows.length} orders`} as ${orderStatusText(bulk.status)}?` : ""}
        description={
          bulk?.status === "Cancelled"
            ? "These orders aren't paid, so no money goes back. If one of them can't be cancelled, none of them change and the message says why."
            : "Each customer gets the usual status email. If one of these orders can't move to this status, none of them change and the message says why."
        }
        confirmLabel={bulk ? `Mark as ${orderStatusText(bulk.status)}` : "Update"}
        destructive={bulk?.status === "Cancelled"}
        onConfirm={() =>
          setStatus.mutateAsync({ ids: bulk?.rows.map((o) => o.id) ?? [], status: bulk!.status }).then(() => {
            bulk?.clear()
          })
        }
      />
    </>
  )
}

/** The server refuses Returned (a refunded return sets it) and cancelling paid orders (that needs a refund) */
const bulkStatuses = (rows: OrderRow[]) =>
  ORDER_STATUSES.filter((s) => s !== "Pending" && s !== "Returned" && !(s === "Cancelled" && rows.some((o) => o.payment_state !== "Unpaid")))

function OrderCard({ order: o }: { order: OrderRow }) {
  const canEdit = useCan(P.updateOrder)
  const first = o.items[0]
  const step = nextStep(
    { ...o, request: o.open_request, hasLabel: o.label?.state === "bought", tracking_number: o.label?.tracking_number ?? null },
    { canEdit, canLabel: false, labelsReady: false },
  )
  return (
    <div className="space-y-3">
      <div className="flex items-start gap-3">
        <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl border bg-muted">
          {first?.thumbnail ? <img src={first.thumbnail} alt="" className="size-full object-cover" loading="lazy" /> : <Receipt className="size-5 text-muted-foreground" aria-hidden />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <p className="truncate font-semibold">{o.customer?.name ?? "Guest"}</p>
            <p className="font-price">{formatPrice(Number(o.total_amount))}</p>
          </div>
          <p className="truncate text-sm">
            {first ? first.title : "No items"}
            {o.item_count > 1 && <span className="text-muted-foreground"> and {o.item_count - 1} more</span>}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
            <Link to={`/admin/orders/${o.id}`} onClick={(e) => e.stopPropagation()}>
              {o.order_number}
            </Link>{" "}
            · {dateFmt.format(parseApiDate(o.created_at))}
          </p>
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 border-t pt-3">
        <OrderStatusPill status={o.status} label={o.status_label} />
        <span className={cn("flex min-w-0 items-center gap-1 text-right text-sm", step.tone === "do" ? "font-semibold text-primary" : "text-muted-foreground")}>
          <span className="truncate">{step.short}</span>
          <ChevronRight className="size-4 shrink-0" aria-hidden />
        </span>
      </div>
    </div>
  )
}

function ItemStack({ order }: { order: OrderRow }) {
  const first = order.items[0]
  return (
    <div className="flex min-w-52 items-center gap-3">
      <div className="flex shrink-0 -space-x-3">
        {order.items.slice(0, 3).map((item, i) => (
          <span key={i} className="grid size-10 place-items-center overflow-hidden rounded-lg border-2 border-card bg-muted" style={{ zIndex: 3 - i }}>
            {item.thumbnail ? <img src={item.thumbnail} alt="" className="size-full object-cover" loading="lazy" /> : <Receipt className="size-4 text-muted-foreground" aria-hidden />}
          </span>
        ))}
      </div>
      <div className="min-w-0">
        <p className="line-clamp-1 text-sm">{first ? first.title : "No items"}</p>
        <p className="text-xs text-muted-foreground">
          {order.item_count} {order.item_count === 1 ? "item" : "items"}
          {first && first.quantity > 1 && ` · ${first.quantity} of the first`}
        </p>
      </div>
    </div>
  )
}

function ShippingCell({ order }: { order: OrderRow }) {
  if (!order.label) return <span className="text-xs text-muted-foreground">Nothing to ship</span>
  const bought = order.label.state === "bought"
  const tracking = order.tracking_status ? TRACKING_LABELS[order.tracking_status] ?? order.tracking_status : null
  return (
    <div className="min-w-28 text-xs">
      <p className={cn("inline-flex items-center gap-1 font-semibold", bought ? "text-success-ink" : "text-muted-foreground")}>
        <Truck className="size-3.5" aria-hidden />
        {bought ? "Label bought" : order.label.state === "voided" ? "Label voided" : order.label.tracking_number ? "Tracking added" : "No label"}
      </p>
      {tracking && <p className="text-muted-foreground">{tracking}</p>}
    </div>
  )
}

function OrderFilters({ params }: { params: TableParams }) {
  const f = params.filters
  const more = ["contents", "payment", "has_label", "date_from", "date_to"].filter((k) => f[k]).length
  return (
    <>
      <select value={f.type ?? ""} onChange={(e) => params.setFilter("type", e.target.value || null)} aria-label="Order type" className={selectClass}>
        <option value="">Sales & auctions</option>
        <option value="Sale">Sales</option>
        <option value="Auction">Auction wins</option>
      </select>
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" className="h-10 rounded-xl bg-card">
            <Settings2 data-icon="inline-start" /> More filters
            {more > 0 && <span className="ml-1 grid size-5 place-items-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">{more}</span>}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-80 space-y-3 rounded-2xl">
          <Field label="Contents">
            <select value={f.contents ?? ""} onChange={(e) => params.setFilter("contents", e.target.value || null)} className={cn(selectClass, "w-full")}>
              <option value="">Anything</option>
              <option value="physical">Physical products only</option>
              <option value="services">Services only</option>
              <option value="mixed">Physical and services</option>
              <option value="shippable">Anything to ship</option>
            </select>
          </Field>
          <Field label="Payment">
            <select value={f.payment ?? ""} onChange={(e) => params.setFilter("payment", e.target.value || null)} className={cn(selectClass, "w-full")}>
              <option value="">Any payment</option>
              <option value="paid">Paid</option>
              <option value="unpaid">Unpaid</option>
              <option value="refunded">Refunded (fully or partly)</option>
            </select>
          </Field>
          <Field label="Shipping label">
            <select value={f.has_label ?? ""} onChange={(e) => params.setFilter("has_label", e.target.value || null)} className={cn(selectClass, "w-full")}>
              <option value="">Either</option>
              <option value="true">Label bought</option>
              <option value="false">No label yet</option>
            </select>
          </Field>
          <Field label="Placed between">
            <div className="flex items-center gap-2">
              <input type="date" value={f.date_from ?? ""} max={f.date_to || undefined} onChange={(e) => params.setFilter("date_from", e.target.value || null)} aria-label="From date" className={cn(selectClass, "min-w-0 flex-1")} />
              <span className="text-muted-foreground" aria-hidden>
                –
              </span>
              <input type="date" value={f.date_to ?? ""} min={f.date_from || undefined} onChange={(e) => params.setFilter("date_to", e.target.value || null)} aria-label="To date" className={cn(selectClass, "min-w-0 flex-1")} />
            </div>
          </Field>
        </PopoverContent>
      </Popover>
    </>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold text-muted-foreground">{label}</span>
      {children}
    </label>
  )
}

/** What checkout charges on top of the items (set in Settings). */
function StoreCharges() {
  const config = useQuery({ queryKey: ["admin", "store-config"], queryFn: ({ signal }) => getStoreConfig(signal), staleTime: 5 * 60_000 })
  const canSettings = useCan(P.readBusiness)
  const c = config.data
  if (!c) return null
  const items = [
    ["Standard shipping", formatPrice(Number(c.standard_shipping_fee))],
    ["Express", formatPrice(Number(c.express_shipping_fee))],
    ["Free shipping over", Number(c.free_shipping_threshold) > 0 ? formatPrice(Number(c.free_shipping_threshold)) : "Off"],
    ["Sales tax", `${Number(c.tax_rate)}%`],
    ["Returns window", `${c.return_days} days`],
  ]
  return (
    <section aria-label="Store charges" className="mb-5 hidden md:flex flex-wrap items-center gap-x-6 gap-y-2 rounded-2xl border bg-card px-4 py-3 text-sm shadow-soft">
      <h2 className="font-heading text-sm font-bold">Store charges</h2>
      <dl className="flex flex-wrap gap-x-5 gap-y-1">
        {items.map(([k, v]) => (
          <div key={k} className="flex items-baseline gap-1.5">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="font-semibold tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      {canSettings && (
        <Link to="/admin/settings" className="ml-auto inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
          Change in Settings <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      )}
    </section>
  )
}
