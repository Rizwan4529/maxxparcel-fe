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
}

export type ProductBadge = "Best Seller" | "Hot Deal" | "New" | "Limited Stock" | "Top Rated" | "Staff Pick"

export type Spec = { label: string; value: string }

export type Product = {
  id: string
  slug: string
  title: string
  brand: string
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
  /** Turnaround time (services only), e.g. "7 days" */
  deliveryTime?: string
  badges: ProductBadge[]
  specs: Spec[]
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
}
