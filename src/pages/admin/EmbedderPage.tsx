import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { CloudUpload, CodeXml, Copy, ImageIcon, Link2, Mail, MoreHorizontal, Pencil, Trash2 } from "lucide-react"
import { toast } from "@/lib/toast"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ConfirmDialog } from "@/components/admin/ConfirmDialog"
import { DataTable } from "@/components/admin/DataTable"
import { PermissionGate } from "@/components/admin/PermissionGate"
import { CreatedRangeFilter, EmbedderTabs } from "@/components/admin/embedder/EmbedderTabs"
import { ImageSheet } from "@/components/admin/embedder/ImageSheet"
import { SendEmailDialog } from "@/components/admin/embedder/SendEmailDialog"
import { useTableParams } from "@/hooks/admin/use-table-params"
import { usePageMeta } from "@/hooks/use-page-meta"
import { IMAGES_KEY, copyText, deleteImages, formatEmbedPrice, listImages, type EmbedderImage } from "@/lib/admin/embedder"
import { P } from "@/lib/admin/permissions"
import { useAdminMutation } from "@/lib/admin/query"
import { adminColumnHelper } from "@/lib/admin/table"
import { parseApiDate } from "@/lib/format"
import { useCan } from "@/stores/admin-auth"

const dateFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })
const col = adminColumnHelper<EmbedderImage>()

const copy = (text: string, what: string) =>
  copyText(text).then(
    () => toast.success(`${what} copied`),
    () => toast.error("Couldn't copy. Try again"),
  )

/**
 * The embedder's images: product photos hosted on our server with a name, price, tag and description. Their code
 * goes into emails and other websites; several together become product cards (Generate code) or an email.
 */
export default function EmbedderPage() {
  usePageMeta({ title: "Embedder", noindex: true })
  const navigate = useNavigate()
  const params = useTableParams({ defaultSort: "-created_at" })
  const canCreate = useCan(P.createHotlink)
  const canEdit = useCan(P.updateHotlink)
  const canDelete = useCan(P.deleteHotlink)
  const [editing, setEditing] = useState<EmbedderImage | "new" | null>(null)
  const [deleting, setDeleting] = useState<EmbedderImage[] | null>(null)
  const [previewing, setPreviewing] = useState<EmbedderImage | null>(null)
  const [emailing, setEmailing] = useState<EmbedderImage[] | null>(null)

  const result = useQuery({
    queryKey: [...IMAGES_KEY, params.query],
    queryFn: ({ signal }) => listImages(params.query, signal),
    placeholderData: keepPreviousData,
  })
  const remove = useAdminMutation((ids: number[]) => deleteImages(ids), { invalidate: [IMAGES_KEY] })

  const generate = (rows: EmbedderImage[]) => navigate(`/admin/embedder/build?images=${rows.map((r) => r.id).join(",")}`)

  const columns = [
    col.accessor("image", {
      header: "Preview",
      enableSorting: false,
      meta: { label: "Preview", exportValue: (r) => r.image, className: "w-24" },
      cell: ({ row }) => (
        <button
          type="button"
          onClick={(e) => (e.stopPropagation(), setPreviewing(row.original))}
          className="grid size-16 place-items-center overflow-hidden rounded-xl bg-lavender ring-1 ring-black/5 transition hover:ring-primary/40"
          aria-label={`Preview ${row.original.name ?? row.original.filename}`}
        >
          <img src={row.original.image} alt="" loading="lazy" className="size-full object-contain" />
        </button>
      ),
    }),
    col.accessor("name", {
      header: "Name",
      meta: { label: "Name", alsoExport: [{ header: "File name", value: (r) => r.filename }] },
      cell: ({ row }) => (
        <div className="max-w-64 min-w-40">
          <p className="font-medium leading-snug">{row.original.name || "Untitled"}</p>
          <p className="mt-0.5 truncate text-xs text-muted-foreground" title={row.original.filename}>
            {row.original.filename}
          </p>
        </div>
      ),
    }),
    col.accessor("price", {
      header: "Price",
      meta: { label: "Price", className: "text-right" },
      cell: ({ getValue }) => <span className="font-semibold tabular-nums">{formatEmbedPrice(getValue())}</span>,
    }),
    col.accessor("tag", {
      header: "Tag",
      meta: { label: "Tag" },
      cell: ({ getValue }) =>
        getValue() ? <span className="inline-flex rounded-full bg-brand-accent/12 px-2.5 whitespace-nowrap py-0.5 text-xs font-semibold text-brand-accent-ink">{getValue()}</span> : <span className="text-muted-foreground">-</span>,
    }),
    col.accessor("description", {
      header: "Description",
      enableSorting: false,
      meta: { label: "Description" },
      cell: ({ getValue }) => <p className="line-clamp-2 max-w-72 min-w-48 text-sm text-muted-foreground">{getValue() || "-"}</p>,
    }),
    col.accessor("file_size", {
      header: "Size",
      enableSorting: false,
      meta: { label: "File size" },
      cell: ({ getValue }) => <span className="whitespace-nowrap tabular-nums text-muted-foreground">{getValue()}</span>,
    }),
    col.accessor("dimensions", {
      header: "Dimensions",
      enableSorting: false,
      meta: { label: "Dimensions" },
      cell: ({ getValue }) => <span className="whitespace-nowrap tabular-nums text-muted-foreground">{getValue()}</span>,
    }),
    col.accessor("created_at", {
      header: "Uploaded",
      meta: { label: "Uploaded", exportValue: (r) => r.created_at, alsoExport: [{ header: "Uploaded by", value: (r) => r.created_by }] },
      cell: ({ row }) => (
        <div className="whitespace-nowrap">
          <p className="tabular-nums">{dateFmt.format(parseApiDate(row.original.created_at))}</p>
          {row.original.created_by && <p className="text-xs text-muted-foreground">{row.original.created_by}</p>}
        </div>
      ),
    }),
    col.accessor("html_code", {
      header: "HTML code",
      enableSorting: false,
      meta: { label: "HTML code" },
      cell: ({ getValue }) => (
        <button
          type="button"
          onClick={(e) => (e.stopPropagation(), copy(getValue() ?? "", "HTML code"))}
          className="group flex max-w-64 items-center gap-2 rounded-lg bg-muted/60 px-2.5 py-1.5 text-left hover:bg-muted"
          title="Copy"
        >
          <code className="truncate font-mono text-[11px] text-muted-foreground">{getValue()}</code>
          <Copy className="size-3.5 shrink-0 text-muted-foreground group-hover:text-foreground" aria-hidden />
        </button>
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
            <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${row.original.name ?? row.original.filename}`} onClick={(e) => e.stopPropagation()}>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
            <DropdownMenuItem onSelect={() => copy(row.original.html_code ?? "", "HTML code")}>
              <Copy aria-hidden /> Copy HTML code
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => copy(row.original.image, "Image link")}>
              <Link2 aria-hidden /> Copy image link
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => generate([row.original])}>
              <CodeXml aria-hidden /> Generate code
            </DropdownMenuItem>
            {canCreate && (
              <DropdownMenuItem onSelect={() => setEmailing([row.original])}>
                <Mail aria-hidden /> Send email
              </DropdownMenuItem>
            )}
            {canEdit && (
              <DropdownMenuItem onSelect={() => setEditing(row.original)}>
                <Pencil aria-hidden /> Edit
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

  return (
    <>
      <EmbedderTabs
        description="Product images hosted on our server, with ready-to-paste code for emails and other websites. Select several to build product cards or email them."
        actions={
          <PermissionGate permission={P.createHotlink} fallback={null}>
            <Button size="xl" onClick={() => setEditing("new")}>
              <CloudUpload data-icon="inline-start" /> Upload image
            </Button>
          </PermissionGate>
        }
      />
      <DataTable
        id="embedder-images"
        columns={columns}
        rows={result.data?.data}
        count={result.data?.count ?? 0}
        loading={result.isPending}
        fetching={result.isFetching}
        error={result.error}
        onRetry={() => void result.refetch()}
        params={params}
        getRowId={(r) => String(r.id)}
        searchPlaceholder="Search name, tag, file or size"
        onRowClick={canEdit ? (r) => setEditing(r) : (r) => setPreviewing(r)}
        exportRows={async () => (await listImages({ ...params.query, limit: 1000, offset: 0 })).data}
        filters={<CreatedRangeFilter params={params} />}
        bulkActions={(selected) => (
          <>
            <Button size="sm" variant="outline" className="bg-card" onClick={() => generate(selected)}>
              <CodeXml data-icon="inline-start" /> Generate code
            </Button>
            {canCreate && (
              <Button size="sm" variant="outline" className="bg-card" onClick={() => setEmailing(selected)}>
                <Mail data-icon="inline-start" /> Send email
              </Button>
            )}
            {canDelete && (
              <Button size="sm" variant="outline" className="bg-card text-error hover:text-error" onClick={() => setDeleting(selected)}>
                <Trash2 data-icon="inline-start" /> Delete
              </Button>
            )}
          </>
        )}
        empty={{
          icon: <ImageIcon className="size-6" aria-hidden />,
          title: params.search || params.filters.created_from || params.filters.created_to ? "No images match" : "No images yet",
          text: "Upload a product photo (JPG, PNG, WebP, GIF or HEIC) to get code you can paste into emails and other websites.",
          action: (
            <PermissionGate permission={P.createHotlink} fallback={null}>
              <Button size="lg" onClick={() => setEditing("new")}>
                <CloudUpload data-icon="inline-start" /> Upload image
              </Button>
            </PermissionGate>
          ),
        }}
      />

      <ImageSheet image={editing} onClose={() => setEditing(null)} />

      <SendEmailDialog open={emailing !== null} onOpenChange={(o) => !o && setEmailing(null)} images={emailing ?? []} />

      <Dialog open={previewing !== null} onOpenChange={(o) => !o && setPreviewing(null)}>
        <DialogContent className="w-full sm:max-w-3xl">
          <DialogTitle className="pr-8 font-heading text-lg font-extrabold">{previewing?.name || previewing?.filename}</DialogTitle>
          <DialogDescription className="-mt-2 text-xs">
            {previewing ? `${previewing.dimensions} · ${previewing.file_size} · ${formatEmbedPrice(previewing.price)}` : ""}
          </DialogDescription>
          {previewing && (
            <>
              <div className="grid place-items-center rounded-xl bg-lavender p-4">
                <img src={previewing.image} alt={previewing.name ?? ""} className="max-h-[60vh] max-w-full object-contain" />
              </div>
              <div className="flex flex-wrap justify-end gap-2 max-sm:action-row-end">
                <Button variant="outline" size="lg" onClick={() => copy(previewing.image, "Image link")}>
                  <Link2 data-icon="inline-start" /> Copy image link
                </Button>
                <Button size="lg" onClick={() => copy(previewing.html_code ?? "", "HTML code")}>
                  <Copy data-icon="inline-start" /> Copy HTML code
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={deleting && deleting.length > 1 ? `Delete ${deleting.length} images?` : `Delete “${deleting?.[0]?.name || deleting?.[0]?.filename || ""}”?`}
        description="The image is removed from our server, so emails and pages already using its code will show a broken image. This can't be undone."
        onConfirm={() => remove.mutateAsync(deleting?.map((r) => r.id) ?? [])}
      />
    </>
  )
}
