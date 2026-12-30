import { useCallback } from "react"
import { useNavigate } from "react-router-dom"
import { toast } from "@/lib/toast"
import type { Product } from "@/data/types"
import { isInStock } from "@/data"
import { useCartStore } from "@/stores/cart"
import { useUIStore } from "@/stores/ui"

/**
 * Add a product to the cart, open the cart drawer and confirm it with a
 * toast that has a "View cart" action. Returns the quantity actually added.
 * `silent` skips the drawer and toast (used by Buy now and bundle adds).
 */
export function useAddToCart() {
  const addItem = useCartStore((s) => s.addItem)
  const navigate = useNavigate()

  return useCallback(
    (product: Product, quantity = 1, options?: { silent?: boolean }) => {
      if (!isInStock(product)) {
        toast.error("Out of stock", { description: `${product.title} is sold out right now.` })
        return 0
      }

      const added = addItem(product, quantity)

      if (added === 0) {
        toast.warning("Limit reached", {
          description: `You already have the maximum quantity of ${product.title} in your cart.`,
        })
        return 0
      }

      if (!options?.silent) {
        useUIStore.getState().setCartOpen(true)
        toast.success(added > 1 ? `${added} items added to cart` : "Added to cart", {
          id: `cart-${product.id}`,
          description: product.title,
          action: { label: "View cart", onClick: () => navigate("/cart") },
        })
      }
      return added
    },
    [addItem, navigate],
  )
}
