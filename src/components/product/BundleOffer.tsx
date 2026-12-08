import { Fragment, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { Plus, ShoppingCart } from "lucide-react"
import { toast } from "sonner"
import type { Product } from "@/data/types"
import { getProductById, isInStock } from "@/data"
import { getBundleIds } from "@/data/product-reviews"
import { imageAt } from "@/data/unsplash"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { useAddToCart } from "@/hooks/use-add-to-cart"
import { useUIStore } from "@/stores/ui"
import { formatPrice, roundMoney } from "@/lib/format"
import { cn } from "@/lib/utils"

/** "Frequently bought together": the current product plus two companions, added in one tap. */
export function BundleOffer({ product }: { product: Product }) {
  const companions = getBundleIds(product)
    .map(getProductById)
    .filter((p): p is Product => !!p && isInStock(p))
  const items = [product, ...companions]
  const [selected, setSelected] = useState<Record<string, boolean>>(() => Object.fromEntries(items.map((p) => [p.id, true])))
  const addToCart = useAddToCart()
  const navigate = useNavigate()

  if (companions.length === 0 || !isInStock(product)) return null

  const chosen = items.filter((p) => selected[p.id])
  const total = roundMoney(chosen.reduce((s, p) => s + p.price, 0))
  const wasTotal = roundMoney(chosen.reduce((s, p) => s + (p.compareAtPrice ?? p.price), 0))

  const addAll = () => {
    const added = chosen.reduce((n, p) => n + (addToCart(p, 1, { silent: true }) > 0 ? 1 : 0), 0)
    if (added > 0) {
      useUIStore.getState().setCartOpen(true)
      toast.success(`${added} ${added === 1 ? "item" : "items"} added to cart`, {
        description: chosen.map((p) => p.title).join(", "),
        action: { label: "View cart", onClick: () => navigate("/cart") },
      })
    }
  }

  return (
    <section aria-labelledby="bundle-title" className="rounded-3xl border bg-card p-5 shadow-soft sm:p-8">
      <h2 id="bundle-title" className="text-2xl">
        Frequently bought together
      </h2>
      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-center">
        <div className="flex flex-wrap items-center gap-3 lg:justify-center">
          {items.map((p, i) => (
            <Fragment key={p.id}>
              {i > 0 && <Plus className="size-5 shrink-0 text-muted-foreground" aria-hidden />}
              <Link
                to={`/product/${p.slug}`}
                className={cn("block size-24 shrink-0 overflow-hidden rounded-2xl border bg-muted transition-opacity sm:size-32", !selected[p.id] && "opacity-40")}
                aria-label={p.title}
              >
                <img src={imageAt(p.images[0], 280)} alt="" className="size-full object-cover" loading="lazy" />
              </Link>
            </Fragment>
          ))}
        </div>

        <div className="space-y-4">
          <ul className="space-y-2.5">
            {items.map((p, i) => (
              <li key={p.id} className="flex items-start gap-3 text-sm">
                <Checkbox
                  id={`bundle-${p.id}`}
                  checked={!!selected[p.id]}
                  disabled={i === 0}
                  onCheckedChange={(v) => setSelected((s) => ({ ...s, [p.id]: v === true }))}
                  className="mt-0.5 size-[18px]"
                />
                <label htmlFor={`bundle-${p.id}`} className="flex-1 cursor-pointer leading-snug">
                  {i === 0 ? <span className="font-semibold">This item: </span> : null}
                  {p.title}
                </label>
                <span className="font-price">{formatPrice(p.price)}</span>
              </li>
            ))}
          </ul>
          <div className="flex items-baseline justify-between border-t pt-4">
            <span className="text-sm text-muted-foreground">Total for {chosen.length}</span>
            <span className="flex items-baseline gap-2">
              {wasTotal > total && <s className="text-sm text-muted-foreground">{formatPrice(wasTotal)}</s>}
              <span className="font-price text-2xl">{formatPrice(total)}</span>
            </span>
          </div>
          <Button size="xl" className="w-full" onClick={addAll}>
            <ShoppingCart data-icon="inline-start" />
            {chosen.length === items.length ? `Add all ${chosen.length} to cart` : `Add ${chosen.length} to cart`}
          </Button>
        </div>
      </div>
    </section>
  )
}
