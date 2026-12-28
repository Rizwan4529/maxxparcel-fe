import { useState } from "react"
import { Link } from "react-router-dom"
import { AnimatePresence, motion } from "framer-motion"
import { Eye, ShoppingCart } from "lucide-react"
import type { Product } from "@/data/types"
import { discountPercent, isInStock } from "@/data"
import { Button } from "@/components/ui/button"
// import { Rating } from "@/components/shop/Rating" // no reviews yet
import { Price } from "@/components/shop/Price"
import { ProductBadges } from "@/components/shop/ProductBadges"
import { StockStatus } from "@/components/shop/StockStatus"
import { QuantityStepper } from "@/components/shop/QuantityStepper"
import { SpinCardMedia } from "@/components/spin/SpinCardMedia"
import { SmartImage } from "@/components/shop/SmartImage"
import { WishlistButton } from "@/components/shop/WishlistButton"
import { QuickViewDialog } from "@/components/shop/QuickViewDialog"
import { useAddToCart } from "@/hooks/use-add-to-cart"
import { maxQuantityFor, useCartQuantity, useCartStore } from "@/stores/cart"
import { cn } from "@/lib/utils"
import { imageAt } from "@/data/unsplash"

type ProductCardProps = {
  product: Product
  /** Show a big "-X%" badge on the image (used for flash deals) */
  showDiscountBadge?: boolean
  className?: string
}

export function ProductCard({ product, showDiscountBadge = false, className }: ProductCardProps) {
  const [quickViewOpen, setQuickViewOpen] = useState(false)
  const quantity = useCartQuantity(product.id)
  const updateQuantity = useCartStore((s) => s.updateQuantity)
  const addToCart = useAddToCart()
  const href = `/product/${product.slug}`
  const off = discountPercent(product)
  const inStock = isInStock(product)
  const [main, hover] = product.images

  return (
    <article
      className={cn(
        "group relative flex h-full flex-col overflow-hidden rounded-2xl border bg-card shadow-soft transition-[box-shadow,translate] duration-300 hover:-translate-y-1 hover:shadow-lift",
        className,
      )}
    >
      {/* Image: zooms on hover and swaps to the second image */}
      <div className="relative aspect-[4/3] overflow-hidden bg-muted">
        <SmartImage
          src={main}
          width={360}
          alt={product.title}
          className="absolute inset-0 size-full object-cover transition-[scale,opacity] duration-700 ease-out group-hover:scale-105"
        />
        {hover && (
          <img
            src={imageAt(hover, 720)}
            alt=""
            loading="lazy"
            className="absolute inset-0 size-full scale-105 object-cover opacity-0 transition-[scale,opacity] duration-700 ease-out group-hover:scale-110 group-hover:opacity-100"
          />
        )}

        {product.spin && <SpinCardMedia spin={product.spin} title={product.title} buttonClassName="top-14 right-3" />}

        <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex items-start justify-between gap-2">
          <div className="flex flex-col items-start gap-1.5">
            {showDiscountBadge && off > 0 && (
              <span className="rounded-full bg-brand-gradient px-2.5 py-1 font-price text-sm leading-none text-white shadow-glow">
                -{off}%
              </span>
            )}
            <ProductBadges badges={product.badges} max={showDiscountBadge ? 1 : 2} />
          </div>
          <WishlistButton product={product} className="pointer-events-auto" />
        </div>

        <button
          type="button"
          onClick={() => setQuickViewOpen(true)}
          className="absolute inset-x-3 bottom-3 z-10 flex h-9 items-center justify-center gap-2 rounded-btn bg-white/90 text-sm font-semibold text-ink shadow-soft backdrop-blur transition-all duration-300 hover:bg-white focus-visible:translate-y-0 focus-visible:opacity-100 [@media(hover:hover)]:translate-y-2 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:translate-y-0 [@media(hover:hover)]:group-hover:opacity-100"
          aria-label={`Quick view: ${product.title}`}
        >
          <Eye className="size-4" aria-hidden /> Quick view
        </button>
      </div>

      {/* Details */}
      <div className="flex flex-1 flex-col gap-2 p-4">
        <p className="text-xs font-medium text-muted-foreground">{product.brand}</p>
        <h3 className="font-sans text-[0.95rem] leading-snug font-semibold tracking-normal">
          <Link to={href} className="line-clamp-2 outline-none after:absolute after:inset-0 after:z-0 hover:text-primary focus-visible:underline">
            {product.title}
          </Link>
        </h3>
        {/* <Rating value={product.rating} count={product.reviewCount} /> */}
        <div className="mt-auto space-y-3 pt-2">
          <Price price={product.price} compareAtPrice={product.compareAtPrice} />
          <StockStatus product={product} />

          {/* Add to cart turns into a quantity stepper once the item is in the cart */}
          <div className="relative z-10 h-10">
            <AnimatePresence mode="wait" initial={false}>
              {quantity > 0 ? (
                <motion.div
                  key="stepper"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.15 }}
                >
                  <QuantityStepper
                    value={quantity}
                    max={maxQuantityFor(product)}
                    onChange={(q) => updateQuantity(product.id, q)}
                    label={`Quantity of ${product.title} in cart`}
                    className="w-full"
                  />
                </motion.div>
              ) : (
                <motion.div
                  key="add"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.15 }}
                >
                  <Button
                    className="h-10 w-full rounded-btn font-semibold"
                    disabled={!inStock}
                    onClick={() => addToCart(product)}
                    aria-label={inStock ? `Add to cart: ${product.title}` : `Sold out: ${product.title}`}
                  >
                    <ShoppingCart data-icon="inline-start" />
                    {inStock ? "Add to cart" : "Sold out"}
                  </Button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      <QuickViewDialog product={product} open={quickViewOpen} onOpenChange={setQuickViewOpen} />
    </article>
  )
}

/** Placeholder with the same footprint as a ProductCard. */
export function ProductCardSkeleton() {
  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border bg-card" aria-hidden>
      <div className="aspect-[4/3] animate-pulse bg-muted" />
      <div className="space-y-3 p-4">
        <div className="h-3 w-16 animate-pulse rounded bg-muted" />
        <div className="h-4 w-full animate-pulse rounded bg-muted" />
        <div className="h-4 w-2/3 animate-pulse rounded bg-muted" />
        <div className="h-5 w-24 animate-pulse rounded bg-muted" />
        <div className="h-10 w-full animate-pulse rounded-btn bg-muted" />
      </div>
    </div>
  )
}
