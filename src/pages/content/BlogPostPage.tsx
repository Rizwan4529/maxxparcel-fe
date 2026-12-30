import { useEffect, useState } from "react"
import { Link, Navigate, useParams } from "react-router-dom"
import { ArrowLeft, Check, Link2 } from "lucide-react"
import { toast } from "@/lib/toast"
import { Breadcrumbs } from "@/components/shop/Breadcrumbs"
import { RichText } from "@/components/content/RichText"
import { PostCard } from "@/components/content/PostCard"
import { LinkedInIcon, XIcon } from "@/components/icons/PaymentIcons"
import { Logo } from "@/components/brand/Logo"
import { Button } from "@/components/ui/button"
import { usePageMeta } from "@/hooks/use-page-meta"
import { ApiError, errorMessage } from "@/lib/api"
import { getPost, getPosts, postDate, postIdFromParam, postPath, readingMinutes, type BlogPost } from "@/lib/content"
import { SITE_URL } from "@/lib/seo"
import { breadcrumbList } from "@/lib/structured-data"
import NotFoundPage from "@/pages/NotFoundPage"

type Loaded = { id: number; post: BlogPost | null; related: BlogPost[]; error: string | null; missing: boolean }

function ShareRow({ post }: { post: BlogPost }) {
  const [copied, setCopied] = useState(false)
  const url = `${SITE_URL}${postPath(post)}`
  const text = encodeURIComponent(post.title)
  const button = "grid size-10 place-items-center rounded-full border bg-card text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      toast.success("Link copied")
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error("Couldn't copy the link. Copy it from the address bar instead.")
    }
  }

  return (
    <div className="flex items-center gap-2">
      <span className="mr-1 text-sm font-medium text-muted-foreground">Share</span>
      <a className={button} href={`https://x.com/intent/post?text=${text}&url=${encodeURIComponent(url)}`} target="_blank" rel="noopener noreferrer" aria-label="Share on X">
        <XIcon className="size-4" />
      </a>
      <a className={button} href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`} target="_blank" rel="noopener noreferrer" aria-label="Share on LinkedIn">
        <LinkedInIcon className="size-4" />
      </a>
      <button type="button" className={button} onClick={copy} aria-label="Copy link">
        {copied ? <Check className="size-4 text-success" aria-hidden /> : <Link2 className="size-4" aria-hidden />}
      </button>
    </div>
  )
}

export default function BlogPostPage() {
  const { slug } = useParams()
  const id = postIdFromParam(slug)
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const current = loaded?.id === id ? loaded : null
  const post = current?.post ?? null

  useEffect(() => {
    if (!id) return
    const controller = new AbortController()
    ;(async () => {
      try {
        const found = await getPost(id, controller.signal)
        // Same topic first, then the newest posts
        const pool = found.category
          ? (await getPosts({ category: found.category.id, limit: 4 }, controller.signal)).data
          : []
        let related = pool.filter((p) => p.id !== found.id)
        if (related.length < 3) {
          const latest = (await getPosts({ limit: 4 }, controller.signal)).data
          related = [...related, ...latest.filter((p) => p.id !== found.id && !related.some((r) => r.id === p.id))]
        }
        setLoaded({ id, post: found, related: related.slice(0, 3), error: null, missing: false })
      } catch (error) {
        const message = errorMessage(error)
        if (!message) return
        setLoaded({ id, post: null, related: [], error: message, missing: error instanceof ApiError && error.status === 404 })
      }
    })()
    return () => controller.abort()
  }, [id])

  usePageMeta(
    post
      ? {
          title: post.seo_title || post.title,
          description: post.seo_description || post.description || post.content,
          image: post.image ?? undefined,
          type: "article",
          path: postPath(post),
        }
      : null,
    // Same data the server sends with the first load (maxxparcel-be apps/seo/pages.py post_page)
    post
      ? [
          {
            "@context": "https://schema.org",
            "@type": "BlogPosting",
            headline: post.title,
            description: post.seo_description || post.description || undefined,
            image: post.image ? [post.image] : undefined,
            datePublished: post.published_at ? `${post.published_at.replace(" ", "T")}Z` : undefined,
            author: { "@type": "Organization", name: post.author || "Maxxparcel" },
            publisher: { "@type": "Organization", name: "Maxxparcel", logo: { "@type": "ImageObject", url: `${SITE_URL}/icon-512.png` } },
            mainEntityOfPage: `${SITE_URL}${postPath(post)}`,
          },
          breadcrumbList([
            { name: "Home", path: "/" },
            { name: "Blog", path: "/blog" },
            { name: post.title, path: postPath(post) },
          ]),
        ]
      : null,
  )

  if (!id || current?.missing) return <NotFoundPage />
  // An old or edited title in the address: move to the post's current address
  if (post && slug !== postPath(post).slice("/blog/".length)) return <Navigate to={postPath(post)} replace />

  if (current?.error) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-2xl">We couldn't open this article</h1>
        <p className="mt-2 text-muted-foreground">{current.error}</p>
        <Button size="xl" className="mt-6" asChild>
          <Link to="/blog">Back to the blog</Link>
        </Button>
      </div>
    )
  }

  if (!post) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6" aria-busy="true" aria-label="Loading article">
        <div className="h-4 w-40 animate-pulse rounded bg-muted" />
        <div className="mt-8 h-10 w-4/5 animate-pulse rounded-lg bg-muted" />
        <div className="mt-3 h-10 w-3/5 animate-pulse rounded-lg bg-muted" />
        <div className="mt-8 aspect-[16/9] animate-pulse rounded-[28px] bg-muted" />
        <div className="mt-8 space-y-3">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="h-4 animate-pulse rounded bg-muted" />
          ))}
        </div>
      </div>
    )
  }

  const date = postDate(post)

  return (
    <article className="pb-16">
      <div className="mx-auto max-w-3xl px-4 pt-6 sm:px-6 md:pt-10">
        <Breadcrumbs
          items={[
            { label: "Home", to: "/" },
            { label: "Blog", to: "/blog" },
            ...(post.category ? [{ label: post.category.name, to: `/blog?category=${post.category.id}` }] : []),
            { label: post.title },
          ]}
        />
        <header className="mt-8">
          {post.category && (
            <Link
              to={`/blog?category=${post.category.id}`}
              className="inline-flex rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground transition-colors hover:bg-primary hover:text-white"
            >
              {post.category.name}
            </Link>
          )}
          <h1 className="mt-4 text-3xl leading-[1.15] text-balance sm:text-[2.75rem]">{post.title}</h1>
          {post.description && <p className="mt-4 text-lg text-muted-foreground">{post.description}</p>}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-y py-4">
            <div className="flex items-center gap-3">
              <Logo variant="icon" tone="auto" className="size-10" />
              <div className="text-sm">
                <p className="font-semibold">{post.author || "Maxxparcel team"}</p>
                <p className="text-muted-foreground">
                  {date && <time dateTime={`${post.published_at?.replace(" ", "T")}Z`}>{date}</time>}
                  {date && " · "}
                  {readingMinutes(post.content)} min read
                </p>
              </div>
            </div>
            <ShareRow post={post} />
          </div>
        </header>
      </div>

      {post.image && (
        <div className="mx-auto mt-8 max-w-5xl px-4 sm:px-6">
          <img src={post.image} alt="" className="aspect-[16/9] w-full rounded-[28px] object-cover shadow-soft" />
        </div>
      )}

      <div className="mx-auto mt-10 max-w-3xl px-4 sm:px-6">
        <RichText html={post.content} />
        <div className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-3xl border bg-card p-5 shadow-soft">
          <Link to="/blog" className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline">
            <ArrowLeft className="size-4" aria-hidden /> All articles
          </Link>
          <ShareRow post={post} />
        </div>
      </div>

      {current && current.related.length > 0 && (
        <section aria-labelledby="related-title" className="mx-auto mt-16 max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 id="related-title" className="mb-6 text-2xl sm:text-3xl">
            Keep reading
          </h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {current.related.map((p) => (
              <PostCard key={p.id} post={p} />
            ))}
          </div>
        </section>
      )}
    </article>
  )
}
