import { Controller, type Control, type FieldErrors, type UseFormRegister } from "react-hook-form"
import { CreditCard, Lock } from "lucide-react"
import { TextField, SelectField } from "@/components/checkout/Fields"
import {
  COUNTRIES,
  cardBrand,
  formatCardNumber,
  formatExpiry,
  onlyDigits,
  type CardBrand,
  type CheckoutValues,
} from "@/lib/checkout-schema"
import { cn } from "@/lib/utils"

/** Decorative card-brand mark; the brand is announced by the card number field itself. */
function BrandMark({ brand, active }: { brand: Exclude<CardBrand, null>; active: boolean }) {
  const styles = {
    visa: { bg: "#ffffff", fg: "#1a1f71", label: "VISA" },
    mastercard: { bg: "#252525", fg: "#ffffff", label: "MC" },
    amex: { bg: "#1f72cd", fg: "#ffffff", label: "AMEX" },
  }[brand]
  return (
    <svg
      viewBox="0 0 32 20"
      aria-hidden
      className={cn("h-5 w-8 rounded-[3px] ring-1 ring-black/10 transition-opacity", active ? "opacity-100" : "opacity-35")}
    >
      <rect width="32" height="20" rx="3" fill={styles.bg} />
      <text x="16" y="13" textAnchor="middle" fontSize="8" fontWeight="900" fontFamily="Arial, sans-serif" fill={styles.fg}>
        {styles.label}
      </text>
    </svg>
  )
}

type PaymentElementProps = {
  control: Control<CheckoutValues>
  register: UseFormRegister<CheckoutValues>
  errors: FieldErrors<CheckoutValues>
}

/**
 * Mock card form styled after Stripe's Payment Element.
 * TODO(stripe): replace with <PaymentElement /> from @stripe/react-stripe-js so
 * card details go straight to Stripe and never touch this app.
 */
export function PaymentElement({ control, register, errors }: PaymentElementProps) {
  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="Payment method" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <button
          type="button"
          role="tab"
          aria-selected="true"
          className="flex flex-col items-start gap-1.5 rounded-lg border-2 border-primary bg-secondary/40 px-3 py-2.5 text-left text-sm font-semibold text-primary"
        >
          <CreditCard className="size-[18px]" aria-hidden /> Card
        </button>
      </div>

      <Controller
        control={control}
        name="cardNumber"
        render={({ field }) => {
          const brand = cardBrand(field.value)
          return (
            <TextField
              label="Card number"
              inputMode="numeric"
              autoComplete="cc-number"
              placeholder="1234 1234 1234 1234"
              error={errors.cardNumber?.message}
              hint="Demo store: use 4242 4242 4242 4242 with any future date and CVC."
              adornment={
                brand ? (
                  <BrandMark brand={brand} active />
                ) : (
                  <>
                    <BrandMark brand="visa" active={false} />
                    <BrandMark brand="mastercard" active={false} />
                    <BrandMark brand="amex" active={false} />
                  </>
                )
              }
              {...field}
              onChange={(e) => field.onChange(formatCardNumber(e.target.value))}
            />
          )
        }}
      />

      <div className="grid grid-cols-2 gap-3">
        <Controller
          control={control}
          name="expiry"
          render={({ field }) => (
            <TextField
              label="Expiration date"
              inputMode="numeric"
              autoComplete="cc-exp"
              placeholder="MM / YY"
              error={errors.expiry?.message}
              {...field}
              onChange={(e) => {
                const raw = e.target.value
                // Let backspace remove the " / " separator naturally
                const deleting = raw.length < field.value.length
                field.onChange(deleting ? raw.replace(/\s\/\s?$/, "") : formatExpiry(raw))
              }}
            />
          )}
        />
        <Controller
          control={control}
          name="cvc"
          render={({ field }) => (
            <TextField
              label="Security code"
              inputMode="numeric"
              autoComplete="cc-csc"
              placeholder="CVC"
              maxLength={4}
              error={errors.cvc?.message}
              adornment={<Lock className="size-4 text-muted-foreground" aria-hidden />}
              {...field}
              onChange={(e) => field.onChange(onlyDigits(e.target.value).slice(0, 4))}
            />
          )}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <SelectField label="Country" autoComplete="billing country" options={COUNTRIES} {...register("cardCountry")} />
        <TextField
          label="ZIP / Postal code"
          autoComplete="billing postal-code"
          placeholder="12345"
          error={errors.cardZip?.message}
          {...register("cardZip")}
        />
      </div>
    </div>
  )
}
