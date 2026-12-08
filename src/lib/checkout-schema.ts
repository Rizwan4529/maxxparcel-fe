import { z } from "zod"

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const COUNTRIES = [
  { code: "US", name: "United States" },
  { code: "CA", name: "Canada" },
  { code: "GB", name: "United Kingdom" },
  { code: "AU", name: "Australia" },
  { code: "DE", name: "Germany" },
  { code: "FR", name: "France" },
  { code: "NL", name: "Netherlands" },
  { code: "AE", name: "United Arab Emirates" },
] as const

export const countryName = (code: string) => COUNTRIES.find((c) => c.code === code)?.name ?? code

// ── Card helpers (mock only: real card data never touches our code with Stripe Elements) ──

export const onlyDigits = (v: string) => v.replace(/\D/g, "")

export type CardBrand = "visa" | "mastercard" | "amex" | null

export function cardBrand(number: string): CardBrand {
  const n = onlyDigits(number)
  if (/^4/.test(n)) return "visa"
  if (/^(5[1-5]|2[2-7])/.test(n)) return "mastercard"
  if (/^3[47]/.test(n)) return "amex"
  return null
}

/** "4242424242424242" -> "4242 4242 4242 4242" (Amex: 4-6-5). */
export function formatCardNumber(v: string) {
  const n = onlyDigits(v)
  if (cardBrand(n) === "amex") {
    const d = n.slice(0, 15)
    return [d.slice(0, 4), d.slice(4, 10), d.slice(10)].filter(Boolean).join(" ")
  }
  return n.slice(0, 19).replace(/(\d{4})(?=\d)/g, "$1 ")
}

/** "1228" -> "12 / 28" */
export function formatExpiry(v: string) {
  const n = onlyDigits(v).slice(0, 4)
  if (n.length === 1 && Number(n) > 1) return `0${n} / `
  if (n.length <= 2) return n
  return `${n.slice(0, 2)} / ${n.slice(2)}`
}

function luhn(num: string) {
  let sum = 0
  let double = false
  for (let i = num.length - 1; i >= 0; i--) {
    let d = Number(num[i])
    if (double) {
      d *= 2
      if (d > 9) d -= 9
    }
    sum += d
    double = !double
  }
  return sum % 10 === 0
}

function expiryState(v: string): "ok" | "incomplete" | "past" | "invalid" {
  const n = onlyDigits(v)
  if (n.length < 4) return "incomplete"
  const month = Number(n.slice(0, 2))
  const year = 2000 + Number(n.slice(2, 4))
  if (month < 1 || month > 12) return "invalid"
  const now = new Date()
  const endOfMonth = new Date(year, month, 1)
  return endOfMonth > now ? "ok" : "past"
}

// ── Schema ──

const required = (msg: string) => z.string().trim().min(1, msg)

/**
 * Checkout form schema. Address and shipping method are only required when
 * the cart holds physical products (services skip shipping).
 */
export function makeCheckoutSchema(needsShipping: boolean) {
  return z
    .object({
      email: required("Enter your email address.").regex(EMAIL_RE, "Enter a valid email, like name@example.com."),
      marketing: z.boolean(),

      firstName: z.string().trim(),
      lastName: z.string().trim(),
      line1: z.string().trim(),
      line2: z.string().trim(),
      city: z.string().trim(),
      region: z.string().trim(),
      postalCode: z.string().trim(),
      country: z.string(),
      phone: z.string().trim(),
      shippingMethod: z.enum(["standard", "express"]),

      cardNumber: z.string().superRefine((v, ctx) => {
        const n = onlyDigits(v)
        if (n.length === 0) ctx.addIssue({ code: "custom", message: "Enter your card number." })
        else if (n.length < 13) ctx.addIssue({ code: "custom", message: "Your card number is incomplete." })
        else if (!luhn(n)) ctx.addIssue({ code: "custom", message: "Your card number is invalid." })
      }),
      expiry: z.string().superRefine((v, ctx) => {
        const s = expiryState(v)
        if (s === "incomplete") ctx.addIssue({ code: "custom", message: "Your card's expiration date is incomplete." })
        if (s === "invalid") ctx.addIssue({ code: "custom", message: "Your card's expiration month is invalid." })
        if (s === "past") ctx.addIssue({ code: "custom", message: "Your card's expiration date is in the past." })
      }),
      cvc: z.string().regex(/^\d{3,4}$/, "Your card's security code is incomplete."),
      cardCountry: z.string(),
      cardZip: required("Your postal code is incomplete."),
    })
    .superRefine((v, ctx) => {
      if (!needsShipping) return
      const need: [keyof typeof v, string][] = [
        ["firstName", "Enter your first name."],
        ["lastName", "Enter your last name."],
        ["line1", "Enter your street address."],
        ["city", "Enter your city."],
        ["region", "Enter your state or region."],
        ["postalCode", "Enter your ZIP or postal code."],
      ]
      for (const [key, message] of need) {
        if (!String(v[key] ?? "").trim()) ctx.addIssue({ code: "custom", path: [key], message })
      }
    })
}

export type CheckoutValues = z.input<ReturnType<typeof makeCheckoutSchema>>

export const checkoutDefaults: CheckoutValues = {
  email: "",
  marketing: true,
  firstName: "",
  lastName: "",
  line1: "",
  line2: "",
  city: "",
  region: "",
  postalCode: "",
  country: "US",
  phone: "",
  shippingMethod: "standard",
  cardNumber: "",
  expiry: "",
  cvc: "",
  cardCountry: "US",
  cardZip: "",
}
