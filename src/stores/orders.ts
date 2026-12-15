import { create } from "zustand"
import { createJSONStorage, persist } from "zustand/middleware"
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

/** Local orders: only the mock admin uses these now; customers' orders come from the API. */
type OrdersState = {
  orders: Order[]
  addOrder: (order: Order) => void
}

export const useOrdersStore = create<OrdersState>()(
  persist(
    (set) => ({
      orders: [],
      addOrder: (order) => set((s) => ({ orders: [order, ...s.orders] })),
    }),
    { name: "maxxparcel-orders", version: 1, storage: createJSONStorage(() => localStorage) },
  ),
)

export function newOrderNumber() {
  return `MXP-${Math.floor(100000 + Math.random() * 900000)}`
}
