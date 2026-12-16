import { Link } from "react-router-dom"
import { ArrowRight, Gavel, Layers } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/components/ui/carousel"
import { Reveal } from "@/components/shop/Reveal"
import { SectionHeader } from "@/components/home/SectionHeader"
import { AuctionStatusChip, CountdownTiles } from "@/components/auction/AuctionBits"
import { LotCard } from "@/components/auction/LotCard"
import { useRemote } from "@/hooks/use-remote"
import { countdownTarget, formatAuctionTime, getAuctionLots, getAuctions, loadAuctionPresence } from "@/lib/auctions"
import { formatCount } from "@/lib/format"

/** The live auction (or the next one when none is live) and a few of its lots. Hidden when there is no auction. */
async function loadFeatured(signal: AbortSignal) {
  const live = await getAuctions("Live", signal)
  const list = live.data?.length ? live.data : (await getAuctions("Scheduled", signal)).data ?? []
  const auction = list[0]
  if (!auction) return null
  const { lots } = await getAuctionLots(auction.id, { sort: "most-bids" }, 0, signal)
  return { auction, lots: lots.slice(0, 8), more: list.length - 1 }
}

export function LiveAuctions() {
  const featured = useRemote("home-auction", loadFeatured)
  const f = featured.data
  if (!f) return null
  const { auction: a, lots } = f
  const live = a.status === "Live"
  const onZero = () => {
    window.setTimeout(() => {
      featured.reload()
      loadAuctionPresence(true)
    }, 1500)
  }

  return (
    <section aria-labelledby="auctions-title" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 md:py-16 lg:px-8">
      <Carousel opts={{ align: "start", dragFree: true }}>
        <SectionHeader
          id="auctions-title"
          title={live ? "Live auctions" : "Upcoming auctions"}
          description={live ? "Open-box and limited gear, starting low. The highest bid when the clock runs out wins." : "Bidding opens soon. Watch the lots you like and be first in."}
        >
          <Button variant="outline" className="h-10 rounded-full px-4" asChild>
            <Link to="/auctions">All auctions</Link>
          </Button>
          {lots.length > 3 && (
            <div className="hidden gap-2 md:flex">
              <CarouselPrevious className="static size-10 translate-y-0" />
              <CarouselNext className="static size-10 translate-y-0" />
            </div>
          )}
        </SectionHeader>

        <Reveal className="grid gap-5 lg:grid-cols-[340px_minmax(0,1fr)]">
          <div className="relative isolate flex flex-col overflow-hidden rounded-3xl bg-night p-6 text-white shadow-lift">
            <div aria-hidden className="absolute -top-20 -right-16 -z-10 size-[260px] rounded-full bg-primary/50 blur-[90px]" />
            <div aria-hidden className="absolute -bottom-24 -left-10 -z-10 size-[220px] rounded-full bg-brand-accent/30 blur-[90px]" />
            <AuctionStatusChip status={a.status} className="w-fit" />
            <h3 className="mt-4 font-heading text-2xl leading-tight font-bold">{a.title}</h3>
            <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-white/70">
              <span className="inline-flex items-center gap-1.5">
                <Layers className="size-4" aria-hidden /> {formatCount(a.lots_count)} lots
              </span>
              {live && (
                <span className="inline-flex items-center gap-1.5">
                  <Gavel className="size-4" aria-hidden /> {formatCount(a.bids_count)} bids
                </span>
              )}
            </p>
            <p className="mt-6 mb-2 text-sm font-semibold text-white/70">{live ? "Closes in" : "Opens in"}</p>
            <CountdownTiles target={countdownTarget(a)} onZero={onZero} />
            <p className="mt-2 text-xs text-white/60">{formatAuctionTime(live ? a.end_at : a.start_at)}</p>
            <Button size="xl" variant="gradient" className="mt-6 w-full lg:mt-auto" asChild>
              <Link to={`/auction/${a.id}`}>
                {live ? "Browse the lots" : "Preview the lots"} <ArrowRight data-icon="inline-end" />
              </Link>
            </Button>
          </div>

          {lots.length > 0 && (
            <CarouselContent className="-ml-4 py-2">
              {lots.map((lot) => (
                <CarouselItem key={lot.auctionLotId} className="basis-[78%] pl-4 sm:basis-1/2 md:basis-1/3">
                  <LotCard lot={lot} />
                </CarouselItem>
              ))}
            </CarouselContent>
          )}
        </Reveal>
      </Carousel>
    </section>
  )
}
