import { useEffect, useState, type ReactNode } from "react"
import { Link, NavLink, useLocation } from "react-router-dom"
import { ChevronRight, CircleHelp, ExternalLink, LogOut, Menu, UserRound } from "lucide-react"
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet"
import { MenuModeButton, NavBadge } from "@/components/admin/shell/AdminSidebar"
import { ThemeToggle } from "@/components/theme/ThemeToggle"
import { useAttention, useMenuMode, useVisibleNav } from "@/hooks/admin/use-admin-nav"
import { G } from "@/lib/admin/guide-targets"
import { ADMIN_ITEMS, adminHref, badgeCount, findAdminItem, type AdminNavItem } from "@/lib/admin/nav"
import { P } from "@/lib/admin/permissions"
import { hasPermission, useAdminAuthStore, useCan } from "@/stores/admin-auth"
import { useGuidePlayer } from "@/stores/guide-player"
import { cn } from "@/lib/utils"

const BAR = [
  { path: "", label: "Home" },
  { path: "orders", label: "Orders" },
  { path: "products", label: "Products" },
  { path: "coins", label: "Coins" },
]

/** Whether the on-screen keyboard is open: it shrinks the visual viewport but not the window. */
function useKeyboardOpen() {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const check = () => {
      const typing = document.activeElement?.matches("input, textarea, select, [contenteditable='true']") ?? false
      setOpen(typing && vv.height * vv.scale < window.innerHeight * 0.8)
    }
    vv.addEventListener("resize", check)
    document.addEventListener("focusout", check)
    return () => {
      vv.removeEventListener("resize", check)
      document.removeEventListener("focusout", check)
    }
  }, [])
  return open
}

/** The phone's menu: a bar at the bottom of every admin page, with everything else behind More. */
export function AdminBottomBar({ onSignOut }: { onSignOut: () => void }) {
  const permissions = useAdminAuthStore((s) => s.permissions)
  const attention = useAttention()
  const { pathname } = useLocation()
  const keyboard = useKeyboardOpen()
  const [more, setMore] = useState(false)
  const current = findAdminItem(pathname)?.path
  const items = BAR.flatMap(({ path, label }) => {
    const item = ADMIN_ITEMS.find((i) => i.path === path)
    return item && hasPermission(permissions, item.permission) ? [{ ...item, label }] : []
  })
  // What waits behind More: returns to decide and customer messages to answer
  const waiting = (attention?.requests_open ?? 0) + (attention?.contact_new ?? 0)
  const inBar = items.some((i) => i.path === current)
  const cell = "relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-semibold"

  return (
    <>
      <nav
        data-admin-bar=""
        aria-label="Admin"
        className={cn(
          "fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] backdrop-blur-xl lg:hidden",
          keyboard && "hidden",
        )}
      >
        <div className="mx-auto flex h-16 max-w-xl px-1">
          {items.map((item) => {
            const count = badgeCount(item, attention)
            return (
              <NavLink
                key={item.path}
                to={adminHref(item.path)}
                end={item.path === ""}
                data-guide={item.guide}
                className={({ isActive }) => cn(cell, isActive ? "text-primary" : "text-muted-foreground")}
              >
                {({ isActive }) => (
                  <>
                    <span className={cn("relative grid h-7 w-12 place-items-center rounded-full", isActive && "bg-primary/12")}>
                      <item.Icon className="size-[22px]" aria-hidden />
                      <NavBadge value={count} className="absolute -top-1.5 left-7 ring-2 ring-card" />
                    </span>
                    <span className="truncate">{item.label}</span>
                    {count > 0 && <span className="sr-only">, {count} waiting</span>}
                  </>
                )}
              </NavLink>
            )
          })}
          <button type="button" data-guide={G.navMore} onClick={() => setMore(true)} aria-haspopup="dialog" className={cn(cell, !inBar ? "text-primary" : "text-muted-foreground")}>
            <span className={cn("relative grid h-7 w-12 place-items-center rounded-full", !inBar && "bg-primary/12")}>
              <Menu className="size-[22px]" aria-hidden />
              <NavBadge value={waiting} className="absolute -top-1.5 left-7 ring-2 ring-card" />
            </span>
            More
            {waiting > 0 && <span className="sr-only">, {waiting} waiting</span>}
          </button>
        </div>
      </nav>
      <Sheet open={more} onOpenChange={setMore}>
        <SheetContent side="bottom" className="max-h-[85dvh] gap-0 rounded-t-3xl p-0 lg:hidden">
          <SheetTitle className="px-5 pt-5 pb-2 text-xl">More</SheetTitle>
          <SheetDescription className="sr-only">The rest of the admin, your account and the store</SheetDescription>
          <MoreMenu inBar={items.map((i) => i.path)} onClose={() => setMore(false)} onSignOut={onSignOut} />
        </SheetContent>
      </Sheet>
    </>
  )
}

const row = "flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-base font-medium transition-colors hover:bg-muted active:bg-muted"

function MoreMenu({ inBar, onClose, onSignOut }: { inBar: string[]; onClose: () => void; onSignOut: () => void }) {
  const groups = useVisibleNav()
  const { simple, items } = useMenuMode()
  const attention = useAttention()
  const canSettings = useCan(P.readBusiness)
  const openHelp = useGuidePlayer((s) => s.openList)
  const settings = ADMIN_ITEMS.find((i) => i.path === "settings")

  const link = (item: AdminNavItem) => (
    <li key={item.path}>
      <NavLink to={adminHref(item.path)} onClick={onClose} data-guide={item.guide ? undefined : `more-${item.path}`} className={({ isActive }) => cn(row, isActive && "bg-primary/10 text-primary")}>
        <item.Icon className="size-5 shrink-0 text-primary" aria-hidden />
        <span className="min-w-0 flex-1 truncate">{item.label}</span>
        <NavBadge value={badgeCount(item, attention)} />
        <ChevronRight className="size-4 shrink-0 text-muted-foreground/60" aria-hidden />
      </NavLink>
    </li>
  )
  const notInBar = (list: AdminNavItem[]) => list.filter((i) => !inBar.includes(i.path))
  const rest: ReactNode = simple ? (
    <ul>
      {notInBar(items).map(link)}
      {canSettings && settings && link(settings)}
    </ul>
  ) : (
    groups.map((g) => {
      const list = notInBar(g.items)
      if (!list.length) return null
      return (
        <section key={g.id} aria-label={g.label}>
          <h3 className="px-3 pt-4 pb-1 font-sans text-[11px] font-bold tracking-[0.08em] text-muted-foreground uppercase">{g.label}</h3>
          <ul>{list.map(link)}</ul>
        </section>
      )
    })
  )

  return (
    <div className="min-h-0 overflow-y-auto overscroll-contain px-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
      {rest}
      <MenuModeButton className="h-12 text-base [&_svg]:size-5" />
      <div className="mt-2 border-t pt-2">
        <button
          type="button"
          className={row}
          onClick={() => {
            onClose()
            openHelp()
          }}
        >
          <CircleHelp className="size-5 shrink-0 text-muted-foreground" aria-hidden /> Show me how
        </button>
        <Link to="/" target="_blank" rel="noreferrer" className={row} onClick={onClose}>
          <ExternalLink className="size-5 shrink-0 text-muted-foreground" aria-hidden /> View store
        </Link>
        <ThemeToggle withLabel className="h-12 rounded-xl text-base sm:hidden" />
        <Link to="/admin/profile" className={row} onClick={onClose}>
          <UserRound className="size-5 shrink-0 text-muted-foreground" aria-hidden /> Your profile
        </Link>
        <button type="button" className={row} onClick={onSignOut}>
          <LogOut className="size-5 shrink-0 text-muted-foreground" aria-hidden /> Sign out
        </button>
      </div>
    </div>
  )
}
