import { Link } from "react-router-dom"
import { ArrowRight, Newspaper } from "lucide-react"
import { SmartImage } from "@/components/shop/SmartImage"
import { postDate, postPath, readingMinutes, type BlogPost } from "@/lib/content"
import { cn } from "@/lib/utils"

function Cover({ post, width, className }: { post: BlogPost; width: number; className?: string }) {
  return (
    <div className={cn("relative overflow-hidden bg-muted", className)}>
      {post.image ? (
        <SmartImage
          src={post.image}
          width={width}
          alt=""
          className="absolute inset-0 size-full object-cover transition-[scale] duration-700 ease-out group-hover:scale-105"
        />
      ) : (
        <div className="absolute inset-0 grid place-items-center bg-linear-to-br from-secondary to-lavender dark:from-night dark:to-ink">
          <Newspaper className="size-10 text-primary/60" aria-hidden />
        </div>
      )}
    </div>
  )
}

function Meta({ post, tone = "default" }: { post: BlogPost; tone?: "default" | "light" }) {
  const date = postDate(post)
  return (
    <p className={cn("flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium", tone === "light" ? "text-white/70" : "text-muted-foreground")}>
      {post.category && (
        <span
          className={cn(
            "rounded-full px-2.5 py-1 font-semibold",
            tone === "light" ? "bg-white/15 text-white" : "bg-secondary text-secondary-foreground",
          )}
        >
          {post.category.name}
        </span>
      )}
      {date && <time dateTime={post.published_at ?? undefined}>{date}</time>}
      <span aria-hidden>·</span>
      <span>{readingMinutes(post.content)} min read</span>
    </p>
  )
}

/** A post in the blog grid, the homepage strip and "Keep reading". */
export function PostCard({ post, className }: { post: BlogPost; className?: string }) {
  return (
    <article
      className={cn(
        "group relative flex h-full flex-col overflow-hidden rounded-3xl border bg-card shadow-soft transition-[box-shadow,translate] duration-300 hover:-translate-y-1 hover:shadow-lift",
        className,
      )}
    >
      <Cover post={post} width={420} className="aspect-[16/10]" />
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <Meta post={post} />
        <h3 className="mt-3 text-lg leading-snug">
          <Link to={postPath(post)} className="outline-none after:absolute after:inset-0 after:content-[''] focus-visible:underline">
            {post.title}
          </Link>
        </h3>
        {post.description && <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">{post.description}</p>}
        <span className="mt-auto inline-flex items-center gap-1.5 pt-5 text-sm font-semibold text-primary">
          Read article
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </span>
      </div>
    </article>
  )
}

/** The newest post, wide, at the top of the first blog page. */
export function FeaturedPost({ post }: { post: BlogPost }) {
  return (
    <article className="group relative grid overflow-hidden rounded-[28px] border bg-card shadow-soft transition-shadow duration-300 hover:shadow-lift lg:grid-cols-[1.25fr_1fr]">
      <Cover post={post} width={760} className="aspect-[16/9] lg:aspect-auto lg:min-h-[380px]" />
      <div className="flex flex-col justify-center p-6 sm:p-10">
        <p className="mb-3 text-xs font-bold tracking-[0.14em] text-brand-accent uppercase">Latest</p>
        <Meta post={post} />
        <h2 className="mt-4 text-2xl leading-tight sm:text-3xl">
          <Link to={postPath(post)} className="outline-none after:absolute after:inset-0 after:content-[''] focus-visible:underline">
            {post.title}
          </Link>
        </h2>
        {post.description && <p className="mt-3 text-muted-foreground">{post.description}</p>}
        <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
          Read article
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </span>
      </div>
    </article>
  )
}

export function PostCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-3xl border bg-card shadow-soft" aria-hidden>
      <div className="aspect-[16/10] animate-pulse bg-muted" />
      <div className="space-y-3 p-6">
        <div className="h-4 w-1/3 animate-pulse rounded bg-muted" />
        <div className="h-5 w-4/5 animate-pulse rounded bg-muted" />
        <div className="h-4 w-full animate-pulse rounded bg-muted" />
      </div>
    </div>
  )
}
