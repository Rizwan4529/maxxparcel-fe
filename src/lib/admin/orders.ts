import { adminRequest } from "@/lib/admin/api"
import { API_URL, ApiError } from "@/lib/api"
import { useAdminAuthStore } from "@/stores/admin-auth"

/** Admin sales API: orders, staff notes, the timeline, shipping labels, returns & cancellations, promo codes. */

export const ORDERS_KEY = ["admin", "orders"]
export const REQUESTS_KEY = ["admin", "order-requests"]
export const PROMOS_KEY = ["admin", "promo-codes"]
export const LABELS_KEY = ["admin", "labels"]

export type OrderStatus = "Pending" | "Processing" | "Shipped" | "Delivered" | "Cancelled" | "Returned"
export const ORDER_STATUSES: OrderStatus[] = ["Pending", "Processing", "Shipped", "Delivered", "Cancelled", "Returned"]
/**
 * Forward-only, like the server (Pending > Processing > Shipped > Delivered; Cancelled / Returned are final).
 * Returned isn't offered: the server only sets it when a return is refunded.
 */
export const NEXT_STATUSES: Record<OrderStatus, OrderStatus[]> = {
  Pending: ["Processing", "Shipped", "Delivered", "Cancelled"],
  Processing: ["Shipped", "Delivered", "Cancelled"],
  Shipped: ["Delivered"],
  Delivered: [],
  Cancelled: [],
  Returned: [],
}
/** Service orders read as a work flow: no shipping step */
export const SERVICE_LABELS: Partial<Record<OrderStatus, string>> = { Processing: "In progress", Delivered: "Completed" }

const PLAIN_STATUS: Partial<Record<string, string>> = { Pending: "Not paid yet", Processing: "To do" }
/** The status as the admin shows it. `label` is the server's own ("In progress" for service orders), kept when it differs. */
export const orderStatusText = (status: string, label?: string) => (label && label !== status ? label : (PLAIN_STATUS[status] ?? status))

/** Shippo's tracking codes in plain words */
export const TRACKING_LABELS: Record<string, string> = {
  PRE_TRANSIT: "Label created",
  TRANSIT: "In transit",
  DELIVERED: "Delivered",
  RETURNED: "Returned to sender",
  FAILURE: "Delivery problem",
  UNKNOWN: "No updates yet",
}

export type OrderContents = "Physical" | "Services" | "Mixed"
export type PaymentState = "Unpaid" | "Paid" | "Partly refunded" | "Refunded"
export type Person = { id: number; name: string; email: string }

export type OrderRow = {
  id: number
  order_number: string
  created_at: string
  customer: Person | null
  type: "Sale" | "Auction"
  contents: OrderContents
  items: { title: string; quantity: number; thumbnail: string | null; product_id: number | null }[]
  item_count: number
  total_amount: string
  payment_state: PaymentState
  status: OrderStatus
  status_label: string
  /** null for service-only orders (nothing to ship) */
  label: { state: "bought" | "voided" | null; tracking_number: string | null; shipment_id: number | null } | null
  tracking_status: string | null
  open_request: { id: number; type: "Cancellation" | "Return"; status: string } | null
}

export type OrderItem = {
  id: number
  quantity: number
  unit_price: string
  product: { id: number; title: string; slug: string; product_type: string; front_image: string | null; category: { name: string } | null } | null
}

export type Address = {
  full_name?: string
  address?: string
  address_2?: string
  city_name?: string
  state_name?: string
  postal_code?: string
  phone?: string
  country?: { name: string; iso2: string } | null
} | null

export type Payment = {
  status: string
  amount: string
  currency: string
  paid_at: string | null
  stripe_payment_intent: string | null
  source: "checkout" | "winning bid"
  dashboard_url: string | null
} | null

export type Refund = { request_id: number; type: string; amount: string; status: string; refunded_at: string | null; stripe_refund_id: string | null }

export type Shipment = {
  id: number
  status: "rated" | "purchased" | "void_requested" | "voided" | "failed"
  status_message: string | null
  batch_id: string | null
  carrier: string | null
  service_name: string | null
  service_token: string | null
  tracking_number: string | null
  tracking_url: string | null
  label_url: string | null
  label_file_type: string | null
  postage_cost: string | null
  currency: string | null
  insurance_amount: string | null
  signature: boolean
  length: string | null
  width: string | null
  height: string | null
  weight_oz: string | null
  rates: Rate[]
  is_test: boolean
  purchased_at: string | null
  voided_at: string | null
  created_at: string
  orders: { id: number; order_number: string; status: OrderStatus }[]
}

export type Rate = {
  rate_id: string
  service: string
  service_token: string
  price: string
  currency: string
  estimated_days: number | null
  delivery_estimate: string | null
  cheapest: boolean
}

export type OrderDetail = {
  id: number
  order_number: string
  created_at: string
  type: "Sale" | "Auction"
  status: OrderStatus
  status_label: string
  contents: OrderContents
  sub_total: string
  shipping_fee: string
  shipping_method: string | null
  promo_code: string | null
  discount: string
  taxes: string
  total_amount: string
  notes: string | null
  tracking_number: string | null
  carrier: string | null
  tracking_status: string | null
  tracking_status_details: string | null
  tracking_status_date: string | null
  tracking_eta: string | null
  tracking_history: { status: string; status_details?: string; status_date?: string; location?: string }[]
  tracking_url: string | null
  paid_at: string | null
  shipped_at: string | null
  delivered_at: string | null
  customer: { id: number; full_name: string; email: string; mobile: string | null }
  shipping_address: Address
  items: OrderItem[]
  auction: { auction_lot_id: number; auction_id: number; auction_name: string } | null
  payment: Payment
  payment_state: PaymentState
  refunds: Refund[]
  request: { id: number; type: string; status: string } | null
  shipments: Shipment[]
}

export type TimelineEvent = {
  id: number
  created_at: string
  actor_type: string
  actor_repr: string
  category: string
  action: string
  action_label: string
  severity: string
  message: string
}
export type TimelineEmail = {
  message_id: string
  subject: string
  name: string
  sent_at: string | null
  delivered_at: string | null
  opened_at: string | null
  clicked_at: string | null
  problem: { event: string; reason: string; at: string | null } | null
}
export type Timeline = { events: TimelineEvent[]; emails: TimelineEmail[] }
export type OrderNote = { id: number; body: string; created_at: string; created_by: string | null; created_by_id: number | null }

type Q = Record<string, string | number>

export const listOrders = (query: Q, signal?: AbortSignal) => adminRequest<OrderRow[]>("order/v1/admin/", { query: { ...query, api_type: "list" }, signal })
export const getOrder = (id: number | string, signal?: AbortSignal) => adminRequest<OrderDetail>("order/v1/admin/", { query: { id }, signal }).then((r) => r.data)
export const updateOrder = (id: number, body: { status?: OrderStatus; notes?: string; tracking_number?: string; carrier?: string }) =>
  adminRequest<OrderDetail>("order/v1/admin/", { method: "PATCH", query: { id }, body })
export const bulkStatus = (ids: number[], status: OrderStatus) =>
  adminRequest("order/v1/bulk/admin/", { method: "PATCH", query: { id: JSON.stringify(ids) }, body: { status } })
export const cancelOrder = (id: number, body: { fault: "Store" | "Customer"; refund_amount?: string | null; note?: string }) =>
  adminRequest("order/v1/cancel/admin/", { method: "POST", query: { id }, body })
export const getTimeline = (id: number | string, signal?: AbortSignal) => adminRequest<Timeline>("order/v1/admin/timeline/", { query: { id }, signal }).then((r) => r.data)
export const listNotes = (order: number | string, signal?: AbortSignal) => adminRequest<OrderNote[]>("order/v1/admin/notes/", { query: { order, limit: 100 }, signal }).then((r) => r.data)
export const addNote = (order: number, body: string) => adminRequest<OrderNote>("order/v1/admin/notes/", { method: "POST", query: { order }, body: { body } })
export const deleteNote = (id: number) => adminRequest("order/v1/admin/notes/", { method: "DELETE", query: { id } })
export const resendConfirmation = (id: number) => adminRequest("order/v1/admin/resend/", { method: "POST", query: { id } })
export const refreshTracking = (id: number) => adminRequest<OrderDetail>("order/v1/tracking/refresh/", { method: "POST", query: { id } })
export const saveTracking = (id: number, body: { carrier?: string; tracking_number: string }) =>
  adminRequest<OrderDetail>("order/v1/tracking/", { method: "POST", query: { id }, body })

/* ---------- Store charges ---------- */

export type StoreConfig = {
  currency: string
  standard_shipping_fee: string
  express_shipping_fee: string
  free_shipping_threshold: string
  tax_rate: string
  return_days: number
  support_email: string
}
export const getStoreConfig = (signal?: AbortSignal) => adminRequest<StoreConfig>("order/v1/config/public/", { signal, auth: false }).then((r) => r.data)

/* ---------- Shipping labels (Shippo) ---------- */

export type Preset = { id: number; name: string; length: string; width: string; height: string; weight_oz: string }
export type LabelConfig = {
  configured: boolean
  test_mode: boolean
  address_validation: boolean
  label_file_type: string
  ship_from_ready: boolean
  services: { value: string; label: string }[]
  default_service: string
  insurance_threshold: string
  signature_threshold: string
  presets: Preset[]
  batch_max_orders: number
}
export type LabelAddress = { name: string; street1: string; street2: string; city: string; state: string; zip: string; country: string; phone: string; email: string }
export type LabelOrderInfo = {
  order_id: number
  order_number: string
  label_error: string | null
  address: LabelAddress
  combinable_orders: { id: number; order_number: string }[]
  order_total: string
  extras: { insurance: boolean; signature: boolean }
}
export type AddressCheck = { enabled: boolean; valid: boolean; messages: string[]; address: LabelAddress; suggested: LabelAddress | null }
export type RatesBody = {
  order_ids: number[]
  preset_id?: number
  length?: string
  width?: string
  height?: string
  weight_oz?: string
  insurance?: boolean
  signature?: boolean
  address?: LabelAddress
}
export type BatchResult = {
  batch_id: string
  results: { order_ids: number[]; order_numbers: string[]; status: "purchased" | "failed"; shipment: Shipment | null; error: string | null }[]
}

export const getLabelConfig = (signal?: AbortSignal) => adminRequest<LabelConfig>("order/v1/shipping/config/", { signal }).then((r) => r.data)
export const getLabelOrder = (id: number, signal?: AbortSignal) => adminRequest<LabelOrderInfo>("order/v1/shipping/order/", { query: { id }, signal }).then((r) => r.data)
export const validateAddress = (id: number, address?: LabelAddress) =>
  adminRequest<AddressCheck>("order/v1/shipping/address/validate/", { method: "POST", query: { id }, body: address ? { address } : {} })
export const getRates = (body: RatesBody) => adminRequest<Shipment>("order/v1/shipping/rates/", { method: "POST", body })
export const buyLabel = (shipment_id: number, rate_id: string) => adminRequest<Shipment>("order/v1/shipping/buy/", { method: "POST", body: { shipment_id, rate_id } })
export const reprintLabel = (id: number) => adminRequest<Shipment>("order/v1/shipping/label/", { query: { id } })
export const voidLabel = (id: number) => adminRequest<Shipment>("order/v1/shipping/void/", { method: "POST", query: { id } })
export const batchLabels = (body: { order_ids: number[]; preset_id: number; service: string }) =>
  adminRequest<BatchResult>("order/v1/shipping/batch/", { method: "POST", body })

/** The merged label PDF (needs the staff token, so it's fetched and handed over as a file). */
export async function downloadLabelsPdf(query: { batch_id?: string; ids?: string }) {
  const url = new URL(`${API_URL}/order/v1/shipping/batch/pdf/`)
  for (const [k, v] of Object.entries(query)) if (v) url.searchParams.set(k, v)
  const token = useAdminAuthStore.getState().accessToken
  const res = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
  if (!res.ok) {
    const json = (await res.json().catch(() => null)) as { message?: string } | null
    throw new ApiError(json?.message || "The labels couldn't be downloaded", res.status)
  }
  const blob = await res.blob()
  const link = document.createElement("a")
  link.href = URL.createObjectURL(blob)
  link.download = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? "maxxparcel-labels.pdf"
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
}

/* ---------- Returns & cancellations ---------- */

export type RequestTab = "pending" | "awaiting_return" | "overdue" | "postage_due" | "refunded" | "declined"
export type RequestStatus = "Pending" | "Approved" | "Refunded" | "Rejected" | "Closed"
export type Fault = "Store" | "Customer"
export type Quote = { fault: Fault; coin: string; taxes: string; shipping: string; shipping_kept: string; handling_fee: string; paid: string; amount: string }

export type OrderRequestRow = {
  id: number
  order: number
  order_number: string
  order_type: string
  type: "Cancellation" | "Return"
  reason: string
  reason_label: string
  message: string | null
  status: RequestStatus
  fault: Fault | null
  rejection_reason: string | null
  created_at: string
  decided_at: string | null
  return_deadline: string | null
  return_tracking_number: string | null
  return_postage_claimed: string | null
  return_shipped_at: string | null
  received_at: string | null
  refund_amount: string | null
  refund_status: string | null
  refunded_at: string | null
  postage_reimbursement: string | null
  postage_reimbursed_at: string | null
  overdue: boolean
  images: (string | { id: number; image: string })[]
  admin_note: string | null
  decided_by: string | { full_name: string } | null
  created_by_store: boolean
  customer: { id: number; full_name: string; email: string }
  order_status: OrderStatus
  order_total: string
  order_paid_at: string | null
  order_delivered_at: string | null
  items: { id: number; title: string; unit_price: string }[]
  quotes: Partial<Record<Fault, Quote>>
  customer_history: { paid_orders: number; requests: number; refunded_requests: number; declined_requests: number }
}
export type RequestCounts = Record<RequestTab, number> & { returned_coins: number }
export type RequestAction = "approve" | "reject" | "refund" | "reject_return" | "close" | "postage_reimbursed"
export type ReturnedProduct = {
  id: number
  title: string
  starting_price: string
  front_image: string | null
  updated_at: string
  request: { id: number; order_number: string; reason_label: string; fault: Fault | null; customer: string; received_at: string | null } | null
}

export const listRequests = (query: Q, signal?: AbortSignal) => adminRequest<OrderRequestRow[]>("order/v1/request/admin/", { query, signal })
export const getRequestCounts = (signal?: AbortSignal) => adminRequest<RequestCounts>("order/v1/request/admin/counts/", { signal }).then((r) => r.data)
export const actOnRequest = (
  id: number,
  body: { action: RequestAction; fault?: Fault; refund_amount?: string | null; postage_reimbursement?: string | null; reason?: string; admin_note?: string },
) => adminRequest<OrderRequestRow>("order/v1/request/admin/", { method: "PATCH", query: { id }, body })
export const listReturned = (query: Q, signal?: AbortSignal) => adminRequest<ReturnedProduct[]>("order/v1/request/admin/returned/lots/", { query, signal })
export const relistReturned = (id: number) => adminRequest("order/v1/request/admin/returned/lots/", { method: "PATCH", query: { id } })

/* ---------- Promo codes ---------- */

export type PromoCode = {
  id: number
  code: string
  description: string
  percent: number
  is_active: boolean
  starts_at: string | null
  ends_at: string | null
  min_subtotal: string | null
  max_uses: number | null
  used_count: number
  created_at: string
}
export type PromoBody = Omit<PromoCode, "id" | "used_count" | "created_at">

export const listPromos = (query: Q, signal?: AbortSignal) => adminRequest<PromoCode[]>("order/v1/promo/", { query, signal })
export const savePromo = (id: number | null, body: Partial<PromoBody>) =>
  adminRequest<PromoCode>("order/v1/promo/", id ? { method: "PATCH", query: { id }, body } : { method: "POST", body })
export const deletePromos = (ids: number[]) =>
  adminRequest("order/v1/promo/", { method: "DELETE", query: { id: ids.length === 1 ? ids[0] : JSON.stringify(ids) } })
export const getRequest = (id: number | string, signal?: AbortSignal) => adminRequest<OrderRequestRow>("order/v1/request/admin/", { query: { id }, signal }).then((r) => r.data)
