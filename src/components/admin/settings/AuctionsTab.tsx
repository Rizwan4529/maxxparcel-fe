import type { ReactNode } from "react"
import { CalendarSync, Coins, Gavel, RotateCcw, RotateCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { TextField } from "@/components/checkout/Fields"
import { ChoiceCards, SaveBar, SettingsCard, SwitchRow } from "@/components/admin/settings/SettingsKit"
import { useDraft } from "@/hooks/admin/use-draft"
import { useAdminMutation } from "@/lib/admin/query"
import { BUSINESS_KEY, SPIN_LOOK, SPIN_MODES, SPIN_MOTIONS, saveSettings, type BusinessSettings, type SpinMode } from "@/lib/admin/settings"
import { formatPrice } from "@/lib/format"
import { cn } from "@/lib/utils"

const FIELDS = [
  "auto_auction_enabled",
  "auto_auction_title",
  "auto_auction_duration_days",
  "auto_auction_gap_hours",
  "high_value_bid_threshold",
  "successful_auctions_base",
  "coin_spin_mode",
  "coin_spin_settings",
] as const

const whole = (value: string) => (value.trim() === "" ? NaN : Number(value))
const inRange = (n: number, min: number, max: number) => Number.isInteger(n) && n >= min && n <= max

export function AuctionsTab({ settings, canEdit }: { settings: BusinessSettings; canEdit: boolean }) {
  const { draft, set, changes, dirty, reset } = useDraft(settings, FIELDS)
  const save = useAdminMutation(() => saveSettings(changes), { invalidate: [BUSINESS_KEY] })
  const look = (draft.coin_spin_settings ?? {}) as Record<string, unknown>
  const setLook = (key: string, value: unknown) => set("coin_spin_settings", { ...look, [key]: value })
  const lookValue = (key: string, fallback: number) => (typeof look[key] === "number" ? (look[key] as number) : fallback)

  const days = Number(draft.auto_auction_duration_days)
  const gap = Number(draft.auto_auction_gap_hours)
  const errors = {
    title: draft.auto_auction_enabled && !draft.auto_auction_title.trim() ? "Give it a title" : undefined,
    days: !inRange(days, 1, 30) ? "1 to 30 days" : undefined,
    gap: !inRange(gap, 0, 168) ? "0 to 168 hours" : undefined,
    high: !inRange(Number(draft.high_value_bid_threshold), 0, 10_000_000) ? "Enter a whole dollar amount" : undefined,
    base: !inRange(Number(draft.successful_auctions_base), 0, 10_000_000) ? "Enter a whole number" : undefined,
  }
  const invalid = Object.values(errors).some(Boolean)
  const direction = lookValue("direction", 1)
  const motion = typeof look.motion === "string" ? look.motion : "turn"

  return (
    <div className="space-y-5">
      <SettingsCard icon={<CalendarSync />} title="Auto auctions" description="When an auction ends and nothing else is scheduled, the next one is created with these settings.">
        <div className="space-y-5">
          <SwitchRow
            title="Create the next auction automatically"
            hint={draft.auto_auction_enabled && !invalid ? `Each runs ${days} ${days === 1 ? "day" : "days"}, starting ${gap ? `${gap} ${gap === 1 ? "hour" : "hours"} after` : "right when"} the last one ends` : "New auctions are only created by hand"}
          >
            <Switch checked={draft.auto_auction_enabled} onCheckedChange={(on) => set("auto_auction_enabled", on)} disabled={!canEdit} aria-label="Create the next auction automatically" />
          </SwitchRow>
          <div className={cn("grid gap-4 sm:grid-cols-[1.5fr_1fr_1fr] transition-opacity", !draft.auto_auction_enabled && "opacity-55")}>
            <TextField label="Title" value={draft.auto_auction_title} onChange={(e) => set("auto_auction_title", e.target.value)} error={errors.title} disabled={!canEdit} maxLength={100} hint={`Shown as "${draft.auto_auction_title.trim() || "Weekly Auction"} – Dec 20, 2026"`} />
            <TextField label="Runs for" inputMode="numeric" value={Number.isNaN(days) ? "" : String(days)} onChange={(e) => set("auto_auction_duration_days", whole(e.target.value))} error={errors.days} disabled={!canEdit} adornment={<span className="text-sm text-muted-foreground">days</span>} />
            <TextField label="Gap before next" inputMode="numeric" value={Number.isNaN(gap) ? "" : String(gap)} onChange={(e) => set("auto_auction_gap_hours", whole(e.target.value))} error={errors.gap} disabled={!canEdit} adornment={<span className="text-sm text-muted-foreground">hours</span>} />
          </div>
        </div>
      </SettingsCard>

      <SettingsCard icon={<Gavel />} title="Bids and the homepage counter" description="When staff hear about a big bid, and where the auctions-held counter on the homepage starts.">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Alert staff about bids from"
            inputMode="numeric"
            value={Number.isNaN(Number(draft.high_value_bid_threshold)) ? "" : String(draft.high_value_bid_threshold)}
            onChange={(e) => set("high_value_bid_threshold", whole(e.target.value))}
            error={errors.high}
            disabled={!canEdit}
            adornment={<span className="text-sm text-muted-foreground">USD</span>}
            hint={errors.high ? undefined : `Bids of ${formatPrice(Number(draft.high_value_bid_threshold) || 0)} or more send a high-value bid alert`}
          />
          <TextField
            label="Auctions held before this site"
            inputMode="numeric"
            value={Number.isNaN(Number(draft.successful_auctions_base)) ? "" : String(draft.successful_auctions_base)}
            onChange={(e) => set("successful_auctions_base", whole(e.target.value))}
            error={errors.base}
            disabled={!canEdit}
            hint="Added to the auctions that ended here, for the homepage counter"
          />
        </div>
      </SettingsCard>

      <SettingsCard
        icon={<Coins />}
        title="Spinning coins"
        description="Coins in the Coins category turn in 3D from their front, back and side photos. A coin can override this look in its product form."
        action={
          canEdit && Object.keys(look).length ? (
            <Button size="sm" variant="ghost" onClick={() => set("coin_spin_settings", {})}>
              <RotateCcw className="size-3.5" aria-hidden />
              Reset look
            </Button>
          ) : undefined
        }
      >
        <div className="space-y-6">
          <ChoiceCards<SpinMode> label="When coins spin" value={draft.coin_spin_mode} onChange={(value) => set("coin_spin_mode", value)} disabled={!canEdit} columns={3} options={SPIN_MODES} />

          <fieldset disabled={!canEdit || draft.coin_spin_mode === "off"} className={cn("space-y-5 transition-opacity", draft.coin_spin_mode === "off" && "opacity-50")}>
            <legend className="sr-only">Coin look</legend>
            <div className="flex flex-wrap gap-x-8 gap-y-4">
              <Segmented label="Motion" value={motion} options={SPIN_MOTIONS} onChange={(value) => setLook("motion", value)} />
              <Segmented
                label="Direction"
                value={String(direction)}
                options={[
                  { value: "1", label: "Left", icon: <RotateCcw className="size-3.5" aria-hidden /> },
                  { value: "-1", label: "Right", icon: <RotateCw className="size-3.5" aria-hidden /> },
                ]}
                onChange={(value) => setLook("direction", Number(value))}
              />
            </div>
            <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
              {SPIN_LOOK.map((item) => {
                const value = lookValue(item.key, item.fallback)
                return (
                  <div key={item.key} className="space-y-2.5">
                    <div className="flex items-baseline justify-between text-sm">
                      <span className="font-medium text-foreground/85">{item.label}</span>
                      <span className="font-price text-[0.8rem] text-muted-foreground">{item.format ? item.format(value) : value}</span>
                    </div>
                    <Slider
                      value={[value]}
                      min={item.min}
                      max={item.max}
                      step={item.step}
                      onValueChange={([next]) => setLook(item.key, Number(next.toFixed(3)))}
                      thumbLabels={[item.label]}
                    />
                  </div>
                )
              })}
            </div>
          </fieldset>
        </div>
      </SettingsCard>

      {canEdit && <SaveBar dirty={dirty} saving={save.isPending} onSave={() => save.mutate()} onDiscard={reset} disabled={invalid} />}
    </div>
  )
}

function Segmented({ label, value, options, onChange }: { label: string; value: string; options: { value: string; label: string; icon?: ReactNode }[]; onChange: (value: string) => void }) {
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-foreground/85" id={`seg-${label}`}>
        {label}
      </p>
      <div role="radiogroup" aria-labelledby={`seg-${label}`} className="inline-flex rounded-lg border bg-muted/50 p-0.5">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={option.value === value}
            onClick={() => onChange(option.value)}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors disabled:pointer-events-none",
              option.value === value ? "bg-card text-foreground shadow-soft" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {option.icon}
            {option.label}
          </button>
        ))}
      </div>
    </div>
  )
}
