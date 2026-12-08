import { useMemo, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { Check, Mail, MapPin, Search, CreditCard } from "lucide-react"
import { toast } from "sonner"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { inputClass, SelectField } from "@/components/checkout/Fields"
import { OrderStatusBadge } from "@/components/shop/OrderStatusBadge"
import { SummaryRows } from "@/components/cart/SummaryRows"
import { customerName } from "@/data/admin"
import { imageAt } from "@/data/unsplash"
import { useAdminOrders } from "@/hooks/use-admin-orders"
import { useAdminStore } from "@/stores/admin"
import type { Order, OrderStatus } from "@/stores/orders"
import { ORDER_STATUSES, orderStatusLabel } from "@/lib/order-status"
import { countryName } from "@/lib/checkout-schema"
import { formatPrice } from "@/lib/format"
import { cn } from "@/lib/utils"

const dateTime = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })

export default function OrdersPage() {
  const orders = useAdminOrders()
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState("")
  const [status, setStatus] = useState<OrderStatus | "all">("all")
  const selectedId = params.get("order")
  const selected = orders.find((o) => o.id === selectedId) ?? null

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return orders.filter(
      (o) =>
        (status === "all" || o.status === status) &&
        (!q || `${o.number} ${o.email} ${customerName(o.email)}`.toLowerCase().includes(q)),
    )
  }, [orders, query, status])

  const counts = useMemo(() => Object.fromEntries(ORDER_STATUSES.map((s) => [s, orders.filter((o) => o.status === s).length])), [orders])

  const open = (id: string | null) => setParams(id ? { order: id } : {}, { replace: true })

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl sm:text-3xl">Orders</h1>
        <p className="mt-1 text-sm text-muted-foreground">{orders.length} orders. Select one to see details or update its status.</p>
      </div>

      <div className="space-y-3 rounded-2xl border bg-card p-3 shadow-soft">
        <div role="radiogroup" aria-label="Filter by status" className="scrollbar-none flex gap-1 overflow-x-auto">
          {(["all", ...ORDER_STATUSES] as const).map((s) => (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={status === s}
              onClick={() => setStatus(s)}
              className={cn(
                "h-9 shrink-0 rounded-full px-3.5 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:bg-accent",
                status === s && "bg-primary text-primary-foreground hover:bg-primary",
              )}
            >
              {s === "all" ? "All" : orderStatusLabel(s)}{" "}
              <span className="opacity-70">({s === "all" ? orders.length : counts[s]})</span>
            </button>
          ))}
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <label htmlFor="order-search" className="sr-only">
            Search orders
          </label>
          <input
            id="order-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by order number, name or email"
            className={cn(inputClass, "h-10 pl-9 text-sm")}
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border bg-card shadow-soft">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <caption className="sr-only">Orders, {filtered.length} shown</caption>
            <thead className="border-b bg-muted/50 text-left text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">Order</th>
                <th scope="col" className="px-4 py-3 font-medium">Date</th>
                <th scope="col" className="px-4 py-3 font-medium">Customer</th>
                <th scope="col" className="px-4 py-3 font-medium">Items</th>
                <th scope="col" className="px-4 py-3 font-medium">Status</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {filtered.map((o) => (
                <tr key={o.id} className="cursor-pointer hover:bg-muted/40" onClick={() => open(o.id)}>
                  <td className="px-4 py-3">
                    <button type="button" onClick={() => open(o.id)} className="font-semibold hover:text-primary">
                      {o.number}
                    </button>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">{dateTime.format(new Date(o.createdAt))}</td>
                  <td className="px-4 py-3">
                    <span className="block">{customerName(o.email)}</span>
                    <span className="text-xs text-muted-foreground">{o.email}</span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex -space-x-2">
                      {o.items.slice(0, 3).map((i) => (
                        <img key={i.id} src={imageAt(i.image, 80)} alt="" className="size-8 rounded-lg border-2 border-card bg-muted object-cover" />
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <OrderStatusBadge status={o.status} />
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums">{formatPrice(o.totals.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && <p className="px-6 py-12 text-center text-sm text-muted-foreground">No orders match this search.</p>}
      </div>

      <Sheet open={!!selected} onOpenChange={(o) => !o && open(null)}>
        <SheetContent side="right" className="w-full gap-0 overflow-y-auto p-0 sm:max-w-lg">
          {selected && <OrderDetail order={selected} />}
        </SheetContent>
      </Sheet>
    </div>
  )
}

function OrderDetail({ order }: { order: Order }) {
  const setOrderStatus = useAdminStore((s) => s.setOrderStatus)
  const steps: OrderStatus[] = order.totals.hasPhysical ? ["processing", "shipped", "delivered"] : ["in-progress", "completed"]
  const reached = steps.indexOf(order.status)

  return (
    <>
      <SheetHeader className="border-b px-6 py-5">
        <div className="flex items-center gap-3">
          <SheetTitle className="font-heading text-xl font-extrabold">{order.number}</SheetTitle>
          <OrderStatusBadge status={order.status} />
        </div>
        <SheetDescription>Placed {dateTime.format(new Date(order.createdAt))}</SheetDescription>
      </SheetHeader>

      <div className="space-y-6 px-6 py-6">
        <SelectField
          label="Order status"
          options={steps.map((s) => ({ code: s, name: orderStatusLabel(s) }))}
          value={order.status}
          onChange={(e) => {
            const next = e.target.value as OrderStatus
            setOrderStatus(order.id, next)
            toast.success(`Order marked as ${orderStatusLabel(next).toLowerCase()}`, {
              description: `${order.number}. We emailed the customer.`,
            })
          }}
        />

        <ol className="flex items-center" aria-label="Order progress">
          {steps.map((s, i) => (
            <li key={s} className="flex flex-1 items-center last:flex-none">
              <div className="flex flex-col items-center gap-1.5">
                <span
                  className={cn(
                    "grid size-8 place-items-center rounded-full border-2 text-xs font-bold",
                    i <= reached ? "border-primary bg-primary text-primary-foreground" : "border-input text-muted-foreground",
                  )}
                >
                  {i <= reached ? <Check className="size-4" aria-hidden /> : i + 1}
                </span>
                <span className={cn("text-xs whitespace-nowrap", i <= reached ? "font-semibold" : "text-muted-foreground")}>
                  {orderStatusLabel(s)}
                  <span className="sr-only">{i <= reached ? ", done" : ", not yet"}</span>
                </span>
              </div>
              {i < steps.length - 1 && <span className={cn("mx-2 mb-5 h-0.5 flex-1 rounded-full", i < reached ? "bg-primary" : "bg-border")} aria-hidden />}
            </li>
          ))}
        </ol>

        <section aria-label="Customer" className="space-y-2 rounded-2xl border p-4 text-sm">
          <p className="font-semibold">{customerName(order.email)}</p>
          <p className="flex items-center gap-2 text-muted-foreground">
            <Mail className="size-4" aria-hidden /> {order.email}
          </p>
          {order.address && (
            <p className="flex items-start gap-2 text-muted-foreground">
              <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>
                {order.address.line1}
                {order.address.line2 && `, ${order.address.line2}`}, {order.address.city} {order.address.postalCode},{" "}
                {countryName(order.address.country)}
              </span>
            </p>
          )}
          <p className="flex items-center gap-2 text-muted-foreground">
            <CreditCard className="size-4" aria-hidden /> {order.paymentLabel}
          </p>
        </section>

        <section aria-label="Items">
          <ul className="divide-y">
            {order.items.map((i) => (
              <li key={i.id} className="flex items-center gap-3 py-3">
                <img src={imageAt(i.image, 120)} alt="" className="size-12 rounded-lg border bg-muted object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-1 text-sm font-medium">{i.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {i.quantity} × {formatPrice(i.price)}
                  </p>
                </div>
                <span className="text-sm font-semibold tabular-nums">{formatPrice(i.price * i.quantity)}</span>
              </li>
            ))}
          </ul>
          <SummaryRows totals={order.totals} promoCode={order.promoCode} className="mt-3 border-t pt-4" />
        </section>
      </div>
    </>
  )
}
