import { Link, NavLink } from "react-router-dom"
import { Bell, ChevronRight, Gavel, Heart, LayoutGrid, LifeBuoy, Mail, MessageSquareText, Newspaper, RotateCcw, Truck, User } from "lucide-react"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Logo } from "@/components/brand/Logo"
import { CategoryIcon } from "@/components/shop/CategoryIcon"
import { getProductsByCategory, topCategories } from "@/data"
import { STORE } from "@/lib/store-config"
import { ThemeToggle } from "@/components/theme/ThemeToggle"
import { useUIStore } from "@/stores/ui"
import { useIsSignedIn } from "@/stores/auth"
import { useUnreadCount } from "@/stores/notifications"
import { cn } from "@/lib/utils"
import { LiveDot } from "@/components/auction/AuctionBits"
import { useAuctionPresence } from "@/lib/auctions"

const helpLinks = [
  { to: "/faq", label: "Help and FAQ", Icon: LifeBuoy },
  { to: "/contact", label: "Contact us", Icon: MessageSquareText },
  { to: "/shipping", label: "Shipping and delivery", Icon: Truck },
  { to: "/returns", label: "Returns and refunds", Icon: RotateCcw },
  { to: "/blog", label: "Blog", Icon: Newspaper },
]

/** Slide-in menu for small screens, opened from the hamburger button. */
export function MobileMenu() {
  const open = useUIStore((s) => s.mobileMenuOpen)
  const setOpen = useUIStore((s) => s.setMobileMenuOpen)
  const close = () => setOpen(false)
  const signedIn = useIsSignedIn()
  const unread = useUnreadCount()
  const auctionLive = useAuctionPresence((s) => s.live)

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      "flex items-center gap-3 rounded-xl px-3 py-3 text-[0.95rem] font-medium transition-colors hover:bg-accent",
      isActive && "bg-accent text-accent-foreground",
    )

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent side="left" className="w-[86vw] max-w-sm gap-0 p-0">
        <SheetHeader className="border-b p-4">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <SheetDescription className="sr-only">Browse categories and your account</SheetDescription>
          <Link to="/" onClick={close} aria-label="Maxxparcel home" className="w-fit">
            <Logo />
          </Link>
        </SheetHeader>

        <nav aria-label="Mobile" className="flex-1 overflow-y-auto p-3">
          <NavLink to="/shop" end onClick={close} className={linkClass}>
            <span className="grid size-9 place-items-center rounded-lg bg-brand-gradient text-white">
              <LayoutGrid className="size-[18px]" aria-hidden />
            </span>
            All products
          </NavLink>
          <NavLink to="/auctions" onClick={close} className={linkClass}>
            <span className="grid size-9 place-items-center rounded-lg bg-ink text-white dark:bg-white dark:text-ink">
              <Gavel className="size-[18px]" aria-hidden />
            </span>
            <span className="flex-1">Auctions</span>
            {auctionLive && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-accent/10 px-2 py-0.5 text-xs font-bold text-brand-accent-ink">
                <LiveDot /> Live
              </span>
            )}
            <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
          </NavLink>

          <p className="mt-5 mb-1 px-3 text-sm font-semibold text-muted-foreground">Categories</p>
          {topCategories().map((c) => (
            <NavLink key={c.slug} to={`/category/${c.slug}`} onClick={close} className={linkClass}>
              <span className="grid size-9 place-items-center rounded-lg bg-secondary text-primary">
                <CategoryIcon name={c.icon} className="size-[18px]" />
              </span>
              <span className="flex-1">{c.name}</span>
              <span className="text-xs text-muted-foreground">{getProductsByCategory(c.slug).length}</span>
              <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
            </NavLink>
          ))}

          <p className="mt-5 mb-1 px-3 text-sm font-semibold text-muted-foreground">Your account</p>
          <NavLink to={signedIn ? "/account" : "/login"} end onClick={close} className={linkClass}>
            <User className="size-5 text-muted-foreground" aria-hidden /> {signedIn ? "Orders and account" : "Sign in or create an account"}
          </NavLink>
          {signedIn && (
            <NavLink to="/account?tab=notifications" onClick={close} className={linkClass}>
              <Bell className="size-5 text-muted-foreground" aria-hidden />
              <span className="flex-1">Notifications</span>
              {unread > 0 && (
                <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand-accent px-1.5 text-[11px] font-bold text-white">
                  {unread > 99 ? "99+" : unread}
                  <span className="sr-only"> unread</span>
                </span>
              )}
            </NavLink>
          )}
          <NavLink to="/account?tab=wishlist" onClick={close} className={linkClass}>
            <Heart className="size-5 text-muted-foreground" aria-hidden /> Wishlist
          </NavLink>

          <p className="mt-5 mb-1 px-3 text-sm font-semibold text-muted-foreground">Help and info</p>
          {helpLinks.map(({ to, label, Icon }) => (
            <NavLink key={to} to={to} onClick={close} className={linkClass}>
              <Icon className="size-5 text-muted-foreground" aria-hidden /> {label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t px-3 py-2">
          <ThemeToggle withLabel />
        </div>
        <div className="border-t p-4 text-sm text-muted-foreground">
          <p className="font-medium text-foreground">Need help? Send us a message.</p>
          <a href={`mailto:${STORE.supportEmail}`} className="mt-1 inline-flex items-center gap-2 hover:text-primary">
            <Mail className="size-4" aria-hidden /> {STORE.supportEmail}
          </a>
        </div>
      </SheetContent>
    </Sheet>
  )
}
