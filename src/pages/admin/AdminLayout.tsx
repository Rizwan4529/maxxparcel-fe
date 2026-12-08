import { Suspense, useState } from "react"
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom"
import {
  ChevronsLeft,
  ExternalLink,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Receipt,
  Settings,
  Users,
} from "lucide-react"
import { Logo } from "@/components/brand/Logo"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { PageFallback } from "@/components/layout/PageFallback"
import { ThemeToggle } from "@/components/theme/ThemeToggle"
import { useAdminStore } from "@/stores/admin"
import { cn } from "@/lib/utils"

const NAV = [
  { to: "/admin", label: "Dashboard", Icon: LayoutDashboard, end: true },
  { to: "/admin/products", label: "Products", Icon: Package },
  { to: "/admin/categories", label: "Categories", Icon: FolderTree },
  { to: "/admin/orders", label: "Orders", Icon: Receipt },
  { to: "/admin/customers", label: "Customers", Icon: Users },
  { to: "/admin/settings", label: "Settings", Icon: Settings },
]

function StoreMark({ collapsed }: { collapsed?: boolean }) {
  const settings = useAdminStore((s) => s.settings)
  if (settings.logo) {
    return (
      <span className="flex min-w-0 items-center gap-2.5">
        <img src={settings.logo} alt="" className="size-8 shrink-0 rounded-lg object-contain" />
        {!collapsed && <span className="truncate font-heading font-extrabold">{settings.storeName}</span>}
      </span>
    )
  }
  return collapsed ? <Logo variant="icon" /> : <Logo />
}

function NavItems({ collapsed, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  return (
    <nav aria-label="Admin" className="flex flex-col gap-1">
      {NAV.map(({ to, label, Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={onNavigate}
          title={collapsed ? label : undefined}
          className={({ isActive }) =>
            cn(
              "flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
              collapsed && "justify-center px-0",
              isActive && "bg-primary text-primary-foreground shadow-soft hover:bg-primary hover:text-primary-foreground",
            )
          }
        >
          <Icon className="size-5 shrink-0" aria-hidden />
          {collapsed ? <span className="sr-only">{label}</span> : label}
        </NavLink>
      ))}
    </nav>
  )
}

export default function AdminLayout() {
  const session = useAdminStore((s) => s.session)
  const logout = useAdminStore((s) => s.logout)
  const location = useLocation()
  const navigate = useNavigate()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  if (!session) return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />

  const current = NAV.find((n) => (n.end ? location.pathname === n.to : location.pathname.startsWith(n.to)))

  return (
    <div className="flex min-h-dvh bg-background">
      <a
        href="#admin-main"
        className="sr-only z-50 rounded-lg bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside
        className={cn(
          "sticky top-0 hidden h-dvh shrink-0 flex-col border-r bg-sidebar p-4 transition-[width] duration-300 lg:flex",
          collapsed ? "w-[84px]" : "w-64",
        )}
      >
        <Link to="/admin" aria-label="Admin dashboard" className={cn("mb-8 flex h-10 items-center", collapsed ? "justify-center" : "px-2")}>
          <StoreMark collapsed={collapsed} />
        </Link>
        <NavItems collapsed={collapsed} />
        <div className="mt-auto space-y-1">
          <Button
            variant="ghost"
            className={cn("h-11 w-full justify-start gap-3 rounded-xl px-3 text-muted-foreground", collapsed && "justify-center px-0")}
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
          >
            <ChevronsLeft className={cn("size-5 transition-transform", collapsed && "rotate-180")} aria-hidden />
            {!collapsed && "Collapse"}
          </Button>
        </div>
      </aside>

      {/* Mobile sidebar */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-72 gap-0 p-4">
          <SheetTitle className="sr-only">Admin menu</SheetTitle>
          <SheetDescription className="sr-only">Navigate the admin panel</SheetDescription>
          <div className="mb-8 flex h-10 items-center px-2">
            <StoreMark />
          </div>
          <NavItems onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="glass sticky top-0 z-30 flex h-16 items-center gap-3 border-b px-4 sm:px-6">
          <Button variant="ghost" size="icon-xl" className="-ml-2 lg:hidden" aria-label="Open admin menu" onClick={() => setMobileOpen(true)}>
            <Menu />
          </Button>
          <nav aria-label="Breadcrumb" className="text-sm">
            <ol className="flex items-center gap-1.5">
              <li className="text-muted-foreground">Admin</li>
              <li aria-hidden className="text-muted-foreground/60">/</li>
              <li aria-current="page" className="font-semibold">
                {current?.label ?? "Not found"}
              </li>
            </ol>
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <Button variant="ghost" className="hidden h-10 gap-2 rounded-btn sm:inline-flex" asChild>
              <Link to="/">
                View store <ExternalLink className="size-4" aria-hidden />
              </Link>
            </Button>
            <ThemeToggle />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Account menu"
                  className="ml-1 grid size-10 place-items-center rounded-full bg-brand-gradient font-semibold text-white shadow-soft"
                >
                  {session.email[0]?.toUpperCase()}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="font-normal">
                  <span className="block text-xs text-muted-foreground">Signed in as</span>
                  <span className="block truncate font-medium">{session.email}</span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => navigate("/admin/settings")}>
                  <Settings aria-hidden /> Settings
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => {
                    logout()
                    navigate("/admin/login", { replace: true })
                  }}
                >
                  <LogOut aria-hidden /> Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main id="admin-main" className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Suspense fallback={<PageFallback />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  )
}
