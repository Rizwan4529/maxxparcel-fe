import { useCallback } from "react"
import { useNavigate } from "react-router-dom"
import type { Product } from "@/data/types"
import { useCartStore } from "@/stores/cart"
import { useAddToCart } from "@/hooks/use-add-to-cart"

/** Put the product in the cart (if it isn't already) and go straight to checkout. */
export function useBuyNow() {
  const navigate = useNavigate()
  const addToCart = useAddToCart()

  return useCallback(
    (product: Product, quantity = 1) => {
      const inCart = useCartStore.getState().items.some((i) => i.id === product.id)
      const added = inCart ? quantity : addToCart(product, quantity, { silent: true })
      if (added > 0) navigate("/checkout")
    },
    [addToCart, navigate],
  )
}
