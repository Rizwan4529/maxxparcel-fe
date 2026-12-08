import { create } from "zustand"
import { createJSONStorage, persist } from "zustand/middleware"
import type { CartItem } from "@/stores/cart"
import type { Totals, ShippingMethodId } from "@/lib/pricing"

export type OrderStatus = "processing" | "shipped" | "delivered" | "in-progress" | "completed"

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
}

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
