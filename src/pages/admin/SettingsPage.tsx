import { useEffect, useRef, type ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { useSearchParams } from "react-router-dom"
import { Gavel, House, Mail, Receipt, RotateCcw, Store, Truck, type LucideIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { AdminPageHeader } from "@/components/admin/AdminPage"
import { TabLoading } from "@/components/admin/settings/SettingsKit"
import { StoreTab } from "@/components/admin/settings/StoreTab"
import { ChargesTab } from "@/components/admin/settings/ChargesTab"
import { ShippingTab } from "@/components/admin/settings/ShippingTab"
import { ReturnsTab } from "@/components/admin/settings/ReturnsTab"
import { EmailTab } from "@/components/admin/settings/EmailTab"
import { AuctionsTab } from "@/components/admin/settings/AuctionsTab"
import { HomepageTab } from "@/components/admin/settings/HomepageTab"
import { usePageMeta } from "@/hooks/use-page-meta"
import { P } from "@/lib/admin/permissions"
import { BUSINESS_KEY, getSettings, type BusinessSettings } from "@/lib/admin/settings"
import { parseApiDate, timeAgo } from "@/lib/format"
import { useCan } from "@/stores/admin-auth"
import { cn } from "@/lib/utils"

type TabProps = { settings: BusinessSettings; canEdit: boolean }

const TABS: { id: string; label: string; hint: string; Icon: LucideIcon; Panel: (props: TabProps) => ReactNode }[] = [
  { id: "store", label: "Store", hint: "Name, logo, contact, socials", Icon: Store, Panel: StoreTab },
  { id: "checkout", label: "Checkout & charges", hint: "Fees, free shipping, tax", Icon: Receipt, Panel: ChargesTab },
  { id: "shipping", label: "Shipping & labels", hint: "Ship-from, labels, tracking", Icon: Truck, Panel: ShippingTab },
  { id: "returns", label: "Returns", hint: "Window, return postage, policy", Icon: RotateCcw, Panel: ReturnsTab },
  { id: "email", label: "Email", hint: "Sender, reply-to, footer, test", Icon: Mail, Panel: EmailTab },
  { id: "auctions", label: "Auctions", hint: "Auto auctions, coin spin", Icon: Gavel, Panel: AuctionsTab },
  { id: "homepage", label: "Homepage", hint: "Hero, categories, banner", Icon: House, Panel: HomepageTab },
]

/** Business settings in tabs (?tab=). Everything is one settings record on the API; each tab saves its own fields. */
export default function SettingsPage() {
  const [params, setParams] = useSearchParams()
  const active = TABS.find((tab) => tab.id === params.get("tab")) ?? TABS[0]
  usePageMeta({ title: `${active.label} settings`, noindex: true })
  const canEdit = useCan(P.updateBusiness)
  const settings = useQuery({ queryKey: BUSINESS_KEY, queryFn: ({ signal }) => getSettings(signal) })
  const saved = settings.data?.updated_at ? parseApiDate(settings.data.updated_at) : null
  const nav = useRef<HTMLUListElement>(null)

  // On phones the tabs scroll sideways: keep the open one in view (e.g. after following a ?tab= link)
  useEffect(() => {
    const list = nav.current
    const button = list?.querySelector<HTMLElement>('[aria-current="page"]')
    if (!list || !button || list.scrollWidth <= list.clientWidth) return
    list.scrollTo({ left: button.offsetLeft - 16, behavior: "smooth" })
  }, [active.id])

  const open = (id: string) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (id === TABS[0].id) next.delete("tab")
        else next.set("tab", id)
        return next
      },
      { replace: true },
    )

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Settings"
        description={
          saved ? (
            <>
              How the store charges, ships, emails and looks. Last saved {timeAgo(saved)}
              {settings.data?.updated_by ? ` by ${settings.data.updated_by}` : ""}.
            </>
          ) : (
            "How the store charges, ships, emails and looks."
          )
        }
      />

      <div className="grid gap-6 lg:grid-cols-[230px_minmax(0,1fr)] lg:gap-8">
        <nav aria-label="Settings sections" className="-mx-4 min-w-0 sm:mx-0 lg:sticky lg:top-20 lg:self-start">
          <ul ref={nav} className="relative flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:px-0 lg:flex-col lg:gap-0.5 lg:overflow-visible lg:pb-0">
            {TABS.map(({ id, label, hint, Icon }) => {
              const current = id === active.id
              return (
                <li key={id} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => open(id)}
                    aria-current={current ? "page" : undefined}
                    className={cn(
                      "group flex w-full items-center gap-3 rounded-xl text-left transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                      "max-lg:h-10 max-lg:border max-lg:px-3.5 max-lg:text-sm max-lg:font-medium lg:px-3 lg:py-2.5",
                      current
                        ? "max-lg:border-primary max-lg:bg-primary max-lg:text-primary-foreground lg:bg-card lg:shadow-soft lg:ring-1 lg:ring-border"
                        : "max-lg:bg-card max-lg:text-muted-foreground lg:text-muted-foreground lg:hover:bg-muted/60 lg:hover:text-foreground",
                    )}
                  >
                    <Icon className={cn("size-4 shrink-0 lg:size-[18px]", current ? "lg:text-primary" : "")} aria-hidden />
                    <span className="min-w-0">
                      <span className={cn("block whitespace-nowrap lg:text-sm lg:font-semibold", current && "lg:text-foreground")}>{label}</span>
                      <span className="hidden truncate text-[0.75rem] font-normal text-muted-foreground lg:block">{hint}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </nav>

        <div className="min-w-0">
          {settings.isPending ? (
            <TabLoading label="Loading settings" />
          ) : !settings.data ? (
            <div className="rounded-2xl border border-dashed bg-card px-6 py-14 text-center">
              <p className="font-semibold">Settings didn't load</p>
              <p className="mt-1 text-sm text-muted-foreground">Check your connection and try again.</p>
              <Button className="mt-4" variant="outline" onClick={() => settings.refetch()}>
                Try again
              </Button>
            </div>
          ) : (
            <>
              {!canEdit && (
                <p className="mb-5 rounded-xl border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
                  You can view these settings. Ask an admin for the "Update business" permission to change them.
                </p>
              )}
              <active.Panel key={active.id} settings={settings.data} canEdit={canEdit} />
            </>
          )}
        </div>
      </div>
    </div>
  )
}
