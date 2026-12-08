import { useState, type FormEvent } from "react"
import { ImagePlus, RotateCcw } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { SelectField, TextField } from "@/components/checkout/Fields"
import { Logo } from "@/components/brand/Logo"
import { useAdminStore, type StoreSettings } from "@/stores/admin"

const CURRENCIES = [
  { code: "USD", name: "US dollar (USD, $)" },
  { code: "EUR", name: "Euro (EUR, €)" },
  { code: "GBP", name: "British pound (GBP, £)" },
  { code: "CAD", name: "Canadian dollar (CAD, $)" },
  { code: "AUD", name: "Australian dollar (AUD, $)" },
] as const

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MAX_LOGO_BYTES = 500 * 1024

export default function SettingsPage() {
  const settings = useAdminStore((s) => s.settings)
  const saveSettings = useAdminStore((s) => s.saveSettings)
  const [form, setForm] = useState<StoreSettings>(settings)
  const [errors, setErrors] = useState<Partial<Record<keyof StoreSettings, string>>>({})
  const dirty = JSON.stringify(form) !== JSON.stringify(settings)

  const onLogo = (file: File | undefined) => {
    if (!file) return
    if (!file.type.startsWith("image/")) return setErrors((e) => ({ ...e, logo: "Choose an image file (PNG, SVG, JPG or WebP)." }))
    if (file.size > MAX_LOGO_BYTES) return setErrors((e) => ({ ...e, logo: "Choose an image under 500 KB." }))
    const reader = new FileReader()
    reader.onload = () => {
      setForm((f) => ({ ...f, logo: String(reader.result) }))
      setErrors((e) => ({ ...e, logo: undefined }))
    }
    reader.readAsDataURL(file)
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const next: typeof errors = {}
    if (!form.storeName.trim()) next.storeName = "Enter your store name."
    if (!EMAIL_RE.test(form.supportEmail.trim())) next.supportEmail = "Enter a valid email address."
    setErrors(next)
    if (Object.keys(next).length) return
    saveSettings({ ...form, storeName: form.storeName.trim(), supportEmail: form.supportEmail.trim() })
    toast.success("Settings saved")
  }

  return (
    <form onSubmit={submit} noValidate className="max-w-3xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl">Settings</h1>
          <p className="mt-1 text-sm text-muted-foreground">Your store's name, logo and currency.</p>
        </div>
        <Button type="submit" size="xl" disabled={!dirty}>
          Save settings
        </Button>
      </div>

      <section aria-labelledby="store-details" className="space-y-4 rounded-2xl border bg-card p-5 shadow-soft sm:p-6">
        <h2 id="store-details" className="text-lg">
          Store details
        </h2>
        <TextField
          label="Store name"
          value={form.storeName}
          onChange={(e) => setForm({ ...form, storeName: e.target.value })}
          error={errors.storeName}
        />
        <TextField
          label="Support email"
          type="email"
          hint="Where customers can reach you about their orders."
          value={form.supportEmail}
          onChange={(e) => setForm({ ...form, supportEmail: e.target.value })}
          error={errors.supportEmail}
        />
      </section>

      <section aria-labelledby="store-logo" className="space-y-4 rounded-2xl border bg-card p-5 shadow-soft sm:p-6">
        <h2 id="store-logo" className="text-lg">
          Logo
        </h2>
        <div className="flex flex-wrap items-center gap-5">
          <div className="grid h-24 w-56 place-items-center rounded-2xl border bg-background p-4">
            {form.logo ? <img src={form.logo} alt="Uploaded store logo" className="max-h-full max-w-full object-contain" /> : <Logo />}
          </div>
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-btn border bg-card px-4 text-sm font-semibold transition-colors hover:bg-accent has-focus-visible:ring-4 has-focus-visible:ring-primary/20">
                <ImagePlus className="size-4" aria-hidden /> Upload logo
                <input type="file" accept="image/*" className="sr-only" onChange={(e) => onLogo(e.target.files?.[0])} />
              </label>
              {form.logo && (
                <Button type="button" variant="ghost" className="h-10 gap-2" onClick={() => setForm({ ...form, logo: null })}>
                  <RotateCcw className="size-4" aria-hidden /> Use brand logo
                </Button>
              )}
            </div>
            <p className="text-xs text-muted-foreground">PNG, SVG, JPG or WebP, under 500 KB. Shown in the admin sidebar.</p>
            {errors.logo && (
              <p className="text-[0.8rem] text-destructive" role="alert">
                {errors.logo}
              </p>
            )}
          </div>
        </div>
      </section>

      <section aria-labelledby="store-currency" className="space-y-4 rounded-2xl border bg-card p-5 shadow-soft sm:p-6">
        <h2 id="store-currency" className="text-lg">
          Currency
        </h2>
        <SelectField
          label="Store currency"
          options={CURRENCIES}
          value={form.currency}
          onChange={(e) => setForm({ ...form, currency: e.target.value as StoreSettings["currency"] })}
          wrapperClassName="sm:max-w-sm"
        />
        <p className="text-sm text-muted-foreground">Prices are shown and charged in this currency. Changing it doesn't convert existing prices.</p>
      </section>
    </form>
  )
}
