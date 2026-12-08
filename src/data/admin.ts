import { products } from "@/data/products"
import type { Product } from "@/data/types"
import type { CartItem } from "@/stores/cart"
import type { Order, OrderStatus } from "@/stores/orders"
import { computeTotals } from "@/lib/pricing"
import { roundMoney } from "@/lib/format"

/** Seeded random numbers so the mock admin data is the same on every load. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rand = mulberry32(20261208)
const pick = <T,>(list: readonly T[]) => list[Math.floor(rand() * list.length)]
const between = (min: number, max: number) => Math.floor(min + rand() * (max - min + 1))

export type Customer = {
  id: string
  name: string
  email: string
  city: string
  country: string
  joined: string
  orders: number
  spent: number
}

const FIRST = ["Olivia", "Liam", "Emma", "Noah", "Ava", "Elijah", "Sophia", "Lucas", "Mia", "Mason", "Isabella", "Ethan", "Amara", "Kenji", "Priya", "Mateo", "Zara", "Omar", "Chloe", "Diego", "Hana", "Leo", "Nina", "Samuel"]
const LAST = ["Johnson", "Garcia", "Chen", "Patel", "Smith", "Nguyen", "Kim", "Okafor", "Silva", "Müller", "Rossi", "Khan", "Brown", "Lopez", "Tanaka", "Ali", "Dubois", "Novak", "Wilson", "Haddad", "Clark", "Ivanova", "Reyes", "Moore"]
const PLACES: [string, string][] = [
  ["Austin", "US"], ["Seattle", "US"], ["Brooklyn", "US"], ["Chicago", "US"], ["Denver", "US"], ["Miami", "US"],
  ["Toronto", "CA"], ["Vancouver", "CA"], ["London", "GB"], ["Manchester", "GB"], ["Berlin", "DE"], ["Sydney", "AU"],
]

const today = new Date()
today.setHours(12, 0, 0, 0)
const daysAgo = (n: number) => {
  const d = new Date(today)
  d.setDate(d.getDate() - n)
  return d
}

export const customers: Customer[] = FIRST.map((first, i) => {
  const last = LAST[i]
  const [city, country] = pick(PLACES)
  return {
    id: `c-${i + 1}`,
    name: `${first} ${last}`,
    email: `${first}.${last}`.toLowerCase().replace(/ü/g, "u") + "@example.com",
    city,
    country,
    joined: daysAgo(between(20, 420)).toISOString(),
    orders: 0,
    spent: 0,
  }
})

function toItem(p: Product, quantity: number): CartItem {
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    image: p.images[0],
    price: p.price,
    compareAtPrice: p.compareAtPrice,
    type: p.type,
    stock: p.stock,
    deliveryTime: p.deliveryTime,
    quantity,
  }
}

function statusFor(hasPhysical: boolean, ageDays: number): OrderStatus {
  if (hasPhysical) return ageDays < 2 ? "processing" : ageDays < 6 ? "shipped" : "delivered"
  return ageDays < 14 ? "in-progress" : "completed"
}

/** 40 mock orders over the last 45 days, newest first. */
export const mockOrders: Order[] = Array.from({ length: 40 }, (_, i) => {
  const customer = pick(customers)
  const ageDays = Math.floor((i / 40) * 45) + between(0, 1)
  const created = daysAgo(ageDays)
  created.setHours(between(8, 22), between(0, 59))
  const lineCount = rand() < 0.6 ? 1 : rand() < 0.75 ? 2 : 3
  const chosen = new Map<string, CartItem>()
  while (chosen.size < lineCount) {
    const p = pick(products)
    chosen.set(p.id, toItem(p, p.type === "physical" && p.price < 200 ? between(1, 2) : 1))
  }
  const items = [...chosen.values()]
  const promoCode = rand() < 0.2 ? "MAXX10" : null
  const method = rand() < 0.25 ? "express" : "standard"
  const totals = computeTotals(items, promoCode, method)
  customer.orders += 1
  customer.spent = roundMoney(customer.spent + totals.total)
  const [first, ...rest] = customer.name.split(" ")
  return {
    id: `mock-${i + 1}`,
    number: `MXP-${String(482000 + 40 - i).padStart(6, "0")}`,
    createdAt: created.toISOString(),
    email: customer.email,
    items,
    totals,
    promoCode,
    shippingMethod: totals.hasPhysical ? method : null,
    address: totals.hasPhysical
      ? { firstName: first, lastName: rest.join(" "), line1: `${between(10, 999)} ${pick(["Oak", "Maple", "Market", "Main", "Cedar", "Lake"])} Street`, city: customer.city, region: "", postalCode: String(between(10000, 99999)), country: customer.country }
      : null,
    paymentLabel: pick(["Card ending in 4242", "Apple Pay", "Google Pay", "Link", "Card ending in 5100"]),
    status: statusFor(totals.hasPhysical, ageDays),
  }
})

export const customerName = (email: string) => customers.find((c) => c.email === email)?.name ?? email.split("@")[0]

export type DayStat = { date: string; label: string; revenue: number; orders: number; visitors: number }

const dayLabel = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" })

/** Daily revenue, orders and visitors for the last `days` days, ending today (offset shifts the window back). */
function series(days: number, offset: number, growth: number): DayStat[] {
  const r = mulberry32(7 + offset)
  return Array.from({ length: days }, (_, i) => {
    const d = daysAgo(offset + days - 1 - i)
    const weekend = d.getDay() === 0 || d.getDay() === 6
    const trend = 1 + (i / days) * growth
    const visitors = Math.round((1300 + r() * 700) * trend * (weekend ? 1.25 : 1))
    const orders = Math.round(visitors * (0.022 + r() * 0.012))
    const revenue = roundMoney(orders * (180 + r() * 140))
    return { date: d.toISOString().slice(0, 10), label: dayLabel.format(d), revenue, orders, visitors }
  })
}

export const salesLast30 = series(30, 0, 0.35)
export const salesPrev30 = series(30, 30, 0.1)

export function summarize(list: DayStat[]) {
  const revenue = roundMoney(list.reduce((s, d) => s + d.revenue, 0))
  const orders = list.reduce((s, d) => s + d.orders, 0)
  const visitors = list.reduce((s, d) => s + d.visitors, 0)
  return { revenue, orders, visitors, aov: orders ? roundMoney(revenue / orders) : 0, conversion: visitors ? orders / visitors : 0 }
}
