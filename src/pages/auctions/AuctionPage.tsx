import { useState, type ReactNode } from "react"
import { Link, useParams } from "react-router-dom"
import { Gavel, Layers, Users } from "lucide-react"
import { Breadcrumbs } from "@/components/shop/Breadcrumbs"
import { AuctionStatusChip, CountdownTiles } from "@/components/auction/AuctionBits"
import { Empty, LoadError } from "@/components/auction/AuctionStates"
import { LotGrid } from "@/components/auction/LotGrid"
import { PastResults } from "@/components/auction/PastResults"
import { Button } from "@/components/ui/button"
import { usePageMeta } from "@/hooks/use-page-meta"
import { useRemote } from "@/hooks/use-remote"
import { useVisibleInterval } from "@/hooks/use-visible-interval"
import { countdownTarget, formatAuctionTime, getAuction, loadAuctionPresence, type AuctionCard } from "@/lib/auctions"
import { summarize } from "@/lib/seo"
import { formatCount } from "@/lib/format"

export default function AuctionPage() {
  const id = Number(useParams().id)
  const valid = Number.isInteger(id) && id > 0
  const auction = useRemote(valid ? `auction|${id}` : null, (signal) => getAuction(id, signal))
  const [refreshKey, setRefreshKey] = useState(0)
  const a = auction.data

  usePageMeta(
    a
      ? { title: a.title, description: summarize(a.description || `${a.lots_count} lots in the ${a.title} at Maxxparcel.`), path: `/auction/${a.id}`, image: a.cover_image ?? undefined }
      : null,
  )

  // Header numbers (bids) move while it's live
  useVisibleInterval(auction.reload, 30_000, a?.status === "Live")

  if (!valid || (auction.error && !a)) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        {valid && auction.error && !/not found/i.test(auction.error) ? (
          <LoadError message={auction.error} onRetry={auction.reload} />
        ) : (
          <Empty icon={<Gavel className="size-7" aria-hidden />} title="We couldn't find that auction" text="It may have been removed. Live and upcoming auctions are all on the auctions page.">
            <Button size="xl" asChild>
              <Link to="/auctions">See all auctions</Link>
            </Button>
          </Empty>
        )}
      </div>
    )
  }

  // The countdown reached zero: the server moves the auction on (opens or closes it), so load it again
  const onZero = () => {
    window.setTimeout(() => {
      auction.reload()
      setRefreshKey((k) => k + 1)
      loadAuctionPresence(true)
    }, 1500)
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 md:py-10 lg:px-8">
      {!a ? <HeaderSkeleton /> : <AuctionHeader auction={a} onZero={onZero} />}
      {a &&
        (a.status === "Ended" ? (
          <PastResults auctionId={a.id} />
        ) : (
          <LotGrid auctionId={a.id} live={a.status === "Live"} refreshKey={refreshKey} />
        ))}
    </div>
  )
}

function AuctionHeader({ auction: a, onZero }: { auction: AuctionCard; onZero: () => void }) {
  const ended = a.status === "Ended"
  const upcoming = a.status === "Scheduled"
  return (
    <header className="relative isolate mb-8 overflow-hidden rounded-[28px] bg-night px-6 py-8 text-white sm:px-10 sm:py-10">
      <div aria-hidden className="absolute -top-24 -right-20 -z-10 size-[340px] rounded-full bg-primary/45 blur-[110px]" />
      <div aria-hidden className="absolute -bottom-32 left-1/4 -z-10 size-[300px] rounded-full bg-brand-accent/25 blur-[120px]" />
      {a.cover_image && (
        <img src={a.cover_image} alt="" aria-hidden className="absolute inset-y-0 right-0 -z-20 hidden h-full w-1/2 object-cover opacity-15 [mask-image:linear-gradient(to_left,black,transparent)] lg:block" />
      )}
      <Breadcrumbs tone="light" items={[{ label: "Home", to: "/" }, { label: "Auctions", to: "/auctions" }, { label: a.title }]} />

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-end">
        <div className="min-w-0">
          <AuctionStatusChip status={a.status} className={ended ? "bg-white/12 text-white" : undefined} />
          <h1 className="mt-4 text-3xl leading-tight text-balance sm:text-5xl">{a.title}</h1>
          {a.description && <p className="mt-4 max-w-2xl text-white/75">{a.description}</p>}
          <dl className="mt-6 flex flex-wrap gap-x-6 gap-y-3 text-sm">
            <Stat icon={<Layers className="size-4" aria-hidden />} label="Lots" value={formatCount(a.lots_count)} />
            {!upcoming && <Stat icon={<Gavel className="size-4" aria-hidden />} label="Bids" value={formatCount(a.bids_count)} />}
          </dl>
        </div>

        <div className="rounded-3xl bg-white/6 p-5 ring-1 ring-white/10 backdrop-blur">
          {ended ? (
            <>
              <p className="text-sm font-semibold text-white/70">Bidding closed</p>
              <p className="mt-1 font-heading text-xl font-bold">{formatAuctionTime(a.end_at)}</p>
              <p className="mt-3 flex items-center gap-2 text-sm text-white/70">
                <Users className="size-4" aria-hidden /> Results for every lot are below.
              </p>
            </>
          ) : (
            <>
              <p className="mb-3 text-sm font-semibold text-white/70">{upcoming ? "Bidding opens in" : "Bidding closes in"}</p>
              <CountdownTiles target={countdownTarget(a)} onZero={onZero} />
              <p className="mt-3 text-sm text-white/70">
                {upcoming ? "Opens" : "Closes"} {formatAuctionTime(upcoming ? a.start_at : a.end_at)}
              </p>
            </>
          )}
        </div>
      </div>
    </header>
  )
}

function Stat({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="grid size-8 place-items-center rounded-full bg-white/10 text-brand-light">{icon}</span>
      <div>
        <dt className="text-xs text-white/60">{label}</dt>
        <dd className="font-semibold">{value}</dd>
      </div>
    </div>
  )
}

function HeaderSkeleton() {
  return (
    <div className="mb-8 h-[340px] animate-pulse rounded-[28px] bg-night/90" aria-busy="true" aria-label="Loading auction" />
  )
}
