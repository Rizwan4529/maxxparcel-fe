import { create } from "zustand"
import { createJSONStorage, persist } from "zustand/middleware"
import { useShallow } from "zustand/react/shallow"
import type { Product, ProductType } from "@/data/types"
import { roundMoney } from "@/lib/format"
import { rememberPromo, type Promo } from "@/lib/pricing"

/** Upper limit for services and anything without a stock number. */
export const MAX_QTY_PER_ITEM = 10

/**
 * A cart line keeps a snapshot of the product so the cart still renders if
 * the catalogue changes (e.g. a product edited or removed in the admin).
 */
export type CartItem = {
  id: string
  slug: string
  title: string
  image: string
  price: number
  compareAtPrice?: number
  type: ProductType
  /** Stock at the time it was added (physical only) */
  stock?: number
  /** Most units one order can take, when the product sets a limit */
  maxPerOrder?: number
  deliveryTime?: string
  quantity: number
}

/** What the server cart says about a line (signed-in customers only). */
export type CartLineFlag = {
  /** Sold out, removed or no longer sold Buy It Now */
  unavailable?: boolean
  /** The price changed since it was added (the line now shows the new price) */
  priceChangedFrom?: number
}

type CartState = {
  items: CartItem[]
  /** Server cart flags by product id; not persisted */
  flags: Record<string, CartLineFlag>
  setFlags: (flags: Record<string, CartLineFlag>) => void
  /** Applied promo code (checked by the server before it is set) */
  promoCode: string | null
  promo: Promo | null
  setPromo: (promo: Promo | null) => void
  /** Adds a product (or increases its quantity). Returns the quantity actually added. */
  addItem: (product: Product, quantity?: number) => number
  removeItem: (id: string) => void
  updateQuantity: (id: string, quantity: number) => void
  clear: () => void
}

export const maxQuantityFor = (item: Pick<CartItem, "type" | "stock" | "maxPerOrder">) =>
  Math.min(item.type === "physical" ? (item.stock ?? 0) : MAX_QTY_PER_ITEM, item.maxPerOrder ?? MAX_QTY_PER_ITEM, MAX_QTY_PER_ITEM)

const toCartItem = (p: Product, quantity: number): CartItem => ({
  id: p.id,
  slug: p.slug,
  title: p.title,
  image: p.images[0],
  price: p.price,
  compareAtPrice: p.compareAtPrice,
  type: p.type,
  stock: p.stock,
  maxPerOrder: p.maxPerOrder,
  deliveryTime: p.deliveryTime,
  quantity,
})

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      flags: {},
      setFlags: (flags) => set({ flags }),
      promoCode: null,
      promo: null,
      setPromo: (promo) => {
        if (promo) rememberPromo(promo)
        set({ promo, promoCode: promo?.code ?? null })
      },

      addItem: (product, quantity = 1) => {
        const existing = get().items.find((i) => i.id === product.id)
        const max = maxQuantityFor(product)
        const current = existing?.quantity ?? 0
        const added = Math.max(0, Math.min(quantity, max - current))
        if (added === 0) return 0
        set((s) => ({
          items: existing
            ? s.items.map((i) => (i.id === product.id ? { ...i, quantity: i.quantity + added } : i))
            : [...s.items, toCartItem(product, added)],
        }))
        return added
      },

      removeItem: (id) => {
        const flags = { ...get().flags }
        delete flags[id]
        set((s) => ({ items: s.items.filter((i) => i.id !== id), flags }))
      },

      updateQuantity: (id, quantity) =>
        set((s) => ({
          items:
            quantity <= 0
              ? s.items.filter((i) => i.id !== id)
              : s.items.map((i) =>
                  i.id === id ? { ...i, quantity: Math.min(Math.floor(quantity), maxQuantityFor(i)) } : i,
                ),
        })),

      clear: () => set({ items: [], flags: {}, promoCode: null, promo: null }),
    }),
    {
      name: "maxxparcel-cart",
      version: 2,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ items: s.items, promoCode: s.promoCode, promo: s.promo }),
      // Version 1 carts held demo products and an unchecked code: start empty
      migrate: () => ({ items: [], promoCode: null, promo: null }),
      onRehydrateStorage: () => (state) => {
        if (state?.promo) rememberPromo(state.promo)
      },
    },
  ),
)

// ── Derived values (pure functions + hooks) ──

export const cartSubtotal = (items: CartItem[]) => roundMoney(items.reduce((sum, i) => sum + i.price * i.quantity, 0))

/** Lines that can still be bought (the server flags the others for signed-in customers). */
export const buyableItems = (items: CartItem[], flags: Record<string, CartLineFlag>) => items.filter((i) => !flags[i.id]?.unavailable)
export const useCartFlag = (id: string) => useCartStore((s) => s.flags[id])
export const useUnavailableCount = () => useCartStore((s) => s.items.filter((i) => s.flags[i.id]?.unavailable).length)

export const cartItemCount = (items: CartItem[]) => items.reduce((n, i) => n + i.quantity, 0)

/** Services are delivered digitally and skip shipping. */
export const cartHasPhysicalItems = (items: CartItem[]) => items.some((i) => i.type === "physical")

export const useCartItems = () => useCartStore((s) => s.items)
export const useCartSubtotal = () => useCartStore((s) => cartSubtotal(s.items))
export const useCartItemCount = () => useCartStore((s) => cartItemCount(s.items))
export const useHasPhysicalItems = () => useCartStore((s) => cartHasPhysicalItems(s.items))
export const useCartQuantity = (id: string) => useCartStore((s) => s.items.find((i) => i.id === id)?.quantity ?? 0)

/** The cart lines checkout and the totals use: everything except what the server says can't be bought. */
export const useBuyableItems = () => useCartStore(useShallow((s) => buyableItems(s.items, s.flags)))
