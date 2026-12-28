import { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { LifeBuoy, MessageCircle, Search, X } from "lucide-react"
import { PageHero } from "@/components/content/PageHero"
import { RichText } from "@/components/content/RichText"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Button } from "@/components/ui/button"
import { usePageMeta } from "@/hooks/use-page-meta"
import { errorMessage } from "@/lib/api"
import { getFaqs, type Faq } from "@/lib/content"
import { summarize } from "@/lib/seo"

type Group = { name: string; id: string; items: Faq[] }

const groupId = (name: string) => `faq-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`

/** Groups in the order the admin set (lowest sort order first), questions in order inside each. */
function groupFaqs(faqs: Faq[]): Group[] {
  const sorted = [...faqs].sort((a, b) => a.sort_order - b.sort_order || a.id - b.id)
  const groups = new Map<string, Group>()
  for (const faq of sorted) {
    const name = faq.category || "General"
    if (!groups.has(name)) groups.set(name, { name, id: groupId(name), items: [] })
    groups.get(name)!.items.push(faq)
  }
  return [...groups.values()]
}

const matches = (faq: Faq, words: string[]) => {
  const text = `${faq.question} ${faq.answer.replace(/<[^>]*>/g, " ")}`.toLowerCase()
  return words.every((w) => text.includes(w))
}

export default function FaqPage() {
  const [faqs, setFaqs] = useState<Faq[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState("")
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    getFaqs(controller.signal)
      .then((data) => {
        setFaqs(data ?? [])
        setError(null)
      })
      .catch((e) => {
        const message = errorMessage(e)
        if (message) setError(message)
      })
    return () => controller.abort()
  }, [attempt])

  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const groups = useMemo(() => groupFaqs(faqs ?? []), [faqs])
  const shown = words.length
    ? groups.map((g) => ({ ...g, items: g.items.filter((f) => matches(f, words)) })).filter((g) => g.items.length)
    : groups
  const resultCount = shown.reduce((n, g) => n + g.items.length, 0)

  usePageMeta(
    {
      title: "Help and FAQ",
      description: "Answers about orders, payment, shipping, returns, services, auctions and your Maxxparcel account.",
    },
    faqs?.length
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqs.map((f) => ({
            "@type": "Question",
            name: f.question,
            acceptedAnswer: { "@type": "Answer", text: summarize(f.answer, 1000) },
          })),
        }
      : null,
  )

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 md:py-10 lg:px-8">
      <PageHero
        crumbs={[{ label: "Home", to: "/" }, { label: "Help and FAQ" }]}
        eyebrow="Help centre"
        title="How can we help?"
        description="Quick answers about orders, delivery, returns and our services. Can't find it? Our team replies within one business day."
        icon={<LifeBuoy className="size-7" aria-hidden />}
      >
        <div className="relative mt-6 max-w-xl">
          <label htmlFor="faq-search" className="sr-only">
            Search questions
          </label>
          <Search className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-white/55" aria-hidden />
          <input
            id="faq-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search, for example “refund” or “tracking”"
            className="h-12 w-full rounded-full border border-white/15 bg-white/10 pr-11 pl-11 text-white outline-none placeholder:text-white/50 focus:border-white/40 focus:ring-4 focus:ring-white/10 [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute top-1/2 right-2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-white/70 hover:bg-white/10 hover:text-white"
            >
              <X className="size-4" aria-hidden />
            </button>
          )}
        </div>
      </PageHero>

      <div className="grid gap-8 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-12">
        <aside className="hidden lg:block">
          <div className="sticky top-28 space-y-6">
            {groups.length > 1 && (
              <nav aria-label="FAQ topics">
                <p className="mb-2 px-3 text-xs font-bold tracking-[0.12em] text-muted-foreground uppercase">Topics</p>
                <ul className="space-y-0.5">
                  {groups.map((g) => (
                    <li key={g.id}>
                      <a
                        href={`#${g.id}`}
                        className="flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                      >
                        {g.name}
                        <span className="text-xs tabular-nums">{g.items.length}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
            <HelpCard />
          </div>
        </aside>

        <div aria-live="polite">
          {error && !faqs ? (
            <div className="rounded-3xl border border-dashed bg-card px-6 py-14 text-center">
              <h2 className="text-xl">We couldn't load the answers</h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">{error}</p>
              <Button size="xl" className="mt-6" onClick={() => setAttempt((a) => a + 1)}>
                Try again
              </Button>
            </div>
          ) : !faqs ? (
            <div className="space-y-3" aria-busy="true" aria-label="Loading questions">
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="h-16 animate-pulse rounded-2xl bg-muted" />
              ))}
            </div>
          ) : shown.length === 0 ? (
            <div className="rounded-3xl border border-dashed bg-card px-6 py-14 text-center">
              <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-secondary text-primary">
                <Search className="size-7" aria-hidden />
              </span>
              <h2 className="mt-4 text-xl">{words.length ? `No answers for “${query.trim()}”` : "No questions yet"}</h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
                Try a shorter search, or send us a message and we'll answer it for you.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3 max-sm:w-full max-sm:action-row">
                {words.length > 0 && (
                  <Button size="xl" variant="outline" className="bg-card" onClick={() => setQuery("")}>
                    Clear search
                  </Button>
                )}
                <Button size="xl" asChild>
                  <Link to="/contact">Contact us</Link>
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-10">
              {words.length > 0 && (
                <p className="text-sm text-muted-foreground">
                  {resultCount} {resultCount === 1 ? "answer" : "answers"} for “{query.trim()}”
                </p>
              )}
              {shown.map((g) => (
                <section key={g.id} id={g.id} aria-labelledby={`${g.id}-title`} className="scroll-mt-28">
                  <h2 id={`${g.id}-title`} className="mb-4 text-xl sm:text-2xl">
                    {g.name}
                  </h2>
                  <Accordion
                    type="multiple"
                    // A search opens every match
                    key={words.length ? `search-${query}` : "all"}
                    defaultValue={words.length ? g.items.map((f) => String(f.id)) : []}
                    className="gap-3"
                  >
                    {g.items.map((f) => (
                      <AccordionItem
                        key={f.id}
                        value={String(f.id)}
                        className="rounded-2xl border bg-card px-5 shadow-soft transition-colors not-last:border-b data-[state=open]:border-primary/30"
                      >
                        <AccordionTrigger className="items-center gap-4 py-4 text-[0.975rem] font-semibold hover:no-underline">{f.question}</AccordionTrigger>
                        <AccordionContent className="pb-5">
                          <RichText html={f.answer} className="text-[0.95rem] leading-relaxed text-muted-foreground" />
                        </AccordionContent>
                      </AccordionItem>
                    ))}
                  </Accordion>
                </section>
              ))}
            </div>
          )}
          <div className="mt-10 lg:hidden">
            <HelpCard />
          </div>
        </div>
      </div>
    </div>
  )
}

function HelpCard() {
  return (
    <div className="rounded-3xl bg-brand-gradient p-px shadow-soft">
      <div className="rounded-[23px] bg-card p-5">
        <span className="grid size-10 place-items-center rounded-xl bg-secondary text-primary">
          <MessageCircle className="size-5" aria-hidden />
        </span>
        <p className="mt-3 font-heading font-bold">Still need help?</p>
        <p className="mt-1 text-sm text-muted-foreground">Send us a message and a real person will get back to you.</p>
        <Button className="mt-4 w-full" asChild>
          <Link to="/contact">Contact us</Link>
        </Button>
      </div>
    </div>
  )
}
