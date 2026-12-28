import type { AuctionState, Category, Product, ProductBadge, ProductSpin, ProductType, Spec } from "@/data/types"
import placeholder from "@/assets/product-placeholder.svg"

/** Shown when the admin hasn't uploaded a photo yet. */
export const PLACEHOLDER_IMAGE = placeholder

// ── Shapes the API answers with (only the fields the storefront reads) ──

export type ApiCategoryRef = { id: number; name: string; slug: string; parent: { id: number; name: string; slug: string } | null }

export type ApiCategory = {
  id: number
  name: string
  slug: string
  description: string
  icon: string
  image: string | null
  product_type: "Physical" | "Service" | "Digital"
  sort_order: number
  is_featured: boolean
  parent: number | null
  children: ApiCategory[]
  products_count: number
  seo_title?: string
  seo_description?: string
  guide?: string
}

export type ApiProduct = {
  id: number
  slug: string
  title: string
  brand: string
  sku?: string
  gtin?: string
  mpn?: string
  short_description: string
  description: string | null
  product_type: "Physical" | "Service" | "Digital"
  specs: Spec[]
  badges: string[]
  included: string[]
  delivery_time: string
  starting_price: string
  price: string
  on_sale: boolean
  discount_end_date: string | null
  stock: number
  availability: string
  status: string
  in_stock: boolean
  max_quantity: number | null
  stock_left?: number | null
  requires_shipping: boolean
  category: ApiCategoryRef | null
  tag: { name?: string } | null
  main_image: string | null
  gallery: string[]
  listed_at: string | null
  sold_count?: number
  show_in_hero: boolean
  hero_order: number
  front_image?: string | null
  back_image?: string | null
  side_image?: string | null
  spin_settings?: Record<string, unknown> | null
  year?: number | null
  metal?: string | null
  weight?: number | null
  country?: { name: string } | null
  historical_significance?: string | null
  collector_notes?: string | null
  auction?: ApiAuctionState | null
}

export type ApiAuctionState = {
  auction_lot_id: number
  auction_id: number
  auction_title: string
  auction_status: AuctionState["status"]
  start_at: string | null
  end_at: string | null
  current_bid: number | null
  starting_bid: number
  bid_increment: number
  next_minimum_bid: number
  total_bids: number
  result: AuctionState["result"]
  sold_price: number | null
  accepting_bids: boolean
  bid_counts_in_full?: boolean
  bid_rule?: "chart" | "fixed" | "free"
  reserve_met?: boolean | null
}

export function toAuctionState(a: ApiAuctionState): AuctionState {
  return {
    auctionLotId: a.auction_lot_id,
    auctionId: a.auction_id,
    auctionTitle: a.auction_title,
    status: a.auction_status,
    startAt: a.start_at,
    endAt: a.end_at,
    currentBid: a.current_bid,
    startingBid: a.starting_bid,
    bidIncrement: a.bid_increment,
    nextMinimumBid: a.next_minimum_bid,
    totalBids: a.total_bids,
    result: a.result,
    soldPrice: a.sold_price,
    acceptingBids: a.accepting_bids,
    bidCountsInFull: a.bid_counts_in_full ?? true,
    bidRule: a.bid_rule ?? "chart",
    reserveMet: a.reserve_met ?? null,
  }
}

/** Services and digital goods behave the same in the storefront: nothing ships, no stock limit. */
const toType = (type: ApiProduct["product_type"]): ProductType => (type === "Physical" ? "physical" : "service")

const KNOWN_BADGES = new Set<ProductBadge>(["Best Seller", "Hot Deal", "New", "Limited Stock", "Staff Pick"])
// "Top Rated" is left out while the store has no reviews

/** The admin writes descriptions as rich text; the storefront shows them as plain paragraphs. */
export function htmlToParagraphs(html: string | null | undefined) {
  if (!html) return ""
  if (!/<[a-z][\s\S]*>/i.test(html)) return html.trim()
  const doc = new DOMParser().parseFromString(html, "text/html")
  const tags = "p, li, h1, h2, h3, h4, blockquote"
  // The editor writes list items as <li><p>…</p></li>: only the inner one, or the text shows twice
  const blocks = Array.from(doc.body.querySelectorAll(tags)).filter((el) => !el.querySelector(tags))
  const parts = (blocks.length ? blocks : [doc.body]).map((el) => (el.textContent ?? "").replace(/\s+/g, " ").trim())
  return parts.filter(Boolean).join("\n\n")
}

export function toCategory(c: ApiCategory): Category {
  return {
    id: String(c.id),
    slug: c.slug,
    name: c.name,
    description: c.description ?? "",
    icon: c.icon || "Package",
    image: c.image || PLACEHOLDER_IMAGE,
    type: toType(c.product_type),
    parentId: c.parent ? String(c.parent) : undefined,
    featured: c.is_featured,
    seoTitle: c.seo_title || undefined,
    seoDescription: c.seo_description || undefined,
    guide: c.guide || undefined,
  }
}

/** Coins (the Coins category or one inside it) spin from a front photo alone; other products need all three photos. */
export function toSpin(p: Pick<ApiProduct, "category" | "front_image" | "back_image" | "side_image" | "spin_settings">): ProductSpin | undefined {
  const c = p.category
  const isCoin = [c?.name, c?.slug, c?.parent?.name, c?.parent?.slug].some((v) => v && /coin/i.test(v))
  if (!p.front_image || (!isCoin && !(p.back_image && p.side_image))) return undefined
  return { front: p.front_image, back: p.back_image ?? null, side: p.side_image ?? null, settings: p.spin_settings ?? null }
}

/** A coin's year, country, metal and weight, shown above the specs typed by hand (unless typed there too) */
function coinSpecs(p: ApiProduct): Spec[] {
  const typed = new Set((p.specs ?? []).map((s) => s.label.trim().toLowerCase()))
  return [
    { label: "Year", value: p.year ? String(p.year) : "" },
    { label: "Country", value: p.country?.name ?? "" },
    { label: "Metal", value: p.metal ?? "" },
    { label: "Weight", value: p.weight ? `${p.weight} g` : "" },
  ].filter((s) => s.value && !typed.has(s.label.toLowerCase()))
}

export function toProduct(p: ApiProduct): Product {
  const type = toType(p.product_type)
  const price = Number(p.price)
  const original = Number(p.starting_price)
  const images = [p.main_image, ...(p.gallery ?? [])].filter((url, i, all): url is string => !!url && all.indexOf(url) === i)
  // Physical products that don't track stock can still be bought (up to the cart's per-item limit)
  const stock = type === "physical" ? (p.in_stock ? (p.stock_left ?? 99) : 0) : undefined
  return {
    id: String(p.id),
    slug: p.slug || String(p.id),
    title: p.title,
    brand: p.brand ?? "",
    sku: p.sku || undefined,
    gtin: p.gtin || undefined,
    mpn: p.mpn || undefined,
    shortDescription: p.short_description ?? "",
    longDescription: htmlToParagraphs(p.description),
    price,
    compareAtPrice: p.on_sale && original > price ? original : undefined,
    images: images.length ? images : [PLACEHOLDER_IMAGE],
    category: p.category?.slug ?? "",
    type,
    rating: 0,
    reviewCount: 0,
    stock,
    maxPerOrder: p.max_quantity ?? undefined,
    deliveryTime: type === "service" ? p.delivery_time || undefined : undefined,
    badges: (p.badges ?? []).filter((b): b is ProductBadge => KNOWN_BADGES.has(b as ProductBadge)),
    specs: [...coinSpecs(p), ...(p.specs ?? [])],
    history: p.historical_significance || undefined,
    collectorNotes: p.collector_notes || undefined,
    included: type === "service" ? (p.included ?? []) : undefined,
    soldCount: p.sold_count ?? 0,
    createdAt: p.listed_at ?? "",
    saleEndsAt: p.on_sale && p.discount_end_date ? p.discount_end_date : undefined,
    heroOrder: p.show_in_hero ? p.hero_order : undefined,
    tags: [p.brand, p.category?.name, p.tag?.name].filter((t): t is string => !!t).map((t) => t.toLowerCase()),
    auction: p.auction ? toAuctionState(p.auction) : undefined,
    spin: toSpin(p),
  }
}
