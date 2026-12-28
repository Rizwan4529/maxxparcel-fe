export type ProductType = "physical" | "service"

/** Categories are managed in the admin, so any slug can exist */
export type CategorySlug = string

export type Category = {
  id: string
  slug: CategorySlug
  name: string
  description: string
  /** lucide-react icon name, resolved in the UI (unknown names get a generic icon) */
  icon: string
  /** A placeholder when the admin hasn't uploaded one */
  image: string
  type: ProductType
  /** Set on sub-categories */
  parentId?: string
  /** Shown in the home page tiles */
  featured?: boolean
  /** Search result title and description (empty: the name and description) */
  seoTitle?: string
  seoDescription?: string
  /** Buying guide under the products: blank line = new paragraph, a line starting "## " = heading */
  guide?: string
}

export type ProductBadge = "Best Seller" | "Hot Deal" | "New" | "Limited Stock" | "Top Rated" | "Staff Pick"

export type Spec = { label: string; value: string }

/** A product's auction, as the API reports it (all amounts and rules come from the server). */
export type AuctionState = {
  auctionLotId: number
  auctionId: number
  auctionTitle: string
  status: "Live" | "Scheduled" | "Ended"
  /** API times ("YYYY-MM-DD HH:MM:SS", UTC) */
  startAt: string | null
  endAt: string | null
  currentBid: number | null
  startingBid: number
  bidIncrement: number
  nextMinimumBid: number
  totalBids: number
  /** Ended auctions only */
  result: "Sold" | "Not Sold" | null
  soldPrice: number | null
  acceptingBids: boolean
  /** true: a bid counts in full at once; false: it's a maximum the server bids up to (proxy bidding) */
  bidCountsInFull: boolean
  /** chart: steps grow with the price; fixed: one step; free: any amount above the current bid */
  bidRule: "chart" | "fixed" | "free"
  /** null: the lot has no reserve (or no bids yet) */
  reserveMet: boolean | null
}

export type Product = {
  id: string
  slug: string
  title: string
  brand: string
  /** Store and Google Shopping identifiers */
  sku?: string
  gtin?: string
  mpn?: string
  shortDescription: string
  longDescription: string
  /** Price in USD */
  price: number
  /** Original price, shown struck through when the product is on sale */
  compareAtPrice?: number
  /** First image is the main image, second is used for the hover swap (never empty: a placeholder fills in) */
  images: string[]
  category: CategorySlug
  type: ProductType
  /** No reviews feature yet: always 0, and the star UI is commented out */
  rating: number
  reviewCount: number
  /** Units in stock (physical products only) */
  stock?: number
  /** Most units one order can take (stock and the per-order maximum); unset = no limit */
  maxPerOrder?: number
  /** Turnaround time (services only), e.g. "7 days" */
  deliveryTime?: string
  badges: ProductBadge[]
  specs: Spec[]
  /** Coins: HTML from the admin's "History and collector notes" */
  history?: string
  collectorNotes?: string
  /** Services only: what the customer gets */
  included?: string[]
  /** Used for "Popular" sorting */
  soldCount: number
  /** ISO date, used for "Newest" sorting */
  createdAt: string
  /** When the sale price ends (only while on sale) */
  saleEndsAt?: string
  /** Picked by the admin for the home page hero; lower shows first */
  heroOrder?: number
  tags: string[]
  /** Set when the product is (or was) an auction lot */
  auction?: AuctionState
  /** Photos for the spinning coin: coins with a front photo, and anything photographed front, back and side */
  spin?: ProductSpin
}

/** Without a back photo the front shows on both sides; without a side photo the rim is drawn */
export type ProductSpin = { front: string; back: string | null; side: string | null; settings: Record<string, unknown> | null }
