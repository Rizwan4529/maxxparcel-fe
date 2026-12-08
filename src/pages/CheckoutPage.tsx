import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { Controller, useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { motion } from "framer-motion"
import { Loader2, Lock, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { EmptyCart } from "@/components/cart/EmptyCart"
import { ExpressCheckout } from "@/components/cart/ExpressCheckout"
import { CheckoutSection, SelectField, TextField } from "@/components/checkout/Fields"
import { PaymentElement } from "@/components/checkout/PaymentElement"
import { CheckoutSummary } from "@/components/checkout/CheckoutSummary"
import { useCartStore } from "@/stores/cart"
import { usePlaceOrder } from "@/hooks/use-place-order"
import { COUNTRIES, checkoutDefaults, makeCheckoutSchema, onlyDigits, type CheckoutValues } from "@/lib/checkout-schema"
import { computeTotals, shippingMethods, type ShippingMethodId } from "@/lib/pricing"
import { formatPrice } from "@/lib/format"
import { cn } from "@/lib/utils"

export default function CheckoutPage() {
  const items = useCartStore((s) => s.items)

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <div className="rounded-3xl border bg-card p-6 shadow-soft sm:p-10">
          <EmptyCart />
        </div>
      </div>
    )
  }
  return <CheckoutForm />
}

function CheckoutForm() {
  const items = useCartStore((s) => s.items)
  const promoCode = useCartStore((s) => s.promoCode)
  const needsShipping = items.some((i) => i.type === "physical")
  const schema = useMemo(() => makeCheckoutSchema(needsShipping), [needsShipping])
  const placeOrder = usePlaceOrder()
  const [processing, setProcessing] = useState(false)

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<CheckoutValues>({
    resolver: zodResolver(schema),
    defaultValues: checkoutDefaults,
    mode: "onTouched",
  })

  const method = useWatch({ control, name: "shippingMethod" }) as ShippingMethodId
  const totals = computeTotals(items, promoCode, method)
  const methods = shippingMethods(totals.physicalSubtotal)

  const onSubmit = handleSubmit(async (values) => {
    setProcessing(true)
    // TODO(stripe): create a Checkout Session / PaymentIntent on the server here,
    // e.g. POST /api/checkout with the cart, then confirm the payment with
    // stripe.confirmPayment({ elements, confirmParams: { return_url: `${origin}/order-success` } }).
    await new Promise((r) => setTimeout(r, 1800))
    const last4 = onlyDigits(values.cardNumber).slice(-4)
    placeOrder({
      email: values.email,
      shippingMethod: method,
      paymentLabel: `Card ending in ${last4}`,
      address: needsShipping
        ? {
            firstName: values.firstName,
            lastName: values.lastName,
            line1: values.line1,
            line2: values.line2 || undefined,
            city: values.city,
            region: values.region,
            postalCode: values.postalCode,
            country: values.country,
            phone: values.phone || undefined,
          }
        : null,
    })
  })

  // Step numbers: services skip the address and delivery steps
  const steps = { contact: 1, address: 2, delivery: 3, payment: needsShipping ? 4 : 2 }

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
          {/* Express checkout */}
          <div className="rounded-3xl border bg-card p-5 shadow-soft sm:p-7">
            <p className="mb-3 text-center text-sm font-medium text-muted-foreground">Express checkout</p>
            <ExpressCheckout shippingMethod={method} />
            <div className="mt-5 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" />
              Or pay with card
              <span className="h-px flex-1 bg-border" />
            </div>
          </div>

          <CheckoutSection step={steps.contact} title="Contact">
            <div className="space-y-4">
              <TextField
                label="Email"
                type="email"
                autoComplete="email"
                inputMode="email"
                placeholder="you@example.com"
                hint={needsShipping ? "We'll send your receipt and tracking updates here." : "We'll send your receipt and project brief here."}
                error={errors.email?.message}
                {...register("email")}
              />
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
                <div className="grid gap-4 sm:grid-cols-2">
                  <SelectField label="Country" autoComplete="shipping country" options={COUNTRIES} wrapperClassName="sm:col-span-2" {...register("country")} />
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
                </div>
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
                        <span
                          className={cn(
                            "mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-2",
                            method === m.id ? "border-primary" : "border-input",
                          )}
                          aria-hidden
                        >
                          {method === m.id && <span className="size-2.5 rounded-full bg-primary" />}
                        </span>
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
            <PaymentElement control={control} register={register} errors={errors} />
          </CheckoutSection>

          <div className="space-y-3">
            <motion.div whileTap={processing ? undefined : { scale: 0.99 }}>
              <Button type="submit" size="xl" variant="gradient" className="h-14 w-full text-lg" disabled={processing}>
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
