import { z } from "zod"
import type { Address } from "@/stores/orders"

/** Countries we ship to (the wallet sheet and the address form offer only these). */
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

// ── Address ──

const addressFields = {
  firstName: z.string().trim(),
  lastName: z.string().trim(),
  line1: z.string().trim(),
  line2: z.string().trim(),
  city: z.string().trim(),
  region: z.string().trim(),
  postalCode: z.string().trim(),
  country: z.string(),
  phone: z.string().trim(),
}

const REQUIRED_ADDRESS: [keyof typeof addressFields, string][] = [
  ["firstName", "Enter your first name."],
  ["lastName", "Enter your last name."],
  ["line1", "Enter your street address."],
  ["city", "Enter your city."],
  ["region", "Enter your state or region."],
  ["postalCode", "Enter your ZIP or postal code."],
]

function requireAddress(v: Record<string, unknown>, ctx: z.RefinementCtx) {
  for (const [key, message] of REQUIRED_ADDRESS) {
    if (!String(v[key] ?? "").trim()) ctx.addIssue({ code: "custom", path: [key], message })
  }
}

/** The address book's form (account page). */
export const addressSchema = z
  .object({ ...addressFields, label: z.string().trim().max(60), isDefault: z.boolean() })
  .superRefine(requireAddress)

export type AddressValues = z.input<typeof addressSchema>

export const addressDefaults: AddressValues = {
  label: "Home",
  isDefault: false,
  firstName: "",
  lastName: "",
  line1: "",
  line2: "",
  city: "",
  region: "",
  postalCode: "",
  country: "US",
  phone: "",
}

/** Form values to the Address the API helpers take. */
export const toAddressInput = (v: Omit<AddressValues, "label" | "isDefault">): Address => ({
  firstName: v.firstName.trim(),
  lastName: v.lastName.trim(),
  line1: v.line1.trim(),
  line2: v.line2.trim() || undefined,
  city: v.city.trim(),
  region: v.region.trim(),
  postalCode: v.postalCode.trim(),
  country: v.country,
  phone: v.phone.trim() || undefined,
})

// ── Checkout ──

/** "new" = the address typed into the form; otherwise the id of a saved address. */
export const NEW_ADDRESS = "new"

/**
 * Checkout form schema. Card details are entered in Stripe's own fields and never reach this form.
 * The address is only needed when the cart holds physical products (services skip shipping), and only
 * typed in when no saved address is picked.
 */
export function makeCheckoutSchema(needsShipping: boolean) {
  return z
    .object({
      marketing: z.boolean(),
      addressChoice: z.string(),
      ...addressFields,
      shippingMethod: z.enum(["standard", "express"]),
    })
    .superRefine((v, ctx) => {
      if (needsShipping && v.addressChoice === NEW_ADDRESS) requireAddress(v, ctx)
    })
}

export type CheckoutValues = z.input<ReturnType<typeof makeCheckoutSchema>>

export const checkoutDefaults: CheckoutValues = {
  marketing: false,
  addressChoice: NEW_ADDRESS,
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
}
