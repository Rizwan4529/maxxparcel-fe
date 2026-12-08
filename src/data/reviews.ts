export type StoreReview = {
  id: string
  name: string
  location: string
  rating: number
  title: string
  body: string
  productId: string
  date: string
}

/** Store-level reviews shown on the homepage. */
export const storeReviews: StoreReview[] = [
  {
    id: "r1",
    name: "Daniel R.",
    location: "Austin, TX",
    rating: 5,
    title: "Ordered at 11pm, delivered in two days",
    body: "The RTX 5080 arrived double-boxed and perfectly packed. Price was lower than anywhere else I checked, and checkout took about 30 seconds with Apple Pay.",
    productId: "p-rtx-5080",
    date: "2026-11-21",
  },
  {
    id: "r2",
    name: "Priya S.",
    location: "Toronto, ON",
    rating: 5,
    title: "Our new site paid for itself in a month",
    body: "We bought the Business Website package for our bakery. They kept us updated every few days and launched a day early. Online orders are up a lot.",
    productId: "s-business-website",
    date: "2026-10-30",
  },
  {
    id: "r3",
    name: "Marcus L.",
    location: "Manchester, UK",
    rating: 5,
    title: "Best gaming CPU, best price",
    body: "Swapped my old chip for the 9800X3D and my frame rates jumped right away. The live chat helped me check BIOS compatibility before I ordered.",
    productId: "p-ryzen-9800x3d",
    date: "2026-11-08",
  },
  {
    id: "r4",
    name: "Hannah K.",
    location: "Denver, CO",
    rating: 4,
    title: "Great logo, quick turnaround",
    body: "Three really different concepts, and the revisions were fast. Would have liked one more colour option, but the brand guide is super useful.",
    productId: "s-logo-brand",
    date: "2026-09-17",
  },
  {
    id: "r5",
    name: "Tomás G.",
    location: "Miami, FL",
    rating: 5,
    title: "MacBook plus a website in one order",
    body: "I bought a MacBook Air and a landing page for my consulting business in the same cart. Laptop came first, the page went live five days later.",
    productId: "p-macbook-air-m4",
    date: "2026-11-02",
  },
  {
    id: "r6",
    name: "Aisha N.",
    location: "Seattle, WA",
    rating: 5,
    title: "Returns were painless",
    body: "My first mouse wasn't the right size for my hand. I started a return from my account and had the refund three days later. Easy.",
    productId: "p-logitech-g305",
    date: "2026-10-12",
  },
]

/** Overall store rating used in the hero. */
export const storeRating = { average: 4.8, count: 12460 }
