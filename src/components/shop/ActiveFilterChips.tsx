import { X } from "lucide-react"
import { AnimatePresence, motion } from "framer-motion"
import { getCategoryBySlug } from "@/data"
import { activeFilterCount, type ShopFilters } from "@/lib/shop-filters"
import { formatPrice } from "@/lib/format"

type Chip = { key: string; label: string; remove: Partial<ShopFilters> }

function chipsFor(f: ShopFilters): Chip[] {
  const chips: Chip[] = []
  for (const slug of f.categories) {
    chips.push({
      key: `cat-${slug}`,
      label: getCategoryBySlug(slug)?.name ?? slug,
      remove: { categories: f.categories.filter((c) => c !== slug) },
    })
  }
  if (f.min !== null || f.max !== null) {
    const label =
      f.min !== null && f.max !== null
        ? `${formatPrice(f.min)} to ${formatPrice(f.max)}`
        : f.min !== null
          ? `From ${formatPrice(f.min)}`
          : `Up to ${formatPrice(f.max!)}`
    chips.push({ key: "price", label, remove: { min: null, max: null } })
  }
  if (f.type) chips.push({ key: "type", label: f.type === "service" ? "Services" : "Products", remove: { type: null } })
  // No reviews yet, so there is no rating filter
  // if (f.rating !== null) chips.push({ key: "rating", label: `${f.rating}+ stars`, remove: { rating: null } })
  if (f.inStock) chips.push({ key: "stock", label: "In stock", remove: { inStock: false } })
  return chips
}

type ActiveFilterChipsProps = {
  filters: ShopFilters
  update: (patch: Partial<ShopFilters>) => void
  clearAll: () => void
}

/** Removable chips for every active filter, plus "Clear all". */
export function ActiveFilterChips({ filters, update, clearAll }: ActiveFilterChipsProps) {
  const chips = chipsFor(filters)
  if (chips.length === 0) return null

  return (
    <ul className="flex flex-wrap items-center gap-2" aria-label="Active filters">
      <AnimatePresence initial={false}>
        {chips.map((c) => (
          <motion.li
            key={c.key}
            layout
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ duration: 0.15 }}
          >
            <button
              type="button"
              onClick={() => update(c.remove)}
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-secondary pr-2 pl-3 text-sm font-medium text-secondary-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
              aria-label={`Remove filter: ${c.label}`}
            >
              {c.label}
              <X className="size-3.5" aria-hidden />
            </button>
          </motion.li>
        ))}
      </AnimatePresence>
      {activeFilterCount(filters) > 1 && (
        <li>
          <button type="button" onClick={clearAll} className="h-8 px-2 text-sm font-semibold text-primary hover:underline">
            Clear all
          </button>
        </li>
      )}
    </ul>
  )
}
