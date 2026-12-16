import { useId, useState } from "react"
import { CreditCard, Gavel, Loader2, MapPin, Pencil } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { AuctionState } from "@/data/types"
import { formatPrice } from "@/lib/format"
import { winTotals } from "@/lib/bid-format"
import { cn } from "@/lib/utils"

const QUICK_STEPS = [1, 2, 5]

/** Step 3: the amount. Suggests the next minimum bid, offers a few quick picks and takes any whole-dollar amount. */
export function AmountStep({
  auction: a,
  physical,
  cardLabel,
  addressLabel,
  error,
  submitting,
  onEditCard,
  onEditAddress,
  onSubmit,
}: {
  auction: AuctionState
  physical: boolean
  cardLabel: string
  addressLabel: string | null
  error: string | null
  submitting: boolean
  onEditCard: () => void
  onEditAddress: (() => void) | null
  onSubmit: (amount: number) => void
}) {
  const min = a.nextMinimumBid
  const picks = [min, ...QUICK_STEPS.map((n) => min + n * a.bidIncrement)]
  const [amount, setAmount] = useState<number>(min)
  const [custom, setCustom] = useState("")
  const [touched, setTouched] = useState(false)
  const inputId = useId()
  const hintId = useId()

  const typed = custom.trim() === "" ? null : Number(custom)
  const value = typed ?? amount
  const invalid = !Number.isInteger(value) || value < min
  const totals = winTotals(Number.isFinite(value) ? value : 0, physical)

  const submit = () => {
    setTouched(true)
    if (invalid || submitting) return
    onSubmit(value)
  }

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
      noValidate
    >
      <fieldset className="space-y-2.5">
        <legend className="mb-2.5 text-sm font-semibold">Your bid</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {picks.map((p, i) => {
            const selected = typed === null && amount === p
            return (
              <button
                key={p}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  setAmount(p)
                  setCustom("")
                }}
                className={cn(
                  "rounded-2xl border bg-card px-3 py-2.5 text-left transition-colors",
                  selected ? "border-primary bg-primary/6 ring-2 ring-primary/20" : "hover:border-primary/40",
                )}
              >
                <span className="block font-price text-lg leading-tight">{formatPrice(p)}</span>
                <span className="block text-xs text-muted-foreground">{i === 0 ? "Minimum" : `+${QUICK_STEPS[i - 1]} ${QUICK_STEPS[i - 1] === 1 ? "step" : "steps"}`}</span>
              </button>
            )
          })}
        </div>
        <div>
          <label htmlFor={inputId} className="sr-only">
            Or enter your own amount in whole dollars
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 font-price text-muted-foreground" aria-hidden>
              $
            </span>
            <Input
              id={inputId}
              inputMode="numeric"
              autoComplete="off"
              placeholder={`Your own amount, ${formatPrice(min)} or more`}
              value={custom}
              onChange={(e) => setCustom(e.target.value.replace(/[^\d]/g, "").slice(0, 7))}
              aria-invalid={touched && invalid}
              aria-describedby={hintId}
              className="h-12 rounded-2xl pl-8 font-price text-base placeholder:font-sans placeholder:font-normal"
            />
          </div>
          <p id={hintId} className={cn("mt-1.5 text-xs", touched && invalid ? "text-error" : "text-muted-foreground")}>
            {touched && invalid
              ? `Bid ${formatPrice(min)} or more, in whole dollars.`
              : a.bidCountsInFull
                ? "Your bid counts in full straight away."
                : "This is the most you'd pay. We bid for you, only as much as it takes to keep you in the lead."}
          </p>
        </div>
      </fieldset>

      <dl className="space-y-2 rounded-2xl bg-muted/50 p-4 text-sm">
        <div className="flex justify-between gap-3">
          <dt className="text-muted-foreground">Your bid</dt>
          <dd className="font-medium tabular-nums">{formatPrice(invalid ? min : value)}</dd>
        </div>
        {physical && (
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground">Shipping (estimated)</dt>
            <dd className="font-medium tabular-nums">{totals.shipping === 0 ? "Free" : formatPrice(totals.shipping)}</dd>
          </div>
        )}
        {totals.tax > 0 && (
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground">Tax (estimated)</dt>
            <dd className="font-medium tabular-nums">{formatPrice(totals.tax)}</dd>
          </div>
        )}
        <div className="flex justify-between gap-3 border-t pt-2">
          <dt className="font-semibold">If you win</dt>
          <dd className="font-price text-base tabular-nums">{formatPrice(invalid ? winTotals(min, physical).total : totals.total)}</dd>
        </div>
      </dl>

      <div className="divide-y rounded-2xl border text-sm">
        <SummaryLine icon={<CreditCard className="size-4" aria-hidden />} label="Charged to" value={cardLabel} onEdit={onEditCard} editLabel="Change card" />
        {physical && addressLabel && onEditAddress && (
          <SummaryLine icon={<MapPin className="size-4" aria-hidden />} label="Ships to" value={addressLabel} onEdit={onEditAddress} editLabel="Change address" />
        )}
      </div>

      <p className="text-xs leading-relaxed text-muted-foreground">
        Nothing is charged now. If yours is the winning bid when the auction closes, we charge this card the total above
        {physical ? " and ship the lot to this address" : ""}. If the charge fails, the lot goes to the next bidder.
      </p>

      {error && (
        <p role="alert" className="rounded-2xl border border-error/30 bg-error/8 px-4 py-3 text-sm text-error">
          {error}
        </p>
      )}

      <Button type="submit" size="xl" variant="gradient" className="h-12 w-full text-base" disabled={submitting}>
        {submitting ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <Gavel data-icon="inline-start" />}
        {submitting ? "Placing your bid…" : invalid ? "Place bid" : `Place bid of ${formatPrice(value)}`}
      </Button>
    </form>
  )
}

function SummaryLine({
  icon,
  label,
  value,
  onEdit,
  editLabel,
}: {
  icon: React.ReactNode
  label: string
  value: string
  onEdit: () => void
  editLabel: string
}) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <span className="text-primary">{icon}</span>
      <p className="min-w-0 flex-1">
        <span className="block text-xs text-muted-foreground">{label}</span>
        <span className="block truncate font-medium">{value}</span>
      </p>
      <Button type="button" variant="ghost" size="icon-sm" onClick={onEdit} aria-label={editLabel} title={editLabel}>
        <Pencil />
      </Button>
    </div>
  )
}
