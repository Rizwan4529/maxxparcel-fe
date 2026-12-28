import { Link } from "react-router-dom"
import { Gavel, ImageOff, Timer } from "lucide-react"
import { SpinCardMedia } from "@/components/spin/SpinCardMedia"
import { useAuctionCountdown } from "@/hooks/use-auction-countdown"
import { useLotStanding } from "@/hooks/use-bid-standing"
import { auctionTime, type AuctionLotCard, type PastLot } from "@/lib/auctions"
import { formatCount, formatPrice } from "@/lib/format"
import { cn } from "@/lib/utils"

const cardClass =
  "group relative flex h-full flex-col overflow-hidden rounded-2xl border bg-card shadow-soft transition-[box-shadow,translate] duration-300 hover:-translate-y-1 hover:shadow-lift"

function LotImage({ src, title }: { src: string | null; title: string }) {
  return (
    <div className="relative aspect-[4/3] overflow-hidden bg-muted">
      {src ? (
        <img src={src} alt={title} loading="lazy" className="absolute inset-0 size-full object-cover transition-[scale] duration-700 ease-out group-hover:scale-105" />
      ) : (
        <div className="grid size-full place-items-center text-muted-foreground">
          <ImageOff className="size-8" aria-hidden />
        </div>
      )}
    </div>
  )
}

/** Time left on a lot card: "2d 04:12:09", red in the last hour. */
function TimeLeft({ status, startAt, endAt }: { status: "Live" | "Scheduled" | "Ended"; startAt: string | null; endAt: string | null }) {
  const target = auctionTime(status === "Scheduled" ? startAt : endAt)
  const c = useAuctionCountdown(status === "Ended" ? null : target)
  if (status === "Ended") return <span className="text-muted-foreground">Bidding closed</span>
  return (
    <span className={cn("inline-flex items-center gap-1.5", c.urgent ? "font-semibold text-error" : "text-muted-foreground")}>
      <Timer className="size-4" aria-hidden />
      <span className="sr-only">{status === "Scheduled" ? "Starts in" : "Time left"}</span>
      <span className="tabular-nums">{c.done ? "Closing…" : `${status === "Scheduled" ? "Opens in " : ""}${c.text}`}</span>
    </span>
  )
}

/** A lot in a live or upcoming auction: current bid (or starting bid), bid count and time left. */
export function LotCard({ lot }: { lot: AuctionLotCard }) {
  const a = lot.auction
  const hasBids = a.totalBids > 0 && a.currentBid !== null
  const standing = useLotStanding(a.auctionLotId)
  return (
    <article className={cardClass}>
      <div className="relative">
        <LotImage src={lot.image} title={lot.title} />
        {lot.spin && <SpinCardMedia spin={lot.spin} title={lot.title} buttonClassName="right-3 bottom-3" />}
        {standing && a.status !== "Ended" && (
          <span
            className={cn(
              "absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold shadow-soft backdrop-blur",
              standing.leading ? "bg-success text-white" : "bg-warning text-white",
            )}
          >
            <span className="size-1.5 rounded-full bg-white" aria-hidden />
            {standing.leading ? "You're winning" : "Outbid"}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <p className="text-xs font-medium text-muted-foreground">{lot.categoryName ?? lot.brand}</p>
        <h3 className="font-sans text-[0.95rem] leading-snug font-semibold tracking-normal">
          <Link to={`/product/${lot.slug}`} className="line-clamp-2 outline-none after:absolute after:inset-0 hover:text-primary focus-visible:underline">
            {lot.title}
          </Link>
        </h3>
        <div className="mt-auto space-y-2.5 pt-2">
          <div className="flex items-end justify-between gap-2">
            <div>
              <p className="text-xs text-muted-foreground">{hasBids ? "Current bid" : "Starting bid"}</p>
              <p className="font-price text-lg leading-tight">{formatPrice(hasBids ? a.currentBid! : a.startingBid)}</p>
            </div>
            <p className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground">
              <Gavel className="size-3.5" aria-hidden />
              {a.totalBids === 0 ? "No bids yet" : `${formatCount(a.totalBids)} ${a.totalBids === 1 ? "bid" : "bids"}`}
            </p>
          </div>
          <p className="border-t pt-2.5 text-sm">
            <TimeLeft status={a.status} startAt={a.startAt} endAt={a.endAt} />
          </p>
        </div>
      </div>
    </article>
  )
}

/** A lot of an ended auction: "Sold for $X", or unsold (with Buy now when it went back on sale). */
export function PastLotCard({ lot }: { lot: PastLot }) {
  const sold = lot.status === "Sold"
  return (
    <article className={cn(cardClass, !sold && "bg-card/70")}>
      <div className={cn(!sold && "opacity-80 grayscale-[35%]")}>
        <LotImage src={lot.main_image} title={lot.title} />
      </div>
      <span
        className={cn(
          "absolute top-3 left-3 rounded-full px-2.5 py-1 text-xs font-bold shadow-soft",
          sold ? "bg-success text-white" : "bg-card text-muted-foreground",
        )}
      >
        {sold ? "Sold" : "Not sold"}
      </span>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 className="font-sans text-[0.95rem] leading-snug font-semibold tracking-normal">
          <Link to={`/product/${lot.slug || lot.lot_id}`} className="line-clamp-2 outline-none after:absolute after:inset-0 hover:text-primary focus-visible:underline">
            {lot.title}
          </Link>
        </h3>
        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <div>
            <p className="text-xs text-muted-foreground">{sold ? "Sold for" : lot.highest_bid ? "Highest bid" : "Starting bid"}</p>
            <p className={cn("font-price text-lg leading-tight", sold ? "text-success-ink" : "text-muted-foreground")}>
              {formatPrice(sold ? (lot.sold_price ?? 0) : (lot.highest_bid ?? Number(lot.starting_price)))}
            </p>
          </div>
          <p className="text-xs text-muted-foreground">
            {formatCount(lot.total_bids)} {lot.total_bids === 1 ? "bid" : "bids"}
          </p>
        </div>
        {!sold && lot.available_to_buy && (
          <Link
            to={`/product/${lot.slug || lot.lot_id}`}
            className="relative z-10 mt-1 inline-flex h-9 items-center justify-center rounded-btn border border-primary/40 text-sm font-semibold text-primary transition-colors hover:bg-secondary"
          >
            Buy now
          </Link>
        )}
      </div>
    </article>
  )
}

export function LotCardSkeleton() {
  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border bg-card" aria-hidden>
      <div className="aspect-[4/3] animate-pulse bg-muted" />
      <div className="space-y-3 p-4">
        <div className="h-3 w-16 animate-pulse rounded bg-muted" />
        <div className="h-4 w-full animate-pulse rounded bg-muted" />
        <div className="flex justify-between">
          <div className="h-8 w-20 animate-pulse rounded bg-muted" />
          <div className="h-6 w-16 animate-pulse rounded-full bg-muted" />
        </div>
        <div className="h-4 w-24 animate-pulse rounded bg-muted" />
      </div>
    </div>
  )
}
