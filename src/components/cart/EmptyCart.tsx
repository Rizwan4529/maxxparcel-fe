import { Link } from "react-router-dom"
import { ShoppingBag } from "lucide-react"
import { Button } from "@/components/ui/button"
import { bestSellers } from "@/data"
import { imageAt } from "@/data/unsplash"
import { formatPrice } from "@/lib/format"

/** Empty cart: a clear next step plus a few popular picks. */
export function EmptyCart({ onNavigate }: { onNavigate?: () => void }) {
  const picks = bestSellers().slice(0, 3)
  return (
    <div className="flex flex-col items-center text-center">
      <span className="grid size-16 place-items-center rounded-2xl bg-secondary text-primary">
        <ShoppingBag className="size-8" aria-hidden />
      </span>
      <h2 className="mt-4 text-xl">Your cart is empty</h2>
      <p className="mt-1.5 max-w-xs text-sm text-muted-foreground">
        Browse today's deals or pick up where you left off.
      </p>
      <Button size="xl" className="mt-5" asChild>
        <Link to="/shop" onClick={onNavigate}>
          Start shopping
        </Link>
      </Button>
      <div className="mt-8 w-full text-left">
        <p className="mb-2 text-sm font-semibold">Popular right now</p>
        <ul className="divide-y rounded-2xl border bg-card">
          {picks.map((p) => (
            <li key={p.id}>
              <Link to={`/product/${p.slug}`} onClick={onNavigate} className="flex items-center gap-3 p-3 hover:bg-accent/50">
                <img src={imageAt(p.images[0], 120)} alt="" className="size-12 rounded-lg bg-muted object-cover" loading="lazy" />
                <span className="line-clamp-1 flex-1 text-sm font-medium">{p.title}</span>
                <span className="font-price text-sm">{formatPrice(p.price)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
