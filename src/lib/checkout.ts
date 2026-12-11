import type { Stripe, StripeElements } from "@stripe/stripe-js"
import { ApiError } from "@/lib/api"
import { cancelOrder, paymentIntent, placeOrder, type ApiOrder } from "@/lib/orders"
import type { ShippingMethodId } from "@/lib/pricing"
import { toCents } from "@/lib/stripe"
import { useCartStore, type CartItem } from "@/stores/cart"
import { useUIStore } from "@/stores/ui"

/**
 * The order placed for the current cart while it waits for payment. Placing an order holds its stock, so a second
 * try (card declined, wallet closed) pays the same order instead of placing another; if the cart, address, delivery
 * or code changed in between, the old order is cancelled first so its items are free again.
 */
const PENDING_KEY = "maxxparcel-pending-order"

type PendingOrder = { id: number; signature: string; total: number }

type OrderRequest = {
  items: CartItem[]
  shippingAddressId: number | null
  shippingMethod: ShippingMethodId
  promoCode: string | null
}

const signatureOf = (r: OrderRequest) =>
  JSON.stringify([
    r.items.map((i) => [i.id, i.quantity]).sort(),
    r.items.some((i) => i.type === "physical") ? [r.shippingAddressId, r.shippingMethod] : null,
    r.promoCode,
  ])

function readPending(): PendingOrder | null {
  try {
    return JSON.parse(sessionStorage.getItem(PENDING_KEY) ?? "null")
  } catch {
    return null
  }
}

export const forgetPendingOrder = () => sessionStorage.removeItem(PENDING_KEY)

async function dropPending(pending: PendingOrder) {
  forgetPendingOrder()
  try {
    await cancelOrder(String(pending.id))
  } catch {
    // Already paid, cancelled or expired: nothing to free
  }
}

export type PreparedOrder = { orderId: number; total: number; clientSecret: string }

/** Place the order (or reuse the one already waiting for this cart) and open its Stripe payment. */
export async function prepareOrder(request: OrderRequest): Promise<PreparedOrder> {
  const signature = signatureOf(request)
  const pending = readPending()

  if (pending?.signature === signature) {
    try {
      const { client_secret } = await paymentIntent(pending.id)
      return { orderId: pending.id, total: pending.total, clientSecret: client_secret }
    } catch (error) {
      // The order can't be paid any more (cancelled, expired): place a fresh one below
      if (!(error instanceof ApiError)) throw error
      forgetPendingOrder()
    }
  } else if (pending) {
    await dropPending(pending)
  }

  const order: ApiOrder = await placeOrder({
    items: request.items.map((i) => ({ product: Number(i.id), quantity: i.quantity })),
    shippingAddressId: request.shippingAddressId,
    shippingMethod: request.shippingMethod,
    promoCode: request.promoCode,
  })
  const total = Number(order.total_amount)
  sessionStorage.setItem(PENDING_KEY, JSON.stringify({ id: order.id, signature, total } satisfies PendingOrder))
  const { client_secret } = await paymentIntent(order.id)
  return { orderId: order.id, total, clientSecret: client_secret }
}

export const orderSuccessPath = (orderId: number | string) => `/order-success?order=${orderId}`

/**
 * Take the payment for a prepared order with what the customer entered in Stripe's fields (card or wallet).
 * Returns an error message, or null once Stripe accepted the payment (or is sending the customer to their bank to
 * confirm it, after which Stripe brings them back to the order page).
 */
export async function confirmOrderPayment(
  stripe: Stripe,
  elements: StripeElements,
  order: PreparedOrder,
  shownAmount: number,
) {
  // The amount in Stripe's fields has to match what the server charges (the server always works out the total)
  if (toCents(shownAmount) !== toCents(order.total)) {
    elements.update({ amount: toCents(order.total) })
    const { error: submitError } = await elements.submit()
    if (submitError) return submitError.message ?? "Please check your payment details."
  }
  const { error } = await stripe.confirmPayment({
    elements,
    clientSecret: order.clientSecret,
    confirmParams: { return_url: `${window.location.origin}${orderSuccessPath(order.orderId)}` },
    redirect: "if_required",
  })
  if (error) return error.message ?? "Your payment could not be completed. Please try again."
  return null
}

/** After a successful payment: empty the cart and forget the pending order. */
export function finishCheckout() {
  forgetPendingOrder()
  useCartStore.getState().clear()
  useUIStore.getState().setCartOpen(false)
}

/** True when this order is the one the current cart is waiting to pay (so paying it elsewhere empties the cart). */
export const isCheckoutOrder = (orderId: number | string) => String(readPending()?.id ?? "") === String(orderId)
