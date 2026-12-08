import { create } from "zustand"
import { createJSONStorage, persist } from "zustand/middleware"
import { products as catalog } from "@/data/products"
import { categories as catalogCategories } from "@/data/categories"
import type { Category, Product } from "@/data/types"
import type { OrderStatus } from "@/stores/orders"

export type StoreSettings = {
  storeName: string
  /** Data URL of an uploaded logo (preview only), or null for the brand logo */
  logo: string | null
  currency: "USD" | "EUR" | "GBP" | "CAD" | "AUD"
  supportEmail: string
}

type AdminState = {
  session: { email: string } | null
  login: (email: string) => void
  logout: () => void

  /** Mock catalogue. Edits also update the storefront for this visit (there is no backend). */
  products: Product[]
  saveProduct: (product: Product) => void
  deleteProduct: (id: string) => void

  categories: Category[]
  saveCategory: (category: Category) => void
  deleteCategory: (id: string) => void
  reorderCategories: (next: Category[]) => void

  /** Status changes made in the admin, by order id */
  orderStatus: Record<string, OrderStatus>
  setOrderStatus: (id: string, status: OrderStatus) => void

  settings: StoreSettings
  saveSettings: (settings: StoreSettings) => void
}

/** Keep the storefront's shared arrays in step with the admin (mock "database"). */
function syncArray<T>(target: T[], next: T[]) {
  target.splice(0, target.length, ...next)
}

export const useAdminStore = create<AdminState>()(
  persist(
    (set, get) => ({
      session: null,
      login: (email) => set({ session: { email } }),
      logout: () => set({ session: null }),

      products: [...catalog],
      saveProduct: (product) => {
        const exists = get().products.some((p) => p.id === product.id)
        const next = exists ? get().products.map((p) => (p.id === product.id ? product : p)) : [product, ...get().products]
        syncArray(catalog, next)
        set({ products: next })
      },
      deleteProduct: (id) => {
        const next = get().products.filter((p) => p.id !== id)
        syncArray(catalog, next)
        set({ products: next })
      },

      categories: [...catalogCategories],
      saveCategory: (category) => {
        const exists = get().categories.some((c) => c.id === category.id)
        const next = exists ? get().categories.map((c) => (c.id === category.id ? category : c)) : [...get().categories, category]
        syncArray(catalogCategories, next)
        set({ categories: next })
      },
      deleteCategory: (id) => {
        const next = get().categories.filter((c) => c.id !== id)
        syncArray(catalogCategories, next)
        set({ categories: next })
      },
      reorderCategories: (next) => {
        syncArray(catalogCategories, next)
        set({ categories: next })
      },

      orderStatus: {},
      setOrderStatus: (id, status) => set((s) => ({ orderStatus: { ...s.orderStatus, [id]: status } })),

      settings: { storeName: "Maxxparcel", logo: null, currency: "USD", supportEmail: "support@maxxparcel.com" },
      saveSettings: (settings) => set({ settings }),
    }),
    {
      name: "maxxparcel-admin",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      // Catalogue edits are session-only; uploaded images are object URLs that don't survive a reload
      partialize: (s) => ({ session: s.session, orderStatus: s.orderStatus, settings: s.settings }),
    },
  ),
)
