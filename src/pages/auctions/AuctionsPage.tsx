import type { ReactNode } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { CalendarClock, Gavel, History, Radio } from "lucide-react"
import { PageHero } from "@/components/content/PageHero"
import { Pager } from "@/components/content/Pager"
import { AuctionCard, AuctionCardSkeleton, PastAuctionCard } from "@/components/auction/AuctionCard"
import { Empty, LoadError } from "@/components/auction/AuctionStates"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { usePageMeta } from "@/hooks/use-page-meta"
import { useRemote } from "@/hooks/use-remote"
import { getAuctions, getPastAuctions, loadAuctionPresence } from "@/lib/auctions"

type Tab = "live" | "upcoming" | "past"
const PAST_PAGE = 12

const triggerClass =
  "h-full gap-2 rounded-full px-4 font-semibold data-[state=active]:bg-primary! data-[state=active]:text-primary-foreground! data-[state=active]:shadow-none sm:px-5"

export default function AuctionsPage() {
  const [params, setParams] = useSearchParams()
  const tab: Tab = params.get("tab") === "upcoming" ? "upcoming" : params.get("tab") === "past" ? "past" : "live"
  const page = Math.max(1, Number(params.get("page")) || 1)

  usePageMeta({
    title: "Auctions",
    description: "Bid on open-box, refurbished and limited tech. Live auctions, upcoming sales and past results at Maxxparcel.",
    path: "/auctions",
  })

  const live = useRemote("live", (signal) => getAuctions("Live", signal))
  const upcoming = useRemote("upcoming", (signal) => getAuctions("Scheduled", signal))
  const past = useRemote(tab === "past" ? `past|${page}` : null, (signal) => getPastAuctions((page - 1) * PAST_PAGE, signal))

  // A countdown reached zero: the auction started or closed, so both lists (and the header dot) change
  const refresh = () => {
    live.reload()
    upcoming.reload()
    loadAuctionPresence(true)
  }

  const liveList = live.data?.data ?? []
  const upcomingList = upcoming.data?.data ?? []
  const pastCount = past.data?.count ?? 0

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 md:py-10 lg:px-8">
      <PageHero
        crumbs={[{ label: "Home", to: "/" }, { label: "Auctions" }]}
        eyebrow="Maxxparcel auctions"
        title="Auctions"
        icon={<Gavel className="size-7" aria-hidden />}
        description="Open-box, refurbished and limited gear, starting low. Set the most you'd pay and we bid for you in small steps, only as high as it takes to keep you in front."
      />

      <Tabs value={tab} onValueChange={(v) => setParams(v === "live" ? {} : { tab: v }, { replace: true })} className="gap-6">
        <div className="-mx-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
          <TabsList className="h-12! w-max gap-1 rounded-full bg-card p-1 shadow-soft ring-1 ring-border">
            <TabsTrigger value="live" className={triggerClass}>
              <Radio className="size-4" aria-hidden /> Live now
              {liveList.length > 0 && <Count n={liveList.length} accent />}
            </TabsTrigger>
            <TabsTrigger value="upcoming" className={triggerClass}>
              <CalendarClock className="size-4" aria-hidden /> Upcoming
              {upcomingList.length > 0 && <Count n={upcomingList.length} />}
            </TabsTrigger>
            <TabsTrigger value="past" className={triggerClass}>
              <History className="size-4" aria-hidden /> Past results
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="live">
          {live.loading ? (
            <SkeletonGrid />
          ) : live.error ? (
            <LoadError message={live.error} onRetry={live.reload} />
          ) : liveList.length === 0 ? (
            <Empty
              icon={<Radio className="size-7" aria-hidden />}
              title="No auction is live right now"
              text={
                upcomingList.length > 0
                  ? `${upcomingList.length === 1 ? "The next auction opens" : `${upcomingList.length} auctions are lined up. The next one opens`} soon.`
                  : "New auctions are announced in our newsletter first."
              }
            >
              {upcomingList.length > 0 ? (
                <Button size="xl" onClick={() => setParams({ tab: "upcoming" }, { replace: true })}>
                  See upcoming auctions
                </Button>
              ) : (
                <Button size="xl" variant="outline" asChild>
                  <Link to="/auctions?tab=past">See past results</Link>
                </Button>
              )}
            </Empty>
          ) : (
            <Grid>
              {liveList.map((a) => (
                <li key={a.id}>
                  <AuctionCard auction={a} onStatusChange={refresh} />
                </li>
              ))}
            </Grid>
          )}
        </TabsContent>

        <TabsContent value="upcoming">
          {upcoming.loading ? (
            <SkeletonGrid />
          ) : upcoming.error ? (
            <LoadError message={upcoming.error} onRetry={upcoming.reload} />
          ) : upcomingList.length === 0 ? (
            <Empty
              icon={<CalendarClock className="size-7" aria-hidden />}
              title="Nothing scheduled yet"
              text="We add new auctions every few weeks. Sign up to our newsletter to hear when the next one is on."
            >
              <Button size="xl" variant="outline" asChild>
                <Link to="/shop">Shop Buy It Now deals</Link>
              </Button>
            </Empty>
          ) : (
            <Grid>
              {upcomingList.map((a) => (
                <li key={a.id}>
                  <AuctionCard auction={a} onStatusChange={refresh} />
                </li>
              ))}
            </Grid>
          )}
        </TabsContent>

        <TabsContent value="past">
          {past.loading ? (
            <SkeletonGrid />
          ) : past.error ? (
            <LoadError message={past.error} onRetry={past.reload} />
          ) : pastCount === 0 ? (
            <Empty icon={<History className="size-7" aria-hidden />} title="No past auctions yet" text="Results show up here as soon as an auction closes." />
          ) : (
            <>
              <Grid>
                {(past.data?.data ?? []).map((a) => (
                  <li key={a.id}>
                    <PastAuctionCard auction={a} />
                  </li>
                ))}
              </Grid>
              <Pager className="mt-10" page={page} totalPages={Math.ceil(pastCount / PAST_PAGE)} />
            </>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}

function Count({ n, accent }: { n: number; accent?: boolean }) {
  return (
    <span
      className={
        accent
          ? "grid h-5 min-w-5 place-items-center rounded-full bg-brand-accent px-1.5 text-[11px] font-bold text-white"
          : "grid h-5 min-w-5 place-items-center rounded-full bg-secondary px-1.5 text-[11px] font-bold text-secondary-foreground"
      }
    >
      {n}
    </span>
  )
}

function Grid({ children }: { children: ReactNode }) {
  return <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{children}</ul>
}

function SkeletonGrid() {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading auctions">
      {Array.from({ length: 3 }, (_, i) => (
        <AuctionCardSkeleton key={i} />
      ))}
    </div>
  )
}
