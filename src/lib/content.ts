import { create } from "zustand"
import { api, apiRequest } from "@/lib/api"
import { STORE } from "@/lib/store-config"
import { parseApiDate } from "@/lib/format"

/* ---------- Business settings (contact details, policy pages, announcement bar) ---------- */

export const ANNOUNCEMENT_TONES = ["brand", "night", "accent", "lavender"] as const
export type AnnouncementTone = (typeof ANNOUNCEMENT_TONES)[number]

/** Colours of the announcement strip, shared by the storefront bar and the admin preview. */
export const ANNOUNCEMENT_TONE_CLASS: Record<AnnouncementTone, string> = {
  brand: "bg-brand-gradient text-white",
  night: "bg-night text-white",
  accent: "bg-brand-accent text-white",
  lavender: "bg-lavender text-brand-deep dark:bg-brand-deep/35 dark:text-white",
}

export type Business = {
  name: string
  support_email: string
  contact_email: string
  phone: string
  support_hours: string
  store_address: string
  return_window_days: number | null
  page_returns: string
  page_shipping: string
  page_terms: string
  page_privacy: string
  announcement_enabled: boolean
  announcement_text: string
  announcement_link: string
  announcement_link_label: string
  announcement_tone: AnnouncementTone
  facebook_url: string
  instagram_url: string
  youtube_url: string
  x_url: string
  tiktok_url: string
  /** Spin viewer for products with front, back and side photos (site-wide mode and look) */
  coin_spin_mode?: "auto" | "hover" | "off"
  coin_spin_settings?: Record<string, unknown> | null
  /** The admin's own tab icon (Settings > Store); the bundled Maxxparcel icons otherwise */
  favicon_image?: string | null
}

type BusinessState = { business: Business | null; loaded: boolean }

export const useBusinessStore = create<BusinessState>()(() => ({ business: null, loaded: false }))

let businessRequest: Promise<void> | null = null

/** Load the business settings once per visit (pages read them from useBusiness). */
export function loadBusiness() {
  businessRequest ??= api<Business>("misc/v1/business/public/", { auth: false })
    .then((business) => {
      if (business?.support_email) STORE.supportEmail = business.support_email
      if (business?.phone) STORE.supportPhone = business.phone
      if (business?.favicon_image) applyFavicon(business.favicon_image)
      useBusinessStore.setState({ business, loaded: true })
    })
    .catch(() => {
      businessRequest = null
      useBusinessStore.setState({ loaded: true })
    })
  return businessRequest
}

/** Point the tab icon at the uploaded favicon (the SVG / ICO links from index.html are replaced). */
function applyFavicon(href: string) {
  if (typeof document === "undefined") return
  document.querySelectorAll<HTMLLinkElement>('link[rel="icon"]').forEach((link) => link.remove())
  const link = document.createElement("link")
  link.rel = "icon"
  link.href = href
  document.head.appendChild(link)
}

export const useBusiness = () => useBusinessStore((s) => s.business)
export const useBusinessLoaded = () => useBusinessStore((s) => s.loaded)

/* ---------- Blog ---------- */

export type BlogCategory = { id: number; name: string; description: string | null }

export type BlogPost = {
  id: number
  title: string
  description: string | null
  image: string | null
  published_at: string | null
  author: string | null
  content: string
  visibility: string
  seo_title: string
  seo_description: string
  category: BlogCategory | null
}

/** /blog/12-building-a-quiet-pc: readable, and the id at the front finds the post. */
export function postPath(post: Pick<BlogPost, "id" | "title">) {
  const slug = post.title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .slice(0, 70)
    .replace(/-$/, "")
  return `/blog/${post.id}${slug ? `-${slug}` : ""}`
}


const longDate = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric" })

export const postDate = (post: Pick<BlogPost, "published_at">) =>
  post.published_at ? longDate.format(parseApiDate(post.published_at)) : null

/** Rough reading time for the post's text. */
export function readingMinutes(html: string) {
  const words = html.replace(/<[^>]*>/g, " ").split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.round(words / 220))
}

export const postIdFromParam = (param: string | undefined) => Number.parseInt(param ?? "", 10) || null

export const BLOG_PAGE_SIZE = 9

export function getPosts(query: { search?: string; category?: number | null; offset?: number; limit?: number }, signal?: AbortSignal) {
  return apiRequest<BlogPost[]>("marketplace/v1/news/update/public/", {
    auth: false,
    signal,
    query: {
      search: query.search || undefined,
      category: query.category ?? undefined,
      limit: query.limit ?? BLOG_PAGE_SIZE,
      offset: query.offset ?? 0,
    },
  })
}

export const getPost = (id: number, signal?: AbortSignal) =>
  api<BlogPost>("marketplace/v1/news/update/public/", { auth: false, signal, query: { id } })

export const getBlogCategories = (signal?: AbortSignal) =>
  api<BlogCategory[]>("marketplace/v1/news/update/category/public/", { auth: false, signal, query: { limit: 50 } })

/* ---------- FAQ ---------- */

export type Faq = { id: number; question: string; answer: string; category: string; sort_order: number }

export const getFaqs = (signal?: AbortSignal) =>
  api<Faq[]>("misc/v1/faq/public/", { auth: false, signal, query: { limit: 200 } })

/* ---------- Contact ---------- */

export type ContactSubject = { id: number; name: string; description: string | null }

export const getContactSubjects = (signal?: AbortSignal) =>
  api<ContactSubject[]>("misc/v1/contactus/subject/public/", { auth: false, signal, query: { limit: 50 } })

export type ContactMessage = { full_name: string; email: string; mobile?: string; subject: number; message: string }

export const sendContactMessage = (body: ContactMessage) =>
  apiRequest<null>("misc/v1/contactus/public/", { method: "POST", auth: false, body })

/* ---------- Newsletter (public sign-up and the emailed links) ---------- */

export const NEWSLETTER_PREFERENCES = [
  { key: "new_arrivals", label: "New arrivals", hint: "Fresh stock and new services, the week they land" },
  { key: "deals", label: "Deals and promo codes", hint: "Price drops, flash deals and member codes" },
  { key: "auctions", label: "Auctions", hint: "New auctions and ones about to end" },
  { key: "news", label: "Blog and store news", hint: "Guides, build tips and what's new at Maxxparcel" },
] as const

export type NewsletterPreferenceKey = (typeof NEWSLETTER_PREFERENCES)[number]["key"]
export type NewsletterSubscriber = {
  email: string
  status: string
  preferences: Partial<Record<NewsletterPreferenceKey, boolean>>
}

export const subscribeNewsletter = (email: string, source: "home" | "footer", website: string) =>
  apiRequest<null>("newsletter/v1/subscribe/", {
    method: "POST",
    auth: false,
    body: { email, source, website, consent_text: "Email me new products, auctions and deals" },
  })

export const confirmNewsletter = (token: string) =>
  apiRequest<NewsletterSubscriber & { result: string; unsubscribe_token?: string; can_resend?: boolean }>(
    "newsletter/v1/confirm/",
    { method: "POST", auth: false, body: { token } },
  )

export const resendNewsletterConfirmation = (token: string) =>
  apiRequest<null>("newsletter/v1/confirm/resend/", { method: "POST", auth: false, body: { token } })

export const getNewsletterPreferences = (token: string) =>
  api<NewsletterSubscriber>("newsletter/v1/preferences/", { auth: false, query: { token } })

export const saveNewsletterPreferences = (token: string, preferences: NewsletterSubscriber["preferences"]) =>
  apiRequest<NewsletterSubscriber>("newsletter/v1/preferences/", {
    method: "PATCH",
    auth: false,
    body: { unsubscribe_token: token, preferences },
  })

export const unsubscribeNewsletter = (token: string) =>
  apiRequest<NewsletterSubscriber>("newsletter/v1/unsubscribe/", { method: "POST", auth: false, body: { unsubscribe_token: token } })

export const resubscribeNewsletter = (token: string) =>
  apiRequest<NewsletterSubscriber>("newsletter/v1/resubscribe/", { method: "POST", auth: false, body: { unsubscribe_token: token } })

/** Campaign emails (sent to every customer, not only subscribers). */
export type EmailRecipient = { email: string; unsubscribed: boolean; preferences_token: string | null }

export const getEmailRecipient = (token: string) =>
  api<EmailRecipient>("campaigns/v1/unsubscribe/", { auth: false, query: { token } })

export const unsubscribeEmail = (token: string) =>
  apiRequest<EmailRecipient>("campaigns/v1/unsubscribe/", { method: "POST", auth: false, body: { token } })
