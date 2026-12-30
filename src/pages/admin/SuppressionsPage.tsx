import { useState } from "react"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { CloudDownload, Download, Loader2, MailX, Plus, ShieldOff, Trash2, Unplug } from "lucide-react"
import { toast } from "@/lib/toast"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { TextField } from "@/components/checkout/Fields"
import { AdminPageHeader } from "@/components/admin/AdminPage"
import { ConfirmDialog } from "@/components/admin/ConfirmDialog"
import { DataTable } from "@/components/admin/DataTable"
import { useTableParams, type TableParams } from "@/hooks/admin/use-table-params"
import { usePageMeta } from "@/hooks/use-page-meta"
import {
  BLOCKED_KEY,
  REASON_LABELS,
  SUPPRESSIONS_KEY,
  addSuppression,
  exportSuppressions,
  getEmailHealth,
  importBlocked,
  listBlocked,
  listSuppressions,
  removeSuppression,
  unblockEmail,
  type BlockedRow,
  type SuppressionReason,
  type SuppressionRow,
} from "@/lib/admin/campaigns"
import { useAdminMutation } from "@/lib/admin/query"
import { adminColumnHelper } from "@/lib/admin/table"
import { errorMessage } from "@/lib/api"
import { parseApiDate } from "@/lib/format"
import { cn } from "@/lib/utils"

const col = adminColumnHelper<SuppressionRow>()
const blockedCol = adminColumnHelper<BlockedRow>()
const selectClass = "h-10 rounded-xl border bg-card px-3 text-sm"
const dateFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" })
const REASON_TONE: Record<SuppressionReason, string> = {
  unsubscribed: "bg-muted text-muted-foreground",
  hard_bounce: "bg-warning/15 text-warning-ink",
  spam_complaint: "bg-destructive/10 text-destructive",
  manual: "bg-info/12 text-info-ink",
}

/** Addresses campaigns never go to (unsubscribed, bounced, spam complaints, added by hand) and Brevo's own blocklist. */
export default function SuppressionsPage() {
  usePageMeta({ title: "Suppression list", noindex: true })
  const [tab, setTab] = useState<"ours" | "brevo">("ours")
  const [adding, setAdding] = useState(false)

  return (
    <>
      <AdminPageHeader
        title="Suppression list"
        description="Campaigns skip these addresses. Order and account emails still reach them."
        actions={
          tab === "ours" && (
            <Button size="xl" onClick={() => setAdding(true)}>
              <Plus data-icon="inline-start" /> Add an address
            </Button>
          )
        }
      />
      <div role="tablist" aria-label="Lists" className="mb-5 flex gap-1 border-b">
        {(
          [
            ["ours", "Our list"],
            ["brevo", "Blocked by Brevo"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={cn("relative h-11 px-3 text-sm font-medium transition-colors", tab === key ? "text-foreground" : "text-muted-foreground hover:text-foreground")}
          >
            {label}
            {tab === key && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-primary" aria-hidden />}
          </button>
        ))}
      </div>
      {tab === "ours" ? <OurList /> : <BrevoList />}
      <AddDialog open={adding} onOpenChange={setAdding} />
    </>
  )
}

function OurList() {
  const params = useTableParams({ defaultSort: "-created_at" })
  const [removing, setRemoving] = useState<SuppressionRow | null>(null)
  const [downloading, setDownloading] = useState(false)
  const result = useQuery({ queryKey: [...SUPPRESSIONS_KEY, params.query], queryFn: ({ signal }) => listSuppressions(params.query, signal), placeholderData: keepPreviousData })
  const remove = useAdminMutation((id: number) => removeSuppression(id), { invalidate: [SUPPRESSIONS_KEY] })

  const columns = [
    col.accessor("email", {
      header: "Address",
      enableSorting: false,
      meta: { label: "Email" },
      cell: ({ getValue }) => <span className="font-medium">{getValue()}</span>,
    }),
    col.accessor("reason", {
      header: "Why",
      enableSorting: false,
      meta: { label: "Reason", exportValue: (s) => REASON_LABELS[s.reason] },
      cell: ({ getValue }) => <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap", REASON_TONE[getValue()])}>{REASON_LABELS[getValue()]}</span>,
    }),
    col.accessor("note", {
      header: "Note",
      enableSorting: false,
      meta: { label: "Note" },
      cell: ({ row }) => (
        <span className="line-clamp-2 max-w-sm text-sm text-muted-foreground">
          {row.original.note || "–"}
          {row.original.created_by && <span className="block text-xs">by {row.original.created_by}</span>}
        </span>
      ),
    }),
    col.accessor("created_at", {
      header: "Added",
      enableSorting: false,
      meta: { label: "Added" },
      cell: ({ getValue }) => <span className="whitespace-nowrap text-muted-foreground tabular-nums">{dateFmt.format(parseApiDate(getValue()))}</span>,
    }),
    col.display({
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      enableHiding: false,
      meta: { noExport: true, className: "w-12 text-right" },
      cell: ({ row }) => (
        <Button variant="ghost" size="icon-sm" aria-label={`Remove ${row.original.email} from the list`} onClick={() => setRemoving(row.original)}>
          <Trash2 />
        </Button>
      ),
    }),
  ]

  return (
    <>
      <DataTable
        id="suppressions"
        columns={columns}
        rows={result.data?.data}
        count={result.data?.count ?? 0}
        loading={result.isPending}
        fetching={result.isFetching}
        error={result.error}
        onRetry={() => void result.refetch()}
        params={params}
        getRowId={(s) => String(s.id)}
        searchPlaceholder="Search an address"
        filters={
          <>
            <ReasonFilter params={params} />
            <Button
              variant="outline"
              className="h-10 rounded-xl bg-card"
              disabled={downloading}
              onClick={async () => {
                setDownloading(true)
                try {
                  await exportSuppressions({ reason: params.filters.reason ?? "", search: String(params.query.search ?? "") })
                } catch (e) {
                  toast.error(errorMessage(e))
                } finally {
                  setDownloading(false)
                }
              }}
            >
              {downloading ? <Loader2 data-icon="inline-start" className="animate-spin" /> : <Download data-icon="inline-start" />}
              Full CSV
            </Button>
          </>
        }
        exportRows={async () => (await listSuppressions({ ...params.query, limit: 5000, offset: 0 })).data}
        empty={{ icon: <MailX className="size-6" aria-hidden />, title: "Nobody is on the list", text: "Unsubscribes, bounces and spam complaints land here on their own. You can also add an address." }}
      />
      <ConfirmDialog
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={`Let campaigns reach ${removing?.email ?? "this address"} again?`}
        description={removing?.reason === "manual" ? "It was added by the team." : "Only do this if the person asked to get emails again: they unsubscribed, bounced or complained before."}
        confirmLabel="Remove from the list"
        onConfirm={async () => removing && remove.mutateAsync(removing.id)}
      />
    </>
  )
}

function ReasonFilter({ params }: { params: TableParams }) {
  return (
    <select value={params.filters.reason ?? ""} onChange={(e) => params.setFilter("reason", e.target.value || null)} aria-label="Reason" className={selectClass}>
      <option value="">Any reason</option>
      {(Object.keys(REASON_LABELS) as SuppressionReason[]).map((r) => (
        <option key={r} value={r}>
          {REASON_LABELS[r]}
        </option>
      ))}
    </select>
  )
}

function AddDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">{open && <AddForm onDone={() => onOpenChange(false)} />}</DialogContent>
    </Dialog>
  )
}

function AddForm({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState("")
  const [note, setNote] = useState("")
  const add = useAdminMutation(() => addSuppression(email.trim(), note.trim()), { invalidate: [SUPPRESSIONS_KEY], onSuccess: onDone })
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        add.mutate(undefined)
      }}
      className="space-y-4"
    >
      <DialogHeader>
        <DialogTitle>Stop campaigns to an address</DialogTitle>
        <DialogDescription>For someone who asked by phone or email not to get marketing. Order emails still reach them.</DialogDescription>
      </DialogHeader>
      <TextField label="Email address" type="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
      <TextField label="Note" optional value={note} onChange={(e) => setNote(e.target.value)} placeholder="Asked on the phone on Monday" maxLength={255} />
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={add.isPending || !email.trim()}>
          {add.isPending && <Loader2 data-icon="inline-start" className="animate-spin" />}
          Add to the list
        </Button>
      </DialogFooter>
    </form>
  )
}

function BrevoList() {
  const params = useTableParams({ defaultSort: "-blocked_at" })
  const [unblocking, setUnblocking] = useState<BlockedRow | null>(null)
  const health = useQuery({ queryKey: ["admin", "email-health", 30], queryFn: ({ signal }) => getEmailHealth(30, signal), staleTime: 300_000 })
  const query = { limit: params.query.limit, offset: params.query.offset, search: params.query.search ?? "" }
  const result = useQuery({ queryKey: [...BLOCKED_KEY, query], queryFn: ({ signal }) => listBlocked(query, signal), placeholderData: keepPreviousData, enabled: !!health.data?.configured })
  const unblock = useAdminMutation((email: string) => unblockEmail(email), { invalidate: [BLOCKED_KEY] })
  const importAll = useAdminMutation(() => importBlocked(), { invalidate: [BLOCKED_KEY, SUPPRESSIONS_KEY] })

  if (health.isPending) return <div className="h-64 animate-pulse rounded-3xl bg-muted" />
  if (!health.data?.configured)
    return (
      <div className="rounded-3xl border border-dashed bg-card px-6 py-14 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-secondary text-primary">
          <Unplug className="size-7" aria-hidden />
        </span>
        <h2 className="mt-4 text-xl">Brevo isn't connected</h2>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">
          When the Brevo API key is set on the server, the addresses Brevo refuses to send to (bounces, spam complaints, unsubscribes) show here and can be copied into the suppression list.
        </p>
      </div>
    )

  const columns = [
    blockedCol.accessor("email", { header: "Address", enableSorting: false, meta: { label: "Email" }, cell: ({ getValue }) => <span className="font-medium">{getValue()}</span> }),
    blockedCol.accessor("reason", {
      header: "Why Brevo blocks it",
      enableSorting: false,
      meta: { label: "Reason" },
      cell: ({ row }) => <span className="line-clamp-2 max-w-sm text-sm">{row.original.reason || row.original.reason_code || "–"}</span>,
    }),
    blockedCol.accessor("blocked_at", {
      header: "Since",
      enableSorting: false,
      meta: { label: "Blocked" },
      cell: ({ getValue }) => {
        const at = getValue()
        return <span className="whitespace-nowrap text-muted-foreground tabular-nums">{at ? dateFmt.format(new Date(at)) : "–"}</span>
      },
    }),
    blockedCol.accessor("suppressed", {
      header: "On our list",
      enableSorting: false,
      meta: { label: "On our list", exportValue: (b) => (b.suppressed ? "Yes" : "No") },
      cell: ({ getValue }) => (getValue() ? <span className="text-sm font-medium text-success-ink">Yes</span> : <span className="text-sm text-muted-foreground">No</span>),
    }),
    blockedCol.display({
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      enableHiding: false,
      meta: { noExport: true, className: "w-28 text-right" },
      cell: ({ row }) => (
        <Button variant="ghost" size="sm" onClick={() => setUnblocking(row.original)}>
          <ShieldOff data-icon="inline-start" /> Unblock
        </Button>
      ),
    }),
  ]

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-lavender/50 p-4 text-sm dark:bg-brand-deep/15">
        <p className="max-w-xl text-muted-foreground">Brevo stops sending to these addresses by itself. Copy them into our list so campaigns skip them before they reach Brevo.</p>
        <Button variant="outline" onClick={() => importAll.mutate(undefined)} disabled={importAll.isPending}>
          {importAll.isPending ? <Loader2 data-icon="inline-start" className="animate-spin" /> : <CloudDownload data-icon="inline-start" />}
          Copy all into our list
        </Button>
      </div>
      <DataTable
        id="brevo-blocked"
        columns={columns}
        rows={result.data?.data}
        count={result.data?.count ?? 0}
        loading={result.isPending}
        fetching={result.isFetching}
        error={result.error}
        onRetry={() => void result.refetch()}
        params={params}
        getRowId={(b) => b.email}
        searchPlaceholder="Search an address"
        empty={{ icon: <MailX className="size-6" aria-hidden />, title: "Brevo blocks nobody", text: "Every address on Brevo's side can get emails." }}
      />
      <ConfirmDialog
        open={!!unblocking}
        onOpenChange={(o) => !o && setUnblocking(null)}
        destructive={false}
        title={`Unblock ${unblocking?.email ?? "this address"} in Brevo?`}
        description="Brevo sends to it again (order emails too). Only do this when the address works again or the person asked for it."
        confirmLabel="Unblock"
        onConfirm={async () => unblocking && unblock.mutateAsync(unblocking.email)}
      />
    </>
  )
}
