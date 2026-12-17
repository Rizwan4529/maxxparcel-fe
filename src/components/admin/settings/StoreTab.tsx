import { useId, useRef, useState } from "react"
import { Contact, ImageIcon, Loader2, MapPin, Share2, Store, Trash2, Upload } from "lucide-react"
import { Button } from "@/components/ui/button"
import { TextField } from "@/components/checkout/Fields"
import { Textarea } from "@/components/ui/textarea"
import { LockedField, SaveBar, SettingsCard } from "@/components/admin/settings/SettingsKit"
import { useDraft } from "@/hooks/admin/use-draft"
import { useAdminMutation } from "@/lib/admin/query"
import { BUSINESS_KEY, imageForm, mediaUrl, saveSettings, type BusinessSettings } from "@/lib/admin/settings"
import { cn } from "@/lib/utils"

const FIELDS = [
  "name",
  "website_url",
  "contact_email",
  "support_email",
  "phone",
  "support_hours",
  "store_address",
  "facebook_url",
  "instagram_url",
  "youtube_url",
  "x_url",
  "tiktok_url",
  "ebay_url",
] as const

const SOCIAL: { key: (typeof FIELDS)[number]; label: string; placeholder: string }[] = [
  { key: "instagram_url", label: "Instagram", placeholder: "https://instagram.com/maxxparcel" },
  { key: "facebook_url", label: "Facebook", placeholder: "https://facebook.com/maxxparcel" },
  { key: "x_url", label: "X", placeholder: "https://x.com/maxxparcel" },
  { key: "youtube_url", label: "YouTube", placeholder: "https://youtube.com/@maxxparcel" },
  { key: "tiktok_url", label: "TikTok", placeholder: "https://tiktok.com/@maxxparcel" },
  { key: "ebay_url", label: "eBay", placeholder: "https://ebay.com/str/maxxparcel" },
]

const urlError = (value: string) => (value.trim() && !/^https?:\/\/\S+\.\S+/.test(value.trim()) ? "Start with https://" : undefined)
const emailError = (value: string) => (value.trim() && !/^\S+@\S+\.\S+$/.test(value.trim()) ? "Enter a valid email" : undefined)

export function StoreTab({ settings, canEdit }: { settings: BusinessSettings; canEdit: boolean }) {
  const { draft, set, changes, dirty, reset, load } = useDraft(settings, FIELDS)
  const save = useAdminMutation(() => saveSettings(trimmed(changes)), { invalidate: [BUSINESS_KEY], onSuccess: load })
  const errors = {
    name: !draft.name.trim() ? "The store needs a name" : undefined,
    website_url: urlError(draft.website_url),
    contact_email: emailError(draft.contact_email) ?? (!draft.contact_email.trim() ? "Customers need a contact email" : undefined),
    support_email: emailError(draft.support_email) ?? (!draft.support_email.trim() ? "Add a support email" : undefined),
    ...Object.fromEntries(SOCIAL.map(({ key }) => [key, urlError(draft[key])])),
  } as Partial<Record<(typeof FIELDS)[number], string>>
  const invalid = Object.values(errors).some(Boolean)

  return (
    <div className="space-y-5">
      <SettingsCard icon={<Store />} title="Store details" description="The name and website shown in emails, the site footer and receipts.">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Store name" value={draft.name} onChange={(e) => set("name", e.target.value)} error={errors.name} disabled={!canEdit} maxLength={255} />
          <TextField label="Website" type="url" value={draft.website_url} onChange={(e) => set("website_url", e.target.value)} error={errors.website_url} disabled={!canEdit} placeholder="https://maxxparcel.com" />
        </div>
      </SettingsCard>

      <SettingsCard icon={<ImageIcon />} title="Logo and favicon" description="The logo heads every email. The favicon is the small icon in the browser tab.">
        <div className="grid gap-4 md:grid-cols-2">
          <ImageSlot field="logo_image" title="Email logo" hint="PNG or SVG with a clear background, at least 240 px wide" current={settings.logo_image} canEdit={canEdit} wide />
          <ImageSlot field="favicon_image" title="Favicon" hint="A square PNG, 64 × 64 px or larger. Without one the Maxxparcel icon is used" current={settings.favicon_image} canEdit={canEdit} />
        </div>
      </SettingsCard>

      <SettingsCard icon={<Contact />} title="Contact" description="How customers reach you. Shown on the contact page, the footer and in every email.">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Contact email" type="email" value={draft.contact_email} onChange={(e) => set("contact_email", e.target.value)} error={errors.contact_email} disabled={!canEdit} hint="Shown to customers" />
          <TextField label="Support email" type="email" value={draft.support_email} onChange={(e) => set("support_email", e.target.value)} error={errors.support_email} disabled={!canEdit} hint="Receives replies when no reply-to is set" />
          <TextField label="Phone" type="tel" value={draft.phone} onChange={(e) => set("phone", e.target.value)} disabled={!canEdit} optional placeholder="(512) 555-0142" maxLength={30} />
          <TextField label="Support hours" value={draft.support_hours} onChange={(e) => set("support_hours", e.target.value)} disabled={!canEdit} optional placeholder="Mon–Fri, 9am–5pm ET" maxLength={120} />
        </div>
      </SettingsCard>

      <SettingsCard icon={<MapPin />} title="Address and region" description="The business address printed in email footers. Prices and times use the region below.">
        <div className="grid gap-4 md:grid-cols-[1.4fr_1fr]">
          <label className="block space-y-1.5">
            <span className="flex items-baseline justify-between text-sm font-medium text-foreground/85">
              Business address <span className="text-xs font-normal text-muted-foreground">Optional</span>
            </span>
            <Textarea value={draft.store_address} onChange={(e) => set("store_address", e.target.value)} disabled={!canEdit} rows={4} placeholder={"Maxxparcel LLC\n500 Congress Ave\nAustin, TX 78701"} className="min-h-28" />
          </label>
          <div className="grid gap-4">
            <LockedField label="Time zone" value="US Eastern (New York)" hint="Auction times, reports and scheduled emails run on this clock" />
            <LockedField label="Currency" value="US dollar (USD)" hint="Stripe charges every order in USD" />
          </div>
        </div>
      </SettingsCard>

      <SettingsCard icon={<Share2 />} title="Social links" description="Icons for these show in the site footer and emails. Leave a network empty to hide it.">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SOCIAL.map(({ key, label, placeholder }) => (
            <TextField key={key} label={label} type="url" value={draft[key]} onChange={(e) => set(key, e.target.value)} error={errors[key]} disabled={!canEdit} placeholder={placeholder} optional />
          ))}
        </div>
      </SettingsCard>

      {canEdit && <SaveBar dirty={dirty} saving={save.isPending} onSave={() => save.mutate()} onDiscard={reset} disabled={invalid} />}
    </div>
  )
}

const trimmed = <T extends Record<string, unknown>>(changes: T) =>
  Object.fromEntries(Object.entries(changes).map(([key, value]) => [key, typeof value === "string" ? value.trim() : value])) as T

function ImageSlot({ field, title, hint, current, canEdit, wide }: { field: "logo_image" | "favicon_image"; title: string; hint: string; current: string | null; canEdit: boolean; wide?: boolean }) {
  const inputId = useId()
  const input = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const upload = useAdminMutation((file: File | null) => saveSettings(imageForm(field, file)), {
    invalidate: [BUSINESS_KEY],
    onSuccess: () => setPreview(null),
  })
  const src = preview ?? mediaUrl(current)

  const pick = (file: File | undefined) => {
    if (!file) return
    setPreview(URL.createObjectURL(file))
    upload.mutate(file, { onError: () => setPreview(null) })
  }

  return (
    <div className="flex gap-4 rounded-xl border bg-muted/25 p-4">
      <div
        className={cn(
          "grid shrink-0 place-items-center overflow-hidden rounded-lg border bg-[conic-gradient(var(--color-muted)_25%,transparent_0_50%,var(--color-muted)_0_75%,transparent_0)] bg-[length:14px_14px]",
          wide ? "h-20 w-32" : "size-20",
        )}
      >
        {src ? (
          <img src={src} alt={`Current ${title.toLowerCase()}`} className={cn("max-h-full max-w-full object-contain", wide ? "p-2" : "p-3")} />
        ) : (
          <ImageIcon className="size-6 text-muted-foreground/60" aria-hidden />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{title}</p>
        <p className="mt-0.5 text-[0.8rem] leading-snug text-muted-foreground">{hint}</p>
        {canEdit && (
          <div className="mt-3 flex flex-wrap gap-2">
            <input id={inputId} ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml,image/x-icon" className="sr-only" onChange={(e) => {
                pick(e.target.files?.[0] ?? undefined)
                e.target.value = ""
              }} />
            <Button size="sm" variant="outline" onClick={() => input.current?.click()} disabled={upload.isPending}>
              {upload.isPending ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Upload className="size-3.5" aria-hidden />}
              {current ? "Replace" : "Upload"}
            </Button>
            {current && !upload.isPending && (
              <Button size="sm" variant="ghost" className="text-muted-foreground hover:text-destructive" onClick={() => upload.mutate(null)}>
                <Trash2 className="size-3.5" aria-hidden />
                Remove
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
