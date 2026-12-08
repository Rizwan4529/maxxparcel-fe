import { Heart } from "lucide-react"
import { motion } from "framer-motion"
import type { Product } from "@/data/types"
import { useIsWishlisted } from "@/stores/wishlist"
import { useToggleWishlist } from "@/hooks/use-toggle-wishlist"
import { cn } from "@/lib/utils"

/** Round heart button that pops when a product is saved. */
export function WishlistButton({ product, className }: { product: Product; className?: string }) {
  const saved = useIsWishlisted(product.id)
  const toggle = useToggleWishlist()

  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.85 }}
      onClick={() => toggle(product)}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${product.title} from wishlist` : `Save ${product.title} to wishlist`}
      className={cn(
        "grid size-9 place-items-center rounded-full bg-white/90 text-ink shadow-soft backdrop-blur transition-colors hover:bg-white",
        className,
      )}
    >
      <motion.span
        key={saved ? "on" : "off"}
        initial={{ scale: saved ? 0.4 : 1 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 500, damping: 15 }}
        className="grid place-items-center"
      >
        <Heart className={cn("size-[18px]", saved && "fill-brand-accent text-brand-accent-ink")} aria-hidden />
      </motion.span>
    </motion.button>
  )
}
