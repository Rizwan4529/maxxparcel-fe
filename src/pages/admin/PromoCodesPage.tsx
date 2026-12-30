import { useState } from "react"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { Controller, useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Copy, Loader2, MoreHorizontal, Pencil, Plus, TicketPercent, Trash2 } from "lucide-react"
import { toast } from "@/lib/toast"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { TextField } from "@/components/checkout/Fields"
import { AdminPageHeader } from "@/components/admin/AdminPage"
import { ConfirmDialog } from "@/components/admin/ConfirmDialog"
import { DataTable } from "@/components/admin/DataTable"
import { DetailSheet } from "@/components/admin/DetailSheet"
import { PermissionGate } from "@/components/admin/PermissionGate"
import { useNow } from "@/hooks/admin/use-now"
import { useTableParams } from "@/hooks/admin/use-table-params"
import { usePageMeta } from "@/hooks/use-page-meta"
import { PROMOS_KEY, deletePromos, listPromos, savePromo, type PromoCode } from "@/lib/admin/orders"
import { G } from "@/lib/admin/guide-targets"
import { P } from "@/lib/admin/permissions"
import { useAdminMutation } from "@/lib/admin/query"
import { adminColumnHelper } from "@/lib/admin/table"
import { formatPrice, parseApiDate } from "@/lib/format"
import { useCan } from "@/stores/admin-auth"
import { cn } from "@/lib/utils"

const col = adminColumnHelper<PromoCode>()
const dateFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" })
const fmtDate = (v: string | null) => (v ? dateFmt.format(parseApiDate(v)) : "")

type PromoState = "Live" | "Scheduled" | "Ended" | "Used up" | "Off"
const STATE_TONES: Record<PromoState, string> = {
  Live: "bg-success/12 text-success-ink",
  Scheduled: "bg-info/10 text-info-ink",
  Ended: "bg-muted text-muted-foreground",
  "Used up": "bg-warning/12 text-warning-ink",
  Off: "bg-muted text-muted-foreground",
}

function promoState(p: PromoCode, now: number): PromoState {
  if (!p.is_active) return "Off"
  if (p.ends_at && parseApiDate(p.ends_at).getTime() <= now) return "Ended"
  if (p.max_uses !== null && p.used_count >= p.max_uses) return "Used up"
  if (p.starts_at && parseApiDate(p.starts_at).getTime() > now) return "Scheduled"
  return "Live"
}

/** Discount codes: percent-off codes for checkout, with dates, a minimum order and a usage limit. */
export default function PromoCodesPage() {
  usePageMeta({ title: "Discount codes", noindex: true })
  const params = useTableParams({ defaultSort: "-created_at" })
  const now = useNow(60_000)
  const canEdit = useCan(P.updatePromo)
  const canDelete = useCan(P.deletePromo)
  const [editing, setEditing] = useState<PromoCode | "new" | null>(null)
  const [deleting, setDeleting] = useState<PromoCode[] | null>(null)

  const result = useQuery({ queryKey: [...PROMOS_KEY, params.query], queryFn: ({ signal }) => listPromos(params.query, signal), placeholderData: keepPreviousData })
  const toggle = useAdminMutation(({ id, on }: { id: number; on: boolean }) => savePromo(id, { is_active: on }), { invalidate: [PROMOS_KEY] })
  const remove = useAdminMutation((ids: number[]) => deletePromos(ids), { invalidate: [PROMOS_KEY] })

  const copy = (code: string) =>
    navigator.clipboard.writeText(code).then(
      () => toast.success(`${code} copied`),
      () => toast.error("Couldn't copy the code"),
    )

  const rowMenu = (p: PromoCode) =>
    canEdit || canDelete ? (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${p.code}`} onClick={(e) => e.stopPropagation()}>
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
          {canEdit && (
            <>
              <DropdownMenuItem onSelect={() => setEditing(p)}>
                <Pencil aria-hidden /> Edit
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => toggle.mutate({ id: p.id, on: !p.is_active })}>
                {p.is_active ? "Turn off" : "Turn on"}
              </DropdownMenuItem>
            </>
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
    ) : null

  const columns = [
    col.accessor("code", {
      header: "Code",
      meta: { label: "Code" },
      cell: ({ row }) => (
        <div className="min-w-40">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              void copy(row.original.code)
            }}
            className="group inline-flex items-center gap-1.5 rounded-lg border border-dashed border-primary/40 bg-primary/5 px-2 py-0.5 font-mono text-sm font-bold tracking-wide text-primary"
            title="Copy the code"
          >
            {row.original.code}
            <Copy className="size-3 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
          </button>
          {row.original.description && <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">{row.original.description}</p>}
        </div>
      ),
    }),
    col.accessor("percent", {
      header: "Discount",
      meta: { label: "Discount", exportValue: (p) => `${p.percent}%` },
      cell: ({ row }) => (
        <div className="whitespace-nowrap">
          <p className="font-heading text-base font-extrabold tabular-nums">{row.original.percent}% off</p>
          <p className="text-xs text-muted-foreground">{row.original.min_subtotal ? `orders over ${formatPrice(Number(row.original.min_subtotal))}` : "any order"}</p>
        </div>
      ),
    }),
    col.accessor("used_count", {
      header: "Used",
      meta: { label: "Used", exportValue: (p) => (p.max_uses ? `${p.used_count}/${p.max_uses}` : String(p.used_count)) },
      cell: ({ row }) => <Usage promo={row.original} />,
    }),
    col.accessor("starts_at", {
      header: "Runs",
      meta: { label: "Runs", exportValue: (p) => [fmtDate(p.starts_at) || "now", fmtDate(p.ends_at) || "no end"].join(" – ") },
      cell: ({ row }) => {
        const p = row.original
        return (
          <span className="text-sm whitespace-nowrap text-muted-foreground tabular-nums">
            {p.starts_at || p.ends_at ? `${fmtDate(p.starts_at) || "Now"} – ${fmtDate(p.ends_at) || "no end"}` : "Always"}
          </span>
        )
      },
    }),
    col.accessor("is_active", {
      header: "Status",
      meta: { label: "Status", exportValue: (p) => promoState(p, now) },
      cell: ({ row }) => {
        const state = promoState(row.original, now)
        return <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap", STATE_TONES[state])}>{state}</span>
      },
    }),
    col.display({
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      enableHiding: false,
      meta: { noExport: true, className: "w-12 text-right" },
      cell: ({ row }) => rowMenu(row.original),
    }),
  ]

  return (
    <>
      <AdminPageHeader
        title="Discount codes"
        description="Percent-off codes customers type at checkout. One code per order; it never touches shipping."
        actions={
          <PermissionGate permission={P.createPromo} fallback={null}>
            <Button size="xl" data-guide={G.discountNew} onClick={() => setEditing("new")}>
              <Plus data-icon="inline-start" /> New code
            </Button>
          </PermissionGate>
        }
      />
      <DataTable
        id="discount-codes"
        columns={columns}
        rows={result.data?.data}
        count={result.data?.count ?? 0}
        loading={result.isPending}
        fetching={result.isFetching}
        error={result.error}
        onRetry={() => void result.refetch()}
        params={params}
        getRowId={(p) => String(p.id)}
        searchPlaceholder="Search codes"
        onRowClick={canEdit ? (p) => setEditing(p) : undefined}
        mobileCard={(p) => {
          const state = promoState(p, now)
          return (
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-mono text-lg font-bold text-primary">{p.code}</p>
                  <p className="font-semibold">
                    {p.percent}% off <span className="font-normal text-muted-foreground">{p.min_subtotal ? `orders over ${formatPrice(Number(p.min_subtotal))}` : "any order"}</span>
                  </p>
                </div>
                <div className="-mt-1.5 -mr-2">{rowMenu(p)}</div>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold", STATE_TONES[state])}>{state}</span>
                <span>{p.max_uses === null ? `Used ${p.used_count} times` : `Used ${p.used_count} of ${p.max_uses}`}</span>
                {p.ends_at && <span>Until {fmtDate(p.ends_at)}</span>}
              </div>
            </div>
          )
        }}
        exportRows={async () => (await listPromos({ ...params.query, limit: 1000, offset: 0 })).data}
        filters={
          <select
            value={params.filters.is_active ?? ""}
            onChange={(e) => params.setFilter("is_active", e.target.value || null)}
            aria-label="On or off"
            className="h-10 rounded-xl border bg-card px-3 text-sm"
          >
            <option value="">On and off</option>
            <option value="true">Turned on</option>
            <option value="false">Turned off</option>
          </select>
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
          icon: <TicketPercent className="size-6" aria-hidden />,
          title: "No discount codes yet",
          text: "Create a code like WELCOME10 for newsletter sign-ups or a weekend sale.",
          action: (
            <PermissionGate permission={P.createPromo} fallback={null}>
              <Button size="lg" onClick={() => setEditing("new")}>
                <Plus data-icon="inline-start" /> New code
              </Button>
            </PermissionGate>
          ),
        }}
      />
      <PromoSheet promo={editing} onClose={() => setEditing(null)} />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={deleting && deleting.length > 1 ? `Delete ${deleting.length} codes?` : `Delete ${deleting?.[0]?.code ?? ""}?`}
        description="Customers can't use deleted codes. Orders that already used them keep their discount."
        onConfirm={() => remove.mutateAsync(deleting?.map((p) => p.id) ?? [])}
      />
    </>
  )
}

function Usage({ promo }: { promo: PromoCode }) {
  if (promo.max_uses === null) return <span className="text-sm tabular-nums">{promo.used_count} uses</span>
  const pct = Math.min(100, (promo.used_count / Math.max(1, promo.max_uses)) * 100)
  return (
    <div className="w-28">
      <p className="text-sm tabular-nums">
        {promo.used_count} <span className="text-muted-foreground">of {promo.max_uses}</span>
      </p>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={promo.used_count} aria-valuemin={0} aria-valuemax={promo.max_uses} aria-label="Uses">
        <div className={cn("h-full rounded-full", pct >= 100 ? "bg-warning" : "bg-primary")} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

/** "YYYY-MM-DDTHH:mm" in the admin's own time zone, for datetime-local inputs */
function toLocalInput(v: string | null) {
  if (!v) return ""
  const d = parseApiDate(v)
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const optionalNumber = (msg: string) =>
  z
    .string()
    .trim()
    .refine((v) => v === "" || (Number.isFinite(Number(v)) && Number(v) >= 0), msg)

const schema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9_-]{3,40}$/, "3 to 40 letters, numbers, - or _"),
    description: z.string().trim().max(255, "Keep it under 255 characters"),
    percent: z.string().refine((v) => Number.isInteger(Number(v)) && Number(v) >= 1 && Number(v) <= 100, "A whole number from 1 to 100"),
    min_subtotal: optionalNumber("Use an amount like 50"),
    max_uses: z
      .string()
      .trim()
      .refine((v) => v === "" || (Number.isInteger(Number(v)) && Number(v) >= 1), "A whole number, or leave it empty"),
    starts_at: z.string(),
    ends_at: z.string(),
    is_active: z.boolean(),
  })
  .refine((v) => !v.starts_at || !v.ends_at || new Date(v.ends_at) > new Date(v.starts_at), { path: ["ends_at"], message: "End after it starts" })
type Values = z.input<typeof schema>

function PromoSheet({ promo, onClose }: { promo: PromoCode | "new" | null; onClose: () => void }) {
  const editing = promo !== null && promo !== "new" ? promo : null
  return (
    <DetailSheet
      open={promo !== null}
      onOpenChange={(o) => !o && onClose()}
      title={editing ? `Edit ${editing.code}` : "New discount code"}
      description={editing ? `Used ${editing.used_count} ${editing.used_count === 1 ? "time" : "times"} so far.` : "Customers type it at checkout for a percentage off the items."}
    >
      {promo !== null && <PromoForm key={editing?.id ?? "new"} promo={editing} onDone={onClose} />}
    </DetailSheet>
  )
}

function PromoForm({ promo, onDone }: { promo: PromoCode | null; onDone: () => void }) {
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      code: promo?.code ?? "",
      description: promo?.description ?? "",
      percent: promo ? String(promo.percent) : "10",
      min_subtotal: promo?.min_subtotal ? String(Number(promo.min_subtotal)) : "",
      max_uses: promo?.max_uses ? String(promo.max_uses) : "",
      starts_at: toLocalInput(promo?.starts_at ?? null),
      ends_at: toLocalInput(promo?.ends_at ?? null),
      is_active: promo?.is_active ?? true,
    },
  })
  const save = useAdminMutation(
    (v: Values) =>
      savePromo(promo?.id ?? null, {
        code: v.code.trim().toUpperCase(),
        description: v.description.trim(),
        percent: Number(v.percent),
        min_subtotal: v.min_subtotal.trim() ? Number(v.min_subtotal).toFixed(2) : null,
        max_uses: v.max_uses.trim() ? Number(v.max_uses) : null,
        starts_at: v.starts_at ? new Date(v.starts_at).toISOString() : null,
        ends_at: v.ends_at ? new Date(v.ends_at).toISOString() : null,
        is_active: v.is_active,
      }),
    { invalidate: [PROMOS_KEY], onSuccess: onDone },
  )
  const code = useWatch({ control, name: "code" })
  const percent = useWatch({ control, name: "percent" })
  const min = useWatch({ control, name: "min_subtotal" })

  return (
    <form onSubmit={handleSubmit((v) => save.mutate(v))} noValidate className="space-y-5">
      <div className="rounded-2xl bg-brand-deep p-5 text-white">
        <p className="text-xs font-semibold tracking-wide text-white/70 uppercase">At checkout</p>
        <p className="mt-1 font-mono text-2xl font-extrabold tracking-wider">{code?.trim().toUpperCase() || "CODE"}</p>
        <p className="mt-1 text-sm text-white/85">
          {Number(percent) > 0 ? `${Number(percent)}% off the items` : "Percent off the items"}
          {Number(min) > 0 && ` on orders over ${formatPrice(Number(min))}`}
        </p>
      </div>
      <TextField label="Code" data-guide={G.discountCode} {...register("code")} error={errors.code?.message} placeholder="WELCOME10" className="font-mono uppercase" autoCapitalize="characters" />
      <TextField label="Description (staff only)" {...register("description")} error={errors.description?.message} placeholder="Newsletter welcome offer" />
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Percent off" data-guide={G.discountPercent} type="number" inputMode="numeric" min={1} max={100} {...register("percent")} error={errors.percent?.message} />
        <TextField label="Minimum order ($)" type="number" inputMode="decimal" min={0} step="0.01" {...register("min_subtotal")} error={errors.min_subtotal?.message} placeholder="None" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2" data-guide={G.discountLimits}>
        <TextField label="Starts" type="datetime-local" {...register("starts_at")} error={errors.starts_at?.message} />
        <TextField label="Ends" type="datetime-local" {...register("ends_at")} error={errors.ends_at?.message} />
      </div>
      <TextField label="Use limit (all customers)" type="number" inputMode="numeric" min={1} {...register("max_uses")} error={errors.max_uses?.message} placeholder="No limit" />
      <Controller
        control={control}
        name="is_active"
        render={({ field }) => (
          <label className="flex items-center justify-between gap-4 rounded-2xl border p-4">
            <span>
              <span className="block text-sm font-semibold">Turned on</span>
              <span className="block text-xs text-muted-foreground">Off codes are refused at checkout, whatever the dates.</span>
            </span>
            <Switch checked={field.value} onCheckedChange={field.onChange} />
          </label>
        )}
      />
      <div className="flex justify-end gap-2 max-sm:action-row-end pt-2">
        <Button type="button" variant="outline" size="xl" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" size="xl" data-guide={G.discountSave} disabled={save.isPending}>
          {save.isPending && <Loader2 className="animate-spin" data-icon="inline-start" />}
          {promo ? "Save changes" : "Create code"}
        </Button>
      </div>
    </form>
  )
}
