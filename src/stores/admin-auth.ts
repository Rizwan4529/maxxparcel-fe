import { create } from "zustand"
import { createJSONStorage, persist } from "zustand/middleware"

/** Permission code names the staff member's role grants (`su` = everything). */
export type Permissions = Record<string, boolean>

/** The signed-in staff member: kept apart from the shop's customer session (src/stores/auth.ts). */
export type AdminUser = {
  id: number
  first_name: string
  last_name: string
  full_name: string
  email: string
  mobile: string | null
  profile_image: string | null
  /** Email me system alerts (only matters when the role has receive_system_alerts) */
  system_alerts?: boolean
  receives_system_alerts?: boolean
  /** The short menu (default); off shows every section the role can open */
  simple_mode?: boolean
  role: { id: number; name: string; code_name?: string; access?: { area: string; actions: string[] }[] } | null
}

type AdminAuthState = {
  user: AdminUser | null
  permissions: Permissions
  accessToken: string | null
  refreshToken: string | null
  /** remember_me: kept in localStorage; otherwise only for this browser tab's session */
  remember: boolean
  signIn: (user: AdminUser, permissions: Permissions, accessToken: string, refreshToken: string, remember: boolean) => void
  setProfile: (user: Partial<AdminUser>, permissions?: Permissions) => void
  setTokens: (accessToken: string, refreshToken: string) => void
  clear: () => void
}

/** Remember me picks the storage: localStorage survives closing the browser, sessionStorage doesn't. */
const storage = {
  getItem: (name: string) => localStorage.getItem(name) ?? sessionStorage.getItem(name),
  setItem: (name: string, value: string) => {
    const remember = (JSON.parse(value) as { state?: { remember?: boolean } }).state?.remember
    ;(remember ? localStorage : sessionStorage).setItem(name, value)
    ;(remember ? sessionStorage : localStorage).removeItem(name)
  },
  removeItem: (name: string) => {
    localStorage.removeItem(name)
    sessionStorage.removeItem(name)
  },
}

export const useAdminAuthStore = create<AdminAuthState>()(
  persist(
    (set) => ({
      user: null,
      permissions: {},
      accessToken: null,
      refreshToken: null,
      remember: false,
      signIn: (user, permissions, accessToken, refreshToken, remember) => set({ user, permissions, accessToken, refreshToken, remember }),
      setProfile: (user, permissions) =>
        set((s) => (s.user ? { user: { ...s.user, ...user }, ...(permissions ? { permissions } : {}) } : s)),
      setTokens: (accessToken, refreshToken) => set({ accessToken, refreshToken }),
      clear: () => set({ user: null, permissions: {}, accessToken: null, refreshToken: null }),
    }),
    { name: "maxxparcel-admin-auth", version: 1, storage: createJSONStorage(() => storage) },
  ),
)

export const useAdminUser = () => useAdminAuthStore((s) => s.user)
export const useIsStaffSignedIn = () => useAdminAuthStore((s) => Boolean(s.user && s.accessToken))

/** Whether the role grants `permission`; the Super role (`su`) and a null permission always pass. */
export const hasPermission = (permissions: Permissions, permission: string | null | undefined) =>
  !permission || Boolean(permissions.su || permissions[permission])

export const useCan = (permission: string | null | undefined) => useAdminAuthStore((s) => hasPermission(s.permissions, permission))
