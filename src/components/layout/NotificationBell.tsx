import { Link, useNavigate } from "react-router-dom"
import { Bell, CheckCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { CountBadge } from "@/components/layout/CountBadge"
import { NotificationItem } from "@/components/account/NotificationItem"
import { notificationHref } from "@/lib/account"
import { useNotificationsStore } from "@/stores/notifications"
import { cn } from "@/lib/utils"

/** Header bell (desktop, signed in): unread count and the latest notices. */
export function NotificationBell({ className }: { className?: string }) {
  const unread = useNotificationsStore((s) => s.unread)
  const latest = useNotificationsStore((s) => s.latest)
  const loaded = useNotificationsStore((s) => s.loaded)
  const markRead = useNotificationsStore((s) => s.markRead)
  const markAllRead = useNotificationsStore((s) => s.markAllRead)
  const navigate = useNavigate()

  const open = (id: number, href: string) => {
    void markRead(id)
    if (/^https?:/i.test(href)) window.open(href, "_blank", "noopener")
    else navigate(href)
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-xl"
          className={cn("relative", className)}
          aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        >
          <Bell />
          <CountBadge count={unread} className="top-0.5 right-0.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-[min(92vw,380px)] rounded-2xl p-0 shadow-soft">
        <div className="flex items-center justify-between gap-2 px-4 pt-3.5 pb-2.5">
          <p className="font-heading text-base font-extrabold">Notifications</p>
          {unread > 0 && (
            <button
              type="button"
              onClick={() => void markAllRead()}
              className="inline-flex items-center gap-1 rounded-md text-xs font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary"
            >
              <CheckCheck className="size-3.5" aria-hidden /> Mark all read
            </button>
          )}
        </div>
        <DropdownMenuSeparator className="m-0" />
        {latest.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <span className="mx-auto grid size-11 place-items-center rounded-xl bg-secondary text-primary">
              <Bell className="size-5" aria-hidden />
            </span>
            <p className="mt-3 text-sm font-semibold">{loaded ? "You're all caught up" : "Loading..."}</p>
            {loaded && <p className="mt-1 text-xs text-muted-foreground">Order updates and auction news show up here.</p>}
          </div>
        ) : (
          <div className="max-h-[min(60vh,420px)] overflow-y-auto p-1.5">
            {latest.map((n) => (
              <DropdownMenuItem
                key={n.id}
                onSelect={() => open(n.id, notificationHref(n))}
                className={cn("cursor-pointer rounded-xl px-2.5 py-2.5", !n.is_read && "bg-secondary/40")}
              >
                <NotificationItem notice={n} compact />
              </DropdownMenuItem>
            ))}
          </div>
        )}
        <DropdownMenuSeparator className="m-0" />
        <DropdownMenuItem asChild className="justify-center rounded-none rounded-b-2xl py-3 text-sm font-semibold text-primary">
          <Link to="/account?tab=notifications">See all notifications</Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
