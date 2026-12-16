import { useState } from "react"
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js"
import { CreditCard, Loader2, Lock, Plus, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useTheme } from "@/components/theme/theme-context"
import { useRemote } from "@/hooks/use-remote"
import { createBidSetupIntent, type SavedCard } from "@/lib/bids"
import { ELEMENTS_FONTS, getStripe, stripeAppearance } from "@/lib/stripe"
import { cn } from "@/lib/utils"
import { cardLabel } from "@/lib/bid-format"

export type ChosenCard = { id: string; label: string }

/** Step 1: a saved card, or a new one saved with a Stripe SetupIntent. "We only charge this card if you win." */
export function CardStep({
  cards,
  cardsError,
  chosen,
  onChoose,
  onNext,
}: {
  cards: SavedCard[] | null
  cardsError: string | null
  chosen: ChosenCard | null
  onChoose: (card: ChosenCard) => void
  onNext: () => void
}) {
  const [adding, setAdding] = useState(false)
  const showForm = adding || (cards !== null && cards.length === 0)

  return (
    <div className="space-y-4">
      <p className="flex gap-2.5 rounded-2xl bg-secondary/70 p-3.5 text-sm">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
        <span>
          <span className="font-semibold">We only charge this card if you win.</span>{" "}
          <span className="text-muted-foreground">Your bank may show a $0.50 check that disappears on its own.</span>
        </span>
      </p>

      {cards === null && !cardsError ? (
        <div className="h-28 animate-pulse rounded-2xl bg-muted" aria-busy="true" aria-label="Loading your cards" />
      ) : (
        <>
          {cards && cards.length > 0 && (
            <div role="radiogroup" aria-label="Card for this bid" className="space-y-2">
              {cards.map((c) => {
                const selected = chosen?.id === c.id && !adding
                return (
                  <button
                    key={c.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => {
                      setAdding(false)
                      onChoose({ id: c.id, label: cardLabel(c) })
                    }}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-2xl border bg-card p-3.5 text-left transition-colors",
                      selected ? "border-primary ring-2 ring-primary/20" : "hover:border-primary/40",
                    )}
                  >
                    <span className="grid size-10 place-items-center rounded-xl bg-secondary text-primary">
                      <CreditCard className="size-5" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{cardLabel(c)}</span>
                      <span className="block text-xs text-muted-foreground">
                        Expires {String(c.exp_month).padStart(2, "0")}/{String(c.exp_year).slice(-2)}
                      </span>
                    </span>
                    <span className={cn("size-4 rounded-full border-2", selected ? "border-[5px] border-primary" : "border-muted-foreground/40")} aria-hidden />
                  </button>
                )
              })}
              {chosen && !cards.some((c) => c.id === chosen.id) && !adding && (
                <p className="flex items-center gap-3 rounded-2xl border border-primary bg-card p-3.5 ring-2 ring-primary/20">
                  <CreditCard className="size-5 text-primary" aria-hidden /> <span className="font-semibold">{chosen.label}</span>
                </p>
              )}
              {!adding && (
                <button
                  type="button"
                  onClick={() => setAdding(true)}
                  className="flex w-full items-center gap-3 rounded-2xl border border-dashed p-3.5 text-left text-sm font-semibold text-primary transition-colors hover:border-primary/50 hover:bg-secondary/40"
                >
                  <Plus className="size-4" aria-hidden /> Use a different card
                </button>
              )}
            </div>
          )}

          {cardsError && <p className="text-sm text-muted-foreground">We couldn't load your saved cards, so add the card for this bid below.</p>}

          {(showForm || cardsError) && (
            <NewCard
              onSaved={(card) => {
                setAdding(false)
                onChoose(card)
                onNext()
              }}
              onCancel={cards && cards.length > 0 ? () => setAdding(false) : undefined}
            />
          )}
        </>
      )}

      {!showForm && !cardsError && cards !== null && (
        <Button size="xl" className="w-full" disabled={!chosen} onClick={onNext}>
          Continue
        </Button>
      )}
    </div>
  )
}

/** Stripe's card fields in setup mode: the card is saved for off-session use (charged only for a win). */
function NewCard({ onSaved, onCancel }: { onSaved: (card: ChosenCard) => void; onCancel?: () => void }) {
  const [stripe] = useState(getStripe)
  const dark = useTheme().theme === "dark"
  const intent = useRemote(stripe ? "bid-setup-intent" : null, () => createBidSetupIntent())

  if (!stripe) {
    return (
      <p role="alert" className="rounded-2xl border border-warning/40 bg-warning/10 p-4 text-sm">
        Card payments aren't switched on for this store yet, so bids can't be placed. Please try again later.
      </p>
    )
  }
  if (intent.error) return <p role="alert" className="rounded-2xl bg-error/8 p-4 text-sm text-error">{intent.error}</p>
  if (!intent.data) return <div className="h-48 animate-pulse rounded-2xl bg-muted" aria-busy="true" aria-label="Loading card form" />

  return (
    <Elements
      key={intent.data.client_secret}
      stripe={stripe}
      options={{ clientSecret: intent.data.client_secret, appearance: stripeAppearance(dark), fonts: ELEMENTS_FONTS }}
    >
      <CardForm onSaved={onSaved} onCancel={onCancel} />
    </Elements>
  )
}

function CardForm({ onSaved, onCancel }: { onSaved: (card: ChosenCard) => void; onCancel?: () => void }) {
  const stripe = useStripe()
  const elements = useElements()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const save = async () => {
    if (!stripe || !elements || saving) return
    setSaving(true)
    setError(null)
    // Cards that need 3D Secure are checked here, while the customer is present
    const { error: setupError, setupIntent } = await stripe.confirmSetup({ elements, redirect: "if_required" })
    setSaving(false)
    if (setupError) {
      setError(setupError.message ?? "This card couldn't be saved. Please try another card.")
      return
    }
    const pm = setupIntent?.payment_method
    const id = typeof pm === "string" ? pm : pm?.id
    if (!id) {
      setError("This card couldn't be saved. Please try another card.")
      return
    }
    const card = typeof pm === "object" && pm?.card ? pm.card : null
    onSaved({ id, label: card ? cardLabel(card) : "Your new card" })
  }

  return (
    <div className="space-y-4 rounded-2xl border bg-card p-4">
      <p className="flex items-center gap-2 text-sm font-semibold">
        <Lock className="size-4 text-primary" aria-hidden /> Add a card
      </p>
      <PaymentElement options={{ layout: "tabs" }} onChange={() => setError(null)} />
      {error && (
        <p role="alert" className="text-sm text-error">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        {onCancel && (
          <Button type="button" size="xl" variant="outline" onClick={onCancel} disabled={saving}>
            Back
          </Button>
        )}
        <Button type="button" size="xl" className="flex-1" onClick={save} disabled={!stripe || saving}>
          {saving && <Loader2 className="animate-spin" data-icon="inline-start" />} Save card and continue
        </Button>
      </div>
    </div>
  )
}
