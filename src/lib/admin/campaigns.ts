import { adminRequest } from "@/lib/admin/api"
import { downloadAdminFile } from "@/lib/admin/marketing"
import type { ProductType } from "@/lib/admin/catalogue"

type Query = Record<string, string | number>
const BASE = "campaigns/v1"

/* ---------- Campaigns ---------- */

export const CAMPAIGNS_KEY = ["admin", "campaigns"] as const

export type CampaignStatus = "draft" | "scheduled" | "sending" | "paused" | "completed" | "cancelled"
export type CampaignType = "marketing" | "announcement"
export type Topic = "new_arrivals" | "auctions" | "deals" | "news"

export type Audience = {
  subscribers: boolean
  topics: Topic[]
  all_customers: boolean
  manual_emails: string
  import_ids: number[]
  bought_categories: number[]
  bidders: boolean
}

export const EMPTY_AUDIENCE: Audience = {
  subscribers: true,
  topics: [],
  all_customers: false,
  manual_emails: "",
  import_ids: [],
  bought_categories: [],
  bidders: false,
}

export type CampaignRow = {
  id: number
  name: string
  subject: string
  type: CampaignType
  status: CampaignStatus
  scheduled_at: string | null
  started_at: string | null
  completed_at: string | null
  is_digest: boolean
  total: number
  sent: number
  failed: number
  skipped: number
  duplicates: number
  queued: number
  progress: number
  opened: number
  clicked: number
  created_by: string | null
  created_at: string
  updated_at: string
}

export const BANNER_FIELDS = ["banner_kicker", "banner_title", "banner_subtitle", "banner_strip", "banner_url"] as const
export type BannerField = (typeof BANNER_FIELDS)[number]

export type Campaign = CampaignRow &
  Record<BannerField, string> & {
    preheader: string
    body_html: string
    audience: Partial<Audience>
    report: { delivered: number; bounced: number; unsubscribed: number } | null
  }

export type CampaignBody = Pick<Campaign, "name" | "type" | "subject" | "preheader" | "body_html" | BannerField> & { audience: Audience }

export const STATUS_LABELS: Record<CampaignStatus, string> = {
  draft: "Draft",
  scheduled: "Scheduled",
  sending: "Sending",
  paused: "Paused",
  completed: "Sent",
  cancelled: "Cancelled",
}

export const TYPE_INFO: Record<CampaignType, { label: string; hint: string }> = {
  marketing: {
    label: "Marketing",
    hint: "Offers, new products, sales and news. Only goes to people who agreed to marketing emails (confirmed subscribers and consented contacts).",
  },
  announcement: {
    label: "Announcement",
    hint: "Important news about the store or an order service. Can also go to everyone with a verified account.",
  },
}

export const isEditable = (c: Pick<CampaignRow, "status">) => c.status === "draft" || c.status === "scheduled"
/** Drafts and scheduled campaigns open in the editor, the rest in their report */
export const campaignHref = (c: Pick<CampaignRow, "id" | "status">) => (isEditable(c) ? `/admin/campaigns/${c.id}/edit` : `/admin/campaigns/${c.id}`)

export const listCampaigns = (query: Query, signal?: AbortSignal) => adminRequest<CampaignRow[]>(`${BASE}/campaigns/`, { query, signal })
export const getCampaign = async (id: number, signal?: AbortSignal) => (await adminRequest<Campaign>(`${BASE}/campaigns/`, { query: { id }, signal })).data
export const createCampaign = (body: CampaignBody) => adminRequest<Campaign>(`${BASE}/campaigns/`, { method: "POST", body })
export const updateCampaign = (id: number, body: Partial<CampaignBody>) => adminRequest<Campaign>(`${BASE}/campaigns/`, { method: "PATCH", query: { id }, body })
export const deleteCampaign = (id: number) => adminRequest<null>(`${BASE}/campaigns/`, { method: "DELETE", query: { id } })

export type CampaignAction = "send" | "pause" | "resume" | "cancel" | "duplicate"
export const campaignAction = (id: number, action: CampaignAction, body?: { scheduled_at?: string }) =>
  adminRequest<CampaignRow>(`${BASE}/campaigns/${action}/`, { method: "POST", query: { id }, body: body ?? {} })

export const buildDigest = () => adminRequest<{ built: boolean } & Partial<CampaignRow>>(`${BASE}/campaigns/digest/`, { method: "POST" })

/* ---------- Composing ---------- */

export type Estimate = { recipients: number; rate_per_minute: number; daily_limit: number; today: number; extra_days: number }
export type AudienceCount = {
  recipients: number
  skipped_suppressed: number
  duplicates: number
  invalid_manual: string[]
  invalid_manual_count: number
  estimate: Estimate
}

export const countAudience = (type: CampaignType, audience: Audience, signal?: AbortSignal) =>
  adminRequest<AudienceCount>(`${BASE}/campaigns/audience/`, { method: "POST", body: { type, audience }, signal })

export type PreviewBody = Pick<Campaign, "subject" | "preheader" | "body_html" | BannerField>
export const previewCampaign = async (body: PreviewBody, signal?: AbortSignal) =>
  (await adminRequest<{ subject: string; html: string; text: string }>(`${BASE}/campaigns/preview/`, { method: "POST", body, signal })).data

export const sendTestCampaign = (to: string, body: PreviewBody, id?: number) =>
  adminRequest<null>(`${BASE}/campaigns/test/`, { method: "POST", query: id ? { id } : {}, body: { to, ...body } })

/** A product card for the email's product blocks (the backend's coin_card shape) */
export type ProductCard = {
  id: number
  title: string
  image: string
  details: string
  blurb: string
  price: string
  was: string | null
  url: string
  category?: string
  type?: ProductType
}
export const CARD_KEYS = ["id", "title", "image", "details", "blurb", "price", "was", "url"] as const
export const cardData = (card: ProductCard) => Object.fromEntries(CARD_KEYS.map((k) => [k, card[k] ?? null])) as ProductCard

export const pickProducts = async (query: Query, signal?: AbortSignal) =>
  (await adminRequest<ProductCard[]>(`${BASE}/campaigns/products/`, { query, signal })).data

/* ---------- Contact imports ---------- */

export type ContactImport = {
  id: number
  file_name: string
  email_column: string
  name_column: string
  valid: number
  invalid: number
  duplicates: number
  invalid_rows: { row: number; value: string; reason?: string }[]
  consent_confirmed: boolean
  created_at: string
}

export const uploadContacts = (file: File) => {
  const body = new FormData()
  body.append("file", file)
  body.append("consent_confirmed", "true")
  return adminRequest<ContactImport>(`${BASE}/imports/`, { method: "POST", body })
}
export const getContactImport = async (id: number, signal?: AbortSignal) =>
  (await adminRequest<ContactImport>(`${BASE}/imports/`, { query: { id }, signal })).data

/* ---------- Report ---------- */

export const RECIPIENTS_KEY = ["admin", "campaign-recipients"] as const

export type RecipientStatus = "queued" | "sending" | "sent" | "failed" | "skipped_suppressed" | "skipped_duplicate" | "cancelled"
export type RecipientRow = {
  id: number
  email: string
  first_name: string
  source: "subscriber" | "customer" | "manual" | "import"
  status: RecipientStatus
  attempts: number
  error: string
  sent_at: string | null
  opened_at: string | null
  open_count: number
  clicked_at: string | null
  click_count: number
  created_at: string
}

export const RECIPIENT_STATUS: Record<RecipientStatus, string> = {
  queued: "Waiting",
  sending: "Sending",
  sent: "Sent",
  failed: "Failed",
  skipped_suppressed: "Skipped: unsubscribed or bounced",
  skipped_duplicate: "Skipped: duplicate",
  cancelled: "Cancelled",
}
export const SOURCE_LABELS: Record<RecipientRow["source"], string> = {
  subscriber: "Subscriber",
  customer: "Customer",
  manual: "Typed in",
  import: "Imported",
}

export const listRecipients = (query: Query, signal?: AbortSignal) => adminRequest<RecipientRow[]>(`${BASE}/campaigns/recipients/`, { query, signal })
export const exportRecipients = (query: Query) => downloadAdminFile(`${BASE}/campaigns/recipients/`, { ...query, export: "csv" }, "campaign-recipients.csv")

/* ---------- Suppression list and Brevo blocklist ---------- */

export const SUPPRESSIONS_KEY = ["admin", "suppressions"] as const
export const BLOCKED_KEY = ["admin", "brevo-blocked"] as const

export type SuppressionReason = "unsubscribed" | "hard_bounce" | "spam_complaint" | "manual"
export const REASON_LABELS: Record<SuppressionReason, string> = {
  unsubscribed: "Unsubscribed",
  hard_bounce: "Bounced",
  spam_complaint: "Marked as spam",
  manual: "Added by the team",
}
export type SuppressionRow = { id: number; email: string; reason: SuppressionReason; note: string; created_by: string | null; created_at: string }

export const listSuppressions = (query: Query, signal?: AbortSignal) => adminRequest<SuppressionRow[]>(`${BASE}/suppressions/`, { query, signal })
export const addSuppression = (email: string, note: string) => adminRequest<SuppressionRow>(`${BASE}/suppressions/`, { method: "POST", body: { email, note } })
export const removeSuppression = (id: number) => adminRequest<null>(`${BASE}/suppressions/`, { method: "DELETE", query: { id } })
export const exportSuppressions = (query: Query) => downloadAdminFile(`${BASE}/suppressions/`, { ...query, export: "csv" }, "suppression-list.csv")

export type BlockedRow = { email: string; reason_code: string; reason: string; blocked_at: string | null; sender: string; suppressed: boolean }
export const listBlocked = (query: Query, signal?: AbortSignal) => adminRequest<BlockedRow[]>(`${BASE}/brevo/blocked/`, { query, signal })
export const unblockEmail = (email: string) => adminRequest<null>(`${BASE}/brevo/blocked/`, { method: "DELETE", query: { email } })
export const importBlocked = () => adminRequest<{ imported: number; already: number }>(`${BASE}/brevo/blocked/import/`, { method: "POST" })

/* ---------- Email activity, health, history, text messages ---------- */

export const ACTIVITY_KEY = ["admin", "email-activity"] as const

export type EmailEventName = "opened" | "clicked" | "hard_bounce" | "invalid_email" | "blocked" | "spam" | "unsubscribed" | "error"
export const EVENT_LABELS: Record<EmailEventName, string> = {
  opened: "Opened",
  clicked: "Clicked",
  hard_bounce: "Bounced",
  invalid_email: "Invalid address",
  blocked: "Blocked",
  spam: "Marked as spam",
  unsubscribed: "Unsubscribed",
  error: "Error",
}
export type EmailKind = "campaign" | "notification" | "newsletter" | "other"
export const KIND_LABELS: Record<EmailKind, string> = { campaign: "Campaign", notification: "Notification", newsletter: "Newsletter", other: "Other" }

export type EmailEventRow = {
  id: number
  email: string
  event: EmailEventName
  kind: EmailKind
  label: string
  name: string
  audience: string
  campaign: number | null
  subject: string
  link: string
  reason: string
  occurred_at: string
}
export type EmailTypeSummary = {
  kind: EmailKind
  label: string
  name: string
  audience: string
  opened: number
  clicked: number
  problems: number
  unsubscribed: number
  last_at: string
}

export const listEmailActivity = (query: Query, signal?: AbortSignal) => adminRequest<EmailEventRow[]>(`${BASE}/email-activity/`, { query, signal })
export const emailActivitySummary = async (days: number, signal?: AbortSignal) =>
  (await adminRequest<EmailTypeSummary[]>(`${BASE}/email-activity/`, { query: { summary: 1, days }, signal })).data
export const exportEmailActivity = (query: Query) => downloadAdminFile(`${BASE}/email-activity/`, { ...query, export: "csv" }, "email-activity.csv")

export type EmailHealth = {
  configured: boolean
  days: number
  stats: {
    sent: number
    delivered: number
    bounced: number
    opened: number
    clicked: number
    spam: number
    blocked: number
    unsubscribed: number
    delivery_rate: number
    bounce_rate: number
    spam_rate: number
    opened_rate: number
    clicked_rate: number
  } | null
  email_credits: number | null
  sms_credits: number | null
  sms_enabled: boolean
  domains: { name: string; authenticated: boolean; verified: boolean; records: Record<"dkim" | "brevo_code" | "dmarc" | "spf", boolean | null> }[]
  warnings: string[]
  errors: Record<string, string>
}
export const getEmailHealth = async (days: number, signal?: AbortSignal) => (await adminRequest<EmailHealth>(`${BASE}/brevo/health/`, { query: { days }, signal })).data

export type HistoryMessage = {
  message_id: string
  subject: string
  tag: string
  name: string
  audience: string
  sent_at: string | null
  delivered_at: string | null
  opened_at: string | null
  clicked_at: string | null
  opens: number
  clicks: number
  problem: { event: string; reason: string; at: string | null } | null
  links: string[]
}
export type EmailHistory = {
  email: string
  configured: boolean
  source: "brevo" | "local"
  error: string
  blocked: { reason_code: string; reason: string; blocked_at: string | null; sender: string } | null
  suppressed: { reason: SuppressionReason; note: string; created_at: string } | null
  messages: HistoryMessage[]
}
export const getEmailHistory = async (email: string, signal?: AbortSignal) =>
  (await adminRequest<EmailHistory>(`${BASE}/brevo/history/`, { query: { email }, signal })).data

export type SmsRow = {
  id: number
  kind: string
  status: string
  phone: string
  customer: string
  email: string
  auction: string
  content: string
  error: string
  created_at: string
}
export type SmsSummary = { available: boolean; opted_in: number; sent_30d: number; failed_30d: number }
export const listSms = (query: Query, signal?: AbortSignal) => adminRequest<SmsRow[]>(`${BASE}/sms/messages/`, { query, signal })
export const smsSummary = async (signal?: AbortSignal) => (await adminRequest<SmsSummary>(`${BASE}/sms/messages/`, { query: { summary: 1 }, signal })).data

/* ---------- Helpers ---------- */

export const num = (v: number | null | undefined) => Number(v || 0).toLocaleString("en-US")
/** "1 person", "12 people" */
export const people = (n: number) => `${num(n)} ${n === 1 ? "person" : "people"}`
/** "42%" of `whole`, "–" when nothing was sent */
export const rate = (part: number, whole: number) => (whole > 0 ? `${Math.round((100 * (part || 0)) / whole)}%` : "–")

/** "About 1,240 emails at 50 a minute: done in about 25 min" */
export function estimateText(e: Estimate | undefined) {
  if (!e?.recipients) return ""
  const head = `${num(e.recipients)} ${e.recipients === 1 ? "email" : "emails"} at ${num(e.rate_per_minute)} a minute, ${num(e.daily_limit)} a day`
  if (!e.extra_days) {
    const minutes = Math.max(1, Math.ceil(e.recipients / Math.max(1, e.rate_per_minute)))
    return `${head}: done in about ${minutes < 60 ? `${minutes} min` : `${Math.round(minutes / 60)} h`}`
  }
  const days = e.extra_days + (e.today > 0 ? 1 : 0)
  return `${head}: done in about ${days} day${days === 1 ? "" : "s"}${e.today === 0 ? " (today's limit is used up)" : ""}`
}

/** The body has something to send: text, an image, a button or products */
export const hasBody = (html: string) => !!html.replace(/<[^>]*>/g, "").trim() || /<img|data-email-button|data-product-grid/.test(html)
