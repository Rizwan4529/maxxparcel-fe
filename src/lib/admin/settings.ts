import { adminRequest } from "@/lib/admin/api"
import { API_URL } from "@/lib/api"
import { BUSINESS_KEY } from "@/lib/admin/content"
import type { AnnouncementTone } from "@/lib/content"

export { BUSINESS_KEY }
export const HOMEPAGE_KEY = ["admin", "homepage"]
export const PRESETS_KEY = ["admin", "parcel-presets"]
export const LABEL_CONFIG_KEY = ["admin", "label-config"]
export const TRACKING_CONFIG_KEY = ["admin", "tracking-config"]

export type SpinMode = "auto" | "hover" | "off"

/** misc/v1/business/: one record holding every store setting. Empty charges/label values fall back to `defaults`. */
export type BusinessSettings = {
  id: number
  name: string
  website_url: string
  support_email: string
  contact_email: string
  phone: string
  support_hours: string
  store_address: string
  facebook_url: string
  instagram_url: string
  youtube_url: string
  x_url: string
  tiktok_url: string
  ebay_url: string
  time_zone: string
  currency: string
  logo_image: string | null
  favicon_image: string | null
  // Checkout & charges (null = the server default)
  standard_shipping_fee: string | null
  express_shipping_fee: string | null
  free_shipping_enabled: boolean | null
  free_shipping_threshold: string | null
  tax_rate: string | null
  // Shipping & labels
  ship_from_name: string
  ship_from_company: string
  ship_from_street1: string
  ship_from_street2: string
  ship_from_city: string
  ship_from_state: string
  ship_from_zip: string
  ship_from_country: string
  ship_from_phone: string
  ship_from_email: string
  default_shipping_service: string
  insurance_threshold: string
  signature_threshold: string
  default_carrier: string
  label_file_type: string
  address_validation: boolean | null
  // Returns
  return_window_days: number
  return_ship_back_days: number
  return_handling_fee: string
  return_address: string
  return_shipping_paid_by: "customer" | "store"
  page_returns: string
  // Email
  email_from_name: string
  email_reply_to: string
  email_footer_text: string
  // Auctions
  auto_auction_enabled: boolean
  auto_auction_title: string
  auto_auction_duration_days: number
  auto_auction_gap_hours: number
  high_value_bid_threshold: number
  successful_auctions_base: number
  coin_spin_mode: SpinMode
  coin_spin_settings: Record<string, unknown> | null
  // Homepage
  announcement_enabled: boolean
  announcement_text: string
  announcement_tone: AnnouncementTone
  updated_at: string
  updated_by: string | null
  defaults: {
    standard_shipping_fee: string
    express_shipping_fee: string
    free_shipping_threshold: string | null
    tax_rate: string
    default_carrier: string
    label_file_type: string
    address_validation: boolean
    email_from_name: string
    email_from_address: string
    email_reply_to: string
  }
}

export type SettingsPatch = Partial<Omit<BusinessSettings, "defaults" | "logo_image" | "favicon_image">>

export const getSettings = (signal?: AbortSignal) => adminRequest<BusinessSettings>("misc/v1/business/", { signal }).then((r) => r.data)
export const saveSettings = (body: SettingsPatch | FormData) => adminRequest<BusinessSettings>("misc/v1/business/", { method: "PATCH", body })

/** The API keeps business images as /business_images/...; served from the API's own host */
export const mediaUrl = (path: string | null | undefined) =>
  !path ? null : /^https?:\/\//.test(path) ? path : `${API_URL.replace(/\/api$/, "")}${path}`

/** Logo / favicon: a new file replaces the image, null removes it. */
export function imageForm(field: "logo_image" | "favicon_image", file: File | null) {
  const form = new FormData()
  form.append(field, file ?? "null")
  return form
}

/** Who each kind of email comes from (the API chooses it by email template) */
export type EmailSenderKey = "order" | "default" | "newsletter" | "campaign"
export type EmailSender = {
  key: EmailSenderKey
  label: string
  /** The .env setting that holds the address */
  setting: string
  /** The From it sends with now, e.g. "Maxxparcel <orders@maxxparcel.com>" */
  from: string
  /** Not set on the server: it uses the "Everything else" address */
  fallback: boolean
  /** The email templates that use it (C11-OrderPaymentSuccessful...) */
  templates: string[]
}
export type EmailSenders = { senders: EmailSender[]; reply_to: string }

export const EMAIL_SENDERS_KEY = ["admin", "settings", "email-senders"] as const
export const getEmailSenders = (signal?: AbortSignal) =>
  adminRequest<EmailSenders>("misc/v1/business/test-email/", { signal }).then((r) => r.data)

export const sendTestEmail = (email?: string, sender?: EmailSenderKey) =>
  adminRequest<{ email: string; sender: EmailSenderKey; from: string }>("misc/v1/business/test-email/", {
    method: "POST",
    body: { ...(email ? { email } : {}), ...(sender ? { sender } : {}) },
  })

/* ---------- Homepage ---------- */

/** A product on the homepage (a hero pick, or one an automatic section chose) */
export type HomeProduct = {
  id: number
  title: string
  slug: string
  status: string
  type: string
  price: string
  starting_price: string
  stock: number
  track_stock: boolean
  published: boolean
  category: string | null
  image: string | null
  /** 1 = first */
  position: number
  /** "Picked by you", "Automatic: 20% off" ... */
  why: string
}

/** A hero pick: why it isn't shown to customers, if so (hidden, not for sale, sold out, no photo) */
export type HeroProduct = HomeProduct & { problems: string[]; shown: boolean }

/** A homepage section that fills itself (flash deals, the live auction, best sellers): view only */
export type HomeSection = { key: string; title: string; rule: string; items: HomeProduct[]; more: number }

export type HomeCategory = { id: number; name: string; slug: string; type: string; status: string; is_featured: boolean; icon: string }
export type Homepage = { hero_max: number; featured_max: number; hero: HeroProduct[]; categories: HomeCategory[]; sections?: HomeSection[] }

export const getHomepage = (signal?: AbortSignal) => adminRequest<Homepage>("misc/v1/homepage/", { signal }).then((r) => r.data)
/**
 * `base`: the hero order the change started from. When someone else saved in the meantime nothing is saved and
 * the API answers 409 with the latest homepage.
 */
export const saveHomepage = (body: { hero?: number[]; base?: number[]; categories?: { id: number; is_featured: boolean }[] }) =>
  adminRequest<Homepage>("misc/v1/homepage/", { method: "PATCH", body })

/* ---------- Parcel presets ---------- */

export type ParcelPreset = { id: number; name: string; length: string; width: string; height: string; weight_oz: string }
export type PresetInput = Omit<ParcelPreset, "id">

export const listPresets = (signal?: AbortSignal) =>
  adminRequest<ParcelPreset[]>("order/v1/shipping/preset/", { query: { limit: 100, offset: 0, order_by: "id", order: "asc" }, signal }).then((r) => r.data)
export const savePreset = (id: number | null, body: PresetInput) =>
  adminRequest<ParcelPreset>("order/v1/shipping/preset/", id ? { method: "PATCH", query: { id }, body } : { method: "POST", body })
export const deletePreset = (id: number) => adminRequest("order/v1/shipping/preset/", { method: "DELETE", query: { id } })

export type TrackingConfig = { configured: boolean; test_mode: boolean; default_carrier: string; carriers: { value: string; label: string }[] }
export const getTrackingConfig = (signal?: AbortSignal) => adminRequest<TrackingConfig>("order/v1/tracking/config/", { signal }).then((r) => r.data)

/* ---------- Choices ---------- */

export const LABEL_FORMATS = [
  { value: "PDF_4x6", label: "4×6 label (PDF)" },
  { value: "PDF", label: "Letter page (PDF)" },
  { value: "PNG", label: "Image (PNG)" },
  { value: "ZPLII", label: "Thermal printer (ZPL)" },
]

export const CARRIERS = [
  { value: "usps", label: "USPS" },
  { value: "shippo", label: "Shippo test carrier" },
]

export const SPIN_MODES: { value: SpinMode; label: string; hint: string }[] = [
  { value: "auto", label: "Spin on screen", hint: "Coin cards turn by themselves while they're visible" },
  { value: "hover", label: "Spin on hover", hint: "Cards turn when hovered, or tapped on a phone" },
  { value: "off", label: "Don't spin", hint: "Coins show their front photo only" },
]

/** The site-wide coin look (same ranges the API keeps values in, utils/coin_spin.py) */
export const SPIN_LOOK: { key: string; label: string; min: number; max: number; step: number; fallback: number; format?: (n: number) => string }[] = [
  { key: "speed", label: "Speed", min: 0.3, max: 3, step: 0.1, fallback: 1.2, format: (n) => `${n.toFixed(1)}×` },
  { key: "shine", label: "Shine", min: 0, max: 1.8, step: 0.05, fallback: 1, format: (n) => `${Math.round(n * 100)}%` },
  { key: "brightness", label: "Brightness", min: -60, max: 60, step: 1, fallback: 0, format: (n) => (n > 0 ? `+${n}` : `${n}`) },
  { key: "contrast", label: "Contrast", min: 0.6, max: 1.6, step: 0.05, fallback: 1, format: (n) => `${Math.round(n * 100)}%` },
  { key: "saturation", label: "Colour", min: 0, max: 2, step: 0.05, fallback: 1, format: (n) => `${Math.round(n * 100)}%` },
  { key: "warmth", label: "Warmth", min: -40, max: 40, step: 1, fallback: 0, format: (n) => (n > 0 ? `+${n}` : `${n}`) },
  { key: "thickness", label: "Rim thickness", min: 0.08, max: 0.32, step: 0.01, fallback: 0.16, format: (n) => n.toFixed(2) },
  { key: "sparkles", label: "Sparkles", min: 0, max: 14, step: 1, fallback: 0, format: (n) => String(n) },
]

export const SPIN_MOTIONS = [
  { value: "turn", label: "Turn" },
  { value: "flip", label: "Flip" },
  { value: "roll", label: "Roll" },
]

/** "0.0825" → "8.25" for the percent input, and back */
export const percentFromRate = (rate: string | null | undefined) => {
  if (rate == null || rate === "") return ""
  const n = Number(rate) * 100
  return Number.isFinite(n) ? String(Number(n.toFixed(3))) : ""
}
export const rateFromPercent = (percent: string) => {
  if (percent.trim() === "") return null
  const n = Number(percent) / 100
  return Number.isFinite(n) ? String(Number(n.toFixed(6))) : null
}
