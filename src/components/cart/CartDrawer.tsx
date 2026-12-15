import { Link, useNavigate } from "react-router-dom"
import { Lock } from "lucide-react"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { CartLineItem } from "@/components/cart/CartLineItem"
import { FreeShippingProgress } from "@/components/cart/FreeShippingProgress"
import { PromoCodeField } from "@/components/cart/PromoCodeField"
import { SummaryRows } from "@/components/cart/SummaryRows"
import { ExpressCheckout } from "@/components/cart/ExpressCheckout"
import { EmptyCart } from "@/components/cart/EmptyCart"
import { UnavailableNotice } from "@/components/cart/UnavailableNotice"
import { cartItemCount, useBuyableItems, useCartStore, useUnavailableCount } from "@/stores/cart"
import { useUIStore } from "@/stores/ui"
import { computeTotals } from "@/lib/pricing"
import { formatPrice } from "@/lib/format"

/** Slide-out cart, opened from the header and after adding to cart. */
export function CartDrawer() {
  const open = useUIStore((s) => s.cartOpen)
  const setOpen = useUIStore((s) => s.setCartOpen)
  const items = useCartStore((s) => s.items)
  const promoCode = useCartStore((s) => s.promoCode)
  const navigate = useNavigate()
  const buyable = useBuyableItems()
  const unavailable = useUnavailableCount()
  const totals = computeTotals(buyable, promoCode)
  const count = cartItemCount(buyable)
  const close = () => setOpen(false)

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent
        side="right"
        className="w-full gap-0 p-0 outline-none sm:max-w-md"
        // Focus the panel itself, not the first remove button
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          ;(e.currentTarget as HTMLElement | null)?.focus()
        }}
      >
        <SheetHeader className="border-b px-5 py-4">
          <SheetTitle className="font-heading text-lg font-extrabold">
            Your cart {count > 0 && <span className="font-sans text-base font-medium text-muted-foreground">({count})</span>}
          </SheetTitle>
          <SheetDescription className="sr-only">Review the items in your cart and check out</SheetDescription>
        </SheetHeader>

        {items.length === 0 ? (
          <div className="flex-1 overflow-y-auto px-5 py-10">
            <EmptyCart onNavigate={close} />
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-5">
              <div className="space-y-3 pt-4">
                <UnavailableNotice count={unavailable} />
                <FreeShippingProgress totals={totals} />
              </div>
              <ul className="divide-y">
                {items.map((item) => (
                  <CartLineItem key={item.id} item={item} compact onNavigate={close} />
                ))}
              </ul>
            </div>

            <div className="space-y-4 border-t bg-card px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <PromoCodeField />
              <SummaryRows totals={totals} promoCode={promoCode} shippingLabel={`From ${formatPrice(totals.shipping)}`} />
              <Button
                size="xl"
                className="h-12 w-full text-base"
                disabled={buyable.length === 0}
                onClick={() => {
                  close()
                  navigate("/checkout")
                }}
              >
                <Lock data-icon="inline-start" /> Checkout
              </Button>
              <ExpressCheckout>
                {(buttons) => (
                  <div className="space-y-4">
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span className="h-px flex-1 bg-border" />
                      or pay faster with
                      <span className="h-px flex-1 bg-border" />
                    </div>
                    {buttons}
                  </div>
                )}
              </ExpressCheckout>
              <Link to="/cart" onClick={close} className="block text-center text-sm font-medium text-primary hover:underline">
                View full cart
              </Link>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
