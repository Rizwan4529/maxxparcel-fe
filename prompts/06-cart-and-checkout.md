# Prompt 6: Cart and checkout

```
Build the Maxxparcel cart and checkout so buying takes as few taps as possible.

Cart: a slide-out cart drawer (Sheet) opened from the header icon and after add-to-cart, plus a full /cart page. Show line items with quantity steppers and remove, a promo code field (mock code MAXX10 gives 10% off), a free-shipping progress bar ("You're $25 away from free shipping"), the order summary, and a big "Checkout" button. Add an "Express checkout" row with mock Apple Pay, Google Pay and Link buttons.

Checkout at /checkout: one single page, no multi-step wizard. Sections: contact (email), shipping address (only shown if hasPhysicalItems, with autocomplete-friendly fields), shipping method radio cards, and a payment section styled like Stripe's Payment Element (mock card fields, plus the express buttons at the top). Keep an order summary on the right (collapsible at the top on mobile). Validate with react-hook-form and zod with inline errors. The "Pay $X" button shows a loading state, then goes to /order-success, which shows a confetti animation, an order number, a summary and "Continue shopping". Add a comment where the real Stripe Checkout call will go later.
```
