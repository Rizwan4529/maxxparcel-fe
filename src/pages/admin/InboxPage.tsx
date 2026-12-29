import { useState } from "react"
import { useSearchParams } from "react-router-dom"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { ArrowLeft, Archive, ChevronLeft, ChevronRight, Inbox, Loader2, Mail, Pencil, Phone, Plus, RotateCcw, Search, Send, Tags, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { TextField } from "@/components/checkout/Fields"
import { AdminPageHeader } from "@/components/admin/AdminPage"
import { PickMark, SelectBar } from "@/components/admin/SelectBar"
import { ConfirmDialog } from "@/components/admin/ConfirmDialog"
import { DetailSheet } from "@/components/admin/DetailSheet"
import { StatusTabs } from "@/components/admin/StatusTabs"
import { PersonAvatar } from "@/components/admin/people/PeopleBits"
import { usePicking } from "@/hooks/admin/use-hold-to-select"
import { useTableParams } from "@/hooks/admin/use-table-params"
import { usePageMeta } from "@/hooks/use-page-meta"
import {
  INBOX_KEY,
  SUBJECTS_KEY,
  deleteMessage,
  deleteSubject,
  listMessages,
  listSubjects,
  replyToMessage,
  saveSubject,
  setMessageStatus,
  type ContactMessage,
  type ContactStatus,
  type ContactSubject,
} from "@/lib/admin/content"
import { G } from "@/lib/admin/guide-targets"
import { P } from "@/lib/admin/permissions"
import { runForEach, useAdminMutation } from "@/lib/admin/query"
import { formatCount, parseApiDate, timeAgo } from "@/lib/format"
import { useCan } from "@/stores/admin-auth"
import { cn } from "@/lib/utils"

const PAGE = 20
const selectClass = "h-10 rounded-xl border bg-card px-3 text-sm"
const dateTimeFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })

const VIEWS: { key: string; label: string }[] = [
  { key: "New", label: "New" },
  { key: "Replied", label: "Replied" },
  { key: "Closed", label: "Closed" },
  { key: "all", label: "All" },
]

const STATUS_TONE: Record<ContactStatus, string> = {
  New: "bg-primary/10 text-primary",
  Replied: "bg-success/12 text-success-ink",
  Closed: "bg-muted text-muted-foreground",
}

/** Customer messages: messages from the contact form. Reply by email from here, then close what needs nothing more. */
export default function InboxPage() {
  usePageMeta({ title: "Customer messages", noindex: true })
  const params = useTableParams({ defaultSort: "-created_at", defaultSize: 25 })
  const [subjectsOpen, setSubjectsOpen] = useState(false)
  const view = params.filters.status ?? "New"
  const page = params.page
  const [searchParams, setSearchParams] = useSearchParams()
  const openId = Number(searchParams.get("open")) || null

  const query = {
    limit: PAGE,
    offset: (page - 1) * PAGE,
    order_by: "created_at",
    order: "desc",
    ...(view !== "all" ? { status: view } : {}),
    ...(params.filters.subject ? { subject: params.filters.subject } : {}),
    ...(params.search ? { search: params.search } : {}),
  }
  const result = useQuery({ queryKey: [...INBOX_KEY, query], queryFn: ({ signal }) => listMessages(query, signal), placeholderData: keepPreviousData })
  const subjects = useQuery({ queryKey: SUBJECTS_KEY, queryFn: ({ signal }) => listSubjects(signal), staleTime: 60_000 })
  const canSubjects = useCan(P.readContactSubject)

  const rows = result.data?.data ?? []
  const count = result.data?.count ?? 0
  const pages = Math.max(1, Math.ceil(count / PAGE))
  const [selectedFallback, setSelectedFallback] = useState<ContactMessage | null>(null)
  const selected = rows.find((m) => m.id === openId) ?? (selectedFallback?.id === openId ? selectedFallback : null)

  const canReply = useCan(P.replyContact)
  const canDelete = useCan(P.deleteContact)
  const pick = usePicking(canReply || canDelete ? rows.map((m) => String(m.id)) : [])
  const picked = rows.filter((m) => pick.has(String(m.id)))
  const [deleting, setDeleting] = useState<ContactMessage[] | null>(null)
  const setStatus = useAdminMutation(
    ({ list, close }: { list: ContactMessage[]; close: boolean }) =>
      runForEach(
        list,
        (m) => setMessageStatus(m.id, close ? "Closed" : m.replies.length ? "Replied" : "New"),
        (n) => `${n} ${n === 1 ? "message" : "messages"} ${close ? "closed" : "reopened"}`,
      ),
    { invalidate: [INBOX_KEY] },
  )
  const remove = useAdminMutation((list: ContactMessage[]) => runForEach(list, (m) => deleteMessage(m.id), (n) => `${n} ${n === 1 ? "message" : "messages"} deleted`), { invalidate: [INBOX_KEY] })

  const open = (m: ContactMessage | null) => {
    setSelectedFallback(m)
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (m) next.set("open", String(m.id))
        else next.delete("open")
        return next
      },
      { replace: true },
    )
  }

  return (
    <>
      <AdminPageHeader
        title="Customer messages"
        description="Messages from the contact form. Your reply is emailed to the customer; they answer by email."
        actions={
          canSubjects ? (
            <Button size="xl" variant="outline" onClick={() => setSubjectsOpen(true)}>
              <Tags data-icon="inline-start" /> Subjects
            </Button>
          ) : null
        }
      />

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <StatusTabs label="Message status" tabs={VIEWS} value={view} onChange={(key) => params.setFilter("status", key === "New" ? null : key)} className="mb-0 max-sm:mb-0" />
        <div className="flex flex-col gap-2 sm:flex-row">
          <SearchBox value={params.search} onChange={params.setSearch} />
          <select value={params.filters.subject ?? ""} onChange={(e) => params.setFilter("subject", e.target.value || null)} aria-label="Subject" className={selectClass}>
            <option value="">Every subject</option>
            {subjects.data?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid min-h-[32rem] overflow-hidden rounded-2xl border bg-card shadow-soft lg:grid-cols-[22rem_minmax(0,1fr)]">
        <div className={cn("flex min-h-0 flex-col border-r", selected && "max-lg:hidden")}>
          {result.isPending ? (
            <div className="grid flex-1 place-items-center py-16">
              <Loader2 className="size-6 animate-spin text-muted-foreground" aria-label="Loading messages" />
            </div>
          ) : rows.length === 0 ? (
            <div className="grid flex-1 place-items-center px-6 py-16 text-center">
              <div>
                <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-secondary text-primary">
                  <Inbox className="size-6" aria-hidden />
                </span>
                <p className="mt-4 font-heading text-lg font-bold">{view === "New" && !params.search ? "All caught up" : "No messages here"}</p>
                <p className="mt-1 text-sm text-muted-foreground">{view === "New" && !params.search ? "New messages from the contact form show up here." : "Try another view or search."}</p>
              </div>
            </div>
          ) : (
            <ul className={cn("flex-1 divide-y overflow-y-auto", result.isFetching && "opacity-70")} aria-label="Messages" {...(canReply || canDelete ? pick.list : {})}>
              {rows.map((m) => (
                <li key={m.id} data-pick={m.id}>
                  <button
                    type="button"
                    onClick={() => open(m)}
                    data-guide={G.messageRow}
                    aria-current={m.id === openId ? "true" : undefined}
                    role={pick.picking ? "checkbox" : undefined}
                    aria-checked={pick.picking ? pick.has(String(m.id)) : undefined}
                    className={cn("flex w-full gap-3 px-4 py-3.5 text-left transition-colors hover:bg-muted/50", (pick.picking ? pick.has(String(m.id)) : m.id === openId) && "bg-primary/6 hover:bg-primary/8")}
                  >
                    {pick.picking ? <PickMark on={pick.has(String(m.id))} className="m-1.5" /> : <PersonAvatar name={m.full_name || m.email} size="sm" className="mt-0.5" />}
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className={cn("truncate text-sm", m.status === "New" ? "font-bold" : "font-medium")}>{m.full_name}</span>
                        <span className="shrink-0 text-xs text-muted-foreground">{timeAgo(parseApiDate(m.created_at))}</span>
                      </span>
                      <span className="block truncate text-xs font-semibold text-foreground/80">{m.subject?.name}</span>
                      <span className="line-clamp-1 text-xs text-muted-foreground">{m.message}</span>
                    </span>
                    {m.status === "New" && <span className="mt-2 size-2 shrink-0 rounded-full bg-primary" aria-label="New" />}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {pages > 1 && (
            <div className="flex items-center justify-between border-t px-4 py-2.5 text-xs text-muted-foreground">
              <span className="tabular-nums">
                {formatCount((page - 1) * PAGE + 1)}–{formatCount(Math.min(page * PAGE, count))} of {formatCount(count)}
              </span>
              <span className="flex gap-1">
                <Button variant="ghost" size="icon-sm" disabled={page <= 1} onClick={() => params.setPage(page - 1)} aria-label="Newer messages">
                  <ChevronLeft />
                </Button>
                <Button variant="ghost" size="icon-sm" disabled={page >= pages} onClick={() => params.setPage(page + 1)} aria-label="Older messages">
                  <ChevronRight />
                </Button>
              </span>
            </div>
          )}
        </div>

        <div className={cn("min-w-0", !selected && "max-lg:hidden")}>
          {selected ? (
            <Conversation key={selected.id} message={selected} onBack={() => open(null)} onChanged={(m) => setSelectedFallback(m)} onDeleted={() => open(null)} />
          ) : (
            <div className="grid h-full place-items-center px-6 py-16 text-center text-sm text-muted-foreground">
              <div>
                <Mail className="mx-auto mb-3 size-8 text-muted-foreground/50" aria-hidden />
                Pick a message to read and reply.
              </div>
            </div>
          )}
        </div>
      </div>

      {pick.picking && (
        <SelectBar count={pick.count} all={pick.all} onAll={pick.pickAll} onClear={pick.clear}>
          {canReply &&
            [true, false].map((close) => {
              const list = picked.filter((m) => (m.status === "Closed") !== close)
              return list.length > 0 ? (
                <Button key={String(close)} size="sm" variant="outline" disabled={setStatus.isPending} onClick={() => setStatus.mutate({ list, close }, { onSuccess: pick.clear })}>
                  {close ? <Archive data-icon="inline-start" /> : <RotateCcw data-icon="inline-start" />} {close ? "Close" : "Reopen"}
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
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={deleting && deleting.length > 1 ? `Delete ${deleting.length} messages?` : "Delete this message?"}
        description="They're removed with their replies. To keep them but clear them away, close them instead."
        onConfirm={async () => deleting && remove.mutateAsync(deleting)}
      />
      <SubjectsSheet open={subjectsOpen} onOpenChange={setSubjectsOpen} subjects={subjects.data ?? []} />
    </>
  )
}

function SearchBox({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [text, setText] = useState(value)
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault()
        onChange(text)
      }}
      className="relative sm:w-72"
    >
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <input
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          if (!e.target.value) onChange("")
        }}
        placeholder="Search name, email or message"
        aria-label="Search messages"
        className="h-10 w-full rounded-xl border bg-card pr-3 pl-9 text-sm"
      />
    </form>
  )
}

function Conversation({ message: m, onBack, onChanged, onDeleted }: { message: ContactMessage; onBack: () => void; onChanged: (m: ContactMessage) => void; onDeleted: () => void }) {
  const canReply = useCan(P.replyContact)
  const canDelete = useCan(P.deleteContact)
  const [text, setText] = useState("")
  const [deleting, setDeleting] = useState(false)
  const reply = useAdminMutation((body: string) => replyToMessage(m.id, body), {
    invalidate: [INBOX_KEY],
    onSuccess: (data) => {
      setText("")
      onChanged(data)
    },
  })
  const setStatus = useAdminMutation((status: ContactStatus) => setMessageStatus(m.id, status), {
    invalidate: [INBOX_KEY],
    onSuccess: (data) => onChanged(data),
  })
  const remove = useAdminMutation(() => deleteMessage(m.id), { invalidate: [INBOX_KEY], onSuccess: onDeleted })

  return (
    <article className="flex h-full flex-col" aria-label={`Message from ${m.full_name}`}>
      <header className="flex flex-wrap items-start gap-3 border-b px-5 py-4">
        <Button variant="ghost" size="icon-sm" className="-ml-2 lg:hidden" onClick={onBack} aria-label="Back to messages">
          <ArrowLeft />
        </Button>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2">
            <span className="font-heading text-lg font-bold">{m.subject?.name}</span>
            <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", STATUS_TONE[m.status])}>{m.status}</span>
          </p>
          <p className="mt-0.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <span className="font-medium text-foreground">{m.full_name}</span>
            <a href={`mailto:${m.email}`} className="inline-flex items-center gap-1 hover:text-primary">
              <Mail className="size-3.5" aria-hidden /> {m.email}
            </a>
            {m.mobile && (
              <a href={`tel:${m.mobile}`} className="inline-flex items-center gap-1 hover:text-primary">
                <Phone className="size-3.5" aria-hidden /> {m.mobile}
              </a>
            )}
          </p>
        </div>
        <div className="flex gap-1.5">
          {canReply &&
            (m.status === "Closed" ? (
              <Button variant="outline" size="sm" disabled={setStatus.isPending} onClick={() => setStatus.mutate(m.replies.length ? "Replied" : "New")}>
                <RotateCcw data-icon="inline-start" /> Reopen
              </Button>
            ) : (
              <Button variant="outline" size="sm" disabled={setStatus.isPending} onClick={() => setStatus.mutate("Closed")}>
                <Archive data-icon="inline-start" /> Close
              </Button>
            ))}
          {canDelete && (
            <Button variant="ghost" size="icon-sm" className="text-muted-foreground hover:text-error" onClick={() => setDeleting(true)} aria-label="Delete message">
              <Trash2 />
            </Button>
          )}
        </div>
      </header>

      <ol className="flex-1 space-y-4 overflow-y-auto bg-muted/25 px-5 py-5">
        <li className="max-w-[46rem]">
          <div className="rounded-2xl rounded-tl-md border bg-card px-4 py-3 text-sm leading-relaxed whitespace-pre-line shadow-soft">{m.message}</div>
          <p className="mt-1 text-xs text-muted-foreground">
            {m.full_name} · {dateTimeFmt.format(parseApiDate(m.created_at))}
          </p>
        </li>
        {m.replies.map((r) => (
          <li key={r.id} className="ml-auto max-w-[46rem] text-right">
            <div className="rounded-2xl rounded-tr-md bg-primary px-4 py-3 text-left text-sm leading-relaxed whitespace-pre-line text-primary-foreground">{r.message}</div>
            <p className="mt-1 text-xs text-muted-foreground">
              {r.created_by ?? "Staff"} · emailed {dateTimeFmt.format(parseApiDate(r.created_at))}
            </p>
          </li>
        ))}
      </ol>

      {canReply && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (text.trim()) reply.mutate(text.trim())
          }}
          className="border-t bg-card p-4"
        >
          <label htmlFor={`reply-${m.id}`} className="sr-only">
            Reply to {m.full_name}
          </label>
          <Textarea
            id={`reply-${m.id}`}
            data-guide={G.messageReply}
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={4}
            maxLength={5000}
            placeholder={`Reply to ${m.full_name.split(" ")[0] || "the customer"}…`}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && text.trim()) reply.mutate(text.trim())
            }}
          />
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">Sent from the store's email to {m.email}.<span className="max-lg:hidden"> Ctrl + Enter sends.</span></p>
            <Button type="submit" size="lg" data-guide={G.messageSend} disabled={!text.trim() || reply.isPending}>
              {reply.isPending ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <Send data-icon="inline-start" />}
              Send reply
            </Button>
          </div>
        </form>
      )}

      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title="Delete this message?"
        description="It's removed with its replies. To keep it but clear it away, close it instead."
        onConfirm={() => remove.mutateAsync(undefined)}
      />
    </article>
  )
}

function SubjectsSheet({ open, onOpenChange, subjects }: { open: boolean; onOpenChange: (o: boolean) => void; subjects: ContactSubject[] }) {
  const canCreate = useCan(P.createContactSubject)
  const canEdit = useCan(P.updateContactSubject)
  const canDelete = useCan(P.deleteContactSubject)
  const [editing, setEditing] = useState<ContactSubject | "new" | null>(null)
  const [deleting, setDeleting] = useState<ContactSubject | null>(null)
  const remove = useAdminMutation((id: number) => deleteSubject(id), { invalidate: [SUBJECTS_KEY] })

  return (
    <DetailSheet open={open} onOpenChange={onOpenChange} title="Contact subjects" description="What customers pick on the contact form. Each message is filed under one.">
      <ul className="divide-y rounded-2xl border">
        {subjects.map((s) =>
          editing !== "new" && editing?.id === s.id ? (
            <li key={s.id} className="p-4">
              <SubjectForm subject={s} onDone={() => setEditing(null)} />
            </li>
          ) : (
            <li key={s.id} className="flex items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{s.name}</span>
                {s.description && <span className="block truncate text-xs text-muted-foreground">{s.description}</span>}
              </span>
              {canEdit && (
                <Button variant="ghost" size="icon-sm" onClick={() => setEditing(s)} aria-label={`Edit ${s.name}`}>
                  <Pencil />
                </Button>
              )}
              {canDelete && (
                <Button variant="ghost" size="icon-sm" className="text-muted-foreground hover:text-error" onClick={() => setDeleting(s)} aria-label={`Delete ${s.name}`}>
                  <Trash2 />
                </Button>
              )}
            </li>
          ),
        )}
        {subjects.length === 0 && <li className="px-4 py-6 text-center text-sm text-muted-foreground">No subjects yet. The contact form needs at least one.</li>}
      </ul>
      {canCreate &&
        (editing === "new" ? (
          <div className="mt-4 rounded-2xl border p-4">
            <SubjectForm subject={null} onDone={() => setEditing(null)} />
          </div>
        ) : (
          <Button variant="outline" className="mt-4 w-full" size="lg" onClick={() => setEditing("new")}>
            <Plus data-icon="inline-start" /> Add a subject
          </Button>
        ))}
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={deleting ? `Delete “${deleting.name}”?` : ""}
        description="It disappears from the contact form. Subjects that messages are filed under can't be deleted."
        onConfirm={async () => deleting && remove.mutateAsync(deleting.id)}
      />
    </DetailSheet>
  )
}

function SubjectForm({ subject, onDone }: { subject: ContactSubject | null; onDone: () => void }) {
  const [name, setName] = useState(subject?.name ?? "")
  const [description, setDescription] = useState(subject?.description ?? "")
  const save = useAdminMutation(() => saveSubject(subject?.id ?? null, { name: name.trim(), description: description.trim() }), { invalidate: [SUBJECTS_KEY], onSuccess: onDone })
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (name.trim()) save.mutate(undefined)
      }}
      className="space-y-3"
    >
      <TextField label="Subject" value={name} onChange={(e) => setName(e.target.value)} maxLength={255} autoFocus placeholder="Order help" />
      <TextField label="Description" optional value={description} onChange={(e) => setDescription(e.target.value)} />
      <div className="flex justify-end gap-2 max-sm:action-row-end">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={!name.trim() || save.isPending}>
          {save.isPending && <Loader2 className="animate-spin" data-icon="inline-start" />}
          {subject ? "Save" : "Add subject"}
        </Button>
      </div>
    </form>
  )
}
