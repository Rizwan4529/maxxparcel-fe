import { useCallback } from "react"
import { toast } from "@/lib/toast"
import type { Product } from "@/data/types"
import { useWishlistStore } from "@/stores/wishlist"

/** Toggle a product in the wishlist with a short confirmation toast. */
export function useToggleWishlist() {
  const toggle = useWishlistStore((s) => s.toggle)

  return useCallback(
    (product: Pick<Product, "id" | "title">) => {
      const added = toggle(product.id)
      toast(added ? "Saved to wishlist" : "Removed from wishlist", {
        id: `wishlist-${product.id}`,
        description: product.title,
      })
      return added
    },
    [toggle],
  )
}
