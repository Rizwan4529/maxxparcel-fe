import { useState } from "react"
import { Link } from "react-router-dom"
import { CircleAlert, Gavel, ImageOff, Loader2, PackageCheck, Timer, Trophy } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Empty, LoadError } from "@/components/auction/AuctionStates"
import { useAuctionCountdown } from "@/hooks/use-auction-countdown"
import { usePlaceBid } from "@/hooks/use-place-bid"
import { useRemote } from "@/hooks/use-remote"
import { useVisibleInterval } from "@/hooks/use-visible-interval"
import { auctionTime } from "@/lib/auctions"
import { MY_BIDS_PAGE, getMyBids, type MyBid } from "@/lib/bids"
import { formatCount, formatPrice } from "@/lib/format"
import { cn } from "@/lib/utils"

type View = "active" | "past"

/** The Bids tab: open lots (leading or outbid, time left, bid again) and finished ones (won, lost, payment failed). */
export function BidsPanel() {
  const [view, setView] = useState<View>("active")
  const [pages, setPages] = useState(1)
  const key = `${view}|${pages}`
  const bids = useRemote(key, async (signal) => {
    const all = await Promise.all(Array.from({ length: pages }, (_, i) => getMyBids(view, i * MY_BIDS_PAGE, signal)))
    return { bids: all.flatMap((p) => p.bids), count: all[0]?.count ?? 0 }
  })
  const shown = bids.data ?? (bids.stale && bids.loading && pages > 1 ? bids.stale : null)
  // Open lots move while the tab is open: check where the customer stands every 20 seconds
  useVisibleInterval(bids.reload, 20_000, view === "active")

  const choose = (v: View) => {
    setView(v)
    setPages(1)
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Which bids" className="inline-flex rounded-full bg-muted p-1">
          {(["active", "past"] as const).map((v) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={view === v}
              onClick={() => choose(v)}
              className={cn(
                "rounded-full px-4 py-1.5 text-sm font-semibold transition-colors",
                view === v ? "bg-card text-foreground shadow-soft" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {v === "active" ? "Open lots" : "Finished"}
            </button>
          ))}
        </div>
        <Link to="/auctions" className="text-sm font-semibold text-primary hover:underline">
          Browse auctions
        </Link>
      </div>

      {bids.error && !shown ? (
        <LoadError message={bids.error} onRetry={bids.reload} />
      ) : !shown ? (
        <ul className="space-y-3" aria-busy="true" aria-label="Loading your bids">
          {Array.from({ length: 3 }, (_, i) => (
            <li key={i} className="h-28 animate-pulse rounded-3xl bg-muted" />
          ))}
        </ul>
      ) : shown.bids.length === 0 ? (
        <Empty
          icon={<Gavel className="size-7" aria-hidden />}
          title={view === "active" ? "No open bids" : "No finished auctions yet"}
          text={
            view === "active"
              ? "Lots you bid on show up here while bidding is open, with where you stand."
              : "When an auction you bid in closes, the result lands here."
          }
        >
          <Button size="xl" asChild>
            <Link to="/auctions">See what's up for auction</Link>
          </Button>
        </Empty>
      ) : (
        <>
          <ul className="space-y-3">
            {shown.bids.map((b) => (
              <li key={`${b.productId}-${b.auction.auctionLotId}`}>
                <BidRow bid={b} onPlaced={bids.reload} />
              </li>
            ))}
          </ul>
          {shown.bids.length < shown.count && (
            <div className="flex justify-center">
              <Button variant="outline" size="xl" className="bg-card" disabled={bids.loading} onClick={() => setPages((p) => p + 1)}>
                {bids.loading && <Loader2 className="animate-spin" data-icon="inline-start" />}
                Show more ({formatCount(shown.count - shown.bids.length)} left)
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  )
}

function BidRow({ bid: b, onPlaced }: { bid: MyBid; onPlaced: () => void }) {
  const a = b.auction
  const open = b.status === "Pending" && a.status !== "Ended"
  const placeBid = usePlaceBid()
  const rebid = () =>
    placeBid({ productId: b.productId, title: b.title, image: b.image, physical: b.physical, auction: a, onPlaced })

  return (
    <article className="flex gap-4 rounded-3xl border bg-card p-4 shadow-soft sm:p-5">
      <Link to={`/product/${b.slug}`} className="relative size-20 shrink-0 overflow-hidden rounded-2xl bg-muted sm:size-24" tabIndex={-1} aria-hidden>
        {b.image ? (
          <img src={b.image} alt="" loading="lazy" className="size-full object-cover" />
        ) : (
          <span className="grid size-full place-items-center text-muted-foreground">
            <ImageOff className="size-6" />
          </span>
        )}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:gap-5">
        <div className="min-w-0 flex-1 space-y-1">
          <Outcome bid={b} open={open} />
          <h3 className="font-sans text-[0.95rem] leading-snug font-semibold tracking-normal">
            <Link to={`/product/${b.slug}`} className="line-clamp-2 hover:text-primary">
              {b.title}
            </Link>
          </h3>
          <p className="text-xs text-muted-foreground">
            <Link to={`/auction/${a.auctionId}`} className="hover:text-primary hover:underline">
              {a.auctionTitle}
            </Link>
            {open && (
              <>
                {" · "}
                <TimeLeft auction={b.auction} />
              </>
            )}
          </p>
          {b.paymentFailure && (
            <p className="flex gap-1.5 pt-1 text-xs text-error">
              <CircleAlert className="mt-px size-3.5 shrink-0" aria-hidden />
              {b.paymentFailure}
            </p>
          )}
        </div>

        <dl className="flex gap-5 text-sm sm:text-right">
          <div>
            <dt className="text-xs text-muted-foreground">Your bid</dt>
            <dd className="font-price tabular-nums">{b.yourBid !== null ? formatPrice(b.yourBid) : "—"}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">{open ? "Current bid" : a.result === "Sold" ? "Sold for" : "Highest bid"}</dt>
            <dd className="font-price tabular-nums">
              {formatPrice((!open && a.result === "Sold" && a.soldPrice !== null ? a.soldPrice : a.currentBid) ?? a.startingBid)}
            </dd>
          </div>
        </dl>

        <div className="flex shrink-0 gap-2">
          {open && !b.leading && a.acceptingBids && (
            <Button size="lg" variant="gradient" onClick={rebid}>
              Bid {formatPrice(a.nextMinimumBid)}
            </Button>
          )}
          {((open && b.leading) || (b.status === "Won" && b.orderId === null)) && (
            <Button size="lg" variant="outline" className="bg-card" asChild>
              <Link to={`/product/${b.slug}`}>View lot</Link>
            </Button>
          )}
          {b.status === "Won" && b.orderId !== null && (
            <Button size="lg" variant="outline" className="bg-card" asChild>
              <Link to={`/account/orders/${b.orderId}`}>
                <PackageCheck data-icon="inline-start" /> View order
              </Link>
            </Button>
          )}
        </div>
      </div>
    </article>
  )
}

function Outcome({ bid: b, open }: { bid: MyBid; open: boolean }) {
  const [label, tone, Icon] = open
    ? b.leading
      ? (["You're the highest bidder", "bg-success/12 text-success-ink", Trophy] as const)
      : (["Outbid", "bg-warning/15 text-warning-ink", CircleAlert] as const)
    : b.status === "Won"
      ? (["Won", "bg-success/12 text-success-ink", Trophy] as const)
      : b.paymentFailure
        ? (["Payment failed", "bg-error/10 text-error", CircleAlert] as const)
        : b.status === "Pending"
          ? (["Closing…", "bg-muted text-muted-foreground", Timer] as const)
          : (["Not won", "bg-muted text-muted-foreground", Gavel] as const)
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold", tone)}>
      <Icon className="size-3.5" aria-hidden /> {label}
    </span>
  )
}

function TimeLeft({ auction: a }: { auction: MyBid["auction"] }) {
  const upcoming = a.status === "Scheduled"
  const c = useAuctionCountdown(auctionTime(upcoming ? a.startAt : a.endAt))
  return (
    <span className={cn("tabular-nums", c.urgent && "font-semibold text-error")}>
      {c.done ? "Closing…" : `${upcoming ? "Opens in" : "Closes in"} ${c.text}`}
    </span>
  )
}
