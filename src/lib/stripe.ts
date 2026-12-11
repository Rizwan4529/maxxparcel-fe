// "pure": Stripe.js is fetched only when a payment form needs it, not on every page
import { loadStripe } from "@stripe/stripe-js/pure"
import type { Appearance, Stripe } from "@stripe/stripe-js"

/** Maxxparcel's own Stripe account (use the test key, pk_test_..., until go-live). */
export const STRIPE_KEY = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY as string | undefined

let stripePromise: Promise<Stripe | null> | null = null

/** Stripe.js is only downloaded when a payment form is shown. */
export function getStripe() {
  if (!STRIPE_KEY) return null
  stripePromise ??= loadStripe(STRIPE_KEY)
  return stripePromise
}

/** Stripe's payment fields in Maxxparcel's brand: purple, Inter, the same radius and focus ring as our inputs. */
export function stripeAppearance(dark: boolean): Appearance {
  return {
    theme: dark ? "night" : "stripe",
    variables: {
      colorPrimary: "#7C3AED",
      colorText: dark ? "#F5F3FF" : "#0B1020",
      colorTextSecondary: dark ? "#C4B5FD" : "#5B6478",
      colorBackground: dark ? "#1C1045" : "#FFFFFF",
      colorDanger: "#D92D3A",
      colorSuccess: "#12A150",
      fontFamily: "Inter, system-ui, sans-serif",
      fontSizeBase: "15px",
      borderRadius: "8px",
      spacingUnit: "4px",
    },
    rules: {
      ".Input": { boxShadow: "0 1px 1px rgb(0 0 0 / 0.03), 0 3px 6px rgb(0 0 0 / 0.02)" },
      ".Input:focus": { borderColor: "#7C3AED", boxShadow: "0 0 0 4px rgb(124 58 237 / 0.15)" },
      ".Label": { fontWeight: "500" },
    },
  }
}

/** Dollars to the cents Stripe counts in. */
export const toCents = (amount: number) => Math.round(amount * 100)

export const ELEMENTS_FONTS = [{ cssSrc: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap" }]
