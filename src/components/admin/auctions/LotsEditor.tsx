import { useState } from "react"
import { Reorder, useDragControls } from "framer-motion"
import { ArrowDown, ArrowUp, Gavel, GripVertical, ImageOff, Plus, Trash2, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { SelectBar, PickMark } from "@/components/admin/SelectBar"
import { LotPickerDialog } from "@/components/admin/auctions/LotPickerDialog"
import { usePicking } from "@/hooks/admin/use-hold-to-select"
import { G } from "@/lib/admin/guide-targets"
import { lotError, type DraftLot } from "@/lib/admin/auction-lots"
import { formatPrice } from "@/lib/format"
import { cn } from "@/lib/utils"

const money = "h-9 w-full rounded-lg border bg-card pl-6 pr-2 text-sm tabular-nums outline-none focus:border-primary focus:ring-4 focus:ring-primary/15 aria-invalid:border-destructive disabled:bg-muted/50 disabled:text-muted-foreground"

/** The auction's products: add from the catalogue, set the starting bid and lowest price, drag (or arrows) to reorder. */
export function LotsEditor({ lots, onChange, editable, showErrors, onTakeOut }: { lots: DraftLot[]; onChange: (lots: DraftLot[]) => void; editable: boolean; showErrors: boolean; /** A live auction: take one product out (asks first, as its bids are cancelled) */ onTakeOut?: (lot: DraftLot) => void }) {
  const [picking, setPicking] = useState(false)
  const update = (id: number, patch: Partial<DraftLot>) => onChange(lots.map((l) => (l.product.id === id ? { ...l, ...patch } : l)))
  const move = (index: number, dir: -1 | 1) => {
    const next = [...lots]
    const [item] = next.splice(index, 1)
    next.splice(index + dir, 0, item)
    onChange(next)
  }
  // Products with bids stay in the auction, so they can't be ticked
  const removable = editable ? lots.filter((l) => l.totalBids === 0).map((l) => String(l.product.id)) : []
  const pick = usePicking(removable)
  const totalStart = lots.reduce((sum, l) => sum + (Number(l.startingBid) || 0), 0)

  return (
    <div className="space-y-3">
      {lots.length === 0 ? (
        <div className="rounded-2xl border border-dashed p-8 text-center">
          <span className="mx-auto grid size-11 place-items-center rounded-xl bg-secondary text-primary">
            <Gavel className="size-5" aria-hidden />
          </span>
          <p className="mt-3 font-semibold">No products yet</p>
          <p className="mx-auto max-w-sm text-sm text-muted-foreground">Add products from the catalogue. Each gets its own starting bid and, if you like, the lowest price you'll accept.</p>
          {editable && (
            <Button className="mt-4" data-guide={G.auctionAddProducts} onClick={() => setPicking(true)}>
              <Plus data-icon="inline-start" /> Add products
            </Button>
          )}
        </div>
      ) : (
        <>
          <div className="hidden grid-cols-[2.25rem_minmax(0,1fr)_7.5rem_7.5rem_5.5rem] gap-3 px-3 text-xs font-semibold text-muted-foreground md:grid">
            <span />
            <span>Product</span>
            <span>Starting bid</span>
            <span title="The lowest price you'll accept">Lowest price</span>
            <span className="text-right">Bids</span>
          </div>
          <Reorder.Group axis="y" values={lots.map((l) => l.product.id)} onReorder={(ids: number[]) => onChange(ids.map((id) => lots.find((l) => l.product.id === id)!))} className="space-y-2" {...pick.list}>
            {lots.map((lot, index) => (
              <LotRowItem
                key={lot.product.id}
                lot={lot}
                picking={pick.picking}
                pickable={removable.includes(String(lot.product.id))}
                picked={pick.has(String(lot.product.id))}
                index={index}
                count={lots.length}
                editable={editable}
                error={showErrors ? lotError(lot) : null}
                onUpdate={(patch) => update(lot.product.id, patch)}
                onMove={(dir) => move(index, dir)}
                onRemove={() => onChange(lots.filter((l) => l.product.id !== lot.product.id))}
                onTakeOut={onTakeOut && (() => onTakeOut(lot))}
              />
            ))}
          </Reorder.Group>
          {pick.picking && (
            <SelectBar count={pick.count} all={pick.all} onAll={pick.pickAll} onClear={pick.clear}>
              <Button type="button" size="sm" variant="outline" className="text-error hover:text-error" onClick={() => onChange(lots.filter((l) => !pick.has(String(l.product.id))))}>
                <Trash2 data-icon="inline-start" /> Take out of the auction
              </Button>
            </SelectBar>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-sm text-muted-foreground">
              {lots.length} {lots.length === 1 ? "product" : "products"} · opening bids add up to <span className="font-semibold text-foreground tabular-nums">{formatPrice(totalStart)}</span>
            </p>
            {editable && (
              <Button variant="outline" data-guide={G.auctionAddProducts} onClick={() => setPicking(true)}>
                <Plus data-icon="inline-start" /> Add products
              </Button>
            )}
          </div>
        </>
      )}
      <LotPickerDialog
        open={picking}
        onOpenChange={setPicking}
        exclude={new Set(lots.map((l) => l.product.id))}
        onAdd={(products) =>
          onChange([
            ...lots,
            ...products.map((p) => ({
              product: { id: p.id, title: p.title, thumbnail: p.thumbnail, product_type: p.product_type },
              startingBid: String(Math.max(1, Math.ceil(Number(p.price)))),
              reserve: "",
              totalBids: 0,
              currentBid: null,
            })),
          ])
        }
      />
    </div>
  )
}

function LotRowItem({
  lot,
  picking,
  pickable,
  picked,
  index,
  count,
  editable,
  error,
  onUpdate,
  onMove,
  onRemove,
  onTakeOut,
}: {
  lot: DraftLot
  picking: boolean
  pickable: boolean
  picked: boolean
  index: number
  count: number
  editable: boolean
  error: string | null
  onUpdate: (patch: Partial<DraftLot>) => void
  onMove: (dir: -1 | 1) => void
  onRemove: () => void
  onTakeOut?: () => void
}) {
  const controls = useDragControls()
  const locked = !editable || lot.totalBids > 0
  const title = lot.product.title
  return (
    <Reorder.Item
      value={lot.product.id}
      data-pick={pickable ? lot.product.id : undefined}
      dragListener={false}
      dragControls={controls}
      className={cn("list-none rounded-xl border bg-card p-3", error && "border-destructive/50", picking && (pickable ? "cursor-pointer" : "opacity-50"), picked && "border-primary bg-primary/6 ring-1 ring-primary")}
      whileDrag={{ scale: 1.01, boxShadow: "var(--shadow-lift)", zIndex: 10 }}
    >
      {picking && pickable && (
        <button type="button" role="checkbox" aria-checked={picked} aria-label={`Select ${title}`} className="mb-2 flex items-center gap-2 text-sm font-semibold">
          <PickMark on={picked} /> {picked ? "Selected" : "Tap to select"}
        </button>
      )}
      <div inert={picking} className="grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-center gap-3 md:grid-cols-[2.25rem_minmax(0,1fr)_7.5rem_7.5rem_5.5rem]">
        {editable ? (
          <button
            type="button"
            onPointerDown={(e) => controls.start(e)}
            data-no-hold=""
            className="grid size-9 cursor-grab touch-none place-items-center rounded-lg text-muted-foreground hover:bg-accent active:cursor-grabbing"
            aria-label={`Drag to reorder ${title}`}
          >
            <GripVertical className="size-5" aria-hidden />
          </button>
        ) : (
          <span className="grid size-9 place-items-center text-sm font-semibold text-muted-foreground tabular-nums">{index + 1}</span>
        )}
        <div className="flex min-w-0 items-center gap-3">
          {lot.product.thumbnail ? (
            <img src={lot.product.thumbnail} alt="" className="size-11 shrink-0 rounded-lg border bg-muted object-cover" />
          ) : (
            <span className="grid size-11 shrink-0 place-items-center rounded-lg border bg-muted text-muted-foreground">
              <ImageOff className="size-4" aria-hidden />
            </span>
          )}
          <div className="min-w-0">
            <p className="line-clamp-1 text-sm font-semibold">{title}</p>
            <p className="text-xs text-muted-foreground">
              No. {index + 1} · {lot.product.product_type}
              {lot.product.product_type !== "Physical" && " · no shipping"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1 md:hidden">
          {editable && (
            <>
              <Button variant="ghost" size="icon-sm" disabled={index === 0} onClick={() => onMove(-1)} aria-label={`Move ${title} up`}>
                <ArrowUp />
              </Button>
              <Button variant="ghost" size="icon-sm" disabled={index === count - 1} onClick={() => onMove(1)} aria-label={`Move ${title} down`}>
                <ArrowDown />
              </Button>
            </>
          )}
        </div>
        <div data-guide={G.auctionBids} className="col-span-3 grid grid-cols-2 items-end gap-3 md:col-span-2 md:contents">
          <MoneyInput label={`Starting bid for ${title}`} shortLabel="Starting bid" value={lot.startingBid} disabled={locked} invalid={!!error && !lot.reserve} onChange={(v) => onUpdate({ startingBid: v })} />
          <MoneyInput label={`Lowest price you'll accept for ${title}`} shortLabel="Lowest price you'll accept" placeholder="None" value={lot.reserve} disabled={!editable} invalid={!!error && !!lot.reserve} onChange={(v) => onUpdate({ reserve: v })} />
        </div>
        <div className="col-span-3 flex items-center justify-between gap-2 md:col-span-1 md:justify-end">
          <span className="text-sm text-muted-foreground tabular-nums md:hidden">{lot.totalBids} bids</span>
          <span className="hidden text-sm tabular-nums md:inline">
            {lot.totalBids ? (
              <span title={lot.currentBid ? `Current bid ${formatPrice(lot.currentBid)}` : undefined}>
                {lot.totalBids} · <span className="font-semibold">{formatPrice(lot.currentBid ?? 0)}</span>
              </span>
            ) : (
              <span className="text-muted-foreground">None</span>
            )}
          </span>
          {editable && (
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={onRemove}
              disabled={lot.totalBids > 0}
              aria-label={`Remove ${title}`}
              title={lot.totalBids > 0 ? "It has bids, so it stays" : undefined}
              className="text-muted-foreground hover:text-destructive"
            >
              <X />
            </Button>
          )}
          {!editable && onTakeOut && (
            <Button variant="ghost" size="sm" onClick={onTakeOut} className="text-muted-foreground hover:text-destructive" aria-label={`Take ${title} out of the auction`}>
              <X data-icon="inline-start" /> Take out
            </Button>
          )}
        </div>
      </div>
      {error && (
        <p className="mt-2 pl-12 text-[0.8rem] text-destructive" role="alert">
          {error}
        </p>
      )}
    </Reorder.Item>
  )
}

function MoneyInput({
  label,
  shortLabel,
  value,
  onChange,
  disabled,
  invalid,
  placeholder,
}: {
  label: string
  shortLabel: string
  value: string
  onChange: (v: string) => void
  disabled?: boolean
  invalid?: boolean
  placeholder?: string
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-muted-foreground md:sr-only">{shortLabel}</span>
      <span className="relative block">
        <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-sm text-muted-foreground">$</span>
        <input
          inputMode="numeric"
          aria-label={label}
          value={value}
          placeholder={placeholder}
          disabled={disabled}
          aria-invalid={invalid}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))}
          className={money}
        />
      </span>
    </label>
  )
}
