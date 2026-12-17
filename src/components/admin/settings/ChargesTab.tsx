import { useState } from "react"
import { BadgePercent, Gift, ReceiptText, Truck } from "lucide-react"
import { Switch } from "@/components/ui/switch"
import { TextField } from "@/components/checkout/Fields"
import { DefaultNote, SaveBar, SettingsCard, SwitchRow } from "@/components/admin/settings/SettingsKit"
import { useDraft } from "@/hooks/admin/use-draft"
import { useAdminMutation } from "@/lib/admin/query"
import { BUSINESS_KEY, percentFromRate, rateFromPercent, saveSettings, type BusinessSettings } from "@/lib/admin/settings"
import { formatPrice } from "@/lib/format"

const FIELDS = ["standard_shipping_fee", "express_shipping_fee", "free_shipping_enabled", "free_shipping_threshold", "tax_rate"] as const

const money = (value: string | null | undefined) => (value == null || value === "" ? null : Number(value))
const moneyError = (value: string | null, max: number, what: string) => {
  if (value == null || value === "") return undefined
  const n = Number(value)
  if (!Number.isFinite(n) || n < 0) return `Enter ${what} of $0 or more`
  if (n > max) return `Keep ${what} under ${formatPrice(max)}`
  if (!/^\d+(\.\d{1,2})?$/.test(value.trim())) return "Use dollars and cents, e.g. 5.99"
  return undefined
}

const EXAMPLE_ORDER = 120

export function ChargesTab({ settings, canEdit }: { settings: BusinessSettings; canEdit: boolean }) {
  const { draft, set, changes, dirty, reset } = useDraft(settings, FIELDS)
  const [percent, setPercent] = useState(() => percentFromRate(settings.tax_rate))
  const defaults = settings.defaults
  const save = useAdminMutation(() => saveSettings(changes), { invalidate: [BUSINESS_KEY] })

  // What checkout will charge with these values (empty = the server default)
  const standard = money(draft.standard_shipping_fee) ?? Number(defaults.standard_shipping_fee)
  const express = money(draft.express_shipping_fee) ?? Number(defaults.express_shipping_fee)
  const freeOn = draft.free_shipping_enabled ?? (draft.free_shipping_threshold != null || defaults.free_shipping_threshold != null)
  const threshold = freeOn ? (money(draft.free_shipping_threshold) ?? money(defaults.free_shipping_threshold) ?? 0) : null
  const rate = Number(draft.tax_rate ?? defaults.tax_rate) || 0

  const percentNumber = Number(percent)
  const errors = {
    standard: moneyError(draft.standard_shipping_fee, 1000, "a fee"),
    express: moneyError(draft.express_shipping_fee, 1000, "a fee"),
    threshold: moneyError(draft.free_shipping_threshold, 100000, "an amount"),
    tax: percent.trim() && (!Number.isFinite(percentNumber) || percentNumber < 0 || percentNumber > 25) ? "Enter 0 to 25%" : undefined,
  }
  const invalid = Object.values(errors).some(Boolean)

  const discard = () => {
    reset()
    setPercent(percentFromRate(settings.tax_rate))
  }

  const exampleShipping = threshold != null && EXAMPLE_ORDER >= threshold ? 0 : standard
  const exampleTax = Math.round(EXAMPLE_ORDER * rate * 100) / 100

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0 space-y-5">
        <SettingsCard icon={<Truck />} title="Delivery fees" description="Charged once per order that has something to ship. Services and digital items never pay shipping.">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Standard delivery"
              inputMode="decimal"
              value={draft.standard_shipping_fee ?? ""}
              placeholder={defaults.standard_shipping_fee}
              onChange={(e) => set("standard_shipping_fee", e.target.value.trim() === "" ? null : e.target.value)}
              error={errors.standard}
              disabled={!canEdit}
              adornment={<span className="text-sm text-muted-foreground">USD</span>}
              hint={<DefaultNote text={formatPrice(Number(defaults.standard_shipping_fee))} using={draft.standard_shipping_fee == null} onReset={() => set("standard_shipping_fee", null)} disabled={!canEdit} />}
            />
            <TextField
              label="Express delivery"
              inputMode="decimal"
              value={draft.express_shipping_fee ?? ""}
              placeholder={defaults.express_shipping_fee}
              onChange={(e) => set("express_shipping_fee", e.target.value.trim() === "" ? null : e.target.value)}
              error={errors.express}
              disabled={!canEdit}
              adornment={<span className="text-sm text-muted-foreground">USD</span>}
              hint={<DefaultNote text={formatPrice(Number(defaults.express_shipping_fee))} using={draft.express_shipping_fee == null} onReset={() => set("express_shipping_fee", null)} disabled={!canEdit} />}
            />
          </div>
        </SettingsCard>

        <SettingsCard icon={<Gift />} title="Free shipping" description="Standard delivery becomes free once the items that ship reach this amount. Express always costs its fee.">
          <div className="space-y-4">
            <SwitchRow title="Offer free standard delivery" hint={freeOn ? `On for orders of ${formatPrice(threshold ?? 0)} or more` : "Every order pays for standard delivery"}>
              <Switch checked={freeOn} onCheckedChange={(on) => set("free_shipping_enabled", on)} disabled={!canEdit} aria-label="Offer free standard delivery" />
            </SwitchRow>
            {freeOn && (
              <TextField
                label="Free from"
                inputMode="decimal"
                wrapperClassName="sm:max-w-xs"
                value={draft.free_shipping_threshold ?? ""}
                placeholder={defaults.free_shipping_threshold ?? "0.00"}
                onChange={(e) => set("free_shipping_threshold", e.target.value.trim() === "" ? null : e.target.value)}
                error={errors.threshold}
                disabled={!canEdit}
                adornment={<span className="text-sm text-muted-foreground">USD</span>}
                hint={
                  defaults.free_shipping_threshold != null ? (
                    <DefaultNote text={formatPrice(Number(defaults.free_shipping_threshold))} using={draft.free_shipping_threshold == null} onReset={() => set("free_shipping_threshold", null)} disabled={!canEdit} />
                  ) : (
                    "Empty makes every order's standard delivery free"
                  )
                }
              />
            )}
          </div>
        </SettingsCard>

        <SettingsCard icon={<BadgePercent />} title="Sales tax" description="Added to the items after any promo discount. Shipping is not taxed.">
          <TextField
            label="Tax rate"
            inputMode="decimal"
            wrapperClassName="sm:max-w-xs"
            value={percent}
            placeholder={percentFromRate(defaults.tax_rate) || "0"}
            onChange={(e) => {
              setPercent(e.target.value)
              set("tax_rate", rateFromPercent(e.target.value))
            }}
            error={errors.tax}
            disabled={!canEdit}
            adornment={<span className="text-sm text-muted-foreground">%</span>}
            hint={
              <DefaultNote
                text={`${percentFromRate(defaults.tax_rate) || "0"}%`}
                using={draft.tax_rate == null}
                onReset={() => {
                  setPercent("")
                  set("tax_rate", null)
                }}
                disabled={!canEdit}
              />
            }
          />
        </SettingsCard>
      </div>

      <aside aria-label="What customers pay" className="rounded-2xl border bg-card xl:sticky xl:top-20">
        <div className="flex items-center gap-2.5 border-b px-5 py-4">
          <ReceiptText className="size-4.5 text-primary" aria-hidden />
          <h2 className="text-base font-semibold">At checkout</h2>
        </div>
        <dl className="divide-y text-sm">
          <Line term="Standard" value={formatPrice(standard)} note={threshold != null ? `Free from ${formatPrice(threshold)}` : "Never free"} />
          <Line term="Express" value={formatPrice(express)} note="Always charged" />
          <Line term="Sales tax" value={`${Number((rate * 100).toFixed(3))}%`} note={rate ? "On items after discounts" : "No tax added"} />
        </dl>
        <div className="m-4 rounded-xl bg-muted/50 p-4">
          <p className="text-xs font-bold tracking-[0.12em] text-muted-foreground uppercase">A {formatPrice(EXAMPLE_ORDER)} hardware order</p>
          <dl className="mt-2.5 space-y-1.5 text-sm">
            <Sum term="Items" value={formatPrice(EXAMPLE_ORDER)} />
            <Sum term="Standard delivery" value={exampleShipping ? formatPrice(exampleShipping) : "Free"} />
            <Sum term="Tax" value={formatPrice(exampleTax)} />
            <div className="flex justify-between border-t pt-2 font-semibold">
              <dt>Total</dt>
              <dd className="font-price">{formatPrice(EXAMPLE_ORDER + exampleShipping + exampleTax)}</dd>
            </div>
          </dl>
        </div>
      </aside>

      {canEdit && <SaveBar className="xl:col-span-2" dirty={dirty} saving={save.isPending} onSave={() => save.mutate()} onDiscard={discard} disabled={invalid} />}
    </div>
  )
}

function Line({ term, value, note }: { term: string; value: string; note: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 px-5 py-3">
      <dt>
        <span className="font-medium">{term}</span>
        <span className="block text-[0.8rem] text-muted-foreground">{note}</span>
      </dt>
      <dd className="font-price font-semibold">{value}</dd>
    </div>
  )
}

function Sum({ term, value }: { term: string; value: string }) {
  return (
    <div className="flex justify-between text-muted-foreground">
      <dt>{term}</dt>
      <dd className="font-price text-foreground">{value}</dd>
    </div>
  )
}
