import { useAuthStore } from "@/stores/auth"
import { useCartStore, type CartItem, type CartLineFlag } from "@/stores/cart"
import { useWishlistStore } from "@/stores/wishlist"
import { PLACEHOLDER_IMAGE } from "@/data/adapters"
import {
  addToWishlist,
  getServerCart,
  getWishlist,
  putServerCart,
  removeFromWishlist,
  syncWishlist,
  type ApiCart,
  type ApiWishlistRow,
} from "@/lib/account"

/**
 * Keeps the browser's cart and wishlist in step with the server for signed-in customers.
 * - Signing in merges what was saved in the browser into the account.
 * - Opening the site while signed in takes the account's cart and wishlist (so other devices' changes show).
 * - Every change afterwards is sent to the server (the cart a moment later, as one update).
 * Signed-out visitors keep using the browser-only stores.
 */

let applying = false
let pushTimer: ReturnType<typeof setTimeout> | undefined
let started = false

const signedIn = () => Boolean(useAuthStore.getState().accessToken)

const lines = (items: CartItem[]) => items.map((i) => ({ product: Number(i.id), quantity: i.quantity }))

/** Server cart lines in the browser cart's shape, plus what the server says about each one. */
function applyServerCart(cart: ApiCart) {
  const current = useCartStore.getState().items
  const flags: Record<string, CartLineFlag> = {}
  const items: CartItem[] = cart.items.map(({ product: p, quantity }) => {
    const id = String(p.id)
    const before = current.find((i) => i.id === id)
    const price = Number(p.price)
    const type = p.product_type === "Physical" ? "physical" : "service"
    const flag: CartLineFlag = {}
    if (!p.available) flag.unavailable = true
    if (before && Math.abs(before.price - price) >= 0.01) flag.priceChangedFrom = before.price
    if (flag.unavailable || flag.priceChangedFrom !== undefined) flags[id] = flag
    const compareAt = Number(p.starting_price)
    return {
      id,
      slug: p.slug || id,
      title: p.title,
      image: before?.image ?? p.front_image ?? p.images?.[0]?.image ?? PLACEHOLDER_IMAGE,
      price,
      compareAtPrice: compareAt > price ? compareAt : undefined,
      type,
      stock: type === "physical" ? (p.max_quantity ?? p.stock) : undefined,
      maxPerOrder: p.max_quantity ?? undefined,
      deliveryTime: type === "service" ? p.delivery_time || undefined : undefined,
      quantity,
    }
  })
  applying = true
  useCartStore.setState({ items, flags })
  applying = false
}

async function pushCart() {
  if (!signedIn()) return
  const sent = useCartStore.getState().items
  try {
    const cart = await putServerCart(lines(sent), true)
    // Only when nothing changed meanwhile, so a quick second edit isn't undone
    if (useCartStore.getState().items === sent) applyServerCart(cart)
  } catch {
    // Kept in the browser; the next change or visit tries again
  }
}

function schedulePush() {
  clearTimeout(pushTimer)
  pushTimer = setTimeout(pushCart, 500)
}

function wishlistIds(rows: ApiWishlistRow[]) {
  return rows.filter((r) => r.lot).map((r) => String(r.lot!.id))
}

function applyWishlist(ids: string[]) {
  applying = true
  useWishlistStore.setState({ ids })
  applying = false
}

/** Signed in just now: the browser's cart and wishlist join the account's. */
async function mergeOnSignIn() {
  const { items } = useCartStore.getState()
  const ids = useWishlistStore.getState().ids
  await Promise.allSettled([
    putServerCart(lines(items), false).then(applyServerCart),
    syncWishlist(ids.map(Number).filter(Number.isFinite)).then((rows) => applyWishlist(wishlistIds(rows))),
  ])
}

/** Opened the site while signed in: the account is the source. */
async function pullFromServer() {
  await Promise.allSettled([getServerCart().then(applyServerCart), getWishlist().then((rows) => applyWishlist(wishlistIds(rows)))])
}

/** Re-read the server cart (e.g. after the catalogue changed or a failed checkout). */
export const refreshServerCart = () => (signedIn() ? getServerCart().then(applyServerCart).catch(() => null) : Promise.resolve(null))

export function startAccountSync() {
  if (started) return
  started = true
  let token = useAuthStore.getState().accessToken
  if (token) void pullFromServer()

  useAuthStore.subscribe((s) => {
    const was = token
    token = s.accessToken
    if (token && !was) void mergeOnSignIn()
    if (!token && was) useCartStore.getState().setFlags({})
  })

  useCartStore.subscribe((s, prev) => {
    if (applying || s.items === prev.items || !signedIn()) return
    schedulePush()
  })

  useWishlistStore.subscribe((s, prev) => {
    if (applying || s.ids === prev.ids || !signedIn()) return
    const added = s.ids.filter((id) => !prev.ids.includes(id))
    const removed = prev.ids.filter((id) => !s.ids.includes(id))
    for (const id of added) void addToWishlist({ lot: Number(id) }).catch(() => null)
    for (const id of removed) void removeFromWishlist({ lot: Number(id) }).catch(() => null)
  })
}
