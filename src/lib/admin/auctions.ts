import { adminRequest } from "@/lib/admin/api"
import type { ProductState, ProductType } from "@/lib/admin/catalogue"
import { deleteQuery } from "@/lib/admin/force-delete"

/** Admin auctions API: auctions, their lots, the live view, every bid and the results. */

export type AuctionStage = "Draft" | "Scheduled" | "Live" | "Ended" | "Settled"
export const AUCTION_STAGES: AuctionStage[] = ["Draft", "Scheduled", "Live", "Ended", "Settled"]
export type BidRule = "chart" | "fixed" | "free"

export type AuctionRow = {
  id: number
  title: string
  description: string
  image: string | null
  status: "Draft" | "Scheduled" | "Live" | "Ended"
  stage: AuctionStage
  /** Store time (US Eastern), as entered */
  start_date: string | null
  start_time: string | null
  end_date: string | null
  end_time: string | null
  /** The same moments, UTC "YYYY-MM-DD HH:MM:SS" */
  starts_at: string | null
  ends_at: string | null
  bid_rule: BidRule
  bid_interval: number | null
  total_lots: number
  total_bids: number
  sold_lots: number | null
  total_hammer: number
  automatic: boolean
  created_by: string | null
  created_at: string
  updated_at: string
}

export type ProductRef = { id: number; title: string; slug: string; product_type: ProductType; thumbnail: string | null; state: ProductState }
export type Person = { id: number; name: string; email: string }

export type LotRow = {
  auction_lot_id: number
  product: ProductRef
  starting_bid: number
  reserve_price: number | null
  total_bids: number
  current_bid: number | null
  sort_order: number
}

export type AuctionOverview = {
  counts: Record<AuctionStage, number>
  auto: { enabled: boolean; title: string; duration_days: number; gap_hours: number; queued_products: number; next_estimated_at: string | null }
  next: AuctionRow | null
  live: AuctionRow | null
}

export type LiveLot = LotRow & {
  bidders: number
  leader: Person | null
  reserve_met: boolean | null
  watchers: number
  last_bid_at: string | null
  sold: boolean
}
export type LiveAuction = AuctionRow & { lots: LiveLot[]; bidders: number; current_total: number }
export type LiveData = { server_time: string; auctions: LiveAuction[]; next: AuctionRow | null }

export type BidState = "Leading" | "Outbid" | "Won" | "Payment failed" | "Lost" | "Settling"
export const BID_STATES: BidState[] = ["Leading", "Outbid", "Won", "Payment failed", "Lost", "Settling"]
export type BidRow = {
  id: number
  amount: number
  max_amount: number | null
  is_auto: boolean
  created_at: string
  state: BidState
  auction: { id: number; title: string; status: string }
  product: { id: number; title: string; slug: string }
  auction_lot_id: number
  customer: Person | null
  payment: { status: string; reason: string | null; amount: number } | null
}

export type ResultLot = LotRow & {
  result: "Sold" | "Unsold" | "Settling"
  reason: string | null
  hammer: number | null
  highest_bid: number | null
  bidders: number
  winner: Person | null
  fell_through: number
  attempts: { customer: Person | null; amount: number; status: string; reason: string | null; at: string }[]
  order: { id: number; order_number: string | null } | null
  actionable: boolean
  queued: boolean
}
export type AuctionResults = {
  auction: AuctionRow
  settled: boolean
  summary: { lots: number; sold: number; unsold: number; total_hammer: number; charged: number; failed_payments: number }
  failures: { message: string; at: string; auction_lot_id: number | null }[]
  lots: ResultLot[]
}

export const AUCTIONS_KEY = ["admin", "auctions"] as const

export const listAuctions = (query: Record<string, string | number>, signal?: AbortSignal) =>
  adminRequest<AuctionRow[]>("marketplace/v1/auction/", { query: { ...query, api_type: "list" }, signal })

export const getOverview = async (signal?: AbortSignal) => (await adminRequest<AuctionOverview>("marketplace/v1/auction/overview/", { signal })).data

/** Create (status Draft or Scheduled goes in the query, as the API expects) or update */
export const saveAuction = (id: number | null, body: FormData | Record<string, unknown>, status?: "Draft" | "Scheduled") =>
  adminRequest<AuctionRow>("marketplace/v1/auction/", {
    method: id ? "PATCH" : "POST",
    query: { ...(id ? { id } : {}), ...(status ? { status } : {}) },
    body,
  })

export const deleteAuction = (id: number) => adminRequest("marketplace/v1/auction/", { method: "DELETE", query: { id } })
/** One or more at once; a refused delete answers with why (lib/admin/force-delete), `force` deletes anyway */
export const deleteAuctions = (ids: number[], force = false) => adminRequest("marketplace/v1/auction/", { method: "DELETE", query: deleteQuery(ids, force) })
/** Takes one product out of an auction; in a live one only with `force` (its bids are cancelled) */
export const removeAuctionLot = (auction: number, product: number, force = false) =>
  adminRequest("marketplace/v1/auction/lots/", { method: "DELETE", query: { auction, product, ...(force ? { force: "true" } : {}) } })
export const duplicateAuction = (id: number) => adminRequest<AuctionRow>("marketplace/v1/auction/duplicate/", { method: "POST", query: { id } })
export const startAuction = (id: number) => adminRequest("marketplace/v1/auction/start/mock/", { method: "PATCH", query: { id } })
export const endAuction = (id: number) => adminRequest("marketplace/v1/auction/end/mock/", { method: "PATCH", query: { id } })

export const getAuctionLots = async (auction: number, signal?: AbortSignal) =>
  (await adminRequest<{ auction: AuctionRow; editable: boolean; lots: LotRow[] }>("marketplace/v1/auction/lots/", { query: { auction }, signal })).data

export type LotInput = { product: number; starting_bid: number; reserve_price: number | null }
export const saveAuctionLots = (auction: number, lots: LotInput[]) =>
  adminRequest<{ auction: AuctionRow; editable: boolean; lots: LotRow[] }>("marketplace/v1/auction/lots/", { method: "PUT", query: { auction }, body: { lots } })

export const getLive = async (signal?: AbortSignal) => (await adminRequest<LiveData>("marketplace/v1/auction/live/", { signal })).data

export const listBids = (query: Record<string, string | number>, signal?: AbortSignal) =>
  adminRequest<BidRow[]>("marketplace/v1/bidding/bids/", { query, signal })

export const getResults = async (id: number, signal?: AbortSignal) =>
  (await adminRequest<AuctionResults>("marketplace/v1/auction/results/", { query: { id }, signal })).data

export type UnsoldAction = "buy_now" | "queue" | "relist"
export const actOnUnsold = (id: number, auctionLots: number[], action: UnsoldAction, target?: number) =>
  adminRequest<AuctionResults>("marketplace/v1/auction/results/", {
    method: "PATCH",
    query: { id },
    body: { auction_lots: auctionLots, action, ...(target ? { auction: target } : {}) },
  })

/** Products that can join an auction (published, in stock, in no other auction) */
export type PickableProduct = { id: number; title: string; thumbnail: string | null; product_type: ProductType; starting_price: string; price: string; category: { name: string } | null }
export const listPickable = async (search: string, signal?: AbortSignal) =>
  (
    await adminRequest<PickableProduct[]>("marketplace/v1/product/", {
      query: { api_type: "list", auction_pickable: "true", limit: 30, offset: 0, order: "desc", order_by: "updated_at", ...(search ? { search } : {}) },
      signal,
    })
  ).data
