import { useState } from "react"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { useForm, useWatch, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Loader2, MoreHorizontal, Pencil, Plus, Tags, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { TextField } from "@/components/checkout/Fields"
import { AdminPageHeader } from "@/components/admin/AdminPage"
import { ConfirmDialog } from "@/components/admin/ConfirmDialog"
import { DataTable } from "@/components/admin/DataTable"
import { DetailSheet } from "@/components/admin/DetailSheet"
import { PermissionGate } from "@/components/admin/PermissionGate"
import { useTableParams } from "@/hooks/admin/use-table-params"
import { usePageMeta } from "@/hooks/use-page-meta"
import { adminRequest } from "@/lib/admin/api"
import { P } from "@/lib/admin/permissions"
import { useAdminMutation } from "@/lib/admin/query"
import { adminColumnHelper } from "@/lib/admin/table"
import { parseApiDate } from "@/lib/format"
import { useCan } from "@/stores/admin-auth"
import { cn } from "@/lib/utils"

type Tag = { id: number; name: string; color_code: string; status: "Active" | "Inactive"; created_at: string }

const KEY = ["admin", "tags"]
const dateFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" })

const listTags = (query: Record<string, string | number>, signal?: AbortSignal) => adminRequest<Tag[]>("misc/v1/tag/", { query, signal })

const col = adminColumnHelper<Tag>()

/** Tags: short labels with a colour, shown on products and used in campaign product pickers. */
export default function TagsPage() {
  usePageMeta({ title: "Tags", noindex: true })
  const params = useTableParams({ defaultSort: "-created_at" })
  const canEdit = useCan(P.updateTag)
  const canDelete = useCan(P.deleteTag)
  const [editing, setEditing] = useState<Tag | "new" | null>(null)
  const [deleting, setDeleting] = useState<Tag[] | null>(null)

  const result = useQuery({
    queryKey: [...KEY, params.query],
    queryFn: ({ signal }) => listTags(params.query, signal),
    placeholderData: keepPreviousData,
  })

  const setStatus = useAdminMutation(
    ({ ids, status }: { ids: number[]; status: Tag["status"] }) =>
      Promise.all(ids.map((id) => adminRequest("misc/v1/tag/", { method: "PATCH", query: { id }, body: { status } }))).then((all) => all[all.length - 1]),
    { invalidate: [KEY] },
  )
  const remove = useAdminMutation((ids: number[]) => adminRequest("misc/v1/tag/", { method: "DELETE", query: { id: ids.length === 1 ? ids[0] : JSON.stringify(ids) } }), {
    invalidate: [KEY],
  })

  const columns = [
    col.accessor("name", {
      header: "Tag",
      meta: { label: "Tag" },
      cell: ({ row }) => (
        <span className="inline-flex items-center gap-2.5 font-medium">
          <span className="size-3 shrink-0 rounded-full ring-1 ring-black/10" style={{ backgroundColor: row.original.color_code }} aria-hidden />
          {row.original.name}
        </span>
      ),
    }),
    col.accessor("color_code", {
      header: "Colour",
      enableSorting: false,
      meta: { label: "Colour" },
      cell: ({ getValue }) => <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{getValue()}</code>,
    }),
    col.accessor("status", {
      header: "Status",
      meta: { label: "Status" },
      cell: ({ getValue }) => <StatusPill status={getValue()} />,
    }),
    col.accessor("created_at", {
      header: "Added",
      meta: { label: "Added", exportValue: (t) => t.created_at },
      cell: ({ getValue }) => <span className="text-muted-foreground tabular-nums">{dateFmt.format(parseApiDate(getValue()))}</span>,
    }),
    col.display({
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      enableHiding: false,
      meta: { noExport: true, className: "w-12 text-right" },
      cell: ({ row }) =>
        canEdit || canDelete ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${row.original.name}`} onClick={(e) => e.stopPropagation()}>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
              {canEdit && (
                <DropdownMenuItem onSelect={() => setEditing(row.original)}>
                  <Pencil aria-hidden /> Edit
                </DropdownMenuItem>
              )}
              {canEdit && (
                <DropdownMenuItem
                  onSelect={() => setStatus.mutate({ ids: [row.original.id], status: row.original.status === "Active" ? "Inactive" : "Active" })}
                >
                  {row.original.status === "Active" ? "Deactivate" : "Activate"}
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
        ) : null,
    }),
  ]

  return (
    <>
      <AdminPageHeader
        title="Tags"
        description="Short coloured labels for products. Only active tags show on the store."
        actions={
          <PermissionGate permission={P.createTag} fallback={null}>
            <Button size="xl" onClick={() => setEditing("new")}>
              <Plus data-icon="inline-start" /> New tag
            </Button>
          </PermissionGate>
        }
      />
      <DataTable
        id="tags"
        columns={columns}
        rows={result.data?.data}
        count={result.data?.count ?? 0}
        loading={result.isPending}
        fetching={result.isFetching}
        error={result.error}
        onRetry={() => void result.refetch()}
        params={params}
        getRowId={(t) => String(t.id)}
        searchPlaceholder="Search tags"
        onRowClick={canEdit ? (t) => setEditing(t) : undefined}
        exportRows={async () => (await listTags({ ...params.query, limit: 1000, offset: 0 })).data}
        filters={
          <select
            value={params.filters.status ?? ""}
            onChange={(e) => params.setFilter("status", e.target.value || null)}
            aria-label="Status"
            className="h-10 rounded-xl border bg-card px-3 text-sm"
          >
            <option value="">All statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
        }
        bulkActions={
          canEdit || canDelete
            ? (selected, clear) => (
                <>
                  {canEdit && (
                    <>
                      <Button size="sm" variant="outline" className="bg-card" onClick={() => setStatus.mutate({ ids: selected.map((t) => t.id), status: "Active" }, { onSuccess: clear })}>
                        Activate
                      </Button>
                      <Button size="sm" variant="outline" className="bg-card" onClick={() => setStatus.mutate({ ids: selected.map((t) => t.id), status: "Inactive" }, { onSuccess: clear })}>
                        Deactivate
                      </Button>
                    </>
                  )}
                  {canDelete && (
                    <Button size="sm" variant="outline" className="bg-card text-error hover:text-error" onClick={() => setDeleting(selected)}>
                      <Trash2 data-icon="inline-start" /> Delete
                    </Button>
                  )}
                </>
              )
            : undefined
        }
        empty={{
          icon: <Tags className="size-6" aria-hidden />,
          title: "No tags yet",
          text: "Tags like “New” or “Limited” help shoppers spot products at a glance.",
          action: (
            <PermissionGate permission={P.createTag} fallback={null}>
              <Button size="lg" onClick={() => setEditing("new")}>
                <Plus data-icon="inline-start" /> New tag
              </Button>
            </PermissionGate>
          ),
        }}
      />

      <TagSheet tag={editing} onClose={() => setEditing(null)} />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={deleting && deleting.length > 1 ? `Delete ${deleting.length} tags?` : `Delete “${deleting?.[0]?.name ?? ""}”?`}
        description="Products lose these tags. This can't be undone."
        onConfirm={() => remove.mutateAsync(deleting?.map((t) => t.id) ?? [])}
      />
    </>
  )
}

function StatusPill({ status }: { status: Tag["status"] }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold",
        status === "Active" ? "bg-success/12 text-success-ink" : "bg-muted text-muted-foreground",
      )}
    >
      <span className={cn("size-1.5 rounded-full", status === "Active" ? "bg-success" : "bg-muted-foreground/60")} aria-hidden />
      {status}
    </span>
  )
}

const SWATCHES = ["#7C3AED", "#EC4899", "#2B7DE9", "#12A150", "#D98A00", "#D92D3A", "#0B1020", "#A78BFA"]

const schema = z.object({
  name: z.string().trim().min(1, "Give the tag a name.").max(100, "Keep it under 100 characters."),
  color_code: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a colour like #7C3AED."),
  active: z.boolean(),
})
type Values = z.infer<typeof schema>

function TagSheet({ tag, onClose }: { tag: Tag | "new" | null; onClose: () => void }) {
  const editing = tag !== null && tag !== "new" ? tag : null
  return (
    <DetailSheet open={tag !== null} onOpenChange={(o) => !o && onClose()} title={editing ? "Edit tag" : "New tag"} description={editing ? editing.name : "It shows on products it's added to."}>
      {tag !== null && <TagForm key={editing?.id ?? "new"} tag={editing} onDone={onClose} />}
    </DetailSheet>
  )
}

function TagForm({ tag, onDone }: { tag: Tag | null; onDone: () => void }) {
  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: tag?.name ?? "", color_code: tag?.color_code ?? SWATCHES[0], active: tag ? tag.status === "Active" : true },
  })
  const save = useAdminMutation(
    (v: Values) => {
      const body = { name: v.name, color_code: v.color_code.toUpperCase(), status: v.active ? "Active" : "Inactive" }
      return tag ? adminRequest("misc/v1/tag/", { method: "PATCH", query: { id: tag.id }, body }) : adminRequest("misc/v1/tag/", { method: "POST", body })
    },
    { invalidate: [KEY], onSuccess: onDone },
  )
  const color = useWatch({ control, name: "color_code" })
  const name = useWatch({ control, name: "name" })

  return (
    <form onSubmit={handleSubmit((v) => save.mutate(v))} noValidate className="space-y-5">
      <TextField label="Name" {...register("name")} error={errors.name?.message} placeholder="Limited edition" />
      <div className="space-y-2">
        <p className="text-sm font-medium text-foreground/85">Colour</p>
        <div className="flex flex-wrap items-center gap-2">
          {SWATCHES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setValue("color_code", s, { shouldValidate: true })}
              aria-label={`Use ${s}`}
              aria-pressed={color?.toUpperCase() === s}
              className={cn("size-8 rounded-full ring-offset-2 ring-offset-card transition-shadow", color?.toUpperCase() === s ? "ring-2 ring-primary" : "ring-1 ring-black/10")}
              style={{ backgroundColor: s }}
            />
          ))}
          <label className="ml-1 inline-flex items-center gap-2 text-sm text-muted-foreground">
            <input type="color" value={/^#[0-9a-f]{6}$/i.test(color ?? "") ? color : "#7C3AED"} onChange={(e) => setValue("color_code", e.target.value.toUpperCase(), { shouldValidate: true })} className="size-8 cursor-pointer rounded-full border-0 bg-transparent p-0" aria-label="Pick any colour" />
            Custom
          </label>
        </div>
        <div className="pt-2">
          <TextField label="Hex code" {...register("color_code")} error={errors.color_code?.message} className="max-w-40 font-mono" />
        </div>
      </div>
      <Controller
        control={control}
        name="active"
        render={({ field }) => (
          <label className="flex items-center justify-between gap-4 rounded-2xl border p-4">
            <span>
              <span className="block text-sm font-semibold">Active</span>
              <span className="block text-xs text-muted-foreground">Inactive tags stay on products but don't show on the store.</span>
            </span>
            <Switch checked={field.value} onCheckedChange={field.onChange} />
          </label>
        )}
      />
      <div className="rounded-2xl bg-muted/50 p-4">
        <p className="mb-2 text-xs font-semibold text-muted-foreground">Preview</p>
        <span className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold text-white" style={{ backgroundColor: /^#[0-9a-f]{6}$/i.test(color ?? "") ? color : "#7C3AED" }}>
          {name?.trim() || "Tag name"}
        </span>
      </div>
      <div className="flex justify-end gap-2 max-sm:action-row-end pt-2">
        <Button type="button" variant="outline" size="xl" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" size="xl" disabled={save.isPending}>
          {save.isPending && <Loader2 className="animate-spin" data-icon="inline-start" />}
          {tag ? "Save changes" : "Create tag"}
        </Button>
      </div>
    </form>
  )
}
