import { useEffect, useMemo, useRef, useState } from "react"
import { Link, useBlocker, useNavigate, useParams, useSearchParams } from "react-router-dom"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { ArrowLeft, Loader2, Mail, Palette, RotateCcw, Save, Trash2, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { TextField } from "@/components/checkout/Fields"
import { ConfirmDialog } from "@/components/admin/ConfirmDialog"
import { PermissionGate } from "@/components/admin/PermissionGate"
import { HtmlWorkbench } from "@/components/admin/embedder/HtmlWorkbench"
import { SendEmailDialog } from "@/components/admin/embedder/SendEmailDialog"
import { usePageMeta } from "@/hooks/use-page-meta"
import {
  CARD_STYLE_FIELDS,
  DEFAULT_CARD_STYLES,
  SAVED_KEY,
  buildWebCards,
  deleteSaved,
  getImage,
  getSaved,
  safeColor,
  saveHtml,
  withDefaults,
  type CardStyles,
  type EmbedderImage,
  type SavedHtml,
} from "@/lib/admin/embedder"
import { P } from "@/lib/admin/permissions"
import { useAdminMutation } from "@/lib/admin/query"
import { errorMessage } from "@/lib/api"
import { parseApiDate } from "@/lib/format"
import { useCan } from "@/stores/admin-auth"

const dateFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })

/** Images by id, in the order given; ones deleted since are left out. */
async function loadImages(ids: number[], signal?: AbortSignal) {
  const found = await Promise.all(ids.map((id) => getImage(id, signal).catch(() => null)))
  return found.filter((i): i is EmbedderImage => i !== null)
}

const idsFrom = (value: string | null) =>
  (value ?? "")
    .split(",")
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0)

/**
 * Builds product cards for a website from embedder images (Bidalot's Generate code): pick the colours, edit the code,
 * preview it, copy it and save it. The same page opens saved HTML (/admin/embedder/saved/:id) to edit it.
 */
export default function EmbedderBuilderPage() {
  const { htmlId } = useParams()
  const [search] = useSearchParams()
  const savedId = htmlId ? Number(htmlId) : null

  const saved = useQuery({
    queryKey: [...SAVED_KEY, "one", savedId],
    queryFn: ({ signal }) => getSaved(savedId as number, signal),
    enabled: savedId !== null,
  })
  const imageIds = savedId ? (saved.data?.images ?? []) : idsFrom(search.get("images"))
  const images = useQuery({
    queryKey: ["admin", "embedder", "images", "picked", imageIds],
    queryFn: ({ signal }) => loadImages(imageIds, signal),
    enabled: imageIds.length > 0 && (!savedId || saved.data?.kind === "Web"),
  })

  if (savedId !== null && saved.isPending) return <LoadingState />
  if (savedId !== null && (saved.isError || !saved.data))
    return <Problem title="This saved HTML isn't available" text={errorMessage(saved.error) || "It may have been deleted."} />
  if (!savedId && imageIds.length === 0) return <Problem title="No images picked" text="Select one or more images on the Images tab, then choose Generate code." />
  if (images.isPending && images.fetchStatus !== "idle") return <LoadingState />

  return <Builder key={savedId ?? imageIds.join(",")} saved={saved.data ?? null} images={images.data ?? []} />
}

function Builder({ saved, images: initialImages }: { saved: SavedHtml | null; images: EmbedderImage[] }) {
  const navigate = useNavigate()
  const client = useQueryClient()
  const canCreate = useCan(P.createHotlink)
  const canUpdate = useCan(P.updateHotlink)
  const kind = saved?.kind ?? "Web"
  const [images, setImages] = useState(initialImages)
  const [styles, setStyles] = useState<CardStyles>(() => withDefaults(saved?.styles))
  const [name, setName] = useState(saved?.name ?? "")
  const [subject, setSubject] = useState(saved?.subject ?? "")
  // Hand edits to the code: kept until a colour or the products change (then the cards are built again)
  const [edited, setEdited] = useState<string | null>(saved?.html ?? null)
  const [askName, setAskName] = useState(false)
  const [sending, setSending] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [savedAt, setSavedAt] = useState(saved?.updated_at ?? null)
  const rebuildable = kind === "Web" && images.length > 0
  usePageMeta({ title: saved ? saved.name : "Generate code", noindex: true })

  const generated = useMemo(() => (rebuildable ? buildWebCards(images, styles) : ""), [rebuildable, images, styles])
  const html = edited ?? generated

  // Unsaved work warns before leaving: for saved HTML, anything that differs from the last save;
  // for new cards, once colours, products or the code were changed (fresh cards are one click to rebuild)
  const [baseline, setBaseline] = useState({ html: saved?.html ?? "", name: saved?.name ?? "", subject: saved?.subject ?? "" })
  const [touched, setTouched] = useState(false)
  const dirty = saved ? html !== baseline.html || name !== baseline.name || subject !== baseline.subject : touched || edited !== null
  const leaving = useRef(false)
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [dirty])
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && !leaving.current && currentLocation.pathname !== nextLocation.pathname)

  const save = useAdminMutation(
    (title: string) =>
      saveHtml(
        {
          name: title.trim(),
          kind,
          html,
          subject: kind === "Email" ? subject.trim() : "",
          images: images.length ? images.map((i) => i.id) : (saved?.images ?? []),
          styles: rebuildable ? styles : (saved?.styles ?? {}),
        },
        saved?.id,
      ),
    {
      invalidate: [SAVED_KEY],
      onSuccess: (data) => {
        setAskName(false)
        setName(data.name)
        setSavedAt(data.updated_at)
        setBaseline({ html: data.html, name: data.name, subject: data.subject })
        client.setQueryData([...SAVED_KEY, "one", data.id], data)
        if (!saved) {
          leaving.current = true
          navigate(`/admin/embedder/saved/${data.id}`, { replace: true })
        }
      },
    },
  )
  // Refresh everything saved except this record, which is gone (refetching it would only 404)
  const remove = useAdminMutation(() => deleteSaved([saved?.id as number]), {
    onSuccess: () => {
      leaving.current = true
      void client.invalidateQueries({ queryKey: SAVED_KEY, predicate: (q) => !(q.queryKey[SAVED_KEY.length] === "one" && q.queryKey[SAVED_KEY.length + 1] === saved?.id) })
      navigate("/admin/embedder/saved")
    },
  })

  const setColour = (key: keyof CardStyles, value: string) => {
    setEdited(null)
    setTouched(true)
    setStyles((s) => ({ ...s, [key]: value }))
  }
  const canSave = saved ? canUpdate : canCreate

  return (
    <div className="space-y-5">
      <Link to={saved ? "/admin/embedder/saved" : "/admin/embedder"} className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> {saved ? "Saved HTML" : "Images"}
      </Link>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="truncate text-2xl sm:text-3xl">{saved ? name || saved.name : "Product cards"}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {saved
              ? `${kind === "Email" ? "Email" : "Website block"} · created ${dateFmt.format(parseApiDate(saved.created_at))}${saved.created_by ? ` by ${saved.created_by}` : ""}${savedAt && saved.updated_by ? ` · last saved ${dateFmt.format(parseApiDate(savedAt))}` : ""}`
              : `${images.length} product${images.length === 1 ? "" : "s"}: paste the code into any website or page builder.`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {saved && canSave && (
            <PermissionGate permission={P.deleteHotlink} fallback={null}>
              <Button variant="ghost" size="lg" className="text-error hover:text-error" onClick={() => setDeleting(true)}>
                <Trash2 data-icon="inline-start" /> Delete
              </Button>
            </PermissionGate>
          )}
          {kind === "Email" && canCreate && (
            <Button variant="outline" size="xl" onClick={() => setSending(true)}>
              <Mail data-icon="inline-start" /> Send
            </Button>
          )}
          {canSave && (
            <Button size="xl" disabled={save.isPending || !html.trim() || (saved !== null && !dirty)} onClick={() => (saved ? save.mutate(name || saved.name) : setAskName(true))}>
              {save.isPending ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <Save data-icon="inline-start" />}
              {saved ? (dirty ? "Save changes" : "Saved") : "Save HTML"}
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-2">
          {edited !== null && rebuildable && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-warning/10 px-3.5 py-2 text-xs text-warning-ink">
              <span>{saved ? "This is the saved code." : "You've edited the code."} Changing a colour or the products builds the cards again and replaces it.</span>
              {!saved && (
                <button type="button" className="font-semibold underline-offset-2 hover:underline" onClick={() => setEdited(null)}>
                  Undo code edits
                </button>
              )}
            </div>
          )}
          <HtmlWorkbench html={html} onChange={canSave ? setEdited : undefined} kind={kind} title={name || (saved?.name ?? "Product cards")} />
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          {saved && (
            <section className="space-y-3 rounded-2xl border bg-card p-4">
              <h2 className="text-sm font-bold">Details</h2>
              <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} maxLength={150} disabled={!canSave} />
              {kind === "Email" && <TextField label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={255} disabled={!canSave} />}
            </section>
          )}

          {rebuildable && (
            <section className="rounded-2xl border bg-card p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="inline-flex items-center gap-2 text-sm font-bold">
                  <Palette className="size-4 text-primary" aria-hidden /> Card colours
                </h2>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={!canSave}
                  onClick={() => {
                    setEdited(null)
                    setTouched(true)
                    setStyles(DEFAULT_CARD_STYLES)
                  }}
                >
                  <RotateCcw data-icon="inline-start" /> Reset
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
                {CARD_STYLE_FIELDS.map((field) => (
                  <ColourField key={field.key} label={field.label} value={styles[field.key]} disabled={!canSave} onChange={(v) => setColour(field.key, v)} />
                ))}
              </div>
            </section>
          )}

          {kind === "Web" && (
            <section className="rounded-2xl border bg-card p-4">
              <h2 className="mb-3 text-sm font-bold">Products ({images.length})</h2>
              {images.length === 0 ? (
                <p className="text-xs text-muted-foreground">The images this was made from were deleted, so only the code can be edited.</p>
              ) : (
                <ul className="space-y-2">
                  {images.map((image) => (
                    <li key={image.id} className="flex items-center gap-2.5">
                      <img src={image.image} alt="" className="size-10 shrink-0 rounded-lg bg-lavender object-contain" />
                      <span className="min-w-0 flex-1 truncate text-sm">{image.name || image.filename}</span>
                      {images.length > 1 && canSave && (
                        <button
                          type="button"
                          onClick={() => {
                            setEdited(null)
                            setTouched(true)
                            setImages((list) => list.filter((i) => i.id !== image.id))
                          }}
                          aria-label={`Leave out ${image.name ?? image.filename}`}
                          className="grid size-7 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                          <X className="size-3.5" aria-hidden />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </aside>
      </div>

      <NameDialog open={askName} onOpenChange={setAskName} pending={save.isPending} onSave={(title) => save.mutate(title)} suggestion={images.map((i) => i.name).filter(Boolean).slice(0, 2).join(", ")} />

      {kind === "Email" && (
        <SendEmailDialog open={sending} onOpenChange={setSending} saved={{ name: name || (saved?.name ?? "Email"), subject: subject || (saved?.subject ?? ""), html }} />
      )}

      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={`Delete “${saved?.name ?? ""}”?`}
        description="Only the saved copy is deleted: pages and emails already using this HTML keep working. This can't be undone."
        onConfirm={() => remove.mutateAsync(undefined)}
      />

      <ConfirmDialog
        open={blocker.state === "blocked"}
        onOpenChange={(o) => !o && blocker.state === "blocked" && blocker.reset()}
        title="Leave without saving?"
        description="Your changes to this HTML will be lost."
        confirmLabel="Leave"
        cancelLabel="Keep editing"
        onConfirm={async () => blocker.state === "blocked" && blocker.proceed()}
      />
    </div>
  )
}

/** A colour: the swatch opens the picker, the hex can be typed. */
function ColourField({ label, value, onChange, disabled }: { label: string; value: string; onChange: (v: string) => void; disabled?: boolean }) {
  // The typed hex follows the picker; a half-typed value stays until it's valid or the field loses focus
  const [text, setText] = useState(value)
  const [shown, setShown] = useState(value)
  if (shown !== value) {
    setShown(value)
    setText(value)
  }
  return (
    <label className="block min-w-0">
      <span className="mb-1 block truncate text-[11px] font-medium text-muted-foreground">{label}</span>
      <span className="flex h-9 items-center gap-1.5 rounded-lg border bg-card pr-1.5 pl-1 focus-within:border-primary focus-within:ring-3 focus-within:ring-primary/15">
        <input
          type="color"
          value={safeColor(value)}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          aria-label={`${label} colour`}
          className="size-7 shrink-0 cursor-pointer rounded-md border-0 bg-transparent p-0 disabled:cursor-not-allowed"
        />
        <input
          value={text}
          disabled={disabled}
          onChange={(e) => {
            setText(e.target.value)
            if (/^#[0-9a-f]{6}$/i.test(e.target.value)) onChange(e.target.value.toUpperCase())
          }}
          onBlur={() => setText(value)}
          spellCheck={false}
          aria-label={`${label} hex code`}
          className="w-full min-w-0 bg-transparent font-mono text-xs uppercase outline-none"
        />
      </span>
    </label>
  )
}

function NameDialog({
  open,
  onOpenChange,
  onSave,
  pending,
  suggestion,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSave: (name: string) => void
  pending: boolean
  suggestion: string
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {/* The content mounts on open, so the name starts from the suggestion each time */}
        <NameForm onCancel={() => onOpenChange(false)} onSave={onSave} pending={pending} suggestion={suggestion} />
      </DialogContent>
    </Dialog>
  )
}

function NameForm({ onCancel, onSave, pending, suggestion }: { onCancel: () => void; onSave: (name: string) => void; pending: boolean; suggestion: string }) {
  const [name, setName] = useState(suggestion ? `Cards: ${suggestion}` : "")
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (name.trim()) onSave(name)
      }}
      className="space-y-4"
    >
      <DialogHeader>
        <DialogTitle className="font-heading text-lg font-extrabold">Save HTML</DialogTitle>
        <DialogDescription>Find it later on the Saved HTML tab to preview, edit or copy it.</DialogDescription>
      </DialogHeader>
      <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} maxLength={150} autoFocus placeholder="Homepage GPU cards" />
      <DialogFooter>
        <Button type="button" variant="outline" size="lg" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" size="lg" disabled={!name.trim() || pending}>
          {pending && <Loader2 className="animate-spin" data-icon="inline-start" />} Save
        </Button>
      </DialogFooter>
    </form>
  )
}

function LoadingState() {
  return (
    <div className="grid min-h-[50vh] place-items-center text-muted-foreground">
      <Loader2 className="size-6 animate-spin" aria-label="Loading" />
    </div>
  )
}

function Problem({ title, text }: { title: string; text: string }) {
  return (
    <div className="mx-auto max-w-md py-20 text-center">
      <h1 className="text-xl">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{text}</p>
      <Button asChild size="lg" variant="outline" className="mt-6">
        <Link to="/admin/embedder">Back to the embedder</Link>
      </Button>
    </div>
  )
}
