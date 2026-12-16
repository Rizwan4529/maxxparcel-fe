import type { Ref } from "react"
import { Crown, Gavel, RotateCw } from "lucide-react"
import type { AuctionState } from "@/data/types"
import type { BidHistory } from "@/lib/auctions"
import { formatCount, formatPrice, parseApiDate, timeAgo } from "@/lib/format"
import { cn } from "@/lib/utils"

const exact = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  second: "2-digit",
  timeZoneName: "short",
})

/** Every bid on the lot, newest first, with bidders anonymised by the server ("Bidder 2"; "You" for your own). */
export function BidHistoryPanel({
  auction,
  history,
  error,
  onRetry,
  ref,
}: {
  auction: AuctionState
  history: BidHistory | null
  error: string | null
  onRetry: () => void
  ref?: Ref<HTMLElement>
}) {
  const live = auction.status !== "Ended"
  return (
    <section ref={ref} aria-labelledby="bid-history-title" className="scroll-mt-36 rounded-3xl border bg-card p-5 shadow-soft sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="bid-history-title" className="text-xl">
            Bid history
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {history
              ? `${formatCount(history.total_bids)} ${history.total_bids === 1 ? "bid" : "bids"} from ${formatCount(history.bidders)} ${history.bidders === 1 ? "bidder" : "bidders"}`
              : "Loading bids…"}
          </p>
        </div>
        {live && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground">
            <span className="relative flex size-1.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60 motion-reduce:animate-none" />
              <span className="relative inline-flex size-1.5 rounded-full bg-primary" />
            </span>
            Updates live
          </span>
        )}
      </div>

      {history?.you_lead !== null && history?.you_lead !== undefined && history.total_bids > 0 && (
        <p
          role="status"
          className={cn(
            "mt-4 rounded-2xl px-4 py-3 text-sm font-semibold",
            history.you_lead ? "bg-success/10 text-success-ink" : "bg-warning/12 text-foreground",
          )}
        >
          {history.you_lead
            ? live
              ? "You're the highest bidder."
              : "You placed the winning bid."
            : live
              ? "You've been outbid. Bid again to get back in front."
              : "You were outbid on this lot."}
        </p>
      )}

      {error && !history ? (
        <div className="mt-5 flex items-center justify-between gap-3 rounded-2xl bg-muted/50 px-4 py-3 text-sm">
          <span className="text-muted-foreground">{error}</span>
          <button type="button" onClick={onRetry} className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline">
            <RotateCw className="size-3.5" aria-hidden /> Retry
          </button>
        </div>
      ) : !history ? (
        <ul className="mt-5 space-y-2" aria-hidden>
          {Array.from({ length: 3 }, (_, i) => (
            <li key={i} className="h-12 animate-pulse rounded-xl bg-muted" />
          ))}
        </ul>
      ) : history.bids.length === 0 ? (
        <div className="mt-5 flex items-center gap-3 rounded-2xl border border-dashed px-4 py-6 text-sm text-muted-foreground">
          <Gavel className="size-5 text-primary" aria-hidden />
          {live ? `No bids yet. The first bid starts at ${formatPrice(auction.startingBid)}.` : "No one bid on this lot."}
        </div>
      ) : (
        <ol className="mt-5 max-h-[420px] divide-y overflow-y-auto overscroll-contain" aria-label="Bids, newest first">
          {history.bids.map((b, i) => {
            const at = parseApiDate(b.created_at)
            const top = i === 0
            return (
              <li key={b.id} className={cn("flex items-center gap-3 py-3", top && "pt-0")}>
                <span
                  className={cn(
                    "grid size-9 shrink-0 place-items-center rounded-full text-xs font-bold",
                    b.is_you ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground",
                  )}
                  aria-hidden
                >
                  {top ? <Crown className="size-4" /> : b.is_you ? "You" : b.bidder.replace(/\D/g, "") || "?"}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">
                    {b.is_you ? "You" : b.bidder}
                    {top && (
                      <span className="ml-2 rounded-full bg-success/12 px-2 py-0.5 text-[11px] font-bold text-success-ink">
                        {live ? "Leading" : auction.result === "Sold" ? "Winner" : "Highest"}
                      </span>
                    )}
                  </p>
                  <time dateTime={at.toISOString()} title={exact.format(at)} className="text-xs text-muted-foreground">
                    {timeAgo(at)}
                  </time>
                </div>
                <p className={cn("font-price text-base tabular-nums", top ? "text-foreground" : "text-muted-foreground")}>{formatPrice(b.amount)}</p>
              </li>
            )
          })}
        </ol>
      )}
      {history && history.total_bids > history.bids.length && (
        <p className="mt-3 text-xs text-muted-foreground">Showing the latest {history.bids.length} bids.</p>
      )}
    </section>
  )
}
