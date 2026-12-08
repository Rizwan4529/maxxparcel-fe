# Maxxparcel storefront (frontend)

The web store for Maxxparcel: PC components, laptops and peripherals, plus digital services (web development and design) in one cart and checkout. This is the **frontend only**. Products, orders and the admin run on mock data in the browser; there is no backend or real payment yet.

Built with React 19, Vite, TypeScript, Tailwind CSS v4, shadcn/ui (Radix), React Router, Framer Motion, Zustand, react-hook-form + zod and Recharts.

## Run it

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # type-check and production build into dist/
npm run lint
```

## Pages

| Route | What it is |
|---|---|
| `/` | Homepage: hero with product of the week, trust bar, categories, flash deals, best sellers, services, reviews, newsletter |
| `/shop`, `/shop?q=...` | All products and search results, with filters and sorting kept in the URL |
| `/category/:slug` | One category, same filters |
| `/product/:slug` | Product page: gallery, buy box, tabs, reviews, "frequently bought together", related products |
| `/cart` | Full cart page (the cart drawer opens from the header and after adding to cart) |
| `/checkout` | One-page checkout |
| `/order-success` | Order confirmation |
| `/account` | Order history and wishlist (`?tab=wishlist`) |
| `/admin/login`, `/admin/*` | Mock admin: dashboard, products, categories, orders, customers, settings |

## Trying it out

- **Promo code:** `MAXX10` gives 10% off.
- **Test card:** `4242 4242 4242 4242`, any future expiry date and any CVC. Card numbers are checked with the Luhn algorithm.
- **Express checkout:** the Apple Pay, Google Pay and Link buttons simulate a wallet payment.
- **Admin:** the login form is pre-filled (`admin@maxxparcel.com` / `demo1234`); any valid email and a password of 6+ characters works. Press `N` on the Products page to add a product.
- **Dark mode:** the sun/moon button in the header.

Cart, wishlist, orders, theme and admin settings are saved in `localStorage`. Product and category edits made in the admin apply to the store for the current visit only.

## Project layout

```
src/
  assets/brand/      logos and brand tokens (source: ../brand)
  components/
    ui/              shadcn/ui components (Button has extra `xl` size and `gradient` variant)
    layout/          header, footer, search, mobile menu and bottom nav
    home/            homepage sections
    shop/            ProductCard, filters, rating, price and other shared shop pieces
    product/         product page sections
    cart/            cart drawer, line items, promo field, express checkout
    checkout/        form fields and the Stripe-style payment element
    admin/           product form and image dropzone
    theme/           light/dark theme provider and toggle
  data/              mock catalogue, reviews and admin data
  stores/            Zustand stores: cart, wishlist, orders, admin, UI
  lib/               pricing, filters, checkout schema, delivery dates, store settings
  pages/             one file per route (each is lazy-loaded)
```

Brand colours and fonts live in `src/index.css` (Tailwind `@theme`). The brand pink is `brand-accent`, because shadcn uses `accent` for hover backgrounds. Use the `*-ink` colours (`text-brand-accent-ink`, `text-success-ink`, ...) for small text: they keep 4.5:1 contrast in both themes.

## Connecting Stripe later

Look for `TODO(stripe)` comments:

- `src/pages/CheckoutPage.tsx`: create the Checkout Session or PaymentIntent on your server and confirm the payment.
- `src/components/checkout/PaymentElement.tsx`: replace the mock card fields with Stripe's Payment Element.
- `src/components/cart/ExpressCheckout.tsx`: replace the mock wallet buttons with Stripe's Express Checkout Element.
