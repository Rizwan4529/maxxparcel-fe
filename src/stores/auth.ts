import { create } from "zustand"
import { createJSONStorage, persist } from "zustand/middleware"

/** The signed-in customer, as the login answer returns it. */
export type AuthUser = {
  id: number
  first_name: string
  last_name: string
  full_name: string
  email: string
  mobile: string | null
  profile_image: string | null
  type: string
}

type AuthState = {
  user: AuthUser | null
  accessToken: string | null
  refreshToken: string | null
  signIn: (user: AuthUser, accessToken: string, refreshToken: string) => void
  setUser: (user: Partial<AuthUser>) => void
  setTokens: (accessToken: string, refreshToken: string) => void
  clear: () => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      signIn: (user, accessToken, refreshToken) => set({ user, accessToken, refreshToken }),
      setUser: (user) => set((s) => (s.user ? { user: { ...s.user, ...user } } : s)),
      setTokens: (accessToken, refreshToken) => set({ accessToken, refreshToken }),
      clear: () => set({ user: null, accessToken: null, refreshToken: null }),
    }),
    { name: "maxxparcel-auth", version: 1, storage: createJSONStorage(() => localStorage) },
  ),
)

export const useUser = () => useAuthStore((s) => s.user)
export const useIsSignedIn = () => useAuthStore((s) => Boolean(s.user && s.accessToken))
