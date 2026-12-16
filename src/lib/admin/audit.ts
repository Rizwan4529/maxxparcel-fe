import { adminApi, adminRequest } from "@/lib/admin/api"
import { downloadAdminFile } from "@/lib/admin/marketing"

export const AUDIT_KEY = ["admin", "audit"]
export const CLIENT_ERRORS_KEY = ["admin", "client-errors"]

type Q = Record<string, string | number | undefined>

export type Severity = "info" | "warning" | "critical"
export type ActorType = "customer" | "employee" | "system" | "webhook" | "anonymous"

export type AuditEntry = {
  id: number
  created_at: string
  actor_id: number | null
  actor_type: ActorType
  actor_repr: string
  category: string
  action: string
  action_label: string
  severity: Severity
  target_type: string
  target_id: string
  target_repr: string
  message: string
  metadata: Record<string, unknown>
  ip: string
  user_agent: string
  request_id: string
}

export type AuditAction = { action: string; label: string; category: string }
export type AuditActor = { id: number; name: string; email: string; active: boolean; entries: number; last_seen: string }

type Counts = { total: number; by_severity: Record<Severity, number>; by_category: Record<string, number> }
export type AuditSummary = {
  last_24h: Counts
  last_7d: Counts
  failed_logins_24h: number
  payment_failures_24h: number
  settlement_failures_7d: number
  email_failures_24h: number
  top_error_actions: { action: string; label: string; count: number }[]
}

export const listAudit = (query: Q, signal?: AbortSignal) => adminRequest<AuditEntry[]>("audit/v1/logs/", { query, signal })
export const getAuditEntry = (id: number | string, signal?: AbortSignal) => adminApi<AuditEntry>("audit/v1/logs/", { query: { id }, signal })
export const getAuditSummary = (signal?: AbortSignal) => adminApi<AuditSummary>("audit/v1/summary/", { signal })
export const listAuditActions = (signal?: AbortSignal) => adminApi<AuditAction[]>("audit/v1/actions/", { signal })
export const listAuditActors = (signal?: AbortSignal) => adminApi<AuditActor[]>("audit/v1/actors/", { signal })
export const exportAudit = (query: Record<string, string | number>) => downloadAdminFile("audit/v1/logs/export/", query, "activity-log.csv")

export type ClientErrorStatus = "open" | "resolved" | "ignored"
export type ClientErrorGroup = {
  fingerprint: string
  count: number
  days: number
  first_seen: string
  last_seen: string
  users_affected: number
  status: ClientErrorStatus
  level: string
  message: string
  stack: string
  url: string
  route: string
  release: string
  browser: string
  user_agent: string
  request_id: string
  context: Record<string, unknown>
  resolved_at: string | null
}

export const listClientErrors = (query: Q, signal?: AbortSignal) => adminRequest<ClientErrorGroup[]>("audit/v1/client-errors/", { query, signal })
export const setClientErrorStatus = (fingerprint: string, status: ClientErrorStatus) =>
  adminRequest<{ fingerprint: string; status: ClientErrorStatus }>("audit/v1/client-errors/", { method: "PATCH", body: { fingerprint, status } })

/** Category names as staff read them */
export const CATEGORY_LABELS: Record<string, string> = {
  auth: "Sign-in & accounts",
  security: "Security",
  user: "Team & customers",
  role: "Roles",
  profile: "Profiles",
  address: "Addresses",
  lot: "Products",
  auction: "Auctions",
  bid: "Bids",
  cart: "Cart",
  order: "Orders",
  payment: "Payments",
  refund: "Refunds",
  shipping: "Shipping",
  email: "Emails",
  notification: "Notifications",
  newsletter: "Newsletter",
  campaign: "Campaigns",
  contact: "Contact form",
  content: "Content",
  settings: "Settings",
  system: "System",
  frontend: "Website errors",
}

export const SEVERITY_LABELS: Record<Severity, string> = { info: "Info", warning: "Warning", critical: "Critical" }
export const ACTOR_LABELS: Record<ActorType, string> = { customer: "Customer", employee: "Staff", system: "System", webhook: "Webhook", anonymous: "Visitor" }

/** Which admin page an audit target opens (target types written by the backend) */
export function targetHref(type: string, id: string): string | null {
  if (!id) return null
  switch (type) {
    case "order":
      return `/admin/orders/${id}`
    case "product":
    case "lot":
      return `/admin/products/${id}`
    case "auction":
      return `/admin/auctions/${id}`
    case "campaign":
      return `/admin/campaigns/${id}`
    case "role":
      return `/admin/roles/${id}`
    case "category":
      return "/admin/categories"
    case "promocode":
      return "/admin/promo-codes"
    case "newsupdate":
      return `/admin/blog/${id}`
    case "contactus":
      return "/admin/inbox"
    case "business":
      return "/admin/settings"
    default:
      return null
  }
}

/** The same object can be logged under more than one name (products were "lot" in the old code) */
export const HISTORY_TYPES: Record<string, string> = { product: "product,lot", lot: "product,lot", user: "user,employee", order: "order" }

/** /admin/activity filtered to one object */
export const historyHref = (type: string, id: string | number) => `/admin/activity?target_type=${encodeURIComponent(HISTORY_TYPES[type] ?? type)}&target_id=${encodeURIComponent(String(id))}`
