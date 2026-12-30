import { useState, type ReactNode } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { toast } from "@/lib/toast"
import { Bug, Check, Copy, EyeOff, RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { AdminPageHeader } from "@/components/admin/AdminPage"
import { DataTable } from "@/components/admin/DataTable"
import { DetailSheet } from "@/components/admin/DetailSheet"
import { useTableParams } from "@/hooks/admin/use-table-params"
import { usePageMeta } from "@/hooks/use-page-meta"
import { CLIENT_ERRORS_KEY, listClientErrors, setClientErrorStatus, type ClientErrorGroup, type ClientErrorStatus } from "@/lib/admin/audit"
import { runForEach, useAdminMutation } from "@/lib/admin/query"
import { formatStore } from "@/lib/admin/store-time"
import { adminColumnHelper } from "@/lib/admin/table"
import { formatCount, parseApiDate, timeAgo } from "@/lib/format"
import { cn } from "@/lib/utils"

const col = adminColumnHelper<ClientErrorGroup>()
const selectClass = "h-10 min-w-0 rounded-xl border bg-card px-3 text-sm"

const STATUSES: { key: ClientErrorStatus | "all"; label: string }[] = [
  { key: "open", label: "Open" },
  { key: "resolved", label: "Fixed" },
  { key: "ignored", label: "Ignored" },
  { key: "all", label: "All" },
]
const STATUS_TEXT: Record<ClientErrorStatus, string> = { open: "Open", resolved: "Fixed", ignored: "Ignored" }

/** The API sends these as ISO times (Django's DateTimeField default) or "YYYY-MM-DD HH:MM:SS" */
const when = (value: string) => parseApiDate(value)

function LevelPill({ level }: { level: string }) {
  const warn = level === "warning" || level === "warn"
  return (
    <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-semibold capitalize", warn ? "bg-warning/12 text-warning-ink" : "bg-error/10 text-error")}>
      {warn ? "Warning" : level === "fatal" ? "Fatal" : "Error"}
    </span>
  )
}

/** Errors that shoppers' and staff browsers ran into, grouped by message and code location, worst first. */
export default function ClientErrorsPage() {
  usePageMeta({ title: "Client errors", noindex: true })
  const params = useTableParams({ defaultSort: "", defaultSize: 25 })
  const [search, setSearch] = useSearchParams()
  const status = (params.filters.status ?? "open") as ClientErrorStatus | "all"
  const query = { ...params.query, status }
  const result = useQuery({ queryKey: [...CLIENT_ERRORS_KEY, query], queryFn: ({ signal }) => listClientErrors(query, signal), placeholderData: keepPreviousData })
  const openKey = search.get("open")
  const opened = result.data?.data.find((g) => g.fingerprint === openKey)
  const [now] = useState(() => new Date())

  const setOpen = (key: string | null) =>
    setSearch(
      (prev) => {
        const p = new URLSearchParams(prev)
        if (key) p.set("open", key)
        else p.delete("open")
        return p
      },
      { replace: true },
    )

  const mark = useAdminMutation((v: { fingerprint: string; status: ClientErrorStatus }) => setClientErrorStatus(v.fingerprint, v.status), {
    invalidate: [CLIENT_ERRORS_KEY],
    onSuccess: () => setOpen(null),
  })
  const markAll = useAdminMutation(
    ({ list, status }: { list: ClientErrorGroup[]; status: ClientErrorStatus }) =>
      runForEach(list, (g) => setClientErrorStatus(g.fingerprint, status), (n) => `${n} ${n === 1 ? "error" : "errors"} marked ${STATUS_TEXT[status].toLowerCase()}`),
    { invalidate: [CLIENT_ERRORS_KEY] },
  )

  const columns = [
    col.accessor("message", {
      header: "Error",
      enableSorting: false,
      meta: { label: "Message", alsoExport: [{ header: "Level", value: (g) => g.level }] },
      cell: ({ row }) => {
        const g = row.original
        return (
          <div className="max-w-xl min-w-64">
            <div className="flex items-center gap-2">
              <LevelPill level={g.level} />
              {g.status !== "open" && <span className="text-xs text-muted-foreground">{STATUS_TEXT[g.status]}</span>}
            </div>
            <p className="mt-1 line-clamp-2 font-mono text-[13px] break-words">{g.message}</p>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">{g.route || g.url || "Unknown page"}</p>
          </div>
        )
      },
    }),
    col.accessor("count", {
      header: "Times",
      enableSorting: false,
      meta: { label: "Times", className: "text-right" },
      cell: ({ row }) => (
        <div className="text-right">
          <p className="font-price text-lg tabular-nums">{formatCount(row.original.count)}</p>
          <p className="text-xs whitespace-nowrap text-muted-foreground">
            {row.original.days} {row.original.days === 1 ? "day" : "days"}
          </p>
        </div>
      ),
    }),
    col.accessor("users_affected", {
      header: "People",
      enableSorting: false,
      meta: { label: "Signed-in people affected", className: "text-right" },
      cell: ({ getValue }) => <span className="block text-right tabular-nums">{getValue() ? formatCount(getValue()) : <span className="text-muted-foreground">–</span>}</span>,
    }),
    col.accessor("browser", {
      header: "Browser",
      enableSorting: false,
      meta: { label: "Browser", alsoExport: [{ header: "Release", value: (g) => g.release }] },
      cell: ({ row }) => (
        <div className="min-w-28">
          <p className="text-sm whitespace-nowrap">{row.original.browser || "Unknown"}</p>
          <p className="truncate font-mono text-xs text-muted-foreground" title={row.original.release}>
            {row.original.release || "no release"}
          </p>
        </div>
      ),
    }),
    col.accessor("last_seen", {
      header: "Last seen",
      enableSorting: false,
      meta: { label: "Last seen", alsoExport: [{ header: "First seen", value: (g) => g.first_seen }] },
      cell: ({ row }) => (
        <div className="whitespace-nowrap">
          <p className="text-sm">{timeAgo(when(row.original.last_seen), now)}</p>
          <p className="text-xs text-muted-foreground">First {timeAgo(when(row.original.first_seen), now)}</p>
        </div>
      ),
    }),
  ]

  return (
    <>
      <AdminPageHeader
        title="Client errors"
        description="Errors that browsers ran into on the store and in the admin, grouped so the same problem shows once. Mark one fixed after a release: it opens again if it comes back."
      />
      <nav aria-label="Error status" className="-mx-1 mb-4 flex gap-1 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
        {STATUSES.map((s) => (
          <button
            key={s.key}
            type="button"
            onClick={() => params.setFilter("status", s.key === "open" ? null : s.key)}
            aria-current={status === s.key ? "page" : undefined}
            className={cn(
              "h-9 shrink-0 rounded-full px-4 text-sm font-medium transition-colors",
              status === s.key ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {s.label}
          </button>
        ))}
      </nav>
      <DataTable
        id="client-errors"
        columns={columns}
        rows={result.data?.data}
        count={result.data?.count ?? 0}
        loading={result.isPending}
        fetching={result.isFetching}
        error={result.error}
        onRetry={() => void result.refetch()}
        params={params}
        getRowId={(g) => g.fingerprint}
        bulkActions={(selected, clear) =>
          (["resolved", "ignored", "open"] as const)
            .filter((to) => selected.some((g) => g.status !== to))
            .map((to) => (
              <Button key={to} size="sm" variant="outline" className="bg-card" disabled={markAll.isPending} onClick={() => markAll.mutate({ list: selected.filter((g) => g.status !== to), status: to }, { onSuccess: clear })}>
                {{ resolved: "Mark fixed", ignored: "Ignore", open: "Open again" }[to]}
              </Button>
            ))
        }
        onRowClick={(g) => setOpen(g.fingerprint)}
        searchPlaceholder="Search error messages"
        filters={
          <>
            <input
              defaultValue={params.filters.release ?? ""}
              onBlur={(e) => params.setFilter("release", e.target.value.trim() || null)}
              onKeyDown={(e) => e.key === "Enter" && params.setFilter("release", e.currentTarget.value.trim() || null)}
              placeholder="Release"
              aria-label="Release"
              className={cn(selectClass, "w-36 font-mono")}
            />
            <div className="flex items-center gap-1.5">
              <input type="date" value={params.filters.date_from ?? ""} onChange={(e) => params.setFilter("date_from", e.target.value || null)} aria-label="Seen from" className={cn(selectClass, "w-36")} />
              <span className="text-muted-foreground" aria-hidden>
                –
              </span>
              <input type="date" value={params.filters.date_to ?? ""} onChange={(e) => params.setFilter("date_to", e.target.value || null)} aria-label="Seen until" className={cn(selectClass, "w-36")} />
            </div>
          </>
        }
        empty={{
          icon: <Bug className="size-6" aria-hidden />,
          title: status === "open" ? "No open errors" : "Nothing here",
          text: status === "open" ? "Browsers haven't reported any problem that is still open." : "No error matches these filters.",
        }}
      />
      <DetailSheet
        open={Boolean(openKey)}
        onOpenChange={(o) => !o && setOpen(null)}
        title={opened ? `${opened.level === "warning" ? "Warning" : "Error"} on ${opened.route || "an unknown page"}` : "Error"}
        description={
          opened
            ? `${formatCount(opened.count)} ${opened.count === 1 ? "time" : "times"}${opened.users_affected ? `, ${opened.users_affected} signed-in ${opened.users_affected === 1 ? "person" : "people"}` : ""} · last ${formatStore(when(opened.last_seen), true)}`
            : undefined
        }
        wide
        footer={
          opened && (
            <>
              {opened.status === "open" ? (
                <>
                  <Button variant="outline" className="rounded-btn" disabled={mark.isPending} onClick={() => mark.mutate({ fingerprint: opened.fingerprint, status: "ignored" })}>
                    <EyeOff data-icon="inline-start" /> Ignore
                  </Button>
                  <Button className="rounded-btn" disabled={mark.isPending} onClick={() => mark.mutate({ fingerprint: opened.fingerprint, status: "resolved" })}>
                    <Check data-icon="inline-start" /> Mark fixed
                  </Button>
                </>
              ) : (
                <Button variant="outline" className="rounded-btn" disabled={mark.isPending} onClick={() => mark.mutate({ fingerprint: opened.fingerprint, status: "open" })}>
                  <RotateCcw data-icon="inline-start" /> Open again
                </Button>
              )}
            </>
          )
        }
      >
        {opened ? <ErrorDetail group={opened} /> : <p className="text-sm text-muted-foreground">This error isn't in the current list. Change the filters to find it.</p>}
      </DetailSheet>
    </>
  )
}

function ErrorDetail({ group: g }: { group: ClientErrorGroup }) {
  const context = Object.entries(g.context ?? {})
  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <LevelPill level={g.level} />
          <span className="text-xs text-muted-foreground">{STATUS_TEXT[g.status]}</span>
        </div>
        <p className="mt-2 font-mono text-sm break-words">{g.message}</p>
      </div>
      <dl className="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
        <Field label="Page">
          {g.route || "–"}
          {g.url && <span className="block truncate text-xs text-muted-foreground">{g.url}</span>}
        </Field>
        <Field label="Release">
          <span className="font-mono text-[13px]">{g.release || "–"}</span>
        </Field>
        <Field label="Browser">
          {g.browser || "Unknown"}
          {g.user_agent && <span className="mt-0.5 block line-clamp-2 text-xs text-muted-foreground">{g.user_agent}</span>}
        </Field>
        <Field label="Seen">
          {formatCount(g.count)} {g.count === 1 ? "time" : "times"} over {g.days} {g.days === 1 ? "day" : "days"}
          <span className="block text-xs text-muted-foreground">First {formatStore(when(g.first_seen), true)}</span>
        </Field>
        {g.request_id && (
          <Field label="Failed request">
            <Link to={`/admin/activity?request_id=${encodeURIComponent(g.request_id)}`} className="font-mono text-[13px] text-primary hover:underline">
              {g.request_id}
            </Link>
            <span className="block text-xs text-muted-foreground">See what the server logged for it</span>
          </Field>
        )}
      </dl>
      {g.stack && (
        <section aria-labelledby="stack-title">
          <div className="flex items-center justify-between gap-2">
            <h3 id="stack-title" className="text-sm font-semibold">
              Stack trace
            </h3>
            <Button
              variant="ghost"
              size="sm"
              className="rounded-btn"
              onClick={() => navigator.clipboard?.writeText(`${g.message}\n\n${g.stack}`).then(() => toast.success("Copied"), () => toast.error("Couldn't copy"))}
            >
              <Copy data-icon="inline-start" /> Copy
            </Button>
          </div>
          <pre className="mt-2 max-h-72 overflow-auto rounded-xl bg-muted/70 p-3 font-mono text-xs leading-relaxed whitespace-pre">{g.stack}</pre>
        </section>
      )}
      {context.length > 0 && (
        <section aria-labelledby="context-title">
          <h3 id="context-title" className="text-sm font-semibold">
            Context
          </h3>
          <dl className="mt-2 divide-y rounded-xl border text-sm">
            {context.map(([key, value]) => (
              <div key={key} className="grid gap-1 px-3 py-2 sm:grid-cols-[9rem_1fr] sm:gap-3">
                <dt className="text-muted-foreground">{key.replace(/_/g, " ")}</dt>
                <dd className="min-w-0 font-mono text-[13px] break-words whitespace-pre-wrap">{typeof value === "object" && value !== null ? JSON.stringify(value, null, 2) : String(value ?? "–")}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </div>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 break-words">{children}</dd>
    </div>
  )
}
