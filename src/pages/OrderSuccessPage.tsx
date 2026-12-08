import { useEffect } from "react"
import { Link, useLocation } from "react-router-dom"
import { motion } from "framer-motion"
import confetti from "canvas-confetti"
import { CalendarCheck, Check, Mail, MapPin, Package, Receipt } from "lucide-react"
import { Button } from "@/components/ui/button"
import { EmptyCart } from "@/components/cart/EmptyCart"
import { SummaryRows } from "@/components/cart/SummaryRows"
import { imageAt } from "@/data/unsplash"
import { useOrdersStore, type Order } from "@/stores/orders"
import { countryName } from "@/lib/checkout-schema"
import { shippingMethods } from "@/lib/pricing"
import { serviceKickoff } from "@/lib/delivery"
import { formatPrice } from "@/lib/format"

const BRAND_COLORS = ["#7c3aed", "#ec4899", "#a78bfa", "#f5f3ff", "#5b21b6"]

function celebrate() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
  const burst = (x: number, angle: number) =>
    confetti({ particleCount: 70, spread: 70, startVelocity: 55, angle, origin: { x, y: 0.7 }, colors: BRAND_COLORS, disableForReducedMotion: true })
  burst(0.1, 60)
  burst(0.9, 120)
  window.setTimeout(() => confetti({ particleCount: 90, spread: 110, origin: { y: 0.45 }, colors: BRAND_COLORS, disableForReducedMotion: true }), 280)
}

export default function OrderSuccessPage() {
  const location = useLocation()
  const orders = useOrdersStore((s) => s.orders)
  const orderId = (location.state as { orderId?: string } | null)?.orderId
  // Fall back to the latest order if the page is reloaded
  const order = orders.find((o) => o.id === orderId) ?? orders[0]

  if (!order) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <div className="rounded-3xl border bg-card p-6 text-center shadow-soft sm:p-10">
          <h1 className="text-2xl">No recent order found</h1>
          <p className="mt-2 mb-8 text-sm text-muted-foreground">Once you place an order, its confirmation shows up here.</p>
          <EmptyCart />
        </div>
      </div>
    )
  }
  return <Confirmation order={order} fresh={order.id === orderId} />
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
            <p className="font-semibold">Paid with {order.paymentLabel}</p>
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
          <Link to="/account">View your orders</Link>
        </Button>
      </div>
    </div>
  )
}
