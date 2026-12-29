import { Link } from "react-router-dom"
import { PackageSearch } from "lucide-react"
import { Button } from "@/components/ui/button"
import { CategoryIcon } from "@/components/shop/CategoryIcon"
import { ProductCard } from "@/components/shop/ProductCard"
import { bestSellers, topCategories } from "@/data"

type EmptyResultsProps = {
  query?: string
  hasFilters: boolean
  onClearFilters: () => void
}

/** Shown when nothing matches: says why, offers a way out, and suggests popular picks. */
export function EmptyResults({ query, hasFilters, onClearFilters }: EmptyResultsProps) {
  return (
    <div className="space-y-10">
      <div className="rounded-2xl border border-dashed bg-card px-6 py-12 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-secondary text-primary">
          <PackageSearch className="size-7" aria-hidden />
        </span>
        <h2 className="mt-4 text-xl">
          {query ? `No results for “${query}”` : "No products match these filters"}
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
          {hasFilters
            ? "Try removing a filter or widening the price range."
            : "Check the spelling, or search for a brand or category like “Ryzen” or “laptop”."}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2 max-sm:w-full max-sm:action-row">
          {hasFilters && (
            <Button size="xl" onClick={onClearFilters}>
              Clear filters
            </Button>
          )}
          {query && (
            <Button size="xl" variant="outline" asChild>
              <Link to="/shop">Browse all products</Link>
            </Button>
          )}
        </div>
        <ul className="mt-8 flex flex-wrap justify-center gap-2" aria-label="Popular categories">
          {topCategories().map((c) => (
            <li key={c.slug}>
              <Link
                to={`/category/${c.slug}`}
                className="inline-flex h-9 items-center gap-2 rounded-full border bg-background px-3.5 text-sm transition-colors hover:border-primary hover:text-primary"
              >
                <CategoryIcon name={c.icon} className="size-4" />
                {c.name}
              </Link>
            </li>
          ))}
        </ul>
      </div>

      <section aria-labelledby="empty-suggestions">
        <h2 id="empty-suggestions" className="mb-4 text-xl">
          Popular right now
        </h2>
        <ul className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 xl:grid-cols-4">
          {bestSellers()
            .slice(0, 4)
            .map((p) => (
              <li key={p.id}>
                <ProductCard product={p} />
              </li>
            ))}
        </ul>
      </section>
    </div>
  )
}
