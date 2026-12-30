import { Suspense, useEffect, useState } from "react"
import { Link, Navigate, Outlet, useLocation, useNavigate } from "react-router-dom"
import { QueryClientProvider } from "@tanstack/react-query"
import { ChevronsLeft, CircleHelp, ExternalLink, KeyRound, LogOut, UserRound } from "lucide-react"
import { Logo } from "@/components/brand/Logo"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { NavigationLoader } from "@/components/layout/NavigationLoader"
import { PageFallback } from "@/components/layout/PageFallback"
import { ThemeToggle } from "@/components/theme/ThemeToggle"
import { AdminBottomBar } from "@/components/admin/shell/AdminBottomBar"
import { AdminNav, MenuModeButton } from "@/components/admin/shell/AdminSidebar"
import { GuidePlayer } from "@/components/admin/guides/GuidePlayer"
import { GuideListSheet } from "@/components/admin/guides/GuideListSheet"
import { ListenButton } from "@/components/admin/listen/ListenButton"
import { AdminSearch } from "@/components/admin/shell/AdminSearch"
import { AdminBell } from "@/components/admin/shell/AdminBell"
import { PermissionGate } from "@/components/admin/PermissionGate"
import { adminLogout, loadAdminProfile } from "@/lib/admin/api"
import { findAdminItem } from "@/lib/admin/nav"
import { G } from "@/lib/admin/guide-targets"
import { adminQueryClient } from "@/lib/admin/query"
import { useAdminAuthStore, useAdminUser } from "@/stores/admin-auth"
import { useGuidePlayer } from "@/stores/guide-player"
import { cn } from "@/lib/utils"

const COLLAPSED_KEY = "maxxparcel-admin-collapsed"

/** The staff admin: signed-in staff only, sections gated by the role's permissions. */
export default function AdminLayout() {
  const signedIn = useAdminAuthStore((s) => Boolean(s.user && s.accessToken))
  const location = useLocation()
  if (!signedIn)
    return (
      <>
        <Navigate to="/admin/login" replace state={{ from: location.pathname + location.search }} />
        <PageFallback />
      </>
    )
  return (
    <QueryClientProvider client={adminQueryClient}>
      <AdminShell />
    </QueryClientProvider>
  )
}

function AdminShell() {
  const user = useAdminUser()
  const location = useLocation()
  const navigate = useNavigate()
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSED_KEY) === "1")
  const openHelp = useGuidePlayer((s) => s.openList)
  const current = findAdminItem(location.pathname)
  const own = location.pathname.startsWith("/admin/profile")

  // The role's permissions are read again on every visit, so a change applies without signing in again
  useEffect(() => {
    void loadAdminProfile().catch(() => null)
  }, [])

  // Admin-only touch sizes (src/index.css), and the page may reach under the iPhone's home bar (the menu bar pads itself)
  useEffect(() => {
    const viewport = document.querySelector<HTMLMetaElement>('meta[name="viewport"]')
    const before = viewport?.content
    document.documentElement.classList.add("admin-ui")
    if (viewport) viewport.content = `${before}, viewport-fit=cover`
    return () => {
      document.documentElement.classList.remove("admin-ui")
      if (viewport && before) viewport.content = before
    }
  }, [])

  const signOut = async () => {
    await adminLogout()
    adminQueryClient.clear()
    navigate("/admin/login", { replace: true })
  }

  const toggleCollapsed = () => {
    setCollapsed((c) => {
      localStorage.setItem(COLLAPSED_KEY, c ? "0" : "1")
      return !c
    })
  }

  return (
    <div className="flex min-h-dvh bg-background pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]">
      <a
        href="#admin-main"
        className="sr-only z-50 rounded-lg bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside
        className={cn(
          "sticky top-0 hidden h-dvh shrink-0 flex-col border-r bg-sidebar transition-[width] duration-300 lg:flex",
          collapsed ? "w-[84px]" : "w-64",
        )}
      >
        <Link to="/admin" aria-label="Admin home" className={cn("flex h-16 shrink-0 items-center", collapsed ? "justify-center" : "px-6")}>
          {collapsed ? <Logo variant="icon" /> : <Logo />}
        </Link>
        <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
          <AdminNav collapsed={collapsed} />
        </div>
        <div className="space-y-1 border-t p-3">
          <MenuModeButton collapsed={collapsed} />
          <Button
            variant="ghost"
            className={cn("h-10 w-full justify-start gap-3 rounded-xl px-3 text-muted-foreground", collapsed && "justify-center px-0")}
            onClick={toggleCollapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
          >
            <ChevronsLeft className={cn("size-5 transition-transform", collapsed && "rotate-180")} aria-hidden />
            {!collapsed && "Collapse"}
          </Button>
        </div>
      </aside>

      <div className="relative flex min-w-0 flex-1 flex-col">
        <header className="glass sticky top-0 z-30 flex h-[calc(4rem+env(safe-area-inset-top))] items-center gap-1.5 border-b px-4 pt-[env(safe-area-inset-top)] sm:gap-3 sm:px-6">
          <Link to="/admin" aria-label="Admin home" className="shrink-0 md:hidden">
            <Logo variant="icon" />
          </Link>
          <nav aria-label="Breadcrumb" className="hidden min-w-0 text-sm md:block">
            <ol className="flex items-center gap-1.5">
              <li className="text-muted-foreground">Admin</li>
              <li aria-hidden className="text-muted-foreground/60">
                /
              </li>
              <li aria-current="page" className="truncate font-semibold">
                {own ? "Your profile" : (current?.label ?? "Not found")}
              </li>
            </ol>
          </nav>
          <div className="flex min-w-0 flex-1 justify-center px-1 md:px-6">
            <AdminSearch />
          </div>
          <div className="flex items-center gap-0.5">
            <Button variant="ghost" className="hidden h-10 gap-2 rounded-btn xl:inline-flex" asChild>
              <Link to="/" target="_blank" rel="noreferrer">
                View store <ExternalLink className="size-4" aria-hidden />
              </Link>
            </Button>
            <ListenButton />
            <button
              type="button"
              data-guide={G.help}
              onClick={openHelp}
              aria-label="Show me how"
              title="Show me how"
              className="grid size-10 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <CircleHelp className="size-5" aria-hidden />
            </button>
            <AdminBell />
            {/* On phones it's in the More menu, so the search keeps its room */}
            <ThemeToggle className="max-sm:hidden" />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Your account"
                  className="ml-1 grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-brand-gradient font-semibold text-white shadow-soft"
                >
                  {user?.profile_image ? (
                    <img src={user.profile_image} alt="" className="size-full object-cover" />
                  ) : (
                    (user?.first_name || user?.email || "?")[0]?.toUpperCase()
                  )}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel className="font-normal">
                  <span className="block truncate font-semibold">{user?.full_name || user?.email}</span>
                  <span className="block truncate text-xs text-muted-foreground">{user?.email}</span>
                  {user?.role && (
                    <span className="mt-1.5 inline-block rounded-full bg-primary/12 px-2 py-0.5 text-[11px] font-semibold text-primary">{user.role.name}</span>
                  )}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => navigate("/admin/profile")}>
                  <UserRound aria-hidden /> Your profile
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => navigate("/admin/profile#password")}>
                  <KeyRound aria-hidden /> Change password
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => void signOut()}>
                  <LogOut aria-hidden /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main id="admin-main" className="min-w-0 flex-1 px-4 pt-6 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-8 lg:py-8">
          <Suspense fallback={<PageFallback />}>
            {own || !current ? (
              <Outlet />
            ) : (
              <PermissionGate permission={current.permission}>
                <Outlet />
              </PermissionGate>
            )}
          </Suspense>
        </main>
        <NavigationLoader />
      </div>

      <AdminBottomBar onSignOut={() => void signOut()} />
      <GuideListSheet />
      <GuidePlayer />
    </div>
  )
}
