import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { ChevronRight, LayoutTemplate, Loader2, Search } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { inputClass } from "@/components/checkout/Fields"
import type { CoinTemplate } from "@/lib/admin/coin-templates"
import { cn } from "@/lib/utils"

/** "Start from a template": a list of common coins whose details fill the form. */
export function CoinTemplateButton({ onPick }: { onPick: (template: CoinTemplate) => void }) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")
  const { data: lib } = useQuery({ queryKey: ["admin", "coin-templates"], queryFn: () => import("@/lib/admin/coin-templates"), enabled: open, staleTime: Infinity })
  const found = lib?.searchTemplates(search) ?? []

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button type="button" className="flex w-full items-center gap-3 rounded-xl border border-primary/25 bg-primary/5 px-4 py-3 text-left transition-colors hover:bg-primary/10">
          <LayoutTemplate className="size-5 shrink-0 text-primary" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">Start from a template</span>
            <span className="block text-xs text-muted-foreground">Pick a common coin, like a Morgan dollar, and its details are filled in.</span>
          </span>
          <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        </button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[85dvh] flex-col gap-0 p-0 sm:max-w-md">
        <DialogHeader className="space-y-1 border-b p-5 text-left">
          <DialogTitle className="font-heading text-lg font-extrabold">Coin templates</DialogTitle>
          <DialogDescription>Fills in the title, year, weight, description and history. You can change everything after.</DialogDescription>
          <div className="relative pt-2">
            <Search className="pointer-events-none absolute top-[calc(50%+4px)] left-3.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search, e.g. Morgan, wheat, proof" aria-label="Search templates" className={cn(inputClass, "pl-10 text-base sm:text-sm")} />
          </div>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
          {!lib ? (
            <Loader2 className="mx-auto my-10 size-6 animate-spin text-primary" aria-label="Loading templates" />
          ) : !found.length ? (
            <p className="px-3 py-10 text-center text-sm text-muted-foreground">No template matches “{search}”.</p>
          ) : (
            lib.COIN_TEMPLATE_GROUPS.map((group) => {
              const list = found.filter((t) => t.group === group)
              if (!list.length) return null
              return (
                <section key={group} aria-label={group}>
                  <h3 className="px-3 pt-3 pb-1 font-sans text-[11px] font-bold tracking-[0.08em] text-muted-foreground uppercase">{group}</h3>
                  <ul>
                    {list.map((t) => (
                      <li key={t.id}>
                        <button
                          type="button"
                          className="w-full rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-muted active:bg-muted"
                          onClick={() => {
                            onPick(t)
                            setOpen(false)
                            setSearch("")
                          }}
                        >
                          <span className="block text-sm font-semibold">{t.name}</span>
                          <span className="block text-xs text-muted-foreground">{t.summary}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
