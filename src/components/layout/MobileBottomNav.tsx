import { NavLink, useMatch } from "react-router-dom"
import { Home, LayoutGrid, Search, ShoppingCart, User } from "lucide-react"
import { CountBadge } from "@/components/layout/CountBadge"
import { useCartItemCount } from "@/stores/cart"
import { useUIStore } from "@/stores/ui"
import { cn } from "@/lib/utils"

const item = "relative flex flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium text-muted-foreground transition-colors"

/** Fixed bottom navigation on small screens. */
export function MobileBottomNav() {
  const cartCount = useCartItemCount()
  const setSearchOpen = useUIStore((s) => s.setSearchOpen)
  const linkClass = ({ isActive }: { isActive: boolean }) => cn(item, isActive && "text-primary")
  // Product pages show a sticky buy bar here instead; checkout stays distraction-free
  const onProductPage = useMatch("/product/:slug")
  const onCheckout = useMatch("/checkout")
  if (onProductPage || onCheckout) return null

  return (
    <nav
      aria-label="Quick links"
      className="glass fixed inset-x-0 bottom-0 z-40 border-t pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="flex h-16">
        <NavLink to="/" end className={linkClass}>
          <Home className="size-[22px]" aria-hidden /> Home
        </NavLink>
        <NavLink to="/shop" className={linkClass}>
          <LayoutGrid className="size-[22px]" aria-hidden /> Shop
        </NavLink>
        <button type="button" onClick={() => setSearchOpen(true)} className={item}>
          <Search className="size-[22px]" aria-hidden /> Search
        </button>
        <NavLink to="/cart" className={linkClass} aria-label={`Cart, ${cartCount} items`}>
          <span className="relative">
            <ShoppingCart className="size-[22px]" aria-hidden />
            <CountBadge count={cartCount} />
          </span>
          Cart
        </NavLink>
        <NavLink to="/account" className={linkClass}>
          <User className="size-[22px]" aria-hidden /> Account
        </NavLink>
      </div>
    </nav>
  )
}
