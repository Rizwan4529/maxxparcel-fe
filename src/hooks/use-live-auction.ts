import { useRemote } from "@/hooks/use-remote"
import { useVisibleInterval } from "@/hooks/use-visible-interval"
import { getBidHistory, getLotAuctionState } from "@/lib/auctions"
import type { AuctionState } from "@/data/types"

/**
 * A product page's live auction: the bid history is polled every 10 seconds while the auction is open and the tab is
 * visible (Bidalot polls too), and the lot's state (current bid, next minimum bid) is fetched again whenever the
 * history shows a new bid or a new status. All amounts come from the server.
 */
export function useLiveAuction(productId: string, initial: AuctionState) {
  const history = useRemote(`history|${initial.auctionLotId}`, (signal) => getBidHistory(initial.auctionLotId, signal))
  const h = history.data
  const changed = h !== null && (h.total_bids !== initial.totalBids || h.auction_status !== initial.status)
  const fresh = useRemote(changed ? `lot|${productId}|${h.total_bids}|${h.auction_status}` : null, (signal) =>
    getLotAuctionState(productId, signal),
  )
  const auction = fresh.data ?? fresh.stale ?? initial
  useVisibleInterval(history.reload, 10_000, auction.status !== "Ended")

  return {
    auction,
    history: h,
    historyError: history.error,
    /** After a countdown hits zero: give the server a moment to open or close the auction, then check again */
    refresh: () => window.setTimeout(history.reload, 1500),
    reloadHistory: history.reload,
  }
}
