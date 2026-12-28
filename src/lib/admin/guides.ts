import { G, type GuideTarget } from "@/lib/admin/guide-targets"
import { P } from "@/lib/admin/permissions"
import { hasPermission, type Permissions } from "@/stores/admin-auth"

/**
 * The "Show me how" guides: one per job, in plain words. The player (components/admin/guides) lights up each step's
 * target on the real screen; the PDF guides and the mobile app can use the same steps.
 *
 * Writing a step: `title` is the instruction, `text` one or two short sentences of help. Say "press", which is right
 * for a phone and for a computer. Every guide starts on the Home page, so people learn the way there too.
 */

export type GuideStep = {
  target: GuideTarget
  /** Light up this bigger area around the target, when more than the target matters */
  area?: GuideTarget
  title: string
  text: string
  /**
   * What moves the guide on:
   * "next"  the person presses Next (fields, things to read)
   * "press" the target itself is pressed
   * "gone"  the target leaves the screen (a form that closes once it's saved)
   * RegExp  the address becomes this one (a save or a choice that opens another page)
   */
  on: "next" | "press" | "gone" | RegExp
  /** Not on every screen (a service has no weight): the step is left out when its target isn't there */
  optional?: boolean
  /** Only when this earlier step's target was there, or only when it wasn't */
  onlyIf?: GuideTarget
  unless?: GuideTarget
  /** Shown while the target isn't on the screen */
  missing?: string
}

export type Guide = {
  id: string
  title: string
  /** Extra words that find it in the search */
  words: string
  /** The role needs it to do the job */
  permission: string
  steps: GuideStep[]
  /** The last card */
  done: { title: string; text: string }
}

export const GUIDES: Guide[] = [
  {
    id: "add-product",
    title: "Add a product",
    words: "new item listing photo upload sell create",
    permission: P.createProduct,
    steps: [
      { target: G.homeAddProduct, on: "press", title: "Press “Add a product”", text: "Everything you do often starts here on Home." },
      { target: G.formPhotos, on: "next", title: "Add photos", text: "Take a picture or choose some. The first one is the main photo shoppers see." },
      { target: G.formTitle, on: "next", title: "Type the name", text: "Say what it is, like “Corsair K70 RGB Keyboard”." },
      { target: G.formCategory, on: "next", title: "Choose a category", text: "Pick the closest one. It decides where shoppers find it." },
      { target: G.formDescription, on: "next", title: "Describe it", text: "What it does, its condition and what's in the box. You can leave this empty and come back later." },
      { target: G.formPrice, on: "next", title: "Type the price", text: "In US dollars, just the number." },
      { target: G.formStock, on: "next", optional: true, title: "How many do you have?", text: "The store counts down by itself and shows “sold out” at 0." },
      { target: G.formWeight, on: "next", optional: true, title: "Type the packed weight", text: "In ounces, with the box. 1 pound is 16 ounces. You need it to buy a shipping label." },
      { target: G.formVisible, on: "next", optional: true, title: "Show it or hide it", text: "On: shoppers see it as soon as you save. Off: only you can see it." },
      { target: G.formSave, on: /^\/admin\/products\/?$/, title: "Press “Save product”", text: "If something is missing it turns red. Fix it and press Save again." },
    ],
    done: { title: "Your product is saved", text: "It's now in Products. Press it there any time to change it." },
  },
  {
    id: "add-coin",
    title: "Add a coin",
    words: "new coin auction dollar silver photo upload sell lot create",
    permission: P.createProduct,
    steps: [
      { target: G.homeAddCoin, on: "press", title: "Press “Add a coin”", text: "It opens the coin form." },
      { target: G.formPhotos, on: "next", title: "Add the photos", text: "The front and the back. A photo of the edge is a nice extra. The coin spins from them in the store." },
      { target: G.formTitle, on: "next", title: "Type the name", text: "Start with the year, like “1921 Morgan Silver Dollar”." },
      { target: G.formPrice, on: "next", title: "Type the price", text: "In US dollars, just the number." },
      { target: G.formStock, on: "next", optional: true, title: "How many do you have?", text: "Leave it at 1 for a single coin." },
      { target: G.formSave, on: /^\/admin\/coins\/?$/, title: "Press “Save coin”", text: "If something is missing it turns red. Fix it and press Save again." },
    ],
    done: { title: "Your coin is saved", text: "It's now in Coins. Press “Add to auction” there to put it in an auction." },
  },
  {
    id: "change-price",
    title: "Change a price or stock",
    words: "edit product quantity cost amount restock update",
    permission: P.updateProduct,
    steps: [
      { target: G.homeEditProduct, on: "press", title: "Press “Change a price or stock”", text: "It opens your list of products." },
      { target: G.listSearch, on: "next", title: "Find the product", text: "Type a part of its name, or just scroll down the list." },
      { target: G.productPrice, on: "press", title: "Press the price", text: "To change how many you have, press the stock number next to it instead." },
      { target: G.inlineSave, area: G.inlineEdit, on: "gone", title: "Type the new number, then press Save", text: "The store changes right away.", missing: "Press the price or the stock number first." },
    ],
    done: { title: "That's it", text: "Shoppers see the new number now. You can change the next product the same way." },
  },
  {
    id: "ship-order",
    title: "Ship an order",
    words: "send parcel label postage tracking number deliver package usps",
    permission: P.updateOrder,
    steps: [
      { target: G.homeShip, on: "press", title: "Press “Ship an order”", text: "It shows the paid orders you still have to send." },
      {
        target: G.orderCard,
        on: /^\/admin\/orders\/\d+/,
        title: "Press an order",
        text: "Start with the oldest one.",
        missing: "If the list is empty, you have nothing to ship right now. Come back when an order comes in.",
      },
      { target: G.nextStep, on: "next", title: "Read this box first", text: "On every order it tells you the one thing to do next. If the customer wants to cancel, it says so here." },
      { target: G.addressCheck, on: "next", optional: true, title: "Check the address", text: "Press “Check address”. If a better version comes back, use it." },
      { target: G.labelPackage, on: "next", optional: true, title: "Choose the package", text: "Pick the box you're using and make sure the weight is right." },
      { target: G.getRates, on: "press", optional: true, title: "Press “Get rates”", text: "It asks for today's postage prices. This is free." },
      { target: G.rateList, on: "next", onlyIf: G.getRates, title: "Choose how to send it", text: "The cheapest is marked. Press the one you want.", missing: "Getting the prices. This can take a few seconds. If a message says something is missing, fill it in and press “Get rates” again." },
      { target: G.buyLabel, on: "press", onlyIf: G.getRates, title: "Buy the label", text: "This spends real money. The order becomes shipped and the customer gets the tracking number by email." },
      { target: G.openLabel, on: "next", onlyIf: G.getRates, title: "Open the label and print it", text: "Tape it on the box and hand the parcel over.", missing: "The label shows up here once it's bought. This can take a few seconds." },
      { target: G.trackingNumber, on: "next", unless: G.getRates, title: "Add the tracking number", text: "Buy postage at the post office, press this button and type the number from the receipt.", missing: "This order can't be sent right now. The box at the top says why. Go back and press another order." },
      { target: G.trackingSave, on: "gone", unless: G.getRates, title: "Save it", text: "The order becomes shipped and the customer gets the number by email.", missing: "Press the button to add a tracking number first." },
    ],
    done: { title: "The order is on its way", text: "The box at the top of the order now says so. Nothing more to do." },
  },
  {
    id: "decide-return",
    title: "Answer a return or cancellation",
    words: "request money back approve decline refund customer wants",
    permission: P.updateOrder,
    steps: [
      { target: G.homeRefund, on: "press", title: "Press “Refund or cancel an order”", text: "It asks you one question first." },
      { target: G.refundAsked, on: "press", title: "Press “Yes, show me what they asked”", text: "It opens the requests customers sent from their account.", missing: "Press “Refund or cancel an order” first." },
      { target: G.requestCard, on: "press", title: "Press a request", text: "The ones waiting for you are listed first.", missing: "If the list is empty, nobody is waiting for an answer right now." },
      { target: G.requestFault, on: "next", title: "Whose fault is it?", text: "Read what the customer said above, then choose. The refund amount changes with your choice.", missing: "This one was already decided. Open one that still says it needs a decision." },
      { target: G.requestApprove, on: "next", title: "Say yes…", text: "A cancellation is refunded right away. For a return the customer sends the item back first, and you refund it when it arrives." },
      { target: G.requestDecline, on: "next", title: "…or say no", text: "Type the reason in the box above first. The customer gets it by email." },
    ],
    done: { title: "You know how to decide", text: "Press the button you chose and confirm it. When a return arrives, open it again and press “Received, refund it”." },
  },
  {
    id: "refund-order",
    title: "Cancel and refund an order",
    words: "money back cancel out of stock mistake",
    permission: P.updateOrder,
    steps: [
      { target: G.homeRefund, on: "press", title: "Press “Refund or cancel an order”", text: "It asks you one question first." },
      { target: G.refundSelf, on: "press", title: "Press “No, I want to do it myself”", text: "Use this when the customer didn't ask on the website, for example when they called you.", missing: "Press “Refund or cancel an order” first." },
      { target: G.refundOrders, on: "press", title: "Press “Show the orders”", text: "It lists the paid orders that haven't shipped yet." },
      { target: G.orderCard, on: /^\/admin\/orders\/\d+/, title: "Press the order", text: "You can also search for its number or the customer's email.", missing: "If the list is empty, no paid order is waiting." },
      { target: G.cancelRefund, on: "press", title: "Press “Cancel and refund”", text: "Nothing happens yet. You confirm it on the next screen.", missing: "This order has no “Cancel and refund” button. It isn't paid, or it was already shipped." },
      { target: G.cancelConfirm, on: "gone", title: "Check the amount and confirm", text: "The money goes back to the customer's card and they get an email. This can't be undone." },
    ],
    done: { title: "Good to know", text: "If you confirmed it, the order now says Cancelled. The bank can take a few days to show the money." },
  },
  {
    id: "start-auction",
    title: "Start an auction",
    words: "bid schedule live products date",
    permission: P.createAuction,
    steps: [
      { target: G.homeAuction, on: "press", title: "Press “Start an auction”", text: "It opens a new, empty auction." },
      { target: G.auctionTitle, on: "next", title: "Give it a name", text: "Bidders see it, like “Winter Tech Auction”." },
      { target: G.auctionDates, on: "next", title: "Choose when it starts and ends", text: "The times are US Eastern. Two auctions can't run on the same days." },
      { target: G.auctionAddProducts, on: "press", title: "Press “Add products”", text: "You choose from the products already in your store." },
      { target: G.auctionPick, on: "next", title: "Press the products you want", text: "You can choose more than one. A tick shows it's chosen.", missing: "If nothing is listed, add a product to the store first." },
      { target: G.auctionPickAdd, on: "press", title: "Add them", text: "They go into this auction and leave the normal shop." },
      { target: G.auctionBids, on: "next", title: "Set the starting bid", text: "Bidding begins there. “Lowest price you'll accept” is up to you: under it, the product isn't sold." },
      { target: G.auctionWhen, on: "next", title: "Leave it on “Schedule it”", text: "It then goes live by itself at the start time. A draft stays hidden until you schedule it." },
      { target: G.auctionSave, on: /^\/admin\/auctions\/\d+/, title: "Press “Schedule auction”", text: "If something is missing it turns red. Fix it and press it again." },
    ],
    done: { title: "Your auction is set", text: "Follow it any time under Auctions." },
  },
  {
    id: "answer-message",
    title: "Answer a customer",
    words: "reply email contact question message inbox",
    permission: P.replyContact,
    steps: [
      { target: G.homeMessages, on: "press", title: "Press “Answer a customer”", text: "It opens the messages people sent from the contact page." },
      { target: G.messageRow, on: "press", title: "Press a message", text: "New ones are listed first.", missing: "If the list is empty, there's no new message right now." },
      { target: G.messageReply, on: "next", title: "Type your answer", text: "Write it like an email. They get it at their email address." },
      { target: G.messageSend, on: "press", title: "Send it", text: "Your answer goes out by email right away." },
    ],
    done: { title: "Answered", text: "You find the message later under “Replied”." },
  },
  {
    id: "discount-code",
    title: "Make a discount code",
    words: "promo coupon sale percent off voucher",
    permission: P.createPromo,
    steps: [
      { target: G.homeDiscount, on: "press", title: "Press “Make a discount code”", text: "It shows the codes you already have." },
      { target: G.discountNew, on: "press", title: "Press “New code”", text: "It opens an empty form." },
      { target: G.discountCode, on: "next", title: "Make up a code", text: "Short and easy to type, like SAVE10. Customers type it when they pay." },
      { target: G.discountPercent, on: "next", title: "How much off?", text: "10 means 10% off the items." },
      { target: G.discountLimits, on: "next", title: "When does it work?", text: "Leave both empty if it should work right away and never end." },
      { target: G.discountSave, on: "gone", title: "Press “Create code”", text: "If something is missing it turns red. Fix it and press it again." },
    ],
    done: { title: "Your code is ready", text: "Give it to your customers. You can turn it off here any time." },
  },
  {
    id: "announcement",
    title: "Put a message at the top of the store",
    words: "announcement bar banner holiday news sale notice",
    permission: P.updateBusiness,
    steps: [
      { target: G.homeAnnouncement, on: "press", title: "Press “Put a message at the top of the store”", text: "It opens the message bar." },
      { target: G.announcementSwitch, on: "next", title: "Turn it on", text: "Purple means on. Turn it off again when the message is out of date." },
      { target: G.announcementText, on: "next", title: "Type your message", text: "Keep it short, like “Free delivery on orders over $50”. The preview shows how it looks." },
      { target: G.announcementSave, on: "press", title: "Save it", text: "Every page of the store shows it right away.", missing: "You need permission to change this." },
    ],
    done: { title: "Your message is saved", text: "Open your store to see it at the top." },
  },
  {
    id: "see-sales",
    title: "See my sales",
    words: "revenue money report dashboard numbers earnings",
    permission: P.dashboard,
    steps: [
      { target: G.homeSales, on: "press", title: "Press “See my sales”", text: "It shows how the store is doing." },
      { target: G.salesRange, on: "next", title: "Choose the days", text: "Today, the last 7 days, the last 30 days and so on." },
      { target: G.salesCards, on: "next", title: "The main numbers", text: "What you sold and how it compares with the days before." },
      { target: G.salesChart, on: "next", optional: true, title: "Day by day", text: "Higher is better. Press a point to see that day." },
    ],
    done: { title: "That's your sales page", text: "Look at it once a week to see what's working." },
  },
]

export const guideById = (id: string | null) => GUIDES.find((g) => g.id === id)

/** The guides for the jobs this role can do. */
export const guidesFor = (permissions: Permissions) => GUIDES.filter((g) => hasPermission(permissions, g.permission))

export function searchGuides(term: string, permissions: Permissions) {
  const words = term.toLowerCase().split(/\s+/).filter(Boolean)
  return guidesFor(permissions).filter((g) => {
    const text = `${g.title} ${g.words} how to`.toLowerCase()
    return words.every((w) => text.includes(w))
  })
}

/** The step after `from` (or before it, going back), leaving out the ones that don't fit what was on the screen. */
export function nextStepIndex(guide: Guide, from: number, seen: ReadonlySet<GuideTarget>, back = false) {
  let i = from + (back ? -1 : 1)
  for (; i >= 0 && i < guide.steps.length; i += back ? -1 : 1) {
    const step = guide.steps[i]
    const fits = (!step.onlyIf || seen.has(step.onlyIf)) && (!step.unless || !seen.has(step.unless))
    if (fits && !(back && step.optional && !seen.has(step.target))) break
  }
  return Math.max(0, i)
}
