import { useLocation } from "react-router-dom"
import { ComingSoon } from "@/components/admin/AdminPage"
import { findAdminItem } from "@/lib/admin/nav"
import { usePageMeta } from "@/hooks/use-page-meta"
import AdminNotFoundPage from "@/pages/admin/AdminNotFoundPage"

/** What each section will hold, shown until it's built (no made-up data in the meantime). */
const PLANNED: Record<string, string> = {
  "": "Today's sales, orders to ship, live auction status and what needs your attention.",
  analytics: "Revenue, profit and best sellers over any date range, with charts you can export.",
  products: "Every product with stock, prices, photos, specs and the 360° view, plus bulk edits.",
  categories: "The shop's categories and sub-categories, their icons and order.",
  auctions: "Create and schedule auctions, add lots, and follow results.",
  live: "The auction that's live right now: bids as they come in, time left and lots closing next.",
  bids: "Every bid across auctions, with bidders, amounts and outcomes.",
  orders: "Orders with payment and shipping status, tracking, cancellations and refunds.",
  requests: "Return and cancellation requests waiting for a decision, return deadlines and refunds.",
  "shipping-labels": "Buy, print and void USPS labels, one order or a batch at a time.",
  "promo-codes": "Discount codes with limits, dates and usage.",
  customers: "Customer accounts with their orders, bids, addresses and status.",
  subscribers: "Newsletter subscribers, confirmations and exports.",
  campaigns: "Write, test, schedule and send email campaigns, then see how they did.",
  suppressions: "Addresses that must never be emailed, and why.",
  "email-activity": "Every email sent, delivered, opened, bounced or blocked.",
  notifications: "The emails and in-app messages the store sends, and their wording.",
  blog: "Blog posts and topics, with the rich text editor and cover images.",
  faqs: "Help centre questions and answers, grouped by topic.",
  inbox: "Messages from the contact form, with replies sent by email.",
  pages: "Shipping, returns, terms and privacy pages, and the announcement bar.",
  staff: "Invite staff, give them a role, deactivate accounts.",
  roles: "Roles and exactly which parts of the admin each one can use.",
  activity: "Who did what and when, with filters and export.",
  "client-errors": "Errors shoppers' browsers ran into, grouped so the worst show first.",
  settings: "Store details, logo, shipping, tax, payments and email settings.",
}

export default function AdminSectionPage() {
  const { pathname } = useLocation()
  const item = findAdminItem(pathname)
  usePageMeta({ title: item?.label ?? "Admin", noindex: true })
  if (!item) return <AdminNotFoundPage />
  return <ComingSoon title={item.label} what={PLANNED[item.path] ?? "This section is being built."} />
}
