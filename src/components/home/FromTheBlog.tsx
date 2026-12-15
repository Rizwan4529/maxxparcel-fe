import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { Button } from "@/components/ui/button"
import { Reveal } from "@/components/shop/Reveal"
import { SectionHeader } from "@/components/home/SectionHeader"
import { PostCard } from "@/components/content/PostCard"
import { getPosts, type BlogPost } from "@/lib/content"

/** The three newest blog posts. Hidden until there is at least one. */
export function FromTheBlog() {
  const [posts, setPosts] = useState<BlogPost[]>([])

  useEffect(() => {
    const controller = new AbortController()
    getPosts({ limit: 3 }, controller.signal)
      .then(({ data }) => setPosts(data ?? []))
      .catch(() => {})
    return () => controller.abort()
  }, [])

  if (posts.length === 0) return null

  return (
    <section aria-labelledby="blog-title" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 md:py-16 lg:px-8">
      <SectionHeader id="blog-title" title="From the blog" description="Build guides, buying tips and notes from our studio.">
        <Button variant="outline" className="h-10 rounded-full px-4" asChild>
          <Link to="/blog">All articles</Link>
        </Button>
      </SectionHeader>
      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {posts.map((post, i) => (
          <li key={post.id} className={i === 2 ? "sm:hidden lg:block" : undefined}>
            <Reveal delay={i * 0.06} className="h-full">
              <PostCard post={post} />
            </Reveal>
          </li>
        ))}
      </ul>
    </section>
  )
}
