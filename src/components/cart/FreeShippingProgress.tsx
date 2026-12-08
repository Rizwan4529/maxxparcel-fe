import { Truck, PartyPopper } from "lucide-react"
import { motion } from "framer-motion"
import type { Totals } from "@/lib/pricing"
import { formatPrice } from "@/lib/format"
import { STORE } from "@/lib/store-config"

/** "You're $25 away from free shipping" bar. Hidden when the cart is services only. */
export function FreeShippingProgress({ totals }: { totals: Totals }) {
  if (!totals.hasPhysical) return null
  const unlocked = totals.freeShippingRemaining === 0
  const pct = Math.min(100, (totals.physicalSubtotal / STORE.freeShippingThreshold) * 100)

  return (
    <div className="rounded-2xl bg-secondary/70 p-3.5" role="status" aria-live="polite">
      <p className="flex items-center gap-2 text-sm font-medium text-secondary-foreground">
        {unlocked ? (
          <>
            <PartyPopper className="size-4 shrink-0" aria-hidden /> You've unlocked free shipping!
          </>
        ) : (
          <>
            <Truck className="size-4 shrink-0" aria-hidden />
            <span>
              You're <strong className="font-bold">{formatPrice(totals.freeShippingRemaining)}</strong> away from free
              shipping
            </span>
          </>
        )}
      </p>
      <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-white/80 dark:bg-white/10" aria-hidden>
        <motion.div
          className={unlocked ? "h-full rounded-full bg-success" : "h-full rounded-full bg-brand-gradient"}
          initial={false}
          animate={{ width: `${pct}%` }}
          transition={{ type: "spring", stiffness: 120, damping: 20 }}
        />
      </div>
    </div>
  )
}
