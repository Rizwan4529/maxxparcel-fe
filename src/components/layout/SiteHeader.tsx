import { Link, NavLink, useLocation } from "react-router-dom"
import { useEffect } from "react"
import { Gavel, Heart, LayoutGrid, Menu, Search, ShoppingCart, User } from "lucide-react"
import { Logo } from "@/components/brand/Logo"
import { Button } from "@/components/ui/button"
import { SearchBox } from "@/components/layout/SearchBox"
import { CountBadge } from "@/components/layout/CountBadge"
import { MobileMenu } from "@/components/layout/MobileMenu"
import { MobileSearch } from "@/components/layout/MobileSearch"
import { NotificationBell } from "@/components/layout/NotificationBell"
import { ThemeToggle } from "@/components/theme/ThemeToggle"
import { CategoryIcon } from "@/components/shop/CategoryIcon"
import { LiveDot } from "@/components/auction/AuctionBits"
import { loadAuctionPresence, useAuctionPresence } from "@/lib/auctions"
import { topCategories } from "@/data"
import { useCartItemCount } from "@/stores/cart"
import { useWishlistCount } from "@/stores/wishlist"
import { useUIStore } from "@/stores/ui"
import { useIsSignedIn } from "@/stores/auth"
import { cn } from "@/lib/utils"

const categoryLink = ({ isActive }: { isActive: boolean }) =>
  cn(
    "inline-flex h-9 shrink-0 items-center gap-2 rounded-full px-3.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground",
    isActive && "bg-accent text-accent-foreground",
  )

export function SiteHeader() {
  const signedIn = useIsSignedIn()
  const cartCount = useCartItemCount()
  const wishlistCount = useWishlistCount()
  const setMenuOpen = useUIStore((s) => s.setMobileMenuOpen)
  const setSearchOpen = useUIStore((s) => s.setSearchOpen)
  const setCartOpen = useUIStore((s) => s.setCartOpen)
  const auctionLive = useAuctionPresence((s) => s.live)
  const onAuctionPage = useLocation().pathname.startsWith("/auction")

  useEffect(() => {
    loadAuctionPresence()
  }, [])

  return (
    <header className="glass sticky top-0 z-40 border-b border-border/70">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6 md:h-[72px] md:gap-6 lg:px-8">
        <Button
          variant="ghost"
          size="icon-xl"
          className="-ml-2 md:hidden"
          aria-label="Open menu"
          onClick={() => setMenuOpen(true)}
        >
          <Menu />
        </Button>

        <Link to="/" aria-label="Maxxparcel home" className="shrink-0">
          <Logo className="h-8 md:h-9" />
        </Link>

        <SearchBox className="mx-auto hidden w-full max-w-xl md:block" />

        <div className="ml-auto flex items-center gap-0.5 md:ml-0 md:gap-1">
          <Button
            variant="ghost"
            size="icon-xl"
            className="md:hidden"
            aria-label="Search"
            onClick={() => setSearchOpen(true)}
          >
            <Search />
          </Button>
          <ThemeToggle className="hidden md:inline-flex" />
          <Button
            variant="ghost"
            size="icon-xl"
            className="relative hidden md:inline-flex"
            aria-label={`Wishlist, ${wishlistCount} items`}
            asChild
          >
            <Link to="/account?tab=wishlist">
              <Heart />
              <CountBadge count={wishlistCount} className="top-0.5 right-0.5" />
            </Link>
          </Button>
          {signedIn && <NotificationBell className="hidden md:inline-flex" />}
          <Button
            variant="ghost"
            size="icon-xl"
            className="hidden md:inline-flex"
            aria-label={signedIn ? "Your account" : "Sign in"}
            title={signedIn ? "Your account" : "Sign in"}
            asChild
          >
            <Link to={signedIn ? "/account" : "/login"}>
              <User />
            </Link>
          </Button>
          <Button
            size="icon-xl"
            className="relative ml-1 shadow-soft"
            aria-label={`Open cart, ${cartCount} items`}
            aria-haspopup="dialog"
            onClick={() => setCartOpen(true)}
          >
            <ShoppingCart />
            <CountBadge count={cartCount} />
          </Button>
        </div>
      </div>

      {/* Category links (desktop) */}
      <nav aria-label="Categories" className="hidden border-t border-border/60 md:block">
        <div className="scrollbar-none mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto px-4 py-1.5 sm:px-6 lg:px-8">
          <NavLink to="/shop" end className={categoryLink}>
            <LayoutGrid className="size-4" aria-hidden /> All products
          </NavLink>
          <NavLink to="/auctions" className={({ isActive }) => categoryLink({ isActive: isActive || onAuctionPage })}>
            <Gavel className="size-4" aria-hidden /> Auctions
            {auctionLive && <LiveDot />}
          </NavLink>
          {topCategories().map((c) => (
            <NavLink key={c.slug} to={`/category/${c.slug}`} className={categoryLink}>
              <CategoryIcon name={c.icon} className="size-4" />
              {c.name}
            </NavLink>
          ))}
        </div>
      </nav>

      <MobileMenu />
      <MobileSearch />
    </header>
  )
}
