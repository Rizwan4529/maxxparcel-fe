import { useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { Check, ChevronRight, ExternalLink, ImageIcon, Loader2, PackageOpen, RotateCcw, Store, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { AdminPageHeader } from "@/components/admin/AdminPage"
import { ConfirmDialog } from "@/components/admin/ConfirmDialog"
import { DataTable } from "@/components/admin/DataTable"
import { DetailSheet } from "@/components/admin/DetailSheet"
import { RequestStatusPill } from "@/components/admin/orders/OrderPills"
import { useTableParams } from "@/hooks/admin/use-table-params"
import { usePageMeta } from "@/hooks/use-page-meta"
import {
  ORDERS_KEY,
  REQUESTS_KEY,
  actOnRequest,
  getRequest,
  getRequestCounts,
  listRequests,
  listReturned,
  relistReturned,
  type Fault,
  type OrderRequestRow,
  type RequestAction,
  type RequestCounts,
  type RequestTab,
  type ReturnedProduct,
} from "@/lib/admin/orders"
import { P } from "@/lib/admin/permissions"
import { runForEach, useAdminMutation } from "@/lib/admin/query"
import { adminColumnHelper } from "@/lib/admin/table"
import { formatPrice, parseApiDate } from "@/lib/format"
import { useCan } from "@/stores/admin-auth"
import { cn } from "@/lib/utils"
import { G } from "@/lib/admin/guide-targets"
import { StatusTabs } from "@/components/admin/StatusTabs"

const col = adminColumnHelper<OrderRequestRow>()
const retCol = adminColumnHelper<ReturnedProduct>()
const dateFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" })
const fullFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })
const fmt = (v: string | null | undefined) => (v ? fullFmt.format(parseApiDate(v)) : "")
const money = (v: string | number | null | undefined) => formatPrice(Number(v ?? 0))
const selectClass = "h-10 rounded-xl border bg-card px-3 text-sm"

type Tab = RequestTab | "returned"
const TABS: { key: Tab; label: string; count: keyof RequestCounts; urgent?: boolean }[] = [
  { key: "pending", label: "To decide", count: "pending", urgent: true },
  { key: "awaiting_return", label: "Awaiting return", count: "awaiting_return" },
  { key: "overdue", label: "Overdue", count: "overdue", urgent: true },
  { key: "postage_due", label: "Postage to repay", count: "postage_due", urgent: true },
  { key: "refunded", label: "Refunded", count: "refunded" },
  { key: "declined", label: "Declined", count: "declined" },
  { key: "returned", label: "Returned products", count: "returned_coins" },
]

/** Returns & cancellations: customers' requests by stage, each decided from a side panel. */
export default function RequestsPage() {
  usePageMeta({ title: "Returns & cancellations", noindex: true })
  const params = useTableParams({ defaultSort: "-created_at" })
  const tab = (params.filters.tab ?? "pending") as Tab
  const [search, setSearch] = useSearchParams()
  const openId = search.get("open")
  const setOpen = (id: string | null) =>
    setSearch(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (id) next.set("open", id)
        else next.delete("open")
        return next
      },
      { replace: true },
    )
  const counts = useQuery({ queryKey: [...REQUESTS_KEY, "counts"], queryFn: ({ signal }) => getRequestCounts(signal) })
  const query = { ...params.query, tab }

  return (
    <>
      <AdminPageHeader title="Returns & cancellations" description="Decide what customers asked for, refund returns once they're back, and put returned products on sale again." />
      <StatusTabs
        label="Request stages"
        tabs={TABS.map(({ key, label, count, urgent }) => ({ key, label, urgent, count: counts.data?.[count] || undefined }))}
        value={tab}
        onChange={(key) => params.setFilter("tab", key === "pending" ? null : key)}
      />
      {tab === "returned" ? <ReturnedProducts params={params} /> : <RequestTable params={params} query={query} tab={tab} onOpen={(id) => setOpen(String(id))} />}
      <RequestSheet id={openId} onClose={() => setOpen(null)} />
    </>
  )
}

function RequestTable({ params, query, tab, onOpen }: { params: ReturnType<typeof useTableParams>; query: Record<string, string | number>; tab: RequestTab; onOpen: (id: number) => void }) {
  const result = useQuery({ queryKey: [...REQUESTS_KEY, query], queryFn: ({ signal }) => listRequests(query, signal), placeholderData: keepPreviousData })
  const columns = [
    col.accessor("order_number", {
      header: "Request",
      enableSorting: false,
      meta: { label: "Request", exportValue: (r) => `${r.type} · ${r.order_number}` },
      cell: ({ row }) => (
        <div className="whitespace-nowrap">
          <p className="font-semibold">{row.original.type}</p>
          <p className="text-xs text-muted-foreground tabular-nums">
            {row.original.order_number} · {row.original.order_type}
          </p>
        </div>
      ),
    }),
    col.accessor((r) => r.customer.full_name, {
      id: "customer",
      header: "Customer",
      enableSorting: false,
      meta: { label: "Customer", exportValue: (r) => `${r.customer.full_name} <${r.customer.email}>` },
      cell: ({ row }) => (
        <div className="max-w-48 min-w-0">
          <p className="truncate font-medium">{row.original.customer.full_name}</p>
          <p className="truncate text-xs text-muted-foreground">{row.original.customer.email}</p>
        </div>
      ),
    }),
    col.accessor("reason_label", {
      header: "Reason",
      enableSorting: false,
      meta: { label: "Reason" },
      cell: ({ row }) => (
        <div className="max-w-64 min-w-40">
          <p className="text-sm">{row.original.reason_label}</p>
          {row.original.message && <p className="line-clamp-1 text-xs text-muted-foreground">“{row.original.message}”</p>}
        </div>
      ),
    }),
    col.accessor("order_total", {
      header: "Amount",
      enableSorting: false,
      meta: { label: "Amount", className: "text-right", exportValue: (r) => r.refund_amount ?? r.order_total },
      cell: ({ row }) => (
        <div className="text-right whitespace-nowrap tabular-nums">
          {row.original.refund_amount ? (
            <>
              <p className="font-semibold text-success-ink">−{money(row.original.refund_amount)}</p>
              <p className="text-xs text-muted-foreground">of {money(row.original.order_total)}</p>
            </>
          ) : (
            <p className="font-semibold">{money(row.original.order_total)}</p>
          )}
        </div>
      ),
    }),
    col.accessor("status", {
      header: "Status",
      enableSorting: false,
      meta: { label: "Status" },
      cell: ({ row }) => (
        <div className="flex flex-col items-start gap-1">
          <RequestStatusPill status={row.original.status} overdue={row.original.overdue} />
          {row.original.return_deadline && row.original.status === "Approved" && (
            <span className="text-xs text-muted-foreground">due {dateFmt.format(parseApiDate(row.original.return_deadline))}</span>
          )}
        </div>
      ),
    }),
    col.accessor("created_at", {
      header: "Asked",
      meta: { label: "Asked" },
      cell: ({ getValue }) => <span className="text-sm whitespace-nowrap text-muted-foreground tabular-nums">{dateFmt.format(parseApiDate(getValue()))}</span>,
    }),
  ]
  const empty: Record<RequestTab, string> = {
    pending: "Nothing to decide. New cancellation and return requests land here.",
    awaiting_return: "No approved returns are on their way back.",
    overdue: "No returns are past their deadline.",
    postage_due: "No return postage is waiting to be paid back.",
    refunded: "No refunds yet.",
    declined: "Nothing declined or closed.",
  }
  return (
    <DataTable
      id="order-requests"
      columns={columns}
      rows={result.data?.data}
      count={result.data?.count ?? 0}
      loading={result.isPending}
      fetching={result.isFetching}
      error={result.error}
      onRetry={() => void result.refetch()}
      params={params}
      getRowId={(r) => String(r.id)}
      searchPlaceholder="Search order number or customer"
      onRowClick={(r) => onOpen(r.id)}
      mobileCard={(r) => <RequestCard r={r} />}
      cardGuide={G.requestCard}
      tabFilter="tab"
      exportRows={async () => (await listRequests({ ...query, limit: 1000, offset: 0 })).data}
      filters={
        <select value={params.filters.type ?? ""} onChange={(e) => params.setFilter("type", e.target.value || null)} aria-label="Request type" className={selectClass}>
          <option value="">Returns & cancellations</option>
          <option value="Return">Returns</option>
          <option value="Cancellation">Cancellations</option>
        </select>
      }
      empty={{ icon: <RotateCcw className="size-6" aria-hidden />, title: "All clear", text: empty[tab] }}
    />
  )
}

function RequestCard({ r }: { r: OrderRequestRow }) {
  return (
    <div className="space-y-3">
      <div>
        <div className="flex items-baseline justify-between gap-2">
          <p className="font-semibold">{r.type}</p>
          <p className="font-price">{r.refund_amount ? <span className="text-success-ink">−{money(r.refund_amount)}</span> : money(r.order_total)}</p>
        </div>
        <p className="truncate text-sm">
          {r.customer.full_name} <span className="text-muted-foreground tabular-nums">· {r.order_number}</span>
        </p>
        <p className="mt-1 text-sm text-muted-foreground">{r.reason_label}</p>
      </div>
      <div className="flex items-center justify-between gap-3 border-t pt-3">
        <RequestStatusPill status={r.status} overdue={r.overdue} />
        <span className={cn("flex items-center gap-1 text-sm", r.status === "Pending" ? "font-semibold text-primary" : "text-muted-foreground")}>
          {r.status === "Pending" ? "Decide" : r.return_deadline && r.status === "Approved" ? `Due ${dateFmt.format(parseApiDate(r.return_deadline))}` : dateFmt.format(parseApiDate(r.created_at))}
          <ChevronRight className="size-4" aria-hidden />
        </span>
      </div>
    </div>
  )
}

function ReturnedProducts({ params }: { params: ReturnType<typeof useTableParams> }) {
  const canEdit = useCan(P.updateOrder)
  const query = { limit: params.query.limit, offset: params.query.offset }
  const result = useQuery({ queryKey: [...REQUESTS_KEY, "returned", query], queryFn: ({ signal }) => listReturned(query, signal), placeholderData: keepPreviousData })
  const relist = useAdminMutation((id: number) => relistReturned(id), { invalidate: [REQUESTS_KEY] })
  const relistAll = useAdminMutation((ids: number[]) => runForEach(ids, relistReturned, (n) => `${n} ${n === 1 ? "product is" : "products are"} back on sale`), { invalidate: [REQUESTS_KEY] })
  const columns = [
    retCol.accessor("title", {
      header: "Product",
      enableSorting: false,
      meta: { label: "Product" },
      cell: ({ row }) => (
        <div className="flex min-w-56 items-center gap-3">
          <span className="size-11 shrink-0 overflow-hidden rounded-lg border bg-muted">
            {row.original.front_image && <img src={row.original.front_image} alt="" className="size-full object-cover" loading="lazy" />}
          </span>
          <Link to={`/admin/products/${row.original.id}`} className="line-clamp-2 font-medium hover:text-primary">
            {row.original.title}
          </Link>
        </div>
      ),
    }),
    retCol.accessor((p) => p.request?.order_number ?? "", {
      id: "request",
      header: "Came back from",
      enableSorting: false,
      meta: { label: "Came back from" },
      cell: ({ row }) => {
        const r = row.original.request
        if (!r) return <span className="text-muted-foreground">—</span>
        return (
          <div className="text-sm">
            <p>
              {r.order_number} · {r.customer}
            </p>
            <p className="text-xs text-muted-foreground">
              {r.reason_label}
              {r.fault && ` · ${r.fault === "Store" ? "our fault" : "customer's choice"}`}
            </p>
          </div>
        )
      },
    }),
    retCol.accessor("starting_price", {
      header: "Price",
      enableSorting: false,
      meta: { label: "Price", className: "text-right" },
      cell: ({ getValue }) => <span className="block text-right tabular-nums">{money(getValue())}</span>,
    }),
    retCol.display({
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      meta: { noExport: true, className: "text-right" },
      cell: ({ row }) =>
        canEdit ? (
          <Button size="sm" variant="outline" disabled={relist.isPending} onClick={() => relist.mutate(row.original.id)}>
            <Store data-icon="inline-start" /> Put back on sale
          </Button>
        ) : null,
    }),
  ]
  return (
    <DataTable
      id="returned-products"
      bulkActions={
        canEdit
          ? (selected, clear) => (
              <Button size="sm" variant="outline" className="bg-card" disabled={relistAll.isPending} onClick={() => relistAll.mutate(selected.map((p) => p.id), { onSuccess: clear })}>
                <Store data-icon="inline-start" /> Put back on sale
              </Button>
            )
          : undefined
      }
      columns={columns}
      rows={result.data?.data}
      count={result.data?.count ?? 0}
      loading={result.isPending}
      fetching={result.isFetching}
      error={result.error}
      onRetry={() => void result.refetch()}
      params={params}
      getRowId={(p) => String(p.id)}
      tabFilter="tab"
      mobileCard={(p) => (
        <div className="space-y-3">
          <div className="flex items-start gap-3">
            <span className="size-14 shrink-0 overflow-hidden rounded-xl border bg-muted">{p.front_image && <img src={p.front_image} alt="" className="size-full object-cover" loading="lazy" />}</span>
            <div className="min-w-0 flex-1">
              <Link to={`/admin/products/${p.id}`} className="line-clamp-2 leading-snug font-semibold">
                {p.title}
              </Link>
              <p className="font-price">{money(p.starting_price)}</p>
              {p.request && (
                <p className="text-xs text-muted-foreground">
                  Came back from {p.request.customer}: {p.request.reason_label}
                </p>
              )}
            </div>
          </div>
          {canEdit && (
            <Button size="xl" variant="outline" className="w-full" disabled={relist.isPending} onClick={() => relist.mutate(p.id)}>
              <Store data-icon="inline-start" /> Put back on sale
            </Button>
          )}
        </div>
      )}
      empty={{ icon: <PackageOpen className="size-6" aria-hidden />, title: "Nothing waiting", text: "Products from refunded returns wait here until you check them and put them back on sale." }}
    />
  )
}

function RequestSheet({ id, onClose }: { id: string | null; onClose: () => void }) {
  const request = useQuery({ queryKey: [...REQUESTS_KEY, "detail", id], queryFn: ({ signal }) => getRequest(id!, signal), enabled: Boolean(id) })
  const r = request.data
  return (
    <DetailSheet open={Boolean(id)} onOpenChange={(o) => !o && onClose()} title={r ? `${r.type} · ${r.order_number}` : "Request"} description={r ? `Asked ${fmt(r.created_at)}` : undefined} wide>
      {request.isPending || !r ? (
        <Loader2 className="size-5 animate-spin text-muted-foreground" aria-label="Loading" />
      ) : (
        <RequestDetail r={r} onDone={onClose} />
      )}
    </DetailSheet>
  )
}

function RequestDetail({ r, onDone }: { r: OrderRequestRow; onDone: () => void }) {
  const canEdit = useCan(P.updateOrder)
  const images = r.images.map((i) => (typeof i === "string" ? i : i.image))
  const decider = typeof r.decided_by === "string" ? r.decided_by : r.decided_by?.full_name
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <RequestStatusPill status={r.status} overdue={r.overdue} />
        {r.fault && <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold">{r.fault === "Store" ? "Our fault" : "Customer's choice"}</span>}
        {r.created_by_store && <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold">Cancelled by the store</span>}
        <Link to={`/admin/orders/${r.order}`} className="ml-auto inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
          Open order <ExternalLink className="size-3.5" aria-hidden />
        </Link>
      </div>

      <section>
        <h3 className="mb-2 text-xs font-semibold text-muted-foreground uppercase">What the customer said</h3>
        <div className="rounded-2xl bg-muted/50 p-4">
          <p className="font-semibold">{r.reason_label}</p>
          {r.message ? <p className="mt-1 text-sm whitespace-pre-wrap">{r.message}</p> : <p className="mt-1 text-sm text-muted-foreground">No message.</p>}
          {images.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {images.map((src, i) => (
                <a key={src} href={src} target="_blank" rel="noreferrer" className="block size-20 overflow-hidden rounded-xl border bg-card" aria-label={`Photo ${i + 1} (opens full size)`}>
                  <img src={src} alt="" className="size-full object-cover" />
                </a>
              ))}
            </div>
          )}
          {!images.length && r.type === "Return" && (
            <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <ImageIcon className="size-3.5" aria-hidden /> No photos attached
            </p>
          )}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          {r.customer.full_name} · {r.customer.email} · {r.customer_history.paid_orders} paid {r.customer_history.paid_orders === 1 ? "order" : "orders"},{" "}
          {r.customer_history.requests} {r.customer_history.requests === 1 ? "request" : "requests"} ({r.customer_history.refunded_requests} refunded)
        </p>
      </section>

      <section>
        <h3 className="mb-2 text-xs font-semibold text-muted-foreground uppercase">Order</h3>
        <ul className="divide-y rounded-2xl border text-sm">
          {r.items.map((i) => (
            <li key={i.id} className="flex justify-between gap-3 px-4 py-2.5">
              <span className="min-w-0">{i.title}</span>
              <span className="tabular-nums">{money(i.unit_price)}</span>
            </li>
          ))}
          <li className="flex justify-between gap-3 bg-muted/40 px-4 py-2.5 font-semibold">
            <span>Paid {r.order_paid_at && <span className="font-normal text-muted-foreground">· {fmt(r.order_paid_at)}</span>}</span>
            <span className="tabular-nums">{money(r.order_total)}</span>
          </li>
        </ul>
        <p className="mt-2 text-xs text-muted-foreground">
          Order is {r.order_status}
          {r.order_delivered_at && `, delivered ${fmt(r.order_delivered_at)}`}
        </p>
      </section>

      {(r.return_deadline || r.return_tracking_number || r.received_at) && (
        <section>
          <h3 className="mb-2 text-xs font-semibold text-muted-foreground uppercase">Return</h3>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            {r.return_deadline && <Fact label="Send back by" value={fmt(r.return_deadline)} tone={r.overdue ? "text-error" : undefined} />}
            {r.return_tracking_number && <Fact label="Return tracking" value={r.return_tracking_number} mono />}
            {r.return_shipped_at && <Fact label="Sent back" value={fmt(r.return_shipped_at)} />}
            {r.return_postage_claimed && <Fact label="Postage claimed" value={money(r.return_postage_claimed)} />}
            {r.received_at && <Fact label="Received" value={fmt(r.received_at)} />}
          </dl>
        </section>
      )}

      {(r.refund_amount || r.rejection_reason || r.admin_note) && (
        <section>
          <h3 className="mb-2 text-xs font-semibold text-muted-foreground uppercase">Decision</h3>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            {r.refund_amount && <Fact label="Refunded" value={`${money(r.refund_amount)}${r.refunded_at ? ` · ${fmt(r.refunded_at)}` : ""}`} tone="text-success-ink" />}
            {r.postage_reimbursement && <Fact label="Postage to repay" value={`${money(r.postage_reimbursement)}${r.postage_reimbursed_at ? " · repaid" : " · not yet"}`} />}
            {decider && <Fact label="Decided by" value={`${decider}${r.decided_at ? ` · ${fmt(r.decided_at)}` : ""}`} />}
            {r.rejection_reason && <Fact label="Reason given" value={r.rejection_reason} wide />}
            {r.admin_note && <Fact label="Staff note" value={r.admin_note} wide />}
          </dl>
        </section>
      )}

      {canEdit && <Decide r={r} onDone={onDone} />}
    </div>
  )
}

function Fact({ label, value, tone, mono, wide }: { label: string; value: string; tone?: string; mono?: boolean; wide?: boolean }) {
  return (
    <div className={cn(wide && "col-span-2")}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={cn("mt-0.5 font-medium", tone, mono && "font-mono text-xs")}>{value}</dd>
    </div>
  )
}

/** The actions for the request's stage. */
function Decide({ r, onDone }: { r: OrderRequestRow; onDone: () => void }) {
  const [fault, setFault] = useState<Fault>(r.fault ?? "Store")
  const [amount, setAmount] = useState("")
  const [postage, setPostage] = useState(r.return_postage_claimed ?? "")
  const [reason, setReason] = useState("")
  const [note, setNote] = useState("")
  const [confirm, setConfirm] = useState<RequestAction | null>(null)
  const act = useAdminMutation(
    (action: RequestAction) =>
      actOnRequest(r.id, {
        action,
        fault,
        refund_amount: amount.trim() || null,
        postage_reimbursement: postage === "" ? null : String(postage),
        reason: reason.trim(),
        admin_note: note.trim(),
      }),
    { invalidate: [REQUESTS_KEY, ORDERS_KEY], onSuccess: onDone },
  )
  const quote = r.quotes[fault]
  const isReturn = r.type === "Return"

  if (r.status === "Refunded" && r.postage_reimbursement && !r.postage_reimbursed_at)
    return (
      <Panel title="Return postage">
        <p className="text-sm text-muted-foreground">Pay the customer back {money(r.postage_reimbursement)} for the return postage (outside Stripe), then mark it here.</p>
        <Button size="lg" className="mt-3" disabled={act.isPending} onClick={() => act.mutate("postage_reimbursed")}>
          <Check data-icon="inline-start" /> Mark postage repaid
        </Button>
      </Panel>
    )
  if (r.status !== "Pending" && r.status !== "Approved") return null

  const pending = r.status === "Pending"
  return (
    <Panel title={pending ? "Decide" : "The return arrived?"}>
      {pending && (
        <fieldset className="mb-4" data-guide={G.requestFault}>
          <legend className="mb-1.5 text-xs font-semibold text-muted-foreground">Whose fault is it?</legend>
          <div className="grid grid-cols-2 gap-2">
            {(["Store", "Customer"] as const).map((f) => {
              const q = r.quotes[f]
              return (
                <label key={f} className={cn("cursor-pointer rounded-xl border px-3 py-2.5 text-sm", fault === f ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-muted/50")}>
                  <input type="radio" name="fault" className="sr-only" checked={fault === f} onChange={() => setFault(f)} />
                  <span className="block font-semibold">{f === "Store" ? "Ours" : "Customer's choice"}</span>
                  {q && <span className="text-xs text-muted-foreground tabular-nums">Refund {money(q.amount)}</span>}
                </label>
              )
            })}
          </div>
        </fieldset>
      )}
      {quote && (
        <dl className="mb-4 space-y-1 rounded-xl bg-muted/50 p-3 text-sm">
          <Line label="Items" value={money(quote.coin)} />
          {Number(quote.shipping) > 0 && <Line label="Shipping" value={money(quote.shipping)} />}
          {Number(quote.taxes) > 0 && <Line label="Tax" value={money(quote.taxes)} />}
          {Number(quote.shipping_kept) > 0 && <Line label="Shipping kept" value={`−${money(quote.shipping_kept)}`} />}
          {Number(quote.handling_fee) > 0 && <Line label="Handling fee" value={`−${money(quote.handling_fee)}`} />}
          <div className="flex justify-between border-t pt-1.5 font-semibold">
            <dt>Refund</dt>
            <dd className="tabular-nums">{money(quote.amount)}</dd>
          </div>
        </dl>
      )}
      {(!pending || !isReturn) && (
        <label className="mb-3 block">
          <span className="mb-1.5 block text-xs font-semibold text-muted-foreground">Refund a different amount (optional)</span>
          <span className="relative block">
            <span className="absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">$</span>
            <input
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              value={amount}
              placeholder={quote ? Number(quote.amount).toFixed(2) : ""}
              onChange={(e) => setAmount(e.target.value)}
              className="h-10 w-full rounded-xl border bg-card pr-3 pl-7 text-sm tabular-nums"
            />
          </span>
        </label>
      )}
      {!pending && r.fault === "Store" && (
        <label className="mb-3 block">
          <span className="mb-1.5 block text-xs font-semibold text-muted-foreground">Return postage to repay</span>
          <span className="relative block">
            <span className="absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">$</span>
            <input
              type="number"
              min="0"
              max="500"
              step="0.01"
              inputMode="decimal"
              value={postage}
              onChange={(e) => setPostage(e.target.value)}
              className="h-10 w-full rounded-xl border bg-card pr-3 pl-7 text-sm tabular-nums"
            />
          </span>
        </label>
      )}
      <label className="mb-3 block">
        <span className="mb-1.5 block text-xs font-semibold text-muted-foreground">Reason for the customer (sent if you decline)</span>
        <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} className="rounded-xl" />
      </label>
      <label className="mb-4 block">
        <span className="mb-1.5 block text-xs font-semibold text-muted-foreground">Staff note (only staff see it)</span>
        <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} className="rounded-xl" />
      </label>
      <div className="flex flex-wrap gap-2 max-sm:action-row">
        {pending ? (
          <>
            <Button size="lg" data-guide={G.requestApprove} disabled={act.isPending} onClick={() => setConfirm("approve")}>
              <Check data-icon="inline-start" /> {isReturn ? "Approve return" : "Approve and refund"}
            </Button>
            <Button size="lg" variant="outline" data-guide={G.requestDecline} className="text-error hover:text-error" disabled={act.isPending} onClick={() => setConfirm("reject")}>
              <X data-icon="inline-start" /> Decline
            </Button>
          </>
        ) : (
          <>
            <Button size="lg" data-guide={G.requestRefund} disabled={act.isPending} onClick={() => setConfirm("refund")}>
              <Check data-icon="inline-start" /> Received, refund it
            </Button>
            <Button size="lg" variant="outline" className="text-error hover:text-error" disabled={act.isPending || !reason.trim()} onClick={() => setConfirm("reject_return")}>
              Not as sent: decline
            </Button>
            {r.overdue && (
              <Button size="lg" variant="ghost" disabled={act.isPending} onClick={() => setConfirm("close")}>
                Close (never came back)
              </Button>
            )}
          </>
        )}
      </div>
      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(o) => !o && setConfirm(null)}
        destructive={confirm === "reject" || confirm === "reject_return" || confirm === "close"}
        title={
          confirm === "approve"
            ? isReturn
              ? "Approve this return?"
              : `Cancel the order and refund ${money(amount || quote?.amount)}?`
            : confirm === "refund"
              ? `Refund ${money(amount || quote?.amount)}?`
              : confirm === "reject"
                ? "Decline this request?"
                : confirm === "close"
                  ? "Close this return?"
                  : "Decline the returned product?"
        }
        description={
          confirm === "approve"
            ? isReturn
              ? "The customer gets the return instructions and a deadline. The refund goes out once the product is back."
              : "The money goes back to the customer's card through Stripe and the products go back on sale."
            : confirm === "refund"
              ? "The money goes back through Stripe and the product waits in Returned products until you put it back on sale."
              : "The customer gets an email with your reason. No money goes back."
        }
        confirmLabel={confirm === "approve" ? "Approve" : confirm === "refund" ? "Refund" : confirm === "close" ? "Close" : "Decline"}
        onConfirm={() => act.mutateAsync(confirm!)}
      />
    </Panel>
  )
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  )
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-primary/20 bg-primary/[0.03] p-4">
      <h3 className="mb-3 font-heading text-base font-bold">{title}</h3>
      {children}
    </section>
  )
}
