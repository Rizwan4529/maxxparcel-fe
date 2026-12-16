import { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { Heart, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ProductCard } from "@/components/shop/ProductCard"
import { LotCard } from "@/components/auction/LotCard"
import { getProductById } from "@/data"
import { toProduct } from "@/data/adapters"
import type { Product } from "@/data/types"
import { useWishlistStore } from "@/stores/wishlist"
import { useIsSignedIn } from "@/stores/auth"
import { getWishlist, type ApiWishlistRow } from "@/lib/account"

/**
 * Saved products. Signed in, the list comes from the account (so items that sold out or left the shop still show);
 * signed out, from this browser.
 */
export function WishlistPanel() {
  const ids = useWishlistStore((s) => s.ids)
  const clear = useWishlistStore((s) => s.clear)
  const signedIn = useIsSignedIn()
  const [rows, setRows] = useState<ApiWishlistRow[] | null>(null)

  const key = ids.join(",")
  useEffect(() => {
    if (!signedIn) return
    let live = true
    getWishlist()
      .then((list) => live && setRows(list))
      .catch(() => live && setRows([]))
    return () => {
      live = false
    }
  }, [signedIn, key])

  const items = useMemo(() => {
    if (!signedIn || !rows) return ids.map(getProductById).filter((p): p is Product => !!p)
    const fromServer = rows
      .filter((r) => r.lot && ids.includes(String(r.lot.id)))
      .map((r) => {
        const product = toProduct(r.lot!)
        // A watched auction lot keeps its live auction state (current bid, time left)
        if (product.auction) return product
        const known = getProductById(String(r.lot!.id))
        if (known) return known
        // Gone from the shop: shown, but can't be added to the cart
        return r.lot!.available ? product : { ...product, stock: 0, type: "physical" as const }
      })
    // Saved a moment ago and not on the server list yet
    const extra = ids.filter((id) => !fromServer.some((p) => p.id === id)).map(getProductById)
    return [...fromServer, ...extra.filter((p): p is Product => !!p)]
  }, [signedIn, rows, ids])

  if (signedIn && !rows) {
    return (
      <div className="flex items-center gap-2 py-10 text-sm text-muted-foreground" role="status">
        <Loader2 className="size-4 animate-spin" aria-hidden /> Loading your wishlist...
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed bg-card px-6 py-14 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-secondary text-primary">
          <Heart className="size-7" aria-hidden />
        </span>
        <h2 className="mt-4 text-xl">Your wishlist is empty</h2>
        <p className="mx-auto mt-1.5 max-w-sm text-sm text-muted-foreground">Tap the heart on any product to save it for later.</p>
        <Button size="xl" className="mt-6" asChild>
          <Link to="/shop">Browse products</Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {items.length} saved {items.length === 1 ? "item" : "items"}
          {signedIn ? ", synced to your account" : ""}
        </p>
        <Button variant="ghost" className="h-9 text-muted-foreground" onClick={clear}>
          Clear wishlist
        </Button>
      </div>
      <ul className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
        {items.map((p) => (
          <li key={p.id}>
            {p.auction ? (
              <LotCard
                lot={{
                  auctionLotId: p.auction.auctionLotId,
                  productId: Number(p.id),
                  slug: p.slug,
                  title: p.title,
                  brand: p.brand,
                  image: p.images[0] ?? null,
                  categoryName: null,
                  type: p.type === "physical" ? "physical" : "service",
                  auction: p.auction,
                }}
              />
            ) : (
              <ProductCard product={p} />
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
