import { useState } from "react"
import { Loader2 } from "lucide-react"
import { usePlaceOrder } from "@/hooks/use-place-order"
import type { ShippingMethodId } from "@/lib/pricing"
import { cn } from "@/lib/utils"

type Wallet = "apple" | "google" | "link"

const LABELS: Record<Wallet, string> = { apple: "Apple Pay", google: "Google Pay", link: "Link" }

/** Demo details a wallet would hand over (email and address come from the wallet in a real integration). */
const WALLET_CONTACT = {
  email: "wallet.buyer@example.com",
  address: {
    firstName: "Alex",
    lastName: "Morgan",
    line1: "350 Mission Street",
    city: "San Francisco",
    region: "CA",
    postalCode: "94105",
    country: "US",
  },
}

type ExpressCheckoutProps = {
  shippingMethod?: ShippingMethodId
  className?: string
  /** Called before paying, e.g. to close the cart drawer */
  onStart?: () => void
}

/**
 * Mock Apple Pay / Google Pay / Link buttons.
 * TODO(stripe): replace with Stripe's Express Checkout Element
 * (elements.create("expressCheckout")) and confirm the PaymentIntent on "confirm".
 */
export function ExpressCheckout({ shippingMethod = "standard", className, onStart }: ExpressCheckoutProps) {
  const placeOrder = usePlaceOrder()
  const [busy, setBusy] = useState<Wallet | null>(null)

  const pay = (wallet: Wallet) => {
    if (busy) return
    onStart?.()
    setBusy(wallet)
    // Simulate the wallet sheet and payment confirmation
    window.setTimeout(() => {
      placeOrder({ ...WALLET_CONTACT, shippingMethod, paymentLabel: LABELS[wallet] })
    }, 1300)
  }

  const base =
    "relative flex h-11 flex-1 items-center justify-center gap-1.5 rounded-btn text-[0.95rem] font-semibold transition-[filter,transform] hover:brightness-110 active:translate-y-px disabled:opacity-70"

  return (
    <div className={cn("grid grid-cols-3 gap-2", className)} role="group" aria-label="Express checkout">
      <button type="button" onClick={() => pay("apple")} disabled={!!busy} className={cn(base, "bg-black text-white")} aria-label="Pay with Apple Pay">
        {busy === "apple" ? (
          <Loader2 className="size-5 animate-spin" aria-hidden />
        ) : (
          <>
            <svg viewBox="0 0 17 20" className="size-[17px] fill-current" aria-hidden>
              <path d="M14.1 10.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9C3.6 4.8 2 5.8 1.1 7.3c-1.9 3.2-.5 8 1.3 10.6.9 1.3 1.9 2.7 3.3 2.6 1.3-.1 1.8-.9 3.4-.9 1.6 0 2 .9 3.4.8 1.4 0 2.3-1.3 3.2-2.6 1-1.5 1.4-2.9 1.4-3-.1 0-2.9-1.1-2.9-4.2zM11.5 2.9c.7-.9 1.2-2.1 1.1-3.3-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.2 1.2.1 2.3-.6 3-1.5z" />
            </svg>
            Pay
          </>
        )}
      </button>
      <button
        type="button"
        onClick={() => pay("google")}
        disabled={!!busy}
        className={cn(base, "bg-white text-[#3c4043] ring-1 ring-[#dadce0] dark:ring-white/20")}
        aria-label="Pay with Google Pay"
      >
        {busy === "google" ? (
          <Loader2 className="size-5 animate-spin" aria-hidden />
        ) : (
          <>
            <svg viewBox="0 0 24 24" className="size-[18px]" aria-hidden>
              <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7z" />
              <path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.6-4.9H1.4v3.1A12 12 0 0 0 12 24z" />
              <path fill="#FBBC04" d="M5.4 14.4a7.2 7.2 0 0 1 0-4.7V6.6h-4a12 12 0 0 0 0 10.8l4-3z" />
              <path fill="#EA4335" d="M12 4.8c1.7 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.4 6.6l4 3.1C6.3 6.9 8.9 4.8 12 4.8z" />
            </svg>
            Pay
          </>
        )}
      </button>
      <button type="button" onClick={() => pay("link")} disabled={!!busy} className={cn(base, "bg-[#00d66f] text-[#011e0f]")} aria-label="Pay with Link">
        {busy === "link" ? (
          <Loader2 className="size-5 animate-spin" aria-hidden />
        ) : (
          <span className="flex items-center gap-1 font-bold tracking-tight">
            <span className="grid size-[18px] place-items-center rounded-full bg-[#011e0f] text-[11px] text-[#00d66f]">›</span>
            link
          </span>
        )}
      </button>
    </div>
  )
}
