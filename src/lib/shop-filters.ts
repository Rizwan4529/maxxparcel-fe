import type { CategorySlug, Product, ProductType } from "@/data/types"
import { categories, categoryFamily, isInStock, searchProducts } from "@/data"

export type SortKey = "popular" | "newest" | "price-asc" | "price-desc"

export const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "popular", label: "Most popular" },
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
]

export const RATING_OPTIONS = [4.5, 4, 3] as const

export type ShopFilters = {
  q: string
  categories: CategorySlug[]
  min: number | null
  max: number | null
  type: ProductType | null
  rating: number | null
  inStock: boolean
  sort: SortKey
}

const SORT_KEYS = new Set(SORT_OPTIONS.map((o) => o.value))

const num = (v: string | null) => {
  if (v === null || v === "") return null
  const n = Number(v)
  return Number.isFinite(n) && n >= 0 ? n : null
}

/** Read filters from the URL query string, ignoring anything invalid. */
export function parseFilters(params: URLSearchParams): ShopFilters {
  const type = params.get("type")
  const sort = params.get("sort") as SortKey | null
  // const rating = num(params.get("rating"))
  return {
    q: params.get("q")?.trim() ?? "",
    categories: (params.get("cat") ?? "")
      .split(",")
      .filter((c): c is CategorySlug => categories.some((x) => x.slug === c)),
    min: num(params.get("min")),
    max: num(params.get("max")),
    type: type === "physical" || type === "service" ? type : null,
    // No reviews yet, so the rating filter is off (see FilterPanel)
    // rating: rating !== null && rating > 0 && rating <= 5 ? rating : null,
    rating: null,
    inStock: params.get("stock") === "1",
    sort: sort && SORT_KEYS.has(sort) ? sort : "popular",
  }
}

/** Write filters back to a query string, leaving out defaults so URLs stay short. */
export function filtersToParams(f: ShopFilters): URLSearchParams {
  const p = new URLSearchParams()
  if (f.q) p.set("q", f.q)
  if (f.categories.length) p.set("cat", f.categories.join(","))
  if (f.min !== null) p.set("min", String(f.min))
  if (f.max !== null) p.set("max", String(f.max))
  if (f.type) p.set("type", f.type)
  if (f.rating !== null) p.set("rating", String(f.rating))
  if (f.inStock) p.set("stock", "1")
  if (f.sort !== "popular") p.set("sort", f.sort)
  return p
}

/** Products available on a page before filters: all, or one category. */
export function baseProducts(all: Product[], category?: CategorySlug) {
  if (!category) return all
  const family = categoryFamily(category)
  return all.filter((p) => family.includes(p.category))
}

export function applyFilters(list: Product[], f: ShopFilters): Product[] {
  let out = f.q ? searchProducts(f.q, list) : list
  if (f.categories.length) {
    const family = f.categories.flatMap(categoryFamily)
    out = out.filter((p) => family.includes(p.category))
  }
  if (f.type) out = out.filter((p) => p.type === f.type)
  if (f.min !== null) out = out.filter((p) => p.price >= f.min!)
  if (f.max !== null) out = out.filter((p) => p.price <= f.max!)
  if (f.rating !== null) out = out.filter((p) => p.rating >= f.rating!)
  if (f.inStock) out = out.filter((p) => isInStock(p))
  return sortProducts(out, f.sort, Boolean(f.q))
}

export function sortProducts(list: Product[], sort: SortKey, keepRelevance = false) {
  const out = [...list]
  switch (sort) {
    case "newest":
      return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    case "price-asc":
      return out.sort((a, b) => a.price - b.price)
    case "price-desc":
      return out.sort((a, b) => b.price - a.price)
    default:
      // Search results arrive ranked by relevance; keep that order for "popular"
      return keepRelevance ? out : out.sort((a, b) => b.soldCount - a.soldCount)
  }
}

/** Upper bound for the price slider, rounded up to a friendly number. */
export function priceCeiling(list: Product[]) {
  const max = Math.max(0, ...list.map((p) => p.price))
  const step = max > 1000 ? 100 : 10
  return Math.ceil(max / step) * step
}

/** Count of active filters (search and sort excluded). */
export function activeFilterCount(f: ShopFilters) {
  return (
    f.categories.length +
    (f.min !== null || f.max !== null ? 1 : 0) +
    (f.type ? 1 : 0) +
    (f.rating !== null ? 1 : 0) +
    (f.inStock ? 1 : 0)
  )
}
