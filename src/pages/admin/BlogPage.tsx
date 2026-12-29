import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { ExternalLink, FolderOpen, Loader2, MoreHorizontal, Newspaper, Pencil, Plus, Star, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { TextField } from "@/components/checkout/Fields"
import { AdminPageHeader } from "@/components/admin/AdminPage"
import { ConfirmDialog } from "@/components/admin/ConfirmDialog"
import { DataTable } from "@/components/admin/DataTable"
import { DetailSheet } from "@/components/admin/DetailSheet"
import { useTableParams } from "@/hooks/admin/use-table-params"
import { usePageMeta } from "@/hooks/use-page-meta"
import {
  BLOG_CATEGORIES_KEY,
  POSTS_KEY,
  deleteBlogCategory,
  deletePost,
  listBlogCategories,
  listPosts,
  postState,
  saveBlogCategory,
  type BlogCategoryRow,
  type PostRow,
} from "@/lib/admin/content"
import { P } from "@/lib/admin/permissions"
import { runForEach, useAdminMutation } from "@/lib/admin/query"
import { PostStatePill } from "@/components/admin/content/PostStatePill"
import { adminColumnHelper } from "@/lib/admin/table"
import { postPath } from "@/lib/content"
import { parseApiDate } from "@/lib/format"
import { useCan } from "@/stores/admin-auth"

const col = adminColumnHelper<PostRow>()
const selectClass = "h-10 rounded-xl border bg-card px-3 text-sm"
const dateFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" })

/** Blog: posts for /blog, drafts and scheduled ones, with their categories. */
export default function BlogPage() {
  usePageMeta({ title: "Blog", noindex: true })
  const params = useTableParams({ defaultSort: "-created_at" })
  const navigate = useNavigate()
  const canCreate = useCan(P.createNews)
  const canEdit = useCan(P.updateNews)
  const canDelete = useCan(P.deleteNews)
  const canCategories = useCan(P.readNewsCategory)
  const [deleting, setDeleting] = useState<PostRow[] | null>(null)
  const [categoriesOpen, setCategoriesOpen] = useState(false)

  const result = useQuery({ queryKey: [...POSTS_KEY, params.query], queryFn: ({ signal }) => listPosts(params.query, signal), placeholderData: keepPreviousData })
  const categories = useQuery({ queryKey: BLOG_CATEGORIES_KEY, queryFn: ({ signal }) => listBlogCategories(signal), staleTime: 60_000 })
  const remove = useAdminMutation((list: PostRow[]) => (list.length === 1 ? deletePost(list[0].id) : runForEach(list, (p) => deletePost(p.id), (n) => `${n} posts deleted`)), { invalidate: [POSTS_KEY] })

  const columns = [
    col.accessor("title", {
      header: "Post",
      meta: { label: "Post", alsoExport: [{ header: "Summary", value: (p) => p.description ?? "" }] },
      cell: ({ row }) => {
        const p = row.original
        return (
          <div className="flex min-w-64 items-center gap-3">
            <span className="size-12 shrink-0 overflow-hidden rounded-lg border bg-muted">
              {p.image ? <img src={p.image} alt="" className="size-full object-cover" loading="lazy" /> : <Newspaper className="m-3.5 size-5 text-muted-foreground" aria-hidden />}
            </span>
            <div className="min-w-0">
              <Link to={`/admin/blog/${p.id}`} onClick={(e) => e.stopPropagation()} className="flex items-center gap-1.5 font-semibold hover:text-primary">
                <span className="line-clamp-1">{p.title || "Untitled draft"}</span>
                {p.visibility === "Highlight" && <Star className="size-3.5 shrink-0 fill-brand-accent text-brand-accent" aria-label="Featured" />}
              </Link>
              <p className="line-clamp-1 text-xs text-muted-foreground">{p.description || "No summary yet"}</p>
            </div>
          </div>
        )
      },
    }),
    col.accessor((p) => p.category?.name ?? "", {
      id: "category",
      header: "Category",
      enableSorting: false,
      meta: { label: "Category" },
      cell: ({ getValue }) => <span className="text-sm whitespace-nowrap">{getValue() || <span className="text-muted-foreground">None</span>}</span>,
    }),
    col.accessor((p) => postState(p), {
      id: "status",
      header: "Status",
      meta: { label: "Status" },
      cell: ({ getValue }) => <PostStatePill state={getValue()} />,
    }),
    col.accessor("published_at", {
      header: "Publish date",
      meta: { label: "Publish date", exportValue: (p) => p.published_at ?? "" },
      cell: ({ getValue }) => {
        const v = getValue()
        return <span className="whitespace-nowrap text-muted-foreground tabular-nums">{v ? dateFmt.format(parseApiDate(v)) : "–"}</span>
      },
    }),
    col.accessor("author", {
      header: "Author",
      enableSorting: false,
      meta: { label: "Author" },
      cell: ({ getValue }) => <span className="text-sm whitespace-nowrap text-muted-foreground">{getValue() || "–"}</span>,
    }),
    col.accessor("updated_at", {
      header: "Updated",
      meta: { label: "Updated", exportValue: (p) => p.updated_at },
      cell: ({ getValue }) => <span className="whitespace-nowrap text-muted-foreground tabular-nums">{dateFmt.format(parseApiDate(getValue()))}</span>,
    }),
    col.display({
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      enableHiding: false,
      meta: { noExport: true, className: "w-12 text-right" },
      cell: ({ row }) => {
        const p = row.original
        const live = postState(p) === "Published"
        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${p.title || "draft"}`} onClick={(e) => e.stopPropagation()}>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48" onClick={(e) => e.stopPropagation()}>
              {canEdit && (
                <DropdownMenuItem asChild>
                  <Link to={`/admin/blog/${p.id}`}>
                    <Pencil aria-hidden /> Edit
                  </Link>
                </DropdownMenuItem>
              )}
              {live && p.title && (
                <DropdownMenuItem asChild>
                  <a href={postPath({ id: p.id, title: p.title })} target="_blank" rel="noreferrer">
                    <ExternalLink aria-hidden /> View on the blog
                  </a>
                </DropdownMenuItem>
              )}
              {canDelete && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onSelect={() => setDeleting([p])}>
                    <Trash2 aria-hidden /> Delete
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )
      },
    }),
  ]

  return (
    <>
      <AdminPageHeader
        title="Blog"
        description="Guides, news and stories for /blog. Drafts stay private; a post with a future date goes live on that day."
        actions={
          <>
            {canCategories && (
              <Button size="xl" variant="outline" onClick={() => setCategoriesOpen(true)}>
                <FolderOpen data-icon="inline-start" /> Categories
              </Button>
            )}
            {canCreate && (
              <Button asChild size="xl">
                <Link to="/admin/blog/new">
                  <Plus data-icon="inline-start" /> New post
                </Link>
              </Button>
            )}
          </>
        }
      />
      <DataTable
        id="blog"
        columns={columns}
        rows={result.data?.data}
        count={result.data?.count ?? 0}
        loading={result.isPending}
        fetching={result.isFetching}
        error={result.error}
        onRetry={() => void result.refetch()}
        params={params}
        getRowId={(p) => String(p.id)}
        searchPlaceholder="Search title, text or author"
        filters={
          <>
            <select value={params.filters.status ?? ""} onChange={(e) => params.setFilter("status", e.target.value || null)} aria-label="Status" className={selectClass}>
              <option value="">Drafts and published</option>
              <option value="Publish">Published or scheduled</option>
              <option value="Draft">Drafts</option>
            </select>
            <select value={params.filters.category ?? ""} onChange={(e) => params.setFilter("category", e.target.value || null)} aria-label="Category" className={selectClass}>
              <option value="">Every category</option>
              {categories.data?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </>
        }
        bulkActions={
          canDelete
            ? (selected) => (
                <Button size="sm" variant="outline" className="bg-card text-error hover:text-error" onClick={() => setDeleting(selected)}>
                  <Trash2 data-icon="inline-start" /> Delete
                </Button>
              )
            : undefined
        }
        onRowClick={canEdit ? (p) => navigate(`/admin/blog/${p.id}`) : undefined}
        exportRows={async () => (await listPosts({ ...params.query, limit: 1000, offset: 0 })).data}
        empty={{
          icon: <Newspaper className="size-6" aria-hidden />,
          title: "No posts yet",
          text: "Write buying guides, build tips and store news. They show on /blog and help people find the store.",
          action: canCreate ? (
            <Button asChild size="lg">
              <Link to="/admin/blog/new">
                <Plus data-icon="inline-start" /> New post
              </Link>
            </Button>
          ) : undefined,
        }}
      />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={deleting && deleting.length > 1 ? `Delete ${deleting.length} posts?` : `Delete “${deleting?.[0]?.title || "this draft"}”?`}
        description={deleting && deleting.length > 1 ? "They come off the blog for good. To take one down for now, switch it back to a draft." : "It comes off the blog for good. To take it down for now, switch it back to a draft."}
        onConfirm={async () => deleting && remove.mutateAsync(deleting)}
      />
      <CategoriesSheet open={categoriesOpen} onOpenChange={setCategoriesOpen} categories={categories.data ?? []} />
    </>
  )
}

function CategoriesSheet({ open, onOpenChange, categories }: { open: boolean; onOpenChange: (o: boolean) => void; categories: BlogCategoryRow[] }) {
  const canCreate = useCan(P.createNewsCategory)
  const canEdit = useCan(P.updateNewsCategory)
  const canDelete = useCan(P.deleteNewsCategory)
  const [editing, setEditing] = useState<BlogCategoryRow | "new" | null>(null)
  const [deleting, setDeleting] = useState<BlogCategoryRow | null>(null)
  const remove = useAdminMutation((id: number) => deleteBlogCategory(id), { invalidate: [BLOG_CATEGORIES_KEY] })

  return (
    <DetailSheet open={open} onOpenChange={onOpenChange} title="Blog categories" description="Readers filter the blog by these. Hidden ones stay on their posts but drop out of the filter.">
      <ul className="divide-y rounded-2xl border">
        {categories.map((c) =>
          editing !== "new" && editing?.id === c.id ? (
            <li key={c.id} className="p-4">
              <CategoryForm category={c} onDone={() => setEditing(null)} />
            </li>
          ) : (
            <li key={c.id} className="flex items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 text-sm font-semibold">
                  {c.name}
                  {c.status !== "Active" && <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-bold text-muted-foreground">Hidden</span>}
                </span>
                {c.description && <span className="block truncate text-xs text-muted-foreground">{c.description}</span>}
              </span>
              {canEdit && (
                <Button variant="ghost" size="icon-sm" onClick={() => setEditing(c)} aria-label={`Edit ${c.name}`}>
                  <Pencil />
                </Button>
              )}
              {canDelete && (
                <Button variant="ghost" size="icon-sm" className="text-muted-foreground hover:text-error" onClick={() => setDeleting(c)} aria-label={`Delete ${c.name}`}>
                  <Trash2 />
                </Button>
              )}
            </li>
          ),
        )}
        {categories.length === 0 && <li className="px-4 py-6 text-center text-sm text-muted-foreground">No categories yet. A post needs one before it's published.</li>}
      </ul>
      {canCreate &&
        (editing === "new" ? (
          <div className="mt-4 rounded-2xl border p-4">
            <CategoryForm category={null} onDone={() => setEditing(null)} />
          </div>
        ) : (
          <Button variant="outline" className="mt-4 w-full" size="lg" onClick={() => setEditing("new")}>
            <Plus data-icon="inline-start" /> Add a category
          </Button>
        ))}
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={deleting ? `Delete “${deleting.name}”?` : ""}
        description="A category that posts still use can't be deleted: move those posts first, or hide the category."
        onConfirm={async () => deleting && remove.mutateAsync(deleting.id)}
      />
    </DetailSheet>
  )
}

function CategoryForm({ category, onDone }: { category: BlogCategoryRow | null; onDone: () => void }) {
  const [name, setName] = useState(category?.name ?? "")
  const [description, setDescription] = useState(category?.description ?? "")
  const [active, setActive] = useState(category ? category.status === "Active" : true)
  const save = useAdminMutation(
    () => saveBlogCategory(category?.id ?? null, { name: name.trim(), description: description.trim(), status: active ? "Active" : "Inactive" }),
    { invalidate: [BLOG_CATEGORIES_KEY], onSuccess: onDone },
  )
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (name.trim()) save.mutate(undefined)
      }}
      className="space-y-3"
    >
      <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} maxLength={255} autoFocus placeholder="Build guides" />
      <TextField label="Description" optional value={description} onChange={(e) => setDescription(e.target.value)} />
      <label className="flex items-center justify-between gap-3 text-sm">
        Show in the blog's filter
        <Switch checked={active} onCheckedChange={setActive} />
      </label>
      <div className="flex justify-end gap-2 max-sm:action-row-end">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={!name.trim() || save.isPending}>
          {save.isPending && <Loader2 className="animate-spin" data-icon="inline-start" />}
          {category ? "Save" : "Add category"}
        </Button>
      </div>
    </form>
  )
}
