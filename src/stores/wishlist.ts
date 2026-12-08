import { create } from "zustand"
import { createJSONStorage, persist } from "zustand/middleware"

type WishlistState = {
  /** Product ids, most recently added first */
  ids: string[]
  add: (id: string) => void
  remove: (id: string) => void
  /** Returns true if the product is now in the wishlist */
  toggle: (id: string) => boolean
  clear: () => void
}

export const useWishlistStore = create<WishlistState>()(
  persist(
    (set, get) => ({
      ids: [],
      add: (id) => set((s) => (s.ids.includes(id) ? s : { ids: [id, ...s.ids] })),
      remove: (id) => set((s) => ({ ids: s.ids.filter((x) => x !== id) })),
      toggle: (id) => {
        const has = get().ids.includes(id)
        set((s) => ({ ids: has ? s.ids.filter((x) => x !== id) : [id, ...s.ids] }))
        return !has
      },
      clear: () => set({ ids: [] }),
    }),
    {
      name: "maxxparcel-wishlist",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ ids: s.ids }),
    },
  ),
)

export const useWishlistCount = () => useWishlistStore((s) => s.ids.length)
export const useIsWishlisted = (id: string) => useWishlistStore((s) => s.ids.includes(id))
