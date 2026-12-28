import type { Attention } from "@/lib/admin/api"
import { nextStepIndex, type Guide } from "@/lib/admin/guides"
import type { NextStep } from "@/lib/admin/next-step"

/**
 * Everything the Listen button says, as short sentences in plain words. No React in here, so the mobile app can say
 * exactly the same. A sentence is also what pausing remembers and what lights up on the screen while it's read.
 */

/** What each page is for and how to use it, by the item's path in lib/admin/nav.ts */
export const PAGE_TALK: Record<string, string[]> = {
  "": ["This is Home.", "At the top you see what's waiting for you.", "Below it is one big button for each job. Press the job you want to do."],
  dashboard: ["This is your sales page.", "Choose the days at the top. The numbers below are for those days, compared with the days before."],
  analytics: ["This page has the detailed reports: auctions, discount codes and the newsletter.", "Choose the dates at the top."],
  products: ["These are your products.", "Type in the search box to find one.", "Press the price or the stock number to change it. Press the product to change everything else.", "Add product makes a new one."],
  coins: ["These are your coins.", "The buttons at the top show the coins for sale, in an auction, waiting for one, or sold.", "Press Add to auction to put a coin in an auction. Press the coin to change its details.", "Add coin makes a new one."],
  categories: ["These are the categories shoppers browse by.", "Press one to change its name, picture or place in the menu."],
  tags: ["Tags are small labels on products, like New or Best seller."],
  auctions: ["These are your auctions.", "The buttons at the top show drafts, scheduled, live or ended ones.", "Press an auction to open it. New auction starts one."],
  live: ["Here you can follow the auction that's running now: every product, its highest bid and who is leading.", "It updates by itself."],
  bids: ["This is every bid that was made.", "Search for a customer or a product to see only theirs."],
  orders: ["These are your orders.", "To do means it's paid and waiting for you.", "Press an order to open it. The box at the top tells you what to do next."],
  requests: ["Here are the customers who want to cancel an order or send something back.", "Press one to read why, then approve it or decline it.", "Nothing is refunded until you press the button and confirm."],
  "shipping-labels": ["These are the shipping labels you bought.", "You can open one again to print it. New labels are bought on the order's own page."],
  "promo-codes": ["These are your discount codes.", "Customers type a code when they pay and get the percentage off.", "Press New code to make one. You can turn a code off at any time."],
  customers: ["These are the people with an account in your store.", "Press one to see their orders and how much they spent."],
  subscribers: ["These people signed up for your newsletter."],
  campaigns: ["Campaigns are emails you send to many people at once.", "Nothing is sent until you press send and confirm."],
  suppressions: ["These email addresses don't get your newsletters any more, because they unsubscribed or the address doesn't work."],
  "email-activity": ["This shows which emails were delivered, opened or bounced."],
  notifications: ["These are the messages customers see behind the bell in the store."],
  blog: ["These are your blog posts.", "A draft is only visible to you until you publish it."],
  faqs: ["These are the questions and answers on your help page."],
  embedder: ["Here you make small boxes with your products that other websites can show."],
  inbox: ["These are the messages people sent from the contact page.", "Press one to read it. Type your answer under it and press Send. They get it by email."],
  pages: ["Here you change the message at the top of the store, and your policy pages.", "Turn the message on, type it, and press Save announcement."],
  staff: ["These are the people who can sign in to this admin."],
  roles: ["A role decides what a staff member can see and change."],
  activity: ["This is the list of everything that was changed, when, and by whom."],
  "client-errors": ["These are problems visitors' browsers reported. Your developer uses this page."],
  settings: ["These are the store's settings: its details, delivery fees, tax and shipping.", "Changes here affect the whole store, so change only what you're sure about."],
}

const OWN_PAGE = ["This is your own profile.", "You can change your name, photo and password here."]
const PRODUCT_FORM = ["This is the product form.", "Add photos, then type the name, category, price and how many you have.", "Everything else is under More options, and you can leave it alone.", "Press Save when you're done."]
const COIN_FORM = ["This is the coin form.", "Add the front and back photos, then type the title and the price.", "Choose Buy It Now or Auction.", "A template fills in the details of a common coin for you.", "Press Save when you're done."]
const AUCTION_FORM = ["This is the auction form.", "Give it a name, choose when it starts and ends, and add products.", "Leave it on Schedule it, and it goes live by itself."]

/** The words for an address in the admin: /admin/orders, /admin/products/new… */
export function pageTalk(pathname: string): string[] {
  const [page = "", record] = pathname.replace(/^\/admin\/?/, "").split("/")
  if (page === "profile") return OWN_PAGE
  if (page === "products" && record) return PRODUCT_FORM
  if (page === "coins" && record) return COIN_FORM
  if (page === "auctions" && record) return AUCTION_FORM
  // An open order says what it is by itself (its page adds that)
  if (page === "orders" && record) return ["This is one order.", "The box at the top tells you what to do next."]
  if (page === "customers" && record) return ["This is one customer, with their orders, bids and details."]
  return PAGE_TALK[page] ?? ["This page has no description yet."]
}

const n = (value: number, one: string, many: string) => `${value} ${value === 1 ? one : many}`

type Waiting = { key: keyof Attention; say: (count: number) => string; how: string; to: string; go: string }

/** What can be waiting, most urgent first: a customer who wants to cancel comes before the parcels */
const WAITING: Waiting[] = [
  { key: "requests_open", say: (c) => `${n(c, "customer wants", "customers want")} to cancel or return something.`, how: "Read why, then approve or decline it.", to: "/admin/requests", go: "Open the requests" },
  { key: "orders_to_ship", say: (c) => `You have ${n(c, "order", "orders")} to ship.`, how: "Open the oldest one and follow the box at the top.", to: "/admin/orders?status=Processing&contents=shippable", go: "Open the orders" },
  { key: "services_to_start", say: (c) => `You have ${n(c, "service", "services")} to start.`, how: "Open it to see what the customer needs.", to: "/admin/orders?status=Processing&contents=services", go: "Open the services" },
  { key: "contact_new", say: (c) => `${n(c, "customer message is", "customer messages are")} waiting for an answer.`, how: "Read it and type your answer.", to: "/admin/inbox", go: "Open the messages" },
  { key: "out_of_stock", say: (c) => `${n(c, "product is", "products are")} sold out.`, how: "If you have more, change the stock number.", to: "/admin/products?stock_level=out", go: "Open the products" },
]

export type Talk = { sentences: string[]; /** A button to the place it's about */ link?: { to: string; label: string } }

/** "What should I do next?" when no order is open */
export function nextTalk(attention: Attention): Talk {
  const waiting = WAITING.filter((w) => attention[w.key])
  if (!waiting.length) return { sentences: ["Nothing is waiting for you right now.", "Good time to add a product or look at your sales."] }
  const [first, ...rest] = waiting
  return {
    sentences: ["Start with this.", first.say(attention[first.key]!), first.how, ...(rest.length ? ["After that:", ...rest.map((w) => w.say(attention[w.key]!))] : [])],
    link: { to: first.to, label: first.go },
  }
}

/** "What should I do next?" on an order: the same words as its Next step box */
export const orderNextTalk = (step: NextStep): string[] => [step.text, step.note, step.action && `Press the button: ${step.action.label}.`].filter((s): s is string => Boolean(s))

export type TodayNumbers = { orders: number; revenue?: string; newCustomers: number }

/** "What's new today?" */
export function newsTalk(today: TodayNumbers | undefined, attention: Attention | undefined): Talk {
  const sentences: string[] = []
  if (today) {
    sentences.push(today.orders ? `Today you got ${n(today.orders, "paid order", "paid orders")}${today.revenue ? `, worth ${today.revenue}` : ""}.` : "No paid orders yet today.")
    if (today.newCustomers) sentences.push(`${n(today.newCustomers, "new customer", "new customers")} signed up.`)
  }
  const waiting = WAITING.filter((w) => attention?.[w.key])
  if (attention) sentences.push(...(waiting.length ? waiting.map((w) => w.say(attention[w.key]!)) : ["Nothing is waiting for you."]))
  return { sentences, link: waiting[0] && { to: waiting[0].to, label: waiting[0].go } }
}

/** The guides that belong to a page */
const PAGE_GUIDES: Record<string, string[]> = {
  products: ["add-product", "change-price"],
  coins: ["add-coin"],
  orders: ["ship-order", "refund-order"],
  requests: ["decide-return"],
  auctions: ["start-auction"],
  inbox: ["answer-message"],
  "promo-codes": ["discount-code"],
  pages: ["announcement"],
  dashboard: ["see-sales"],
}

export const guideIdsFor = (path: string) => PAGE_GUIDES[path] ?? []

/** "Teach me…": the guide's steps read as a list. Of steps for different cases, the usual one is read. */
export function guideTalk(guide: Guide): string[] {
  const seen = new Set(guide.steps.map((s) => s.target))
  const sentences = [`${guide.title}. Here is how.`]
  for (let i = 0; i < guide.steps.length; i = nextStepIndex(guide, i, seen)) {
    const { title, text } = guide.steps[i]
    sentences.push(`Step ${sentences.length}. ${title.replace(/…/g, "")}${/[.?!]$/.test(title) ? "" : "."} ${text}`)
  }
  return [...sentences, guide.done.text]
}
