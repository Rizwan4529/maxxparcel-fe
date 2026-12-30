import { adminRequest } from "@/lib/admin/api"
import { deleteQuery, type BlockedItem } from "@/lib/admin/force-delete"

/** Admin catalogue API: products (marketplace/v1/product/), categories and the pickers they use. */

export type ProductType = "Physical" | "Service" | "Digital"
export const PRODUCT_TYPES: ProductType[] = ["Physical", "Service", "Digital"]

/** The list's status label, worked out by the API from the product's fields */
export type ProductState = "For sale" | "Out of stock" | "In auction" | "Sold" | "On hold" | "Returned" | "Hidden"
export const PRODUCT_STATES: ProductState[] = ["For sale", "Out of stock", "In auction", "Sold", "On hold", "Returned", "Hidden"]

export type CategoryRef = { id: number; name: string; slug: string; parent: { id: number; name: string; slug: string } | null }
export type TagRef = { id: number; name: string; color_code: string }

export type CountryRef = { id: number; name: string }

export type ProductRow = {
  id: number
  title: string
  slug: string
  sku: string
  brand: string
  product_type: ProductType
  status: string
  availability: string
  is_published: boolean
  starting_price: string
  price: string
  on_sale: boolean
  cost: string
  discount: number | null
  discount_end_date: string | null
  stock: number
  track_stock: boolean
  stock_tracked: boolean
  delivery_time: string
  is_home: boolean
  show_in_hero: boolean
  thumbnail: string | null
  category: CategoryRef | null
  tag: TagRef | null
  state: ProductState
  year: number | null
  metal: string
  weight: number | null
  country: CountryRef | null
  /** Waits for the next automatic auction */
  auction_queue: boolean
  /** The auction it's in, or was in last */
  auction: { id: number; title: string; status: "Draft" | "Scheduled" | "Live" | "Ended" } | null
  auctions_attended: number
  /** Its place among the homepage hero picks (1 = product of the week), or null */
  hero_position: number | null
  created_at: string
  updated_at: string
}

/** The product form's homepage part: its place among the hero picks and why customers can't see it, if so */
export type HeroState = { position: number | null; count: number; max: number; problems: string[] }

export type Photo = { id: number; image: string; type: "Normal" | "Front" | "Back" | "Side"; alt: string }

export type Product = Omit<ProductRow, "thumbnail" | "state" | "stock_tracked" | "auction" | "auctions_attended" | "hero_position"> & {
  hero?: HeroState
  /** Google Shopping identifiers: barcode (UPC / EAN) and the maker's part number */
  gtin?: string
  mpn?: string
  short_description: string
  description: string | null
  specs: { label: string; value: string }[]
  badges: string[]
  included: string[]
  max_per_order: number | null
  ship_weight_oz: string | null
  ship_length: string | null
  ship_width: string | null
  ship_height: string | null
  ship_notes: string
  kickoff_notes: string
  /** How the coin's photos fit and look when it spins (utils/coin_spin.py) */
  spin_settings: Record<string, unknown> | null
  historical_significance: string | null
  collector_notes: string | null
  hero_order: number
  photos: Photo[]
  main_image: string | null
  auction: { id: number; auction_id: number; auction_name: string } | null
}

export type Category = {
  id: number
  name: string
  slug: string
  parent: CategoryRef["parent"]
  description: string
  icon: string
  image: string | null
  product_type: ProductType
  sort_order: number
  is_featured: boolean
  status: "Active" | "Inactive"
  seo_title: string
  seo_description: string
  /** Buying guide under the category's products */
  guide?: string
  products_count: number
  children_count: number
}

export const PRODUCTS_KEY = ["admin", "products"]
export const CATEGORIES_KEY = ["admin", "categories"]

export const listProducts = (query: Record<string, string | number>, signal?: AbortSignal) =>
  adminRequest<ProductRow[]>("marketplace/v1/product/", { query: { ...query, api_type: "list" }, signal })

export const getProduct = async (id: number, signal?: AbortSignal) =>
  (await adminRequest<Product>("marketplace/v1/product/", { query: { id }, signal })).data

export const saveProduct = (id: number | null, body: Record<string, unknown>) =>
  adminRequest<Product>("marketplace/v1/product/", id ? { method: "PATCH", query: { id }, body } : { method: "POST", body })

/** A refused delete answers with why (lib/admin/force-delete); `force` deletes anyway */
export const deleteProducts = (ids: number[], force = false) => adminRequest("marketplace/v1/product/", { method: "DELETE", query: deleteQuery(ids, force) })

export type BulkChange = {
  is_published?: boolean
  category?: number | null
  tag?: number | null
  price_mode?: "percent" | "amount" | "set"
  price_value?: string
}

export const bulkUpdateProducts = (ids: number[], change: BulkChange) =>
  adminRequest("marketplace/v1/product/bulk/", { method: "PATCH", body: { ids, ...change } })

/** Uploads one photo before the product is saved; the form sends the ids back in `photos`. */
export async function uploadProductPhoto(file: File): Promise<Photo> {
  const body = new FormData()
  body.append("image", file)
  return (await adminRequest<Photo>("marketplace/v1/product/image/", { method: "POST", body })).data
}

export const listCategories = async (signal?: AbortSignal) =>
  (await adminRequest<Category[]>("marketplace/v1/category/", { query: { limit: 500, offset: 0, order: "asc", order_by: "sort_order" }, signal })).data

export const saveCategory = (id: number | null, body: FormData) =>
  adminRequest<Category>("marketplace/v1/category/", id ? { method: "PATCH", query: { id }, body } : { method: "POST", body })

export const reorderCategories = (ids: number[]) => adminRequest("marketplace/v1/category/reorder/", { method: "PATCH", body: { ids } })

export const deleteCategory = (id: number, moveTo?: number) =>
  adminRequest("marketplace/v1/category/", { method: "DELETE", query: { id, ...(moveTo ? { move_to: moveTo } : {}) } })

/** What deleting categories with their products does (changes nothing) */
export type CategoryDeletePreview = {
  categories: { id: number; name: string; products: number }[]
  /** Sub-categories (any depth) that go too */
  children: { id: number; name: string; parent: number; products: number }[]
  products: number
  first_products: string[]
  /** Products that need care (live bids, unpaid wins) or can't be deleted right now */
  blocked: BlockedItem[]
  can_delete: boolean
}
export const categoryDeletePreview = async (ids: number[], signal?: AbortSignal) =>
  (await adminRequest<CategoryDeletePreview>("marketplace/v1/category/delete/preview/", { query: { id: ids.length === 1 ? ids[0] : JSON.stringify(ids) }, signal })).data
/** The categories, their sub-categories and every product in them (the safe forced product delete) */
export const deleteCategoriesWithProducts = (ids: number[]) =>
  adminRequest<{ categories: number; products: number }>("marketplace/v1/category/", { method: "DELETE", query: { id: ids.length === 1 ? ids[0] : JSON.stringify(ids), with_products: "true" } })

export const listTagOptions = async (signal?: AbortSignal) =>
  (await adminRequest<TagRef[]>("misc/v1/tag/", { query: { limit: 200, offset: 0, order: "asc", order_by: "name" }, signal })).data

export type AuctionOption = { id: number; title: string; start_date: string | null; end_date: string | null }

/** Live and scheduled auctions a new product can go into */
export const listAuctionOptions = async (signal?: AbortSignal) =>
  (await adminRequest<AuctionOption[]>("marketplace/v1/auction/", { query: { api_type: "dropdown", limit: 50, offset: 0 }, signal })).data

/** Categories as a tree (top level in menu order, each with its sub-categories) */
export function categoryTree(categories: Category[]) {
  const top = categories.filter((c) => !c.parent).sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name))
  return top.map((c) => ({
    ...c,
    children: categories.filter((x) => x.parent?.id === c.id).sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name)),
  }))
}

/** A coin category (or a sub-category of one) gets the coin fields: year, metal, history and the spin photos */
export const isCoinCategory = (c: Pick<Category, "name" | "slug" | "parent"> | null | undefined) =>
  !!c && [c.name, c.slug, c.parent?.name, c.parent?.slug].some((v) => v && /coin/i.test(v))

/** Every coin category's id, for the product list's category filter */
export const coinCategoryIds = (categories: Category[]) => categories.filter(isCoinCategory).map((c) => c.id)

export const listCountries = async (signal?: AbortSignal) =>
  (await adminRequest<CountryRef[]>("misc/v1/country/", { query: { limit: 300, offset: 0, order: "asc", order_by: "name" }, signal })).data

export type AuctionMove =
  | { action: "auction"; auction: number; products: { product: number; starting_bid?: number }[] }
  | { action: "queue"; products: { product: number; starting_bid?: number }[] }
  | { action: "buy_now"; products: { product: number; price?: string }[] }

/** Into an auction, into the queue for the next automatic one, or back to Buy It Now. All or nothing. */
export const moveProducts = (body: AuctionMove) => adminRequest<{ ids: number[] }>("marketplace/v1/product/auction/", { method: "PATCH", body })

/** The same discount on several Buy It Now products (null takes it off) */
export const discountProducts = (ids: number[], discount: number | null, ends: string | null) =>
  adminRequest("marketplace/v1/lot/bulk/update/", { method: "PATCH", query: { id: JSON.stringify(ids) }, body: { discount, discount_end_date: ends } })

/** The "Homepage" filter on the Products and Coins lists (show_in_hero) */
export const HOMEPAGE_FILTER_OPTIONS = [
  { value: "true", name: "On the homepage" },
  { value: "false", name: "Not on the homepage" },
]
