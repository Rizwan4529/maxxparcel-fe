import { useState } from "react"
import { Link } from "react-router-dom"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { CheckCircle2, CircleAlert, Download, Loader2, PackageCheck, Printer, Truck, XCircle } from "lucide-react"
import { toast } from "@/lib/toast"
import { Button } from "@/components/ui/button"
import { AdminPageHeader } from "@/components/admin/AdminPage"
import { DataTable } from "@/components/admin/DataTable"
import { useTableParams } from "@/hooks/admin/use-table-params"
import { usePageMeta } from "@/hooks/use-page-meta"
import { LABELS_KEY, ORDERS_KEY, batchLabels, downloadLabelsPdf, getLabelConfig, listOrders, type BatchResult, type OrderRow } from "@/lib/admin/orders"
import { useAdminMutation } from "@/lib/admin/query"
import { adminColumnHelper } from "@/lib/admin/table"
import { errorMessage } from "@/lib/api"
import { formatPrice, parseApiDate } from "@/lib/format"
import { cn } from "@/lib/utils"

const col = adminColumnHelper<OrderRow>()
const dateFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" })
const selectClass = "h-10 rounded-xl border bg-card px-3 text-sm"

/** Batch labels: every paid order waiting to ship, one package size and service, one merged PDF to print. */
export default function ShippingLabelsPage() {
  usePageMeta({ title: "Shipping labels", noindex: true })
  const params = useTableParams({ defaultSort: "created_at" })
  const view = params.filters.view === "bought" ? "bought" : "need"
  const config = useQuery({ queryKey: [...LABELS_KEY, "config"], queryFn: ({ signal }) => getLabelConfig(signal), staleTime: 60_000 })
  const [preset, setPreset] = useState("")
  const [service, setService] = useState("")
  const [batch, setBatch] = useState<BatchResult | null>(null)
  const [printing, setPrinting] = useState(false)

  const query: Record<string, string | number> = { ...params.query, status: "Processing", contents: "shippable", payment: "paid", has_label: view === "bought" ? "true" : "false" }
  delete query.view
  const result = useQuery({ queryKey: [...ORDERS_KEY, "to-ship", query], queryFn: ({ signal }) => listOrders(query, signal), placeholderData: keepPreviousData })

  const c = config.data
  const presetId = preset || (c?.presets[0] ? String(c.presets[0].id) : "")
  const serviceId = service || c?.default_service || ""
  const ready = Boolean(c?.configured && c.ship_from_ready && presetId && serviceId)
  const max = c?.batch_max_orders ?? 30

  const buy = useAdminMutation((ids: number[]) => batchLabels({ order_ids: ids, preset_id: Number(presetId), service: serviceId }), {
    invalidate: [ORDERS_KEY, LABELS_KEY],
    onSuccess: (data) => setBatch(data),
  })

  const print = async (q: { batch_id?: string; ids?: string }) => {
    setPrinting(true)
    try {
      await downloadLabelsPdf(q)
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setPrinting(false)
    }
  }

  const columns = [
    col.accessor("order_number", {
      header: "Order",
      meta: { label: "Order" },
      cell: ({ row }) => (
        <div className="whitespace-nowrap">
          <Link to={`/admin/orders/${row.original.id}`} className="font-semibold tabular-nums hover:text-primary" onClick={(e) => e.stopPropagation()}>
            {row.original.order_number}
          </Link>
          <p className="text-xs text-muted-foreground">{dateFmt.format(parseApiDate(row.original.created_at))}</p>
        </div>
      ),
    }),
    col.accessor((o) => o.customer?.name ?? "", {
      id: "customer",
      header: "Ship to",
      enableSorting: false,
      meta: { label: "Ship to" },
      cell: ({ row }) => <span className="font-medium">{row.original.customer?.name ?? "Guest"}</span>,
    }),
    col.accessor("item_count", {
      header: "Items",
      enableSorting: false,
      meta: { label: "Items", exportValue: (o) => o.items.map((i) => `${i.quantity} × ${i.title}`).join("; ") },
      cell: ({ row }) => (
        <div className="flex max-w-80 min-w-48 items-center gap-2.5">
          <span className="size-9 shrink-0 overflow-hidden rounded-lg border bg-muted">
            {row.original.items[0]?.thumbnail && <img src={row.original.items[0].thumbnail} alt="" className="size-full object-cover" loading="lazy" />}
          </span>
          <span className="line-clamp-2 text-sm">
            {row.original.items[0]?.title}
            {row.original.item_count > 1 && <span className="text-muted-foreground"> +{row.original.item_count - 1} more</span>}
          </span>
        </div>
      ),
    }),
    col.accessor("total_amount", {
      header: "Total",
      meta: { label: "Total", className: "text-right" },
      cell: ({ getValue }) => <span className="block text-right font-semibold tabular-nums">{formatPrice(Number(getValue()))}</span>,
    }),
    col.accessor((o) => o.label?.tracking_number ?? "", {
      id: "label",
      header: view === "bought" ? "Tracking" : "Label",
      enableSorting: false,
      meta: { label: "Label" },
      cell: ({ row }) =>
        row.original.label?.state === "bought" ? (
          <span className="font-mono text-xs">{row.original.label.tracking_number}</span>
        ) : (
          <span className="text-xs text-muted-foreground">{row.original.label?.state === "voided" ? "Voided, needs a new one" : "Not bought"}</span>
        ),
    }),
  ]

  return (
    <>
      <AdminPageHeader title="Shipping labels" description="Buy labels for many paid orders at once with one package size, then print them as a single 4×6 PDF." />

      {c && !c.configured && (
        <Callout title="Shippo isn't connected yet">
          Labels are bought through Shippo. Once the Shippo API token is added on the server (a test token buys free test labels), the orders below can get labels here.
        </Callout>
      )}
      {c?.configured && !c.ship_from_ready && (
        <Callout title="Add the ship-from address first">
          Labels need the address parcels leave from.{" "}
          <Link to="/admin/settings" className="font-semibold text-primary underline">
            Open Settings
          </Link>
        </Callout>
      )}
      {c?.configured && c.test_mode && <p className="mb-4 rounded-xl bg-warning/10 px-3 py-2 text-xs font-medium text-warning-ink">Test mode: labels are free samples and can't be mailed.</p>}

      {batch && <BatchSummary batch={batch} printing={printing} onPrint={() => void print({ batch_id: batch.batch_id })} onClose={() => setBatch(null)} />}

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <nav aria-label="Label status" className="flex gap-1 rounded-full bg-muted p-1">
          {(
            [
              ["need", "Need a label"],
              ["bought", "Label bought, not shipped"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              aria-current={view === k ? "page" : undefined}
              onClick={() => params.setFilter("view", k === "need" ? null : k)}
              className={cn("h-8 rounded-full px-3.5 text-sm font-medium transition-colors", view === k ? "bg-card shadow-sm" : "text-muted-foreground hover:text-foreground")}
            >
              {label}
            </button>
          ))}
        </nav>
        {view === "need" && c?.configured && (
          <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
            <select value={presetId} onChange={(e) => setPreset(e.target.value)} aria-label="Package size" className={cn(selectClass, "max-w-64")}>
              {c.presets.length === 0 && <option value="">No package sizes yet</option>}
              {c.presets.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {Number(p.length)}×{Number(p.width)}×{Number(p.height)} in, {Number(p.weight_oz)} oz
                </option>
              ))}
            </select>
            <select value={serviceId} onChange={(e) => setService(e.target.value)} aria-label="Service" className={selectClass}>
              {c.services.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <DataTable
        id="shipping-labels"
        columns={columns}
        rows={result.data?.data}
        count={result.data?.count ?? 0}
        loading={result.isPending}
        fetching={result.isFetching}
        error={result.error}
        onRetry={() => void result.refetch()}
        params={params}
        getRowId={(o) => String(o.id)}
        searchPlaceholder="Search order or customer"
        bulkActions={(selected, clear) =>
          view === "need" ? (
            <Button
              size="sm"
              disabled={!ready || buy.isPending || selected.length > max}
              title={!ready ? "Connect Shippo and set a package size first" : selected.length > max ? `At most ${max} at a time` : undefined}
              onClick={() => buy.mutate(selected.map((o) => o.id), { onSuccess: clear })}
            >
              {buy.isPending ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <Truck data-icon="inline-start" />}
              Buy {selected.length} {selected.length === 1 ? "label" : "labels"}
            </Button>
          ) : (
            <Button
              size="sm"
              disabled={printing}
              onClick={() =>
                void print({
                  ids: selected
                    .map((o) => o.label?.shipment_id)
                    .filter(Boolean)
                    .join(","),
                })
              }
            >
              {printing ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <Printer data-icon="inline-start" />} Print {selected.length} as one PDF
            </Button>
          )
        }
        empty={{
          icon: <PackageCheck className="size-6" aria-hidden />,
          title: view === "need" ? "Every paid order has a label" : "Nothing waiting to go out",
          text: view === "need" ? "Paid physical orders show up here until a label is bought." : "Orders with a bought label wait here until they're marked shipped or the carrier scans them.",
        }}
      />
    </>
  )
}

function Callout({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-5 flex gap-3 rounded-2xl border border-info/25 bg-info/5 p-4 text-sm">
      <CircleAlert className="mt-0.5 size-4 shrink-0 text-info" aria-hidden />
      <div>
        <p className="font-semibold">{title}</p>
        <p className="mt-0.5 text-muted-foreground">{children}</p>
      </div>
    </div>
  )
}

function BatchSummary({ batch, printing, onPrint, onClose }: { batch: BatchResult; printing: boolean; onPrint: () => void; onClose: () => void }) {
  const bought = batch.results.filter((r) => r.status === "purchased")
  const failed = batch.results.filter((r) => r.status !== "purchased")
  const postage = bought.reduce((sum, r) => sum + Number(r.shipment?.postage_cost ?? 0), 0)
  return (
    <section aria-label="Labels just bought" className="mb-5 rounded-2xl border bg-card shadow-soft">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
        <div>
          <h2 className="font-heading text-base font-bold">
            {bought.length} of {batch.results.length} {batch.results.length === 1 ? "label" : "labels"} bought
          </h2>
          {bought.length > 0 && <p className="text-sm text-muted-foreground tabular-nums">{formatPrice(postage)} postage</p>}
        </div>
        <div className="flex gap-2">
          {bought.length > 0 && (
            <Button size="lg" onClick={onPrint} disabled={printing}>
              {printing ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <Download data-icon="inline-start" />} Download PDF
            </Button>
          )}
          <Button size="lg" variant="ghost" onClick={onClose}>
            Done
          </Button>
        </div>
      </header>
      <ul className="divide-y text-sm">
        {[...failed, ...bought].map((r) => (
          <li key={r.order_ids.join("-")} className="flex items-start gap-3 px-5 py-3">
            {r.status === "purchased" ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-label="Bought" /> : <XCircle className="mt-0.5 size-4 shrink-0 text-error" aria-label="Failed" />}
            <div className="min-w-0 flex-1">
              <p className="font-medium">{r.order_numbers.join(" + ")}</p>
              <p className="text-xs text-muted-foreground">{r.status === "purchased" ? [r.shipment?.service_name, r.shipment?.tracking_number].filter(Boolean).join(" · ") : r.error}</p>
            </div>
            {r.shipment?.postage_cost && <span className="tabular-nums">{formatPrice(Number(r.shipment.postage_cost))}</span>}
          </li>
        ))}
      </ul>
    </section>
  )
}
