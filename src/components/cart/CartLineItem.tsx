import { Link } from "react-router-dom"
import { Clock, X } from "lucide-react"
import { toast } from "sonner"
import { imageAt } from "@/data/unsplash"
import { QuantityStepper } from "@/components/shop/QuantityStepper"
import { maxQuantityFor, useCartStore, type CartItem } from "@/stores/cart"
import { formatPrice } from "@/lib/format"
import { cn } from "@/lib/utils"

type CartLineItemProps = {
  item: CartItem
  /** Smaller layout for the drawer */
  compact?: boolean
  onNavigate?: () => void
}

export function CartLineItem({ item, compact, onNavigate }: CartLineItemProps) {
  const updateQuantity = useCartStore((s) => s.updateQuantity)
  const removeItem = useCartStore((s) => s.removeItem)
  const href = `/product/${item.slug}`

  const remove = () => {
    const snapshot = item
    removeItem(item.id)
    toast("Removed from cart", {
      description: item.title,
      action: {
        label: "Undo",
        onClick: () => useCartStore.setState((s) => ({ items: [...s.items, snapshot] })),
      },
    })
  }

  return (
    <li className="flex gap-3 py-4 sm:gap-4">
      <Link
        to={href}
        onClick={onNavigate}
        className={cn("shrink-0 overflow-hidden rounded-xl border bg-muted", compact ? "size-20" : "size-24 sm:size-28")}
        tabIndex={-1}
        aria-hidden
      >
        <img src={imageAt(item.image, 240)} alt="" className="size-full object-cover" loading="lazy" />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-2">
          <Link to={href} onClick={onNavigate} className="line-clamp-2 text-sm leading-snug font-semibold hover:text-primary">
            {item.title}
          </Link>
          <button
            type="button"
            onClick={remove}
            aria-label={`Remove ${item.title} from cart`}
            className="-mt-1 -mr-1 grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {item.type === "service" ? (
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3" aria-hidden /> {item.deliveryTime ? `Service, delivered in ${item.deliveryTime}` : "Service, delivered online"}
            </span>
          ) : (
            <>{formatPrice(item.price)} each</>
          )}
        </p>
        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <QuantityStepper
            size="sm"
            value={item.quantity}
            max={maxQuantityFor(item)}
            onChange={(q) => (q <= 0 ? remove() : updateQuantity(item.id, q))}
            label={`Quantity of ${item.title}`}
          />
          <div className="text-right">
            {item.compareAtPrice && item.compareAtPrice > item.price && (
              <s className="block text-xs text-muted-foreground">{formatPrice(item.compareAtPrice * item.quantity)}</s>
            )}
            <span className="font-price">{formatPrice(item.price * item.quantity)}</span>
          </div>
        </div>
      </div>
    </li>
  )
}
