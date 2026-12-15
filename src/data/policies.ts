import { STORE } from "@/lib/store-config"
import { formatPrice } from "@/lib/format"

/**
 * Starter copy for the policy pages, shown until the store writes its own in the admin
 * (Business settings: page_returns, page_shipping, page_terms, page_privacy).
 */

export type PolicyKind = "returns" | "shipping" | "terms" | "privacy"

export type PolicyFacts = {
  returnDays: number
  shipBackDays?: number
  handlingFee?: number
  supportEmail: string
}

const money = (n: number) => formatPrice(n)

function returns(f: PolicyFacts) {
  const fee = f.handlingFee && f.handlingFee > 0 ? money(f.handlingFee) : null
  return `
<p>We want you to be happy with every order. If something isn't right, you can ask for a return from your account within <strong>${f.returnDays} days of delivery</strong>.</p>
<h2>What you can return</h2>
<ul>
  <li>Physical products (PC parts, laptops, peripherals) in their original condition and packaging, with all accessories.</li>
  <li>Items that arrived damaged, faulty, not as described, or that weren't what you ordered.</li>
</ul>
<p>Web development, design and other digital services can't be returned once work has started. If you change your mind before we begin, you can cancel the order from your account.</p>
<h2>How to start a return</h2>
<ol>
  <li>Sign in and open the order under <a href="/account">Your account</a>.</li>
  <li>Choose <strong>Request a return</strong>, pick a reason and tell us what happened. For damaged or faulty items, add a few photos.</li>
  <li>We review every request, usually within one business day, and email you the return address.</li>
  <li>Send the item back${f.shipBackDays ? ` within ${f.shipBackDays} days` : ""} and add the tracking number to your request.</li>
</ol>
<h2>Refunds</h2>
<p>Once the item reaches us and passes inspection, we refund your original payment method. Your bank may take 5 to 10 business days to show it.</p>
<ul>
  <li><strong>Our mistake</strong> (damaged, faulty, wrong or not as described): you get a full refund, and we pay back your return postage.</li>
  <li><strong>Change of mind</strong>: we refund the product price${fee ? ` minus a ${fee} handling fee` : ""}. The original shipping charge and return postage aren't refunded.</li>
</ul>
<h2>Cancelling an order</h2>
<p>You can ask to cancel an order from your account until it ships. Paid orders that are cancelled are refunded in full.</p>
<h2>Questions</h2>
<p>Email <a href="mailto:${f.supportEmail}">${f.supportEmail}</a> or use our <a href="/contact">contact form</a> and we'll help.</p>`
}

function shipping(f: PolicyFacts) {
  const free = Number.isFinite(STORE.freeShippingThreshold)
    ? `Standard delivery is <strong>free on orders over ${money(STORE.freeShippingThreshold)}</strong>, and ${money(STORE.standardShipping)} below that.`
    : `Standard delivery costs ${money(STORE.standardShipping)}.`
  return `
<p>Every hardware order is packed with care and sent with tracking. Here's what to expect.</p>
<h2>Delivery options and costs</h2>
<ul>
  <li><strong>Standard delivery</strong>, usually 3 to 5 business days. ${free}</li>
  <li><strong>Express delivery</strong>, usually 1 to 2 business days, for ${money(STORE.expressShipping)}.</li>
</ul>
<p>The exact charge for your order is shown in the cart and at checkout before you pay.</p>
<h2>When your order ships</h2>
<p>Orders placed before ${STORE.dispatchCutoffHour > 12 ? `${STORE.dispatchCutoffHour - 12}pm` : `${STORE.dispatchCutoffHour}am`} on a business day usually leave our warehouse the same day. Later orders ship the next business day.</p>
<h2>Tracking</h2>
<p>As soon as your parcel ships we email you the tracking number, and you can follow it from the order page in <a href="/account">your account</a>.</p>
<h2>Services and digital items</h2>
<p>Web development and design services aren't shipped. Our studio contacts you after checkout to get started, and you can follow progress from your account.</p>
<h2>Damaged or missing parcels</h2>
<p>If your parcel arrives damaged or doesn't arrive, tell us within ${f.returnDays} days of the expected delivery date. Email <a href="mailto:${f.supportEmail}">${f.supportEmail}</a> or see our <a href="/returns">returns policy</a>.</p>`
}

function terms(f: PolicyFacts) {
  return `
<p>These terms apply when you use the Maxxparcel website, create an account, bid in an auction or place an order. By using the site you agree to them.</p>
<h2>Your account</h2>
<p>Keep your sign-in details private. You're responsible for activity on your account. Tell us straight away if you think someone else has used it.</p>
<h2>Prices and payment</h2>
<p>Prices are shown in ${STORE.currency}. We take payment securely through Stripe when you place an order. If a price is shown incorrectly, we'll contact you before the order is processed and you can cancel for a full refund.</p>
<h2>Orders</h2>
<p>Your order is accepted when we email the order confirmation. We may cancel an order if an item is out of stock or we can't verify the payment, and we'll refund anything you've paid.</p>
<h2>Auctions</h2>
<p>A bid is a promise to buy at that price if you win. When an auction ends, the highest bidder wins and is charged for the item. We may cancel bids that look fraudulent.</p>
<h2>Services</h2>
<p>For web development and design services, we agree the scope with you after checkout. Work starts once you confirm it, and the delivery time shown on the service is an estimate.</p>
<h2>Returns</h2>
<p>Returns and refunds follow our <a href="/returns">returns policy</a>.</p>
<h2>Liability</h2>
<p>We aren't liable for losses we couldn't reasonably foresee. Nothing in these terms limits rights you have under consumer law.</p>
<h2>Changes and contact</h2>
<p>We may update these terms from time to time. The version on this page applies to new orders. Questions? Email <a href="mailto:${f.supportEmail}">${f.supportEmail}</a>.</p>`
}

function privacy(f: PolicyFacts) {
  return `
<p>This policy explains what personal information Maxxparcel collects, why, and the choices you have.</p>
<h2>What we collect</h2>
<ul>
  <li><strong>Account details</strong>: your name, email address, phone number and password.</li>
  <li><strong>Order details</strong>: delivery addresses, the items you buy and your order history.</li>
  <li><strong>Payment</strong>: card payments are handled by Stripe. We never see or store your full card number.</li>
  <li><strong>Messages</strong>: what you send us through the contact form or about an order.</li>
  <li><strong>Usage</strong>: basic technical information such as your browser and pages visited, to keep the site working and secure.</li>
</ul>
<h2>How we use it</h2>
<ul>
  <li>To process and deliver your orders and handle returns.</li>
  <li>To send order updates, and marketing emails only if you've opted in.</li>
  <li>To answer your questions and prevent fraud.</li>
</ul>
<h2>Who we share it with</h2>
<p>Only the services that help us run the store: payment processing, delivery carriers and email delivery. We don't sell your personal information.</p>
<h2>Emails and your choices</h2>
<p>Every marketing email has an unsubscribe link and a link to manage your preferences. You can also change your newsletter and text message settings from <a href="/account?tab=profile">your profile</a>.</p>
<h2>Keeping your data</h2>
<p>We keep order records for as long as the law requires, and the rest for as long as your account is open.</p>
<h2>Your rights</h2>
<p>You can ask to see, correct or delete your personal information. Email <a href="mailto:${f.supportEmail}">${f.supportEmail}</a> and we'll respond within 30 days.</p>`
}

export const POLICY_PAGES: Record<PolicyKind, { title: string; eyebrow: string; description: string; build: (f: PolicyFacts) => string }> = {
  returns: {
    title: "Returns and refunds",
    eyebrow: "Policies",
    description: "How to return an item, what's refunded and how long it takes.",
    build: returns,
  },
  shipping: {
    title: "Shipping and delivery",
    eyebrow: "Policies",
    description: "Delivery options, costs, dispatch times and tracking.",
    build: shipping,
  },
  terms: {
    title: "Terms of service",
    eyebrow: "Legal",
    description: "The terms for using Maxxparcel, placing orders and bidding in auctions.",
    build: terms,
  },
  privacy: {
    title: "Privacy policy",
    eyebrow: "Legal",
    description: "What personal information we collect, how we use it and your choices.",
    build: privacy,
  },
}
