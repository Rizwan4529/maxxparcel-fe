import { z } from "zod"
import type { Category, Photo, Product, ProductType } from "@/lib/admin/catalogue"
import { isCoinCategory } from "@/lib/admin/catalogue"
import { parseApiDate } from "@/lib/format"

/** The product form's values, schema and mapping to and from the API (marketplace/v1/product/). */

export const BADGES = ["Best Seller", "Hot Deal", "New", "Limited Stock", "Top Rated", "Staff Pick"]
export const DELIVERY_PRESETS = ["3 days", "7 days", "14 days", "21 days"]

const money = z
  .string()
  .trim()
  .refine((v) => v === "" || /^\d+(\.\d{1,2})?$/.test(v), "Enter an amount like 49.99.")
const whole = z
  .string()
  .trim()
  .refine((v) => v === "" || /^\d+$/.test(v), "Enter a whole number.")
const decimal = z
  .string()
  .trim()
  .refine((v) => v === "" || (/^\d+(\.\d+)?$/.test(v) && Number(v) >= 0), "Enter a number, like 12.5.")

const photo = z.object({ id: z.number(), image: z.string(), type: z.enum(["Normal", "Front", "Back", "Side"]), alt: z.string() })

export const productSchema = z
  .object({
    gallery: z.array(photo),
    front: photo.nullable(),
    back: photo.nullable(),
    side: photo.nullable(),
    title: z.string().trim().min(3, "Give the product a title (at least 3 characters).").max(150, "Keep the title under 150 characters."),
    slug: z
      .string()
      .trim()
      .refine((v) => v === "" || /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v), "Use lowercase letters, numbers and dashes."),
    brand: z.string().trim().max(100),
    category: z.string().min(1, "Choose a category."),
    productType: z.enum(["Physical", "Service", "Digital"]),
    shortDescription: z.string().trim().max(300, "Keep the summary under 300 characters."),
    description: z.string(),
    badges: z.array(z.string()),
    tag: z.string(),
    saleMode: z.enum(["Sale", "Auction"]),
    auction: z.string(),
    auctionQueue: z.boolean(),
    price: money.refine((v) => v !== "" && Number(v) > 0, "Enter a price above 0."),
    discount: whole.refine((v) => v === "" || (Number(v) >= 1 && Number(v) <= 99), "Use a whole percent from 1 to 99."),
    discountEnd: z.string(),
    cost: money,
    sku: z.string().trim().max(64),
    gtin: z.string().trim().refine((v) => v === "" || /^\d{8}$|^\d{12,14}$/.test(v), "Use the 8, 12, 13 or 14 digit barcode number."),
    mpn: z.string().trim().max(70),
    trackStock: z.boolean(),
    stock: whole,
    maxPerOrder: whole.refine((v) => v === "" || Number(v) >= 1, "Use 1 or more, or leave it empty."),
    shipWeight: decimal,
    shipLength: decimal,
    shipWidth: decimal,
    shipHeight: decimal,
    shipNotes: z.string().trim().max(300),
    deliveryTime: z.string().trim().max(50),
    included: z.array(z.object({ value: z.string() })),
    kickoffNotes: z.string(),
    specs: z.array(z.object({ label: z.string().trim(), value: z.string().trim() })),
    year: whole,
    metal: z.string().trim().max(50),
    weight: decimal,
    country: z.string(),
    spin: z.record(z.string(), z.unknown()),
    history: z.string(),
    collectorNotes: z.string(),
    published: z.boolean(),
    isHome: z.boolean(),
    showInHero: z.boolean(),
    heroOrder: whole,
  })
  .superRefine((v, ctx) => {
    if (v.gallery.length === 0 && !v.front) ctx.addIssue({ code: "custom", path: ["gallery"], message: "Add at least one photo." })
    if (v.productType === "Physical" && v.trackStock && v.stock === "") {
      ctx.addIssue({ code: "custom", path: ["stock"], message: "Enter how many are in stock." })
    }
    if (v.productType === "Service" && !v.deliveryTime) {
      ctx.addIssue({ code: "custom", path: ["deliveryTime"], message: "Enter a delivery time, like 7 days." })
    }
    if (v.discount && !v.discountEnd) ctx.addIssue({ code: "custom", path: ["discountEnd"], message: "Choose when the sale ends." })
    if (v.discount && v.discountEnd && new Date(v.discountEnd) <= new Date()) {
      ctx.addIssue({ code: "custom", path: ["discountEnd"], message: "The sale has to end in the future." })
    }
    v.specs.forEach((s, i) => {
      if (!s.label && s.value) ctx.addIssue({ code: "custom", path: ["specs", i, "label"], message: "Name this spec." })
    })
  })

export type ProductFormValues = z.infer<typeof productSchema>

/** datetime-local value ("2026-12-31T18:00", local time) from an API time (UTC) */
export function toLocalInput(api: string | null) {
  if (!api) return ""
  const d = parseApiDate(api)
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .replace(/_/g, " ")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 150)

export function emptyProduct(category?: Category): ProductFormValues {
  return {
    gallery: [],
    front: null,
    back: null,
    side: null,
    title: "",
    slug: "",
    brand: "",
    category: category ? String(category.id) : "",
    productType: category?.product_type ?? "Physical",
    shortDescription: "",
    description: "",
    badges: [],
    tag: "",
    saleMode: "Sale",
    auction: "",
    auctionQueue: false,
    price: "",
    discount: "",
    discountEnd: "",
    cost: "",
    sku: "",
    gtin: "",
    mpn: "",
    trackStock: true,
    stock: "1",
    maxPerOrder: "",
    shipWeight: "",
    shipLength: "",
    shipWidth: "",
    shipHeight: "",
    shipNotes: "",
    deliveryTime: category?.product_type === "Service" ? "7 days" : "",
    included: [],
    kickoffNotes: "",
    specs: [],
    year: "",
    metal: "",
    weight: "",
    country: "",
    spin: {},
    history: "",
    collectorNotes: "",
    published: true,
    isHome: false,
    showInHero: false,
    heroOrder: "0",
  }
}

const str = (v: string | number | null | undefined) => (v === null || v === undefined ? "" : String(v))
const face = (photos: Photo[], type: Photo["type"]) => photos.find((p) => p.type === type) ?? null

export function productToForm(p: Product, categories: Category[]): ProductFormValues {
  const category = categories.find((c) => c.id === p.category?.id)
  const coin = isCoinCategory(category ?? p.category)
  const photos = p.photos ?? []
  // Outside a coin category the front photo is just the first gallery photo
  const gallery = coin ? photos.filter((x) => x.type === "Normal") : photos.filter((x) => x.type !== "Back" && x.type !== "Side").map((x) => ({ ...x, type: "Normal" as const }))
  return {
    gallery,
    front: coin ? face(photos, "Front") : null,
    back: coin ? face(photos, "Back") : null,
    side: coin ? face(photos, "Side") : null,
    title: p.title,
    slug: p.slug,
    brand: p.brand ?? "",
    category: str(p.category?.id),
    productType: p.product_type,
    shortDescription: p.short_description ?? "",
    description: p.description ?? "",
    badges: p.badges ?? [],
    tag: str(p.tag?.id),
    saleMode: p.status === "Auction" ? "Auction" : "Sale",
    auction: str(p.auction?.auction_id),
    auctionQueue: p.auction_queue,
    price: Number(p.starting_price).toFixed(2),
    discount: str(p.discount),
    discountEnd: toLocalInput(p.discount_end_date),
    cost: Number(p.cost) ? Number(p.cost).toFixed(2) : "",
    sku: p.sku ?? "",
    gtin: p.gtin ?? "",
    mpn: p.mpn ?? "",
    trackStock: p.track_stock,
    stock: str(p.stock),
    maxPerOrder: str(p.max_per_order),
    shipWeight: str(p.ship_weight_oz),
    shipLength: str(p.ship_length),
    shipWidth: str(p.ship_width),
    shipHeight: str(p.ship_height),
    shipNotes: p.ship_notes ?? "",
    deliveryTime: p.delivery_time ?? "",
    included: (p.included ?? []).map((value) => ({ value })),
    kickoffNotes: p.kickoff_notes ?? "",
    specs: p.specs ?? [],
    year: str(p.year),
    metal: p.metal ?? "",
    weight: str(p.weight),
    country: str(p.country?.id),
    spin: p.spin_settings ?? {},
    history: p.historical_significance ?? "",
    collectorNotes: p.collector_notes ?? "",
    published: p.is_published,
    isHome: p.is_home,
    showInHero: p.show_in_hero,
    heroOrder: str(p.hero_order),
  }
}

const orNull = (v: string) => (v === "" ? null : v)
const intOrNull = (v: string) => (v === "" ? null : Number(v))

/** The API body. `creating` adds the sale mode and auction, which only a new product sets here. */
export function formToPayload(v: ProductFormValues, { creating, coin }: { creating: boolean; coin: boolean }) {
  const type: ProductType = v.productType
  const physical = type === "Physical"
  const faces = coin
    ? ([v.front && { ...v.front, type: "Front" }, v.back && { ...v.back, type: "Back" }, v.side && { ...v.side, type: "Side" }].filter(Boolean) as Photo[])
    : []
  const photos = [...faces, ...v.gallery.map((p) => ({ ...p, type: "Normal" as const }))].map((p) => ({ id: p.id, alt: p.alt.trim(), type: p.type }))
  return {
    title: v.title.trim(),
    ...(v.slug ? { slug: v.slug } : {}),
    brand: v.brand,
    category: Number(v.category),
    product_type: type,
    short_description: v.shortDescription,
    description: v.description,
    badges: v.badges,
    tag: v.tag ? Number(v.tag) : null,
    ...(creating
      ? {
          status: v.saleMode,
          ...(v.saleMode === "Auction" && v.auction ? { auction: Number(v.auction) } : {}),
          auction_queue: v.saleMode === "Auction" && !v.auction && v.auctionQueue,
        }
      : {}),
    starting_price: Number(v.price).toFixed(2),
    discount: intOrNull(v.discount),
    discount_end_date: v.discount && v.discountEnd ? new Date(v.discountEnd).toISOString() : null,
    cost: v.cost ? Number(v.cost).toFixed(2) : "0.00",
    sku: v.sku,
    gtin: physical ? v.gtin : "",
    mpn: physical ? v.mpn : "",
    track_stock: physical && v.trackStock,
    stock: physical && v.trackStock ? Number(v.stock || 0) : 1,
    max_per_order: intOrNull(v.maxPerOrder),
    ship_weight_oz: physical ? orNull(v.shipWeight) : null,
    ship_length: physical ? orNull(v.shipLength) : null,
    ship_width: physical ? orNull(v.shipWidth) : null,
    ship_height: physical ? orNull(v.shipHeight) : null,
    ship_notes: physical ? v.shipNotes : "",
    delivery_time: physical ? "" : v.deliveryTime,
    included: physical ? [] : v.included.map((i) => i.value.trim()).filter(Boolean),
    kickoff_notes: physical ? "" : v.kickoffNotes,
    specs: v.specs.filter((s) => s.label),
    year: coin ? intOrNull(v.year) : null,
    metal: coin ? v.metal : "",
    weight: coin && v.weight ? Number(v.weight) : null,
    // Other products keep what they have (set only on coins)
    ...(coin ? { country: v.country ? Number(v.country) : null, spin_settings: v.spin } : {}),
    historical_significance: coin ? v.history : "",
    collector_notes: coin ? v.collectorNotes : "",
    is_published: v.published,
    is_home: v.isHome,
    show_in_hero: v.showInHero,
    hero_order: Number(v.heroOrder || 0),
    photos,
  }
}
