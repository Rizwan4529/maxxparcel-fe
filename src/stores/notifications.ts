import { useEffect } from "react"
import { create } from "zustand"
import { getNotificationSummary, markAllNotificationsRead, markNotificationRead, type ApiNotification } from "@/lib/account"
import { useIsSignedIn } from "@/stores/auth"

/** The header bell: unread count and the latest few notices, polled every minute while the tab is visible. */
type NotificationsState = {
  unread: number
  latest: ApiNotification[]
  loaded: boolean
  refresh: () => Promise<void>
  markRead: (id: number) => Promise<void>
  markAllRead: () => Promise<void>
  reset: () => void
}

export const useNotificationsStore = create<NotificationsState>()((set, get) => ({
  unread: 0,
  latest: [],
  loaded: false,
  refresh: async () => {
    try {
      const { unread_count, latest } = await getNotificationSummary()
      set({ unread: unread_count, latest, loaded: true })
    } catch {
      // Kept as it was; the next poll tries again
    }
  },
  markRead: async (id) => {
    const target = get().latest.find((n) => n.id === id)
    if (target && !target.is_read) {
      set((s) => ({ unread: Math.max(0, s.unread - 1), latest: s.latest.map((n) => (n.id === id ? { ...n, is_read: true } : n)) }))
    }
    try {
      const { unread_count } = await markNotificationRead(id)
      set({ unread: unread_count })
    } catch {
      void get().refresh()
    }
  },
  markAllRead: async () => {
    set((s) => ({ unread: 0, latest: s.latest.map((n) => ({ ...n, is_read: true })) }))
    await markAllNotificationsRead().catch(() => get().refresh())
  },
  reset: () => set({ unread: 0, latest: [], loaded: false }),
}))

const POLL_MS = 60_000

/** Mounted once in the storefront layout: polls while signed in and the tab is visible. */
export function useNotificationPolling() {
  const signedIn = useIsSignedIn()

  useEffect(() => {
    const { refresh, reset } = useNotificationsStore.getState()
    if (!signedIn) {
      reset()
      return
    }
    void refresh()
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void refresh()
    }, POLL_MS)
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh()
    }
    document.addEventListener("visibilitychange", onVisible)
    return () => {
      clearInterval(timer)
      document.removeEventListener("visibilitychange", onVisible)
    }
  }, [signedIn])
}

export const useUnreadCount = () => useNotificationsStore((s) => s.unread)
