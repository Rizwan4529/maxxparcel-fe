import { useEffect, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { Newspaper, Search, X } from "lucide-react"
import { PageHero } from "@/components/content/PageHero"
import { FeaturedPost, PostCard, PostCardSkeleton } from "@/components/content/PostCard"
import { Pager } from "@/components/content/Pager"
import { Button } from "@/components/ui/button"
import { usePageMeta } from "@/hooks/use-page-meta"
import { getBlogCategories, getPosts, type BlogCategory, type BlogPost } from "@/lib/content"
import { errorMessage } from "@/lib/api"
import { cn } from "@/lib/utils"

/** The first page leads with the newest post, wide, then six cards; later pages show six. */
const FIRST_PAGE = 7
const PAGE = 6

function pageWindow(page: number, featured: boolean) {
  if (!featured) return { offset: (page - 1) * PAGE, limit: PAGE }
  return page === 1 ? { offset: 0, limit: FIRST_PAGE } : { offset: FIRST_PAGE + (page - 2) * PAGE, limit: PAGE }
}

function pageCount(count: number, featured: boolean) {
  if (!featured) return Math.max(1, Math.ceil(count / PAGE))
  return count <= FIRST_PAGE ? 1 : 1 + Math.ceil((count - FIRST_PAGE) / PAGE)
}

type Result = { key: string; posts: BlogPost[]; count: number; error: string | null }

export default function BlogPage() {
  const [params, setParams] = useSearchParams()
  const q = params.get("q")?.trim() ?? ""
  const categoryId = Number(params.get("category")) || null
  const page = Math.max(1, Number(params.get("page")) || 1)
  const featured = !q && !categoryId

  const [categories, setCategories] = useState<BlogCategory[]>([])
  const [search, setSearch] = useState(q)
  const [syncedQ, setSyncedQ] = useState(q)
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<Result | null>(null)
  const key = `${q}|${categoryId}|${page}|${attempt}`

  // The address changed without typing (back button, "See all posts"): show its search in the box
  if (q !== syncedQ) {
    setSyncedQ(q)
    setSearch(q)
  }
  const loading = result?.key !== key

  usePageMeta({
    title: page > 1 ? `Blog, page ${page}` : "Blog",
    description: "Build guides, buying tips and studio notes from the Maxxparcel team.",
  })

  useEffect(() => {
    const controller = new AbortController()
    getBlogCategories(controller.signal)
      .then(setCategories)
      .catch(() => {})
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    getPosts({ search: q, category: categoryId, ...pageWindow(page, featured) }, controller.signal)
      .then(({ data, count }) => setResult({ key, posts: data ?? [], count: count ?? 0, error: null }))
      .catch((error) => {
        const message = errorMessage(error)
        if (message) setResult({ key, posts: [], count: 0, error: message })
      })
    return () => controller.abort()
  }, [key, q, categoryId, page, featured])

  // Typing searches after a short pause; the address keeps the search so it can be shared
  useEffect(() => {
    const value = search.trim()
    if (value === q) return
    const timer = window.setTimeout(() => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          if (value) next.set("q", value)
          else next.delete("q")
          next.delete("page")
          return next
        },
        { replace: true },
      )
    }, 350)
    return () => window.clearTimeout(timer)
  }, [search, q, setParams])

  const chooseCategory = (id: number | null) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      if (id) next.set("category", String(id))
      else next.delete("category")
      next.delete("page")
      return next
    })
  }

  const posts = result?.posts ?? []
  const lead = featured && page === 1 ? posts[0] : undefined
  const rest = lead ? posts.slice(1) : posts
  const totalPages = pageCount(result?.count ?? 0, featured)
  const activeCategory = categories.find((c) => c.id === categoryId)

  const chip = (active: boolean) =>
    cn(
      "inline-flex h-9 shrink-0 items-center rounded-full border px-4 text-sm font-medium transition-colors",
      active ? "border-transparent bg-brand-gradient text-white shadow-glow" : "bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground",
    )

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 md:py-10 lg:px-8">
      <PageHero
        crumbs={[{ label: "Home", to: "/" }, { label: "Blog" }]}
        eyebrow="The Maxxparcel blog"
        title={activeCategory ? activeCategory.name : "Guides, tips and store news"}
        description={activeCategory?.description || "Build guides, buying advice and notes from our web and design studio."}
        icon={<Newspaper className="size-7" aria-hidden />}
      >
        <form role="search" onSubmit={(e) => e.preventDefault()} className="relative mt-6 max-w-md">
          <label htmlFor="blog-search" className="sr-only">
            Search the blog
          </label>
          <Search className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-white/55" aria-hidden />
          <input
            id="blog-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search articles"
            className="h-12 w-full rounded-full border border-white/15 bg-white/10 pr-11 pl-11 text-white outline-none placeholder:text-white/50 focus:border-white/40 focus:ring-4 focus:ring-white/10 [&::-webkit-search-cancel-button]:hidden"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              className="absolute top-1/2 right-2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-white/70 hover:bg-white/10 hover:text-white"
            >
              <X className="size-4" aria-hidden />
            </button>
          )}
        </form>
      </PageHero>

      {categories.length > 0 && (
        <div className="-mx-4 mb-8 overflow-x-auto px-4 scrollbar-none sm:mx-0 sm:px-0">
          <div role="group" aria-label="Filter by topic" className="flex gap-2">
            <button type="button" className={chip(!categoryId)} aria-pressed={!categoryId} onClick={() => chooseCategory(null)}>
              All posts
            </button>
            {categories.map((c) => (
              <button key={c.id} type="button" className={chip(c.id === categoryId)} aria-pressed={c.id === categoryId} onClick={() => chooseCategory(c.id)}>
                {c.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading posts">
          {Array.from({ length: 6 }, (_, i) => (
            <PostCardSkeleton key={i} />
          ))}
        </div>
      ) : result?.error ? (
        <div className="rounded-3xl border border-dashed bg-card px-6 py-14 text-center">
          <h2 className="text-xl">We couldn't load the blog</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">{result.error}</p>
          <Button size="xl" className="mt-6" onClick={() => setAttempt((a) => a + 1)}>
            Try again
          </Button>
        </div>
      ) : posts.length === 0 ? (
        <div className="rounded-3xl border border-dashed bg-card px-6 py-14 text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-secondary text-primary">
            <Newspaper className="size-7" aria-hidden />
          </span>
          <h2 className="mt-4 text-xl">{q ? `No articles match “${q}”` : "Nothing here yet"}</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            {q || categoryId ? "Try another word or topic." : "Our first articles are on the way. Check back soon."}
          </p>
          {(q || categoryId) && (
            <Button size="xl" variant="outline" className="mt-6 bg-card" asChild>
              <Link to="/blog">
                See all posts
              </Link>
            </Button>
          )}
        </div>
      ) : (
        <>
          {lead && (
            <div className="mb-8">
              <FeaturedPost post={lead} />
            </div>
          )}
          {rest.length > 0 && (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {rest.map((post) => (
                <PostCard key={post.id} post={post} />
              ))}
            </div>
          )}
          <Pager page={page} totalPages={totalPages} className="mt-12" />
        </>
      )}
    </div>
  )
}
