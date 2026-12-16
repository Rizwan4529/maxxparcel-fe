import { useNavigate } from "react-router-dom"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Bell, CheckCheck } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { getStaffNotifications, markAllStaffNotificationsRead, markStaffNotificationRead, type StaffNotification } from "@/lib/admin/api"
import { parseApiDate, timeAgo } from "@/lib/format"
import { cn } from "@/lib/utils"

const KEY = ["admin", "notifications"]

/** Where a staff notice leads: admin links as they are; anything else opens the admin home. */
const hrefFor = (n: StaffNotification) => (n.url?.startsWith("/admin") ? n.url : "/admin")

/** Staff notifications (new orders, requests, system alerts), polled every minute. */
export function AdminBell() {
  const client = useQueryClient()
  const navigate = useNavigate()
  const { data } = useQuery({ queryKey: KEY, queryFn: getStaffNotifications, refetchInterval: 60_000 })
  const unread = data?.unread_count ?? 0
  const latest = data?.latest ?? []

  const open = async (n: StaffNotification) => {
    if (!n.is_read) await markStaffNotificationRead(n.id).catch(() => null)
    void client.invalidateQueries({ queryKey: KEY })
    navigate(hrefFor(n))
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
          className="relative grid size-10 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <Bell className="size-5" aria-hidden />
          {unread > 0 && (
            <span className="absolute top-1 right-1 grid h-4 min-w-4 place-items-center rounded-full bg-brand-accent px-1 text-[10px] font-bold text-white">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between px-3 py-2.5">
          <DropdownMenuLabel className="p-0 text-sm font-semibold">Notifications</DropdownMenuLabel>
          {unread > 0 && (
            <button
              type="button"
              onClick={async () => {
                await markAllStaffNotificationsRead().catch(() => null)
                void client.invalidateQueries({ queryKey: KEY })
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              <CheckCheck className="size-3.5" aria-hidden /> Mark all read
            </button>
          )}
        </div>
        <DropdownMenuSeparator className="m-0" />
        {latest.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">You're all caught up.</p>
        ) : (
          <div className="max-h-96 overflow-y-auto p-1">
            {latest.map((n) => (
              <DropdownMenuItem key={n.id} onSelect={() => void open(n)} className="flex items-start gap-3 rounded-lg px-3 py-2.5">
                <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.is_read ? "bg-transparent" : "bg-primary")} aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className={cn("block truncate text-sm", !n.is_read && "font-semibold")}>{n.title}</span>
                  <span className="line-clamp-2 text-xs text-muted-foreground">{n.body}</span>
                  <span className="mt-0.5 block text-[11px] text-muted-foreground">{timeAgo(parseApiDate(n.created_at))}</span>
                </span>
              </DropdownMenuItem>
            ))}
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
