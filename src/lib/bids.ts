import { create } from "zustand"
import { api, apiRequest } from "@/lib/api"
import { toAuctionState, type ApiAuctionState } from "@/data/adapters"
import type { AuctionState } from "@/data/types"

/* ---------- Placing a bid (bid/v1/...) ---------- */

export type SavedCard = { id: string; brand: string; last4: string; exp_month: number; exp_year: number }

/** Cards the customer already bid with (Stripe display details only). */
export const getBidCards = (signal?: AbortSignal) => api<SavedCard[]>("bid/v1/cards/", { signal })

/** A Stripe SetupIntent for saving a new card for bidding (the card is only charged if the customer wins). */
export const createBidSetupIntent = () =>
  api<{ client_secret: string }>("bid/v1/setup/intent/", { method: "POST", body: {} })

export type PlaceBidInput = {
  amount: number
  auctionId: number
  productId: string
  paymentMethodId: string
  shippingAddressId?: number | null
}

export type PlaceBidAnswer = { leading: boolean; current_bid: number; your_max_bid: number; next_minimum_bid: number }

/** Every amount and rule is checked on the server; the message is its own ("You're the highest bidder at $X"). */
export const placeBid = ({ amount, auctionId, productId, paymentMethodId, shippingAddressId }: PlaceBidInput) =>
  apiRequest<PlaceBidAnswer>("bid/v1/setup/method/", {
    method: "POST",
    body: {
      amount,
      auction_id: auctionId,
      lot_id: Number(productId),
      payment_method_id: paymentMethodId,
      ...(shippingAddressId ? { shipping_address_id: shippingAddressId } : {}),
    },
  })

/* ---------- The customer's bids (customer/v1/bidding/history/) ---------- */

type ApiMyBid = {
  id: number
  lot_id: number
  slug: string | null
  title: string
  main_image: string | null
  product_type: string
  status: "Pending" | "Won" | "Lost"
  is_leading: boolean
  your_max_bid: number | null
  customer_bids_placed: number[]
  auction_state: ApiAuctionState
  order_id: number | null
  payment_failure: string | null
}

export type MyBid = {
  productId: string
  slug: string
  title: string
  image: string | null
  physical: boolean
  /** Pending while the auction is open; Won / Lost after it */
  status: "Pending" | "Won" | "Lost"
  leading: boolean
  yourBid: number | null
  bidsPlaced: number
  auction: AuctionState
  orderId: number | null
  /** A win that fell through: the card couldn't be charged, so the lot went to the next bidder */
  paymentFailure: string | null
}

const toMyBid = (b: ApiMyBid): MyBid => ({
  productId: String(b.lot_id),
  slug: b.slug || String(b.lot_id),
  title: b.title,
  image: b.main_image,
  physical: b.product_type === "Physical",
  status: b.status,
  leading: b.is_leading,
  yourBid: b.your_max_bid,
  bidsPlaced: b.customer_bids_placed?.length ?? 0,
  auction: toAuctionState(b.auction_state),
  orderId: b.order_id,
  paymentFailure: b.payment_failure,
})

export const MY_BIDS_PAGE = 10

export async function getMyBids(state: "active" | "past", offset = 0, signal?: AbortSignal) {
  const { data, count } = await apiRequest<ApiMyBid[]>("customer/v1/bidding/history/", {
    signal,
    query: { state, limit: MY_BIDS_PAGE, offset },
  })
  return { bids: (data ?? []).map(toMyBid), count: count ?? 0 }
}

/* ---------- Where the signed-in customer stands on open lots (cards and lot pages) ---------- */

type Standing = { leading: boolean; yourBid: number | null }
type StandingState = { byLot: Record<number, Standing>; loaded: boolean }

/** auction_lot_id -> leading / outbid, for the badges on lot cards. Loaded on auction pages while signed in. */
export const useBidStanding = create<StandingState>()(() => ({ byLot: {}, loaded: false }))

let standingRequest: Promise<void> | null = null

/** Loads once however many cards ask at the same time. */
export function loadBidStanding() {
  standingRequest ??= fetchBidStanding().finally(() => {
    standingRequest = null
  })
  return standingRequest
}

async function fetchBidStanding() {
  try {
    const { bids } = await getMyBids("active", 0)
    const more = bids.length === MY_BIDS_PAGE ? (await apiRequest<ApiMyBid[]>("customer/v1/bidding/history/", { query: { state: "active", limit: 100, offset: MY_BIDS_PAGE } })).data ?? [] : []
    const all = [...bids, ...more.map(toMyBid)]
    useBidStanding.setState({
      loaded: true,
      byLot: Object.fromEntries(all.map((b) => [b.auction.auctionLotId, { leading: b.leading, yourBid: b.yourBid }])),
    })
  } catch {
    useBidStanding.setState({ loaded: true })
  }
}

export const clearBidStanding = () => useBidStanding.setState({ byLot: {}, loaded: false })
