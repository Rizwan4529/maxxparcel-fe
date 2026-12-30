import { useState } from "react"
import { Link } from "react-router-dom"
import { Bell, CalendarCheck, Clock, Flame, Heart, ShoppingCart, Truck, Zap } from "lucide-react"
import { toast } from "@/lib/toast"
import type { Product } from "@/data/types"
import { discountPercent, getCategoryBySlug, isInStock } from "@/data"
import { Button } from "@/components/ui/button"
// import { Rating } from "@/components/shop/Rating" // no reviews yet
import { Price } from "@/components/shop/Price"
import { QuantityStepper } from "@/components/shop/QuantityStepper"
import { useAddToCart } from "@/hooks/use-add-to-cart"
import { useBuyNow } from "@/hooks/use-buy-now"
import { useToggleWishlist } from "@/hooks/use-toggle-wishlist"
import { pad2, useCountdown } from "@/hooks/use-countdown"
import { MAX_QTY_PER_ITEM, maxQuantityFor, useCartQuantity } from "@/stores/cart"
import { useIsWishlisted } from "@/stores/wishlist"
import { dispatchCutoff, estimatedDelivery, serviceKickoff } from "@/lib/delivery"
import { formatPrice } from "@/lib/format"
import { STORE } from "@/lib/store-config"
import { cn } from "@/lib/utils"

type BuyBoxProps = {
  product: Product
  /** Jump to the reviews tab */
  /** Scrolls to the reviews tab (unused while reviews are commented out) */
  onShowReviews?: () => void
}

export function BuyBox({ product /* , onShowReviews */ }: BuyBoxProps) {
  const inCart = useCartQuantity(product.id)
  const maxAddable = Math.max(0, maxQuantityFor(product) - inCart)
  const [qty, setQty] = useState(1)
  const quantity = Math.min(qty, Math.max(1, maxAddable))
  // Only when the shop caps the order below what's in stock (a stock cap is already explained by the stock line)
  const limit = product.maxPerOrder
  const limitNote = limit !== undefined && limit < (product.stock ?? Infinity) && limit < MAX_QTY_PER_ITEM ? `Limit ${limit} per order` : null
  const addToCart = useAddToCart()
  const buyNow = useBuyNow()
  const toggleWishlist = useToggleWishlist()
  const saved = useIsWishlisted(product.id)
  const category = getCategoryBySlug(product.category)
  const inStock = isInStock(product)
  const isService = product.type === "service"
  const off = discountPercent(product)

  return (
    <div className="flex flex-col gap-5">
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">
          {product.brand}
          {category && (
            <>
              {" "}in{" "}
              <Link to={`/category/${category.slug}`} className="font-medium text-primary hover:underline">
                {category.name}
              </Link>
            </>
          )}
        </p>
        <h1 className="text-[1.75rem] leading-[1.1] text-balance sm:text-4xl">{product.title}</h1>
        {/* No reviews yet
        <button
          type="button"
          onClick={onShowReviews}
          className="group flex items-center gap-2 rounded-md text-left"
        >
          <Rating value={product.rating} size="md" />
          <span className="text-sm text-muted-foreground underline-offset-4 group-hover:text-primary group-hover:underline">
            {product.reviewCount.toLocaleString("en-US")} reviews
          </span>
        </button>
        */}
      </div>

      <div className="space-y-1.5">
        <Price price={product.price} compareAtPrice={product.compareAtPrice} size="xl" />
        {off > 0 && (
          <p className="text-sm font-medium text-success-ink">
            You save {formatPrice(product.compareAtPrice! - product.price)} today
          </p>
        )}
      </div>

      <p className="leading-relaxed text-muted-foreground">{product.shortDescription}</p>

      <Availability product={product} />

      {/* Actions */}
      <div className="space-y-3">
        <div className="flex gap-3">
          <QuantityStepper
            size="lg"
            min={1}
            value={quantity}
            max={Math.max(1, maxAddable)}
            onChange={setQty}
            label="Quantity to add"
            className="w-32 shrink-0"
          />
          <Button
            size="xl"
            variant="outline"
            className="flex-1 border-primary/40 bg-card text-primary hover:bg-secondary hover:text-primary"
            disabled={!inStock || maxAddable === 0}
            onClick={() => {
              const added = addToCart(product, quantity)
              if (added) setQty(1)
            }}
          >
            <ShoppingCart data-icon="inline-start" />
            {!inStock ? "Sold out" : maxAddable === 0 ? "Max in cart" : "Add to cart"}
          </Button>
        </div>
        {inStock ? (
          <Button size="xl" variant="gradient" className="h-12 w-full text-base" onClick={() => buyNow(product, quantity)}>
            <Zap data-icon="inline-start" /> Buy now
          </Button>
        ) : (
          <Button
            size="xl"
            variant="secondary"
            className="h-12 w-full"
            onClick={() => toast.success("We'll email you", { description: `You'll hear from us when ${product.title} is back.` })}
          >
            <Bell data-icon="inline-start" /> Email me when it's back
          </Button>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          {inCart > 0 ? (
            <p className="text-muted-foreground">
              {inCart} already in your cart.{limitNote && ` ${limitNote}.`}{" "}
              <Link to="/cart" className="font-semibold text-primary hover:underline">
                View cart
              </Link>
            </p>
          ) : limitNote && inStock ? (
            <p className="text-muted-foreground">{limitNote}</p>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={() => toggleWishlist(product)}
            aria-pressed={saved}
            className="inline-flex items-center gap-1.5 font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <Heart className={cn("size-4", saved && "fill-brand-accent text-brand-accent-ink")} aria-hidden />
            {saved ? "Saved to wishlist" : "Save to wishlist"}
          </button>
        </div>
      </div>

      {/* Delivery */}
      <div className="rounded-2xl border bg-card p-4 text-sm">
        {isService ? (
          <div className="flex gap-3">
            <CalendarCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
            <p>
              <span className="font-semibold">Order today, kickoff call by {serviceKickoff()}.</span>{" "}
              <span className="text-muted-foreground">We'll email you a short brief right after checkout.</span>
            </p>
          </div>
        ) : (
          <DeliveryEstimate price={product.price} />
        )}
      </div>
    </div>
  )
}

function Availability({ product }: { product: Product }) {
  if (product.type === "service") {
    return (
      <p className="flex items-center gap-2 text-sm font-medium">
        <Clock className="size-[18px] text-primary" aria-hidden />
        {product.deliveryTime ? `Delivered in ${product.deliveryTime}` : "Delivered online"}
      </p>
    )
  }
  const stock = product.stock ?? 0
  if (stock === 0) {
    return <p className="text-sm font-semibold text-muted-foreground">Sold out. More stock is on the way.</p>
  }
  if (stock <= 5) {
    return (
      <div className="rounded-xl bg-brand-accent/8 p-3 ring-1 ring-brand-accent/25" role="status">
        <p className="flex items-center gap-2 text-sm font-semibold text-brand-accent-ink">
          <Flame className="size-[18px] animate-pulse" aria-hidden />
          Only {stock} left in stock, order soon
        </p>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-brand-accent/15" aria-hidden>
          <div className="h-full rounded-full bg-brand-accent" style={{ width: `${Math.max(8, (stock / 20) * 100)}%` }} />
        </div>
      </div>
    )
  }
  return (
    <p className="flex items-center gap-2 text-sm font-medium text-success-ink">
      <span className="relative flex size-2.5">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60" />
        <span className="relative inline-flex size-2.5 rounded-full bg-success" />
      </span>
      In stock, ready to ship
    </p>
  )
}

function DeliveryEstimate({ price }: { price: number }) {
  const free = price >= STORE.freeShippingThreshold
  const cutoff = dispatchCutoff()
  return (
    <div className="flex gap-3">
      <Truck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
      <div className="space-y-1">
        <p>
          <span className="font-semibold">{free ? "Free delivery" : `Delivery ${formatPrice(STORE.standardShipping)}`}</span>{" "}
          by <span className="font-semibold">{estimatedDelivery()}</span>
          {!free && (
            <span className="text-muted-foreground"> (free over {formatPrice(STORE.freeShippingThreshold)})</span>
          )}
        </p>
        {cutoff ? <CutoffCountdown cutoff={cutoff} /> : <p className="text-muted-foreground">Ships next business day.</p>}
      </div>
    </div>
  )
}

function CutoffCountdown({ cutoff }: { cutoff: Date }) {
  const t = useCountdown(cutoff)
  if (t.done) return <p className="text-muted-foreground">Ships next business day.</p>
  return (
    <p className="text-muted-foreground">
      Order within{" "}
      <span className="font-semibold text-foreground tabular-nums">
        {t.hours > 0 && `${t.hours}h `}
        {pad2(t.minutes)}m
      </span>{" "}
      to ship today.
    </p>
  )
}
