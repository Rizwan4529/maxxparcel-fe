import { Fragment } from "react"
import { Bell, Gavel, MessageSquare, Package, RotateCcw, Tag, Truck } from "lucide-react"
import { notificationHref, type ApiNotification } from "@/lib/account"
import { parseApiDate, timeAgo } from "@/lib/format"
import { cn } from "@/lib/utils"

/** The notice's icon, picked from where it leads and what it says. */
function NoticeIcon({ notice, className }: { notice: ApiNotification; className?: string }) {
  const href = notificationHref(notice)
  const title = notice.title.toLowerCase()
  if (/return|refund|request|declined/.test(title)) return <RotateCcw className={className} />
  if (/on its way|delivery|shipped/.test(title)) return <Truck className={className} />
  if (href.includes("bids") || href.startsWith("/auction") || /bid|auction|won/.test(title)) return <Gavel className={className} />
  if (href.startsWith("/account/orders")) return <Package className={className} />
  if (href.startsWith("/product")) return <Tag className={className} />
  if (/inquiry|reply/.test(title)) return <MessageSquare className={className} />
  return <Bell className={className} />
}

/** In-app bodies mark *important parts* with asterisks. */
export function NoticeText({ text }: { text: string }) {
  const parts = text.split(/(\*[^*]+\*)/g)
  return (
    <>
      {parts.map((part, i) =>
        /^\*[^*]+\*$/.test(part) ? (
          <strong key={i} className="font-semibold text-foreground">
            {part.slice(1, -1)}
          </strong>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  )
}

export function NotificationItem({ notice, compact }: { notice: ApiNotification; compact?: boolean }) {
  const when = parseApiDate(notice.created_at)
  return (
    <div className="flex w-full items-start gap-3 text-left">
      <span
        className={cn(
          "grid shrink-0 place-items-center rounded-xl",
          compact ? "size-9" : "size-11",
          notice.is_read ? "bg-muted text-muted-foreground" : "bg-secondary text-primary",
        )}
        aria-hidden
      >
        <NoticeIcon notice={notice} className={compact ? "size-4" : "size-5"} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-start justify-between gap-3">
          <span className={cn("text-sm leading-snug", notice.is_read ? "font-medium" : "font-semibold")}>{notice.title}</span>
          <time dateTime={when.toISOString()} title={when.toLocaleString()} className="shrink-0 text-xs text-muted-foreground">
            {timeAgo(when)}
          </time>
        </span>
        <span className={cn("mt-0.5 block text-sm text-muted-foreground", compact && "line-clamp-2")}>
          <NoticeText text={notice.body} />
        </span>
      </span>
      {!notice.is_read && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-accent" aria-label="Unread" />}
    </div>
  )
}
