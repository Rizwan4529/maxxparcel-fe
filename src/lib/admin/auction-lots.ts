import type { LotRow } from "@/lib/admin/auctions"
import type { ProductType } from "@/lib/admin/catalogue"

/** A lot while the auction editor is open (inputs kept as text). */
export type DraftLot = {
  product: { id: number; title: string; thumbnail: string | null; product_type: ProductType }
  startingBid: string
  reserve: string
  totalBids: number
  currentBid: number | null
}

/** Validation message for a lot, or null */
export function lotError(lot: DraftLot) {
  const start = Number(lot.startingBid)
  if (!lot.startingBid || !Number.isInteger(start) || start < 1) return "Enter a starting bid of $1 or more"
  if (lot.reserve && (!Number.isInteger(Number(lot.reserve)) || Number(lot.reserve) < start)) return "The lowest price you'll accept can't be under the starting bid"
  return null
}

export const toDraftLot = (row: LotRow): DraftLot => ({
  product: { id: row.product.id, title: row.product.title, thumbnail: row.product.thumbnail, product_type: row.product.product_type },
  startingBid: String(row.starting_bid),
  reserve: row.reserve_price ? String(row.reserve_price) : "",
  totalBids: row.total_bids,
  currentBid: row.current_bid,
})

export const toLotInput = (lot: DraftLot) => ({
  product: lot.product.id,
  starting_bid: Number(lot.startingBid),
  reserve_price: lot.reserve ? Number(lot.reserve) : null,
})
