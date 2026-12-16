import type { CartItem } from "@/stores/cart"
import type { Totals, ShippingMethodId } from "@/lib/pricing"
import type { OrderRequest, RequestOptions } from "@/lib/account"

export type OrderStatus =
  | "pending"
  | "processing"
  | "shipped"
  | "delivered"
  | "in-progress"
  | "completed"
  | "cancelled"
  | "returned"

export type Address = {
  firstName: string
  lastName: string
  line1: string
  line2?: string
  city: string
  region: string
  postalCode: string
  country: string
  phone?: string
}

/** An order as the storefront shows it (mapped from the API in lib/orders.ts). */
export type Order = {
  id: string
  /** Human-friendly number, e.g. MXP-482913 */
  number: string
  createdAt: string
  email: string
  items: CartItem[]
  totals: Totals
  promoCode: string | null
  shippingMethod: ShippingMethodId | null
  address: Address | null
  paymentLabel: string
  status: OrderStatus
  /** Waiting for payment: can be paid or cancelled */
  awaitingPayment?: boolean
  trackingNumber?: string | null
  trackingUrl?: string | null
  /** Bought in an auction (phase 4) */
  isAuction?: boolean
  paidAt?: string | null
  /** The latest cancellation / return request, and what can be asked for when there is none */
  request?: OrderRequest | null
  requestOptions?: RequestOptions | null
}
