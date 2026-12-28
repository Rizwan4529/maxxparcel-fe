import { create } from "zustand"
import { api, apiRequest } from "@/lib/api"
import { parseApiDate } from "@/lib/format"
import { toAuctionState, toSpin, type ApiAuctionState, type ApiProduct } from "@/data/adapters"
import type { AuctionState, ProductSpin } from "@/data/types"

/* ---------- Auctions (cards and headers) ---------- */

export type AuctionStatus = "Live" | "Scheduled" | "Ended"

export type AuctionCard = {
  id: number
  title: string
  description: string | null
  status: AuctionStatus
  start_at: string | null
  end_at: string | null
  cover_image: string | null
  preview_images: string[]
  lots_count: number
  bids_count: number
  sold_count?: number
}

export type PastLot = {
  auction_lot_id: number
  lot_id: number
  slug: string
  title: string
  status: "Sold" | "Not Sold"
  sold_price: number | null
  highest_bid: number | null
  total_bids: number
  starting_price: string
  main_image: string | null
  product_type: string
  available_to_buy: boolean
}

export type PastAuction = {
  id: number
  title: string
  description: string | null
  status: "Ended"
  start_at: string | null
  end_at: string | null
  total_lots: number
  total_bids: number
  bidders: number
  cover_image: string | null
  preview_images: string[]
  top_sale: { lot_id: number; title: string; sold_price: number; main_image: string | null } | null
  lots?: PastLot[]
}

export const getAuctions = (status: "Live" | "Scheduled", signal?: AbortSignal) =>
  apiRequest<AuctionCard[]>("marketplace/v1/auction/public/", {
    auth: false,
    signal,
    query: { api_type: "list", status, order_by: "start_date", order: status === "Scheduled" ? "asc" : "desc", limit: 24 },
  })

export const getAuction = (id: number, signal?: AbortSignal) =>
  api<AuctionCard>("marketplace/v1/auction/public/", { auth: false, signal, query: { id } })

/** The live auction, else the next one to start (empty object when there is neither). */
export const getLatestAuction = (signal?: AbortSignal) =>
  api<AuctionCard | Record<string, never>>("marketplace/v1/auction/public/", { auth: false, signal, query: { api_type: "latest" } })

export const getPastAuctions = (offset = 0, signal?: AbortSignal) =>
  apiRequest<PastAuction[]>("marketplace/v1/auction/past/public/", { auth: false, signal, query: { limit: 12, offset } })

export const getPastAuction = (id: number, signal?: AbortSignal) =>
  api<PastAuction>("marketplace/v1/auction/past/public/", { auth: false, signal, query: { id } })

/* ---------- Lots of one auction ---------- */

export type ApiAuctionLot = ApiProduct & { lot_id: number; auction: ApiAuctionState }

export type AuctionLotCard = {
  auctionLotId: number
  productId: number
  slug: string
  title: string
  brand: string
  image: string | null
  categoryName: string | null
  type: "physical" | "service"
  auction: AuctionState
  spin?: ProductSpin
}

export const toLotCard = (l: ApiAuctionLot): AuctionLotCard => ({
  auctionLotId: l.id,
  productId: l.lot_id,
  slug: l.slug || String(l.lot_id),
  title: l.title,
  brand: l.brand ?? "",
  image: l.main_image,
  categoryName: l.category?.name ?? null,
  type: l.product_type === "Physical" ? "physical" : "service",
  auction: toAuctionState(l.auction),
  spin: toSpin(l),
})

export type LotQuery = { q?: string; cat?: string; type?: string; min?: number; max?: number; no_bids?: boolean; sort?: string }

export const LOT_PAGE_SIZE = 12

export async function getAuctionLots(auctionId: number, query: LotQuery, offset: number, signal?: AbortSignal) {
  const { data, count } = await apiRequest<ApiAuctionLot[]>("marketplace/v1/lot/public/", {
    auth: false,
    signal,
    query: {
      auction: auctionId,
      q: query.q,
      cat: query.cat,
      type: query.type,
      min: query.min,
      max: query.max,
      no_bids: query.no_bids ? 1 : undefined,
      sort: query.sort,
      limit: LOT_PAGE_SIZE,
      offset,
    },
  })
  return { lots: (data ?? []).map(toLotCard), count: count ?? 0 }
}

export type LotFilterOptions = {
  categories: { id: number; name: string; slug: string }[]
  types: string[]
  price: { min: number | null; max: number | null }
}

export const getLotFilterOptions = (auctionId: number, signal?: AbortSignal) =>
  api<LotFilterOptions>("marketplace/v1/lot/public/", { auth: false, signal, query: { auction: auctionId, filter_options: 1 } })

/* ---------- Bid history ---------- */

export type BidHistory = {
  auction_lot_id: number
  auction_status: AuctionStatus
  total_bids: number
  bidders: number
  current_bid: number | null
  you_lead: boolean | null
  bids: { id: number; bidder: string; is_you: boolean; amount: number; created_at: string }[]
}

export const getBidHistory = (auctionLotId: number, signal?: AbortSignal) =>
  api<BidHistory>("bid/v1/history/public/", { signal, query: { auction_lot: auctionLotId } })

/* ---------- Times ---------- */

const zoned = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZoneName: "short",
})

/** "Wed, Dec 17, 6:55 PM EST" in the visitor's own time zone. */
export const formatAuctionTime = (value: string | null) => (value ? zoned.format(parseApiDate(value)) : "")

export const auctionTime = (value: string | null) => (value ? parseApiDate(value) : null)

/** The moment the countdown counts to: the start for upcoming auctions, else the end. */
export function countdownTarget(a: { status: AuctionStatus; start_at?: string | null; end_at?: string | null; startAt?: string | null; endAt?: string | null }) {
  const start = a.start_at ?? a.startAt ?? null
  const end = a.end_at ?? a.endAt ?? null
  return auctionTime(a.status === "Scheduled" ? start : end)
}

/* ---------- The header's "Auctions" link (live dot) ---------- */

type LiveState = { live: boolean; loaded: boolean }
export const useAuctionPresence = create<LiveState>()(() => ({ live: false, loaded: false }))

let presence: Promise<void> | null = null

/** Whether an auction is live right now (header dot, homepage section). Loaded once per visit. */
export function loadAuctionPresence(force = false) {
  if (presence && !force) return presence
  presence = getLatestAuction()
    .then((a) => useAuctionPresence.setState({ live: "status" in a && a.status === "Live", loaded: true }))
    .catch(() => {
      presence = null
      useAuctionPresence.setState({ loaded: true })
    })
  return presence
}

/** A product's auction state, fresh from the server (product page polling). */
export async function getLotAuctionState(productId: string, signal?: AbortSignal) {
  const p = await api<ApiProduct>("marketplace/v1/product/public/", { auth: false, signal, query: { id: productId } })
  return p.auction ? toAuctionState(p.auction) : null
}
