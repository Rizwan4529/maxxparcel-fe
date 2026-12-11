import { useState } from "react"
import { Link } from "react-router-dom"
import { AnimatePresence, motion } from "framer-motion"
import { ChevronDown, ShoppingBag } from "lucide-react"
import { imageAt } from "@/data/unsplash"
import { PromoCodeField } from "@/components/cart/PromoCodeField"
import { SummaryRows } from "@/components/cart/SummaryRows"
import type { CartItem } from "@/stores/cart"
import type { Totals } from "@/lib/pricing"
import { formatPrice } from "@/lib/format"
import { cn } from "@/lib/utils"

type CheckoutSummaryProps = {
  items: CartItem[]
  totals: Totals
  promoCode: string | null
}

function SummaryBody({ items, totals, promoCode }: CheckoutSummaryProps) {
  return (
    <div className="space-y-5">
      <ul className="space-y-3">
        {items.map((i) => (
          <li key={i.id} className="flex items-center gap-3">
            <div className="relative shrink-0">
              <img src={imageAt(i.image, 140)} alt="" className="size-14 rounded-xl border bg-muted object-cover" />
              <span className="absolute -top-2 -right-2 grid size-5 place-items-center rounded-full bg-ink text-[11px] font-bold text-white ring-2 ring-card dark:bg-white dark:text-ink">
                {i.quantity}
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-sm leading-snug font-medium">{i.title}</p>
              {i.type === "service" && i.deliveryTime && <p className="text-xs text-muted-foreground">Delivered in {i.deliveryTime}</p>}
            </div>
            <span className="text-sm font-semibold tabular-nums">{formatPrice(i.price * i.quantity)}</span>
          </li>
        ))}
      </ul>
      <PromoCodeField />
      <SummaryRows totals={totals} promoCode={promoCode} />
    </div>
  )
}

/** Desktop: sticky card on the right. Mobile: collapsible bar at the top. */
export function CheckoutSummary(props: CheckoutSummaryProps) {
  const [open, setOpen] = useState(false)
  return (
    <>
      {/* Mobile */}
      <div className="rounded-2xl border bg-card shadow-soft lg:hidden">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="mobile-order-summary"
          className="flex w-full items-center justify-between gap-3 px-4 py-3.5"
        >
          <span className="flex items-center gap-2 text-sm font-semibold text-primary">
            <ShoppingBag className="size-4" aria-hidden />
            {open ? "Hide" : "Show"} order summary
            <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden />
          </span>
          <span className="font-price text-lg">{formatPrice(props.totals.total)}</span>
        </button>
        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              id="mobile-order-summary"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="overflow-hidden"
            >
              <div className="border-t px-4 py-4">
                <SummaryBody {...props} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Desktop */}
      <aside aria-labelledby="checkout-summary-title" className="hidden lg:sticky lg:top-36 lg:block">
        <div className="rounded-3xl border bg-card p-6 shadow-soft">
          <div className="mb-5 flex items-center justify-between">
            <h2 id="checkout-summary-title" className="text-lg">
              Order summary
            </h2>
            <Link to="/cart" className="text-sm font-medium text-primary hover:underline">
              Edit cart
            </Link>
          </div>
          <SummaryBody {...props} />
        </div>
      </aside>
    </>
  )
}
