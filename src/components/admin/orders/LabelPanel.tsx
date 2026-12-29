import { useState } from "react"
import { Link } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { BadgeCheck, CircleAlert, ExternalLink, Loader2, MapPin, PackageCheck, Printer, RefreshCw, Truck, Undo2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { ConfirmDialog } from "@/components/admin/ConfirmDialog"
import {
  LABELS_KEY,
  ORDERS_KEY,
  TRACKING_LABELS,
  buyLabel,
  getLabelConfig,
  getLabelOrder,
  getRates,
  refreshTracking,
  reprintLabel,
  saveTracking,
  updateOrder,
  validateAddress,
  voidLabel,
  type AddressCheck,
  type LabelAddress,
  type OrderDetail,
  type Shipment,
} from "@/lib/admin/orders"
import { G } from "@/lib/admin/guide-targets"
import { P } from "@/lib/admin/permissions"
import { useAdminMutation } from "@/lib/admin/query"
import { formatPrice, parseApiDate } from "@/lib/format"
import { useCan } from "@/stores/admin-auth"
import { cn } from "@/lib/utils"

const inputClass = "h-10 w-full min-w-0 rounded-xl border bg-card px-3 text-sm tabular-nums"
const dateFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })

/** Shipping for a physical order: the bought label (print, reprint, void), tracking, or buying a new label. */
export function LabelPanel({
  order,
  addingTracking,
  onAddingTracking,
}: {
  order: OrderDetail
  /** The tracking number form is open (the Next step button opens it too) */
  addingTracking: boolean
  onAddingTracking: (open: boolean) => void
}) {
  const canShip = useCan(P.shippingLabel)
  const canEdit = useCan(P.updateOrder)
  const live = order.shipments.find((s) => s.status === "purchased" || s.status === "void_requested")
  const voided = order.shipments.filter((s) => s.status === "voided")
  // The server refuses to ship an order the customer wants to cancel, so don't offer it
  const cancelAsked = order.request?.type === "Cancellation" && order.request.status === "Pending"
  const canBuy = canShip && !live && !cancelAsked && order.status === "Processing" && order.payment_state !== "Unpaid"

  return (
    <section id="order-shipping" data-guide={G.shipping} aria-labelledby="shipping-title" className="scroll-mt-20 rounded-2xl border bg-card shadow-soft">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-4">
        <h2 id="shipping-title" className="flex items-center gap-2 font-heading text-base font-bold">
          <Truck className="size-4 text-primary" aria-hidden /> Shipping
        </h2>
        {order.shipping_method && (
          <span className="text-xs font-medium text-muted-foreground">
            {order.shipping_method.charAt(0).toUpperCase() + order.shipping_method.slice(1)} delivery chosen at checkout
          </span>
        )}
      </header>
      <div className="space-y-5 p-5">
        {live && <BoughtLabel shipment={live} canShip={canShip} />}
        {(order.tracking_number || order.tracking_status) && <Tracking order={order} canRefresh={canEdit} />}
        {canBuy && <BuyLabel order={order} />}
        {!live && !canBuy && !order.tracking_number && (
          <p className="text-sm text-muted-foreground">
            {cancelAsked
              ? "The customer asked to cancel. You can ship it once you've answered them."
              : order.payment_state === "Unpaid"
              ? "A label can be bought once the order is paid."
              : order.status === "Pending" || order.status === "Processing"
                ? "Nothing shipped yet."
                : `No label was bought here for this order.`}
          </p>
        )}
        {canEdit && !live && !cancelAsked && !order.tracking_number && ["Processing", "Shipped"].includes(order.status) && (
          <ManualTracking order={order} open={addingTracking} setOpen={onAddingTracking} />
        )}
        {voided.length > 0 && (
          <p className="text-xs text-muted-foreground">
            {voided.length === 1 ? "1 earlier label was voided" : `${voided.length} earlier labels were voided`} (postage refunded by the carrier).
          </p>
        )}
      </div>
    </section>
  )
}

function BoughtLabel({ shipment, canShip }: { shipment: Shipment; canShip: boolean }) {
  const [voiding, setVoiding] = useState(false)
  const reprint = useAdminMutation((id: number) => reprintLabel(id), { invalidate: [ORDERS_KEY] })
  const doVoid = useAdminMutation((id: number) => voidLabel(id), { invalidate: [ORDERS_KEY, LABELS_KEY] })
  const pending = shipment.status === "void_requested"
  return (
    <div className="rounded-xl border bg-muted/30 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 font-semibold">
            <PackageCheck className="size-4 text-success" aria-hidden />
            {shipment.service_name ?? "Shipping label"}
            {shipment.is_test && <span className="rounded-md bg-warning/15 px-1.5 py-px text-[11px] font-bold text-warning-ink">TEST</span>}
            {pending && <span className="rounded-md bg-muted px-1.5 py-px text-[11px] font-semibold text-muted-foreground">Void requested</span>}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {shipment.tracking_number && (
              <>
                <span className="font-mono text-foreground">{shipment.tracking_number}</span> ·{" "}
              </>
            )}
            {shipment.postage_cost && <span className="tabular-nums">{formatPrice(Number(shipment.postage_cost))} postage</span>}
            {shipment.purchased_at && <> · bought {dateFmt.format(parseApiDate(shipment.purchased_at))}</>}
          </p>
          {shipment.length && (
            <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
              {Number(shipment.length)} × {Number(shipment.width)} × {Number(shipment.height)} in · {Number(shipment.weight_oz)} oz
              {shipment.insurance_amount && Number(shipment.insurance_amount) > 0 && ` · insured ${formatPrice(Number(shipment.insurance_amount))}`}
              {shipment.signature && " · signature"}
            </p>
          )}
        </div>
      </div>
      {canShip && !pending && (
        <div className="mt-4 border-t pt-4">
          {/* A real link, opened by the tap itself: phones block a page that opens after waiting for the server */}
          {shipment.label_url && (
            <>
              <p className="mb-2 text-sm font-semibold" role="status">
                {reprint.isSuccess ? "A fresh copy is ready" : "Label ready"}
              </p>
              <Button asChild size="xl" className="w-full sm:w-auto">
                <a href={shipment.label_url} target="_blank" rel="noreferrer" data-guide={G.openLabel}>
                  <Printer data-icon="inline-start" /> Open label
                </a>
              </Button>
              <p className="mt-2 text-sm text-muted-foreground">Print it from there and stick it on the parcel.</p>
            </>
          )}
          <div className="mt-3 flex flex-wrap gap-2 max-sm:action-row">
            <Button size="sm" variant="outline" disabled={reprint.isPending} onClick={() => reprint.mutate(shipment.id)}>
              {reprint.isPending ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <RefreshCw data-icon="inline-start" />}{" "}
              {shipment.label_url ? "It won't open? Get it again" : "Get the label"}
            </Button>
            <Button size="sm" variant="ghost" className="text-error hover:text-error" onClick={() => setVoiding(true)}>
              <Undo2 data-icon="inline-start" /> Void
            </Button>
          </div>
        </div>
      )}
      <ConfirmDialog
        open={voiding}
        onOpenChange={setVoiding}
        title="Void this label?"
        description="The carrier refunds unused postage (USPS takes up to two weeks). Don't use the printed label after this. The order goes back to waiting for a label."
        confirmLabel="Void label"
        onConfirm={() => doVoid.mutateAsync(shipment.id)}
      />
    </div>
  )
}

function Tracking({ order, canRefresh }: { order: OrderDetail; canRefresh: boolean }) {
  const [all, setAll] = useState(false)
  const refresh = useAdminMutation((id: number) => refreshTracking(id), { invalidate: [ORDERS_KEY] })
  const history = [...(order.tracking_history ?? [])].reverse()
  const label = order.tracking_status ? TRACKING_LABELS[order.tracking_status] ?? order.tracking_status : "Waiting for the first scan"
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-muted-foreground uppercase">Tracking</p>
          <p className="font-semibold">{label}</p>
          <p className="text-xs text-muted-foreground">
            {order.carrier?.toUpperCase()} {order.tracking_number}
            {order.tracking_eta && <> · expected {dateFmt.format(parseApiDate(order.tracking_eta))}</>}
          </p>
        </div>
        <div className="flex gap-2">
          {order.tracking_url && (
            <Button asChild size="sm" variant="outline">
              <a href={order.tracking_url} target="_blank" rel="noreferrer">
                Carrier page <ExternalLink data-icon="inline-end" />
              </a>
            </Button>
          )}
          {canRefresh && (
            <Button size="sm" variant="outline" disabled={refresh.isPending} onClick={() => refresh.mutate(order.id)}>
              <RefreshCw className={cn(refresh.isPending && "animate-spin")} data-icon="inline-start" /> Refresh
            </Button>
          )}
        </div>
      </div>
      {history.length > 0 && (
        <ol className="mt-3 space-y-2 border-l pl-4">
          {(all ? history : history.slice(0, 3)).map((h, i) => (
            <li key={i} className="relative text-sm">
              <span className={cn("absolute top-1.5 -left-[21px] size-2 rounded-full ring-4 ring-card", i === 0 ? "bg-primary" : "bg-muted-foreground/40")} aria-hidden />
              <p className="font-medium">{TRACKING_LABELS[h.status] ?? h.status}</p>
              <p className="text-xs text-muted-foreground">
                {[h.status_details, h.location, h.status_date && dateFmt.format(parseApiDate(h.status_date))].filter(Boolean).join(" · ")}
              </p>
            </li>
          ))}
          {history.length > 3 && (
            <li>
              <button type="button" className="text-xs font-medium text-primary hover:underline" onClick={() => setAll((v) => !v)}>
                {all ? "Show less" : `Show all ${history.length} updates`}
              </button>
            </li>
          )}
        </ol>
      )}
    </div>
  )
}

/** For parcels sent without a label from here. Saving it on an order that hasn't shipped also marks it as shipped. */
function ManualTracking({ order, open, setOpen }: { order: OrderDetail; open: boolean; setOpen: (open: boolean) => void }) {
  const [number, setNumber] = useState("")
  const shipped = order.status === "Shipped"
  const save = useAdminMutation(
    (tracking_number: string) => (shipped ? saveTracking(order.id, { tracking_number }) : updateOrder(order.id, { status: "Shipped", tracking_number })),
    { invalidate: [ORDERS_KEY], onSuccess: () => setOpen(false) },
  )
  if (!open)
    return (
      <Button type="button" variant="outline" data-guide={G.trackingNumber} className="h-auto min-h-11 w-full whitespace-normal sm:w-auto" onClick={() => setOpen(true)}>
        Shipped another way? Add a tracking number
      </Button>
    )
  return (
    <form
      className="space-y-3 rounded-xl border bg-muted/30 p-4"
      onSubmit={(e) => {
        e.preventDefault()
        if (number.trim()) save.mutate(number.trim())
      }}
    >
      <label className="block" data-guide={G.trackingNumber}>
        <span className="mb-1.5 block text-sm font-semibold">USPS tracking number</span>
        <input value={number} onChange={(e) => setNumber(e.target.value)} className={cn(inputClass, "font-mono")} placeholder="On the post office receipt" autoFocus />
      </label>
      <p className="text-sm text-muted-foreground">{shipped ? "The customer gets an email with the tracking number." : "This marks the order as shipped and emails the customer the tracking number."}</p>
      <div className="flex flex-wrap gap-2 max-sm:action-row">
        <Button type="submit" size="xl" data-guide={G.trackingSave} disabled={!number.trim() || save.isPending}>
          {save.isPending && <Loader2 className="animate-spin" data-icon="inline-start" />} {shipped ? "Save tracking number" : "Save and mark as shipped"}
        </Button>
        <Button type="button" size="xl" variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  )
}

/** Address check, package, rates, buy. */
function BuyLabel({ order }: { order: OrderDetail }) {
  const config = useQuery({ queryKey: [...LABELS_KEY, "config"], queryFn: ({ signal }) => getLabelConfig(signal), staleTime: 60_000 })
  const info = useQuery({ queryKey: [...LABELS_KEY, "order", order.id], queryFn: ({ signal }) => getLabelOrder(order.id, signal), enabled: Boolean(config.data?.configured) })

  if (config.isPending) return <Loader2 className="size-5 animate-spin text-muted-foreground" aria-label="Loading" />
  const c = config.data
  if (!c?.configured)
    return (
      <Notice tone="info" title="Shippo isn't connected yet">
        Labels are bought through Shippo. Add the Shippo API token on the server (a test token buys free test labels) and this order can get a label here. Until
        then, buy postage elsewhere and add the tracking number below.
      </Notice>
    )
  if (!c.ship_from_ready)
    return (
      <Notice tone="warning" title="Add the ship-from address first">
        Labels need the address parcels leave from.{" "}
        <Link to="/admin/settings" className="font-semibold underline">
          Open Settings
        </Link>
      </Notice>
    )
  if (info.isPending) return <Loader2 className="size-5 animate-spin text-muted-foreground" aria-label="Loading" />
  if (!info.data) return null
  if (info.data.label_error) return <Notice tone="warning" title="This order can't get a label">{info.data.label_error}</Notice>
  return <LabelForm order={order} info={info.data} presets={c.presets} testMode={c.test_mode} />
}

function LabelForm({
  order,
  info,
  presets,
  testMode,
}: {
  order: OrderDetail
  info: NonNullable<Awaited<ReturnType<typeof getLabelOrder>>>
  presets: { id: number; name: string; length: string; width: string; height: string; weight_oz: string }[]
  testMode: boolean
}) {
  const [address, setAddress] = useState<LabelAddress>(info.address)
  const [check, setCheck] = useState<AddressCheck | null>(null)
  const [combine, setCombine] = useState<number[]>([])
  const [preset, setPreset] = useState<string>(presets[0] ? String(presets[0].id) : "custom")
  const [dims, setDims] = useState({ length: "", width: "", height: "", weight_oz: "" })
  const [insurance, setInsurance] = useState(info.extras.insurance)
  const [signature, setSignature] = useState(info.extras.signature)
  const [shipment, setShipment] = useState<Shipment | null>(null)
  const [rateId, setRateId] = useState<string | null>(null)

  const validate = useAdminMutation(() => validateAddress(order.id, address), { onSuccess: (data) => setCheck(data) })
  const rates = useAdminMutation(
    () =>
      getRates({
        order_ids: [order.id, ...combine],
        ...(preset === "custom" ? dims : { preset_id: Number(preset) }),
        insurance,
        signature,
        address,
      }),
    {
      onSuccess: (s) => {
        setShipment(s)
        setRateId(s.rates.find((r) => r.cheapest)?.rate_id ?? s.rates[0]?.rate_id ?? null)
      },
    },
  )
  // The ids come in with the press: the React Compiler reads what this function captures on every render,
  // and there is no shipment until the rates are back
  const buy = useAdminMutation((v: { shipmentId: number; rateId: string }) => buyLabel(v.shipmentId, v.rateId), { invalidate: [ORDERS_KEY, LABELS_KEY] })
  const chosen = shipment?.rates.find((r) => r.rate_id === rateId)
  const reset = () => {
    setShipment(null)
    setRateId(null)
  }
  const customOk = preset !== "custom" || Object.values(dims).every((v) => Number(v) > 0)
  const set = (k: keyof LabelAddress) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setAddress((a) => ({ ...a, [k]: e.target.value }))
    setCheck(null)
    reset()
  }

  return (
    <div className="space-y-5">
      {testMode && <p className="rounded-xl bg-warning/10 px-3 py-2 text-xs font-medium text-warning-ink">Test mode: labels are free samples and can't be mailed.</p>}

      <fieldset>
        <legend className="mb-2 flex w-full items-center justify-between gap-2 text-sm font-semibold">
          <span className="flex items-center gap-1.5">
            <MapPin className="size-4 text-primary" aria-hidden /> Ship to
          </span>
          <Button type="button" size="xs" variant="outline" data-guide={G.addressCheck} disabled={validate.isPending} onClick={() => validate.mutate(undefined)}>
            {validate.isPending ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <BadgeCheck data-icon="inline-start" />} Check address
          </Button>
        </legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
          <input aria-label="Name" placeholder="Name" value={address.name} onChange={set("name")} className={cn(inputClass, "col-span-2 sm:col-span-3")} />
          <input aria-label="Phone" value={address.phone} onChange={set("phone")} placeholder="Phone" className={cn(inputClass, "col-span-2 sm:col-span-3")} />
          <input aria-label="Street" placeholder="Street" value={address.street1} onChange={set("street1")} className={cn(inputClass, "col-span-2 sm:col-span-4")} />
          <input aria-label="Apartment, suite" value={address.street2} onChange={set("street2")} placeholder="Apt, suite" className={cn(inputClass, "col-span-2")} />
          <input aria-label="City" placeholder="City" value={address.city} onChange={set("city")} className={cn(inputClass, "col-span-2 sm:col-span-3")} />
          <input aria-label="State" placeholder="State" value={address.state} onChange={set("state")} className={cn(inputClass, "sm:col-span-1")} />
          <input aria-label="ZIP code" placeholder="ZIP code" value={address.zip} onChange={set("zip")} className={cn(inputClass, "sm:col-span-2")} />
        </div>
        {check && (
          <div className={cn("mt-2 rounded-xl px-3 py-2 text-sm", check.valid ? "bg-success/10 text-success-ink" : "bg-warning/10 text-warning-ink")} role="status">
            <p className="font-semibold">{!check.enabled ? "Address checks are off" : check.valid ? "The carrier knows this address" : "The carrier couldn't confirm this address"}</p>
            {check.messages.map((m) => (
              <p key={m} className="text-xs">
                {m}
              </p>
            ))}
            {check.suggested && (
              <button
                type="button"
                className="mt-1 text-xs font-semibold underline"
                onClick={() => {
                  setAddress(check.suggested!)
                  setCheck({ ...check, valid: true, suggested: null, messages: [] })
                  reset()
                }}
              >
                Use the suggestion: {check.suggested.street1}, {check.suggested.city} {check.suggested.state} {check.suggested.zip}
              </button>
            )}
          </div>
        )}
      </fieldset>

      {info.combinable_orders.length > 0 && (
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Same customer and address: ship together?</legend>
          <div className="flex flex-wrap gap-2">
            {info.combinable_orders.map((o) => (
              <label key={o.id} className="flex items-center gap-2 rounded-xl border px-3 py-2 text-sm">
                <Checkbox
                  checked={combine.includes(o.id)}
                  onCheckedChange={(v) => {
                    setCombine((c) => (v ? [...c, o.id] : c.filter((x) => x !== o.id)))
                    reset()
                  }}
                />
                {o.order_number}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <fieldset data-guide={G.labelPackage}>
        <legend className="mb-2 text-sm font-semibold">Package</legend>
        <select
          aria-label="Package size"
          value={preset}
          onChange={(e) => {
            setPreset(e.target.value)
            reset()
          }}
          className={inputClass}
        >
          {presets.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} · {Number(p.length)}×{Number(p.width)}×{Number(p.height)} in, {Number(p.weight_oz)} oz
            </option>
          ))}
          <option value="custom">Custom size and weight</option>
        </select>
        {preset === "custom" && (
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(
              [
                ["length", "Length (in)"],
                ["width", "Width (in)"],
                ["height", "Height (in)"],
                ["weight_oz", "Weight (oz)"],
              ] as const
            ).map(([k, label]) => (
              <label key={k}>
                <span className="mb-1 block text-xs text-muted-foreground">{label}</span>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  inputMode="decimal"
                  value={dims[k]}
                  onChange={(e) => {
                    setDims((d) => ({ ...d, [k]: e.target.value }))
                    reset()
                  }}
                  className={inputClass}
                />
              </label>
            ))}
          </div>
        )}
        <div className="mt-3 flex flex-wrap gap-4 text-sm">
          <label className="flex items-center gap-2">
            <Checkbox
              checked={insurance}
              onCheckedChange={(v) => {
                setInsurance(v === true)
                reset()
              }}
            />
            Insure for {formatPrice(Number(info.order_total))}
          </label>
          <label className="flex items-center gap-2">
            <Checkbox
              checked={signature}
              onCheckedChange={(v) => {
                setSignature(v === true)
                reset()
              }}
            />
            Signature on delivery
          </label>
        </div>
      </fieldset>

      {!shipment ? (
        <Button size="xl" className="w-full sm:w-auto" data-guide={G.getRates} onClick={() => rates.mutate(undefined)} disabled={rates.isPending || !customOk}>
          {rates.isPending && <Loader2 className="animate-spin" data-icon="inline-start" />} Get rates
        </Button>
      ) : (
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Service</legend>
          {shipment.rates.length === 0 ? (
            <p className="text-sm text-muted-foreground">No services came back for this parcel. Check the address and size.</p>
          ) : (
            <div className="grid gap-2" role="radiogroup" data-guide={G.rateList}>
              {shipment.rates.map((r) => (
                <label
                  key={r.rate_id}
                  className={cn(
                    "flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm transition-colors",
                    rateId === r.rate_id ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-muted/50",
                  )}
                >
                  <span className="flex items-center gap-3">
                    <input type="radio" name="rate" className="accent-primary" checked={rateId === r.rate_id} onChange={() => setRateId(r.rate_id)} />
                    <span>
                      <span className="font-semibold">{r.service}</span>
                      {r.cheapest && <span className="ml-2 rounded-md bg-success/12 px-1.5 py-px text-[11px] font-bold text-success-ink">Cheapest</span>}
                      <span className="block text-xs text-muted-foreground">{r.delivery_estimate ?? (r.estimated_days ? `${r.estimated_days} days` : "")}</span>
                    </span>
                  </span>
                  <span className="font-semibold tabular-nums">{formatPrice(Number(r.price))}</span>
                </label>
              ))}
            </div>
          )}
          {chosen && (
            <p className="mt-3 rounded-xl bg-warning/10 px-3.5 py-2.5 text-sm text-warning-ink">
              This spends <strong className="tabular-nums">{formatPrice(Number(chosen.price))}</strong> on postage, marks the order as shipped and emails the customer the tracking number.
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2 max-sm:action-row">
            <Button size="xl" data-guide={G.buyLabel} onClick={() => shipment && rateId && buy.mutate({ shipmentId: shipment.id, rateId })} disabled={!rateId || buy.isPending}>
              {buy.isPending ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <PackageCheck data-icon="inline-start" />} Buy label
            </Button>
            <Button size="xl" variant="ghost" onClick={reset}>
              Change package
            </Button>
          </div>
        </fieldset>
      )}
    </div>
  )
}

function Notice({ tone, title, children }: { tone: "info" | "warning"; title: string; children: React.ReactNode }) {
  return (
    <div className={cn("flex gap-3 rounded-xl border p-4 text-sm", tone === "info" ? "border-info/25 bg-info/5" : "border-warning/30 bg-warning/10")}>
      <CircleAlert className={cn("mt-0.5 size-4 shrink-0", tone === "info" ? "text-info" : "text-warning")} aria-hidden />
      <div>
        <p className="font-semibold">{title}</p>
        <p className="mt-0.5 text-muted-foreground">{children}</p>
      </div>
    </div>
  )
}
