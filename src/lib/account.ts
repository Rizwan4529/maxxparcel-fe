import { api, apiRequest } from "@/lib/api"
import type { ApiProduct } from "@/data/adapters"

/**
 * The signed-in customer's server-side data: cart, wishlist, notifications, order requests and the account overview.
 * Shapes are only the fields the storefront reads.
 */

// ── Server cart ──

export type ApiCartProduct = {
  id: number
  title: string
  slug: string
  product_type: "Physical" | "Service" | "Digital"
  starting_price: string
  price: string
  stock: number
  delivery_time: string
  available: boolean
  max_quantity: number | null
  front_image: string | null
  images: { image: string }[]
}

export type ApiCart = {
  id: number | null
  count: number
  items: { id: number; quantity: number; product: ApiCartProduct }[]
  skipped?: number[]
}

export type CartLine = { product: number; quantity: number }

export const getServerCart = () => api<ApiCart>("order/v1/cart/")

/** Merge (sign-in) or replace (keep in step) the server cart with the browser's lines. */
export const putServerCart = (items: CartLine[], replace: boolean) =>
  api<ApiCart>("order/v1/cart/", { method: "PUT", body: { items, replace } })

// ── Wishlist ──

export type ApiWishlistRow = {
  id: number
  lot: (ApiProduct & { available: boolean }) | null
  auction_lot: (ApiProduct & { lot_id: number; current_bid: number | null; auction: number }) | null
  created_at: string
}

export const getWishlist = () =>
  api<ApiWishlistRow[]>("customer/v1/wishlist/", { query: { limit: 200, offset: 0, order: "desc", order_by: "created_at" } })

export const syncWishlist = (lots: number[], auctionLots: number[] = []) =>
  api<ApiWishlistRow[]>("customer/v1/wishlist/sync/", { method: "POST", body: { lots, auction_lots: auctionLots } })

export const addToWishlist = (target: { lot?: number; auction_lot?: number }) =>
  api<ApiWishlistRow>("customer/v1/wishlist/", { method: "POST", body: target })

export const removeFromWishlist = (target: { lot?: number; auction_lot?: number }) =>
  apiRequest("customer/v1/wishlist/", { method: "DELETE", query: target })

// ── Notifications ──

export type ApiNotification = {
  id: number
  title: string
  body: string
  is_read: boolean
  read_at: string | null
  url: string
  metadata: Record<string, unknown>
  created_at: string
}

export const getNotificationSummary = () =>
  api<{ unread_count: number; latest: ApiNotification[] }>("notifications/v1/summary/", { query: { limit: 6 } })

export const listNotifications = (offset: number, limit: number, unreadOnly = false) =>
  apiRequest<ApiNotification[]>("notifications/v1/", {
    query: { limit, offset, order: "desc", order_by: "created_at", ...(unreadOnly ? { is_read: false } : {}) },
  })

export const markNotificationRead = (id: number) =>
  api<{ unread_count: number }>("notifications/v1/read/", { method: "PATCH", query: { id } })

export const markAllNotificationsRead = () =>
  apiRequest<{ unread_count: number }>("notifications/v1/read/", { method: "PATCH", query: { all: true } })

export const clearNotification = (id: number) => apiRequest("notifications/v1/", { method: "DELETE", query: { id } })

/**
 * Where a notification leads in this store. Older notices may carry the previous site's paths
 * (/orders, /bids, /dashboard, /cart/payment?order=), so those are mapped too.
 */
export function notificationHref(n: Pick<ApiNotification, "url" | "metadata">) {
  const meta = n.metadata ?? {}
  const orderPk = meta.order_pk as number | string | undefined
  const url = (n.url || "").trim()
  if (!url || url === "/") return orderPk ? `/account/orders/${orderPk}` : "/account?tab=notifications"
  if (/^https?:/i.test(url)) return url
  if (url.startsWith("/orders")) return orderPk ? `/account/orders/${orderPk}` : "/account"
  if (url.startsWith("/bids")) return "/account?tab=bids"
  if (url.startsWith("/dashboard")) return "/account"
  const pay = url.match(/^\/cart\/payment\?order=(\d+)/)
  if (pay) return `/account/orders/${pay[1]}`
  return url
}

// ── SMS alerts ──

export type SmsSettings = { available: boolean; enabled: boolean; phone: string; outbid: boolean; closing: boolean }

export const getSmsSettings = () => api<SmsSettings>("notifications/v1/sms/")

export const saveSmsSettings = (body: Partial<SmsSettings> & { consent_text?: string }) =>
  apiRequest<SmsSettings>("notifications/v1/sms/", { method: "PUT", body })

// ── Account overview ──

export type AccountOverview = {
  total_amount_spent: number
  total_products_purchased: number
  total_won_bids: number
  total_auctions_attended: number
  orders_in_progress: number
  orders_completed: number
  orders_awaiting_payment: number
  awaiting_payment: { id: number; order_number: string; type: string; total_amount: string; created_at: string }[]
  active_bids: number
  wishlist_count: number
}

export const getAccountOverview = () => api<AccountOverview>("analytics/v1/summary/customer/")

export type MonthlySpending = { month_name: string; spendings: string | number; items_purchased: number }

export const getMonthlySpending = () =>
  api<MonthlySpending[] | Record<string, MonthlySpending>>("analytics/v1/spending/summary/customer/", { query: { limit: 6 } })

// ── Cancellation and return requests ──

export type RequestReason = { value: string; label: string; photos_required: boolean }

export type RequestOptions = {
  available: boolean
  type?: "Cancellation" | "Return"
  reasons?: RequestReason[]
  deadline?: string
  message?: string
  services_only?: boolean
}

export type OrderRequest = {
  id: number
  type: "Cancellation" | "Return"
  reason: string
  reason_label: string
  message: string
  status: string
  fault: string | null
  rejection_reason: string | null
  created_at: string
  decided_at: string | null
  return_deadline: string | null
  return_tracking_number: string | null
  return_shipped_at: string | null
  received_at: string | null
  refund_amount: string | null
  refund_status: string | null
  refunded_at: string | null
  overdue: boolean
  images: string[]
  return_address?: string | null
  expected_refund?: { amount: string; shipping_kept: string; handling_fee: string } | null
}

export type ReturnPolicy = {
  return_window_days?: number
  return_ship_back_days?: number
  return_handling_fee?: string | number
  max_images?: number
  max_image_mb?: number
}

export const getReturnPolicy = () => api<ReturnPolicy>("order/v1/request/policy/", { auth: false })

export const createOrderRequest = (form: FormData) => apiRequest<OrderRequest>("order/v1/request/", { method: "POST", body: form })

export const addReturnTracking = (requestId: number, trackingNumber: string, postage?: string) =>
  apiRequest<OrderRequest>("order/v1/request/return/", {
    method: "PATCH",
    query: { id: requestId },
    body: { tracking_number: trackingNumber, ...(postage ? { postage } : {}) },
  })
