import type { CartItem } from "@/stores/cart"
import { STORE } from "@/lib/store-config"
import { roundMoney } from "@/lib/format"
import { addBusinessDays, dispatchCutoff, formatDay } from "@/lib/delivery"

/** A promo code the server accepted (see PromoCodeField); the order is checked again when it is placed. */
export type Promo = { code: string; percent: number; label: string }

const knownPromos = new Map<string, Promo>()

export function rememberPromo(promo: Promo) {
  knownPromos.set(promo.code.toUpperCase(), promo)
}

export function findPromo(code: string) {
  return knownPromos.get(code.trim().toUpperCase()) ?? null
}

export type ShippingMethodId = "standard" | "express"

export type ShippingMethod = {
  id: ShippingMethodId
  label: string
  description: string
  price: number
}

/** Shipping options for a given physical subtotal. */
export function shippingMethods(physicalSubtotal: number, now = new Date()): ShippingMethod[] {
  const free = physicalSubtotal >= STORE.freeShippingThreshold
  const dispatch = dispatchCutoff(now) ? now : addBusinessDays(now, 1)
  return [
    {
      id: "standard",
      label: "Standard delivery",
      description: `Arrives by ${formatDay(addBusinessDays(dispatch, 2))}`,
      price: free ? 0 : STORE.standardShipping,
    },
    {
      id: "express",
      label: "Express delivery",
      description: `Arrives by ${formatDay(addBusinessDays(dispatch, 1))}`,
      price: STORE.expressShipping,
    },
  ]
}

export type Totals = {
  subtotal: number
  physicalSubtotal: number
  discount: number
  shipping: number
  /** Sales tax (0 when the store charges none) */
  tax: number
  total: number
  /** How much more physical product unlocks free standard shipping (0 when unlocked) */
  freeShippingRemaining: number
  hasPhysical: boolean
}

export function computeTotals(items: CartItem[], promoCode: string | null, method: ShippingMethodId = "standard"): Totals {
  const subtotal = roundMoney(items.reduce((s, i) => s + i.price * i.quantity, 0))
  const physicalSubtotal = roundMoney(
    items.filter((i) => i.type === "physical").reduce((s, i) => s + i.price * i.quantity, 0),
  )
  const hasPhysical = items.some((i) => i.type === "physical")
  const promo = promoCode ? findPromo(promoCode) : null
  const discount = promo ? roundMoney((subtotal * promo.percent) / 100) : 0
  const shipping = hasPhysical ? (shippingMethods(physicalSubtotal).find((m) => m.id === method)?.price ?? 0) : 0
  // Same rule as the server: tax on the items after the discount, never on shipping
  const tax = roundMoney((subtotal - discount) * STORE.taxRate)
  return {
    subtotal,
    physicalSubtotal,
    discount,
    shipping,
    tax,
    total: roundMoney(subtotal - discount + shipping + tax),
    freeShippingRemaining: hasPhysical ? Math.max(0, roundMoney(STORE.freeShippingThreshold - physicalSubtotal)) : 0,
    hasPhysical,
  }
}
