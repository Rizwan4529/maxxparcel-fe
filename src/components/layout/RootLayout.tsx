import { Suspense, lazy, useEffect } from "react"
import { Outlet, ScrollRestoration, useLocation } from "react-router-dom"
import { motion } from "framer-motion"
import { SiteHeader } from "@/components/layout/SiteHeader"
import { SiteFooter } from "@/components/layout/SiteFooter"
import { NavigationLoader } from "@/components/layout/NavigationLoader"
import { PageFallback } from "@/components/layout/PageFallback"
import { MobileBottomNav } from "@/components/layout/MobileBottomNav"
import { CartDrawer } from "@/components/cart/CartDrawer"
import { AnnouncementBar } from "@/components/layout/AnnouncementBar"
import { loadBusiness } from "@/lib/content"
import { useNotificationPolling } from "@/stores/notifications"
import { useBidDialog } from "@/stores/bid-dialog"

// Loaded the first time someone opens it (it brings Stripe Elements)
const BidDialog = lazy(() => import("@/components/bid/BidDialog"))

/** Storefront layout: sticky header, animated page outlet, footer. */
export function RootLayout() {
  const location = useLocation()
  useNotificationPolling()
  const bidding = useBidDialog((s) => s.target !== null)

  useEffect(() => {
    void loadBusiness()
  }, [])

  return (
    <div className="flex min-h-dvh flex-col pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <AnnouncementBar />
      <SiteHeader />
      <div className="relative flex flex-1 flex-col">
        <motion.main
          id="main"
          key={location.pathname}
          className="flex-1"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
        >
          <Suspense fallback={<PageFallback />}>
            <Outlet />
          </Suspense>
        </motion.main>
        <NavigationLoader />
      </div>
      <SiteFooter />
      <MobileBottomNav />
      <CartDrawer />
      {bidding && (
        <Suspense fallback={null}>
          <BidDialog />
        </Suspense>
      )}
      <ScrollRestoration />
    </div>
  )
}
