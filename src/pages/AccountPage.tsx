import { useState, type ReactNode } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { AnimatePresence, motion } from "framer-motion"
import { ChevronDown, Heart, Package, RotateCcw } from "lucide-react"
import { toast } from "sonner"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import { Breadcrumbs } from "@/components/shop/Breadcrumbs"
import { ProductCard } from "@/components/shop/ProductCard"
import { OrderStatusBadge } from "@/components/shop/OrderStatusBadge"
import { SummaryRows } from "@/components/cart/SummaryRows"
import { getProductById } from "@/data"
import type { Product } from "@/data/types"
import { imageAt } from "@/data/unsplash"
import { useOrdersStore, type Order } from "@/stores/orders"
import { useWishlistStore } from "@/stores/wishlist"
import { useCartStore } from "@/stores/cart"
import { useUIStore } from "@/stores/ui"
import { countryName } from "@/lib/checkout-schema"
import { formatPrice } from "@/lib/format"
import { cn } from "@/lib/utils"

type AccountTab = "orders" | "wishlist"

const dateFmt = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric" })

export default function AccountPage() {
  const [params, setParams] = useSearchParams()
  const tab: AccountTab = params.get("tab") === "wishlist" ? "wishlist" : "orders"
  const orders = useOrdersStore((s) => s.orders)
  const wishlistIds = useWishlistStore((s) => s.ids)
  const email = orders[0]?.email

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 md:py-10 lg:px-8">
      <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Account" }]} />
      <header className="mt-4 mb-8 flex items-center gap-4">
        <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-brand-gradient font-price text-xl text-white shadow-glow" aria-hidden>
          {email ? email[0].toUpperCase() : "G"}
        </span>
        <div>
          <h1 className="text-3xl sm:text-4xl">Your account</h1>
          <p className="text-sm text-muted-foreground">{email ? `Orders placed with ${email} on this device.` : "Orders you place on this device show up here."}</p>
        </div>
      </header>

      <Tabs
        value={tab}
        onValueChange={(v) => setParams(v === "wishlist" ? { tab: "wishlist" } : {}, { replace: true })}
        className="gap-6"
      >
        <TabsList className="h-12! w-max gap-1 rounded-full bg-card p-1 shadow-soft ring-1 ring-border">
          <TabsTrigger
            value="orders"
            className="h-full gap-2 rounded-full px-5 font-semibold data-[state=active]:bg-primary! data-[state=active]:text-primary-foreground! data-[state=active]:shadow-none"
          >
            <Package className="size-4" aria-hidden /> Orders ({orders.length})
          </TabsTrigger>
          <TabsTrigger
            value="wishlist"
            className="h-full gap-2 rounded-full px-5 font-semibold data-[state=active]:bg-primary! data-[state=active]:text-primary-foreground! data-[state=active]:shadow-none"
          >
            <Heart className="size-4" aria-hidden /> Wishlist ({wishlistIds.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="orders">
          {orders.length === 0 ? (
            <EmptyState
              icon={<Package className="size-7" aria-hidden />}
              title="No orders yet"
              text="When you place an order, you can track it and buy it again from here."
              cta={{ label: "Start shopping", to: "/shop" }}
            />
          ) : (
            <ul className="space-y-4">
              {orders.map((o, i) => (
                <OrderCard key={o.id} order={o} defaultOpen={i === 0} />
              ))}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="wishlist">
          <Wishlist ids={wishlistIds} />
        </TabsContent>
      </Tabs>
    </div>
  )
}

function OrderCard({ order, defaultOpen }: { order: Order; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(!!defaultOpen)
  const panelId = `order-${order.id}`

  const buyAgain = () => {
    const add = useCartStore.getState().addItem
    let added = 0
    for (const item of order.items) {
      const product = getProductById(item.id)
      if (product) added += add(product, item.quantity) > 0 ? 1 : 0
    }
    if (added > 0) {
      useUIStore.getState().setCartOpen(true)
      toast.success("Added to cart", { description: `${added} ${added === 1 ? "item" : "items"} from order ${order.number}` })
    } else {
      toast.warning("Nothing added", { description: "These items are already in your cart or out of stock." })
    }
  }

  return (
    <li className="overflow-hidden rounded-3xl border bg-card shadow-soft">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex w-full flex-wrap items-center gap-x-6 gap-y-3 p-5 text-left sm:p-6"
      >
        <div className="flex -space-x-3">
          {order.items.slice(0, 3).map((i) => (
            <img key={i.id} src={imageAt(i.image, 120)} alt="" className="size-12 rounded-xl border-2 border-card bg-muted object-cover" />
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-price">{order.number}</p>
          <p className="text-sm text-muted-foreground">
            {dateFmt.format(new Date(order.createdAt))}, {order.items.length} {order.items.length === 1 ? "item" : "items"}
          </p>
        </div>
        <OrderStatusBadge status={order.status} />
        <span className="font-price text-lg">{formatPrice(order.totals.total)}</span>
        <ChevronDown className={cn("size-5 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden />
        <span className="sr-only">{open ? "Hide order details" : "Show order details"}</span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={panelId}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden"
          >
            <div className="grid gap-6 border-t p-5 sm:p-6 md:grid-cols-[minmax(0,1fr)_280px]">
              <ul className="divide-y">
                {order.items.map((i) => (
                  <li key={i.id} className="flex items-center gap-3 py-3 first:pt-0">
                    <img src={imageAt(i.image, 140)} alt="" className="size-14 rounded-xl border bg-muted object-cover" />
                    <div className="min-w-0 flex-1">
                      <Link to={`/product/${i.slug}`} className="line-clamp-1 text-sm font-medium hover:text-primary">
                        {i.title}
                      </Link>
                      <p className="text-xs text-muted-foreground">Qty {i.quantity}</p>
                    </div>
                    <span className="text-sm font-semibold tabular-nums">{formatPrice(i.price * i.quantity)}</span>
                  </li>
                ))}
              </ul>
              <div className="space-y-4">
                <SummaryRows totals={order.totals} promoCode={order.promoCode} />
                <div className="text-sm text-muted-foreground">
                  <p>Paid with {order.paymentLabel}</p>
                  {order.address && (
                    <p>
                      Ships to {order.address.city}, {countryName(order.address.country)}
                    </p>
                  )}
                </div>
                <Button variant="outline" className="h-10 w-full rounded-btn bg-card font-semibold" onClick={buyAgain}>
                  <RotateCcw data-icon="inline-start" /> Buy it again
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  )
}

function Wishlist({ ids }: { ids: string[] }) {
  const items = ids.map(getProductById).filter((p): p is Product => !!p)
  const clear = useWishlistStore((s) => s.clear)

  if (items.length === 0) {
    return (
      <EmptyState
        icon={<Heart className="size-7" aria-hidden />}
        title="Your wishlist is empty"
        text="Tap the heart on any product to save it for later."
        cta={{ label: "Browse products", to: "/shop" }}
      />
    )
  }
  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button variant="ghost" className="h-9 text-muted-foreground" onClick={clear}>
          Clear wishlist
        </Button>
      </div>
      <ul className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
        {items.map((p) => (
          <li key={p.id}>
            <ProductCard product={p} />
          </li>
        ))}
      </ul>
    </div>
  )
}

function EmptyState({ icon, title, text, cta }: { icon: ReactNode; title: string; text: string; cta: { label: string; to: string } }) {
  return (
    <div className="rounded-3xl border border-dashed bg-card px-6 py-14 text-center">
      <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-secondary text-primary">{icon}</span>
      <h2 className="mt-4 text-xl">{title}</h2>
      <p className="mx-auto mt-1.5 max-w-sm text-sm text-muted-foreground">{text}</p>
      <Button size="xl" className="mt-6" asChild>
        <Link to={cta.to}>{cta.label}</Link>
      </Button>
    </div>
  )
}
