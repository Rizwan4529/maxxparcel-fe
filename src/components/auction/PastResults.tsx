import { useState, type ReactNode } from "react"
import { Gavel, Trophy, Users } from "lucide-react"
import { PastLotCard, LotCardSkeleton } from "@/components/auction/LotCard"
import { LoadError } from "@/components/auction/AuctionStates"
import { useRemote } from "@/hooks/use-remote"
import { getPastAuction } from "@/lib/auctions"
import { formatCount, formatPrice } from "@/lib/format"
import { cn } from "@/lib/utils"

type Show = "all" | "Sold" | "Not Sold"

/** An ended auction's results: what sold and for how much, and what didn't (marketplace/v1/auction/past/public/?id=). */
export function PastResults({ auctionId }: { auctionId: number }) {
  const past = useRemote(`past|${auctionId}`, (signal) => getPastAuction(auctionId, signal))
  const [show, setShow] = useState<Show>("all")

  if (past.error) return <LoadError message={past.error} onRetry={past.reload} />
  if (!past.data) {
    return (
      <ul className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4" aria-busy="true" aria-label="Loading results">
        {Array.from({ length: 4 }, (_, i) => (
          <li key={i}>
            <LotCardSkeleton />
          </li>
        ))}
      </ul>
    )
  }

  const lots = past.data.lots ?? []
  const sold = lots.filter((l) => l.status === "Sold")
  const total = sold.reduce((sum, l) => sum + (l.sold_price ?? 0), 0)
  const visible = show === "all" ? lots : lots.filter((l) => l.status === show)
  const tabs: { value: Show; label: string; n: number }[] = [
    { value: "all", label: "All lots", n: lots.length },
    { value: "Sold", label: "Sold", n: sold.length },
    { value: "Not Sold", label: "Not sold", n: lots.length - sold.length },
  ]

  return (
    <section aria-labelledby="results-title">
      <div className="mb-6 grid grid-cols-3 gap-2 sm:gap-3">
        <Figure icon={<Trophy className="size-5" aria-hidden />} label="Lots sold" value={`${sold.length} of ${lots.length}`} />
        <Figure icon={<Gavel className="size-5" aria-hidden />} label="Bids placed" value={formatCount(past.data.total_bids)} hint={total > 0 ? `${formatPrice(total)} in winning bids` : undefined} />
        <Figure icon={<Users className="size-5" aria-hidden />} label="Bidders" value={formatCount(past.data.bidders)} />
      </div>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 id="results-title" className="text-2xl">
          Results
        </h2>
        <div role="radiogroup" aria-label="Show lots" className="inline-flex rounded-full bg-card p-1 shadow-soft ring-1 ring-border">
          {tabs.map((t) => (
            <button
              key={t.value}
              type="button"
              role="radio"
              aria-checked={show === t.value}
              onClick={() => setShow(t.value)}
              className={cn(
                "h-9 rounded-full px-3.5 text-sm font-semibold transition-colors sm:px-4",
                show === t.value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t.label} <span className="tabular-nums opacity-70">{t.n}</span>
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="rounded-2xl border border-dashed bg-card px-6 py-10 text-center text-sm text-muted-foreground">
          {show === "Sold" ? "No lots sold in this auction." : "Every lot in this auction sold."}
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
          {visible.map((lot) => (
            <li key={lot.auction_lot_id}>
              <PastLotCard lot={lot} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function Figure({ icon, label, value, hint }: { icon: ReactNode; label: string; value: string; hint?: string }) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border bg-card p-3.5 shadow-soft sm:rounded-3xl sm:p-5">
      <span className="hidden size-11 shrink-0 place-items-center rounded-2xl bg-secondary text-primary sm:grid">{icon}</span>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground sm:text-sm">{label}</p>
        <p className="font-price text-lg leading-tight sm:text-xl">{value}</p>
        {hint && <p className="mt-0.5 hidden text-xs text-muted-foreground sm:block">{hint}</p>}
      </div>
    </div>
  )
}
