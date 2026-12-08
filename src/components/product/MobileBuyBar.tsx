import { ShoppingCart, Zap } from "lucide-react"
import type { Product } from "@/data/types"
import { isInStock } from "@/data"
import { Button } from "@/components/ui/button"
import { Price } from "@/components/shop/Price"
import { useAddToCart } from "@/hooks/use-add-to-cart"
import { useBuyNow } from "@/hooks/use-buy-now"

/** Sticky price + Buy now bar on small screens (replaces the bottom nav on product pages). */
export function MobileBuyBar({ product }: { product: Product }) {
  const buyNow = useBuyNow()
  const addToCart = useAddToCart()
  const inStock = isInStock(product)

  return (
    <div className="glass fixed inset-x-0 bottom-0 z-40 border-t pb-[env(safe-area-inset-bottom)] md:hidden">
      <div className="flex h-16 items-center gap-3 px-4">
        <div className="min-w-0 flex-1">
          <Price price={product.price} compareAtPrice={product.compareAtPrice} size="md" showSave={false} />
          <p className="mt-1 truncate text-xs text-muted-foreground">{product.title}</p>
        </div>
        <Button
          size="icon-xl"
          variant="outline"
          className="border-primary/40 bg-card text-primary"
          disabled={!inStock}
          onClick={() => addToCart(product)}
          aria-label={`Add ${product.title} to cart`}
        >
          <ShoppingCart />
        </Button>
        <Button size="xl" variant="gradient" disabled={!inStock} onClick={() => buyNow(product)}>
          <Zap data-icon="inline-start" /> {inStock ? "Buy now" : "Sold out"}
        </Button>
      </div>
    </div>
  )
}
