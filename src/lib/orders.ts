import { api, apiRequest } from "@/lib/api"
import { PLACEHOLDER_IMAGE } from "@/data/adapters"
import type { CartItem } from "@/stores/cart"
import type { Address, Order, OrderStatus } from "@/stores/orders"
import type { ShippingMethodId, Totals } from "@/lib/pricing"
import { STORE } from "@/lib/store-config"
import { roundMoney } from "@/lib/format"
import type { OrderRequest, RequestOptions } from "@/lib/account"

// ── Addresses ──

export type ApiAddress = {
  id: number
  label: string
  full_name: string
  phone: string
  address: string
  address_2: string
  postal_code: string | null
  is_default: boolean
  country: { id: number; name: string; code: string; iso2?: string } | null
  state: { name: string; state_code?: string | null } | null
  city: { name: string } | null
}

export const listAddresses = () => api<ApiAddress[]>("customer/v1/shipping/address/", { query: { limit: 50, offset: 0 } })

/** Form values (Address) to the API's address body. */
function addressBody(address: Address, extra: { label?: string; is_default?: boolean } = {}) {
  return {
    label: extra.label ?? "Home",
    full_name: `${address.firstName} ${address.lastName}`.trim(),
    phone: address.phone ?? "",
    address: address.line1,
    address_2: address.line2 ?? "",
    country_code: address.country,
    state_name: address.region,
    city_name: address.city,
    postal_code: address.postalCode,
    ...(extra.is_default !== undefined ? { is_default: extra.is_default } : {}),
  }
}

export const createAddress = (address: Address, extra?: { label?: string; is_default?: boolean }) =>
  apiRequest<ApiAddress>("customer/v1/shipping/address/", { method: "POST", body: addressBody(address, extra) })

export const updateAddress = (id: number, address: Address, extra?: { label?: string; is_default?: boolean }) =>
  apiRequest<ApiAddress>("customer/v1/shipping/address/", { method: "PATCH", query: { id }, body: addressBody(address, extra) })

export const deleteAddress = (id: number) => apiRequest("customer/v1/shipping/address/", { method: "DELETE", query: { id } })

/** The API's address (or an order's saved copy of it) in the form's shape. */
export function toAddress(a: Partial<ApiAddress> | null | undefined): Address | null {
  if (!a) return null
  const [firstName = "", ...rest] = (a.full_name ?? "").trim().split(/\s+/)
  return {
    firstName,
    lastName: rest.join(" "),
    line1: a.address ?? "",
    line2: a.address_2 || undefined,
    city: a.city?.name ?? "",
    region: a.state?.state_code || a.state?.name || "",
    postalCode: a.postal_code ?? "",
    country: a.country?.iso2 ?? "US",
    phone: a.phone || undefined,
  }
}

// ── Promo codes ──

export type PromoCheck = { code: string; percent: number; label: string; discount: string }

export const checkPromo = (code: string, subTotal: number) =>
  api<PromoCheck>("order/v1/promo/check/", { method: "POST", auth: false, body: { code, sub_total: subTotal.toFixed(2) } })

// ── Orders ──

type ApiOrderProduct = {
  id: number
  title: string
  slug: string
  product_type: "Physical" | "Service" | "Digital"
  delivery_time: string
  price: string
  stock: number
  front_image: string | null
  images: { image: string }[]
}

export type ApiOrder = {
  id: number
  order_number: string
  type: "Sale" | "Auction"
  status: "Pending" | "Processing" | "Shipped" | "Delivered" | "Cancelled" | "Returned"
  sub_total: string
  discount: string
  shipping_fee: string
  taxes: string
  total_amount: string
  shipping_method: ShippingMethodId | null
  promo_code: string | null
  shipping_address: Partial<ApiAddress> | null
  items: { id: number; quantity: number; unit_price: string; product: ApiOrderProduct | null }[]
  tracking_number: string | null
  tracking_url: string | null
  paid_at: string | null
  created_at: string
  request?: OrderRequest | null
  request_options?: RequestOptions | null
}

function toCartItem(item: ApiOrder["items"][number]): CartItem {
  const p = item.product
  const type = p?.product_type === "Physical" ? "physical" : "service"
  return {
    id: String(p?.id ?? item.id),
    slug: p?.slug || String(p?.id ?? ""),
    title: p?.title ?? "Removed product",
    image: p?.front_image ?? p?.images?.[0]?.image ?? PLACEHOLDER_IMAGE,
    price: Number(item.unit_price),
    type,
    deliveryTime: type === "service" ? p?.delivery_time || undefined : undefined,
    quantity: item.quantity,
  }
}

function toStatus(status: ApiOrder["status"], hasPhysical: boolean): OrderStatus {
  switch (status) {
    case "Pending":
      return "pending"
    case "Processing":
      return hasPhysical ? "processing" : "in-progress"
    case "Shipped":
      return "shipped"
    case "Delivered":
      return hasPhysical ? "delivered" : "completed"
    case "Cancelled":
      return "cancelled"
    default:
      return "returned"
  }
}

export function toOrder(o: ApiOrder, email = ""): Order {
  const items = (o.items ?? []).map(toCartItem)
  const hasPhysical = items.some((i) => i.type === "physical")
  const physicalSubtotal = roundMoney(items.filter((i) => i.type === "physical").reduce((s, i) => s + i.price * i.quantity, 0))
  const totals: Totals = {
    subtotal: Number(o.sub_total),
    physicalSubtotal,
    discount: Number(o.discount ?? 0),
    shipping: Number(o.shipping_fee),
    tax: Number(o.taxes ?? 0),
    total: Number(o.total_amount),
    freeShippingRemaining: hasPhysical ? Math.max(0, roundMoney(STORE.freeShippingThreshold - physicalSubtotal)) : 0,
    hasPhysical,
  }
  return {
    id: String(o.id),
    number: o.order_number,
    createdAt: o.created_at.replace(" ", "T") + (/[zZ]$/.test(o.created_at) ? "" : "Z"),
    email,
    items,
    totals,
    promoCode: o.promo_code,
    shippingMethod: o.shipping_method,
    address: toAddress(o.shipping_address),
    paymentLabel: o.paid_at ? "card" : "",
    status: toStatus(o.status, hasPhysical),
    awaitingPayment: o.status === "Pending" && !o.paid_at,
    trackingNumber: o.tracking_number,
    trackingUrl: o.tracking_url,
    isAuction: o.type === "Auction",
    paidAt: o.paid_at,
    request: o.request ?? null,
    requestOptions: o.request_options ?? null,
  }
}

export async function listOrders(email = "") {
  const orders = await api<ApiOrder[]>("order/v1/", { query: { limit: 100, offset: 0, order: "desc", order_by: "created_at" } })
  return orders.map((o) => toOrder(o, email))
}

export async function getOrder(id: string, email = "") {
  return toOrder(await api<ApiOrder>("order/v1/", { query: { id } }), email)
}

export type PlaceOrderInput = {
  items: { product: number; quantity: number }[]
  shippingAddressId: number | null
  shippingMethod: ShippingMethodId
  promoCode: string | null
}

/** Create the order (stock is held for it) and return it; prices always come from the server. */
export async function placeOrder({ items, shippingAddressId, shippingMethod, promoCode }: PlaceOrderInput) {
  return api<ApiOrder>("order/v1/", {
    method: "POST",
    body: {
      items,
      shipping_address: shippingAddressId,
      shipping_method: shippingMethod,
      ...(promoCode ? { promo_code: promoCode } : {}),
    },
  })
}

/** Stripe client secret for paying the order (reuses the open payment when there is one). */
export async function paymentIntent(orderId: string | number) {
  return api<{ client_secret: string }>("order/v1/payment-intent/", { method: "POST", body: { order_id: Number(orderId) } })
}

/** Cancel one of your own unpaid orders: its items go back on sale. */
export const cancelOrder = (id: string) => apiRequest("order/v1/cancel/", { method: "POST", query: { id } })
