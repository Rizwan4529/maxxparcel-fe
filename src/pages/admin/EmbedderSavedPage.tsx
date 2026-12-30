import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { Copy, Eye, FileCode2, Mail, MonitorSmartphone, MoreHorizontal, Pencil, Trash2 } from "lucide-react"
import { toast } from "@/lib/toast"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ConfirmDialog } from "@/components/admin/ConfirmDialog"
import { DataTable } from "@/components/admin/DataTable"
import { CreatedRangeFilter, EmbedderTabs } from "@/components/admin/embedder/EmbedderTabs"
import { HtmlPreviewDialog } from "@/components/admin/embedder/HtmlWorkbench"
import { SendEmailDialog } from "@/components/admin/embedder/SendEmailDialog"
import { useTableParams } from "@/hooks/admin/use-table-params"
import { usePageMeta } from "@/hooks/use-page-meta"
import { SAVED_KEY, copyText, deleteSaved, listSaved, type SavedHtml } from "@/lib/admin/embedder"
import { P } from "@/lib/admin/permissions"
import { useAdminMutation } from "@/lib/admin/query"
import { adminColumnHelper } from "@/lib/admin/table"
import { parseApiDate } from "@/lib/format"
import { cn } from "@/lib/utils"
import { useCan } from "@/stores/admin-auth"

const dateFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })
const col = adminColumnHelper<SavedHtml>()

/** HTML made in the embedder and saved: preview it, edit it, copy it, email it again or delete it. */
export default function EmbedderSavedPage() {
  usePageMeta({ title: "Saved HTML", noindex: true })
  const navigate = useNavigate()
  const params = useTableParams({ defaultSort: "-created_at" })
  const canCreate = useCan(P.createHotlink)
  const canDelete = useCan(P.deleteHotlink)
  const [previewing, setPreviewing] = useState<SavedHtml | null>(null)
  const [sending, setSending] = useState<SavedHtml | null>(null)
  const [deleting, setDeleting] = useState<SavedHtml[] | null>(null)

  const result = useQuery({
    queryKey: [...SAVED_KEY, params.query],
    queryFn: ({ signal }) => listSaved(params.query, signal),
    placeholderData: keepPreviousData,
  })
  const remove = useAdminMutation((ids: number[]) => deleteSaved(ids), { invalidate: [SAVED_KEY] })
  const open = (row: SavedHtml) => navigate(`/admin/embedder/saved/${row.id}`)
  const copy = (row: SavedHtml) =>
    copyText(row.html).then(
      () => toast.success("HTML copied"),
      () => toast.error("Couldn't copy. Try again"),
    )

  const columns = [
    col.accessor("name", {
      header: "Name",
      meta: { label: "Name", alsoExport: [{ header: "Subject", value: (r) => r.subject }] },
      cell: ({ row }) => (
        <div className="max-w-80 min-w-48">
          <Link to={`/admin/embedder/saved/${row.original.id}`} onClick={(e) => e.stopPropagation()} className="font-medium leading-snug hover:text-primary">
            {row.original.name}
          </Link>
          {row.original.kind === "Email" && row.original.subject && <p className="mt-0.5 truncate text-xs text-muted-foreground">Subject: {row.original.subject}</p>}
        </div>
      ),
    }),
    col.accessor("kind", {
      header: "Type",
      meta: { label: "Type" },
      cell: ({ getValue }) => <KindPill kind={getValue()} />,
    }),
    col.accessor("images", {
      header: "Products",
      enableSorting: false,
      meta: { label: "Products", exportValue: (r) => r.images.length, className: "text-right" },
      cell: ({ getValue }) => <span className="tabular-nums text-muted-foreground">{getValue().length || "-"}</span>,
    }),
    col.accessor("created_at", {
      header: "Created",
      meta: { label: "Created", exportValue: (r) => r.created_at, alsoExport: [{ header: "Created by", value: (r) => r.created_by }] },
      cell: ({ row }) => (
        <div className="whitespace-nowrap">
          <p className="tabular-nums">{dateFmt.format(parseApiDate(row.original.created_at))}</p>
          {row.original.created_by && <p className="text-xs text-muted-foreground">{row.original.created_by}</p>}
        </div>
      ),
    }),
    col.accessor("updated_at", {
      header: "Last edited",
      meta: { label: "Last edited", exportValue: (r) => r.updated_at, alsoExport: [{ header: "Edited by", value: (r) => r.updated_by }] },
      cell: ({ row }) =>
        row.original.updated_by ? (
          <div className="whitespace-nowrap">
            <p className="tabular-nums">{dateFmt.format(parseApiDate(row.original.updated_at))}</p>
            <p className="text-xs text-muted-foreground">{row.original.updated_by}</p>
          </div>
        ) : (
          <span className="text-muted-foreground">Not edited</span>
        ),
    }),
    col.display({
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      enableHiding: false,
      meta: { noExport: true, className: "w-12 text-right" },
      cell: ({ row }) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${row.original.name}`} onClick={(e) => e.stopPropagation()}>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
            <DropdownMenuItem onSelect={() => setPreviewing(row.original)}>
              <Eye aria-hidden /> Preview
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => open(row.original)}>
              <Pencil aria-hidden /> Edit
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => copy(row.original)}>
              <Copy aria-hidden /> Copy HTML
            </DropdownMenuItem>
            {canCreate && row.original.kind === "Email" && (
              <DropdownMenuItem onSelect={() => setSending(row.original)}>
                <Mail aria-hidden /> Send
              </DropdownMenuItem>
            )}
            {canDelete && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={() => setDeleting([row.original])}>
                  <Trash2 aria-hidden /> Delete
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    }),
  ]

  const filtered = Boolean(params.search || params.filters.kind || params.filters.created_from || params.filters.created_to)

  return (
    <>
      <EmbedderTabs description="HTML you saved from the embedder: product cards for websites and emails. Open one to preview, edit, copy or send it again." />
      <DataTable
        id="embedder-saved"
        columns={columns}
        rows={result.data?.data}
        count={result.data?.count ?? 0}
        loading={result.isPending}
        fetching={result.isFetching}
        error={result.error}
        onRetry={() => void result.refetch()}
        params={params}
        getRowId={(r) => String(r.id)}
        searchPlaceholder="Search names and subjects"
        onRowClick={open}
        exportRows={async () => (await listSaved({ ...params.query, limit: 1000, offset: 0 })).data}
        filters={
          <>
            <select
              value={params.filters.kind ?? ""}
              onChange={(e) => params.setFilter("kind", e.target.value || null)}
              aria-label="Type"
              className="h-10 rounded-xl border bg-card px-3 text-sm"
            >
              <option value="">All types</option>
              <option value="Web">Website blocks</option>
              <option value="Email">Emails</option>
            </select>
            <CreatedRangeFilter params={params} />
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
        empty={{
          icon: <FileCode2 className="size-6" aria-hidden />,
          title: filtered ? "Nothing matches" : "Nothing saved yet",
          text: filtered
            ? "Try another date, type or search."
            : "Select images on the Images tab and choose Generate code or Send email, then save the HTML to find it here.",
          action: filtered ? undefined : (
            <Button size="lg" variant="outline" asChild>
              <Link to="/admin/embedder">Go to images</Link>
            </Button>
          ),
        }}
      />

      {previewing && (
        <HtmlPreviewDialog open onOpenChange={(o) => !o && setPreviewing(null)} title={previewing.name} html={previewing.html} kind={previewing.kind} />
      )}

      <SendEmailDialog
        open={sending !== null}
        onOpenChange={(o) => !o && setSending(null)}
        saved={sending ? { name: sending.name, subject: sending.subject, html: sending.html } : undefined}
      />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={deleting && deleting.length > 1 ? `Delete ${deleting.length} saved HTML?` : `Delete “${deleting?.[0]?.name ?? ""}”?`}
        description="Only the saved copy is deleted: pages and emails already using this HTML keep working. This can't be undone."
        onConfirm={() => remove.mutateAsync(deleting?.map((r) => r.id) ?? [])}
      />
    </>
  )
}

function KindPill({ kind }: { kind: SavedHtml["kind"] }) {
  const Icon = kind === "Email" ? Mail : MonitorSmartphone
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
        kind === "Email" ? "bg-info/12 text-info-ink" : "bg-primary/10 text-brand-deep",
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      {kind === "Email" ? "Email" : "Website block"}
    </span>
  )
}
