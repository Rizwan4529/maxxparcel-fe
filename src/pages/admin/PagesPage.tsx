import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { ArrowRight, Check, ExternalLink, FileText, Loader2, Megaphone, RotateCcw, ShieldCheck, Truck, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { TextField } from "@/components/checkout/Fields"
import { AdminPageHeader } from "@/components/admin/AdminPage"
import { RichTextEditor } from "@/components/admin/RichTextEditor"
import { RichText } from "@/components/content/RichText"
import { usePageMeta } from "@/hooks/use-page-meta"
import { POLICY_PAGES, type PolicyKind } from "@/data/policies"
import { BUSINESS_KEY, getBusinessSettings, plainText, saveBusinessSettings, type PagesSettings } from "@/lib/admin/content"
import { G } from "@/lib/admin/guide-targets"
import { P } from "@/lib/admin/permissions"
import { useAdminMutation } from "@/lib/admin/query"
import { ANNOUNCEMENT_TONES, ANNOUNCEMENT_TONE_CLASS, type AnnouncementTone } from "@/lib/content"
import { parseApiDate } from "@/lib/format"
import { STORE } from "@/lib/store-config"
import { useCan } from "@/stores/admin-auth"
import { cn } from "@/lib/utils"

const KINDS: { kind: PolicyKind; label: string; path: string; icon: typeof FileText }[] = [
  { kind: "shipping", label: "Shipping", path: "/shipping", icon: Truck },
  { kind: "returns", label: "Returns", path: "/returns", icon: RotateCcw },
  { kind: "terms", label: "Terms", path: "/terms", icon: FileText },
  { kind: "privacy", label: "Privacy", path: "/privacy", icon: ShieldCheck },
]

const TONE_LABELS: Record<AnnouncementTone, string> = { brand: "Purple", night: "Night", accent: "Pink", lavender: "Lavender" }
const MAX_TEXT = 200

/** Policy pages and the announcement strip above the storefront header. */
export default function PagesPage() {
  usePageMeta({ title: "Pages", noindex: true })
  const settings = useQuery({ queryKey: BUSINESS_KEY, queryFn: ({ signal }) => getBusinessSettings(signal) })
  const canEdit = useCan(P.updateBusiness)

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Pages & announcement"
        description="The returns, shipping, terms and privacy pages, and the strip shown above the store's header."
      />
      {settings.isPending ? (
        <div className="grid min-h-60 place-items-center">
          <Loader2 className="size-6 animate-spin text-muted-foreground" aria-label="Loading pages" />
        </div>
      ) : !settings.data ? (
        <div className="rounded-2xl border border-dashed bg-card px-6 py-14 text-center">
          <p className="font-semibold">Pages didn't load</p>
          <p className="mt-1 text-sm text-muted-foreground">Check your connection and try again.</p>
          <Button className="mt-4" variant="outline" onClick={() => settings.refetch()}>
            Try again
          </Button>
        </div>
      ) : (
        <>
          {!canEdit && (
            <p className="rounded-xl border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
              You can read these pages. Ask an admin for the "Update business" permission to change them.
            </p>
          )}
          <AnnouncementEditor
            key={[
              settings.data.announcement_enabled,
              settings.data.announcement_text,
              settings.data.announcement_link,
              settings.data.announcement_link_label,
              settings.data.announcement_tone,
            ].join("|")} settings={settings.data} canEdit={canEdit} />
          <PolicyEditor settings={settings.data} canEdit={canEdit} />
        </>
      )}
    </div>
  )
}

function AnnouncementEditor({ settings, canEdit }: { settings: PagesSettings; canEdit: boolean }) {
  const [enabled, setEnabled] = useState(settings.announcement_enabled)
  const [text, setText] = useState(settings.announcement_text ?? "")
  const [link, setLink] = useState(settings.announcement_link ?? "")
  const [label, setLabel] = useState(settings.announcement_link_label ?? "")
  const [tone, setTone] = useState<AnnouncementTone>(settings.announcement_tone || "brand")

  const linkError = link.trim() && !/^(\/(?!\/)|https?:\/\/)/.test(link.trim()) ? "Start with / for a store page, or https:// for another site" : undefined
  const textError = enabled && !text.trim() ? "Write the message before turning the strip on" : undefined
  const dirty =
    enabled !== settings.announcement_enabled ||
    text !== (settings.announcement_text ?? "") ||
    link !== (settings.announcement_link ?? "") ||
    label !== (settings.announcement_link_label ?? "") ||
    tone !== (settings.announcement_tone || "brand")

  const save = useAdminMutation(
    () =>
      saveBusinessSettings({
        announcement_enabled: enabled,
        announcement_text: text.trim(),
        announcement_link: link.trim(),
        announcement_link_label: label.trim(),
        announcement_tone: tone,
      }),
    { invalidate: [BUSINESS_KEY] },
  )

  const reset = () => {
    setEnabled(settings.announcement_enabled)
    setText(settings.announcement_text ?? "")
    setLink(settings.announcement_link ?? "")
    setLabel(settings.announcement_link_label ?? "")
    setTone(settings.announcement_tone || "brand")
  }

  return (
    <section aria-labelledby="announcement-heading" className="overflow-hidden rounded-2xl border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4 sm:px-6">
        <div className="flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary">
            <Megaphone className="size-4.5" aria-hidden />
          </span>
          <div>
            <h2 id="announcement-heading" className="text-base font-semibold">
              Announcement bar
            </h2>
            <p className="text-sm text-muted-foreground">{enabled ? "Showing on every store page" : "Hidden from the store"}</p>
          </div>
        </div>
        <label data-guide={G.announcementSwitch} className="flex items-center gap-2.5 text-sm font-medium">
          Show on the store
          <Switch checked={enabled} onCheckedChange={setEnabled} disabled={!canEdit} aria-label="Show the announcement bar on the store" />
        </label>
      </div>

      <div className="border-b bg-muted/30 px-5 py-5 sm:px-6">
        <p className="mb-2 text-xs font-bold tracking-[0.12em] text-muted-foreground uppercase">Preview</p>
        <div className={cn("overflow-hidden rounded-xl border shadow-sm transition-opacity", !enabled && "opacity-50")}>
          <div className={cn("relative text-sm", ANNOUNCEMENT_TONE_CLASS[tone])}>
            <div className="flex min-h-10 items-center justify-center gap-x-3 gap-y-0.5 px-12 py-2 text-center max-sm:flex-col max-sm:text-[0.8125rem]">
              <p className="font-medium">{text.trim() || "Your message shows here"}</p>
              {link.trim() && (
                <span className="inline-flex shrink-0 items-center gap-1 font-semibold">
                  {label.trim() || "Learn more"} <ArrowRight className="size-3.5" aria-hidden />
                </span>
              )}
            </div>
            <X className="absolute top-1/2 right-4 size-4 -translate-y-1/2 opacity-75" aria-hidden />
          </div>
          <div className="flex h-11 items-center gap-3 bg-background px-4" aria-hidden>
            <span className="h-3 w-20 rounded-full bg-muted" />
            <span className="ml-auto h-3 w-12 rounded-full bg-muted" />
            <span className="h-3 w-12 rounded-full bg-muted" />
            <span className="size-6 rounded-full bg-muted" />
          </div>
        </div>
        {!enabled && <p className="mt-2 text-xs text-muted-foreground">Turn the strip on to show it to shoppers.</p>}
      </div>

      <form
        className="grid gap-4 px-5 py-5 sm:px-6 md:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (linkError || textError) return
          save.mutate()
        }}
      >
        <div className="md:col-span-2">
          <TextField
            label="Message"
            data-guide={G.announcementText}
            value={text}
            maxLength={MAX_TEXT}
            onChange={(e) => setText(e.target.value)}
            disabled={!canEdit}
            placeholder="Free delivery on orders over $50"
            error={textError}
            hint={`${text.length}/${MAX_TEXT}. Shoppers who close the strip see it again when the message changes.`}
          />
        </div>
        <TextField
          label="Link"
          optional
          value={link}
          onChange={(e) => setLink(e.target.value)}
          disabled={!canEdit}
          placeholder="/shop or https://…"
          error={linkError}
        />
        <TextField
          label="Link text"
          optional
          value={label}
          maxLength={40}
          onChange={(e) => setLabel(e.target.value)}
          disabled={!canEdit || !link.trim()}
          placeholder="Learn more"
        />
        <fieldset className="md:col-span-2">
          <legend className="mb-2 text-sm font-medium">Colour</legend>
          <div className="flex flex-wrap gap-2">
            {ANNOUNCEMENT_TONES.map((t) => (
              <label
                key={t}
                className={cn(
                  "flex cursor-pointer items-center gap-2.5 rounded-xl border py-1.5 pr-3.5 pl-1.5 text-sm font-medium transition-colors has-focus-visible:ring-2 has-focus-visible:ring-ring",
                  tone === t ? "border-primary bg-primary/5" : "hover:bg-muted",
                  !canEdit && "pointer-events-none opacity-60",
                )}
              >
                <input type="radio" name="tone" value={t} checked={tone === t} onChange={() => setTone(t)} disabled={!canEdit} className="sr-only" />
                <span className={cn("grid size-7 place-items-center rounded-lg border border-black/5", ANNOUNCEMENT_TONE_CLASS[t])}>
                  {tone === t && <Check className="size-3.5" aria-hidden />}
                </span>
                {TONE_LABELS[t]}
              </label>
            ))}
          </div>
        </fieldset>
        {canEdit && (
          <div className="flex flex-wrap items-center justify-end gap-2 md:col-span-2 max-sm:action-row-end">
            {dirty && (
              <Button type="button" variant="ghost" onClick={reset}>
                Discard changes
              </Button>
            )}
            <Button type="submit" size="lg" data-guide={G.announcementSave} disabled={!dirty || save.isPending}>
              {save.isPending && <Loader2 data-icon="inline-start" className="animate-spin" />}
              Save announcement
            </Button>
          </div>
        )}
      </form>
    </section>
  )
}

function PolicyEditor({ settings, canEdit }: { settings: PagesSettings; canEdit: boolean }) {
  const [kind, setKind] = useState<PolicyKind>("shipping")
  const [drafts, setDrafts] = useState<Partial<Record<PolicyKind, string>>>({})
  const [version, setVersion] = useState(0)

  const saved = (k: PolicyKind) => settings[`page_${k}`] ?? ""
  const value = drafts[kind] ?? saved(kind)
  const isDirty = (k: PolicyKind) => drafts[k] !== undefined && drafts[k] !== saved(k)
  const isCustom = plainText(value).trim().length > 0
  const current = KINDS.find((k) => k.kind === kind)!
  const page = POLICY_PAGES[kind]

  const save = useAdminMutation((html: string) => saveBusinessSettings({ [`page_${kind}`]: html }), {
    invalidate: [BUSINESS_KEY],
    onSuccess: () =>
      setDrafts((d) => {
        const next = { ...d }
        delete next[kind]
        return next
      }),
  })

  const load = (html: string) => {
    setDrafts((d) => ({ ...d, [kind]: html }))
    setVersion((v) => v + 1)
  }
  const starter = () =>
    page
      .build({ returnDays: settings.return_window_days ?? STORE.returnDays, supportEmail: settings.support_email || STORE.supportEmail })
      .trim()

  return (
    <section aria-labelledby="policies-heading" className="overflow-hidden rounded-2xl border bg-card">
      <div className="border-b px-5 pt-4 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="policies-heading" className="text-base font-semibold">
              Policy pages
            </h2>
            <p className="text-sm text-muted-foreground">Leave a page empty to show the built-in text, which fills in your return window and support email.</p>
          </div>
          <Button asChild variant="outline" size="sm">
            <a href={current.path} target="_blank" rel="noopener noreferrer">
              View page <ExternalLink data-icon="inline-end" />
            </a>
          </Button>
        </div>
        <div role="tablist" aria-label="Policy pages" className="-mx-1 mt-4 flex gap-1 overflow-x-auto px-1 [scrollbar-width:none]">
          {KINDS.map((k) => {
            const active = k.kind === kind
            const Icon = k.icon
            return (
              <button
                key={k.kind}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setKind(k.kind)}
                className={cn(
                  "relative inline-flex h-11 shrink-0 items-center gap-2 px-3 text-sm font-medium transition-colors",
                  active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="size-4" aria-hidden />
                {k.label}
                {isDirty(k.kind) && <span className="size-1.5 rounded-full bg-warning" aria-label="Unsaved changes" />}
                {active && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-primary" aria-hidden />}
              </button>
            )
          })}
        </div>
      </div>

      <div role="tabpanel" aria-label={`${current.label} page`} className="space-y-4 px-5 py-5 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm">
            <span
              className={cn(
                "rounded-full px-2.5 py-0.5 text-xs font-bold",
                isCustom ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground",
              )}
            >
              {isCustom ? "Your text" : "Built-in text"}
            </span>
            {settings.updated_at && saved(kind).trim() && (
              <span className="text-muted-foreground">
                Saved {parseApiDate(settings.updated_at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}
              </span>
            )}
          </div>
          {canEdit && (
            <div className="flex flex-wrap gap-2">
              {!isCustom && (
                <Button type="button" variant="outline" size="sm" onClick={() => load(starter())}>
                  Start from the built-in text
                </Button>
              )}
              {isCustom && (
                <Button type="button" variant="ghost" size="sm" onClick={() => load("")}>
                  Clear and use built-in text
                </Button>
              )}
            </div>
          )}
        </div>

        {canEdit ? (
          <RichTextEditor
            key={`${kind}-${version}`}
            label={`${page.title} page`}
            value={value}
            onChange={(html) => setDrafts((d) => ({ ...d, [kind]: html }))}
            placeholder={`Empty: the store shows the built-in ${current.label.toLowerCase()} text. Use headings to split the page into sections.`}
            minHeight={360}
          />
        ) : (
          <div className="rounded-xl border bg-muted/20 p-5">
            <RichText html={isCustom ? value : starter()} />
          </div>
        )}

        {canEdit && (
          <div className="flex flex-wrap items-center justify-end gap-2 max-sm:action-row-end">
            {isDirty(kind) && (
              <Button type="button" variant="ghost" onClick={() => load(saved(kind))}>
                Discard changes
              </Button>
            )}
            <Button size="lg" disabled={!isDirty(kind) || save.isPending} onClick={() => save.mutate(isCustom ? value : "")}>
              {save.isPending && <Loader2 data-icon="inline-start" className="animate-spin" />}
              Save {current.label.toLowerCase()} page
            </Button>
          </div>
        )}
      </div>
    </section>
  )
}
