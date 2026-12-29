import { useState } from "react"
import { Link, useParams } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { ArrowLeft, ChevronDown, CircleAlert, Gavel, ImageOff, Loader2, PackageOpen, Receipt, Repeat, ShoppingBag, Undo2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { AdminPageHeader } from "@/components/admin/AdminPage"
import { AuctionStagePill } from "@/components/admin/auctions/AuctionPills"
import { StoreTime } from "@/components/admin/auctions/StoreTime"
import { usePageMeta } from "@/hooks/use-page-meta"
import { errorMessage } from "@/lib/api"
import { AUCTIONS_KEY, actOnUnsold, getResults, listAuctions, type AuctionResults, type ResultLot, type UnsoldAction } from "@/lib/admin/auctions"
import { P } from "@/lib/admin/permissions"
import { useAdminMutation } from "@/lib/admin/query"
import { formatPrice, parseApiDate } from "@/lib/format"
import { formatStore } from "@/lib/admin/store-time"
import { useCan } from "@/stores/admin-auth"
import { cn } from "@/lib/utils"

const atFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })

/** An ended auction: who won, what each charge did, the orders made, and what to do with unsold products. */
export default function AuctionResultsPage() {
  const id = Number(useParams().auctionId)
  const key = [...AUCTIONS_KEY, "results", id]
  const results = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => getResults(id, signal),
    enabled: id > 0,
    // Settlement runs in the background; keep checking until it finishes
    refetchInterval: (q) => (q.state.data && !q.state.data.settled ? 10_000 : false),
  })
  usePageMeta({ title: results.data ? `Results: ${results.data.auction.title}` : "Auction results", noindex: true })

  if (results.isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-16 w-2/3 animate-pulse rounded-2xl bg-muted" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl bg-muted" />
          ))}
        </div>
        <div className="h-80 animate-pulse rounded-2xl bg-muted" />
      </div>
    )
  }
  if (!results.data) {
    return (
      <div className="rounded-2xl border bg-card p-10 text-center">
        <p className="font-semibold">These results couldn't load</p>
        <p className="mt-1 text-sm text-muted-foreground">{errorMessage(results.error) || "The auction may not have ended yet."}</p>
        <div className="mt-4 flex justify-center gap-2">
          <Button variant="outline" onClick={() => void results.refetch()}>
            Try again
          </Button>
          <Button asChild variant="ghost">
            <Link to="/admin/auctions">All auctions</Link>
          </Button>
        </div>
      </div>
    )
  }
  return <Results data={results.data} />
}

function Results({ data }: { data: AuctionResults }) {
  const { auction, summary, settled, failures, lots } = data
  const canEdit = useCan(P.updateAuction)
  const [selected, setSelected] = useState<number[]>([])
  const [relisting, setRelisting] = useState(false)
  const actionable = lots.filter((l) => l.actionable)
  const chosen = selected.filter((id) => actionable.some((l) => l.auction_lot_id === id))
  const act = useAdminMutation(({ action, target }: { action: UnsoldAction; target?: number }) => actOnUnsold(auction.id, chosen, action, target), {
    invalidate: [AUCTIONS_KEY],
    onSuccess: () => {
      setSelected([])
      setRelisting(false)
    },
  })
  const toggle = (lotId: number, on: boolean) => setSelected((s) => (on ? [...s, lotId] : s.filter((x) => x !== lotId)))
  const allOn = actionable.length > 0 && chosen.length === actionable.length

  return (
    <>
      <Link to="/admin/auctions" className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Auctions
      </Link>
      <AdminPageHeader
        title={auction.title}
        description={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <AuctionStagePill stage={auction.stage} />
            <span className="inline-flex flex-wrap items-center gap-x-1">
              Ended <StoreTime at={auction.ends_at} />
            </span>
          </span>
        }
        actions={
          <Button asChild variant="outline">
            <Link to={`/admin/bids?auction=${auction.id}`}>Every bid</Link>
          </Button>
        }
      />

      {!settled && (
        <p className="mb-4 flex items-center gap-2.5 rounded-2xl border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-warning-ink" role="status">
          <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden />
          Settling: winners are being charged now. This page checks again every 10 seconds.
        </p>
      )}

      {failures.length > 0 && <Failures failures={failures} />}

      <dl className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Sold" value={`${summary.sold} of ${summary.lots}`} />
        <Stat label="Winning bids total" value={formatPrice(summary.total_hammer)} strong />
        <Stat label="Charged" value={formatPrice(summary.charged)} />
        <Stat label="Failed charges" value={summary.failed_payments} tone={summary.failed_payments ? "error" : undefined} />
        <Stat label="Unsold" value={summary.unsold} tone={summary.unsold ? "warning" : undefined} className="col-span-2 lg:col-span-1" />
      </dl>

      {canEdit && actionable.length > 0 && (
        <div className={cn("sticky top-2 z-10 mb-3 flex flex-wrap items-center gap-2 max-sm:action-row rounded-2xl border bg-card/95 p-3 shadow-soft backdrop-blur", !chosen.length && "bg-muted/40 shadow-none")}>
          <p className="mr-auto text-sm">
            {chosen.length ? (
              <span className="font-semibold">
                {chosen.length} unsold {chosen.length === 1 ? "product" : "products"} selected
              </span>
            ) : (
              <span className="text-muted-foreground">
                {actionable.length} unsold {actionable.length === 1 ? "product is" : "products are"} waiting. Select them to put them back on sale.
              </span>
            )}
          </p>
          <Button size="sm" variant="outline" className="bg-card" disabled={!chosen.length || act.isPending} onClick={() => act.mutate({ action: "buy_now" })}>
            <ShoppingBag data-icon="inline-start" /> Move to Buy It Now
          </Button>
          <Button size="sm" variant="outline" className="bg-card" disabled={!chosen.length || act.isPending} onClick={() => act.mutate({ action: "queue" })}>
            <Repeat data-icon="inline-start" /> Queue for next auto auction
          </Button>
          <Button size="sm" variant="outline" className="bg-card" disabled={!chosen.length || act.isPending} onClick={() => setRelisting(true)}>
            <Gavel data-icon="inline-start" /> Add to an auction
          </Button>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border bg-card shadow-soft">
        <table className="w-full text-sm">
          <caption className="sr-only">Products and what happened to each</caption>
          <thead className="hidden border-b bg-muted/40 text-xs text-muted-foreground md:table-header-group">
            <tr>
              {canEdit && actionable.length > 0 && (
                <th scope="col" className="w-10 py-2.5 pl-4">
                  <Checkbox checked={allOn} onCheckedChange={(v) => setSelected(v ? actionable.map((l) => l.auction_lot_id) : [])} aria-label="Select every unsold product" />
                </th>
              )}
              <th scope="col" className="px-4 py-2.5 text-left font-semibold">Product</th>
              <th scope="col" className="px-4 py-2.5 text-left font-semibold">Result</th>
              <th scope="col" className="px-4 py-2.5 text-right font-semibold">Price</th>
              <th scope="col" className="px-4 py-2.5 text-left font-semibold">Winner</th>
              <th scope="col" className="px-4 py-2.5 text-left font-semibold">Charge</th>
              <th scope="col" className="w-10 px-2 py-2.5">
                <span className="sr-only">Details</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {lots.map((lot) => (
              <LotResult
                key={lot.auction_lot_id}
                lot={lot}
                selectable={canEdit && actionable.length > 0}
                checked={chosen.includes(lot.auction_lot_id)}
                onCheck={(on) => toggle(lot.auction_lot_id, on)}
              />
            ))}
          </tbody>
        </table>
        {!lots.length && (
          <div className="p-10 text-center text-sm text-muted-foreground">
            <PackageOpen className="mx-auto mb-2 size-6" aria-hidden /> This auction had no lots.
          </div>
        )}
      </div>

      <RelistDialog
        open={relisting}
        onOpenChange={setRelisting}
        count={chosen.length}
        busy={act.isPending}
        onPick={(target) => act.mutate({ action: "relist", target })}
      />
    </>
  )
}

function LotResult({ lot, selectable, checked, onCheck }: { lot: ResultLot; selectable: boolean; checked: boolean; onCheck: (on: boolean) => void }) {
  const [open, setOpen] = useState(false)
  const lastPaid = [...lot.attempts].reverse().find((a) => a.status === "Paid")
  const detailsId = `attempts-${lot.auction_lot_id}`
  return (
    <>
      <tr className={cn("grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 border-t px-4 py-3 first:border-t-0 md:table-row md:p-0", checked && "bg-primary/5")}>
        {selectable && (
          <td className="row-span-3 self-start md:py-3 md:pl-4">
            {lot.actionable ? <Checkbox checked={checked} onCheckedChange={(v) => onCheck(!!v)} aria-label={`Select ${lot.product.title}`} /> : <span className="block size-4" />}
          </td>
        )}
        <td className={cn("md:px-4 md:py-3", !selectable && "col-span-2")}>
          <div className="flex min-w-0 items-center gap-3">
            {lot.product.thumbnail ? (
              <img src={lot.product.thumbnail} alt="" loading="lazy" className="size-11 shrink-0 rounded-lg border bg-muted object-cover" />
            ) : (
              <span className="grid size-11 shrink-0 place-items-center rounded-lg border bg-muted text-muted-foreground">
                <ImageOff className="size-4" aria-hidden />
              </span>
            )}
            <div className="min-w-0">
              <p className="line-clamp-2 font-semibold md:line-clamp-1">{lot.product.title}</p>
              <p className="text-xs text-muted-foreground">
                {lot.total_bids} {lot.total_bids === 1 ? "bid" : "bids"} · {lot.bidders} {lot.bidders === 1 ? "bidder" : "bidders"}
                {lot.reserve_price ? ` · lowest price ${formatPrice(lot.reserve_price)}` : ""}
              </p>
            </div>
          </div>
        </td>
        <td className="text-right md:px-4 md:py-3 md:text-left">
          <ResultPill lot={lot} />
        </td>
        <td className={cn("whitespace-nowrap tabular-nums md:px-4 md:py-3 md:text-right", !selectable && "col-start-1")}>
          {lot.hammer ? (
            <span className="font-heading text-base font-bold">{formatPrice(lot.hammer)}</span>
          ) : lot.highest_bid ? (
            <span className="text-muted-foreground">
              High bid {formatPrice(lot.highest_bid)}
            </span>
          ) : (
            <span className="text-muted-foreground">Start {formatPrice(lot.starting_bid)}</span>
          )}
        </td>
        <td className="min-w-0 md:px-4 md:py-3">
          {lot.winner ? (
            <span className="block min-w-0">
              <span className="block truncate font-medium">{lot.winner.name}</span>
              <span className="block truncate text-xs text-muted-foreground">{lot.winner.email}</span>
            </span>
          ) : (
            <span className="text-muted-foreground md:inline">{lot.result === "Unsold" ? "" : "None"}</span>
          )}
        </td>
        <td className={cn("md:px-4 md:py-3", selectable ? "col-span-2 col-start-2" : "col-span-2")}>
          <ChargeCell lot={lot} paid={lastPaid?.amount} />
        </td>
        <td className="hidden px-2 py-3 text-right md:table-cell">
          {lot.attempts.length > 0 && (
            <Button variant="ghost" size="icon-sm" aria-expanded={open} aria-controls={detailsId} aria-label={`${open ? "Hide" : "Show"} charge attempts for ${lot.product.title}`} onClick={() => setOpen((o) => !o)}>
              <ChevronDown className={cn("transition-transform", open && "rotate-180")} />
            </Button>
          )}
        </td>
        {lot.attempts.length > 0 && (
          <td className="col-span-full md:hidden">
            <button type="button" className="text-xs font-semibold text-primary" aria-expanded={open} aria-controls={detailsId} onClick={() => setOpen((o) => !o)}>
              {open ? "Hide" : "Show"} {lot.attempts.length} charge {lot.attempts.length === 1 ? "attempt" : "attempts"}
            </button>
          </td>
        )}
      </tr>
      {open && (
        <tr id={detailsId} className="block border-t bg-muted/30 md:table-row">
          <td colSpan={7} className="block px-4 py-3 md:table-cell md:pl-18">
            <ol className="space-y-2">
              {lot.attempts.map((a, i) => (
                <li key={i} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-sm">
                  <span className="w-5 text-xs text-muted-foreground tabular-nums">{i + 1}.</span>
                  <span className="font-medium">{a.customer?.name ?? "Deleted account"}</span>
                  <span className="tabular-nums">{formatPrice(a.amount)}</span>
                  <span className={cn("font-semibold", a.status === "Paid" ? "text-success-ink" : a.status === "Failed" ? "text-error" : "text-warning-ink")}>{a.status}</span>
                  {a.reason && <span className="text-muted-foreground">{a.reason}</span>}
                  <span className="text-xs text-muted-foreground tabular-nums">{atFmt.format(parseApiDate(a.at))}</span>
                </li>
              ))}
            </ol>
          </td>
        </tr>
      )}
    </>
  )
}

function Failures({ failures }: { failures: AuctionResults["failures"] }) {
  const [all, setAll] = useState(false)
  const shown = all ? failures : failures.slice(0, 3)
  return (
    <section aria-labelledby="failures" className="mb-4 rounded-2xl border border-error/30 bg-error/5 p-4 sm:p-5">
      <h2 id="failures" className="flex items-center gap-2 text-sm font-semibold text-error">
        <CircleAlert className="size-4 shrink-0" aria-hidden />
        {failures.length === 1 ? "A product couldn't be charged" : `${failures.length} products couldn't be charged`}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">Nobody was charged for these. Put them back on sale below, or contact the bidders.</p>
      <ul className="mt-3 space-y-1.5 text-sm">
        {shown.map((f, i) => (
          <li key={i} className="flex flex-col gap-x-3 sm:flex-row">
            <span className="shrink-0 text-xs whitespace-nowrap text-muted-foreground tabular-nums sm:text-sm">{atFmt.format(parseApiDate(f.at))}</span>
            <span>{f.message}</span>
          </li>
        ))}
      </ul>
      {failures.length > 3 && (
        <button type="button" onClick={() => setAll((a) => !a)} className="mt-2 text-sm font-semibold text-error hover:underline" aria-expanded={all}>
          {all ? "Show fewer" : `Show all ${failures.length}`}
        </button>
      )}
    </section>
  )
}

function ResultPill({ lot }: { lot: ResultLot }) {
  const tone =
    lot.result === "Sold" ? "bg-success/12 text-success-ink" : lot.result === "Settling" ? "bg-warning/12 text-warning-ink" : "bg-muted text-muted-foreground"
  return (
    <span className="inline-flex flex-col items-end gap-0.5 md:items-start">
      <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap", tone)}>{lot.result}</span>
      {lot.reason && <span className="text-xs text-muted-foreground">{lot.reason}</span>}
    </span>
  )
}

function ChargeCell({ lot, paid }: { lot: ResultLot; paid?: number }) {
  if (lot.result === "Settling") return <span className="text-muted-foreground">Charging…</span>
  if (lot.result === "Unsold") {
    if (lot.actionable) return <span className="text-warning-ink">Waiting for you{lot.queued ? " · queued" : ""}</span>
    return (
      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
        <Undo2 className="size-3.5" aria-hidden /> {lot.queued ? "Queued for the next auto auction" : lot.product.state}
      </span>
    )
  }
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
      <span className={cn("font-medium", paid !== undefined ? "text-success-ink" : "text-muted-foreground")}>
        {paid !== undefined ? `Paid ${formatPrice(paid)}` : "No charge recorded"}
        {lot.fell_through > 0 && (
          <span className="ml-1 text-xs font-normal text-warning-ink">
            after {lot.fell_through} failed {lot.fell_through === 1 ? "charge" : "charges"}
          </span>
        )}
      </span>
      {lot.order && (
        <Link to={`/admin/orders?q=${encodeURIComponent(lot.order.order_number ?? String(lot.order.id))}`} className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
          <Receipt className="size-3.5" aria-hidden /> Order {lot.order.order_number ?? `#${lot.order.id}`}
        </Link>
      )}
    </div>
  )
}

function RelistDialog({ open, onOpenChange, count, busy, onPick }: { open: boolean; onOpenChange: (o: boolean) => void; count: number; busy: boolean; onPick: (id: number) => void }) {
  const [target, setTarget] = useState("")
  const upcoming = useQuery({
    queryKey: [...AUCTIONS_KEY, "upcoming"],
    queryFn: async ({ signal }) => (await listAuctions({ limit: 50, offset: 0, order: "asc", order_by: "start_date", stage: "draft,scheduled" }, signal)).data,
    enabled: open,
  })
  const options = (upcoming.data ?? []).filter((a) => a.status === "Draft" || a.status === "Scheduled")
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add to another auction</DialogTitle>
          <DialogDescription>
            {count} {count === 1 ? "product joins" : "products join"} a draft or scheduled auction with the same starting bid and lowest price.
          </DialogDescription>
        </DialogHeader>
        {upcoming.isLoading ? (
          <div className="h-24 animate-pulse rounded-xl bg-muted" />
        ) : options.length ? (
          <fieldset className="max-h-72 space-y-2 overflow-y-auto">
            <legend className="sr-only">Auction</legend>
            {options.map((a) => (
              <label
                key={a.id}
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition-colors has-focus-visible:ring-4 has-focus-visible:ring-primary/15",
                  target === String(a.id) ? "border-primary bg-primary/5" : "hover:bg-muted/50",
                )}
              >
                <input type="radio" name="relist-target" value={a.id} checked={target === String(a.id)} onChange={(e) => setTarget(e.target.value)} className="sr-only" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{a.title}</span>
                  <span className="block text-xs text-muted-foreground">
                    {a.status} · {a.total_lots} products · starts {a.starts_at ? formatStore(parseApiDate(a.starts_at)) : "when scheduled"}
                  </span>
                </span>
              </label>
            ))}
          </fieldset>
        ) : (
          <p className="rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">
            No draft or scheduled auction yet.{" "}
            <Link to="/admin/auctions/new" className="font-semibold text-primary hover:underline">
              Create one
            </Link>{" "}
            first, then come back.
          </p>
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button disabled={!target || busy} onClick={() => onPick(Number(target))}>
            {busy && <Loader2 className="animate-spin" data-icon="inline-start" />} Add {count === 1 ? "it" : `${count} products`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Stat({ label, value, strong, tone, className }: { label: string; value: React.ReactNode; strong?: boolean; tone?: "error" | "warning"; className?: string }) {
  return (
    <div className={cn("rounded-2xl border bg-card px-4 py-3.5 shadow-soft", className)}>
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className={cn("mt-1 font-heading text-xl font-bold tabular-nums", strong && "text-primary", tone === "error" && "text-error", tone === "warning" && "text-warning-ink")}>{value}</dd>
    </div>
  )
}
