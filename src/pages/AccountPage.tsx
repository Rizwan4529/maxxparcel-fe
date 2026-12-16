import { useEffect, useState, type ReactNode } from "react"
import { Link, Navigate, useSearchParams } from "react-router-dom"
import { Bell, ChevronRight, Gavel, Heart, LayoutDashboard, Loader2, MapPin, Package, UserRound } from "lucide-react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import { Breadcrumbs } from "@/components/shop/Breadcrumbs"
import { OrderStatusBadge } from "@/components/shop/OrderStatusBadge"
import { AddressBook } from "@/components/account/AddressBook"
import { ProfilePanel } from "@/components/account/ProfilePanel"
import { AccountOverview } from "@/components/account/AccountOverview"
import { NotificationsPanel } from "@/components/account/NotificationsPanel"
import { WishlistPanel } from "@/components/account/WishlistPanel"
import { BidsPanel } from "@/components/account/BidsPanel"
import { VerificationBanner } from "@/components/account/VerificationBanner"
import { imageAt } from "@/data/unsplash"
import type { Order } from "@/stores/orders"
import { useWishlistStore } from "@/stores/wishlist"
import { useIsSignedIn, useUser } from "@/stores/auth"
import { useUnreadCount } from "@/stores/notifications"
import { listOrders } from "@/lib/orders"
import { errorMessage } from "@/lib/api"
import { formatPrice } from "@/lib/format"
import { usePageMeta } from "@/hooks/use-page-meta"

const TABS = ["overview", "orders", "bids", "wishlist", "addresses", "notifications", "profile"] as const
type AccountTab = (typeof TABS)[number]

const dateFmt = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric" })

const triggerClass =
  "h-full gap-2 rounded-full px-4 font-semibold data-[state=active]:bg-primary! data-[state=active]:text-primary-foreground! data-[state=active]:shadow-none sm:px-5"

export default function AccountPage() {
  usePageMeta({ title: "Your account", noindex: true })
  const [params, setParams] = useSearchParams()
  const asked = params.get("tab") as AccountTab | null
  const tab: AccountTab = asked && TABS.includes(asked) ? asked : "overview"
  const signedIn = useIsSignedIn()
  const user = useUser()
  const wishlistCount = useWishlistStore((s) => s.ids.length)
  const unread = useUnreadCount()

  // The wishlist lives on this device, so it opens without an account; everything else needs one
  if (!signedIn && tab !== "wishlist") {
    const next = tab === "overview" ? "/account" : `/account?tab=${tab}`
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 md:py-10 lg:px-8">
      <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Account" }]} />
      <header className="mt-4 mb-8 flex items-center gap-4">
        <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-brand-gradient font-price text-xl text-white shadow-glow" aria-hidden>
          {(user?.first_name || user?.email || "M")[0].toUpperCase()}
        </span>
        <div>
          <h1 className="text-3xl sm:text-4xl">{user ? `Hi, ${user.first_name || "there"}` : "Your wishlist"}</h1>
          <p className="text-sm text-muted-foreground">
            {user ? `Signed in as ${user.email}` : "Saved on this device. Sign in to see your orders."}
          </p>
        </div>
      </header>

      {!signedIn ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-secondary/50 p-4 text-sm">
            <span>Have an account? Sign in to see your orders, addresses and profile.</span>
            <Button size="lg" asChild>
              <Link to="/login?next=/account">Sign in</Link>
            </Button>
          </div>
          <WishlistPanel />
        </div>
      ) : (
        <Tabs value={tab} onValueChange={(v) => setParams(v === "overview" ? {} : { tab: v }, { replace: true })} className="gap-6">
          <VerificationBanner />
          <div className="-mx-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
            <TabsList className="h-12! w-max gap-1 rounded-full bg-card p-1 shadow-soft ring-1 ring-border">
              <TabsTrigger value="overview" className={triggerClass}>
                <LayoutDashboard className="size-4" aria-hidden /> Overview
              </TabsTrigger>
              <TabsTrigger value="orders" className={triggerClass}>
                <Package className="size-4" aria-hidden /> Orders
              </TabsTrigger>
              <TabsTrigger value="bids" className={triggerClass}>
                <Gavel className="size-4" aria-hidden /> Bids
              </TabsTrigger>
              <TabsTrigger value="wishlist" className={triggerClass}>
                <Heart className="size-4" aria-hidden /> Wishlist ({wishlistCount})
              </TabsTrigger>
              <TabsTrigger value="addresses" className={triggerClass}>
                <MapPin className="size-4" aria-hidden /> Addresses
              </TabsTrigger>
              <TabsTrigger value="notifications" className={triggerClass}>
                <Bell className="size-4" aria-hidden /> Notifications
                {unread > 0 && (
                  <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand-accent px-1.5 text-[11px] font-bold text-white">
                    {unread > 99 ? "99+" : unread}
                    <span className="sr-only"> unread</span>
                  </span>
                )}
              </TabsTrigger>
              <TabsTrigger value="profile" className={triggerClass}>
                <UserRound className="size-4" aria-hidden /> Profile
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="overview">
            <AccountOverview />
          </TabsContent>
          <TabsContent value="orders">
            <Orders />
          </TabsContent>
          <TabsContent value="bids">
            <BidsPanel />
          </TabsContent>
          <TabsContent value="wishlist">
            <WishlistPanel />
          </TabsContent>
          <TabsContent value="addresses">
            <AddressBook />
          </TabsContent>
          <TabsContent value="notifications">
            <NotificationsPanel />
          </TabsContent>
          <TabsContent value="profile">
            <ProfilePanel />
          </TabsContent>
        </Tabs>
      )}
    </div>
  )
}

function Orders() {
  const user = useUser()
  const [orders, setOrders] = useState<Order[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    listOrders(user?.email ?? "")
      .then((list) => live && setOrders(list))
      .catch((e) => live && setError(errorMessage(e)))
    return () => {
      live = false
    }
  }, [user?.email])

  if (error) return <p className="rounded-2xl border bg-card p-6 text-sm text-destructive">{error}</p>
  if (!orders) {
    return (
      <div className="flex items-center gap-2 py-10 text-sm text-muted-foreground" role="status">
        <Loader2 className="size-4 animate-spin" aria-hidden /> Loading your orders...
      </div>
    )
  }
  if (orders.length === 0) {
    return (
      <EmptyState
        icon={<Package className="size-7" aria-hidden />}
        title="No orders yet"
        text="When you place an order, you can track it and buy it again from here."
        cta={{ label: "Start shopping", to: "/shop" }}
      />
    )
  }
  return (
    <ul className="space-y-4">
      {orders.map((o) => (
        <OrderRow key={o.id} order={o} />
      ))}
    </ul>
  )
}

function OrderRow({ order }: { order: Order }) {
  return (
    <li>
      <Link
        to={`/account/orders/${order.id}`}
        className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-3xl border bg-card p-5 shadow-soft transition-colors hover:border-primary/40 sm:p-6"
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
            {order.isAuction ? ", won at auction" : ""}
          </p>
        </div>
        <OrderStatusBadge status={order.status} />
        <span className="font-price text-lg">{formatPrice(order.totals.total)}</span>
        <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
        <span className="sr-only">View order {order.number}</span>
      </Link>
    </li>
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
