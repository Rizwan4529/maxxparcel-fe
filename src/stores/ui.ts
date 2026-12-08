import { create } from "zustand"

/** Non-persisted UI state shared between the header, bottom nav and pages. */
type UIState = {
  searchOpen: boolean
  mobileMenuOpen: boolean
  cartOpen: boolean
  setCartOpen: (open: boolean) => void
  setSearchOpen: (open: boolean) => void
  setMobileMenuOpen: (open: boolean) => void
}

export const useUIStore = create<UIState>()((set) => ({
  searchOpen: false,
  mobileMenuOpen: false,
  cartOpen: false,
  setCartOpen: (cartOpen) => set({ cartOpen }),
  setSearchOpen: (searchOpen) => set({ searchOpen }),
  setMobileMenuOpen: (mobileMenuOpen) => set({ mobileMenuOpen }),
}))
