import { ADMIN_NAV } from "@/lib/admin/nav"
import type { PermissionItem } from "@/lib/admin/people"

/**
 * The role editor's permission matrix. Backend permission code names (script_permissions.py) are "<action>_<thing>";
 * each thing belongs to the sidebar section where staff meet it, with a readable name, and each action gets a short verb.
 */

const ACTIONS: Record<string, { label: string; order: number }> = {
  show: { label: "Show in menu", order: 0 },
  get: { label: "View", order: 1 },
  read: { label: "View", order: 1 },
  create: { label: "Add", order: 2 },
  upload: { label: "Upload", order: 2 },
  update: { label: "Edit", order: 3 },
  toggle: { label: "Deactivate", order: 4 },
  export: { label: "Export", order: 4 },
  reply: { label: "Reply", order: 4 },
  send: { label: "Send", order: 4 },
  manage: { label: "Manage", order: 4 },
  receive: { label: "Receive", order: 4 },
  delete: { label: "Delete", order: 5 },
}

const THINGS: Record<string, { section: string; label: string; hint?: string }> = {
  admin_dashboard: { section: "overview", label: "Dashboard" },
  profit_analytics: { section: "overview", label: "Profit and analytics", hint: "Revenue, margins and the analytics page" },
  product: { section: "catalogue", label: "Products" },
  category: { section: "catalogue", label: "Categories" },
  tag: { section: "catalogue", label: "Tags" },
  image: { section: "catalogue", label: "Media uploads", hint: "Upload pictures for products, posts and pages" },
  auction: { section: "auctions", label: "Auctions", hint: "Auctions, live sessions and bidding history" },
  order: { section: "sales", label: "Orders", hint: "Orders, returns and cancellations" },
  shipping_label: { section: "sales", label: "Shipping labels", hint: "Buy and void postage with Shippo" },
  promo_code: { section: "sales", label: "Discount codes" },
  customer: { section: "customers", label: "Customers", hint: "Edit means account actions: deactivate, unlock, resend emails" },
  newsletter: { section: "customers", label: "Newsletter subscribers" },
  campaign: { section: "marketing", label: "Email campaigns", hint: "Also email activity and customer notifications" },
  suppression: { section: "marketing", label: "Suppression list" },
  news_update: { section: "content", label: "Blog posts" },
  news_category: { section: "content", label: "Blog categories" },
  faq: { section: "content", label: "FAQs" },
  contact_us: { section: "content", label: "Customer messages" },
  contact_subject: { section: "content", label: "Contact form subjects" },
  hotlink: { section: "content", label: "Embedder", hint: "Hosted product images, the HTML made from them, saved HTML and its emails" },
  user: { section: "team", label: "Staff", hint: "Deactivate covers reactivating too" },
  role: { section: "team", label: "Roles and permissions" },
  business: { section: "system", label: "Settings and pages", hint: "Store settings, shipping charges, pages and the announcement bar" },
  audit_log: { section: "system", label: "Activity log" },
  system_alerts: { section: "system", label: "System alerts", hint: "Emails about server errors, failing emails, failed sign-ins and rejected webhooks" },
  profile: { section: "system", label: "Own profile" },
}

export type MatrixAction = { id: number; code: string; label: string; order: number; description: string }
export type MatrixRow = { key: string; label: string; hint?: string; actions: MatrixAction[] }
export type MatrixSection = { id: string; label: string; rows: MatrixRow[] }

function split(code: string) {
  const [verb, ...rest] = code.split("_")
  if (ACTIONS[verb]) return { verb, thing: rest.join("_") }
  return { verb: "", thing: code }
}

/** Groups the backend's permissions by sidebar section, in sidebar order. Unknown ones land in "Other". */
export function buildMatrix(permissions: PermissionItem[]): MatrixSection[] {
  const sections = new Map<string, MatrixSection>(ADMIN_NAV.map((g) => [g.id, { id: g.id, label: g.label, rows: [] }]))
  sections.set("other", { id: "other", label: "Other", rows: [] })
  const rows = new Map<string, MatrixRow & { section: string }>()

  for (const p of permissions) {
    if (p.code_name === "su") continue
    const { verb, thing } = split(p.code_name)
    const known = THINGS[thing]
    const key = known ? thing : p.code_name
    let row = rows.get(key)
    if (!row) {
      row = { key, section: known?.section ?? "other", label: known?.label ?? p.module_label ?? p.name, hint: known?.hint, actions: [] }
      rows.set(key, row)
    }
    const action = ACTIONS[verb]
    row.actions.push({ id: p.id, code: p.code_name, label: known && action ? action.label : p.name, order: action?.order ?? 9, description: p.description })
  }

  // Rows in the order of THINGS (the sidebar's order); unknown ones last
  const rank = Object.keys(THINGS)
  const sorted = [...rows.values()].sort((a, b) => (rank.indexOf(a.key) + 1 || 999) - (rank.indexOf(b.key) + 1 || 999))
  for (const row of sorted) {
    // "show_*" only gates something on its own where there's no read permission (the dashboard)
    if (!row.actions.some((a) => a.order === 1)) row.actions.forEach((a) => a.code.startsWith("show_") && (a.label = "View"))
    row.actions.sort((a, b) => a.order - b.order)
    sections.get(row.section)?.rows.push(row)
  }
  return [...sections.values()].filter((s) => s.rows.length > 0)
}
