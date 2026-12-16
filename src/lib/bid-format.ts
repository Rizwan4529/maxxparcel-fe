import { roundMoney } from "@/lib/format"
import type { SavedCard } from "@/lib/bids"
import type { ApiAddress } from "@/lib/orders"
import { STORE } from "@/lib/store-config"

const BRANDS: Record<string, string> = { visa: "Visa", mastercard: "Mastercard", amex: "Amex", discover: "Discover" }

export const brandName = (brand: string) => BRANDS[brand] ?? brand

export const cardLabel = (c: Pick<SavedCard, "brand" | "last4">) => `${brandName(c.brand)} ending ${c.last4}`

export const addressLine = (a: ApiAddress) =>
  [a.address, a.city?.name, a.state?.state_code || a.state?.name, a.postal_code].filter(Boolean).join(", ")

/** What a win costs: the same sums the server charges when the auction closes (tax on the bid, shipping on physical lots). */
export function winTotals(bid: number, physical: boolean) {
  const shipping = physical ? (bid >= STORE.freeShippingThreshold ? 0 : STORE.standardShipping) : 0
  const tax = roundMoney(bid * STORE.taxRate)
  return { shipping, tax, total: roundMoney(bid + shipping + tax) }
}
