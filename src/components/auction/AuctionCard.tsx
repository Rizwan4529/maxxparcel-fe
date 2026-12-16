import { Link } from "react-router-dom"
import { Gavel, Layers, Trophy } from "lucide-react"
import { AuctionStatusChip, AuctionTimer } from "@/components/auction/AuctionBits"
import { countdownTarget, formatAuctionTime, type AuctionCard as Auction, type PastAuction } from "@/lib/auctions"
import { formatCount, formatPrice } from "@/lib/format"
import { cn } from "@/lib/utils"

/** The cover: the auction's own image, else its first lot photo with up to three more lots beside it. */
function Collage({ cover, previews, title }: { cover: string | null; previews: string[]; title: string }) {
  const main = cover ?? previews[0] ?? null
  const side = previews.filter((src) => src !== main).slice(0, 3)
  if (!main) {
    return (
      <div className="grid size-full place-items-center bg-gradient-to-br from-lavender to-secondary text-primary dark:from-brand-deep/40 dark:to-night">
        <Gavel className="size-10" aria-hidden />
      </div>
    )
  }
  return (
    <div className={cn("absolute inset-0 grid gap-0.5", side.length > 0 && "grid-cols-[2fr_1fr]")}>
      <div className="relative min-h-0 overflow-hidden">
        <img src={main} alt={title} loading="lazy" className="absolute inset-0 size-full object-cover transition-[scale] duration-700 ease-out group-hover:scale-105" />
      </div>
      {side.length > 0 && (
        <div className="grid min-h-0 gap-0.5" style={{ gridTemplateRows: `repeat(${side.length}, minmax(0, 1fr))` }}>
          {side.map((src) => (
            <div key={src} className="relative min-h-0 overflow-hidden">
              <img src={src} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

const cardClass =
  "group relative flex h-full flex-col overflow-hidden rounded-3xl border bg-card shadow-soft transition-[box-shadow,translate] duration-300 hover:-translate-y-1 hover:shadow-lift"

/** A live or upcoming auction: cover, status, countdown, lots and bids. */
export function AuctionCard({ auction, onStatusChange }: { auction: Auction; onStatusChange?: () => void }) {
  const upcoming = auction.status === "Scheduled"
  return (
    <article className={cardClass}>
      <div className="relative aspect-[16/10] overflow-hidden bg-muted">
        <Collage cover={auction.cover_image} previews={auction.preview_images} title={auction.title} />
        <AuctionStatusChip status={auction.status} className="absolute top-3 left-3 shadow-soft" />
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <h3 className="font-heading text-lg leading-snug font-bold">
          <Link to={`/auction/${auction.id}`} className="outline-none after:absolute after:inset-0 hover:text-primary focus-visible:underline">
            {auction.title}
          </Link>
        </h3>
        <p className="text-sm text-muted-foreground">
          {upcoming ? "Starts" : "Ends"} {formatAuctionTime(upcoming ? auction.start_at : auction.end_at)}
        </p>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="flex items-center gap-3 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Layers className="size-4" aria-hidden /> {formatCount(auction.lots_count)} {auction.lots_count === 1 ? "lot" : "lots"}
            </span>
            {!upcoming && (
              <span className="inline-flex items-center gap-1.5">
                <Gavel className="size-4" aria-hidden /> {formatCount(auction.bids_count)} {auction.bids_count === 1 ? "bid" : "bids"}
              </span>
            )}
          </p>
          <AuctionTimer status={auction.status} target={countdownTarget(auction)} onZero={onStatusChange} className="relative" />
        </div>
      </div>
    </article>
  )
}

/** An ended auction: when it closed, lots, bids and the top sale. */
export function PastAuctionCard({ auction }: { auction: PastAuction }) {
  return (
    <article className={cardClass}>
      <div className="relative aspect-[16/10] overflow-hidden bg-muted">
        <Collage cover={auction.cover_image} previews={auction.preview_images} title={auction.title} />
        <AuctionStatusChip status="Ended" className="absolute top-3 left-3 bg-card/90 shadow-soft backdrop-blur" />
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <h3 className="font-heading text-lg leading-snug font-bold">
          <Link to={`/auction/${auction.id}`} className="outline-none after:absolute after:inset-0 hover:text-primary focus-visible:underline">
            {auction.title}
          </Link>
        </h3>
        <p className="text-sm text-muted-foreground">Ended {formatAuctionTime(auction.end_at)}</p>
        <p className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Layers className="size-4" aria-hidden /> {formatCount(auction.total_lots)} lots
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Gavel className="size-4" aria-hidden /> {formatCount(auction.total_bids)} bids
          </span>
        </p>
        {auction.top_sale && (
          <div className="mt-auto flex items-center gap-3 rounded-2xl bg-secondary/70 p-2.5 pr-3">
            {auction.top_sale.main_image ? (
              <img src={auction.top_sale.main_image} alt="" loading="lazy" className="size-11 shrink-0 rounded-xl object-cover" />
            ) : (
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-card text-primary">
                <Trophy className="size-5" aria-hidden />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-muted-foreground">Top sale</p>
              <p className="truncate text-sm font-medium">{auction.top_sale.title}</p>
            </div>
            <p className="font-price text-base text-primary">{formatPrice(auction.top_sale.sold_price)}</p>
          </div>
        )}
      </div>
    </article>
  )
}

export function AuctionCardSkeleton() {
  return (
    <div className="flex flex-col overflow-hidden rounded-3xl border bg-card" aria-hidden>
      <div className="aspect-[16/10] animate-pulse bg-muted" />
      <div className="space-y-3 p-5">
        <div className="h-5 w-3/4 animate-pulse rounded bg-muted" />
        <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
        <div className="flex justify-between pt-2">
          <div className="h-5 w-24 animate-pulse rounded bg-muted" />
          <div className="h-8 w-32 animate-pulse rounded-full bg-muted" />
        </div>
      </div>
    </div>
  )
}
