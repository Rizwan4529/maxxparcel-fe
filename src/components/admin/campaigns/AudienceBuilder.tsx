import { useRef, useState, type ReactNode } from "react"
import { useQueries, useQuery } from "@tanstack/react-query"
import { FileSpreadsheet, Gavel, Loader2, Mail, ShoppingBag, Upload, Users, X } from "lucide-react"
import { toast } from "@/lib/toast"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Switch } from "@/components/ui/switch"
import { CATEGORIES_KEY, categoryTree, listCategories } from "@/lib/admin/catalogue"
import { getContactImport, uploadContacts, type Audience, type CampaignType, type Topic } from "@/lib/admin/campaigns"
import { TOPICS } from "@/lib/admin/marketing"
import { errorMessage } from "@/lib/api"
import { cn } from "@/lib/utils"

/**
 * Who gets the campaign. Several groups can be combined: everyone is counted once and people who unsubscribed,
 * bounced or are on the suppression list are left out.
 */
export function AudienceBuilder({ type, value, onChange }: { type: CampaignType; value: Audience; onChange: (a: Audience) => void }) {
  const set = (patch: Partial<Audience>) => onChange({ ...value, ...patch })
  const marketing = type === "marketing"

  return (
    <div className="space-y-3">
      <Group
        icon={<Mail />}
        title="Newsletter subscribers"
        text="People who confirmed their newsletter sign-up."
        on={value.subscribers}
        onToggle={(on) => set({ subscribers: on, topics: on ? value.topics : [] })}
      >
        <p className="mb-2 text-xs font-medium text-muted-foreground">Only those who want (leave all off for every subscriber)</p>
        <div className="flex flex-wrap gap-1.5">
          {TOPICS.map((t) => {
            const on = value.topics.includes(t.key as Topic)
            return (
              <button
                key={t.key}
                type="button"
                aria-pressed={on}
                onClick={() => set({ topics: on ? value.topics.filter((x) => x !== t.key) : [...value.topics, t.key as Topic] })}
                className={cn(
                  "h-8 rounded-full border px-3 text-xs font-semibold transition-colors",
                  on ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:border-primary/50 hover:text-foreground",
                )}
              >
                {t.label}
              </button>
            )
          })}
        </div>
      </Group>

      <Group
        icon={<ShoppingBag />}
        title="Customers who bought from a category"
        text={marketing ? "Paid orders with a product from these categories (or their sub-categories). Marketing only reaches those who are also subscribed." : "Paid orders with a product from these categories (or their sub-categories)."}
        on={value.bought_categories.length > 0}
        onToggle={(on) => !on && set({ bought_categories: [] })}
        alwaysOpen
      >
        <CategoryPicker value={value.bought_categories} onChange={(ids) => set({ bought_categories: ids })} />
      </Group>

      <Group
        icon={<Gavel />}
        title="Bidders"
        text={marketing ? "Customers who have placed a bid in an auction (and are subscribed)." : "Customers who have placed a bid in an auction."}
        on={value.bidders}
        onToggle={(on) => set({ bidders: on })}
      />

      <Group
        icon={<Users />}
        title="Everyone with an account"
        text={marketing ? "Only for Announcements. Marketing emails need people who agreed to them." : "Every customer with a verified account, subscribed or not."}
        on={value.all_customers}
        onToggle={(on) => set({ all_customers: on })}
        disabled={marketing}
      />

      <section className="rounded-2xl border bg-card p-4">
        <label htmlFor="manual-emails" className="text-sm font-semibold">
          Type in addresses
        </label>
        <p className="mb-2 text-xs text-muted-foreground">Separate them with commas, spaces or new lines. Only people who agreed to hear from you.</p>
        <textarea
          id="manual-emails"
          rows={3}
          value={value.manual_emails}
          onChange={(e) => set({ manual_emails: e.target.value })}
          placeholder="sam@example.com, lee@example.com"
          className="w-full resize-y rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary focus:ring-4 focus:ring-primary/15"
        />
      </section>

      <ImportSection ids={value.import_ids} onChange={(ids) => set({ import_ids: ids })} />
    </div>
  )
}

function Group({
  icon,
  title,
  text,
  on,
  onToggle,
  disabled,
  alwaysOpen,
  children,
}: {
  icon: ReactNode
  title: string
  text: string
  on: boolean
  onToggle: (on: boolean) => void
  disabled?: boolean
  alwaysOpen?: boolean
  children?: ReactNode
}) {
  const id = `aud-${title.replace(/\W+/g, "-").toLowerCase()}`
  return (
    <section className={cn("rounded-2xl border bg-card p-4 transition-colors", on && "border-primary/50 bg-lavender/40 dark:bg-brand-deep/10", disabled && "opacity-60")}>
      <div className="flex items-start gap-3">
        <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl [&_svg]:size-4", on ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")} aria-hidden>
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <label htmlFor={id} className="text-sm font-semibold">
            {title}
          </label>
          <p className="text-xs text-muted-foreground">{text}</p>
        </div>
        {!alwaysOpen && <Switch id={id} checked={on} disabled={disabled} onCheckedChange={onToggle} />}
      </div>
      {children && (on || alwaysOpen) && <div className="mt-3 sm:pl-12">{children}</div>}
    </section>
  )
}

function CategoryPicker({ value, onChange }: { value: number[]; onChange: (ids: number[]) => void }) {
  const categories = useQuery({ queryKey: CATEGORIES_KEY, queryFn: ({ signal }) => listCategories(signal), staleTime: 300_000 })
  const toggle = (id: number) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id])
  if (categories.isPending) return <div className="h-16 animate-pulse rounded-xl bg-muted" />
  const tree = categoryTree(categories.data ?? [])
  if (!tree.length) return <p className="text-xs text-muted-foreground">No categories yet.</p>
  return (
    <div className="grid max-h-56 gap-x-4 gap-y-1 overflow-y-auto pr-1 sm:grid-cols-2">
      {tree.map((c) => (
        <div key={c.id}>
          <CategoryOption id={c.id} name={c.name} checked={value.includes(c.id)} onToggle={toggle} strong />
          {c.children.map((child) => (
            <CategoryOption key={child.id} id={child.id} name={child.name} checked={value.includes(child.id) || value.includes(c.id)} disabled={value.includes(c.id)} onToggle={toggle} nested />
          ))}
        </div>
      ))}
    </div>
  )
}

function CategoryOption({ id, name, checked, disabled, onToggle, strong, nested }: { id: number; name: string; checked: boolean; disabled?: boolean; onToggle: (id: number) => void; strong?: boolean; nested?: boolean }) {
  return (
    <label className={cn("flex cursor-pointer items-center gap-2 rounded-lg px-1.5 py-1 text-sm hover:bg-muted/60", nested && "ml-5", strong && "font-medium", disabled && "cursor-default opacity-60")}>
      <Checkbox checked={checked} disabled={disabled} onCheckedChange={() => onToggle(id)} />
      {name}
    </label>
  )
}

function ImportSection({ ids, onChange }: { ids: number[]; onChange: (ids: number[]) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [consent, setConsent] = useState(false)
  const [uploading, setUploading] = useState(false)
  const imports = useQueries({ queries: ids.map((id) => ({ queryKey: ["admin", "contact-import", id], queryFn: ({ signal }: { signal: AbortSignal }) => getContactImport(id, signal), staleTime: Infinity })) })

  const upload = async (file: File) => {
    setUploading(true)
    try {
      const { message, data } = await uploadContacts(file)
      toast.success(message || `${data.valid} contacts imported`)
      onChange([...ids, data.id])
      setConsent(false)
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setUploading(false)
      if (input.current) input.current.value = ""
    }
  }

  return (
    <section className="rounded-2xl border bg-card p-4">
      <p className="text-sm font-semibold">Upload a contact list</p>
      <p className="mb-3 text-xs text-muted-foreground">A CSV or Excel file with an email column (a name column is optional). Max 5 MB.</p>
      {imports.length > 0 && (
        <ul className="mb-3 space-y-2">
          {ids.map((id, i) => {
            const item = imports[i]?.data
            return (
              <li key={id} className="flex items-center gap-3 rounded-xl border bg-background px-3 py-2">
                <FileSpreadsheet className="size-4 shrink-0 text-primary" aria-hidden />
                <div className="min-w-0 flex-1 text-sm">
                  <p className="truncate font-medium">{item?.file_name ?? "Loading…"}</p>
                  {item && (
                    <p className="text-xs text-muted-foreground">
                      {item.valid.toLocaleString()} contacts
                      {item.invalid > 0 && ` · ${item.invalid} not valid`}
                      {item.duplicates > 0 && ` · ${item.duplicates} repeated`}
                    </p>
                  )}
                </div>
                <Button variant="ghost" size="icon-sm" aria-label={`Remove ${item?.file_name ?? "this list"}`} onClick={() => onChange(ids.filter((x) => x !== id))}>
                  <X />
                </Button>
              </li>
            )
          })}
        </ul>
      )}
      <label className="mb-3 flex items-start gap-2.5 text-sm">
        <Checkbox checked={consent} onCheckedChange={(v) => setConsent(v === true)} className="mt-0.5" />
        <span>Everyone on this list agreed to get emails from Maxxparcel.</span>
      </label>
      <input ref={input} type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" tabIndex={-1} onChange={(e) => e.target.files?.[0] && void upload(e.target.files[0])} />
      <Button variant="outline" disabled={!consent || uploading} onClick={() => input.current?.click()}>
        {uploading ? <Loader2 data-icon="inline-start" className="animate-spin" /> : <Upload data-icon="inline-start" />}
        Choose a file
      </Button>
    </section>
  )
}
