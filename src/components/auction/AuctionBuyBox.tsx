import { Link } from "react-router-dom"
import { CalendarCheck, Eye, EyeOff, Gavel, Info, Truck } from "lucide-react"
import type { AuctionState, Product } from "@/data/types"
import { getCategoryBySlug } from "@/data"
import { Button } from "@/components/ui/button"
import { AuctionStatusChip } from "@/components/auction/AuctionBits"
import { useAuctionCountdown } from "@/hooks/use-auction-countdown"
import { useToggleWishlist } from "@/hooks/use-toggle-wishlist"
import { useIsWishlisted } from "@/stores/wishlist"
import { usePlaceBid } from "@/hooks/use-place-bid"
import { auctionTime, formatAuctionTime } from "@/lib/auctions"
import { formatCount, formatPrice } from "@/lib/format"
import { cn } from "@/lib/utils"

/** Replaces BuyBox on a lot page: current bid, next minimum bid, bid count, countdown and Place bid. */
export function AuctionBuyBox({
  product,
  auction: a,
  onZero,
  onShowHistory,
}: {
  product: Product
  auction: AuctionState
  onZero: () => void
  onShowHistory: () => void
}) {
  const category = getCategoryBySlug(product.category)
  const ended = a.status === "Ended"
  const upcoming = a.status === "Scheduled"
  const hasBids = a.totalBids > 0 && a.currentBid !== null
  const target = auctionTime(upcoming ? a.startAt : a.endAt)
  const c = useAuctionCountdown(ended ? null : target, onZero)
  const placeBid = usePlaceBid(product)
  const toggleWishlist = useToggleWishlist()
  const watching = useIsWishlisted(product.id)

  return (
    <div className="flex flex-col gap-5">
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">
          {product.brand}
          {category && (
            <>
              {" "}in{" "}
              <Link to={`/category/${category.slug}`} className="font-medium text-primary hover:underline">
                {category.name}
              </Link>
            </>
          )}
        </p>
        <h1 className="text-[1.75rem] leading-[1.1] text-balance sm:text-4xl">{product.title}</h1>
        <Link
          to={`/auction/${a.auctionId}`}
          className="inline-flex max-w-full items-center gap-2 rounded-full border bg-card py-1 pr-3.5 pl-1 text-sm transition-colors hover:border-primary/50"
        >
          <AuctionStatusChip status={a.status} />
          <span className="truncate">
            Lot in <span className="font-semibold">{a.auctionTitle}</span>
          </span>
        </Link>
      </div>

      {product.shortDescription && <p className="leading-relaxed text-muted-foreground">{product.shortDescription}</p>}

      <section aria-label="Bidding" className="overflow-hidden rounded-3xl border bg-card shadow-soft">
        {ended ? (
          <EndedResult auction={a} />
        ) : (
          <>
            <div className="grid gap-5 p-5 sm:grid-cols-[1fr_auto] sm:items-end sm:p-6">
              <div>
                <p className="text-sm font-medium text-muted-foreground">{hasBids ? "Current bid" : "Starting bid"}</p>
                <p className="mt-1 font-price text-4xl leading-none" aria-live="polite">
                  {formatPrice(hasBids ? a.currentBid! : a.startingBid)}
                </p>
                <button type="button" onClick={onShowHistory} className="mt-2 text-sm font-medium text-primary hover:underline">
                  {a.totalBids === 0 ? "No bids yet, be the first" : `${formatCount(a.totalBids)} ${a.totalBids === 1 ? "bid" : "bids"} so far`}
                </button>
              </div>
              <div className="rounded-2xl bg-secondary/70 px-4 py-3 sm:text-right">
                <p className="text-xs font-semibold text-muted-foreground">Next minimum bid</p>
                <p className="font-price text-xl text-primary">{formatPrice(a.nextMinimumBid)}</p>
                <p className="text-xs text-muted-foreground">Bids go up in {formatPrice(a.bidIncrement)} steps</p>
              </div>
            </div>

            <div
              role="timer"
              aria-label={c.done ? "Closing now" : `${upcoming ? "Opens in" : "Closes in"} ${c.spoken}`}
              className={cn(
                "flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-y px-5 py-3.5 text-sm sm:px-6",
                c.urgent ? "border-error/25 bg-error/8 text-error" : "bg-muted/40",
              )}
            >
              <span className="font-semibold">
                {c.done ? (upcoming ? "Opening…" : "Closing…") : upcoming ? "Bidding opens in" : c.urgent ? "Closing soon" : "Bidding closes in"}
                {!c.done && <span className="ml-2 font-price text-base tabular-nums" aria-hidden>{c.text}</span>}
              </span>
              <span className={cn("text-xs", c.urgent ? "text-error/80" : "text-muted-foreground")}>
                {formatAuctionTime(upcoming ? a.startAt : a.endAt)}
              </span>
            </div>

            <div className="space-y-3 p-5 sm:p-6">
              <Button size="xl" variant="gradient" className="h-12 w-full text-base" disabled={!a.acceptingBids} onClick={placeBid}>
                <Gavel data-icon="inline-start" />
                {a.acceptingBids ? `Bid ${formatPrice(a.nextMinimumBid)} or more` : "Bidding is closed"}
              </Button>
              <Button
                size="xl"
                variant="outline"
                className="w-full bg-card"
                aria-pressed={watching}
                onClick={() => toggleWishlist(product)}
              >
                {watching ? <EyeOff data-icon="inline-start" /> : <Eye data-icon="inline-start" />}
                {watching ? "Stop watching" : "Watch this lot"}
              </Button>
              <p className="flex gap-2 text-xs leading-relaxed text-muted-foreground">
                <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                Enter the most you'd pay. We bid for you in steps, only as much as it takes to keep you in the lead.
              </p>
            </div>
          </>
        )}
      </section>

      <div className="rounded-2xl border bg-card p-4 text-sm">
        {product.type === "service" ? (
          <div className="flex gap-3">
            <CalendarCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
            <p>
              <span className="font-semibold">If you win, we'll email you to book the kickoff.</span>{" "}
              <span className="text-muted-foreground">Your card is charged your winning bid plus tax when the auction closes.</span>
            </p>
          </div>
        ) : (
          <div className="flex gap-3">
            <Truck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
            <p>
              <span className="font-semibold">Ships to the address you bid with.</span>{" "}
              <span className="text-muted-foreground">
                If you win, your card is charged your winning bid plus shipping and tax when the auction closes.
              </span>
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

function EndedResult({ auction: a }: { auction: AuctionState }) {
  const sold = a.result === "Sold"
  return (
    <div className="p-5 sm:p-6">
      <p className="text-sm font-medium text-muted-foreground">{sold ? "Sold for" : "This lot didn't sell"}</p>
      <p className={cn("mt-1 font-price text-4xl leading-none", sold ? "text-success-ink" : "text-muted-foreground")}>
        {formatPrice(sold && a.soldPrice !== null ? a.soldPrice : (a.currentBid ?? a.startingBid))}
      </p>
      <p className="mt-3 text-sm text-muted-foreground">
        {sold
          ? `Won after ${formatCount(a.totalBids)} ${a.totalBids === 1 ? "bid" : "bids"}. Bidding closed ${formatAuctionTime(a.endAt)}.`
          : a.totalBids > 0
            ? `Highest bid ${formatPrice(a.currentBid ?? a.startingBid)}. Bidding closed ${formatAuctionTime(a.endAt)}.`
            : `No bids came in before it closed ${formatAuctionTime(a.endAt)}.`}
      </p>
      <Button size="xl" variant="outline" className="mt-5 w-full bg-card" asChild>
        <Link to="/auctions">See live and upcoming auctions</Link>
      </Button>
    </div>
  )
}
