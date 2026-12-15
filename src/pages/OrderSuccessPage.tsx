import { useEffect, useState, type ReactNode } from "react"
import { Link, Navigate, useSearchParams } from "react-router-dom"
import { motion } from "framer-motion"
import confetti from "canvas-confetti"
import { AlertCircle, CalendarCheck, Check, Loader2, Mail, MapPin, Package, Receipt } from "lucide-react"
import { Button } from "@/components/ui/button"
import { SummaryRows } from "@/components/cart/SummaryRows"
import { imageAt } from "@/data/unsplash"
import type { Order } from "@/stores/orders"
import { useIsSignedIn, useUser } from "@/stores/auth"
import { countryName } from "@/lib/checkout-schema"
import { getOrder } from "@/lib/orders"
import { errorMessage } from "@/lib/api"
import { shippingMethods } from "@/lib/pricing"
import { serviceKickoff } from "@/lib/delivery"
import { formatPrice } from "@/lib/format"
import { usePageMeta } from "@/hooks/use-page-meta"

const BRAND_COLORS = ["#7c3aed", "#ec4899", "#a78bfa", "#f5f3ff", "#5b21b6"]

function celebrate() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
  const burst = (x: number, angle: number) =>
    confetti({ particleCount: 70, spread: 70, startVelocity: 55, angle, origin: { x, y: 0.7 }, colors: BRAND_COLORS, disableForReducedMotion: true })
  burst(0.1, 60)
  burst(0.9, 120)
  window.setTimeout(() => confetti({ particleCount: 90, spread: 110, origin: { y: 0.45 }, colors: BRAND_COLORS, disableForReducedMotion: true }), 280)
}

/** Stripe tells the server about the payment a moment after the customer sees it succeed: wait this long for it. */
const POLL_MS = 2000
const POLL_TRIES = 15

/**
 * /order-success?order=<id>. Reached straight after paying, or when Stripe brings the customer back from their
 * bank's check (then redirect_status says how it went).
 */
export default function OrderSuccessPage() {
  usePageMeta({ title: "Order placed", noindex: true })
  const [params] = useSearchParams()
  const signedIn = useIsSignedIn()
  const user = useUser()
  const orderId = params.get("order") ?? ""
  const redirectFailed = params.get("redirect_status") === "failed"
  const [order, setOrder] = useState<Order | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [gaveUp, setGaveUp] = useState(false)

  useEffect(() => {
    if (!signedIn || !orderId) return
    let live = true
    let tries = 0
    let timer = 0
    const load = async () => {
      try {
        const next = await getOrder(orderId, user?.email ?? "")
        if (!live) return
        setOrder(next)
        // Still waiting for Stripe's confirmation: look again shortly
        if (next.awaitingPayment && !redirectFailed) {
          if (++tries < POLL_TRIES) timer = window.setTimeout(load, POLL_MS)
          else setGaveUp(true)
        }
      } catch (e) {
        if (live) setError(errorMessage(e))
      }
    }
    load()
    return () => {
      live = false
      window.clearTimeout(timer)
    }
  }, [signedIn, orderId, user?.email, redirectFailed])

  if (!signedIn) return <Navigate to={`/login?next=${encodeURIComponent(`/order-success?order=${orderId}`)}`} replace />
  if (!orderId) return <Navigate to="/account" replace />

  if (error) {
    return (
      <Notice title="We couldn't load this order">
        {error}
      </Notice>
    )
  }
  if (!order || (order.awaitingPayment && !redirectFailed && !gaveUp)) {
    return (
      <div className="mx-auto grid max-w-md place-items-center px-4 py-24 text-center" role="status">
        <Loader2 className="size-10 animate-spin text-primary" aria-hidden />
        <h1 className="mt-5 text-2xl">Confirming your payment...</h1>
        <p className="mt-2 text-sm text-muted-foreground">This only takes a moment. Please keep this page open.</p>
      </div>
    )
  }
  if (order.awaitingPayment) {
    return (
      <Notice title={redirectFailed ? "Your payment didn't go through" : "We're still waiting for your payment"} orderId={order.id}>
        {redirectFailed
          ? `Order ${order.number} is saved and its items are held for you. You can try paying again from the order page.`
          : `Order ${order.number} is saved. If your bank is still confirming the payment it will update shortly; you'll get an email once it's through.`}
      </Notice>
    )
  }
  if (order.status === "cancelled") {
    return (
      <Notice title="This order was cancelled" orderId={order.id}>
        {`Order ${order.number} was cancelled and nothing was charged.`}
      </Notice>
    )
  }
  return <Confirmation order={order} fresh />
}

function Notice({ title, orderId, children }: { title: string; orderId?: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="rounded-3xl border bg-card p-6 text-center shadow-soft sm:p-10">
        <AlertCircle className="mx-auto size-10 text-warning-ink" aria-hidden />
        <h1 className="mt-4 text-2xl">{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{children}</p>
        <div className="mt-8 flex flex-col gap-3">
          {orderId && (
            <Button size="lg" variant="gradient" asChild>
              <Link to={`/account/orders/${orderId}`}>View order</Link>
            </Button>
          )}
          <Button size="lg" variant="outline" className="bg-card" asChild>
            <Link to="/account">Your orders</Link>
          </Button>
        </div>
      </div>
    </div>
  )
}

function Confirmation({ order, fresh }: { order: Order; fresh: boolean }) {
  useEffect(() => {
    if (fresh) celebrate()
  }, [fresh])

  const hasPhysical = order.totals.hasPhysical
  const method = order.shippingMethod ? shippingMethods(order.totals.physicalSubtotal, new Date(order.createdAt)).find((m) => m.id === order.shippingMethod) : null
  const services = order.items.filter((i) => i.type === "service")

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 md:py-14">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="text-center"
      >
        <motion.span
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", stiffness: 260, damping: 14, delay: 0.15 }}
          className="mx-auto grid size-20 place-items-center rounded-full bg-brand-gradient text-white shadow-glow"
        >
          <Check className="size-10" strokeWidth={3} aria-hidden />
        </motion.span>
        <h1 className="mt-6 text-3xl sm:text-4xl">Thank you for your order!</h1>
        <p className="mt-3 text-muted-foreground">
          Order <strong className="font-price text-foreground">{order.number}</strong> is confirmed. A receipt is on its way to{" "}
          <strong className="font-semibold text-foreground">{order.email}</strong>.
        </p>
      </motion.div>

      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        {hasPhysical && (
          <div className="flex gap-3 rounded-2xl border bg-card p-5">
            <Package className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
            <div className="text-sm">
              <p className="font-semibold">{method?.label ?? "Delivery"}</p>
              <p className="text-muted-foreground">{method?.description}. We'll email tracking when it ships.</p>
            </div>
          </div>
        )}
        {services.length > 0 && (
          <div className="flex gap-3 rounded-2xl border bg-card p-5">
            <CalendarCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
            <div className="text-sm">
              <p className="font-semibold">Kickoff by {serviceKickoff(new Date(order.createdAt))}</p>
              <p className="text-muted-foreground">Check your inbox for a short project brief to fill in.</p>
            </div>
          </div>
        )}
        {order.address && (
          <div className="flex gap-3 rounded-2xl border bg-card p-5">
            <MapPin className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
            <address className="text-sm not-italic">
              <p className="font-semibold">
                {order.address.firstName} {order.address.lastName}
              </p>
              <p className="text-muted-foreground">
                {order.address.line1}
                {order.address.line2 && `, ${order.address.line2}`}
                <br />
                {order.address.city}, {order.address.region} {order.address.postalCode}
                <br />
                {countryName(order.address.country)}
              </p>
            </address>
          </div>
        )}
        <div className="flex gap-3 rounded-2xl border bg-card p-5">
          <Receipt className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
          <div className="text-sm">
            <p className="font-semibold">Payment received</p>
            <p className="flex items-center gap-1.5 text-muted-foreground">
              <Mail className="size-3.5" aria-hidden /> {order.email}
            </p>
          </div>
        </div>
      </div>

      <section aria-labelledby="order-items-title" className="mt-6 rounded-3xl border bg-card p-5 shadow-soft sm:p-7">
        <h2 id="order-items-title" className="mb-4 text-lg">
          Order summary
        </h2>
        <ul className="divide-y">
          {order.items.map((i) => (
            <li key={i.id} className="flex items-center gap-3 py-3">
              <img src={imageAt(i.image, 140)} alt="" className="size-14 rounded-xl border bg-muted object-cover" />
              <div className="min-w-0 flex-1">
                <Link to={`/product/${i.slug}`} className="line-clamp-1 text-sm font-medium hover:text-primary">
                  {i.title}
                </Link>
                <p className="text-xs text-muted-foreground">Qty {i.quantity}</p>
              </div>
              <span className="text-sm font-semibold tabular-nums">{formatPrice(i.price * i.quantity)}</span>
            </li>
          ))}
        </ul>
        <SummaryRows totals={order.totals} promoCode={order.promoCode} className="mt-4 border-t pt-4" />
      </section>

      <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
        <Button size="xl" variant="gradient" asChild>
          <Link to="/shop">Continue shopping</Link>
        </Button>
        <Button size="xl" variant="outline" className="bg-card" asChild>
          <Link to={`/account/orders/${order.id}`}>View your order</Link>
        </Button>
      </div>
    </div>
  )
}
