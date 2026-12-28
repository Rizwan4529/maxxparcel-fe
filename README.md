# Maxxparcel storefront (frontend)

The web store for Maxxparcel: PC components, laptops and peripherals, plus digital services (web development and design) in one cart and checkout. This is the **frontend**; the API is the Django backend in the `maxxparcel-be` repository. The storefront reads products, categories, prices and orders from that API and takes real payments with Maxxparcel's Stripe account. Staff work in the admin at `/admin`, which signs in separately from the shop and shows only what the staff member's role allows.

Built with React 19, Vite, TypeScript, Tailwind CSS v4, shadcn/ui (Radix), React Router, Framer Motion, Zustand, react-hook-form + zod and Recharts.

## Run it

```bash
npm install
cp .env.example .env.local   # then set VITE_API_URL, VITE_SITE_URL and VITE_STRIPE_PUBLISHABLE_KEY
npm run dev       # http://localhost:5173 (the backend must be running too)
npm run build     # type-check and production build into dist/ (also writes robots.txt and sitemap.xml from the API)
npm run lint
```

## Pages

| Route | What it is |
|---|---|
| `/` | Homepage: hero with product of the week, trust bar, categories, flash deals, live (or upcoming) auction, best sellers, services, "From the blog" (when there are posts), newsletter |
| `/shop`, `/shop?q=...` | All products and search results, with filters and sorting kept in the URL |
| `/category/:slug` | One category, same filters |
| `/product/:slug` | Product page (slug or numeric id): gallery, buy box, tabs, "frequently bought together", related products. Auction lots show the bidding box (current bid, next minimum bid, countdown, where you stand, Place bid, Watch) and the live bid history instead. Place bid opens the bid dialog: card (saved, or a new one through Stripe), address (physical lots), amount Items with front, back and side photos get a turning 360° view in the gallery |
| `/auctions` | Auctions: Live now / Upcoming / Past results (`?tab=upcoming`, `?tab=past`, `?page=`) |
| `/auction/:id` | One auction (emails link here): header with countdown, then the lot grid with filters and sorting kept in the URL (`q`, `cat`, `type`, `min`, `max`, `no_bids=1`, `sort`, `page`), or the results of an ended auction |
| `/cart` | Full cart page (the cart drawer opens from the header and after adding to cart) |
| `/checkout` | One-page checkout (sign-in required): saved or new address, delivery, Stripe card fields, Apple Pay / Google Pay |
| `/order-success?order=<id>` | Order confirmation (waits for Stripe's confirmation when needed) |
| `/account` | Overview, orders (`?tab=orders`), bids (`?tab=bids`: open lots and finished auctions), wishlist (`?tab=wishlist`, works signed out), addresses, notifications (`?tab=notifications`), profile |
| `/account/orders/:id` | One order: status, tracking, pay or cancel while unpaid, cancellation / return requests, buy again |
| `/blog`, `/blog/:id-title` | Blog: topic chips, search and pages kept in the URL, newest post featured; posts with cover, share links and "Keep reading" (`/news` redirects here) |
| `/faq`, `/contact` | Help centre (questions grouped by topic, with search) and the contact form (topics and store contact details from the API) |
| `/shipping`, `/returns`, `/terms`, `/privacy` | Policy pages: the store's own text from Business settings, or Maxxparcel starter copy (src/data/policies.ts) until it is written |
| `/newsletter/confirm/:token`, `/newsletter/preferences/:token`, `/newsletter/unsubscribe/:token`, `/email/unsubscribe/:token` | Pages for the links in newsletter and campaign emails |
| `/login`, `/signup`, `/forgot-password`, `/verify-link/:token` | Customer accounts and the links in account emails |
| `/admin/login`, `/admin/forgot-password` | Staff sign-in (customers are refused) and password reset |
| `/admin` | Dashboard: sales, orders, average order and profit against the previous period, sales chart, physical vs services, what needs attention, recent orders, best sellers, live auctions, low stock, system alerts (`?range=today\|7d\|30d` or `?range=custom&from=&to=`) |
| `/admin/analytics` | Sales by type and category, auction results, promo codes and newsletter growth over a date range; Excel export |
| `/admin/activity` | Activity log: filters, last-24-hours tiles, a drawer with what changed, history of one record (`?target_type=order&target_id=5`), full CSV |
| `/admin/client-errors` | Browser errors grouped with counts, release, page and browser; stack trace; mark fixed or ignore |
| `/admin/settings` | Settings tabs (`?tab=store\|checkout\|shipping\|returns\|email\|auctions\|homepage`): store details, logo and favicon, checkout charges, labels and parcel sizes, returns, email sender and test email, auto auctions and coin spin, homepage hero and categories |
| `/admin`, `/admin/profile`, `/admin/tags`, `/admin/*` | Admin shell (sidebar per role, search, notifications), profile (photo, password, alert emails), tags; unknown admin paths show "Page not found" |
| `/admin/products`, `/admin/products/new`, `/admin/products/:id` | Product list (filters, inline price and stock, bulk changes, export) and the product editor |
| `/admin/categories` | Category tree: drag to reorder, sub-categories, icons, images, SEO; deleting one moves its products |
| `/admin/auctions`, `/admin/auctions/new`, `/admin/auctions/:id` | Auctions by stage (start / end now, duplicate, delete) and the auction editor (schedule in store time, bid steps, lots with starting bid and reserve) |
| `/admin/auctions/:id/results` | Results and settlement: winners, charges and fall-throughs, orders, failures, unsold lots back to sale |
| `/admin/live`, `/admin/bids` | Live sessions (refreshes every 10 s) and the bidding history |
| `/admin/orders`, `/admin/orders/:id` | Orders (filters, bulk status, export) and one order: status, refunds, staff notes, timeline, shipping label |
| `/admin/shipping-labels` | Batch labels for paid physical orders and one merged 4x6 PDF |
| `/admin/requests` | Returns & cancellations by stage (`?tab=`, `?open=<id>` opens one) and returned products |
| `/admin/promo-codes` | Promo codes: percent, minimum order, dates, use limit |
| `/admin/customers`, `/admin/customers/:id` | Customers (orders, spend, newsletter, account state) and one customer: orders, bids, addresses, activity; deactivate, unlock, resend emails |
| `/admin/staff` | Staff: invite by email with a role, edit, resend invite, deactivate, remove |
| `/admin/roles`, `/admin/roles/new`, `/admin/roles/:id` | Roles and the permission matrix grouped like the sidebar; duplicate, delete; Super is locked |
| `/admin/blog`, `/admin/blog/new`, `/admin/blog/:id` | Blog posts (drafts, scheduled, published), categories, and the post editor with cover, SEO and scheduling |
| `/admin/faqs` | FAQs grouped by category, drag to reorder, show or hide |
| `/admin/embedder`, `/admin/embedder/saved` | Embedder: product images hosted on our server (JPG, PNG, WebP, GIF, HEIC) with copy-ready code, and the Saved HTML tab (preview, edit, copy, send, delete; filter by type and date added) |
| `/admin/embedder/build?images=`, `/admin/embedder/saved/:id` | Product-card builder (order, a link per picture, 11 colours, code editor, preview, full screen) and the saved HTML editor |
| `/admin/inbox` | Contact form messages: reply by email, close, reopen; contact subjects |
| `/admin/pages` | Announcement bar with live preview, and the shipping, returns, terms and privacy pages |
| `/admin/subscribers` | Newsletter subscribers: status, topics, source, consent history, resend confirmation, delete, consent CSV |
| `/admin/notifications` | Every notification and email with live previews (desktop and phone), and the log of notifications sent |
| `/admin/campaigns` | Email campaigns with status, audience and opens / clicks; build the weekly "New this week" digest |
| `/admin/campaigns/new`, `/admin/campaigns/:id/edit` | Campaign editor: details, content with product cards and live preview, test send, audience builder, send or schedule |
| `/admin/campaigns/:id` | Campaign report: delivered, opens, clicks, bounces, unsubscribes and every recipient |
| `/admin/suppressions` | Addresses campaigns skip, and Brevo's blocked list |
| `/admin/email-activity` | Opens, clicks and bounces of every email, delivery health, address lookup and the text message log |

## Trying it out

- **Promo code:** `MAXX10` gives 10% off (created by the backend's `seed_demo_catalog` command; manage codes in the backend admin API).
- **Test card:** with a `pk_test_` key, pay with `4242 4242 4242 4242`, any future expiry date and any CVC. `4000 0025 0000 3155` tests the bank check (3D Secure).
- **Express checkout:** Apple Pay / Google Pay buttons only appear in a browser with a wallet set up, and only for a site on HTTPS (or localhost).
- **Admin:** sign in at `/admin/login` with a staff account (type Employee with a role). Create one locally from the backend shell; there is no demo staff login.
- **Dark mode:** the sun/moon button in the header.
- Star ratings and reviews are commented out for now (no reviews feature yet).
- **Auctions:** the backend's `seed_demo_auctions` command creates a live, an upcoming and an ended auction with bids (bidders `sam@example.com` / `lee@example.com`, password `Maxx!2026pass`). The challenge coin lot has front, back and side photos, so its page shows the 360° view. Bidding itself (the bid dialog) comes in the next prompt; "Place bid" sends signed-out visitors to sign in first.

**SEO:** every public page sets its title, description, preview image and canonical link (`usePageMeta`, src/hooks/use-page-meta.ts). Product pages add Product JSON-LD (no rating fields) and a BreadcrumbList, categories a BreadcrumbList, ItemList and their buying guide, posts BlogPosting, the FAQ FAQPage and the home page Organization and WebSite. Account, cart, checkout, the emailed-link pages and shop searches are `noindex`. The default link preview is `public/og-image.png`. On production the backend sends each page's head, structured data and crawler text with the first load (`script[data-ssr]` blocks, removed when the app starts); see maxxparcel-be/docs/seo.md.

**Announcement bar:** shown above the header when Business settings turn it on (text, optional link, tone brand / night / accent / lavender). Visitors can close it until the text changes.

The theme is saved in `localStorage`. The cart and wishlist are saved in `localStorage` for visitors and on the server for signed-in customers (merged when they sign in); orders, addresses and notifications live on the server.

## Project layout

```
src/
  assets/brand/      logos and brand tokens (source: ../brand)
  components/
    ui/              shadcn/ui components (Button has extra `xl` size and `gradient` variant)
    layout/          header, footer (with newsletter sign-up), announcement bar, search, mobile menu and bottom nav
    content/         blog cards, page hero, pager and RichText (admin HTML cleaned with DOMPurify)
    home/            homepage sections
    auction/         auction and lot cards, status chip and timers, lot grid with filters, bid box and bid history
    shop/            ProductCard, filters, rating, price and other shared shop pieces
    product/         product page sections
    cart/            cart drawer, line items, promo field, express checkout
    checkout/        form fields and the Stripe-style payment element
    admin/           admin building blocks (DataTable, DetailSheet, ConfirmDialog, RichTextEditor, ImageDropzone, PermissionGate), shell/ (sidebar, search, bell) catalogue/ (product editor, category sheet, bulk dialog, inline number, status pill) auctions/ (lots editor, lot picker, bid rule picker, start/end dialogs, stage and bid pills, store time) and orders/ (status pills, shipping label panel)
    theme/           light/dark theme provider and toggle
  data/              mock catalogue and reviews
  stores/            Zustand stores: cart, wishlist, orders, admin sign-in, UI
  lib/               pricing, filters, checkout schema, delivery dates, store settings, category icons; lib/admin/ for the admin API, nav, permissions, react-query and table helpers, catalogue.ts (products and categories API), product-form.ts (editor schema), auctions.ts and auction-lots.ts (auctions API), orders.ts (orders, labels, requests, promo codes API), people.ts (customers, staff, roles API), permission-groups.ts (the role editor's matrix), store-time.ts (US Eastern store time vs the visitor's)
  pages/             one file per route (each is lazy-loaded)
```

Brand colours and fonts live in `src/index.css` (Tailwind `@theme`). The brand pink is `brand-accent`, because shadcn uses `accent` for hover backgrounds. Use the `*-ink` colours (`text-brand-accent-ink`, `text-success-ink`, ...) for small text: they keep 4.5:1 contrast in both themes.

## Payments (Stripe)

Card fields and wallet buttons are Stripe Elements in deferred-intent mode. When the customer pays, the order is placed on the server (which works out every price, the promo discount, shipping and tax and holds the stock), the server opens a PaymentIntent for the order's total, and the browser confirms it. The order is marked paid by the backend's Stripe webhook, never by the browser. Code: `src/lib/checkout.ts`, `src/pages/CheckoutPage.tsx`, `src/components/cart/ExpressCheckout.tsx`, `src/pages/OrderDetailPage.tsx` (pay a waiting order).

Only the publishable key goes in this app (`VITE_STRIPE_PUBLISHABLE_KEY`); the secret key and webhook secret belong in the backend's `.env`.

## Error reporting
Warnings and errors from browsers go to the backend (`misc/v1/client-logs/`) and show under Client errors in the admin; see src/lib/logger.ts. The release is `<package version>+<git commit>` unless VITE_APP_VERSION is set. `npm run dev` only logs to the console unless VITE_LOG_TO_SERVER=true.

## Deploying
Live at https://maxxparcel.com, built and served by nginx on the AWS server it shares with the API (`/home/projects/maxxparcel-fe`). Every push to main runs `.github/workflows/deploy.yml`: lint, type check and build on GitHub, then `deploy/deploy.sh` on the server builds into `dist-next` with the server's `.env.production.local` (`VITE_API_URL`, `VITE_SITE_URL` for canonical links, robots.txt and sitemap.xml, `VITE_STRIPE_PUBLISHABLE_KEY`) and swaps it in only when it built and passes a health check. The previous build stays in `dist-prev` (rollback: `mv dist dist-bad && mv dist-prev dist`). Docs-only pushes skip the deploy; Actions → Run workflow deploys by hand. For Apple Pay, Stripe's `apple-developer-merchantid-domain-association` file goes in `public/.well-known/`. Server, DNS and launch day: the backend's docs/deploy.md. `vercel.json` stays in case the storefront ever moves to Vercel.
