import type { ProductBadge } from "@/data/types"
import { cn } from "@/lib/utils"

const styles: Record<ProductBadge, string> = {
  "Best Seller": "bg-ink text-white dark:bg-white dark:text-ink",
  "Hot Deal": "bg-[#be185d] text-white",
  New: "bg-primary text-primary-foreground",
  "Limited Stock": "bg-warning text-ink",
  "Top Rated": "bg-white text-ink ring-1 ring-line",
  "Staff Pick": "bg-brand-light text-ink",
}

export function ProductBadges({ badges, max = 2, className }: { badges: ProductBadge[]; max?: number; className?: string }) {
  if (badges.length === 0) return null
  return (
    <ul className={cn("flex flex-wrap gap-1.5", className)} aria-label="Product highlights">
      {badges.slice(0, max).map((b) => (
        <li key={b} className={cn("rounded-full px-2.5 py-1 text-[11px] leading-none font-semibold whitespace-nowrap shadow-sm", styles[b])}>
          {b}
        </li>
      ))}
    </ul>
  )
}
