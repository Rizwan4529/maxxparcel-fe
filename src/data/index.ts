import type { CategorySlug, Product, Category } from "@/data/types"
import { api, apiAll } from "@/lib/api"
import { PLACEHOLDER_IMAGE, toCategory, toProduct, type ApiCategory, type ApiProduct } from "@/data/adapters"

export type * from "@/data/types"

/**
 * The live catalogue, loaded from the API before the storefront renders (see the root route's loader).
 * These arrays keep their identity and are refilled in place, so every module that imported them sees the data.
 */
export const categories: Category[] = []
export const products: Product[] = []

let loading: Promise<void> | null = null
let loaded = false

/** Load categories and every product for sale once per visit (later calls reuse it). */
export function loadCatalog(force = false) {
  if (loaded && !force) return Promise.resolve()
  loading ??= (async () => {
    const [apiCategories, apiProducts] = await Promise.all([
      apiAll<ApiCategory>("marketplace/v1/category/public/"),
      apiAll<ApiProduct>("marketplace/v1/product/public/", { status: "Sale" }),
    ])
    // The list holds parents and sub-categories alike, in the admin's order
    const unique = apiCategories.filter((c, i) => apiCategories.findIndex((x) => x.id === c.id) === i)
    categories.splice(0, categories.length, ...unique.map(toCategory))
    products.splice(0, products.length, ...apiProducts.map(toProduct))
    loaded = true
  })().finally(() => {
    loading = null
  })
  return loading
}

/**
 * Fetch one product fresh (stock, price) by slug or id, and keep the catalogue in step.
 * Emails link to /product/<id>, the storefront to /product/<slug>. Returns null when it doesn't exist.
 */
export async function fetchProduct(slugOrId: string) {
  const query = /^\d+$/.test(slugOrId) ? { id: slugOrId } : { slug: slugOrId }
  try {
    const product = toProduct(await api<ApiProduct>("marketplace/v1/product/public/", { query, auth: false }))
    const index = products.findIndex((p) => p.id === product.id)
    if (index >= 0) products[index] = product
    return product
  } catch {
    return getProductBySlug(slugOrId) ?? getProductById(slugOrId) ?? null
  }
}

export const getCategoryBySlug = (slug: string) => categories.find((c) => c.slug === slug)

export const getProductBySlug = (slug: string) => products.find((p) => p.slug === slug)

export const getProductById = (id: string) => products.find((p) => p.id === id)

/** Top-level categories, in the admin's order (menus, footer, filters). */
export const topCategories = () => categories.filter((c) => !c.parentId)

/** The category's slug plus its sub-categories' slugs: a parent category shows its children's products too. */
export function categoryFamily(slug: CategorySlug) {
  const category = getCategoryBySlug(slug)
  if (!category) return [slug]
  return [slug, ...categories.filter((c) => c.parentId === category.id).map((c) => c.slug)]
}

export const getProductsByCategory = (slug: CategorySlug) => {
  const family = categoryFamily(slug)
  return products.filter((p) => family.includes(p.category))
}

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

/** Most products the homepage hero rotates through */
export const HERO_LIMIT = 10

/**
 * The homepage hero, the same rule as the API (maxxparcel-be apps/marketplace/hero.py): the admin's picks a customer
 * can buy and that have a photo, by position (ties: the earlier pick), at most 10. The first is the "Product of the
 * week". With no picks: the biggest deal, else the best seller.
 */
export function heroProducts() {
  const picks = products
    .filter((p) => p.heroOrder !== undefined && isInStock(p) && p.images[0] !== PLACEHOLDER_IMAGE)
    .sort((a, b) => a.heroOrder! - b.heroOrder! || Number(a.id) - Number(b.id))
  if (picks.length) return picks.slice(0, HERO_LIMIT)
  const one = flashDeals().find(isInStock) ?? bestSellers().find(isInStock) ?? products[0]
  return one ? [one] : []
}

export const heroProduct = () => heroProducts()[0]

export const flashDeals = () =>
  products.filter((p) => discountPercent(p) >= 10).sort((a, b) => discountPercent(b) - discountPercent(a))

/**
 * "Frequently bought together": the two best-selling in-stock products of the same kind (physical or service)
 * from other categories.
 */
export function bundleCompanions(product: Product) {
  return bestSellers()
    .filter((p) => p.id !== product.id && p.type === product.type && p.category !== product.category && isInStock(p))
    .slice(0, 2)
}
