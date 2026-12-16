import { Gavel } from "lucide-react"
import type { AuctionState, Product } from "@/data/types"
import { Button } from "@/components/ui/button"
import { lotBidTarget, usePlaceBid } from "@/hooks/use-place-bid"
import { useAuctionCountdown } from "@/hooks/use-auction-countdown"
import { auctionTime } from "@/lib/auctions"
import { formatPrice } from "@/lib/format"
import { cn } from "@/lib/utils"

/** Sticky bid bar on small screens (lot pages), in place of MobileBuyBar. */
export function AuctionMobileBar({ product, auction: a, onBidPlaced }: { product: Product; auction: AuctionState; onBidPlaced: () => void }) {
  const openBid = usePlaceBid()
  const placeBid = () => openBid(lotBidTarget(product, a, onBidPlaced))
  const upcoming = a.status === "Scheduled"
  const c = useAuctionCountdown(a.status === "Ended" ? null : auctionTime(upcoming ? a.startAt : a.endAt))
  const hasBids = a.totalBids > 0 && a.currentBid !== null
  if (a.status === "Ended") return null

  return (
    <div className="glass fixed inset-x-0 bottom-0 z-40 border-t pb-[env(safe-area-inset-bottom)] md:hidden">
      <div className="flex h-16 items-center gap-3 px-4">
        <div className="min-w-0 flex-1">
          <p className="flex items-baseline gap-2">
            <span className="font-price text-lg leading-none">{formatPrice(hasBids ? a.currentBid! : a.startingBid)}</span>
            <span className="text-xs text-muted-foreground">{hasBids ? `${a.totalBids} ${a.totalBids === 1 ? "bid" : "bids"}` : "starting bid"}</span>
          </p>
          <p className={cn("mt-1 truncate text-xs tabular-nums", c.urgent ? "font-semibold text-error" : "text-muted-foreground")}>
            {c.done ? "Closing…" : `${upcoming ? "Opens in" : "Closes in"} ${c.text}`}
          </p>
        </div>
        <Button size="xl" variant="gradient" disabled={!a.acceptingBids} onClick={placeBid}>
          <Gavel data-icon="inline-start" /> Place bid
        </Button>
      </div>
    </div>
  )
}
