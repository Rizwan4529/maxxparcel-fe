import { cn } from "@/lib/utils"
import { formatPrice } from "@/lib/format"
import { discountPercent } from "@/data"

type PriceProps = {
  price: number
  compareAtPrice?: number
  size?: "sm" | "md" | "lg" | "xl"
  /** Show the "Save X%" tag next to the price */
  showSave?: boolean
  className?: string
}

const sizes = { sm: "text-base", md: "text-lg", lg: "text-2xl", xl: "text-4xl" }

/** Price with struck-through compare-at price and an optional "Save X%" tag. */
export function Price({ price, compareAtPrice, size = "md", showSave = true, className }: PriceProps) {
  const off = discountPercent({ price, compareAtPrice })
  return (
    <div className={cn("flex flex-wrap items-baseline gap-x-2 gap-y-1", className)}>
      <span className={cn("font-price leading-none", sizes[size], off > 0 && "text-foreground")}>
        <span className="sr-only">{off > 0 ? "Sale price " : "Price "}</span>
        {formatPrice(price)}
      </span>
      {off > 0 && (
        <>
          <s className="text-sm text-muted-foreground">
            <span className="sr-only">Was </span>
            {formatPrice(compareAtPrice!)}
          </s>
          {showSave && (
            <span className="rounded-md bg-brand-accent/10 px-1.5 py-0.5 text-xs font-semibold text-brand-accent-ink">
              Save {off}%
            </span>
          )}
        </>
      )}
    </div>
  )
}
