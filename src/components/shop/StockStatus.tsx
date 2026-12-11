import { CircleCheck, Clock, Flame, CircleX } from "lucide-react"
import type { Product } from "@/data/types"
import { cn } from "@/lib/utils"

/** "Only 3 left" for low stock, "In stock", "Sold out", or delivery time for services. */
export function StockStatus({ product, className }: { product: Product; className?: string }) {
  const base = cn("flex items-center gap-1.5 text-xs font-medium", className)

  if (product.type === "service") {
    return (
      <p className={cn(base, "text-muted-foreground")}>
        <Clock className="size-3.5" aria-hidden /> {product.deliveryTime ? `Delivered in ${product.deliveryTime}` : "Delivered online"}
      </p>
    )
  }
  const stock = product.stock ?? 0
  if (stock === 0) {
    return (
      <p className={cn(base, "text-muted-foreground")}>
        <CircleX className="size-3.5" aria-hidden /> Sold out
      </p>
    )
  }
  if (stock <= 5) {
    return (
      <p className={cn(base, "text-brand-accent-ink")}>
        <Flame className="size-3.5" aria-hidden /> Only {stock} left
      </p>
    )
  }
  return (
    <p className={cn(base, "text-success-ink")}>
      <CircleCheck className="size-3.5" aria-hidden /> In stock
    </p>
  )
}
