import { useLocation, useNavigate } from "react-router-dom"
import { useIsSignedIn } from "@/stores/auth"
import type { AuctionState, Product } from "@/data/types"
import type { PlaceBidAnswer } from "@/lib/bids"
import { openBidDialog, type BidTarget } from "@/stores/bid-dialog"

/** "Place bid": signed-out visitors sign in first and come back here; signed-in customers get the bid dialog. */
export function usePlaceBid() {
  const signedIn = useIsSignedIn()
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  return (target: BidTarget) => {
    if (!signedIn) {
      navigate(`/login?next=${encodeURIComponent(pathname + search)}`)
      return
    }
    openBidDialog(target)
  }
}

/** The bid dialog's target for a lot page (product + live auction state). */
export const lotBidTarget = (product: Product, auction: AuctionState, onPlaced?: (answer: PlaceBidAnswer) => void): BidTarget => ({
  productId: product.id,
  title: product.title,
  image: product.images[0] ?? null,
  physical: product.type === "physical",
  auction,
  onPlaced,
})
