import { create } from "zustand"
import type { AuctionState } from "@/data/types"
import type { PlaceBidAnswer } from "@/lib/bids"

export type BidTarget = {
  productId: string
  title: string
  image: string | null
  physical: boolean
  auction: AuctionState
  /** Called after the server accepted the bid (the lot page refreshes its state and history) */
  onPlaced?: (answer: PlaceBidAnswer) => void
}

type BidDialogState = { target: BidTarget | null; open: boolean; /** Bumped on every open so the flow starts fresh */ session: number }

/** One bid dialog for the whole storefront, opened from lot pages, the mobile bar and the Bids tab. */
export const useBidDialog = create<BidDialogState>()(() => ({ target: null, open: false, session: 0 }))

export const openBidDialog = (target: BidTarget) => useBidDialog.setState((s) => ({ target, open: true, session: s.session + 1 }))
export const closeBidDialog = () => useBidDialog.setState({ open: false })
