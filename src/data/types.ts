export type ProductType = "physical" | "service"

export type CategorySlug =
  | "gpus"
  | "cpus"
  | "peripherals"
  | "laptops"
  | "web-development"
  | "design-services"

export type Category = {
  id: string
  slug: CategorySlug
  name: string
  description: string
  /** lucide-react icon name, resolved in the UI */
  icon: "Cpu" | "Gpu" | "Keyboard" | "Laptop" | "Code" | "Palette"
  image: string
  type: ProductType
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
  /** First image is the main image, second is used for the hover swap */
  images: string[]
  category: CategorySlug
  type: ProductType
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
  tags: string[]
}
