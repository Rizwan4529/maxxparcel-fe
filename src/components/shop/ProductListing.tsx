import { useMemo, useState } from "react"
import { motion } from "framer-motion"
import { SlidersHorizontal } from "lucide-react"
import { products as allProducts } from "@/data"
import type { CategorySlug } from "@/data/types"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Label } from "@/components/ui/label"
import { ProductCard } from "@/components/shop/ProductCard"
import { FilterPanel } from "@/components/shop/FilterPanel"
import { SortSelect } from "@/components/shop/SortSelect"
import { ActiveFilterChips } from "@/components/shop/ActiveFilterChips"
import { EmptyResults } from "@/components/shop/EmptyResults"
import { useShopFilters } from "@/hooks/use-shop-filters"
import {
  SORT_OPTIONS,
  activeFilterCount,
  applyFilters,
  baseProducts,
  filtersToParams,
  priceCeiling,
  type SortKey,
} from "@/lib/shop-filters"
import { searchProducts } from "@/data"

const PAGE_SIZE = 8

type ProductListingProps = {
  /** Limit the listing to one category (category pages) */
  category?: CategorySlug
}

/** Product grid with URL-synced filters, sorting, chips, empty state and "Load more". */
export function ProductListing({ category }: ProductListingProps) {
  const { filters, update, clearAll } = useShopFilters()
  const [sheetOpen, setSheetOpen] = useState(false)

  const base = useMemo(() => baseProducts(allProducts, category), [category])
  // Counts in the filter panel reflect the search query but not other filters
  const pool = useMemo(() => (filters.q ? searchProducts(filters.q, base) : base), [base, filters.q])
  const results = useMemo(() => applyFilters(base, filters), [base, filters])
  const priceMax = useMemo(() => priceCeiling(base), [base])
  const filterCount = activeFilterCount(filters)
  // Reset "Load more" whenever the filters change
  const resultsKey = filtersToParams(filters).toString()

  const panel = (
    <FilterPanel
      filters={filters}
      update={update}
      pool={pool}
      priceMax={priceMax}
      hideCategory={Boolean(category)}
      hideType={Boolean(category)}
    />
  )

  return (
    <div className="grid gap-8 lg:grid-cols-[260px_minmax(0,1fr)]">
      {/* Desktop sidebar */}
      <aside aria-label="Filters" className="hidden lg:block">
        <div className="sticky top-[136px] max-h-[calc(100dvh-152px)] overflow-y-auto overscroll-contain rounded-2xl border bg-card p-5 shadow-soft [scrollbar-width:thin]">
          <div className="mb-1 flex items-center justify-between">
            <h2 className="font-sans text-base font-bold tracking-normal">Filters</h2>
            {filterCount > 0 && (
              <button type="button" onClick={clearAll} className="text-sm font-semibold text-primary hover:underline">
                Clear all
              </button>
            )}
          </div>
          {panel}
        </div>
      </aside>

      <div className="min-w-0">
        {/* Toolbar */}
        <div className="mb-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm text-muted-foreground" aria-live="polite">
              <strong className="font-semibold text-foreground">{results.length}</strong>{" "}
              {results.length === 1 ? "result" : "results"}
            </p>
            <SortSelect value={filters.sort} onChange={(sort) => update({ sort })} className="hidden md:flex" />
          </div>
          <ActiveFilterChips filters={filters} update={update} clearAll={clearAll} />
        </div>

        {results.length === 0 ? (
          <EmptyResults query={filters.q || undefined} hasFilters={filterCount > 0} onClearFilters={clearAll} />
        ) : (
          <Results key={resultsKey} items={results} />
        )}
      </div>

      {/* Mobile: sticky "Filter & sort" button + bottom sheet */}
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 flex justify-center md:bottom-6 lg:hidden">
        <Button
          size="xl"
          onClick={() => setSheetOpen(true)}
          className="pointer-events-auto rounded-full bg-ink px-6 text-white shadow-lift ring-1 ring-white/20 hover:bg-ink/90 dark:bg-white dark:text-ink dark:hover:bg-white/90"
        >
          <SlidersHorizontal data-icon="inline-start" />
          Filter & sort
          {filterCount > 0 && (
            <span className="grid size-6 place-items-center rounded-full bg-brand-accent text-xs font-bold text-white">
              {filterCount}
            </span>
          )}
        </Button>
      </div>

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent side="bottom" className="max-h-[88dvh] gap-0 rounded-t-3xl p-0">
          <SheetHeader className="border-b px-5 py-4">
            <SheetTitle className="font-heading text-lg font-extrabold">Filter & sort</SheetTitle>
            <SheetDescription className="sr-only">Narrow down products and choose the order</SheetDescription>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto px-5 py-2">
            <fieldset className="border-b py-4">
              <legend className="mb-3 text-[0.95rem] font-semibold">Sort by</legend>
              <RadioGroup value={filters.sort} onValueChange={(v) => update({ sort: v as SortKey })} className="gap-1">
                {SORT_OPTIONS.map((o) => (
                  <div key={o.value} className="flex items-center gap-3 px-1 py-1.5">
                    <RadioGroupItem value={o.value} id={`m-sort-${o.value}`} className="size-[18px]" />
                    <Label htmlFor={`m-sort-${o.value}`} className="flex-1 cursor-pointer text-sm font-normal">
                      {o.label}
                    </Label>
                  </div>
                ))}
              </RadioGroup>
            </fieldset>
            {panel}
          </div>
          <SheetFooter className="flex-row gap-3 border-t p-4">
            <Button size="xl" variant="outline" className="flex-1" onClick={clearAll} disabled={filterCount === 0}>
              Clear all
            </Button>
            <Button size="xl" className="flex-[2]" onClick={() => setSheetOpen(false)}>
              Show {results.length} {results.length === 1 ? "result" : "results"}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  )
}

function Results({ items }: { items: typeof allProducts }) {
  const [visible, setVisible] = useState(PAGE_SIZE)
  const [prevVisible, setPrevVisible] = useState(0)
  const shown = items.slice(0, visible)
  const remaining = items.length - shown.length

  return (
    <>
      <ul className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 xl:grid-cols-4">
        {shown.map((p, i) => (
          <motion.li
            key={p.id}
            initial={i >= prevVisible ? { opacity: 0, y: 16 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: i >= prevVisible ? (i - prevVisible) * 0.04 : 0 }}
          >
            <ProductCard product={p} />
          </motion.li>
        ))}
      </ul>

      <div className="mt-10 flex flex-col items-center gap-3">
        <p className="text-sm text-muted-foreground">
          Showing {shown.length} of {items.length}
        </p>
        <div className="h-1 w-48 overflow-hidden rounded-full bg-muted" aria-hidden>
          <div className="h-full rounded-full bg-brand-gradient transition-[width] duration-500" style={{ width: `${(shown.length / items.length) * 100}%` }} />
        </div>
        {remaining > 0 && (
          <Button
            size="xl"
            variant="outline"
            className="mt-2 min-w-48 rounded-full bg-card"
            onClick={() => {
              setPrevVisible(visible)
              setVisible((v) => v + PAGE_SIZE)
            }}
          >
            Load {Math.min(PAGE_SIZE, remaining)} more
          </Button>
        )}
      </div>
    </>
  )
}
