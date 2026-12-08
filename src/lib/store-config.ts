/** Store-wide settings shared by the homepage, cart and checkout. */
export const STORE = {
  name: "Maxxparcel",
  currency: "USD",
  /** Orders with physical items at or above this subtotal ship free */
  freeShippingThreshold: 99,
  /** Standard shipping below the free threshold, and the express option */
  standardShipping: 5.99,
  expressShipping: 14.99,
  /** Orders placed before this local hour ship the same day */
  dispatchCutoffHour: 15,
  returnDays: 30,
  supportEmail: "support@maxxparcel.com",
  supportPhone: "+1 (555) 014-2290",
} as const
