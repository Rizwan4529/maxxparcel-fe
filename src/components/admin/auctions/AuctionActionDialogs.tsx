import { TriangleAlert } from "lucide-react"
import { ConfirmDialog } from "@/components/admin/ConfirmDialog"
import { AUCTIONS_KEY, endAuction, startAuction, type AuctionRow } from "@/lib/admin/auctions"
import { useAdminMutation } from "@/lib/admin/query"

type Props = { auction: AuctionRow | null; onOpenChange: (open: boolean) => void; otherLive?: AuctionRow | null }

/** "Start now": the auction goes live at once and bidders are told. Only one auction can be live. */
export function StartAuctionDialog({ auction, onOpenChange, otherLive }: Props) {
  const start = useAdminMutation((id: number) => startAuction(id), { invalidate: [AUCTIONS_KEY] })
  const blocked = otherLive && otherLive.id !== auction?.id
  return (
    <ConfirmDialog
      open={!!auction}
      onOpenChange={onOpenChange}
      destructive={false}
      title={`Start “${auction?.title ?? ""}” now?`}
      description={
        <>
          It goes live straight away and everyone who saved or bid on its products is told. {auction?.total_lots ?? 0} lots, {auction?.total_bids ?? 0} bids placed so far.
        </>
      }
      confirmLabel="Start auction"
      onConfirm={() => (auction ? start.mutateAsync(auction.id) : Promise.resolve())}
    >
      {blocked && (
        <p className="flex gap-2 rounded-xl bg-warning/10 p-3 text-sm text-warning-ink">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            “{otherLive.title}” is live right now. Only one auction can run at a time, so end it first or this will be refused.
          </span>
        </p>
      )}
    </ConfirmDialog>
  )
}

/** "End now": closes the auction; winners are charged and told a few seconds later. */
export function EndAuctionDialog({ auction, onOpenChange }: Props) {
  const end = useAdminMutation((id: number) => endAuction(id), { invalidate: [AUCTIONS_KEY] })
  const early = auction?.stage === "Scheduled"
  return (
    <ConfirmDialog
      open={!!auction}
      onOpenChange={onOpenChange}
      title={`End “${auction?.title ?? ""}” now?`}
      description={
        early
          ? "It hasn't started yet. Ending it closes it for good: pre-bids are settled and products without bids go back to Buy It Now."
          : "Bidding closes at once. Winners are charged through Stripe and told a few seconds later, and products without bids go back to Buy It Now. This can't be undone."
      }
      confirmLabel="End auction"
      onConfirm={() => (auction ? end.mutateAsync(auction.id) : Promise.resolve())}
    />
  )
}
