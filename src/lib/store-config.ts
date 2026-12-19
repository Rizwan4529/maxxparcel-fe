import { api } from "@/lib/api"

/**
 * Store-wide settings shared by the homepage, cart and checkout.
 * The charges come from the backend (loadStoreConfig) so the cart shows what the order will charge;
 * the values below are only the defaults until that answer arrives.
 */
export const STORE = {
  name: "Maxxparcel",
  currency: "USD",
  /** Orders with physical items at or above this subtotal ship free (standard delivery) */
  freeShippingThreshold: 99,
  /** Standard shipping below the free threshold, and the express option */
  standardShipping: 5.99,
  expressShipping: 14.99,
  /** Orders placed before this local hour ship the same day */
  dispatchCutoffHour: 15,
  /** Sales tax on the items after any discount (0.08 = 8%); 0 = no tax line */
  taxRate: 0,
  returnDays: 30,
  /** Who pays to send a return back: "customer" or "store" */
  returnShippingPaidBy: "customer" as "customer" | "store",
  supportEmail: "support@maxxparcel.com",
  supportPhone: "+1 (555) 014-2290",
}

type ApiStoreConfig = {
  standard_shipping_fee: string
  express_shipping_fee: string
  /** null: standard shipping is never free */
  free_shipping_threshold: string | null
  tax_rate: string
  return_days: number
  return_shipping_paid_by?: "customer" | "store"
  support_email: string
}

/** Load the backend's charges into STORE (called with the catalogue before the storefront renders). */
export async function loadStoreConfig() {
  const config = await api<ApiStoreConfig>("order/v1/config/public/", { auth: false })
  STORE.standardShipping = Number(config.standard_shipping_fee)
  STORE.expressShipping = Number(config.express_shipping_fee)
  STORE.freeShippingThreshold =
    config.free_shipping_threshold === null ? Number.POSITIVE_INFINITY : Number(config.free_shipping_threshold)
  STORE.taxRate = Number(config.tax_rate) || 0
  STORE.returnDays = config.return_days ?? STORE.returnDays
  STORE.returnShippingPaidBy = config.return_shipping_paid_by ?? STORE.returnShippingPaidBy
  STORE.supportEmail = config.support_email || STORE.supportEmail
}
