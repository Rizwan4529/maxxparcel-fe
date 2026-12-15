import { useEffect, useMemo, useState, type ReactNode } from "react"
import { Link, Navigate, useNavigate } from "react-router-dom"
import { Controller, useForm, useWatch, type UseFormRegister } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { motion } from "framer-motion"
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js"
import { AlertCircle, Loader2, Lock, MapPin, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { EmptyCart } from "@/components/cart/EmptyCart"
import { ExpressCheckout } from "@/components/cart/ExpressCheckout"
import { CheckoutSection, SelectField, TextField } from "@/components/checkout/Fields"
import { CheckoutSummary } from "@/components/checkout/CheckoutSummary"
import { useTheme } from "@/components/theme/theme-context"
import { useBuyableItems, useCartStore } from "@/stores/cart"
import { useIsSignedIn, useUser } from "@/stores/auth"
import {
  COUNTRIES,
  NEW_ADDRESS,
  checkoutDefaults,
  countryName,
  makeCheckoutSchema,
  toAddressInput,
  type CheckoutValues,
} from "@/lib/checkout-schema"
import { computeTotals, shippingMethods, type ShippingMethodId } from "@/lib/pricing"
import { confirmOrderPayment, finishCheckout, orderSuccessPath, prepareOrder } from "@/lib/checkout"
import { createAddress, listAddresses, type ApiAddress } from "@/lib/orders"
import { setAccountNewsletter } from "@/lib/newsletter"
import { errorMessage } from "@/lib/api"
import { ELEMENTS_FONTS, STRIPE_KEY, getStripe, stripeAppearance, toCents } from "@/lib/stripe"
import { formatPrice } from "@/lib/format"
import { cn } from "@/lib/utils"
import { usePageMeta } from "@/hooks/use-page-meta"

export default function CheckoutPage() {
  usePageMeta({ title: "Checkout", noindex: true })
  const items = useBuyableItems()
  const signedIn = useIsSignedIn()

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <div className="rounded-3xl border bg-card p-6 shadow-soft sm:p-10">
          <EmptyCart />
        </div>
      </div>
    )
  }
  // Orders belong to an account (order history, tracking, returns): sign in first, then come straight back
  if (!signedIn) return <Navigate to="/login?next=/checkout" replace />
  return <StripeCheckout />
}

/** Stripe's fields share one Elements group with the form, so the card is confirmed with the order's payment. */
function StripeCheckout() {
  const items = useBuyableItems()
  const promoCode = useCartStore((s) => s.promoCode)
  const dark = useTheme().theme === "dark"
  // Stripe.js is only loaded once a publishable key is set; without one the page shows a notice instead of card fields
  const [stripe] = useState(getStripe)
  const startAmount = useMemo(() => computeTotals(items, promoCode).total, [items, promoCode])

  return (
    <Elements
      stripe={stripe}
      options={{
        mode: "payment",
        amount: Math.max(toCents(startAmount), 50),
        currency: "usd",
        allowedPaymentMethodTypes: ["card"],
        appearance: stripeAppearance(dark),
        fonts: ELEMENTS_FONTS,
      }}
    >
      <CheckoutForm />
    </Elements>
  )
}

const addressLine = (a: ApiAddress) =>
  [a.address, a.address_2, a.city?.name, a.state?.state_code || a.state?.name, a.postal_code].filter(Boolean).join(", ")

function CheckoutForm() {
  const stripe = useStripe()
  const elements = useElements()
  const navigate = useNavigate()
  const user = useUser()
  const items = useBuyableItems()
  const promoCode = useCartStore((s) => s.promoCode)
  const needsShipping = items.some((i) => i.type === "physical")
  const schema = useMemo(() => makeCheckoutSchema(needsShipping), [needsShipping])
  const [processing, setProcessing] = useState(false)
  const [payError, setPayError] = useState<string | null>(null)
  const [addresses, setAddresses] = useState<ApiAddress[] | null>(needsShipping ? null : [])

  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<CheckoutValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      ...checkoutDefaults,
      firstName: user?.first_name ?? "",
      lastName: user?.last_name ?? "",
      phone: user?.mobile ?? "",
    },
    mode: "onTouched",
  })

  // The address book: the default (or newest) saved address is picked to start with
  useEffect(() => {
    if (!needsShipping) return
    let live = true
    listAddresses()
      .then((list) => {
        if (!live) return
        setAddresses(list)
        const pick = list.find((a) => a.is_default) ?? list[0]
        if (pick) setValue("addressChoice", String(pick.id))
      })
      .catch(() => live && setAddresses([]))
    return () => {
      live = false
    }
  }, [needsShipping, setValue])

  const method = useWatch({ control, name: "shippingMethod" }) as ShippingMethodId
  const addressChoice = useWatch({ control, name: "addressChoice" })
  const totals = computeTotals(items, promoCode, method)
  const methods = shippingMethods(totals.physicalSubtotal)

  // Keep the amount in Stripe's fields in step with the total (wallets and some cards show it)
  useEffect(() => {
    elements?.update({ amount: Math.max(toCents(totals.total), 50) })
  }, [elements, totals.total])

  const onSubmit = handleSubmit(async (values) => {
    if (!stripe || !elements) {
      setPayError("Card payments aren't available right now. Please try again in a moment.")
      return
    }
    setPayError(null)
    setProcessing(true)
    try {
      // Stripe checks the card fields first, so a typo is shown before any order is placed
      const { error: submitError } = await elements.submit()
      if (submitError) {
        setPayError(submitError.message ?? "Please check your card details.")
        return
      }

      let shippingAddressId: number | null = null
      if (needsShipping) {
        if (values.addressChoice === NEW_ADDRESS) {
          const saved = await createAddress(toAddressInput(values), { label: "Home", is_default: !addresses?.length })
          shippingAddressId = saved.data.id
          // Saved now: a second try uses it instead of saving it again
          setAddresses((list) => [saved.data, ...(list ?? [])])
          setValue("addressChoice", String(saved.data.id))
        } else {
          shippingAddressId = Number(values.addressChoice)
        }
      }

      if (values.marketing) setAccountNewsletter(true, "checkout").catch(() => undefined)

      const order = await prepareOrder({ items, shippingAddressId, shippingMethod: method, promoCode })
      const failed = await confirmOrderPayment(stripe, elements, order, totals.total)
      if (failed) {
        setPayError(failed)
        return
      }
      navigate(orderSuccessPath(order.orderId), { replace: true })
      finishCheckout()
    } catch (error) {
      setPayError(errorMessage(error))
    } finally {
      setProcessing(false)
    }
  })

  // Step numbers: services skip the address and delivery steps
  const steps = { contact: 1, address: 2, delivery: 3, payment: needsShipping ? 4 : 2 }
  const typingAddress = addressChoice === NEW_ADDRESS

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 md:py-10 lg:px-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl sm:text-4xl">Checkout</h1>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
            <Lock className="size-3.5" aria-hidden /> Secure, encrypted checkout
          </p>
        </div>
        <Link to="/cart" className="text-sm font-medium text-primary hover:underline">
          Back to cart
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-8">
        <div className="lg:order-2">
          <CheckoutSummary items={items} totals={totals} promoCode={promoCode} />
        </div>

        <form onSubmit={onSubmit} noValidate className="space-y-5 lg:order-1" aria-busy={processing}>
          {/* Express checkout: only shown when the browser has Apple Pay or Google Pay */}
          <ExpressCheckout shippingMethod={method}>
            {(buttons) => (
              <div className="rounded-3xl border bg-card p-5 shadow-soft sm:p-7">
                <p className="mb-3 text-center text-sm font-medium text-muted-foreground">Express checkout</p>
                {buttons}
                <div className="mt-5 flex items-center gap-3 text-xs text-muted-foreground">
                  <span className="h-px flex-1 bg-border" />
                  Or pay with card
                  <span className="h-px flex-1 bg-border" />
                </div>
              </div>
            )}
          </ExpressCheckout>

          <CheckoutSection step={steps.contact} title="Contact">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted/60 px-4 py-3 text-sm">
                <span>
                  <span className="text-muted-foreground">Signed in as </span>
                  <span className="font-medium">{user?.email}</span>
                </span>
                <span className="text-xs text-muted-foreground">
                  {needsShipping ? "Receipt and tracking updates go here" : "Receipt and project updates go here"}
                </span>
              </div>
              <Controller
                control={control}
                name="marketing"
                render={({ field }) => (
                  <div className="flex items-center gap-2.5">
                    <Checkbox
                      id="checkout-marketing"
                      checked={field.value}
                      onCheckedChange={(v) => field.onChange(v === true)}
                      onBlur={field.onBlur}
                      ref={field.ref}
                      className="size-[18px]"
                    />
                    <label htmlFor="checkout-marketing" className="cursor-pointer text-sm">
                      Email me exclusive deals and new drops
                    </label>
                  </div>
                )}
              />
            </div>
          </CheckoutSection>

          {needsShipping && (
            <>
              <CheckoutSection step={steps.address} title="Shipping address">
                {addresses === null ? (
                  <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
                    <Loader2 className="size-4 animate-spin" aria-hidden /> Loading your saved addresses...
                  </div>
                ) : (
                  <div className="space-y-4">
                    {addresses.length > 0 && (
                      <fieldset className="space-y-2.5">
                        <legend className="sr-only">Saved addresses</legend>
                        {addresses.map((a) => (
                          <ChoiceCard key={a.id} value={String(a.id)} checked={addressChoice === String(a.id)} register={register}>
                            <span className="block text-sm font-semibold">
                              {a.full_name || user?.full_name}
                              <span className="ml-2 text-xs font-normal text-muted-foreground">{a.label}</span>
                            </span>
                            <span className="block text-sm text-muted-foreground">
                              {addressLine(a)}
                              {a.country ? `, ${countryName(a.country.iso2 ?? a.country.code)}` : ""}
                            </span>
                          </ChoiceCard>
                        ))}
                        <ChoiceCard value={NEW_ADDRESS} checked={typingAddress} register={register}>
                          <span className="flex items-center gap-1.5 text-sm font-semibold">
                            <MapPin className="size-4 text-primary" aria-hidden /> Ship to a new address
                          </span>
                        </ChoiceCard>
                      </fieldset>
                    )}

                    {typingAddress && (
                      <div className="grid gap-4 sm:grid-cols-2">
                        <SelectField
                          label="Country"
                          autoComplete="shipping country"
                          options={COUNTRIES}
                          wrapperClassName="sm:col-span-2"
                          {...register("country")}
                        />
                        <TextField label="First name" autoComplete="shipping given-name" error={errors.firstName?.message} {...register("firstName")} />
                        <TextField label="Last name" autoComplete="shipping family-name" error={errors.lastName?.message} {...register("lastName")} />
                        <TextField
                          label="Address"
                          autoComplete="shipping address-line1"
                          placeholder="Street and house number"
                          wrapperClassName="sm:col-span-2"
                          error={errors.line1?.message}
                          {...register("line1")}
                        />
                        <TextField
                          label="Apartment, suite, etc."
                          optional
                          autoComplete="shipping address-line2"
                          wrapperClassName="sm:col-span-2"
                          {...register("line2")}
                        />
                        <TextField label="City" autoComplete="shipping address-level2" error={errors.city?.message} {...register("city")} />
                        <div className="grid grid-cols-2 gap-3">
                          <TextField label="State" autoComplete="shipping address-level1" error={errors.region?.message} {...register("region")} />
                          <TextField
                            label="ZIP code"
                            autoComplete="shipping postal-code"
                            inputMode="text"
                            error={errors.postalCode?.message}
                            {...register("postalCode")}
                          />
                        </div>
                        <TextField
                          label="Phone"
                          optional
                          type="tel"
                          autoComplete="shipping tel"
                          hint="Only used if the courier needs to reach you."
                          wrapperClassName="sm:col-span-2"
                          {...register("phone")}
                        />
                        <p className="text-xs text-muted-foreground sm:col-span-2">
                          We'll save this address to your account for next time.
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </CheckoutSection>

              <CheckoutSection step={steps.delivery} title="Delivery method">
                <fieldset>
                  <legend className="sr-only">Delivery method</legend>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {methods.map((m) => (
                      <label
                        key={m.id}
                        className={cn(
                          "relative flex cursor-pointer items-start gap-3 rounded-2xl border-2 p-4 transition-colors has-focus-visible:ring-4 has-focus-visible:ring-primary/20",
                          method === m.id ? "border-primary bg-secondary/50" : "border-border hover:border-primary/40",
                        )}
                      >
                        <input type="radio" value={m.id} className="peer sr-only" {...register("shippingMethod")} />
                        <RadioDot checked={method === m.id} />
                        <span className="flex-1">
                          <span className="block text-sm font-semibold">{m.label}</span>
                          <span className="block text-sm text-muted-foreground">{m.description}</span>
                        </span>
                        <span className={cn("text-sm font-semibold", m.price === 0 && "text-success-ink")}>
                          {m.price === 0 ? "Free" : formatPrice(m.price)}
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              </CheckoutSection>
            </>
          )}

          <CheckoutSection
            step={steps.payment}
            title="Payment"
            action={
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                <ShieldCheck className="size-4 text-success-ink" aria-hidden /> Powered by Stripe
              </span>
            }
          >
            {STRIPE_KEY ? (
              <PaymentElement options={{ layout: "tabs" }} onChange={() => setPayError(null)} />
            ) : (
              <div className="flex gap-3 rounded-xl border border-warning/40 bg-warning/10 p-4 text-sm" role="status">
                <AlertCircle className="mt-0.5 size-4 shrink-0 text-warning-ink" aria-hidden />
                <p>
                  {import.meta.env.DEV
                    ? "Card payments are off: set VITE_STRIPE_PUBLISHABLE_KEY (Maxxparcel's pk_test_ key) in .env.local and restart the dev server."
                    : "Card payments are unavailable right now. Please try again later."}
                </p>
              </div>
            )}
          </CheckoutSection>

          <div className="space-y-3">
            {payError && (
              <p className="flex items-start justify-center gap-2 text-center text-sm text-destructive" role="alert">
                <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> {payError}
              </p>
            )}
            <motion.div whileTap={processing ? undefined : { scale: 0.99 }}>
              <Button
                type="submit"
                size="xl"
                variant="gradient"
                className="h-14 w-full text-lg"
                disabled={processing || !STRIPE_KEY || addresses === null}
              >
                {processing ? (
                  <>
                    <Loader2 className="size-5 animate-spin" aria-hidden /> Processing payment...
                  </>
                ) : (
                  <>
                    <Lock data-icon="inline-start" /> Pay {formatPrice(totals.total)}
                  </>
                )}
              </Button>
            </motion.div>
            <p className="text-center text-xs text-muted-foreground">
              Payments are processed securely by Stripe. By paying you agree to our terms of sale.
            </p>
            {Object.keys(errors).length > 0 && (
              <p className="text-center text-sm text-destructive" role="alert">
                Please fix the highlighted fields above.
              </p>
            )}
          </div>
        </form>
      </div>
    </div>
  )
}

function RadioDot({ checked }: { checked: boolean }) {
  return (
    <span
      className={cn("mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-2", checked ? "border-primary" : "border-input")}
      aria-hidden
    >
      {checked && <span className="size-2.5 rounded-full bg-primary" />}
    </span>
  )
}

function ChoiceCard({
  value,
  checked,
  register,
  children,
}: {
  value: string
  checked: boolean
  register: UseFormRegister<CheckoutValues>
  children: ReactNode
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-2xl border-2 p-4 transition-colors has-focus-visible:ring-4 has-focus-visible:ring-primary/20",
        checked ? "border-primary bg-secondary/50" : "border-border hover:border-primary/40",
      )}
    >
      <input type="radio" value={value} className="sr-only" {...register("addressChoice")} />
      <RadioDot checked={checked} />
      <span className="flex-1">{children}</span>
    </label>
  )
}
