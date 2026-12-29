import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Box, Check, CircleAlert, MapPinHouse, Pencil, Plus, Printer, Radar, Trash2, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { SelectField, TextField } from "@/components/checkout/Fields"
import { ConfirmDialog } from "@/components/admin/ConfirmDialog"
import { DefaultNote, SaveBar, SettingsCard, SwitchRow } from "@/components/admin/settings/SettingsKit"
import { useDraft } from "@/hooks/admin/use-draft"
import { getLabelConfig } from "@/lib/admin/orders"
import { useAdminMutation } from "@/lib/admin/query"
import {
  BUSINESS_KEY,
  CARRIERS,
  LABEL_CONFIG_KEY,
  LABEL_FORMATS,
  PRESETS_KEY,
  deletePreset,
  listPresets,
  saveSettings,
  savePreset,
  type BusinessSettings,
  type ParcelPreset,
  type PresetInput,
} from "@/lib/admin/settings"
import { formatPrice } from "@/lib/format"
import { cn } from "@/lib/utils"

const FIELDS = [
  "ship_from_name",
  "ship_from_company",
  "ship_from_street1",
  "ship_from_street2",
  "ship_from_city",
  "ship_from_state",
  "ship_from_zip",
  "ship_from_phone",
  "ship_from_email",
  "default_shipping_service",
  "insurance_threshold",
  "signature_threshold",
  "default_carrier",
  "label_file_type",
  "address_validation",
] as const

const labelOf = (list: { value: string; label: string }[], value: string) => list.find((item) => item.value === value)?.label ?? value

export function ShippingTab({ settings, canEdit }: { settings: BusinessSettings; canEdit: boolean }) {
  const { draft, set, changes, dirty, reset } = useDraft(settings, FIELDS)
  const config = useQuery({ queryKey: LABEL_CONFIG_KEY, queryFn: ({ signal }) => getLabelConfig(signal) })
  const save = useAdminMutation(() => saveSettings(changes), { invalidate: [BUSINESS_KEY, LABEL_CONFIG_KEY] })
  const defaults = settings.defaults
  const services = config.data?.services ?? [{ value: draft.default_shipping_service, label: draft.default_shipping_service }]

  const errors = {
    state: draft.ship_from_state.trim() && !/^[A-Za-z]{2}$/.test(draft.ship_from_state.trim()) ? "2 letters, e.g. TX" : undefined,
    zip: draft.ship_from_zip.trim() && !/^\d{5}(-\d{4})?$/.test(draft.ship_from_zip.trim()) ? "5 digits, e.g. 78701" : undefined,
    email: draft.ship_from_email.trim() && !/^\S+@\S+\.\S+$/.test(draft.ship_from_email.trim()) ? "Enter a valid email" : undefined,
    insurance: !(Number(draft.insurance_threshold) >= 0) ? "Enter an amount" : undefined,
    signature: !(Number(draft.signature_threshold) >= 0) ? "Enter an amount" : undefined,
  }
  const invalid = Object.values(errors).some(Boolean)
  const addressMissing = ["ship_from_street1", "ship_from_city", "ship_from_state", "ship_from_zip"].filter((key) => !String(draft[key as (typeof FIELDS)[number]] ?? "").trim())
  const validationOn = draft.address_validation ?? defaults.address_validation

  return (
    <div className="space-y-5">
      <ConnectionStrip configured={config.data?.configured} testMode={config.data?.test_mode} loading={config.isPending} />

      <SettingsCard
        icon={<MapPinHouse />}
        title="Ship from"
        description="The return address printed on every label. USPS needs the street, city, state and ZIP."
        action={
          addressMissing.length ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-warning/12 px-2.5 py-1 text-xs font-semibold text-warning-ink">
              <CircleAlert className="size-3.5" aria-hidden />
              Labels can't be bought yet
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-success/10 px-2.5 py-1 text-xs font-semibold text-success-ink">
              <Check className="size-3.5" aria-hidden />
              Ready for labels
            </span>
          )
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Contact name" value={draft.ship_from_name} onChange={(e) => set("ship_from_name", e.target.value)} disabled={!canEdit} optional placeholder={settings.name} />
          <TextField label="Company" value={draft.ship_from_company} onChange={(e) => set("ship_from_company", e.target.value)} disabled={!canEdit} optional placeholder="Maxxparcel LLC" />
          <TextField label="Street" value={draft.ship_from_street1} onChange={(e) => set("ship_from_street1", e.target.value)} disabled={!canEdit} wrapperClassName="sm:col-span-2" autoComplete="address-line1" />
          <TextField label="Apartment, suite, unit" value={draft.ship_from_street2} onChange={(e) => set("ship_from_street2", e.target.value)} disabled={!canEdit} optional wrapperClassName="sm:col-span-2" autoComplete="address-line2" />
          <TextField label="City" value={draft.ship_from_city} onChange={(e) => set("ship_from_city", e.target.value)} disabled={!canEdit} autoComplete="address-level2" />
          <div className="grid grid-cols-2 gap-4">
            <TextField label="State" value={draft.ship_from_state} onChange={(e) => set("ship_from_state", e.target.value.toUpperCase())} error={errors.state} disabled={!canEdit} maxLength={2} placeholder="TX" autoComplete="address-level1" />
            <TextField label="ZIP" value={draft.ship_from_zip} onChange={(e) => set("ship_from_zip", e.target.value)} error={errors.zip} disabled={!canEdit} inputMode="numeric" maxLength={10} placeholder="78701" autoComplete="postal-code" />
          </div>
          <TextField label="Phone" type="tel" value={draft.ship_from_phone} onChange={(e) => set("ship_from_phone", e.target.value)} disabled={!canEdit} optional />
          <TextField label="Email" type="email" value={draft.ship_from_email} onChange={(e) => set("ship_from_email", e.target.value)} error={errors.email} disabled={!canEdit} optional placeholder={settings.support_email} />
        </div>
        <p className="mt-4 text-[0.8rem] text-muted-foreground">Country: United States. USPS labels only ship from the US.</p>
      </SettingsCard>

      <SettingsCard icon={<Printer />} title="Label defaults" description="What the label screen starts with. Each label can still be changed before buying.">
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField label="USPS service" value={draft.default_shipping_service} onChange={(e) => set("default_shipping_service", e.target.value)} disabled={!canEdit} options={services.map((s) => ({ code: s.value, name: s.label }))} />
          <div className="space-y-1.5">
            <SelectField
              label="Label format"
              value={draft.label_file_type}
              onChange={(e) => set("label_file_type", e.target.value)}
              disabled={!canEdit}
              options={[{ code: "", name: `Server default (${labelOf(LABEL_FORMATS, defaults.label_file_type)})` }, ...LABEL_FORMATS.map((f) => ({ code: f.value, name: f.label }))]}
            />
          </div>
          <TextField
            label="Add insurance from"
            inputMode="decimal"
            value={draft.insurance_threshold}
            onChange={(e) => set("insurance_threshold", e.target.value)}
            error={errors.insurance}
            disabled={!canEdit}
            adornment={<span className="text-sm text-muted-foreground">USD</span>}
            hint={`Parcels worth ${formatPrice(Number(draft.insurance_threshold) || 0)} or more start with insurance on`}
          />
          <TextField
            label="Ask for a signature from"
            inputMode="decimal"
            value={draft.signature_threshold}
            onChange={(e) => set("signature_threshold", e.target.value)}
            error={errors.signature}
            disabled={!canEdit}
            adornment={<span className="text-sm text-muted-foreground">USD</span>}
            hint="USPS Signature Confirmation for high-value parcels"
          />
        </div>
      </SettingsCard>

      <SettingsCard icon={<Radar />} title="Tracking and addresses" description="How tracking numbers are read and whether addresses are checked with USPS before a label is bought.">
        <div className="space-y-5">
          <SelectField
            label="Default carrier"
            wrapperClassName="sm:max-w-sm"
            value={draft.default_carrier}
            onChange={(e) => set("default_carrier", e.target.value)}
            disabled={!canEdit}
            options={[{ code: "", name: `Server default (${labelOf(CARRIERS, defaults.default_carrier)})` }, ...CARRIERS.map((c) => ({ code: c.value, name: c.label }))]}
          />
          <SwitchRow
            title="Check addresses with USPS"
            hint={
              <>
                {validationOn ? "Unknown or incomplete addresses are flagged before you pay for a label." : "Labels are bought for the address as typed."}{" "}
                <DefaultNote text={defaults.address_validation ? "on" : "off"} using={draft.address_validation == null} onReset={() => set("address_validation", null)} disabled={!canEdit} />
              </>
            }
          >
            <Switch checked={validationOn} onCheckedChange={(on) => set("address_validation", on)} disabled={!canEdit} aria-label="Check addresses with USPS" />
          </SwitchRow>
        </div>
      </SettingsCard>

      <PresetsCard canEdit={canEdit} />

      {canEdit && <SaveBar dirty={dirty} saving={save.isPending} onSave={() => save.mutate()} onDiscard={reset} disabled={invalid} />}
    </div>
  )
}

function ConnectionStrip({ configured, testMode, loading }: { configured?: boolean; testMode?: boolean; loading: boolean }) {
  if (loading) return null
  const tone = !configured ? "bg-warning/12 text-warning-ink" : testMode ? "bg-info/10 text-info-ink" : "bg-success/10 text-success-ink"
  const text = !configured
    ? "Shippo isn't connected, so labels and live tracking are off. Add SHIPPO_API_TOKEN to the server's .env to turn them on."
    : testMode
      ? "Shippo is in test mode: labels are free samples and can't be posted."
      : "Shippo is connected. Labels are real and charged to your Shippo account."
  return (
    <p className={cn("flex items-start gap-2.5 rounded-xl px-4 py-3 text-sm", tone)} role="status">
      {configured && !testMode ? <Check className="mt-0.5 size-4 shrink-0" aria-hidden /> : <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />}
      {text}
    </p>
  )
}

const EMPTY_PRESET: PresetInput = { name: "", length: "", width: "", height: "", weight_oz: "" }

function PresetsCard({ canEdit }: { canEdit: boolean }) {
  const presets = useQuery({ queryKey: PRESETS_KEY, queryFn: ({ signal }) => listPresets(signal) })
  const [editing, setEditing] = useState<number | "new" | null>(null)
  const [removing, setRemoving] = useState<ParcelPreset | null>(null)
  const remove = useAdminMutation((id: number) => deletePreset(id), { invalidate: [PRESETS_KEY, LABEL_CONFIG_KEY] })
  const rows = presets.data ?? []

  return (
    <SettingsCard
      icon={<Box />}
      title="Parcel sizes"
      description="Box sizes to pick from on the label screen, so nobody has to measure the usual boxes."
      action={
        canEdit && editing !== "new" ? (
          <Button size="sm" variant="outline" onClick={() => setEditing("new")}>
            <Plus className="size-3.5" aria-hidden />
            Add size
          </Button>
        ) : undefined
      }
    >
      {presets.isPending ? (
        <p className="text-sm text-muted-foreground">Loading sizes…</p>
      ) : (
        <ul className="divide-y overflow-hidden rounded-xl border">
          {rows.map((preset) =>
            editing === preset.id ? (
              <li key={preset.id}>
                <PresetForm preset={preset} onDone={() => setEditing(null)} />
              </li>
            ) : (
              <li key={preset.id} className="flex items-center gap-3 px-4 py-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                  <Box className="size-4" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{preset.name}</p>
                  <p className="font-price text-[0.8rem] text-muted-foreground">
                    {Number(preset.length)} × {Number(preset.width)} × {Number(preset.height)} in
                    {Number(preset.weight_oz) ? ` · ${Number(preset.weight_oz)} oz empty` : ""}
                  </p>
                </div>
                {canEdit && (
                  <div className="flex shrink-0 gap-1">
                    <Button size="icon-sm" variant="ghost" onClick={() => setEditing(preset.id)} aria-label={`Edit ${preset.name}`}>
                      <Pencil className="size-3.5" aria-hidden />
                    </Button>
                    <Button size="icon-sm" variant="ghost" className="hover:text-destructive" onClick={() => setRemoving(preset)} aria-label={`Delete ${preset.name}`}>
                      <Trash2 className="size-3.5" aria-hidden />
                    </Button>
                  </div>
                )}
              </li>
            ),
          )}
          {editing === "new" && (
            <li>
              <PresetForm preset={null} onDone={() => setEditing(null)} />
            </li>
          )}
          {!rows.length && editing !== "new" && <li className="px-4 py-8 text-center text-sm text-muted-foreground">No sizes yet. Add the boxes you ship most.</li>}
        </ul>
      )}
      <ConfirmDialog
        open={!!removing}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={`Delete ${removing?.name ?? "this size"}?`}
        description="Labels already bought keep their size. It just won't be offered again."
        confirmLabel="Delete size"
        onConfirm={() => (removing ? remove.mutateAsync(removing.id) : Promise.resolve())}
      />
    </SettingsCard>
  )
}

function PresetForm({ preset, onDone }: { preset: ParcelPreset | null; onDone: () => void }) {
  const [form, setForm] = useState<PresetInput>(() => (preset ? { name: preset.name, length: Number(preset.length).toString(), width: Number(preset.width).toString(), height: Number(preset.height).toString(), weight_oz: Number(preset.weight_oz).toString() } : EMPTY_PRESET))
  const save = useAdminMutation(() => savePreset(preset?.id ?? null, { ...form, name: form.name.trim(), weight_oz: form.weight_oz || "0" }), { invalidate: [PRESETS_KEY, LABEL_CONFIG_KEY], onSuccess: onDone })
  const size = (key: keyof PresetInput) => (value: string) => setForm((f) => ({ ...f, [key]: value }))
  const ready = form.name.trim() && [form.length, form.width, form.height].every((v) => Number(v) > 0)

  return (
    <form
      className="grid gap-3 bg-muted/30 p-4 sm:grid-cols-[1.4fr_repeat(4,minmax(0,1fr))]"
      onSubmit={(e) => {
        e.preventDefault()
        if (ready) save.mutate()
      }}
    >
      <TextField label="Name" value={form.name} onChange={(e) => size("name")(e.target.value)} placeholder="Medium box" maxLength={60} autoFocus />
      <TextField label="Length (in)" inputMode="decimal" value={form.length} onChange={(e) => size("length")(e.target.value)} />
      <TextField label="Width (in)" inputMode="decimal" value={form.width} onChange={(e) => size("width")(e.target.value)} />
      <TextField label="Height (in)" inputMode="decimal" value={form.height} onChange={(e) => size("height")(e.target.value)} />
      <TextField label="Box weight (oz)" inputMode="decimal" value={form.weight_oz} onChange={(e) => size("weight_oz")(e.target.value)} optional />
      <div className="flex justify-end gap-2 max-sm:action-row-end sm:col-span-5">
        <Button type="button" variant="ghost" size="sm" onClick={onDone}>
          <X className="size-3.5" aria-hidden />
          Cancel
        </Button>
        <Button type="submit" size="sm" disabled={!ready || save.isPending}>
          <Check className="size-3.5" aria-hidden />
          {preset ? "Save size" : "Add size"}
        </Button>
      </div>
    </form>
  )
}
