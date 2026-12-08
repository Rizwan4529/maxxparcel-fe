import { categories } from "@/data/categories"
import { products } from "@/data/products"
import type { CategorySlug, Product } from "@/data/types"

export { categories, products }
export type * from "@/data/types"

export const getCategoryBySlug = (slug: string) => categories.find((c) => c.slug === slug)

export const getProductBySlug = (slug: string) => products.find((p) => p.slug === slug)

export const getProductById = (id: string) => products.find((p) => p.id === id)

export const getProductsByCategory = (slug: CategorySlug) => products.filter((p) => p.category === slug)

/** Percentage saved vs compareAtPrice, rounded, or 0 when not on sale. */
export function discountPercent(product: Pick<Product, "price" | "compareAtPrice">) {
  const { price, compareAtPrice } = product
  if (!compareAtPrice || compareAtPrice <= price) return 0
  return Math.round(((compareAtPrice - price) / compareAtPrice) * 100)
}

export const isOnSale = (p: Product) => discountPercent(p) > 0

export const isInStock = (p: Pick<Product, "type" | "stock">) => p.type === "service" || (p.stock ?? 0) > 0

/** Simple ranked text search across title, brand, category and tags. */
export function searchProducts(query: string, list: Product[] = products) {
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean)
  if (terms.length === 0) return []
  return list
    .map((p) => {
      const category = categories.find((c) => c.slug === p.category)?.name ?? ""
      const title = p.title.toLowerCase()
      const haystack = [p.title, p.brand, category, p.shortDescription, ...p.tags].join(" ").toLowerCase()
      if (!terms.every((t) => haystack.includes(t))) return null
      const score = terms.reduce((s, t) => s + (title.includes(t) ? 3 : 1), 0) + p.soldCount / 10000
      return { p, score }
    })
    .filter((r): r is { p: Product; score: number } => r !== null)
    .sort((a, b) => b.score - a.score)
    .map((r) => r.p)
}

export const bestSellers = () => [...products].sort((a, b) => b.soldCount - a.soldCount)

export const flashDeals = () =>
  products.filter((p) => discountPercent(p) >= 10).sort((a, b) => discountPercent(b) - discountPercent(a))
