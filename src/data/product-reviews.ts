import type { CategorySlug, Product } from "@/data/types"

export type ProductReview = {
  id: string
  author: string
  rating: number
  title: string
  body: string
  date: string
  helpful: number
  verified: boolean
}

type Template = Omit<ProductReview, "id" | "author" | "date" | "helpful" | "verified">

const templates: Record<CategorySlug, Template[]> = {
  gpus: [
    { rating: 5, title: "Huge upgrade, runs cool and quiet", body: "Went from a three-generation-old card and the difference is unreal. Temps stay in the low 60s under load and I can barely hear the fans." },
    { rating: 5, title: "Perfect for 1440p high refresh", body: "Every game I play sits well above 144 fps with settings maxed. Installation was simple and the drivers picked it up straight away." },
    { rating: 4, title: "Great card, check your case size", body: "Performance is excellent. It's a long card though, so measure your case first. I had to move a front fan to fit it." },
    { rating: 5, title: "Arrived fast and well packed", body: "Ordered on Monday, installed on Wednesday. The box was padded properly and the card was in perfect condition." },
  ],
  cpus: [
    { rating: 5, title: "Fastest chip I've owned", body: "Frame times are much smoother in CPU-heavy games, and compile times at work dropped noticeably. Easy drop-in upgrade." },
    { rating: 5, title: "Runs cooler than expected", body: "Paired it with a mid-range air cooler and it never throttles. Great efficiency for the performance." },
    { rating: 4, title: "Update your BIOS first", body: "Excellent CPU, but my board needed a BIOS update before it would post. Support chat walked me through it in five minutes." },
    { rating: 5, title: "Great value at this price", body: "Caught it on sale and it was a no-brainer. Handles streaming and gaming at the same time without breaking a sweat." },
  ],
  peripherals: [
    { rating: 5, title: "Use it every single day", body: "Build quality feels premium and it has held up perfectly after months of daily use. Would buy again." },
    { rating: 4, title: "Excellent, with one small gripe", body: "Works great and the battery lasts forever. The companion software is a bit clunky, but you only need it once." },
    { rating: 5, title: "Worth every penny", body: "I was on the fence about the price, but it's a clear step up from what I had before. Very happy." },
    { rating: 5, title: "Fast shipping, great product", body: "Arrived in two days and works exactly as described. Setup took about a minute." },
  ],
  laptops: [
    { rating: 5, title: "Battery life is incredible", body: "I get through a full workday with charge to spare. The screen is gorgeous and it never gets loud." },
    { rating: 5, title: "Fast, light and well built", body: "Feels solid, boots instantly and handles everything I throw at it, including photo editing." },
    { rating: 4, title: "Great laptop, buy enough storage", body: "Love it overall. In hindsight I'd go for more storage, since you can't upgrade it later." },
    { rating: 5, title: "Smooth buying experience", body: "Checkout was quick, delivery was tracked the whole way and the laptop arrived a day early." },
  ],
  "web-development": [
    { rating: 5, title: "Launched ahead of schedule", body: "Clear communication from day one. They asked the right questions, shared progress every few days and delivered early." },
    { rating: 5, title: "Our conversions went up", body: "The new site is fast and looks great on phones. We're getting noticeably more enquiries than with the old one." },
    { rating: 4, title: "Great result, plan your content", body: "Really happy with the site. Have your text and photos ready before kickoff, it makes everything faster." },
    { rating: 5, title: "Felt like having an in-house team", body: "They understood our business quickly and suggested improvements we hadn't thought of. Highly recommend." },
  ],
  "design-services": [
    { rating: 5, title: "Exactly the look we wanted", body: "The concepts were all strong and very different from each other. Revisions were quick and thoughtful." },
    { rating: 5, title: "Professional and easy to work with", body: "Clear brief, quick turnaround and all the files we needed in the right formats." },
    { rating: 4, title: "Great design, one more round needed", body: "Took us one extra revision to get the colours right, but the final result looks fantastic." },
    { rating: 5, title: "Our brand finally looks premium", body: "Customers have commented on the new look. The brand guide makes it easy for the team to stay consistent." },
  ],
}

const authors = ["Jordan P.", "Sam W.", "Alex M.", "Chris D.", "Taylor R.", "Morgan K.", "Riley B.", "Casey L.", "Jamie F.", "Avery H."]

/** Small deterministic hash so each product gets stable mock data. */
function hash(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return Math.abs(h)
}

export function getProductReviews(product: Product): ProductReview[] {
  const h = hash(product.id)
  const base = new Date(product.createdAt)
  const yesterday = new Date()
  yesterday.setDate(yesterday.getDate() - 1)
  // Categories created in the admin have no templates of their own
  const list = templates[product.category] ?? templates[product.type === "service" ? "design-services" : "peripherals"]
  const reviews = list.map((t, i) => {
    const date = new Date(base)
    date.setDate(date.getDate() + 6 + ((h >> i) % 40) + i * 9)
    // Never show a review dated in the future
    if (date > yesterday) {
      date.setTime(yesterday.getTime())
      date.setDate(date.getDate() - i * 3 - ((h >> i) % 3))
    }
    return {
      ...t,
      id: `${product.id}-r${i}`,
      author: authors[(h + i * 3) % authors.length],
      date: date.toISOString().slice(0, 10),
      helpful: ((h >> (i + 2)) % 38) + 2,
      verified: i !== 2,
    }
  })
  return reviews.sort((a, b) => b.date.localeCompare(a.date))
}

/**
 * Star breakdown (5 to 1) whose weighted average matches the product rating
 * and whose counts add up to the review count.
 */
export function getRatingBreakdown(product: Pick<Product, "rating" | "reviewCount">) {
  const r = product.rating
  const gap = 5 - r
  const three = Math.max(0.01, gap * 0.12)
  const two = gap * 0.05
  const one = gap * 0.04
  const top = 1 - three - two - one
  const five = Math.min(top, Math.max(0, r - (3 * three + 2 * two + one) - 4 * top))
  const four = top - five
  const shares = [five, four, three, two, one]
  const counts = shares.map((s) => Math.round(s * product.reviewCount))
  // Put any rounding difference on the 5-star bar
  counts[0] += product.reviewCount - counts.reduce((a, b) => a + b, 0)
  return [5, 4, 3, 2, 1].map((stars, i) => ({ stars, count: counts[i], share: counts[i] / product.reviewCount }))
}

/** "Frequently bought together" pairings by category. */
const pairings: Record<CategorySlug, string[]> = {
  gpus: ["p-ryzen-9800x3d", "p-lg-ultragear-27"],
  cpus: ["p-rx-9070-xt", "p-keychron-k2-pro"],
  peripherals: ["p-logitech-g305", "p-keychron-k2-pro", "p-sony-wh1000xm5"],
  laptops: ["p-sony-wh1000xm5", "p-logitech-g305"],
  "web-development": ["s-logo-brand", "s-website-care"],
  "design-services": ["s-landing-page", "s-social-kit"],
}

export function getBundleIds(product: Product) {
  return (pairings[product.category] ?? []).filter((id) => id !== product.id).slice(0, 2)
}
