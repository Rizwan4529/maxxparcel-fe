import { useCallback } from "react"
import { useNavigate } from "react-router-dom"
import { useCartStore } from "@/stores/cart"
import { newOrderNumber, useOrdersStore, type Address, type Order } from "@/stores/orders"
import { computeTotals, type ShippingMethodId } from "@/lib/pricing"
import { useUIStore } from "@/stores/ui"

type PlaceOrderInput = {
  email: string
  address: Address | null
  shippingMethod: ShippingMethodId
  paymentLabel: string
}

/**
 * Turn the cart into an order, save it, empty the cart and open the
 * confirmation page. Call it after payment succeeds.
 */
export function usePlaceOrder() {
  const navigate = useNavigate()
  const addOrder = useOrdersStore((s) => s.addOrder)

  return useCallback(
    ({ email, address, shippingMethod, paymentLabel }: PlaceOrderInput) => {
      const { items, promoCode, clear } = useCartStore.getState()
      if (items.length === 0) return null
      const totals = computeTotals(items, promoCode, shippingMethod)
      const order: Order = {
        id: crypto.randomUUID(),
        number: newOrderNumber(),
        createdAt: new Date().toISOString(),
        email,
        items,
        totals,
        promoCode,
        shippingMethod: totals.hasPhysical ? shippingMethod : null,
        address: totals.hasPhysical ? address : null,
        paymentLabel,
        status: totals.hasPhysical ? "processing" : "in-progress",
      }
      addOrder(order)
      clear()
      useUIStore.getState().setCartOpen(false)
      navigate("/order-success", { state: { orderId: order.id }, replace: true })
      return order
    },
    [addOrder, navigate],
  )
}
