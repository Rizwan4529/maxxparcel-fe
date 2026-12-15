import { useEffect, useState, type ComponentType } from "react"
import { Link } from "react-router-dom"
import { ArrowRight, CreditCard, Gavel, Heart, Loader2, Package, Truck, Wallet } from "lucide-react"
import { Button } from "@/components/ui/button"
import { OrderStatusBadge } from "@/components/shop/OrderStatusBadge"
import { imageAt } from "@/data/unsplash"
import type { Order } from "@/stores/orders"
import { useUser } from "@/stores/auth"
import { getAccountOverview, type AccountOverview as Overview } from "@/lib/account"
import { listOrders } from "@/lib/orders"
import { errorMessage } from "@/lib/api"
import { formatPrice, parseApiDate } from "@/lib/format"

const dateFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" })

type Stat = { Icon: ComponentType<{ className?: string }>; label: string; value: string; hint: string; to: string }

/** First account tab: what needs attention, what's on its way and what was spent. */
export function AccountOverview() {
  const user = useUser()
  const [overview, setOverview] = useState<Overview | null>(null)
  const [orders, setOrders] = useState<Order[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    Promise.all([getAccountOverview(), listOrders(user?.email ?? "")])
      .then(([o, list]) => {
        if (!live) return
        setOverview(o)
        setOrders(list)
      })
      .catch((e) => live && setError(errorMessage(e)))
    return () => {
      live = false
    }
  }, [user?.email])

  if (error) return <p className="rounded-2xl border bg-card p-6 text-sm text-destructive">{error}</p>
  if (!overview || !orders) {
    return (
      <div className="flex items-center gap-2 py-10 text-sm text-muted-foreground" role="status">
        <Loader2 className="size-4 animate-spin" aria-hidden /> Loading your account...
      </div>
    )
  }

  const stats: Stat[] = [
    {
      Icon: Truck,
      label: "In progress",
      value: String(overview.orders_in_progress),
      hint: overview.orders_in_progress === 1 ? "order being prepared or shipped" : "orders being prepared or shipped",
      to: "/account?tab=orders",
    },
    {
      Icon: CreditCard,
      label: "Awaiting payment",
      value: String(overview.orders_awaiting_payment),
      hint: overview.orders_awaiting_payment ? "items held for you" : "nothing to pay",
      to: "/account?tab=orders",
    },
    {
      Icon: Wallet,
      label: "Total spent",
      value: formatPrice(Number(overview.total_amount_spent) || 0),
      hint: `${overview.orders_completed} ${overview.orders_completed === 1 ? "order" : "orders"} completed`,
      to: "/account?tab=orders",
    },
    overview.active_bids > 0 || overview.total_won_bids > 0
      ? {
          Icon: Gavel,
          label: "Active bids",
          value: String(overview.active_bids),
          hint: `${overview.total_won_bids} ${overview.total_won_bids === 1 ? "item" : "items"} won`,
          to: "/account?tab=bids",
        }
      : {
          Icon: Heart,
          label: "Wishlist",
          value: String(overview.wishlist_count),
          hint: overview.wishlist_count === 1 ? "saved item" : "saved items",
          to: "/account?tab=wishlist",
        },
  ]

  const recent = orders.slice(0, 3)

  return (
    <div className="space-y-6">
      <ul className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border bg-border shadow-soft lg:grid-cols-4">
        {stats.map(({ Icon, label, value, hint, to }) => (
          <li key={label} className="bg-card">
            <Link to={to} className="group flex h-full items-start gap-3 p-4 transition-colors hover:bg-secondary/40 sm:gap-4 sm:p-5">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-primary sm:size-11">
                <Icon className="size-5" aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-medium text-muted-foreground sm:text-sm">{label}</span>
                <span className="mt-0.5 block font-price text-xl tabular-nums sm:text-2xl">{value}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">{hint}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>

      {overview.awaiting_payment.length > 0 && (
        <section aria-labelledby="pay-due-title" className="rounded-3xl border-2 border-primary/30 bg-secondary/40 p-5 sm:p-6">
          <h2 id="pay-due-title" className="flex items-center gap-2 text-lg">
            <CreditCard className="size-5 text-primary" aria-hidden /> Waiting for your payment
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">These items are held for you until the order is paid.</p>
          <ul className="mt-4 divide-y rounded-2xl border bg-card">
            {overview.awaiting_payment.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-price">{o.order_number}</p>
                  <p className="text-xs text-muted-foreground">
                    {o.type === "Auction" ? "Won at auction" : "Placed"} {dateFmt.format(parseApiDate(o.created_at))}
                  </p>
                </div>
                <span className="font-price tabular-nums">{formatPrice(Number(o.total_amount))}</span>
                <Button size="sm" variant="gradient" className="h-9 px-4" asChild>
                  <Link to={`/account/orders/${o.id}`}>Pay now</Link>
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="recent-title" className="rounded-3xl border bg-card p-5 shadow-soft sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 id="recent-title" className="text-lg">
            Recent orders
          </h2>
          {orders.length > 0 && (
            <Link to="/account?tab=orders" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
              All orders <ArrowRight className="size-4" aria-hidden />
            </Link>
          )}
        </div>
        {recent.length === 0 ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-secondary/40 px-4 py-4">
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Package className="size-4 text-primary" aria-hidden /> No orders yet. Your first one will show up here.
            </p>
            <Button size="sm" className="h-9" asChild>
              <Link to="/shop">Start shopping</Link>
            </Button>
          </div>
        ) : (
          <ul className="mt-3 divide-y">
            {recent.map((o) => (
              <li key={o.id}>
                <Link to={`/account/orders/${o.id}`} className="flex items-center gap-4 py-3 hover:text-primary">
                  <div className="flex -space-x-3">
                    {o.items.slice(0, 2).map((i) => (
                      <img key={i.id} src={imageAt(i.image, 96)} alt="" className="size-10 rounded-xl border-2 border-card bg-muted object-cover" />
                    ))}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-price text-sm">{o.number}</p>
                    <p className="text-xs text-muted-foreground">{dateFmt.format(new Date(o.createdAt))}</p>
                  </div>
                  <OrderStatusBadge status={o.status} className="hidden sm:inline-flex" />
                  <span className="font-price text-sm tabular-nums">{formatPrice(o.totals.total)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
