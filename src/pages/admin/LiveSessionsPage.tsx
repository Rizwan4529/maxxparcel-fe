import { useState } from "react"
import { Link } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { Eye, Gavel, History, ImageOff, Play, Radio, RefreshCw, Square, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import { AdminPageHeader } from "@/components/admin/AdminPage"
import { EndAuctionDialog, StartAuctionDialog } from "@/components/admin/auctions/AuctionActionDialogs"
import { StoreTime } from "@/components/admin/auctions/StoreTime"
import { useNow } from "@/hooks/admin/use-now"
import { usePageMeta } from "@/hooks/use-page-meta"
import { errorMessage } from "@/lib/api"
import { AUCTIONS_KEY, getLive, type AuctionRow, type LiveAuction, type LiveLot } from "@/lib/admin/auctions"
import { P } from "@/lib/admin/permissions"
import { timeLeft } from "@/lib/admin/store-time"
import { formatPrice, parseApiDate } from "@/lib/format"
import { useCan } from "@/stores/admin-auth"
import { cn } from "@/lib/utils"

const POLL_MS = 10_000
const SOON_MS = 60 * 60_000
const FINAL_MS = 10 * 60_000
const FRESH_MS = 2 * 60_000

/** Live sessions: the running auction lot by lot, refreshed every 10 seconds. */
export default function LiveSessionsPage() {
  usePageMeta({ title: "Live sessions", noindex: true })
  const canEdit = useCan(P.updateAuction)
  const now = useNow(1000)
  const [ending, setEnding] = useState<AuctionRow | null>(null)
  const [starting, setStarting] = useState<AuctionRow | null>(null)
  const live = useQuery({ queryKey: [...AUCTIONS_KEY, "live"], queryFn: ({ signal }) => getLive(signal), refetchInterval: POLL_MS, refetchIntervalInBackground: false })
  const seconds = live.dataUpdatedAt ? Math.max(0, Math.round((now - live.dataUpdatedAt) / 1000)) : null

  return (
    <>
      <AdminPageHeader
        title="Live sessions"
        description="Every product in the running auction: current bid, leader, bids and watchers."
        actions={
          <p className="flex items-center gap-2 text-sm text-muted-foreground" aria-live="polite">
            <span className={cn("size-2 rounded-full", live.isError ? "bg-error" : "animate-pulse bg-success")} aria-hidden />
            {live.isError ? "Can't refresh" : seconds === null ? "Loading" : seconds < 3 ? "Updated just now" : `Updated ${seconds}s ago`}
            <Button variant="ghost" size="icon-sm" onClick={() => void live.refetch()} aria-label="Refresh now" disabled={live.isFetching}>
              <RefreshCw className={cn(live.isFetching && "animate-spin")} />
            </Button>
          </p>
        }
      />

      {live.isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="h-20 animate-pulse rounded-2xl bg-muted" />
          ))}
        </div>
      ) : live.isError && !live.data ? (
        <div className="rounded-2xl border bg-card p-10 text-center">
          <p className="font-semibold">The live view couldn't load</p>
          <p className="mt-1 text-sm text-muted-foreground">{errorMessage(live.error)}</p>
          <Button variant="outline" className="mt-4" onClick={() => void live.refetch()}>
            Try again
          </Button>
        </div>
      ) : live.data && live.data.auctions.length ? (
        <div className="space-y-8">
          {live.data.auctions.map((a) => (
            <AuctionBoard key={a.id} auction={a} now={now} onEnd={canEdit ? () => setEnding(a) : undefined} />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border bg-card p-10 text-center shadow-soft">
          <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-secondary text-primary">
            <Radio className="size-6" aria-hidden />
          </span>
          <h2 className="mt-4 font-heading text-lg font-bold">Nothing is live right now</h2>
          {live.data?.next ? (
            <>
              <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
                Next up: <Link to={`/admin/auctions/${live.data.next.id}`} className="font-semibold text-foreground hover:text-primary">{live.data.next.title}</Link>, {live.data.next.total_lots} lots. It starts by itself at
              </p>
              <StoreTime at={live.data.next.starts_at} long className="mt-1 items-center text-sm font-semibold" />
              {canEdit && (
                <div className="mt-5">
                  <Button onClick={() => setStarting(live.data!.next)}>
                    <Play data-icon="inline-start" /> Start it now
                  </Button>
                </div>
              )}
            </>
          ) : (
            <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">No auction is scheduled either.</p>
          )}
          <Button asChild variant="ghost" className="mt-3 text-primary">
            <Link to="/admin/auctions">All auctions</Link>
          </Button>
        </div>
      )}

      <EndAuctionDialog auction={ending} onOpenChange={(o) => !o && setEnding(null)} />
      <StartAuctionDialog auction={starting} onOpenChange={(o) => !o && setStarting(null)} />
    </>
  )
}

function AuctionBoard({ auction, now, onEnd }: { auction: LiveAuction; now: number; onEnd?: () => void }) {
  const left = auction.ends_at ? parseApiDate(auction.ends_at).getTime() - now : 0
  const soon = left > 0 && left < SOON_MS
  const final = left > 0 && left < FINAL_MS
  return (
    <section aria-labelledby={`live-${auction.id}`} className="space-y-4">
      <div className={cn("relative overflow-hidden rounded-2xl border bg-card p-5 shadow-soft sm:p-6", final ? "border-error/40" : soon && "border-warning/40")}>
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(90%_120%_at_100%_0%,color-mix(in_oklab,var(--color-brand-accent)_9%,transparent),transparent_55%)]" aria-hidden />
        <div className="relative flex flex-wrap items-start justify-between gap-5">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-brand-accent-ink uppercase">
              <span className="size-2 animate-pulse rounded-full bg-brand-accent" aria-hidden /> Live
            </p>
            <h2 id={`live-${auction.id}`} className="mt-1 font-heading text-xl font-bold sm:text-2xl">
              <Link to={`/admin/auctions/${auction.id}`} className="hover:text-primary">
                {auction.title}
              </Link>
            </h2>
            <p className="mt-1 flex flex-wrap items-start gap-x-1.5 text-sm text-muted-foreground">
              <span>Ends</span> <StoreTime at={auction.ends_at} />
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs font-semibold text-muted-foreground uppercase">Time left</p>
            <p className={cn("font-heading text-3xl font-bold tabular-nums", final ? "text-error" : soon ? "text-warning-ink" : "text-foreground")} aria-live={final ? "polite" : "off"}>
              {timeLeft(left)}
            </p>
          </div>
        </div>
        <dl className="relative mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat icon={<Gavel />} label="Lots" value={auction.lots.length} />
          <Stat icon={<History />} label="Bids" value={auction.total_bids} />
          <Stat icon={<Users />} label="Bidders" value={auction.bidders} />
          <Stat icon={<Radio />} label="Current total" value={formatPrice(auction.current_total)} />
        </dl>
        <div className="relative mt-4 flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link to={`/admin/bids?auction=${auction.id}`}>
              <History data-icon="inline-start" /> All bids
            </Link>
          </Button>
          {onEnd && (
            <Button variant="ghost" size="sm" className="text-error hover:bg-error/10 hover:text-error" onClick={onEnd}>
              <Square data-icon="inline-start" /> End now
            </Button>
          )}
        </div>
        {soon && (
          <p className={cn("relative mt-4 rounded-xl px-3.5 py-2.5 text-sm font-medium", final ? "bg-error/10 text-error" : "bg-warning/10 text-warning-ink")}>
            {final ? "Final minutes: everything closes together." : "Ending within the hour. Products with a recent bid are highlighted."}
          </p>
        )}
      </div>

      <div className="overflow-hidden rounded-2xl border bg-card shadow-soft">
        <table className="w-full text-sm">
          <caption className="sr-only">Products in {auction.title}</caption>
          <thead className="hidden border-b bg-muted/40 text-xs whitespace-nowrap text-muted-foreground md:table-header-group">
            <tr>
              <th scope="col" className="px-4 py-2.5 text-left font-semibold">Product</th>
              <th scope="col" className="px-4 py-2.5 text-right font-semibold">Current bid</th>
              <th scope="col" className="px-4 py-2.5 text-left font-semibold">Leader</th>
              <th scope="col" className="px-4 py-2.5 text-right font-semibold">Bids</th>
              <th scope="col" className="px-4 py-2.5 text-right font-semibold">Watching</th>
              <th scope="col" className="px-4 py-2.5 text-right font-semibold">Last bid</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {auction.lots.map((lot, i) => (
              <LotLine key={lot.auction_lot_id} lot={lot} index={i} now={now} highlight={soon} auctionId={auction.id} />
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function LotLine({ lot, index, now, highlight, auctionId }: { lot: LiveLot; index: number; now: number; highlight: boolean; auctionId: number }) {
  const lastAt = lot.last_bid_at ? parseApiDate(lot.last_bid_at).getTime() : null
  const fresh = lastAt !== null && now - lastAt < FRESH_MS
  return (
    <tr className={cn("grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 px-4 py-3 md:table-row md:p-0", highlight && fresh && "bg-brand-accent/5")}>
      <td className="md:px-4 md:py-3">
        <div className="flex min-w-0 items-center gap-3">
          {lot.product.thumbnail ? (
            <img src={lot.product.thumbnail} alt="" className="size-11 shrink-0 rounded-lg border bg-muted object-cover" />
          ) : (
            <span className="grid size-11 shrink-0 place-items-center rounded-lg border bg-muted text-muted-foreground">
              <ImageOff className="size-4" aria-hidden />
            </span>
          )}
          <div className="min-w-0">
            <Link to={`/admin/bids?auction=${auctionId}&product=${lot.product.id}`} className="line-clamp-1 font-semibold hover:text-primary">
              {lot.product.title}
            </Link>
            <p className="text-xs text-muted-foreground">
              Lot {index + 1} · starts at {formatPrice(lot.starting_bid)}
              {lot.reserve_met !== null && (
                <span className={cn("ml-1.5 inline-block rounded-full px-1.5 py-px font-semibold whitespace-nowrap", lot.reserve_met ? "bg-success/12 text-success-ink" : "bg-warning/12 text-warning-ink")}>
                  {lot.reserve_met ? "Lowest price reached" : `Lowest price ${formatPrice(lot.reserve_price ?? 0)} not reached`}
                </span>
              )}
            </p>
          </div>
        </div>
      </td>
      <td className="text-right whitespace-nowrap md:px-4 md:py-3">
        {lot.current_bid ? <span className="font-heading text-base font-bold tabular-nums">{formatPrice(lot.current_bid)}</span> : <span className="text-muted-foreground">No bids</span>}
        {fresh && <span className="ml-2 inline-block size-2 animate-pulse rounded-full bg-brand-accent align-middle" aria-label="New bid in the last 2 minutes" />}
      </td>
      <td className="col-span-2 text-muted-foreground md:px-4 md:py-3">
        {lot.leader ? (
          <span className="block min-w-0">
            <span className="block truncate font-medium text-foreground">{lot.leader.name}</span>
            <span className="block truncate text-xs">{lot.leader.email}</span>
          </span>
        ) : (
          "No leader yet"
        )}
      </td>
      <td className="text-muted-foreground tabular-nums md:px-4 md:py-3 md:text-right">
        <span className="md:hidden">Bids </span>
        <span className="font-medium text-foreground">{lot.total_bids}</span>
        <span className="text-xs"> · {lot.bidders} {lot.bidders === 1 ? "bidder" : "bidders"}</span>
      </td>
      <td className="text-right text-muted-foreground tabular-nums md:px-4 md:py-3">
        <span className="inline-flex items-center gap-1">
          <Eye className="size-3.5" aria-hidden /> {lot.watchers}
          <span className="sr-only">watching</span>
        </span>
      </td>
      <td className="col-span-2 text-xs text-muted-foreground tabular-nums md:px-4 md:py-3 md:text-right">
        {lastAt ? <><span className="md:hidden">Last bid </span>{lastAt > now - 60_000 ? "just now" : `${timeLeft(now - lastAt)} ago`}</> : <span className="hidden md:inline">None</span>}
      </td>
    </tr>
  )
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-muted/50 px-3.5 py-3">
      <dt className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground [&>svg]:size-3.5">
        {icon}
        {label}
      </dt>
      <dd className="mt-0.5 font-heading text-lg font-bold tabular-nums">{value}</dd>
    </div>
  )
}
