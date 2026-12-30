import { useRef, useState } from "react"
import { Check } from "lucide-react"
import { toast } from "@/lib/toast"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { VerificationBanner } from "@/components/account/VerificationBanner"
import { CardStep, type ChosenCard } from "@/components/bid/CardStep"
import { AddressStep } from "@/components/bid/AddressStep"
import { addressLine, cardLabel } from "@/lib/bid-format"
import { AmountStep } from "@/components/bid/AmountStep"
import { useMediaQuery } from "@/hooks/use-media-query"
import { useRemote } from "@/hooks/use-remote"
import { errorMessage } from "@/lib/api"
import { getBidCards, placeBid, useBidStanding } from "@/lib/bids"
import { formatPrice } from "@/lib/format"
import { listAddresses, type ApiAddress } from "@/lib/orders"
import { closeBidDialog, useBidDialog, type BidTarget } from "@/stores/bid-dialog"
import { cn } from "@/lib/utils"

type Step = "card" | "address" | "amount"

/** The storefront's one bid dialog: a centred dialog from 768px up, a bottom sheet below. */
export default function BidDialog() {
  const { target, open, session } = useBidDialog()
  const desktop = useMediaQuery("(min-width: 768px)")
  if (!target) return null

  const title = "Place a bid"
  const description = `On ${target.title}`
  // A fresh flow (step 1, fresh amounts) every time the dialog opens
  const body = <BidFlow key={session} target={target} />

  if (desktop) {
    return (
      <Dialog open={open} onOpenChange={(o) => !o && closeBidDialog()}>
        <DialogContent className="max-h-[92dvh] gap-0 overflow-y-auto rounded-3xl p-0 sm:max-w-lg">
          <DialogHeader className="sr-only">
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          {body}
        </DialogContent>
      </Dialog>
    )
  }
  return (
    <Sheet open={open} onOpenChange={(o) => !o && closeBidDialog()}>
      <SheetContent side="bottom" className="max-h-[92dvh] gap-0 overflow-y-auto rounded-t-3xl pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-muted-foreground/25" aria-hidden />
        <SheetHeader className="sr-only">
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>{description}</SheetDescription>
        </SheetHeader>
        {body}
      </SheetContent>
    </Sheet>
  )
}

function BidFlow({ target }: { target: BidTarget }) {
  const { auction: a, physical } = target
  const cards = useRemote("bid-cards", (signal) => getBidCards(signal))
  const addresses = useRemote(physical ? "bid-addresses" : null, () => listAddresses())
  const [added, setAdded] = useState<ApiAddress[]>([])
  const [pickedCard, setPickedCard] = useState<ChosenCard | null>(null)
  const [pickedAddress, setPickedAddress] = useState<number | null>(null)
  const [step, setStep] = useState<Step>("card")
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const inFlight = useRef(false)

  // Until the customer picks, the newest saved card and the default address are chosen for them
  const firstCard = cards.data?.[0]
  const card = pickedCard ?? (firstCard ? { id: firstCard.id, label: cardLabel(firstCard) } : null)
  const allAddresses = [...added, ...(addresses.data ?? []).filter((x) => !added.some((n) => n.id === x.id))]
  const fallbackAddress = allAddresses.find((x) => x.is_default) ?? allAddresses[0]
  const addressId = pickedAddress ?? fallbackAddress?.id ?? null
  const address = allAddresses.find((x) => x.id === addressId) ?? null

  const steps: { id: Step; label: string }[] = [
    { id: "card", label: "Card" },
    ...(physical ? [{ id: "address" as Step, label: "Address" }] : []),
    { id: "amount", label: "Amount" },
  ]
  const index = steps.findIndex((s) => s.id === step)

  const submit = async (amount: number) => {
    if (inFlight.current || !card) return
    inFlight.current = true
    setSubmitting(true)
    setError(null)
    try {
      const { message, data } = await placeBid({
        amount,
        auctionId: a.auctionId,
        productId: target.productId,
        paymentMethodId: card.id,
        shippingAddressId: physical ? addressId : null,
      })
      useBidStanding.setState((s) => ({
        byLot: { ...s.byLot, [a.auctionLotId]: { leading: data.leading, yourBid: data.your_max_bid } },
      }))
      if (data.leading) toast.success(message || `You're the highest bidder at ${formatPrice(data.current_bid)}`)
      else toast.warning(message || "Someone has already bid more. Try a higher amount.")
      target.onPlaced?.(data)
      closeBidDialog()
    } catch (e) {
      setError(errorMessage(e) || "Your bid didn't go through. Please try again.")
    } finally {
      inFlight.current = false
      setSubmitting(false)
    }
  }

  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-3.5 border-b p-5 pr-12">
        {target.image ? (
          <img src={target.image} alt="" className="size-14 shrink-0 rounded-2xl border bg-muted object-cover" />
        ) : (
          <span className="size-14 shrink-0 rounded-2xl bg-muted" aria-hidden />
        )}
        <div className="min-w-0">
          <p className="truncate font-heading text-base font-bold">{target.title}</p>
          <p className="text-sm text-muted-foreground">
            {a.totalBids > 0 && a.currentBid !== null ? (
              <>
                Current bid <span className="font-semibold text-foreground">{formatPrice(a.currentBid)}</span>
              </>
            ) : (
              <>
                Starting bid <span className="font-semibold text-foreground">{formatPrice(a.startingBid)}</span>
              </>
            )}
          </p>
        </div>
      </div>

      <div className="space-y-5 p-5">
        <VerificationBanner />

        <ol className="flex items-center gap-2" aria-label="Steps">
          {steps.map((s, i) => {
            const done = i < index
            const current = i === index
            return (
              <li key={s.id} className="flex flex-1 items-center gap-2" aria-current={current ? "step" : undefined}>
                <span
                  className={cn(
                    "grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold transition-colors",
                    done ? "bg-primary text-primary-foreground" : current ? "bg-primary/12 text-primary ring-2 ring-primary" : "bg-muted text-muted-foreground",
                  )}
                >
                  {done ? <Check className="size-3.5" aria-hidden /> : i + 1}
                </span>
                <span className={cn("text-sm", current ? "font-semibold" : "text-muted-foreground")}>{s.label}</span>
                {i < steps.length - 1 && <span className={cn("h-px flex-1", done ? "bg-primary" : "bg-border")} aria-hidden />}
              </li>
            )
          })}
        </ol>

        {step === "card" && (
          <CardStep
            cards={cards.data}
            cardsError={cards.error}
            chosen={card}
            onChoose={setPickedCard}
            onNext={() => setStep(physical ? "address" : "amount")}
          />
        )}
        {step === "address" && (
          <AddressStep
            addresses={addresses.data ? allAddresses : null}
            error={addresses.error}
            chosenId={addressId}
            onChoose={setPickedAddress}
            onAdded={(saved) => {
              setAdded((list) => [saved, ...list])
              setPickedAddress(saved.id)
            }}
            onNext={() => setStep("amount")}
          />
        )}
        {step === "amount" && card && (
          <AmountStep
            auction={a}
            physical={physical}
            cardLabel={card.label}
            addressLabel={address ? `${address.full_name}, ${addressLine(address)}` : null}
            error={error}
            submitting={submitting}
            onEditCard={() => setStep("card")}
            onEditAddress={physical ? () => setStep("address") : null}
            onSubmit={submit}
          />
        )}
      </div>
    </div>
  )
}
