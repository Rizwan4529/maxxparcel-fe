# Prompt 2: Mock data and cart state

```
Add mock data and state to Maxxparcel. Create src/data with 6 categories (GPUs, CPUs, Peripherals, Laptops, Web Development, Design Services) and about 24 products. Each product has id, slug, title, short and long description, price, compareAtPrice (optional, for sales), images (use realistic Unsplash URLs), category, type ("physical" or "service"), rating, reviewCount, stock (physical only), deliveryTime (services, e.g. "7 days"), badges (e.g. "Best Seller", "Hot Deal") and specs (key/value list).

Create a cart store with Zustand and localStorage persistence that supports add, remove, update quantity, clear, subtotal, item count, and a hasPhysicalItems flag (services skip shipping). Add a wishlist store the same way. Show a toast on every add to cart with an "View cart" action.
```
