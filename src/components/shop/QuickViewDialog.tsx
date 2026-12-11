import { useState } from "react"
import { Link } from "react-router-dom"
import { ShoppingCart, Zap } from "lucide-react"
import type { Product } from "@/data/types"
import { getCategoryBySlug, isInStock } from "@/data"
import { imageAt } from "@/data/unsplash"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
// import { Rating } from "@/components/shop/Rating" // no reviews yet
import { Price } from "@/components/shop/Price"
import { StockStatus } from "@/components/shop/StockStatus"
import { QuantityStepper } from "@/components/shop/QuantityStepper"
import { ProductBadges } from "@/components/shop/ProductBadges"
import { useAddToCart } from "@/hooks/use-add-to-cart"
import { useBuyNow } from "@/hooks/use-buy-now"
import { maxQuantityFor, useCartQuantity, useCartStore } from "@/stores/cart"
import { cn } from "@/lib/utils"

type QuickViewDialogProps = {
  product: Product
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function QuickViewDialog({ product, open, onOpenChange }: QuickViewDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto p-0 sm:max-w-3xl">
        {open && <QuickViewBody product={product} onNavigate={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function QuickViewBody({ product, onNavigate }: { product: Product; onNavigate: () => void }) {
  const [active, setActive] = useState(0)
  const quantity = useCartQuantity(product.id)
  const updateQuantity = useCartStore((s) => s.updateQuantity)
  const addToCart = useAddToCart()
  const buyNow = useBuyNow()
  const inStock = isInStock(product)
  const category = getCategoryBySlug(product.category)

  return (
    <div className="grid md:grid-cols-2">
      {/* Gallery */}
      <div className="space-y-3 bg-muted/60 p-4 sm:p-5">
        <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-muted">
          <img
            key={active}
            src={imageAt(product.images[active], 900)}
            alt={`${product.title}, image ${active + 1} of ${product.images.length}`}
            className="size-full animate-in object-cover duration-300 fade-in"
          />
          <ProductBadges badges={product.badges} className="absolute top-3 left-3" />
        </div>
        {product.images.length > 1 && (
          <div className="flex gap-2" role="group" aria-label="Product images">
            {product.images.map((img, i) => (
              <button
                key={img}
                type="button"
                onClick={() => setActive(i)}
                aria-label={`Show image ${i + 1}`}
                aria-current={i === active}
                className={cn(
                  "size-16 overflow-hidden rounded-lg border-2 transition-colors",
                  i === active ? "border-primary" : "border-transparent opacity-70 hover:opacity-100",
                )}
              >
                <img src={imageAt(img, 160)} alt="" className="size-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Details */}
      <div className="flex flex-col gap-4 p-5 sm:p-6">
        <div className="space-y-2 pr-6">
          <p className="text-xs font-medium text-muted-foreground">
            {product.brand}
            {category && <> in {category.name}</>}
          </p>
          <DialogTitle className="font-heading text-xl leading-tight font-extrabold">{product.title}</DialogTitle>
          {/* <Rating value={product.rating} count={product.reviewCount} size="md" /> */}
        </div>
        <Price price={product.price} compareAtPrice={product.compareAtPrice} size="lg" />
        <DialogDescription className="text-sm leading-relaxed text-muted-foreground">
          {product.shortDescription}
        </DialogDescription>
        <StockStatus product={product} className="text-sm" />

        <div className="mt-auto flex flex-col gap-2.5 pt-2">
          {quantity > 0 ? (
            <QuantityStepper
              size="lg"
              value={quantity}
              max={maxQuantityFor(product)}
              onChange={(q) => updateQuantity(product.id, q)}
              label={`Quantity of ${product.title} in cart`}
              className="w-full"
            />
          ) : (
            <Button
              size="xl"
              disabled={!inStock}
              onClick={() => {
                // Close quick view so the cart drawer isn't stacked on top of it
                onNavigate()
                addToCart(product)
              }}
            >
              <ShoppingCart data-icon="inline-start" />
              {inStock ? "Add to cart" : "Sold out"}
            </Button>
          )}
          <Button size="xl" variant="gradient" disabled={!inStock} onClick={() => buyNow(product)}>
            <Zap data-icon="inline-start" /> Buy now
          </Button>
          <Button variant="link" asChild className="h-auto self-center">
            <Link to={`/product/${product.slug}`} onClick={onNavigate}>
              See full details
            </Link>
          </Button>
        </div>
      </div>
    </div>
  )
}
