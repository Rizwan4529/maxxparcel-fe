import type { ComponentType } from "react"
import { createBrowserRouter } from "react-router-dom"
import { RootLayout } from "@/components/layout/RootLayout"
import { PageFallback } from "@/components/layout/PageFallback"

/** Lazy-load a page module (default export) as its own chunk. */
const page = (load: () => Promise<{ default: ComponentType }>) => async () => ({
  Component: (await load()).default,
})

export const router = createBrowserRouter([
  {
    Component: RootLayout,
    HydrateFallback: PageFallback,
    children: [
      { path: "/", lazy: page(() => import("@/pages/HomePage")) },
      { path: "/shop", lazy: page(() => import("@/pages/ShopPage")) },
      { path: "/category/:slug", lazy: page(() => import("@/pages/CategoryPage")) },
      { path: "/product/:slug", lazy: page(() => import("@/pages/ProductPage")) },
      { path: "/cart", lazy: page(() => import("@/pages/CartPage")) },
      { path: "/checkout", lazy: page(() => import("@/pages/CheckoutPage")) },
      { path: "/order-success", lazy: page(() => import("@/pages/OrderSuccessPage")) },
      { path: "/account", lazy: page(() => import("@/pages/AccountPage")) },
      { path: "*", lazy: page(() => import("@/pages/NotFoundPage")) },
    ],
  },
  { path: "/admin/login", lazy: page(() => import("@/pages/admin/AdminLoginPage")) },
  {
    path: "/admin",
    lazy: page(() => import("@/pages/admin/AdminLayout")),
    HydrateFallback: PageFallback,
    children: [
      { index: true, lazy: page(() => import("@/pages/admin/DashboardPage")) },
      { path: "products", lazy: page(() => import("@/pages/admin/ProductsPage")) },
      { path: "categories", lazy: page(() => import("@/pages/admin/CategoriesPage")) },
      { path: "orders", lazy: page(() => import("@/pages/admin/OrdersPage")) },
      { path: "customers", lazy: page(() => import("@/pages/admin/CustomersPage")) },
      { path: "settings", lazy: page(() => import("@/pages/admin/SettingsPage")) },
      { path: "*", lazy: page(() => import("@/pages/admin/AdminNotFoundPage")) },
    ],
  },
])
