import type { ComponentType } from "react"
import { createBrowserRouter, redirect } from "react-router-dom"
import { RootLayout } from "@/components/layout/RootLayout"
import { fetchProduct, loadCatalog } from "@/data"
import { loadStoreConfig } from "@/lib/store-config"
import StoreErrorPage from "@/pages/StoreErrorPage"
import AdminErrorPage from "@/pages/admin/AdminErrorPage"

/** Lazy-load a named page component (a module with several pages). */
const named = <M,>(load: () => Promise<M>, name: keyof M) => async () => ({
  Component: (await load())[name] as ComponentType,
})

/** Lazy-load a page module (default export) as its own chunk. */
const page = (load: () => Promise<{ default: ComponentType }>) => async () => ({
  Component: (await load()).default,
})

export const router = createBrowserRouter([
  {
    Component: RootLayout,
    // The loader in index.html covers the first load (src/main.tsx)
    HydrateFallback: () => null,
    // The catalogue and the store's charges load once, before the first storefront page renders
    loader: async () => {
      await Promise.all([loadCatalog(), loadStoreConfig()])
      return null
    },
    shouldRevalidate: () => false,
    ErrorBoundary: StoreErrorPage,
    children: [
      { path: "/", lazy: page(() => import("@/pages/HomePage")) },
      { path: "/shop", lazy: page(() => import("@/pages/ShopPage")) },
      { path: "/category/:slug", lazy: page(() => import("@/pages/CategoryPage")) },
      // Fresh stock and price on every visit; emails link here by id, the store by slug
      { path: "/product/:slug", loader: ({ params }) => fetchProduct(params.slug ?? ""), lazy: page(() => import("@/pages/ProductPage")) },
      // Auctions: emails link to /auction/<id>
      { path: "/auctions", lazy: page(() => import("@/pages/auctions/AuctionsPage")) },
      { path: "/auction", loader: () => redirect("/auctions") },
      { path: "/auction/:id", lazy: page(() => import("@/pages/auctions/AuctionPage")) },
      { path: "/cart", lazy: page(() => import("@/pages/CartPage")) },
      { path: "/checkout", lazy: page(() => import("@/pages/CheckoutPage")) },
      { path: "/order-success", lazy: page(() => import("@/pages/OrderSuccessPage")) },
      { path: "/account", lazy: page(() => import("@/pages/AccountPage")) },
      { path: "/account/orders/:id", lazy: page(() => import("@/pages/OrderDetailPage")) },
      { path: "/login", lazy: page(() => import("@/pages/auth/LoginPage")) },
      { path: "/signup", lazy: page(() => import("@/pages/auth/SignupPage")) },
      { path: "/forgot-password", lazy: page(() => import("@/pages/auth/ForgotPasswordPage")) },
      // Every emailed link (verify email, reset password, staff invite) lands here
      { path: "/verify-link/:token", lazy: page(() => import("@/pages/auth/VerifyLinkPage")) },
      // Blog, help and policy pages
      { path: "/blog", lazy: page(() => import("@/pages/content/BlogPage")) },
      { path: "/blog/:slug", lazy: page(() => import("@/pages/content/BlogPostPage")) },
      { path: "/news", loader: () => redirect("/blog") },
      { path: "/news/:slug", loader: ({ params }) => redirect(`/blog/${params.slug ?? ""}`) },
      { path: "/faq", lazy: page(() => import("@/pages/content/FaqPage")) },
      { path: "/contact", lazy: page(() => import("@/pages/content/ContactPage")) },
      { path: "/returns", lazy: named(() => import("@/pages/content/PolicyPage"), "ReturnsPage") },
      { path: "/refund-policy", loader: () => redirect("/returns") },
      { path: "/shipping", lazy: named(() => import("@/pages/content/PolicyPage"), "ShippingPage") },
      { path: "/terms", lazy: named(() => import("@/pages/content/PolicyPage"), "TermsPage") },
      { path: "/privacy", lazy: named(() => import("@/pages/content/PolicyPage"), "PrivacyPage") },
      // Links in newsletter and campaign emails
      { path: "/newsletter/confirm/:token", lazy: page(() => import("@/pages/newsletter/ConfirmPage")) },
      { path: "/newsletter/preferences/:token", lazy: page(() => import("@/pages/newsletter/PreferencesPage")) },
      { path: "/newsletter/unsubscribe/:token", lazy: page(() => import("@/pages/newsletter/UnsubscribePage")) },
      { path: "/email/unsubscribe/:token", lazy: page(() => import("@/pages/newsletter/EmailUnsubscribePage")) },
      { path: "*", lazy: page(() => import("@/pages/NotFoundPage")) },
    ],
  },
  { path: "/admin/login", lazy: page(() => import("@/pages/admin/AdminLoginPage")) },
  { path: "/admin/forgot-password", lazy: page(() => import("@/pages/admin/AdminForgotPasswordPage")) },
  {
    path: "/admin",
    lazy: page(() => import("@/pages/admin/AdminLayout")),
    // The loader in index.html covers the first load (src/main.tsx)
    HydrateFallback: () => null,
    ErrorBoundary: AdminErrorPage,
    children: [
      { index: true, lazy: page(() => import("@/pages/admin/AdminHomePage")) },
      { path: "dashboard", lazy: page(() => import("@/pages/admin/DashboardPage")) },
      { path: "analytics", lazy: page(() => import("@/pages/admin/AnalyticsPage")) },
      { path: "profile", lazy: page(() => import("@/pages/admin/AdminProfilePage")) },
      // The editor opens over the list at /admin/products/:productId (or /new), so the list stays mounted
      { path: "products", lazy: page(() => import("@/pages/admin/ProductsPage")), children: [{ path: ":productId", element: <></> }] },
      { path: "coins", lazy: page(() => import("@/pages/admin/CoinsPage")), children: [{ path: ":productId", element: <></> }] },
      { path: "categories", lazy: page(() => import("@/pages/admin/CategoriesPage")) },
      { path: "tags", lazy: page(() => import("@/pages/admin/TagsPage")) },
      { path: "auctions", lazy: page(() => import("@/pages/admin/AuctionsPage")) },
      { path: "auctions/new", lazy: page(() => import("@/pages/admin/AuctionEditorPage")) },
      { path: "auctions/:auctionId", lazy: page(() => import("@/pages/admin/AuctionEditorPage")) },
      { path: "auctions/:auctionId/results", lazy: page(() => import("@/pages/admin/AuctionResultsPage")) },
      { path: "live", lazy: page(() => import("@/pages/admin/LiveSessionsPage")) },
      { path: "bids", lazy: page(() => import("@/pages/admin/BidsPage")) },
      { path: "orders", lazy: page(() => import("@/pages/admin/OrdersPage")) },
      { path: "orders/:orderId", lazy: page(() => import("@/pages/admin/OrderDetailPage")) },
      { path: "shipping-labels", lazy: page(() => import("@/pages/admin/ShippingLabelsPage")) },
      { path: "requests", lazy: page(() => import("@/pages/admin/RequestsPage")) },
      { path: "promo-codes", lazy: page(() => import("@/pages/admin/PromoCodesPage")) },
      { path: "customers", lazy: page(() => import("@/pages/admin/CustomersPage")) },
      { path: "customers/:customerId", lazy: page(() => import("@/pages/admin/CustomerDetailPage")) },
      { path: "staff", lazy: page(() => import("@/pages/admin/StaffPage")) },
      { path: "roles", lazy: page(() => import("@/pages/admin/RolesPage")) },
      { path: "roles/new", lazy: page(() => import("@/pages/admin/RoleEditorPage")) },
      { path: "roles/:roleId", lazy: page(() => import("@/pages/admin/RoleEditorPage")) },
      { path: "blog", lazy: page(() => import("@/pages/admin/BlogPage")) },
      { path: "blog/new", lazy: page(() => import("@/pages/admin/BlogEditorPage")) },
      { path: "blog/:postId", lazy: page(() => import("@/pages/admin/BlogEditorPage")) },
      { path: "faqs", lazy: page(() => import("@/pages/admin/FaqsPage")) },
      { path: "embedder", lazy: page(() => import("@/pages/admin/EmbedderPage")) },
      { path: "embedder/saved", lazy: page(() => import("@/pages/admin/EmbedderSavedPage")) },
      { path: "embedder/build", lazy: page(() => import("@/pages/admin/EmbedderBuilderPage")) },
      { path: "embedder/saved/:htmlId", lazy: page(() => import("@/pages/admin/EmbedderBuilderPage")) },
      { path: "inbox", lazy: page(() => import("@/pages/admin/InboxPage")) },
      { path: "pages", lazy: page(() => import("@/pages/admin/PagesPage")) },
      { path: "subscribers", lazy: page(() => import("@/pages/admin/SubscribersPage")) },
      { path: "notifications", lazy: page(() => import("@/pages/admin/NotificationsPage")) },
      { path: "campaigns", lazy: page(() => import("@/pages/admin/CampaignsPage")) },
      { path: "campaigns/new", lazy: page(() => import("@/pages/admin/CampaignEditorPage")) },
      { path: "campaigns/:campaignId", lazy: page(() => import("@/pages/admin/CampaignReportPage")) },
      { path: "campaigns/:campaignId/edit", lazy: page(() => import("@/pages/admin/CampaignEditorPage")) },
      { path: "suppressions", lazy: page(() => import("@/pages/admin/SuppressionsPage")) },
      { path: "email-activity", lazy: page(() => import("@/pages/admin/EmailActivityPage")) },
      { path: "activity", lazy: page(() => import("@/pages/admin/ActivityLogPage")) },
      { path: "client-errors", lazy: page(() => import("@/pages/admin/ClientErrorsPage")) },
      { path: "settings", lazy: page(() => import("@/pages/admin/SettingsPage")) },
      { path: "*", lazy: page(() => import("@/pages/admin/AdminNotFoundPage")) },
    ],
  },
])
