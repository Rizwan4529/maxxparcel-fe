import { Link } from "react-router-dom"
import { ArrowRight, CalendarClock, FileText, PackageOpen, Store, User } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { TextField } from "@/components/checkout/Fields"
import { ChoiceCards, SaveBar, SettingsCard } from "@/components/admin/settings/SettingsKit"
import { useDraft } from "@/hooks/admin/use-draft"
import { plainText } from "@/lib/admin/content"
import { useAdminMutation } from "@/lib/admin/query"
import { BUSINESS_KEY, saveSettings, type BusinessSettings } from "@/lib/admin/settings"
import { formatPrice } from "@/lib/format"

const FIELDS = ["return_window_days", "return_ship_back_days", "return_handling_fee", "return_shipping_paid_by", "return_address"] as const

const whole = (value: string) => (value.trim() === "" ? NaN : Number(value))

export function ReturnsTab({ settings, canEdit }: { settings: BusinessSettings; canEdit: boolean }) {
  const { draft, set, changes, dirty, reset } = useDraft(settings, FIELDS)
  const save = useAdminMutation(() => saveSettings(changes), { invalidate: [BUSINESS_KEY] })

  const windowDays = Number(draft.return_window_days)
  const shipBack = Number(draft.return_ship_back_days)
  const fee = Number(draft.return_handling_fee)
  const errors = {
    window: !(Number.isInteger(windowDays) && windowDays >= 1 && windowDays <= 90) ? "1 to 90 days" : undefined,
    shipBack: !(Number.isInteger(shipBack) && shipBack >= 1 && shipBack <= 60) ? "1 to 60 days" : undefined,
    fee: !(fee >= 0 && fee <= 100) ? "$0 to $100" : undefined,
  }
  const invalid = Object.values(errors).some(Boolean)
  const policy = plainText(settings.page_returns ?? "").trim()

  return (
    <div className="space-y-5">
      <SettingsCard icon={<CalendarClock />} title="Return window" description="How long customers have to ask for a return and to send the item back once it's approved.">
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField label="Ask within" inputMode="numeric" value={String(draft.return_window_days ?? "")} onChange={(e) => set("return_window_days", whole(e.target.value))} error={errors.window} disabled={!canEdit} adornment={<span className="text-sm text-muted-foreground">days</span>} hint="Counted from delivery" />
          <TextField label="Ship back within" inputMode="numeric" value={String(draft.return_ship_back_days ?? "")} onChange={(e) => set("return_ship_back_days", whole(e.target.value))} error={errors.shipBack} disabled={!canEdit} adornment={<span className="text-sm text-muted-foreground">days</span>} hint="Counted from approval" />
          <TextField label="Handling fee" inputMode="decimal" value={draft.return_handling_fee} onChange={(e) => set("return_handling_fee", e.target.value)} error={errors.fee} disabled={!canEdit} adornment={<span className="text-sm text-muted-foreground">USD</span>} hint="Kept from refunds that aren't our fault" />
        </div>
        {!invalid && (
          <ol className="mt-5 grid gap-2 text-sm sm:grid-cols-3" aria-label="How a return runs">
            <Step n={1} title="Delivered" text={`Customer can ask for ${windowDays} ${windowDays === 1 ? "day" : "days"}`} />
            <Step n={2} title="Approved" text={`Item must ship back within ${shipBack} ${shipBack === 1 ? "day" : "days"}`} />
            <Step n={3} title="Received" text={fee ? `Refund minus ${formatPrice(fee)} when it's not our fault` : "Full refund"} />
          </ol>
        )}
      </SettingsCard>

      <SettingsCard icon={<PackageOpen />} title="Return shipping" description="Who pays to send an item back when it isn't the store's fault. Damaged or wrong items are always on us.">
        <div className="space-y-5">
          <ChoiceCards
            label="Return postage is paid by"
            value={draft.return_shipping_paid_by}
            onChange={(value) => set("return_shipping_paid_by", value)}
            disabled={!canEdit}
            options={[
              { value: "customer", label: "The customer", hint: "They cover the postage to send it back. It isn't refunded", icon: <User className="size-3.5 text-muted-foreground" aria-hidden /> },
              { value: "store", label: "The store", hint: "We cover return postage: refund it, or send them a label", icon: <Store className="size-3.5 text-muted-foreground" aria-hidden /> },
            ]}
          />
          <label className="block space-y-1.5">
            <span className="flex items-baseline justify-between text-sm font-medium text-foreground/85">
              Return address <span className="text-xs font-normal text-muted-foreground">Empty uses the ship-from address</span>
            </span>
            <Textarea value={draft.return_address} onChange={(e) => set("return_address", e.target.value)} disabled={!canEdit} rows={4} placeholder={"Maxxparcel Returns\n500 Congress Ave\nAustin, TX 78701"} className="min-h-28" />
          </label>
        </div>
      </SettingsCard>

      <SettingsCard
        icon={<FileText />}
        title="Returns policy page"
        description="The full policy customers read at /returns. It's edited with the other policy pages."
        action={
          <Button size="sm" variant="outline" asChild>
            <Link to="/admin/pages">
              Edit policy
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </Button>
        }
      >
        {policy ? (
          <p className="line-clamp-4 text-sm leading-relaxed text-muted-foreground">{policy}</p>
        ) : (
          <p className="text-sm text-muted-foreground">Using the standard Maxxparcel wording. Write your own on the Pages screen.</p>
        )}
      </SettingsCard>

      {canEdit && <SaveBar dirty={dirty} saving={save.isPending} onSave={() => save.mutate()} onDiscard={reset} disabled={invalid} />}
    </div>
  )
}

function Step({ n, title, text }: { n: number; title: string; text: string }) {
  return (
    <li className="flex gap-3 rounded-xl bg-muted/45 p-3">
      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary font-price text-xs font-semibold text-primary-foreground" aria-hidden>
        {n}
      </span>
      <span>
        <span className="block font-semibold">{title}</span>
        <span className="text-[0.8rem] text-muted-foreground">{text}</span>
      </span>
    </li>
  )
}
