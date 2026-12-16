import { adminRequest } from "@/lib/admin/api"
import { API_URL, ApiError, type ApiEnvelope } from "@/lib/api"
import { useAdminAuthStore } from "@/stores/admin-auth"

type Query = Record<string, string | number>

/** A file from a staff-only endpoint (CSV exports): fetched with the token and handed to the browser. */
export async function downloadAdminFile(path: string, query: Query, fallbackName: string) {
  const url = new URL(`${API_URL}/${path}`)
  for (const [k, v] of Object.entries(query)) if (v !== "" && v !== undefined) url.searchParams.set(k, String(v))
  const token = useAdminAuthStore.getState().accessToken
  const res = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
  if (!res.ok) {
    const json = (await res.json().catch(() => null)) as { message?: string } | null
    throw new ApiError(json?.message || "The file couldn't be downloaded", res.status)
  }
  const blob = await res.blob()
  const link = document.createElement("a")
  link.href = URL.createObjectURL(blob)
  link.download = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? fallbackName
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
}

/* ---------- Newsletter subscribers ---------- */

export const SUBSCRIBERS_KEY = ["admin", "subscribers"] as const

export type SubscriberStatus = "pending" | "confirmed" | "unsubscribed"
export type SubscriberTopic = "new_arrivals" | "auctions" | "deals" | "news"
export const TOPICS: { key: SubscriberTopic; label: string }[] = [
  { key: "new_arrivals", label: "New arrivals" },
  { key: "auctions", label: "Auctions" },
  { key: "deals", label: "Deals" },
  { key: "news", label: "News" },
]
export const SOURCES: Record<string, string> = { footer: "Footer", home: "Home page", signup: "Sign up", checkout: "Checkout", profile: "Account" }

export type SubscriberRow = {
  id: number
  email: string
  status: SubscriberStatus
  source: string
  new_arrivals: boolean
  auctions: boolean
  deals: boolean
  news: boolean
  account: { id: number; name: string } | null
  consent_ip: string | null
  consent_at: string | null
  confirmed_at: string | null
  unsubscribed_at: string | null
  brevo_synced_at: string | null
  created_at: string
}

export type SubscriberList = ApiEnvelope<SubscriberRow[]> & { counts: Record<SubscriberStatus, number> }

export const listSubscribers = (query: Query, signal?: AbortSignal) =>
  adminRequest<SubscriberRow[]>("newsletter/v1/admin/subscribers/", { query, signal }) as Promise<SubscriberList>
export const resendSubscriberConfirmation = (id: number) =>
  adminRequest<null>("newsletter/v1/admin/subscribers/resend/", { method: "POST", query: { id } })
export const deleteSubscriber = (id: number) => adminRequest<null>("newsletter/v1/admin/subscribers/", { method: "DELETE", query: { id } })
export const exportSubscribers = (query: Query) =>
  downloadAdminFile("newsletter/v1/admin/subscribers/export/", query, "newsletter-subscribers.csv")

/* ---------- Notifications ---------- */

export const TEMPLATES_KEY = ["admin", "notification-templates"] as const
export const SENT_KEY = ["admin", "notifications-sent"] as const

export type TemplateKind = "notification" | "newsletter" | "account"
export type TemplateRow = {
  code: string
  kind: TemplateKind
  audience: "Customer" | "Admin" | "Subscriber"
  name: string
  description: string
  title: string
  body: string
  url: string
  email_subject: string
  email_template: string
  channels: ("in_app" | "push" | "email")[]
  sent_count: number | null
  last_sent_at: string | null
}
export type TemplatePreview = { code: string; subject: string; html: string; text: string; title: string; body: string; url: string }

export type SentRow = {
  id: number
  code: string | null
  audience: "Customer" | "Admin" | null
  title: string
  body: string
  url: string
  is_read: boolean
  read_at: string | null
  created_at: string
  user: { id: number; name: string; email: string; is_staff: boolean }
}

export const listTemplates = (signal?: AbortSignal) =>
  adminRequest<TemplateRow[]>("notifications/v1/templates/admin/", { signal }).then((r) => r.data)
export const previewTemplate = (code: string, signal?: AbortSignal) =>
  adminRequest<TemplatePreview>("notifications/v1/templates/admin/preview/", { query: { code }, signal }).then((r) => r.data)
export const listSent = (query: Query, signal?: AbortSignal) => adminRequest<SentRow[]>("notifications/v1/sent/admin/", { query, signal })
