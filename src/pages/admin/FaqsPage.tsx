import { useId, useState } from "react"
import { Reorder, useDragControls } from "framer-motion"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { ArrowDown, ArrowUp, Eye, EyeOff, GripVertical, HelpCircle, Loader2, MoreHorizontal, Pencil, Plus, Search, Trash2 } from "lucide-react"
import { toast } from "@/lib/toast"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { TextField } from "@/components/checkout/Fields"
import { PickMark, SelectBar } from "@/components/admin/SelectBar"
import { AdminPageHeader } from "@/components/admin/AdminPage"
import { ConfirmDialog } from "@/components/admin/ConfirmDialog"
import { DetailSheet } from "@/components/admin/DetailSheet"
import { RichTextEditor } from "@/components/admin/RichTextEditor"
import { usePicking } from "@/hooks/admin/use-hold-to-select"
import { usePageMeta } from "@/hooks/use-page-meta"
import { FAQS_KEY, deleteFaq, listFaqs, plainText, reorderFaqs, saveFaq, type FaqRow } from "@/lib/admin/content"
import { P } from "@/lib/admin/permissions"
import { runForEach, useAdminMutation } from "@/lib/admin/query"
import { errorMessage } from "@/lib/api"
import { useCan } from "@/stores/admin-auth"
import { cn } from "@/lib/utils"

/** FAQs: questions grouped by category, in the order they show on /faq. Drag (or use the arrows) to reorder. */
export default function FaqsPage() {
  usePageMeta({ title: "FAQs", noindex: true })
  const queryClient = useQueryClient()
  const canCreate = useCan(P.createFaq)
  const canEdit = useCan(P.updateFaq)
  const canDelete = useCan(P.deleteFaq)
  const [editing, setEditing] = useState<FaqRow | { category: string } | null>(null)
  const [deleting, setDeleting] = useState<FaqRow[] | null>(null)
  const [filter, setFilter] = useState("")
  const [query, setQuery] = useState("")
  const [dragged, setDragged] = useState<Record<string, number[]>>({})

  const result = useQuery({ queryKey: FAQS_KEY, queryFn: ({ signal }) => listFaqs(signal) })
  const faqs = result.data ?? []
  const categories = [...new Set(faqs.map((f) => f.category || "General"))]
  const toggle = useAdminMutation((f: FaqRow) => saveFaq(f.id, { status: f.status === "Published" ? "Archived" : "Published" }), { invalidate: [FAQS_KEY] })
  const remove = useAdminMutation((list: FaqRow[]) => (list.length === 1 ? deleteFaq(list[0].id) : runForEach(list, (f) => deleteFaq(f.id), (n) => `${n} questions deleted`)), { invalidate: [FAQS_KEY] })
  const setLive = useAdminMutation(
    ({ list, live }: { list: FaqRow[]; live: boolean }) =>
      runForEach(list, (f) => saveFaq(f.id, { status: live ? "Published" : "Archived" }), (n) => `${n} ${n === 1 ? "question" : "questions"} ${live ? "shown on" : "hidden from"} the FAQ page`),
    { invalidate: [FAQS_KEY] },
  )

  const words = query.trim().toLowerCase()
  const searching = words.length > 0
  const groups = categories
    .filter((c) => !filter || c === filter)
    .map((category) => {
      let items = faqs.filter((f) => (f.category || "General") === category)
      const order = dragged[category]
      if (order) items = [...items].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))
      if (searching) items = items.filter((f) => `${f.question} ${plainText(f.answer)}`.toLowerCase().includes(words))
      return { category, items }
    })
    .filter((g) => g.items.length > 0)
  const pick = usePicking(canEdit || canDelete ? groups.flatMap((g) => g.items.map((f) => String(f.id))) : [])
  const picked = faqs.filter((f) => pick.has(String(f.id)))

  const saveOrder = async (category: string, ids: number[]) => {
    try {
      const { message } = await reorderFaqs(ids)
      toast.success(message)
      await queryClient.invalidateQueries({ queryKey: FAQS_KEY })
    } catch (e) {
      toast.error(errorMessage(e) || "The new order couldn't be saved")
    } finally {
      setDragged((d) => {
        const next = { ...d }
        delete next[category]
        return next
      })
    }
  }

  const move = (category: string, items: FaqRow[], index: number, dir: -1 | 1) => {
    const ids = items.map((f) => f.id)
    const [id] = ids.splice(index, 1)
    ids.splice(index + dir, 0, id)
    setDragged((d) => ({ ...d, [category]: ids }))
    void saveOrder(category, ids)
  }

  const published = faqs.filter((f) => f.status === "Published").length

  return (
    <>
      <AdminPageHeader
        title="FAQs"
        description={`${published} of ${faqs.length} questions are live on the FAQ page. Drag to change the order within a category.`}
        actions={
          canCreate ? (
            <Button size="xl" onClick={() => setEditing({ category: filter || categories[0] || "General" })}>
              <Plus data-icon="inline-start" /> New question
            </Button>
          ) : null
        }
      />

      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center">
        <label className="relative block lg:w-80">
          <span className="sr-only">Search questions</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search questions and answers" className="h-10 w-full rounded-xl border bg-card pr-3 pl-9 text-sm" />
        </label>
        <nav aria-label="FAQ categories" className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
          {["", ...categories].map((c) => {
            const count = c ? faqs.filter((f) => (f.category || "General") === c).length : faqs.length
            return (
              <button
                key={c || "all"}
                type="button"
                onClick={() => setFilter(c)}
                aria-current={filter === c ? "page" : undefined}
                className={cn(
                  "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-medium transition-colors",
                  filter === c ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {c || "All"}
                <span className={cn("text-xs tabular-nums", filter === c ? "text-background/70" : "text-muted-foreground/70")}>{count}</span>
              </button>
            )
          })}
        </nav>
      </div>

      {result.isPending ? (
        <div className="grid min-h-60 place-items-center">
          <Loader2 className="size-6 animate-spin text-muted-foreground" aria-label="Loading FAQs" />
        </div>
      ) : result.error ? (
        <div className="rounded-2xl border bg-card px-6 py-12 text-center">
          <p className="font-semibold">FAQs couldn't be loaded</p>
          <p className="mt-1 text-sm text-muted-foreground">{errorMessage(result.error)}</p>
          <Button variant="outline" className="mt-4" onClick={() => void result.refetch()}>
            Try again
          </Button>
        </div>
      ) : groups.length === 0 ? (
        <div className="rounded-2xl border border-dashed bg-card px-6 py-14 text-center">
          <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-secondary text-primary">
            <HelpCircle className="size-6" aria-hidden />
          </span>
          <p className="mt-4 font-heading text-lg font-bold">{searching ? `Nothing matches “${query.trim()}”` : "No questions yet"}</p>
          <p className="mt-1 text-sm text-muted-foreground">{searching ? "Try another word." : "Answer what customers ask most: delivery times, returns, how bidding works."}</p>
        </div>
      ) : (
        <div className="space-y-6" {...(canEdit || canDelete ? pick.list : {})}>
          {groups.map(({ category, items }) => (
            <section key={category} aria-labelledby={`faq-${category}`}>
              <header className="mb-2 flex items-center justify-between gap-3 px-1">
                <h2 id={`faq-${category}`} className="font-heading text-base font-bold">
                  {category} <span className="ml-1 text-sm font-medium text-muted-foreground tabular-nums">{items.length}</span>
                </h2>
                {canCreate && (
                  <Button variant="ghost" size="sm" className="text-primary" onClick={() => setEditing({ category })}>
                    <Plus data-icon="inline-start" /> Add to {category}
                  </Button>
                )}
              </header>
              <Reorder.Group
                axis="y"
                values={items.map((f) => f.id)}
                onReorder={(ids: number[]) => !searching && setDragged((d) => ({ ...d, [category]: ids }))}
                className="space-y-2"
                aria-label={`${category} questions in page order`}
              >
                {items.map((f, i) => (
                  <FaqItem
                    key={f.id}
                    faq={f}
                    picking={pick.picking}
                    picked={pick.has(String(f.id))}
                    index={i}
                    total={items.length}
                    draggable={canEdit && !searching}
                    onDrop={() => dragged[category] && void saveOrder(category, dragged[category])}
                    onMove={(dir) => move(category, items, i, dir)}
                    onEdit={canEdit ? () => setEditing(f) : undefined}
                    onToggle={canEdit ? () => toggle.mutate(f) : undefined}
                    onDelete={canDelete ? () => setDeleting([f]) : undefined}
                  />
                ))}
              </Reorder.Group>
            </section>
          ))}
        </div>
      )}

      {pick.picking && (
        <SelectBar count={pick.count} all={pick.all} onAll={pick.pickAll} onClear={pick.clear}>
          {canEdit &&
            [true, false].map((live) => {
              const list = picked.filter((f) => (f.status === "Published") !== live)
              return list.length > 0 ? (
                <Button key={String(live)} size="sm" variant="outline" disabled={setLive.isPending} onClick={() => setLive.mutate({ list, live }, { onSuccess: pick.clear })}>
                  {live ? <Eye data-icon="inline-start" /> : <EyeOff data-icon="inline-start" />} {live ? "Show" : "Hide"}
                </Button>
              ) : null
            })}
          {canDelete && (
            <Button size="sm" variant="outline" className="text-error hover:text-error" onClick={() => setDeleting(picked)}>
              <Trash2 data-icon="inline-start" /> Delete
            </Button>
          )}
        </SelectBar>
      )}

      <DetailSheet
        open={editing !== null}
        onOpenChange={(o) => !o && setEditing(null)}
        title={editing && "id" in editing ? "Edit question" : "New question"}
        description="Answers show on the FAQ page and in search results."
        wide
      >
        {editing && (
          <FaqForm
            key={"id" in editing ? editing.id : `new-${editing.category}`}
            faq={"id" in editing ? editing : null}
            category={editing.category}
            categories={categories}
            nextOrder={(category) => Math.max(-1, ...faqs.filter((f) => f.category === category).map((f) => f.sort_order)) + 1}
            onDone={() => setEditing(null)}
          />
        )}
      </DetailSheet>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={deleting && deleting.length > 1 ? `Delete ${deleting.length} questions?` : "Delete this question?"}
        description={deleting ? `${deleting.length > 1 ? "They come" : `“${deleting[0]?.question}” comes`} off the FAQ page for good. To take it down for now, hide ${deleting.length > 1 ? "them" : "it"} instead.` : ""}
        onConfirm={async () => deleting && remove.mutateAsync(deleting)}
      />
    </>
  )
}

function FaqItem({
  faq,
  picking,
  picked,
  index,
  total,
  draggable,
  onDrop,
  onMove,
  onEdit,
  onToggle,
  onDelete,
}: {
  faq: FaqRow
  picking: boolean
  picked: boolean
  index: number
  total: number
  draggable: boolean
  onDrop: () => void
  onMove: (dir: -1 | 1) => void
  onEdit?: () => void
  onToggle?: () => void
  onDelete?: () => void
}) {
  const controls = useDragControls()
  const hidden = faq.status !== "Published"
  return (
    <Reorder.Item
      value={faq.id}
      data-pick={faq.id}
      dragListener={false}
      dragControls={controls}
      onDragEnd={onDrop}
      className={cn("list-none rounded-2xl border bg-card p-3 shadow-soft sm:p-4", hidden && "bg-card/60", picking && "flex cursor-pointer items-center gap-3", picked && "border-primary bg-primary/6 ring-1 ring-primary")}
      whileDrag={{ scale: 1.01, boxShadow: "var(--shadow-lift)", zIndex: 10 }}
    >
      {picking && (
        <button type="button" role="checkbox" aria-checked={picked} aria-label={`Select “${faq.question}”`}>
          <PickMark on={picked} />
        </button>
      )}
      <div className={cn("flex items-start gap-3", picking && "min-w-0 flex-1")} inert={picking}>
        {draggable && (
          <button
            type="button"
            onPointerDown={(e) => controls.start(e)}
            data-no-hold=""
            className="grid size-9 shrink-0 cursor-grab touch-none place-items-center rounded-lg text-muted-foreground hover:bg-accent active:cursor-grabbing"
            aria-label={`Drag to reorder “${faq.question}”`}
          >
            <GripVertical className="size-5" aria-hidden />
          </button>
        )}
        <button type="button" onClick={onEdit} disabled={!onEdit} className="min-w-0 flex-1 py-1 text-left disabled:cursor-default">
          <p className={cn("flex flex-wrap items-center gap-2 font-semibold", hidden && "text-muted-foreground")}>
            {faq.question}
            {hidden && <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-bold text-muted-foreground">Hidden</span>}
          </p>
          <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{plainText(faq.answer)}</p>
        </button>
        <div className="flex shrink-0 items-center">
          {draggable && (
            <span className="hidden sm:contents">
              <Button variant="ghost" size="icon-sm" onClick={() => onMove(-1)} disabled={index === 0} aria-label={`Move “${faq.question}” up`}>
                <ArrowUp />
              </Button>
              <Button variant="ghost" size="icon-sm" onClick={() => onMove(1)} disabled={index === total - 1} aria-label={`Move “${faq.question}” down`}>
                <ArrowDown />
              </Button>
            </span>
          )}
          {(onEdit || onToggle || onDelete) && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon-sm" aria-label={`Actions for “${faq.question}”`}>
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                {onEdit && (
                  <DropdownMenuItem onSelect={onEdit}>
                    <Pencil aria-hidden /> Edit
                  </DropdownMenuItem>
                )}
                {onToggle && (
                  <DropdownMenuItem onSelect={onToggle}>
                    {hidden ? <Eye aria-hidden /> : <EyeOff aria-hidden />} {hidden ? "Show on the FAQ page" : "Hide from the FAQ page"}
                  </DropdownMenuItem>
                )}
                {draggable && (
                  <>
                    <DropdownMenuItem className="sm:hidden" disabled={index === 0} onSelect={() => onMove(-1)}>
                      <ArrowUp aria-hidden /> Move up
                    </DropdownMenuItem>
                    <DropdownMenuItem className="sm:hidden" disabled={index === total - 1} onSelect={() => onMove(1)}>
                      <ArrowDown aria-hidden /> Move down
                    </DropdownMenuItem>
                  </>
                )}
                {onDelete && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onSelect={onDelete}>
                      <Trash2 aria-hidden /> Delete
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>
    </Reorder.Item>
  )
}

function FaqForm({
  faq,
  category: startCategory,
  categories,
  nextOrder,
  onDone,
}: {
  faq: FaqRow | null
  category: string
  categories: string[]
  nextOrder: (category: string) => number
  onDone: () => void
}) {
  const listId = useId()
  const [question, setQuestion] = useState(faq?.question ?? "")
  const [answer, setAnswer] = useState(faq?.answer ?? "")
  const [category, setCategory] = useState(faq?.category ?? startCategory)
  const [live, setLive] = useState(faq ? faq.status === "Published" : true)
  const [errors, setErrors] = useState<{ question?: string; answer?: string; category?: string }>({})
  const save = useAdminMutation(
    () => {
      const cat = category.trim() || "General"
      const body = {
        question: question.trim(),
        answer,
        category: cat,
        status: (live ? "Published" : "Archived") as FaqRow["status"],
        ...(!faq || faq.category !== cat ? { sort_order: nextOrder(cat) } : {}),
      }
      return saveFaq(faq?.id ?? null, body)
    },
    { invalidate: [FAQS_KEY], onSuccess: onDone },
  )

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const found: typeof errors = {}
    if (!question.trim()) found.question = "Write the question"
    if (!plainText(answer)) found.answer = "Write the answer"
    if (category.trim().length > 60) found.category = "Keep the category under 60 characters"
    setErrors(found)
    if (Object.keys(found).length === 0) save.mutate(undefined)
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <TextField label="Category" value={category} onChange={(e) => setCategory(e.target.value)} list={listId} error={errors.category} hint="Pick one or type a new category" />
      <datalist id={listId}>
        {categories.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      <TextField label="Question" value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={500} error={errors.question} placeholder="How long does delivery take?" />
      <div className="space-y-1.5">
        <p className="text-sm font-medium text-foreground/85">Answer</p>
        <RichTextEditor value={answer} onChange={setAnswer} label="Answer" invalid={!!errors.answer} minHeight={180} placeholder="Keep it short and specific" />
        {errors.answer && (
          <p className="text-[0.8rem] text-destructive" role="alert">
            {errors.answer}
          </p>
        )}
      </div>
      <label className="flex items-center justify-between gap-4 rounded-2xl border p-4">
        <span>
          <span className="block text-sm font-semibold">Show on the FAQ page</span>
          <span className="block text-xs text-muted-foreground">Hidden questions stay here for later.</span>
        </span>
        <Switch checked={live} onCheckedChange={setLive} />
      </label>
      <div className="flex justify-end gap-2 max-sm:action-row-end pt-2">
        <Button type="button" variant="outline" size="xl" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" size="xl" disabled={save.isPending}>
          {save.isPending && <Loader2 className="animate-spin" data-icon="inline-start" />}
          {faq ? "Save changes" : "Add question"}
        </Button>
      </div>
    </form>
  )
}
