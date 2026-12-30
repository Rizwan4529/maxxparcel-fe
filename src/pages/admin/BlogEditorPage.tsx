import { useEffect, useMemo, useRef, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { ArrowLeft, ExternalLink, ImagePlus, Loader2, Newspaper, Trash2 } from "lucide-react"
import { toast } from "@/lib/toast"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { TextField } from "@/components/checkout/Fields"
import { AdminPageHeader } from "@/components/admin/AdminPage"
import { PostStatePill } from "@/components/admin/content/PostStatePill"
import { RichTextEditor } from "@/components/admin/RichTextEditor"
import { usePageMeta } from "@/hooks/use-page-meta"
import { BLOG_CATEGORIES_KEY, POSTS_KEY, getPost, listBlogCategories, plainText, postState, savePost, type PostRow } from "@/lib/admin/content"
import { P } from "@/lib/admin/permissions"
import { useAdminMutation } from "@/lib/admin/query"
import { postPath } from "@/lib/content"
import { parseApiDate } from "@/lib/format"
import { useAdminUser, useCan } from "@/stores/admin-auth"
import { cn } from "@/lib/utils"

const selectClass = "h-11 w-full rounded-lg border border-input bg-card px-3 text-[0.95rem]"
const MAX_COVER = 5 * 1024 * 1024

/** "2026-12-16T09:30" for a datetime-local input, in the browser's time. */
function toLocalInput(value: string | null) {
  if (!value) return ""
  const d = parseApiDate(value)
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** Write or edit a blog post: text on the left, publishing, cover, category and search on the right. */
export default function BlogEditorPage() {
  const { postId } = useParams()
  const isNew = !postId || postId === "new"
  const post = useQuery({ queryKey: [...POSTS_KEY, "detail", postId], queryFn: ({ signal }) => getPost(postId!, signal), enabled: !isNew })
  usePageMeta({ title: isNew ? "New post" : post.data?.title || "Post", noindex: true })

  if (!isNew && post.isPending)
    return (
      <div className="grid min-h-80 place-items-center">
        <Loader2 className="size-6 animate-spin text-muted-foreground" aria-label="Loading the post" />
      </div>
    )
  if (!isNew && !post.data)
    return (
      <div className="rounded-3xl border border-dashed bg-card px-6 py-16 text-center">
        <Newspaper className="mx-auto size-8 text-muted-foreground" aria-hidden />
        <h1 className="mt-3 text-xl">This post isn't here</h1>
        <p className="mt-1 text-sm text-muted-foreground">It may have been deleted, or the link is wrong.</p>
        <Button asChild className="mt-5" size="lg" variant="outline">
          <Link to="/admin/blog">Back to the blog</Link>
        </Button>
      </div>
    )
  return <Editor key={post.data?.id ?? "new"} post={isNew ? null : post.data!} />
}

function Editor({ post }: { post: PostRow | null }) {
  const [openedAt] = useState(() => Date.now())
  const navigate = useNavigate()
  const me = useAdminUser()
  const canSave = useCan(post ? P.updateNews : P.createNews)
  const categories = useQuery({ queryKey: BLOG_CATEGORIES_KEY, queryFn: ({ signal }) => listBlogCategories(signal), staleTime: 60_000 })
  const fileInput = useRef<HTMLInputElement>(null)

  const [title, setTitle] = useState(post?.title ?? "")
  const [summary, setSummary] = useState(post?.description ?? "")
  const [content, setContent] = useState(post?.content ?? "")
  const [category, setCategory] = useState<string>(post?.category ? String(post.category.id) : "")
  const [author, setAuthor] = useState(post?.author ?? me?.full_name ?? "")
  const [featured, setFeatured] = useState(post?.visibility === "Highlight")
  const [when, setWhen] = useState(toLocalInput(post?.published_at ?? null))
  const [seoTitle, setSeoTitle] = useState(post?.seo_title ?? "")
  const [seoDescription, setSeoDescription] = useState(post?.seo_description ?? "")
  const [cover, setCover] = useState<File | null>(null)
  const coverPreview = useMemo(() => (cover ? URL.createObjectURL(cover) : null), [cover])
  useEffect(() => () => void (coverPreview && URL.revokeObjectURL(coverPreview)), [coverPreview])
  const shownCover = coverPreview ?? post?.image ?? null

  const save = useAdminMutation(
    (publish: boolean) => {
      const form = new FormData()
      form.append("title", title.trim())
      form.append("description", summary.trim())
      form.append("content", content)
      if (category) form.append("category", category)
      form.append("author", author.trim())
      form.append("visibility", featured ? "Highlight" : "Normal")
      form.append("seo_title", seoTitle.trim())
      form.append("seo_description", seoDescription.trim())
      form.append("status", publish ? "Publish" : "Draft")
      if (when) form.append("published_at", new Date(when).toISOString())
      if (cover) form.append("image", cover)
      return savePost(post?.id ?? null, form)
    },
    {
      invalidate: [POSTS_KEY],
      onSuccess: (saved) => {
        setCover(null)
        if (!post) navigate(`/admin/blog/${saved.id}`, { replace: true })
      },
    },
  )

  const state = post ? postState(post) : "Draft"
  const words = plainText(content).split(" ").filter(Boolean).length
  const metaTitle = seoTitle.trim() || title.trim() || "Post title"
  const metaDescription = seoDescription.trim() || summary.trim() || "The summary shows here when there's no search description."
  const scheduled = when && new Date(when).getTime() > openedAt

  const pickCover = (file?: File) => {
    if (!file) return
    if (!file.type.startsWith("image/")) return void toast.error("Pick a picture (JPG, PNG or WebP)")
    if (file.size > MAX_COVER) return void toast.error("The cover must be 5 MB or smaller")
    setCover(file)
  }

  const submit = (publish: boolean) => {
    if (!title.trim()) return void toast.error("Give the post a title first")
    save.mutate(publish)
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        submit(state !== "Draft")
      }}
      noValidate
    >
      <Link to="/admin/blog" className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Blog
      </Link>
      <AdminPageHeader
        title={post ? post.title || "Untitled draft" : "New post"}
        description={
          <span className="flex flex-wrap items-center gap-2.5">
            <PostStatePill state={state} />
            <span>
              {words} {words === 1 ? "word" : "words"} · about {Math.max(1, Math.round(words / 220))} min read
            </span>
          </span>
        }
        actions={
          <>
            {post && state === "Published" && post.title && (
              <Button asChild size="xl" variant="outline">
                <a href={postPath({ id: post.id, title: post.title })} target="_blank" rel="noreferrer">
                  <ExternalLink data-icon="inline-start" /> View
                </a>
              </Button>
            )}
            {canSave && (
              <>
                <Button type="button" size="xl" variant="outline" disabled={save.isPending} onClick={() => submit(false)}>
                  {state === "Draft" ? "Save draft" : "Unpublish"}
                </Button>
                <Button type="button" size="xl" disabled={save.isPending} onClick={() => submit(true)}>
                  {save.isPending && <Loader2 className="animate-spin" data-icon="inline-start" />}
                  {state === "Draft" ? (scheduled ? "Schedule" : "Publish") : "Save changes"}
                </Button>
              </>
            )}
          </>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className="min-w-0 space-y-5">
          <section className="space-y-4 rounded-2xl border bg-card p-5 shadow-soft">
            <TextField label="Title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={255} placeholder="Building a quiet PC: a short checklist" className="text-lg font-semibold" />
            <label className="block space-y-1.5">
              <span className="flex items-baseline justify-between text-sm font-medium text-foreground/85">
                Summary <span className="text-xs font-normal text-muted-foreground tabular-nums">{summary.length}/300</span>
              </span>
              <Textarea value={summary} onChange={(e) => setSummary(e.target.value.slice(0, 300))} rows={2} placeholder="One or two sentences for the blog list and link previews" />
            </label>
          </section>
          <section className="space-y-1.5">
            <p className="px-1 text-sm font-medium text-foreground/85">Post</p>
            <RichTextEditor value={content} onChange={setContent} label="Post" minHeight={420} placeholder="Start writing…" />
          </section>
        </div>

        <aside className="space-y-5 lg:sticky lg:top-20">
          <section className="space-y-4 rounded-2xl border bg-card p-5 shadow-soft">
            <h2 className="font-heading text-base font-bold">Publishing</h2>
            <label className="block space-y-1.5">
              <span className="text-sm font-medium text-foreground/85">Publish date</span>
              <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className={selectClass} />
              <span className="block text-xs text-muted-foreground">{when ? (scheduled ? "Goes live on this date, in your time." : "Shown as the post's date.") : "Empty: the moment you publish."}</span>
            </label>
            <TextField label="Author" value={author} onChange={(e) => setAuthor(e.target.value)} maxLength={100} optional />
            <label className="flex items-center justify-between gap-3">
              <span>
                <span className="block text-sm font-semibold">Feature this post</span>
                <span className="block text-xs text-muted-foreground">Leads the blog page.</span>
              </span>
              <Switch checked={featured} onCheckedChange={setFeatured} />
            </label>
          </section>

          <section className="space-y-3 rounded-2xl border bg-card p-5 shadow-soft">
            <h2 className="font-heading text-base font-bold">Cover image</h2>
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                pickCover(e.dataTransfer.files?.[0])
              }}
              className={cn(
                "group relative grid aspect-[16/9] w-full place-items-center overflow-hidden rounded-xl border-2 border-dashed text-sm text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary",
                shownCover && "border-solid",
              )}
              aria-label={shownCover ? "Change the cover image" : "Add a cover image"}
            >
              {shownCover ? (
                <>
                  <img src={shownCover} alt="" className="absolute inset-0 size-full object-cover" />
                  <span className="relative rounded-full bg-black/60 px-3 py-1 text-xs font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100">Change</span>
                </>
              ) : (
                <span className="flex flex-col items-center gap-1.5">
                  <ImagePlus className="size-6" aria-hidden />
                  Drop a picture or click
                </span>
              )}
            </button>
            {cover && (
              <Button type="button" variant="ghost" size="sm" className="text-muted-foreground" onClick={() => setCover(null)}>
                <Trash2 data-icon="inline-start" /> Undo new cover
              </Button>
            )}
            <p className="text-xs text-muted-foreground">Wide pictures work best (16:9). Needed to publish.</p>
            <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => pickCover(e.target.files?.[0])} />
          </section>

          <section className="space-y-3 rounded-2xl border bg-card p-5 shadow-soft">
            <h2 className="font-heading text-base font-bold">Category</h2>
            <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category" className={selectClass}>
              <option value="">Pick a category</option>
              {categories.data
                ?.filter((c) => c.status === "Active" || String(c.id) === category)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
            {categories.data?.length === 0 && <p className="text-xs text-muted-foreground">Add one under Blog › Categories first.</p>}
          </section>

          <section className="space-y-3 rounded-2xl border bg-card p-5 shadow-soft">
            <h2 className="font-heading text-base font-bold">Search and sharing</h2>
            <div className="rounded-xl bg-muted/50 p-3" aria-label="Search result preview">
              <p className="truncate text-xs text-success-ink">maxxparcel.com › blog</p>
              <p className="line-clamp-1 text-[0.95rem] font-medium text-info-ink">{metaTitle}</p>
              <p className="line-clamp-2 text-xs text-muted-foreground">{metaDescription}</p>
            </div>
            <TextField label="Search title" optional value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} maxLength={70} hint={`${seoTitle.length}/70 · empty uses the title`} />
            <label className="block space-y-1.5">
              <span className="flex items-baseline justify-between text-sm font-medium text-foreground/85">
                Search description <span className="text-xs font-normal text-muted-foreground tabular-nums">{seoDescription.length}/170</span>
              </span>
              <Textarea value={seoDescription} onChange={(e) => setSeoDescription(e.target.value.slice(0, 170))} rows={3} placeholder="Empty uses the summary" />
            </label>
          </section>
        </aside>
      </div>
    </form>
  )
}
