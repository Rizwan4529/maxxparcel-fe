# Build progress (prompts in ../prompts, run strictly in order)

Each prompt is marked done only after `npm run build` passes and the pages were checked in a browser.

- [x] 01 Setup and design system
- [x] 02 Mock data and cart state
- [x] 03 Header, footer and homepage
- [x] 04 Shop, category and search
- [x] 05 Product page
- [x] 06 Cart and checkout
- [x] 07 Admin, account and final polish

## Notes
- The existing Vite scaffold `maxxparcel-fe` is used instead of creating a new `maxxparcel-web` folder.
- Brand assets source: D:\Client Projects\Greg\Maxxparcel\brand
- Tailwind v4: brand tokens live in src/index.css (`@theme inline` + shadcn variables). Brand pink is `brand-accent` because shadcn uses `accent` for hover backgrounds.
- shadcn preset "nova" (Radix base). `cn` comes from shadcn's `cn` package.
- Theme: custom provider in src/components/theme (next-themes removed: it injected a <script> React 19 warns about). Dark mode class `.dark`, storage key `maxxparcel-theme`.
- Routes use React Router route-level `lazy` (src/router.tsx); admin lives under /admin with its own layout, /admin/login outside it.
- A dev server is usually already running on http://localhost:5173 (user's own); reuse it.
- Data: src/data (types, categories, products, unsplash helpers; `imageAt(url, w)` resizes Unsplash images). Every Unsplash id used was checked to resolve and match its product.
- Stores: src/stores/cart.ts (snapshot line items, stock-capped qty, `cartSubtotal`/`cartItemCount`/`cartHasPhysicalItems` + hooks) and src/stores/wishlist.ts, both persisted to localStorage.
- Toasts: src/hooks/use-add-to-cart.ts ("View cart" action currently navigates to /cart; switch it to open the cart drawer in prompt 6) and use-toggle-wishlist.ts.
- ShopPage and CartPage currently hold simple TEMPORARY test views; prompts 4 and 6 replace them.
- The user's dev server on :5173 went stale after zustand was installed (needs a restart); a separate test server runs on :5174 (`npx vite --port 5174 --strictPort --bypass-lock`).
- Prompt 3: header (SearchBox combobox, MobileMenu, MobileSearch, MobileBottomNav, CountBadge), footer, homepage sections in src/components/home, ProductCard family in src/components/shop (ProductCard, QuickViewDialog, WishlistButton, QuantityStepper, Price, Rating, StockStatus, ProductBadges, SmartImage, Reveal). UI store src/stores/ui.ts. Store constants in src/lib/store-config.ts (free shipping $99). Button has new `xl`/`icon-xl` sizes and `gradient` variant. Search submits to /shop?q=... (prompt 4 must read `q`); "See all" best sellers links /shop?sort=popular; wishlist links /account?tab=wishlist.
- Prompt 4: ProductListing (src/components/shop/ProductListing.tsx) shared by ShopPage (+ ?q search) and CategoryPage. Filter logic + URL (de)serialisation in src/lib/shop-filters.ts, hook src/hooks/use-shop-filters.ts. URL keys: q, cat (comma list), min, max, type, rating, stock=1, sort. FilterPanel, SortSelect, ActiveFilterChips, EmptyResults, Breadcrumbs in src/components/shop. Slider has `thumbLabels`. Gradient classes use Tailwind v4 `bg-linear-to-*`.
- Prompt 5: ProductPage -> ProductView (keyed by product). Components in src/components/product (ProductGallery w/ Embla swipe + hover zoom, BuyBox, TrustBadges, ProductTabs, BundleOffer, RelatedProducts, MobileBuyBar). MobileBottomNav hides on /product/:slug (buy bar takes its place). Reviews + rating breakdown + bundle pairings in src/data/product-reviews.ts. Delivery-date helpers in src/lib/delivery.ts; STORE now has standardShipping 5.99, expressShipping 14.99, dispatchCutoffHour 15. Rating has `showValue` prop.
- Don't run `npx prettier` (not a project dep; its defaults add semicolons). Project style: no semicolons, double quotes.
- Prompt 6: CartDrawer (src/components/cart, opened via useUIStore.cartOpen from header button and after every non-silent add), CartPage, CheckoutPage (react-hook-form + zod, schema in src/lib/checkout-schema.ts; address/delivery only when physical items), OrderSuccessPage (canvas-confetti). Totals/promo/shipping in src/lib/pricing.ts (promo MAXX10 = 10%). Orders persisted in src/stores/orders.ts (`maxxparcel-orders`) -> use for /account order history in prompt 7. Bottom nav also hidden on /checkout. Stripe TODO comments in CheckoutPage onSubmit, PaymentElement and ExpressCheckout.
- Prompt 7: admin (src/pages/admin, src/components/admin, src/stores/admin.ts, src/data/admin.ts), AccountPage, ThemeToggle, vendor chunk groups in vite.config.ts, text-safe `*-ink` colour tokens, robots.txt/llms.txt. Lighthouse: accessibility, best practices and SEO all 100 on home, product, checkout and admin dashboard.

ALL 7 PROMPTS DONE (2026-12-08).

## Phase 3 of the Bidalot port (2026-12-11): storefront on the real API
- API client src/lib/api.ts (VITE_API_URL, Bearer token, one shared refresh on 401), auth store src/stores/auth.ts, auth pages src/pages/auth.
- Catalogue: src/data/index.ts loads categories and products from the API in the root route loader (loadCatalog + loadStoreConfig); adapters in src/data/adapters.ts. /product/:slug accepts an id (emails link /product/<id>).
- Checkout: src/lib/checkout.ts (prepareOrder reuses the pending order for the same cart, cancels it when the cart changes; confirmOrderPayment), Stripe helpers src/lib/stripe.ts (loaded from @stripe/stripe-js/pure, brand appearance). Elements options use allowedPaymentMethodTypes ["card"] (stripe-js v10 name), matching the backend PaymentIntent.
- Account: src/pages/AccountPage.tsx (tabs orders/wishlist/addresses/profile), src/pages/OrderDetailPage.tsx, src/components/account (AddressBook, ProfilePanel). Order mapping in src/lib/orders.ts.
- Star ratings / reviews UI commented out (Rizwi, 2026-12-11), not deleted.
- The old mock: src/stores/orders.ts is now only used by the mock admin; PaymentElement mock and use-place-order removed.


## Port prompt 01 (2026-12-16): customer area
- Server cart and wishlist: src/lib/account-sync.ts (started in main.tsx). Signing in merges the browser's cart (PUT order/v1/cart/ merge) and wishlist (POST customer/v1/wishlist/sync/) into the account; opening the site signed in takes the account's; later edits are pushed (cart debounced as one replace). Signed-out visitors keep the local stores.
- Cart store has non-persisted `flags` (unavailable / priceChangedFrom) from the server cart; useBuyableItems() feeds totals and checkout; UnavailableNotice + per-line "No longer available" with one-click remove in the drawer and cart page.
- Notifications: src/stores/notifications.ts (polls notifications/v1/summary/ every 60 s while visible), NotificationBell in the header (desktop), Notifications entry with count in the mobile menu, account tab ?tab=notifications (filter all/unread, mark read, mark all, clear, show more). notificationHref() maps older Bidalot-style urls (/orders, /bids, /dashboard, /cart/payment).
- Account tabs: Overview (default, analytics/v1/summary/customer/), Orders, Wishlist (server rows incl. items no longer in the shop), Addresses, Notifications, Profile (+ Text alerts card when the backend has SMS on). VerificationBanner (profile is_verified) with ResendButton (moved to src/components/auth).
- Orders: OrderRequestPanel / OrderRequestDialog on OrderDetailPage: cancel / return from request_options (photos multipart, policy from order/v1/request/policy/), status steps, store's reply, return address and the return tracking form, refund amount and date. Services only get "cancel before work starts".
- Global slim scrollbars (src/index.css base layer).

## Port prompt 02 (2026-12-16): public pages, newsletter and SEO
- Content API in src/lib/content.ts: business settings (loadBusiness from RootLayout, useBusiness), blog, FAQ, contact, newsletter and campaign-unsubscribe calls.
- Blog (user-facing name "Blog"; /news and /news/:id redirect): src/pages/content/BlogPage.tsx (?q, ?category, ?page; first page leads with the newest post) and BlogPostPage.tsx (/blog/<id>-<slug>, a stale slug redirects to the current one). Homepage "From the blog" after the services banner, hidden with no posts.
- Help: FaqPage (accordion per category, search opens matches, FAQPage JSON-LD), ContactPage (prefills a signed-in customer), PolicyPage (returns/shipping/terms/privacy from business page_* fields, else src/data/policies.ts starter copy filled with live return-policy numbers).
- Newsletter: homepage block and footer band post to newsletter/v1/subscribe/ (source home/footer, honeypot `website`); the old fake "MAXX10 right away" promise is gone (the welcome email has no code). Emailed-link pages in src/pages/newsletter (AuthShell cards).
- SEO: usePageMeta + src/lib/seo.ts; Product JSON-LD; robots.txt/sitemap.xml generated by vite-seo.ts at build (served live in dev) from VITE_SITE_URL + VITE_API_URL; public/robots.txt removed; og-image.png added.
- Announcement bar (src/components/layout/AnnouncementBar.tsx). Footer: Help column, Terms/Privacy, socials only when set in Business settings, real support hours instead of "24/7 live chat".

## Port prompt 03 (2026-12-16): auctions on the storefront (browsing)
- API and helpers: src/lib/auctions.ts (auction lists/detail, past results, lot grid, filter options, bid history, local times with the zone abbreviation, header live dot store `useAuctionPresence`), URL filters src/lib/auction-filters.ts. Generic hooks: src/hooks/use-remote.ts (keyed fetch, keeps the last result while reloading), use-visible-interval.ts (polling only while the tab is visible), use-auction-countdown.ts (calls onZero once), use-live-auction.ts, use-place-bid.ts.
- Pages: src/pages/auctions/AuctionsPage.tsx (/auctions tabs Live now / Upcoming / Past results) and AuctionPage.tsx (/auction/:id: header with countdown tiles; LotGrid for live/upcoming, PastResults for ended). Countdowns reaching zero reload the auction (and the header dot) after 1.5 s. Live lot grids refresh every 30 s.
- Components in src/components/auction: AuctionCard/PastAuctionCard (cover collage from lot photos), LotCard/PastLotCard ("Sold for", "Not sold", Buy now when back in the shop), LotGrid (sidebar + mobile sheet, chips, pager), AuctionBuyBox, AuctionMobileBar, BidHistoryPanel, AuctionBits (status chip, timer, tiles, LiveDot), AuctionStates.
- ProductPage: products with `auction` render AuctionLotView (breadcrumb through the auction, AuctionBuyBox, BidHistoryPanel polled every 10 s while open; the lot state is refetched when the history shows a new bid or status). Place bid: signed out -> /login?next=..., signed in -> info toast until the bid dialog (prompt 04) replaces usePlaceBid. Watch = wishlist.
- 360° view: src/lib/coin-spin.ts (TypeScript port of Bidalot's coin spin drawing: resolveSpin, photo loading with CORS, auto-fit, side strip or drawn rim, shine/sparkles, turn/flip/roll), src/components/product/SpinViewer.tsx (spins while on screen, drag to turn, pause, reduced motion starts paused, honours Business coin_spin_mode). Shown as a "360°" thumbnail in ProductGallery when the product has front, back and side photos.
- Navigation: "Auctions" after "All products" in the header bar (pink live dot), mobile menu (Live badge) and footer Shop column. Homepage LiveAuctions between flash deals and best sellers (hidden with no auctions). Sitemap lists /auctions and every auction page.

## Port prompt 04 (2026-12-16): online bidding
- Bid dialog: src/components/bid/BidDialog.tsx (one per storefront, mounted lazily in RootLayout and opened through src/stores/bid-dialog.ts; a centred dialog from 768px, a bottom sheet below). Steps: CardStep (saved cards from `bid/v1/cards/`, or a new card saved with a SetupIntent + PaymentElement in setup mode, `confirmSetup` with `redirect: "if_required"` so 3D Secure happens while the customer is there; a notice when no publishable key is set), AddressStep (physical lots only: saved addresses or the shared AddressForm), AmountStep (next minimum bid, +1/+2/+5 step picks, any whole-dollar amount, an "if you win" total with shipping and tax worked out the same way as settlement). Server errors show inline, a ref guards double submits, success toasts the server message and refreshes the lot history.
- usePlaceBid() takes a BidTarget (lotBidTarget(product, auction, onPlaced)); signed-out visitors go to /login?next=.
- Live states: AuctionBuyBox shows "You're the highest bidder" / "You've been outbid" (with a one-tap re-bid) from the history's `you_lead`, and "You won this lot" / "wasn't yours" on ended lots. LotCard badges ("You're winning" / "Outbid") come from useLotStanding (src/hooks/use-bid-standing.ts, one shared load of the customer's open bids).
- Account: new Bids tab (src/components/account/BidsPanel.tsx, `?tab=bids`) with Open lots (leading/outbid, time left, bid again, refreshed every 20 s) and Finished (won with View order, not won, payment failed with the reason). Order detail shows a "Won at auction" chip. The wishlist shows watched auction lots as live lot cards.
- Copy follows `bid_counts_in_full` (FULL_MAX_BID): no "we bid for you in steps" wording while bids count in full.
- Not tested end to end: a real Stripe test-card bid and settlement, because no Stripe test keys are configured locally (VITE_STRIPE_PUBLISHABLE_KEY / STRIPE_SECRET_KEY). The dialog was checked with a stubbed saved card; the server's answer without keys is a clean 400.

## Port prompt 05 (2026-12-16): admin foundation
- Separate staff session: src/stores/admin-auth.ts (key `maxxparcel-admin-auth`; "Keep me signed in" uses localStorage, otherwise sessionStorage) and `session: "admin"` in src/lib/api.ts, so the shop and admin sign-ins never mix and each refreshes its own token once. Staff sign in through src/lib/admin/api.ts (`staff_only: true`, so customers are refused with a clear message). The profile and the role's permissions reload on every admin visit, so a role change applies without signing in again.
- Permissions: `P` codes in src/lib/admin/permissions.ts, `useCan`/`hasPermission` (the Super role `su` passes everything), `<PermissionGate>` with a "You don't have access" screen. The layout gates every section by its nav item; `/admin` sends a role without the dashboard to its first allowed section.
- Shell (src/pages/admin/AdminLayout.tsx, src/components/admin/shell/): grouped sidebar from src/lib/admin/nav.ts (hidden items per role, collapsible groups and a collapsible rail, both remembered), attention badges from `analytics/v1/attention/admin/` (polled every minute), breadcrumb, global search dialog (Ctrl/Cmd+K, keyboard navigation, `analytics/v1/search/admin/`), staff notifications bell, theme toggle, profile menu. Mobile uses a sheet menu.
- Shared pieces for prompts 06-11: DataTable (TanStack Table v9: URL state for page/size/sort/search/filters through useTableParams, selection and bulk bar, column visibility remembered, sticky header, skeleton/error/empty states, CSV and Excel export with exceljs loaded on demand, pager), DetailSheet, ConfirmDialog, RichTextEditor (TipTap), ImageDropzone (real uploads to `misc/v1/upload/image/`, drag to reorder), AdminPageHeader, useAdminMutation (react-query, toasts the server message and refreshes the given keys).
- Pages: /admin/login, /admin/forgot-password, /admin/profile (details, password, the role's access grouped by area), /admin/tags (first real CRUD page: filters, row actions, bulk activate/deactivate/delete, export). Every other section shows a "Coming in the next step" card until its prompt lands. The password-reset link sends staff back to /admin/login.
- The mock admin (src/data/admin.ts, stores/admin.ts, the old dashboard/products/categories/orders/customers/settings pages and ProductFormSheet) is removed.
- Backend gaps for later prompts: no admin customer list/detail endpoint yet, no admin endpoint for notification templates, contact messages have no read flag (the inbox badge counts messages without a reply), and live sessions use the auction endpoints.
- Note: Vite's dev-only DevTools panel also listens for Ctrl+K; the production build has no such panel.
