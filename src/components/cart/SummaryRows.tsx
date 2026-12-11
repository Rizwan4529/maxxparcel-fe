import type { Totals } from "@/lib/pricing"
import { formatPrice } from "@/lib/format"
import { cn } from "@/lib/utils"

type SummaryRowsProps = {
  totals: Totals
  promoCode: string | null
  /** Before a shipping method is chosen, show shipping as an estimate */
  shippingLabel?: string
  className?: string
}

export function SummaryRows({ totals, promoCode, shippingLabel, className }: SummaryRowsProps) {
  return (
    <dl className={cn("space-y-2.5 text-sm", className)}>
      <div className="flex justify-between">
        <dt className="text-muted-foreground">Subtotal</dt>
        <dd className="font-medium tabular-nums">{formatPrice(totals.subtotal)}</dd>
      </div>
      {totals.discount > 0 && (
        <div className="flex justify-between text-success-ink">
          <dt>Discount{promoCode ? ` (${promoCode})` : ""}</dt>
          <dd className="font-medium tabular-nums">-{formatPrice(totals.discount)}</dd>
        </div>
      )}
      <div className="flex justify-between">
        <dt className="text-muted-foreground">Shipping</dt>
        <dd className="font-medium tabular-nums">
          {!totals.hasPhysical ? (
            <span className="text-muted-foreground">Not needed for services</span>
          ) : totals.shipping === 0 ? (
            <span className="text-success-ink">Free</span>
          ) : (
            (shippingLabel ?? formatPrice(totals.shipping))
          )}
        </dd>
      </div>
      {totals.tax > 0 && (
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Tax</dt>
          <dd className="font-medium tabular-nums">{formatPrice(totals.tax)}</dd>
        </div>
      )}
      <div className="flex items-baseline justify-between border-t pt-3">
        <dt className="text-base font-semibold">Total</dt>
        <dd className="font-price text-2xl">{formatPrice(totals.total)}</dd>
      </div>
    </dl>
  )
}
