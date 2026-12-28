import { useState, type FormEvent } from "react"
import { Link, useNavigate } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { CalendarSync, Gavel, Loader2, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ChoiceCards } from "@/components/admin/settings/SettingsKit"
import { AmountRows } from "@/components/admin/catalogue/AmountRows"
import { AUCTIONS_KEY, getOverview, listAuctions } from "@/lib/admin/auctions"
import type { DraftLot } from "@/lib/admin/auction-lots"
import { PRODUCTS_KEY, moveProducts, type ProductRow } from "@/lib/admin/catalogue"
import { P } from "@/lib/admin/permissions"
import { useAdminMutation } from "@/lib/admin/query"
import { formatStore } from "@/lib/admin/store-time"
import { parseApiDate } from "@/lib/format"
import { useCan } from "@/stores/admin-auth"

const opening = (p: ProductRow) => String(Math.max(1, Math.ceil(Number(p.starting_price) || 0)))
const valid = (bid: string) => /^\d+$/.test(bid) && Number(bid) >= 1

/** Coins (or any products) into a draft or scheduled auction, the next automatic one, or a new one, each with its starting bid. */
export function AddToAuctionDialog({ products, onClose, onDone }: { products: ProductRow[] | null; onClose: () => void; onDone?: () => void }) {
  return (
    <Dialog open={products !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[90dvh] flex-col gap-0 p-0 sm:max-w-lg">
        {products && <AddForm key={products.map((p) => p.id).join()} products={products} onClose={onClose} onDone={onDone} />}
      </DialogContent>
    </Dialog>
  )
}

function AddForm({ products, onClose, onDone }: { products: ProductRow[]; onClose: () => void; onDone?: () => void }) {
  const navigate = useNavigate()
  const canCreate = useCan(P.createAuction)
  const auctions = useQuery({
    queryKey: [...AUCTIONS_KEY, "open"],
    queryFn: async ({ signal }) => (await listAuctions({ limit: 50, offset: 0, order: "asc", order_by: "start_date", stage: "draft,scheduled" }, signal)).data,
  })
  const overview = useQuery({ queryKey: [...AUCTIONS_KEY, "overview"], queryFn: ({ signal }) => getOverview(signal) })
  const [picked, setPicked] = useState<string | null>(null)
  const [bids, setBids] = useState<Record<number, string>>(() => Object.fromEntries(products.map((p) => [p.id, opening(p)])))
  const [tried, setTried] = useState(false)
  const move = useAdminMutation(moveProducts, { invalidate: [PRODUCTS_KEY, AUCTIONS_KEY] })

  const auto = overview.data?.auto
  // Coins left over from an ended auction can go into an existing auction, but the auction form can't pick them
  const canStartNew = canCreate && products.every((p) => p.state === "For sale" || p.auction_queue)
  const where = picked ?? (auctions.data?.[0] ? String(auctions.data[0].id) : "queue")
  const many = products.length > 1
  const what = many ? `${products.length} coins` : "coin"
  const wrong = products.some((p) => !valid(bids[p.id]))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (wrong) return
    const items = products.map((p) => ({ product: p.id, starting_bid: Number(bids[p.id]) }))
    if (where === "new") {
      const lots: DraftLot[] = products.map((p) => ({
        product: { id: p.id, title: p.title, thumbnail: p.thumbnail, product_type: p.product_type },
        startingBid: bids[p.id],
        reserve: "",
        totalBids: 0,
        currentBid: null,
      }))
      navigate("/admin/auctions/new", { state: { lots } })
      return
    }
    try {
      await move.mutateAsync(where === "queue" ? { action: "queue", products: items } : { action: "auction", auction: Number(where), products: items })
      onDone?.()
      onClose()
    } catch {
      // The server's reason was shown; the dialog stays open
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
      <DialogHeader className="border-b p-5 pr-12 text-left">
        <DialogTitle className="font-heading text-lg font-extrabold">Add {many ? what : "to auction"}{many && " to an auction"}</DialogTitle>
        <DialogDescription>{many ? "Choose where they go and what the bidding starts at." : products[0].title}</DialogDescription>
      </DialogHeader>
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain p-5">
        {auctions.isPending || overview.isPending ? (
          <Loader2 className="mx-auto my-6 size-6 animate-spin text-primary" aria-label="Loading auctions" />
        ) : (
          <ChoiceCards
            label="Which auction?"
            value={where}
            onChange={setPicked}
            options={[
              ...(auctions.data ?? []).map((a) => ({
                value: String(a.id),
                label: a.title,
                icon: <Gavel className="size-3.5 shrink-0 text-primary" aria-hidden />,
                hint: `${a.stage === "Draft" ? "Draft" : a.starts_at ? `Starts ${formatStore(parseApiDate(a.starts_at))}` : "Scheduled"} · ${a.total_lots} ${a.total_lots === 1 ? "item" : "items"}`,
              })),
              {
                value: "queue",
                label: "Next automatic auction",
                icon: <CalendarSync className="size-3.5 shrink-0 text-primary" aria-hidden />,
                hint: auto?.enabled ? "Waits until the next auction is created by itself" : "Automatic auctions are off, so it waits until you turn them on",
              },
              ...(canStartNew ? [{ value: "new", label: "A new auction", icon: <Plus className="size-3.5 shrink-0 text-primary" aria-hidden />, hint: "Choose its name and dates next" }] : []),
            ]}
          />
        )}
        {where === "queue" && auto && !auto.enabled && (
          <p className="rounded-xl bg-warning/10 px-4 py-3 text-sm text-warning-ink">
            Automatic auctions are switched off.{" "}
            <Link to="/admin/settings?tab=auctions" className="font-semibold underline">
              Open the auction settings
            </Link>
          </p>
        )}

        <fieldset className="space-y-2">
          <legend className="mb-2 text-sm font-medium text-foreground/85">Starting bid (whole dollars)</legend>
          <AmountRows products={products} values={bids} onChange={setBids} invalid={(bid) => tried && !valid(bid)} inputMode="numeric" />
          {tried && wrong && (
            <p role="alert" className="text-[0.8rem] text-destructive">
              Enter a starting bid of $1 or more, in whole dollars.
            </p>
          )}
        </fieldset>
      </div>
      <DialogFooter className="m-0 flex-row justify-end gap-2 border-t p-4">
        <Button type="button" variant="outline" className="h-11" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" className="h-11 px-5" disabled={move.isPending || auctions.isPending}>
          {move.isPending && <Loader2 className="size-4 animate-spin" aria-hidden />}
          {where === "new" ? "Set up the auction" : where === "queue" ? "Put in the queue" : "Add to auction"}
        </Button>
      </DialogFooter>
    </form>
  )
}
