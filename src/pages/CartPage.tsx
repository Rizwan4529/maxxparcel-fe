import { Link } from "react-router-dom"
import { Lock, RotateCcw, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Breadcrumbs } from "@/components/shop/Breadcrumbs"
import { CartLineItem } from "@/components/cart/CartLineItem"
import { FreeShippingProgress } from "@/components/cart/FreeShippingProgress"
import { PromoCodeField } from "@/components/cart/PromoCodeField"
import { SummaryRows } from "@/components/cart/SummaryRows"
import { ExpressCheckout } from "@/components/cart/ExpressCheckout"
import { EmptyCart } from "@/components/cart/EmptyCart"
import { UnavailableNotice } from "@/components/cart/UnavailableNotice"
import { PaymentIcons } from "@/components/icons/PaymentIcons"
import { cartItemCount, useBuyableItems, useCartStore, useUnavailableCount } from "@/stores/cart"
import { computeTotals } from "@/lib/pricing"
import { formatPrice } from "@/lib/format"
import { STORE } from "@/lib/store-config"
import { usePageMeta } from "@/hooks/use-page-meta"

export default function CartPage() {
  usePageMeta({ title: "Your cart", noindex: true })
  const items = useCartStore((s) => s.items)
  const promoCode = useCartStore((s) => s.promoCode)
  const buyable = useBuyableItems()
  const unavailable = useUnavailableCount()
  const totals = computeTotals(buyable, promoCode)
  const count = cartItemCount(buyable)

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 md:py-10 lg:px-8">
      <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Cart" }]} />
      <h1 className="mt-3 mb-8 text-3xl sm:text-4xl">
        Your cart {count > 0 && <span className="font-sans text-xl font-medium text-muted-foreground">({count} {count === 1 ? "item" : "items"})</span>}
      </h1>

      {items.length === 0 ? (
        <div className="mx-auto max-w-md rounded-3xl border bg-card p-6 shadow-soft sm:p-10">
          <EmptyCart />
        </div>
      ) : (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start">
          <section aria-labelledby="cart-items-title" className="rounded-3xl border bg-card px-5 shadow-soft sm:px-6">
            <h2 id="cart-items-title" className="sr-only">
              Items in your cart
            </h2>
            <div className="space-y-3 pt-5">
              <UnavailableNotice count={unavailable} />
              <FreeShippingProgress totals={totals} />
            </div>
            <ul className="divide-y">
              {items.map((item) => (
                <CartLineItem key={item.id} item={item} />
              ))}
            </ul>
          </section>

          <aside aria-labelledby="summary-title" className="space-y-4 lg:sticky lg:top-36">
            <div className="space-y-5 rounded-3xl border bg-card p-5 shadow-soft sm:p-6">
              <h2 id="summary-title" className="text-xl">
                Order summary
              </h2>
              <PromoCodeField />
              <SummaryRows totals={totals} promoCode={promoCode} shippingLabel={`From ${formatPrice(totals.shipping)}`} />
              {buyable.length > 0 ? (
                <Button size="xl" variant="gradient" className="h-13 w-full text-base" asChild>
                  <Link to="/checkout">
                    <Lock data-icon="inline-start" /> Checkout
                  </Link>
                </Button>
              ) : (
                <Button size="xl" variant="gradient" className="h-13 w-full text-base" disabled>
                  <Lock data-icon="inline-start" /> Checkout
                </Button>
              )}
              <ExpressCheckout>
                {(buttons) => (
                  <div className="space-y-5">
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span className="h-px flex-1 bg-border" />
                      Express checkout
                      <span className="h-px flex-1 bg-border" />
                    </div>
                    {buttons}
                  </div>
                )}
              </ExpressCheckout>
            </div>
            <ul className="space-y-2.5 px-2 text-sm text-muted-foreground">
              <li className="flex items-center gap-2.5">
                <ShieldCheck className="size-4 text-primary" aria-hidden /> Secure, encrypted payment with Stripe
              </li>
              <li className="flex items-center gap-2.5">
                <RotateCcw className="size-4 text-primary" aria-hidden /> {STORE.returnDays}-day returns on physical
                products
              </li>
            </ul>
            <PaymentIcons className="px-2" />
          </aside>
        </div>
      )}
    </div>
  )
}
