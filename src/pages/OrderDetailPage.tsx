import { useCallback, useEffect, useState, type ReactNode } from "react"
import { Link, Navigate, useNavigate, useParams } from "react-router-dom"
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js"
import { AlertCircle, CalendarCheck, CreditCard, ExternalLink, Gavel, Loader2, MapPin, Package, RotateCcw, Truck, XCircle } from "lucide-react"
import { toast } from "@/lib/toast"
import { Button } from "@/components/ui/button"
import { Breadcrumbs } from "@/components/shop/Breadcrumbs"
import { OrderStatusBadge } from "@/components/shop/OrderStatusBadge"
import { SummaryRows } from "@/components/cart/SummaryRows"
import { OrderRequestPanel } from "@/components/account/OrderRequestPanel"
import { useTheme } from "@/components/theme/theme-context"
import { getProductById } from "@/data"
import { imageAt } from "@/data/unsplash"
import type { Order } from "@/stores/orders"
import { useIsSignedIn, useUser } from "@/stores/auth"
import { useCartStore } from "@/stores/cart"
import { useUIStore } from "@/stores/ui"
import { cancelOrder, getOrder, paymentIntent } from "@/lib/orders"
import { finishCheckout, forgetPendingOrder, isCheckoutOrder, orderSuccessPath } from "@/lib/checkout"
import { ELEMENTS_FONTS, getStripe, stripeAppearance } from "@/lib/stripe"
import { countryName } from "@/lib/checkout-schema"
import { shippingMethods } from "@/lib/pricing"
import { serviceKickoff } from "@/lib/delivery"
import { errorMessage } from "@/lib/api"
import { formatPrice } from "@/lib/format"
import { usePageMeta } from "@/hooks/use-page-meta"

const dateFmt = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })

export default function OrderDetailPage() {
  usePageMeta({ title: "Order details", noindex: true })
  const { id = "" } = useParams()
  const signedIn = useIsSignedIn()
  const user = useUser()
  const [order, setOrder] = useState<Order | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(
    () =>
      getOrder(id, user?.email ?? "")
        .then(setOrder)
        .catch((e) => setError(errorMessage(e))),
    [id, user?.email],
  )

  useEffect(() => {
    if (signedIn) load()
  }, [signedIn, load])

  if (!signedIn) return <Navigate to={`/login?next=${encodeURIComponent(`/account/orders/${id}`)}`} replace />

  const crumbs = [
    { label: "Home", to: "/" },
    { label: "Account", to: "/account" },
    { label: order ? `Order ${order.number}` : "Order" },
  ]

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 md:py-10 lg:px-8">
      <Breadcrumbs items={crumbs} />
      {error ? (
        <div className="mt-8 rounded-3xl border bg-card p-8 text-center shadow-soft">
          <AlertCircle className="mx-auto size-10 text-warning-ink" aria-hidden />
          <h1 className="mt-4 text-2xl">We couldn't find this order</h1>
          <p className="mt-2 text-sm text-muted-foreground">{error}</p>
          <Button size="xl" className="mt-6" asChild>
            <Link to="/account">Back to your orders</Link>
          </Button>
        </div>
      ) : !order ? (
        <div className="flex items-center gap-2 py-16 text-sm text-muted-foreground" role="status">
          <Loader2 className="size-4 animate-spin" aria-hidden /> Loading your order...
        </div>
      ) : (
        <OrderView order={order} reload={load} />
      )}
    </div>
  )
}

function OrderView({ order, reload }: { order: Order; reload: () => void }) {
  const hasPhysical = order.totals.hasPhysical
  const method = order.shippingMethod
    ? shippingMethods(order.totals.physicalSubtotal, new Date(order.createdAt)).find((m) => m.id === order.shippingMethod)
    : null
  const hasServices = order.items.some((i) => i.type === "service")

  const buyAgain = () => {
    const add = useCartStore.getState().addItem
    let added = 0
    for (const item of order.items) {
      const product = getProductById(item.id)
      if (product) added += add(product, item.quantity) > 0 ? 1 : 0
    }
    if (added > 0) {
      useUIStore.getState().setCartOpen(true)
      toast.success("Added to cart", { description: `${added} ${added === 1 ? "item" : "items"} from order ${order.number}` })
    } else {
      toast.warning("Nothing added", { description: "These items are already in your cart, sold out or no longer for sale." })
    }
  }

  return (
    <>
      <header className="mt-4 mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-price text-3xl sm:text-4xl">Order {order.number}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {order.isAuction ? "Won" : "Placed"} {dateFmt.format(new Date(order.createdAt))}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {order.isAuction && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-xs font-bold text-secondary-foreground">
              <Gavel className="size-3.5" aria-hidden /> Won at auction
            </span>
          )}
          <OrderStatusBadge status={order.status} />
        </div>
      </header>

      {order.awaitingPayment && <CompletePayment order={order} onCancelled={reload} />}
      {!order.awaitingPayment && (order.request || order.requestOptions) && (
        <div className="mb-6">
          <OrderRequestPanel order={order} reload={reload} />
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <section aria-labelledby="items-title" className="rounded-3xl border bg-card p-5 shadow-soft sm:p-7">
          <h2 id="items-title" className="mb-2 text-lg">
            Items
          </h2>
          <ul className="divide-y">
            {order.items.map((i) => (
              <li key={i.id} className="flex items-center gap-3 py-3">
                <img src={imageAt(i.image, 140)} alt="" className="size-14 rounded-xl border bg-muted object-cover" />
                <div className="min-w-0 flex-1">
                  <Link to={`/product/${i.slug}`} className="line-clamp-1 text-sm font-medium hover:text-primary">
                    {i.title}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    Qty {i.quantity} at {formatPrice(i.price)}
                  </p>
                </div>
                <span className="text-sm font-semibold tabular-nums">{formatPrice(i.price * i.quantity)}</span>
              </li>
            ))}
          </ul>
          <SummaryRows totals={order.totals} promoCode={order.promoCode} className="mt-4 border-t pt-4" />
          {!order.isAuction && order.status !== "pending" && (
            <Button variant="outline" size="xl" className="mt-6 w-full bg-card sm:w-auto" onClick={buyAgain}>
              <RotateCcw data-icon="inline-start" /> Buy it again
            </Button>
          )}
        </section>

        <aside className="space-y-4">
          {hasPhysical && (
            <InfoCard icon={<Truck className="size-5" aria-hidden />} title={method?.label ?? "Delivery"}>
              {order.trackingNumber ? (
                <>
                  <p>Tracking number {order.trackingNumber}</p>
                  {order.trackingUrl && (
                    <a
                      href={order.trackingUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-flex items-center gap-1 font-medium text-primary hover:underline"
                    >
                      Track your parcel <ExternalLink className="size-3.5" aria-hidden />
                    </a>
                  )}
                </>
              ) : order.status === "cancelled" ? (
                <p>Not shipped: this order was cancelled.</p>
              ) : order.status === "delivered" || order.status === "returned" ? (
                <p>Delivered.</p>
              ) : (
                <p>We'll email you the tracking link as soon as it ships.</p>
              )}
            </InfoCard>
          )}
          {hasServices && order.status !== "cancelled" && (
            <InfoCard icon={<CalendarCheck className="size-5" aria-hidden />} title="Services">
              <p>
                {order.status === "pending"
                  ? "We start as soon as your payment is through."
                  : `Kickoff by ${serviceKickoff(new Date(order.createdAt))}. Check your inbox for a short project brief.`}
              </p>
            </InfoCard>
          )}
          {order.address && (
            <InfoCard icon={<MapPin className="size-5" aria-hidden />} title="Shipping to">
              <address className="not-italic">
                {order.address.firstName} {order.address.lastName}
                <br />
                {order.address.line1}
                {order.address.line2 && `, ${order.address.line2}`}
                <br />
                {order.address.city}, {order.address.region} {order.address.postalCode}
                <br />
                {countryName(order.address.country)}
              </address>
            </InfoCard>
          )}
          <InfoCard icon={<Package className="size-5" aria-hidden />} title="Need help?">
            <p>
              Questions about this order? Reply to your order email or write to us and mention {order.number}.
            </p>
          </InfoCard>
        </aside>
      </div>
    </>
  )
}

function InfoCard({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="flex gap-3 rounded-2xl border bg-card p-5">
      <span className="mt-0.5 shrink-0 text-primary">{icon}</span>
      <div className="min-w-0 text-sm text-muted-foreground">
        <p className="font-semibold text-foreground">{title}</p>
        {children}
      </div>
    </div>
  )
}

/** An unpaid order: pay it now (its items are held) or cancel it so they go back on sale. */
function CompletePayment({ order, onCancelled }: { order: Order; onCancelled: () => void }) {
  const dark = useTheme().theme === "dark"
  const [clientSecret, setClientSecret] = useState<string | null>(null)
  const [opening, setOpening] = useState(false)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const stripe = getStripe()

  const open = async () => {
    setOpening(true)
    try {
      setClientSecret((await paymentIntent(order.id)).client_secret)
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setOpening(false)
    }
  }

  const cancel = async () => {
    setCancelling(true)
    try {
      await cancelOrder(order.id)
      if (isCheckoutOrder(order.id)) forgetPendingOrder()
      toast.success(`Order ${order.number} cancelled`, { description: "Nothing was charged." })
      onCancelled()
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setCancelling(false)
      setConfirmCancel(false)
    }
  }

  return (
    <section aria-labelledby="pay-title" className="mb-6 rounded-3xl border-2 border-primary/30 bg-secondary/40 p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="pay-title" className="flex items-center gap-2 text-xl">
            <CreditCard className="size-5 text-primary" aria-hidden /> Waiting for payment
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Your items are held for you. Pay {formatPrice(order.totals.total)} to complete the order, or cancel it.
          </p>
        </div>
        {!clientSecret && (
          <div className="flex flex-wrap gap-2 max-sm:w-full max-sm:action-row">
            <Button size="xl" variant="gradient" onClick={open} disabled={opening || !stripe}>
              {opening && <Loader2 className="animate-spin" data-icon="inline-start" />} Pay now
            </Button>
            {confirmCancel ? (
              <Button size="xl" variant="destructive" onClick={cancel} disabled={cancelling}>
                {cancelling && <Loader2 className="animate-spin" data-icon="inline-start" />} Yes, cancel order
              </Button>
            ) : (
              <Button size="xl" variant="outline" className="bg-card" onClick={() => setConfirmCancel(true)}>
                <XCircle data-icon="inline-start" /> Cancel order
              </Button>
            )}
          </div>
        )}
      </div>
      {clientSecret && stripe && (
        <div className="mt-6">
          <Elements stripe={stripe} options={{ clientSecret, appearance: stripeAppearance(dark), fonts: ELEMENTS_FONTS }}>
            <PayForm orderId={order.id} total={order.totals.total} />
          </Elements>
        </div>
      )}
    </section>
  )
}

function PayForm({ orderId, total }: { orderId: string; total: number }) {
  const stripe = useStripe()
  const elements = useElements()
  const navigate = useNavigate()
  const [paying, setPaying] = useState(false)
  const [payError, setPayError] = useState<string | null>(null)

  const pay = async () => {
    if (!stripe || !elements) return
    setPaying(true)
    setPayError(null)
    const { error } = await stripe.confirmPayment({
      elements,
      confirmParams: { return_url: `${window.location.origin}${orderSuccessPath(orderId)}` },
      redirect: "if_required",
    })
    setPaying(false)
    if (error) {
      setPayError(error.message ?? "Your payment could not be completed. Please try again.")
      return
    }
    if (isCheckoutOrder(orderId)) finishCheckout()
    navigate(orderSuccessPath(orderId))
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-card p-4">
        <PaymentElement options={{ layout: "tabs" }} />
      </div>
      {payError && (
        <p className="flex items-center gap-2 text-sm text-destructive" role="alert">
          <AlertCircle className="size-4 shrink-0" aria-hidden /> {payError}
        </p>
      )}
      <Button size="xl" variant="gradient" className="w-full sm:w-auto" onClick={pay} disabled={paying || !stripe}>
        {paying && <Loader2 className="animate-spin" data-icon="inline-start" />} Pay {formatPrice(total)}
      </Button>
    </div>
  )
}
