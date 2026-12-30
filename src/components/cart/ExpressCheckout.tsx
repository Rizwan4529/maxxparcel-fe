import { useRef, useState, type ReactNode } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import { Elements, ExpressCheckoutElement, useElements, useStripe } from "@stripe/react-stripe-js"
import type {
  StripeExpressCheckoutElementConfirmEvent,
  StripeExpressCheckoutElementReadyEvent,
} from "@stripe/stripe-js"
import { toast } from "@/lib/toast"
import { useTheme } from "@/components/theme/theme-context"
import { useCartStore } from "@/stores/cart"
import { useIsSignedIn } from "@/stores/auth"
import { computeTotals, shippingMethods, type ShippingMethodId } from "@/lib/pricing"
import { confirmOrderPayment, finishCheckout, orderSuccessPath, prepareOrder } from "@/lib/checkout"
import { createAddress, listAddresses, type ApiAddress } from "@/lib/orders"
import { COUNTRIES } from "@/lib/checkout-schema"
import { errorMessage } from "@/lib/api"
import { ELEMENTS_FONTS, getStripe, stripeAppearance, toCents } from "@/lib/stripe"
import type { Address } from "@/stores/orders"

type ExpressCheckoutProps = {
  /** Delivery offered first in the wallet sheet */
  shippingMethod?: ShippingMethodId
  /**
   * Wraps the wallet buttons, e.g. with an "or pay faster with" divider. The whole block stays hidden when the
   * customer's browser has no wallet (or payments aren't set up), so no empty heading is left behind.
   */
  children?: (buttons: ReactNode) => ReactNode
}

/**
 * Apple Pay and Google Pay through Stripe's Express Checkout Element. The wallet hands over the shipping address
 * and delivery choice; the order is then placed on the server (which works out the charges) and paid in one go.
 */
export function ExpressCheckout({ shippingMethod = "standard", children }: ExpressCheckoutProps) {
  const items = useCartStore((s) => s.items)
  const promoCode = useCartStore((s) => s.promoCode)
  const dark = useTheme().theme === "dark"
  const stripe = getStripe()
  if (!stripe || items.length === 0) return null

  const total = computeTotals(items, promoCode, shippingMethod).total
  return (
    <Elements
      stripe={stripe}
      options={{
        mode: "payment",
        amount: Math.max(toCents(total), 50),
        currency: "usd",
        allowedPaymentMethodTypes: ["card"],
        appearance: stripeAppearance(dark),
        fonts: ELEMENTS_FONTS,
      }}
    >
      <WalletButtons shippingMethod={shippingMethod} frame={children} />
    </Elements>
  )
}

/** The wallet's address in our form's shape. */
function walletAddress(event: StripeExpressCheckoutElementConfirmEvent): Address | null {
  const s = event.shippingAddress
  if (!s?.address) return null
  const [firstName = "", ...rest] = (s.name ?? "").trim().split(/\s+/)
  return {
    firstName,
    lastName: rest.join(" "),
    line1: s.address.line1,
    line2: s.address.line2 || undefined,
    city: s.address.city,
    region: s.address.state,
    postalCode: s.address.postal_code,
    country: s.address.country,
    phone: event.billingDetails?.phone || undefined,
  }
}

const sameAddress = (a: ApiAddress, b: Address) =>
  a.address.trim().toLowerCase() === b.line1.trim().toLowerCase() &&
  (a.postal_code ?? "").replace(/\s/g, "").toLowerCase() === b.postalCode.replace(/\s/g, "").toLowerCase() &&
  a.full_name.trim().toLowerCase() === `${b.firstName} ${b.lastName}`.trim().toLowerCase()

/** Use the saved address when the wallet's matches one, so repeat wallet orders don't fill the address book. */
async function savedAddressId(address: Address) {
  const saved = await listAddresses()
  const match = saved.find((a) => sameAddress(a, address))
  if (match) return match.id
  const created = await createAddress(address, { label: "Wallet" })
  return created.data.id
}

function WalletButtons({
  shippingMethod,
  frame,
}: {
  shippingMethod: ShippingMethodId
  frame?: (buttons: ReactNode) => ReactNode
}) {
  const stripe = useStripe()
  const elements = useElements()
  const navigate = useNavigate()
  const location = useLocation()
  const signedIn = useIsSignedIn()
  const [available, setAvailable] = useState(false)
  const method = useRef<ShippingMethodId>(shippingMethod)

  const cartTotals = (m: ShippingMethodId) => {
    const { items, promoCode } = useCartStore.getState()
    return computeTotals(items, promoCode, m)
  }

  const onReady = ({ availablePaymentMethods }: StripeExpressCheckoutElementReadyEvent) =>
    setAvailable(!!availablePaymentMethods && Object.values(availablePaymentMethods).some(Boolean))

  const buttons = (
    <ExpressCheckoutElement
      options={{
        buttonHeight: 44,
        buttonType: { applePay: "buy", googlePay: "buy" },
        buttonTheme: { applePay: "black", googlePay: "black" },
        paymentMethods: { link: "never", amazonPay: "never", paypal: "never", klarna: "never" },
        layout: { maxColumns: 2, maxRows: 1, overflow: "never" },
      }}
      onReady={onReady}
      onClick={(event) => {
        if (!signedIn) {
          // Orders belong to an account: sign in first, then come back here
          navigate(`/login?next=${encodeURIComponent(location.pathname)}`)
          return
        }
        method.current = shippingMethod
        const totals = cartTotals(shippingMethod)
        const methods = shippingMethods(totals.physicalSubtotal)
        // The checkout's chosen delivery is listed first so the wallet preselects it
        methods.sort((a, b) => Number(b.id === shippingMethod) - Number(a.id === shippingMethod))
        event.resolve({
          emailRequired: true,
          phoneNumberRequired: totals.hasPhysical,
          shippingAddressRequired: totals.hasPhysical,
          ...(totals.hasPhysical
            ? {
                allowedShippingCountries: COUNTRIES.map((c) => c.code),
                shippingRates: methods.map((m) => ({ id: m.id, displayName: m.label, amount: toCents(m.price) })),
              }
            : {}),
        })
      }}
      onShippingAddressChange={(event) => event.resolve()}
      onShippingRateChange={(event) => {
        method.current = event.shippingRate.id as ShippingMethodId
        elements?.update({ amount: Math.max(toCents(cartTotals(method.current).total), 50) })
        event.resolve()
      }}
      onConfirm={async (event) => {
        if (!stripe || !elements) return
        const { error: submitError } = await elements.submit()
        if (submitError) {
          event.paymentFailed({ reason: "fail", message: submitError.message })
          return
        }
        const { items, promoCode } = useCartStore.getState()
        const totals = cartTotals(method.current)
        let order
        try {
          const address = totals.hasPhysical ? walletAddress(event) : null
          if (totals.hasPhysical && !address) throw new Error("Your wallet didn't share a shipping address.")
          order = await prepareOrder({
            items,
            shippingAddressId: address ? await savedAddressId(address) : null,
            shippingMethod: method.current,
            promoCode,
          })
        } catch (error) {
          event.paymentFailed({ reason: "fail", message: errorMessage(error) })
          toast.error(errorMessage(error))
          return
        }
        const failed = await confirmOrderPayment(stripe, elements, order, totals.total)
        if (failed) {
          toast.error(failed)
          return
        }
        navigate(orderSuccessPath(order.orderId), { replace: location.pathname === "/checkout" })
        finishCheckout()
      }}
    />
  )

  return <div hidden={!available}>{frame ? frame(buttons) : buttons}</div>
}
