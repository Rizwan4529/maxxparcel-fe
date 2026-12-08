import { useId, useMemo, useRef, useState, type KeyboardEvent } from "react"
import { useNavigate } from "react-router-dom"
import { AnimatePresence, motion } from "framer-motion"
import { Search, X } from "lucide-react"
import { getCategoryBySlug, searchProducts } from "@/data"
import { imageAt } from "@/data/unsplash"
import { formatPrice } from "@/lib/format"
import { cn } from "@/lib/utils"

const POPULAR = ["RTX 5080", "Ryzen", "MacBook", "Keyboard", "Landing page", "Logo"]
const MAX_RESULTS = 6

type SearchBoxProps = {
  autoFocus?: boolean
  /** Called after the shopper picks a result or submits (e.g. to close a sheet) */
  onDone?: () => void
  /** "inline" floats results over the page; "panel" shows them in the flow (mobile sheet) */
  variant?: "inline" | "panel"
  className?: string
}

/** Search field with an instant results dropdown (ARIA combobox). */
export function SearchBox({ autoFocus, onDone, variant = "inline", className }: SearchBoxProps) {
  const navigate = useNavigate()
  const listId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState("")
  const [focused, setFocused] = useState(false)
  const [active, setActive] = useState(-1)

  const results = useMemo(() => searchProducts(query), [query])
  const shown = results.slice(0, MAX_RESULTS)
  const trimmed = query.trim()
  const open = variant === "panel" || focused
  // Options: each result, then the "see all" row
  const optionCount = trimmed ? shown.length + 1 : 0

  const goToProduct = (slug: string) => {
    navigate(`/product/${slug}`)
    finish()
  }
  const goToSearch = (q: string) => {
    if (!q.trim()) return
    navigate(`/shop?q=${encodeURIComponent(q.trim())}`)
    finish()
  }
  const finish = () => {
    setQuery("")
    setActive(-1)
    inputRef.current?.blur()
    onDone?.()
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" && optionCount) {
      e.preventDefault()
      setActive((a) => (a + 1) % optionCount)
    } else if (e.key === "ArrowUp" && optionCount) {
      e.preventDefault()
      setActive((a) => (a <= 0 ? optionCount - 1 : a - 1))
    } else if (e.key === "Enter") {
      e.preventDefault()
      if (active >= 0 && active < shown.length) goToProduct(shown[active].slug)
      else goToSearch(query)
    } else if (e.key === "Escape") {
      if (query) setQuery("")
      else inputRef.current?.blur()
    }
  }

  const optionId = (i: number) => `${listId}-opt-${i}`

  return (
    <div className={cn("relative", className)}>
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault()
          goToSearch(query)
        }}
        className="relative"
      >
        <Search className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-muted-foreground" aria-hidden />
        <input
          ref={inputRef}
          type="search"
          value={query}
          autoFocus={autoFocus}
          onChange={(e) => {
            setQuery(e.target.value)
            setActive(-1)
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onKeyDown={onKeyDown}
          placeholder="Search GPUs, laptops, web design..."
          aria-label="Search products and services"
          role="combobox"
          aria-expanded={open && trimmed.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? optionId(active) : undefined}
          className="h-11 w-full rounded-full border border-input bg-card pr-11 pl-11 text-[0.95rem] shadow-soft transition-shadow outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-4 focus:ring-primary/15 [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setQuery("")
              inputRef.current?.focus()
            }}
            aria-label="Clear search"
            className="absolute top-1/2 right-3 grid size-7 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-accent"
          >
            <X className="size-4" />
          </button>
        )}
      </form>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={variant === "inline" ? { opacity: 0, y: -6 } : false}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15 }}
            // Keep focus in the input while clicking results
            onMouseDown={(e) => e.preventDefault()}
            className={cn(
              variant === "inline"
                ? "absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border bg-popover shadow-lift"
                : "mt-4",
            )}
          >
            {!trimmed ? (
              <div className="p-4">
                <p className="mb-3 text-sm font-medium text-muted-foreground">Popular searches</p>
                <div className="flex flex-wrap gap-2">
                  {POPULAR.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => goToSearch(term)}
                      className="rounded-full border bg-background px-3 py-1.5 text-sm transition-colors hover:border-primary hover:text-primary"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <ul id={listId} role="listbox" aria-label="Search results" className="max-h-[60vh] overflow-y-auto p-2">
                {shown.length === 0 && (
                  <li className="px-3 py-6 text-center text-sm text-muted-foreground" role="presentation">
                    No matches for “{trimmed}”. Try a brand or category, like “Ryzen” or “laptop”.
                  </li>
                )}
                {shown.map((p, i) => (
                  <li
                    key={p.id}
                    id={optionId(i)}
                    role="option"
                    aria-selected={active === i}
                    onClick={() => goToProduct(p.slug)}
                    onMouseEnter={() => setActive(i)}
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-xl p-2 transition-colors",
                      active === i && "bg-accent",
                    )}
                  >
                    <img src={imageAt(p.images[0], 120)} alt="" className="size-12 shrink-0 rounded-lg bg-muted object-cover" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{p.title}</p>
                      <p className="text-xs text-muted-foreground">{getCategoryBySlug(p.category)?.name}</p>
                    </div>
                    <span className="font-price text-sm">{formatPrice(p.price)}</span>
                  </li>
                ))}
                <li
                  id={optionId(shown.length)}
                  role="option"
                  aria-selected={active === shown.length}
                  onClick={() => goToSearch(query)}
                  onMouseEnter={() => setActive(shown.length)}
                  className={cn(
                    "mt-1 flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-primary transition-colors",
                    active === shown.length && "bg-accent",
                  )}
                >
                  <Search className="size-4" aria-hidden />
                  {results.length > MAX_RESULTS ? `See all ${results.length} results` : `Search for “${trimmed}”`}
                </li>
              </ul>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
