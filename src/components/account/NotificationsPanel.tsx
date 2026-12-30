import { useCallback, useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { Bell, CheckCheck, Loader2, X } from "lucide-react"
import { toast } from "@/lib/toast"
import { Button } from "@/components/ui/button"
import { NotificationItem } from "@/components/account/NotificationItem"
import { clearNotification, listNotifications, notificationHref, type ApiNotification } from "@/lib/account"
import { useNotificationsStore } from "@/stores/notifications"
import { errorMessage } from "@/lib/api"
import { cn } from "@/lib/utils"

const PAGE = 15

/** Account tab: every notification, newest first, with read / unread and clearing. */
export function NotificationsPanel() {
  const [filter, setFilter] = useState<"all" | "unread">("all")
  // A fresh list for each filter
  return <NotificationsList key={filter} filter={filter} setFilter={setFilter} />
}

type Filter = "all" | "unread"

function NotificationsList({ filter, setFilter }: { filter: Filter; setFilter: (f: Filter) => void }) {
  const [items, setItems] = useState<ApiNotification[] | null>(null)
  const [count, setCount] = useState(0)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const unread = useNotificationsStore((s) => s.unread)
  const { markRead, markAllRead, refresh } = useNotificationsStore.getState()

  const load = useCallback(async (offset: number, unreadOnly: boolean) => {
    const { data, count: total } = await listNotifications(offset, PAGE, unreadOnly)
    setCount(total ?? 0)
    setItems((prev) => (offset === 0 ? data : [...(prev ?? []), ...data]))
  }, [])

  useEffect(() => {
    let live = true
    listNotifications(0, PAGE, filter === "unread")
      .then(({ data, count: total }) => {
        if (!live) return
        setCount(total ?? 0)
        setItems(data)
      })
      .catch((e) => live && setError(errorMessage(e)))
    return () => {
      live = false
    }
  }, [filter])

  const more = async () => {
    setLoadingMore(true)
    await load(items?.length ?? 0, filter === "unread").catch((e) => toast.error(errorMessage(e)))
    setLoadingMore(false)
  }

  const read = (n: ApiNotification) => {
    if (n.is_read) return
    setItems((list) => list?.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)) ?? null)
    void markRead(n.id)
  }

  const readAll = async () => {
    await markAllRead()
    setItems((list) => (filter === "unread" ? [] : (list?.map((x) => ({ ...x, is_read: true })) ?? null)))
    toast.success("All notifications marked as read")
  }

  const clear = async (n: ApiNotification) => {
    setItems((list) => list?.filter((x) => x.id !== n.id) ?? null)
    setCount((c) => Math.max(0, c - 1))
    try {
      await clearNotification(n.id)
      void refresh()
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }

  const chip = (value: Filter, label: string) => (
    <button
      type="button"
      onClick={() => setFilter(value)}
      aria-pressed={filter === value}
      className={cn(
        "h-9 rounded-full border px-4 text-sm font-semibold transition-colors",
        filter === value ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary/40",
      )}
    >
      {label}
    </button>
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          {chip("all", "All")}
          {chip("unread", unread ? `Unread (${unread})` : "Unread")}
        </div>
        <Button variant="ghost" className="h-9 text-primary" onClick={readAll} disabled={unread === 0}>
          <CheckCheck data-icon="inline-start" /> Mark all as read
        </Button>
      </div>

      {error ? (
        <p className="rounded-2xl border bg-card p-6 text-sm text-destructive">{error}</p>
      ) : !items ? (
        <div className="flex items-center gap-2 py-10 text-sm text-muted-foreground" role="status">
          <Loader2 className="size-4 animate-spin" aria-hidden /> Loading notifications...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-3xl border border-dashed bg-card px-6 py-14 text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-secondary text-primary">
            <Bell className="size-7" aria-hidden />
          </span>
          <h2 className="mt-4 text-xl">{filter === "unread" ? "No unread notifications" : "No notifications yet"}</h2>
          <p className="mx-auto mt-1.5 max-w-sm text-sm text-muted-foreground">
            We'll let you know here when an order ships, a request is answered or an auction you follow changes.
          </p>
        </div>
      ) : (
        <>
          <ul className="divide-y overflow-hidden rounded-3xl border bg-card shadow-soft">
            {items.map((n) => {
              const href = notificationHref(n)
              const external = /^https?:/i.test(href)
              return (
                <li key={n.id} className={cn("group relative flex items-start gap-2 pr-2", !n.is_read && "bg-secondary/30")}>
                  {external ? (
                    <a href={href} target="_blank" rel="noreferrer" onClick={() => read(n)} className="flex-1 p-4 sm:p-5">
                      <NotificationItem notice={n} />
                    </a>
                  ) : (
                    <Link to={href} onClick={() => read(n)} className="flex-1 p-4 hover:bg-secondary/30 sm:p-5">
                      <NotificationItem notice={n} />
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => clear(n)}
                    aria-label={`Clear "${n.title}"`}
                    className="mt-4 grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground opacity-100 transition hover:bg-accent hover:text-foreground focus-visible:opacity-100 sm:mt-5 sm:opacity-0 sm:group-hover:opacity-100"
                  >
                    <X className="size-4" />
                  </button>
                </li>
              )
            })}
          </ul>
          {items.length < count && (
            <div className="flex justify-center">
              <Button variant="outline" size="lg" className="bg-card" onClick={more} disabled={loadingMore}>
                {loadingMore && <Loader2 className="animate-spin" data-icon="inline-start" />} Show more
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
