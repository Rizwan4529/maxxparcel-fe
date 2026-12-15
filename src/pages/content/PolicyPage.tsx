import { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { FileText, RotateCcw, ShieldCheck, Truck } from "lucide-react"
import { PageHero } from "@/components/content/PageHero"
import { RichText } from "@/components/content/RichText"
import { usePageMeta } from "@/hooks/use-page-meta"
import { POLICY_PAGES, type PolicyKind } from "@/data/policies"
import { getReturnPolicy, type ReturnPolicy } from "@/lib/account"
import { useBusiness, useBusinessLoaded } from "@/lib/content"
import { STORE } from "@/lib/store-config"
import { cn } from "@/lib/utils"

const ICONS: Record<PolicyKind, typeof FileText> = { returns: RotateCcw, shipping: Truck, terms: FileText, privacy: ShieldCheck }
const ORDER: PolicyKind[] = ["shipping", "returns", "terms", "privacy"]
const PATHS: Record<PolicyKind, string> = { returns: "/returns", shipping: "/shipping", terms: "/terms", privacy: "/privacy" }

/** Give every h2 an id and list them for "On this page". */
function withSections(html: string) {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, "text/html")
  const sections: { id: string; title: string }[] = []
  doc.querySelectorAll("h2").forEach((h, i) => {
    const title = h.textContent?.trim() ?? ""
    if (!title) return
    const id = `section-${i + 1}-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40)}`
    h.id = id
    sections.push({ id, title })
  })
  return { html: doc.body.firstElementChild?.innerHTML ?? html, sections }
}

function PolicyPage({ kind }: { kind: PolicyKind }) {
  const page = POLICY_PAGES[kind]
  const business = useBusiness()
  const businessLoaded = useBusinessLoaded()
  const [returnPolicy, setReturnPolicy] = useState<ReturnPolicy | null>(null)
  const Icon = ICONS[kind]

  usePageMeta({ title: page.title, description: page.description })

  useEffect(() => {
    if (kind !== "returns" && kind !== "shipping") return
    getReturnPolicy()
      .then(setReturnPolicy)
      .catch(() => {})
  }, [kind])

  const custom = business?.[`page_${kind}`]?.trim()
  const content = useMemo(() => {
    const html =
      custom ||
      page.build({
        returnDays: returnPolicy?.return_window_days ?? business?.return_window_days ?? STORE.returnDays,
        shipBackDays: returnPolicy?.return_ship_back_days,
        handlingFee: returnPolicy?.return_handling_fee !== undefined ? Number(returnPolicy.return_handling_fee) : undefined,
        supportEmail: business?.support_email || STORE.supportEmail,
      })
    return withSections(html)
  }, [custom, page, returnPolicy, business])

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 md:py-10 lg:px-8">
      <PageHero
        crumbs={[{ label: "Home", to: "/" }, { label: page.title }]}
        eyebrow={page.eyebrow}
        title={page.title}
        description={page.description}
        icon={<Icon className="size-7" aria-hidden />}
      />

      <div className="grid gap-8 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-12">
        <aside className="order-last lg:order-first">
          <div className="space-y-6 lg:sticky lg:top-28">
            {content.sections.length > 2 && (
              <nav aria-label="On this page" className="hidden lg:block">
                <p className="mb-2 px-3 text-xs font-bold tracking-[0.12em] text-muted-foreground uppercase">On this page</p>
                <ul className="space-y-0.5 border-l">
                  {content.sections.map((s) => (
                    <li key={s.id}>
                      <a href={`#${s.id}`} className="-ml-px block border-l border-transparent px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:border-primary hover:text-foreground">
                        {s.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
            <nav aria-label="Store policies">
              <p className="mb-2 px-3 text-xs font-bold tracking-[0.12em] text-muted-foreground uppercase">Policies</p>
              <ul className="grid gap-1 sm:grid-cols-2 lg:grid-cols-1">
                {ORDER.map((k) => {
                  const KIcon = ICONS[k]
                  return (
                    <li key={k}>
                      <Link
                        to={PATHS[k]}
                        aria-current={k === kind ? "page" : undefined}
                        className={cn(
                          "flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                          k === kind ? "bg-secondary text-secondary-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground",
                        )}
                      >
                        <KIcon className="size-4" aria-hidden />
                        {POLICY_PAGES[k].title}
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </nav>
          </div>
        </aside>

        <div className="min-w-0 rounded-3xl border bg-card p-5 shadow-soft sm:p-10">
          {!businessLoaded ? (
            <div className="space-y-3" aria-busy="true" aria-label="Loading">
              {Array.from({ length: 8 }, (_, i) => (
                <div key={i} className={cn("h-4 animate-pulse rounded bg-muted", i % 3 === 2 && "w-2/3")} />
              ))}
            </div>
          ) : (
            <RichText html={content.html} className="max-w-[68ch] [&_h2]:scroll-mt-28" />
          )}
          <p className="mt-10 border-t pt-6 text-sm text-muted-foreground">
            Questions about this page?{" "}
            <Link to="/contact" className="font-medium text-primary hover:underline">
              Contact us
            </Link>{" "}
            or read the{" "}
            <Link to="/faq" className="font-medium text-primary hover:underline">
              FAQ
            </Link>
            .
          </p>
        </div>
      </div>
    </div>
  )
}

export const ReturnsPage = () => <PolicyPage kind="returns" />
export const ShippingPage = () => <PolicyPage kind="shipping" />
export const TermsPage = () => <PolicyPage kind="terms" />
export const PrivacyPage = () => <PolicyPage kind="privacy" />
