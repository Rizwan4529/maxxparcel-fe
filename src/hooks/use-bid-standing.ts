import { useEffect } from "react"
import { clearBidStanding, loadBidStanding, useBidStanding } from "@/lib/bids"
import { useIsSignedIn } from "@/stores/auth"

/**
 * Where the signed-in customer stands on one auction lot (leading / outbid), for lot card badges.
 * The first card on a page loads the customer's open bids once; signing out clears them.
 */
export function useLotStanding(auctionLotId: number) {
  const signedIn = useIsSignedIn()
  const loaded = useBidStanding((s) => s.loaded)
  const standing = useBidStanding((s) => s.byLot[auctionLotId])

  useEffect(() => {
    if (!signedIn) {
      if (loaded) clearBidStanding()
      return
    }
    if (!loaded) void loadBidStanding()
  }, [signedIn, loaded])

  return signedIn ? (standing ?? null) : null
}
