import { useEffect, useState, type ReactNode } from "react"
import { useTable, type RowData, type RowSelectionState, type SortingState, type ColumnVisibilityState as VisibilityState } from "@tanstack/react-table"
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Columns3, Download, Loader2, RotateCw, Search, SlidersHorizontal, X } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet"
import { useMediaQuery } from "@/hooks/use-media-query"
import { PAGE_SIZES, type TableParams } from "@/hooks/admin/use-table-params"
import { adminTableFeatures, exportCsv, exportExcel, type AdminColumn, type ExportColumn } from "@/lib/admin/table"
import { G } from "@/lib/admin/guide-targets"
import { errorMessage } from "@/lib/api"
import { formatCount } from "@/lib/format"
import { cn } from "@/lib/utils"

const SELECT_ID = "__select"

export type DataTableProps<T extends RowData> = {
  /** Names the export file and keeps this table's hidden columns */
  id: string
  columns: AdminColumn<T>[]
  rows: T[] | undefined
  count: number
  loading: boolean
  fetching?: boolean
  error?: unknown
  onRetry?: () => void
  params: TableParams
  getRowId: (row: T) => string
  searchPlaceholder?: string
  /** Filters shown next to the search box */
  filters?: ReactNode
  /** Shown while rows are selected; clear() unselects them */
  bulkActions?: (selected: T[], clear: () => void) => ReactNode
  /** Every row matching the current filters, for the export (defaults to the rows on screen) */
  exportRows?: () => Promise<T[]>
  empty: { icon: ReactNode; title: string; text: string; action?: ReactNode }
  onRowClick?: (row: T) => void
  /** On phones the list shows these cards instead of the table (which is wider than the screen) */
  mobileCard?: (row: T) => ReactNode
  /** Names the cards for the click-by-click guides */
  cardGuide?: string
  /** The filter the page's own tabs set, left out of the Filter button's count */
  tabFilter?: string
}

function readHidden(id: string): VisibilityState {
  try {
    return JSON.parse(localStorage.getItem(`maxxparcel-admin-cols-${id}`) ?? "{}") as VisibilityState
  } catch {
    return {}
  }
}

/**
 * The admin's list table: server-side pages and sorting kept in the URL, search, filters, hideable columns, row
 * selection with bulk actions, a sticky header, and CSV / Excel export.
 */
export function DataTable<T extends RowData>(props: DataTableProps<T>) {
  "use no memo"
  const { id, columns, rows, count, loading, fetching, error, onRetry, params, getRowId, bulkActions, empty, onRowClick, mobileCard, cardGuide } = props
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>(() => readHidden(id))
  const sorting: SortingState = params.sort ? [params.sort] : []

  const allColumns: AdminColumn<T>[] = bulkActions
    ? [
        {
          id: SELECT_ID,
          enableSorting: false,
          enableHiding: false,
          meta: { noExport: true, className: "w-10" },
          header: ({ table }) => (
            <Checkbox
              aria-label="Select all on this page"
              checked={table.getIsAllPageRowsSelected() ? true : table.getIsSomePageRowsSelected() ? "indeterminate" : false}
              onCheckedChange={(v) => table.toggleAllPageRowsSelected(v === true)}
            />
          ),
          cell: ({ row }) => (
            <Checkbox
              aria-label="Select row"
              checked={row.getIsSelected()}
              onCheckedChange={(v) => row.toggleSelected(v === true)}
              onClick={(e) => e.stopPropagation()}
            />
          ),
        },
        ...columns,
      ]
    : columns

  const table = useTable({
    features: adminTableFeatures,
    columns: allColumns,
    data: rows ?? [],
    getRowId: (row) => getRowId(row),
    manualSorting: true,
    enableSortingRemoval: false,
    state: { sorting, rowSelection, columnVisibility },
    onSortingChange: (updater) => {
      const next = typeof updater === "function" ? updater(sorting) : updater
      params.setSort(next[0] ?? null)
    },
    onRowSelectionChange: setRowSelection,
    onColumnVisibilityChange: (updater) => {
      setColumnVisibility((prev) => {
        const next = typeof updater === "function" ? updater(prev) : updater
        localStorage.setItem(`maxxparcel-admin-cols-${id}`, JSON.stringify(next))
        return next
      })
    },
  })

  // A new page, filter or sort starts with nothing selected
  const pageKey = JSON.stringify(params.query)
  const [lastKey, setLastKey] = useState(pageKey)
  if (lastKey !== pageKey) {
    setLastKey(pageKey)
    setRowSelection({})
  }

  const selected = (rows ?? []).filter((r) => rowSelection[getRowId(r)])
  const pages = Math.max(1, Math.ceil(count / params.pageSize))
  const visibleColumns = table.getAllLeafColumns().filter((c) => c.getIsVisible())
  const hasFilters = Boolean(params.search) || Object.keys(params.filters).length > 0
  const phone = useMediaQuery("(width < 48rem)")

  const failed = (
    <>
      <p className="text-sm text-muted-foreground">{errorMessage(error) || "This list couldn't be loaded."}</p>
      {onRetry && (
        <Button variant="outline" size="lg" className="mt-4" onClick={onRetry}>
          <RotateCw data-icon="inline-start" /> Try again
        </Button>
      )}
    </>
  )
  const nothing = (
    <div className="mx-auto max-w-sm text-center">
      <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-secondary text-primary">{empty.icon}</span>
      <p className="mt-3 font-heading text-base font-bold">{hasFilters ? "Nothing matches these filters" : empty.title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{hasFilters ? "Try another search, or clear the filters." : empty.text}</p>
      <div className="mt-4 flex justify-center">
        {hasFilters ? (
          <Button variant="outline" size="lg" onClick={params.clearFilters}>
            Clear filters
          </Button>
        ) : (
          empty.action
        )}
      </div>
    </div>
  )

  if (phone && mobileCard)
    return (
      <div className="space-y-3">
        <Toolbar {...props} table={table} visibleColumns={visibleColumns} hasFilters={hasFilters} />
        {loading ? (
          <ul className="space-y-3" aria-label="Loading">
            {[0, 1, 2, 3].map((i) => (
              <li key={i} className="h-32 animate-pulse rounded-2xl border bg-muted" />
            ))}
          </ul>
        ) : error && !rows?.length ? (
          <div className="rounded-2xl border bg-card px-6 py-12 text-center shadow-soft">{failed}</div>
        ) : !rows?.length ? (
          <div className="rounded-2xl border bg-card px-6 py-12 shadow-soft">{nothing}</div>
        ) : (
          <ul className={cn("space-y-3 transition-opacity", fetching && "opacity-70")} aria-busy={fetching}>
            {rows.map((row) => (
              <li
                key={getRowId(row)}
                data-guide={cardGuide}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={cn("rounded-2xl border bg-card p-4 shadow-soft", onRowClick && "cursor-pointer active:bg-muted/50")}
              >
                {mobileCard(row)}
              </li>
            ))}
          </ul>
        )}
        <Pager params={params} count={count} pages={pages} />
      </div>
    )

  return (
    <div className="space-y-3">
      <Toolbar {...props} table={table} visibleColumns={visibleColumns} hasFilters={hasFilters} />

      {selected.length > 0 && bulkActions && (
        <div role="region" aria-label="Bulk actions" className="flex flex-wrap items-center gap-3 rounded-2xl border border-primary/30 bg-primary/6 px-4 py-2.5">
          <span className="text-sm font-semibold">{formatCount(selected.length)} selected</span>
          <div className="flex flex-wrap items-center gap-2">{bulkActions(selected, () => setRowSelection({}))}</div>
          <Button variant="ghost" size="sm" className="ml-auto" onClick={() => setRowSelection({})}>
            Clear
          </Button>
        </div>
      )}

      <div className="relative overflow-hidden rounded-2xl border bg-card shadow-soft">
        {fetching && !loading && <div className="absolute inset-x-0 top-0 z-20 h-0.5 animate-pulse bg-primary" aria-hidden />}
        <div className="max-h-[calc(100dvh-15rem)] min-h-40 overflow-auto">
          <table className="w-full min-w-[640px] border-separate border-spacing-0 text-sm" aria-busy={loading || fetching}>
            <thead>
              {table.getHeaderGroups().map((group) => (
                <tr key={group.id}>
                  {group.headers.map((header) => {
                    const sorted = header.column.getIsSorted()
                    const canSort = header.column.getCanSort()
                    return (
                      <th
                        key={header.id}
                        scope="col"
                        aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : undefined}
                        className={cn(
                          "sticky top-0 z-10 border-b bg-muted/80 px-4 py-3 text-left text-xs font-semibold whitespace-nowrap text-muted-foreground backdrop-blur",
                          header.column.columnDef.meta?.className,
                        )}
                      >
                        {header.isPlaceholder ? null : canSort ? (
                          <button
                            type="button"
                            onClick={header.column.getToggleSortingHandler()}
                            className="-mx-1.5 inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 hover:bg-background hover:text-foreground"
                          >
                            <table.FlexRender header={header} />
                            {sorted === "asc" ? (
                              <ArrowUp className="size-3.5 text-primary" aria-hidden />
                            ) : sorted === "desc" ? (
                              <ArrowDown className="size-3.5 text-primary" aria-hidden />
                            ) : (
                              <ArrowUpDown className="size-3.5 opacity-40" aria-hidden />
                            )}
                          </button>
                        ) : (
                          <table.FlexRender header={header} />
                        )}
                      </th>
                    )
                  })}
                </tr>
              ))}
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 6 }, (_, i) => (
                  <tr key={i}>
                    {visibleColumns.map((c) => (
                      <td key={c.id} className="border-b px-4 py-3.5">
                        <span className="block h-4 animate-pulse rounded bg-muted" style={{ width: `${45 + ((i * 7 + c.id.length * 13) % 45)}%` }} />
                      </td>
                    ))}
                  </tr>
                ))
              ) : error && !rows?.length ? (
                <tr>
                  <td colSpan={visibleColumns.length} className="px-6 py-14 text-center">
                    {failed}
                  </td>
                </tr>
              ) : !rows?.length ? (
                <tr>
                  <td colSpan={visibleColumns.length} className="px-6 py-14">
                    {nothing}
                  </td>
                </tr>
              ) : (
                table.getRowModel().rows.map((row) => (
                  <tr
                    key={row.id}
                    data-guide={cardGuide}
                    data-state={row.getIsSelected() ? "selected" : undefined}
                    onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                    className={cn(
                      "transition-colors hover:bg-muted/40 data-[state=selected]:bg-primary/6",
                      onRowClick && "cursor-pointer",
                    )}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id} className={cn("border-b px-4 py-3 align-middle", cell.column.columnDef.meta?.className)}>
                        <table.FlexRender cell={cell} />
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Pager params={params} count={count} pages={pages} />
    </div>
  )
}

function SearchBox({ params, placeholder }: { params: TableParams; placeholder: string }) {
  const [value, setValue] = useState(params.search)
  // The URL changed from elsewhere (Clear filters, back button): show it
  const [seen, setSeen] = useState(params.search)
  if (seen !== params.search) {
    setSeen(params.search)
    setValue(params.search)
  }
  useEffect(() => {
    if (value.trim() === params.search) return
    const t = window.setTimeout(() => params.setSearch(value), 350)
    return () => window.clearTimeout(t)
  }, [value, params])

  return (
    <div className="relative w-full sm:w-72">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-10 w-full rounded-xl border bg-card pr-9 pl-9 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button
          type="button"
          onClick={() => setValue("")}
          aria-label="Clear search"
          className="absolute top-1/2 right-2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:bg-muted"
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  )
}

function Toolbar<T extends RowData>({
  id,
  params,
  filters,
  searchPlaceholder = "Search",
  rows,
  exportRows,
  table,
  visibleColumns,
  hasFilters,
  tabFilter,
}: DataTableProps<T> & {
  table: ReturnType<typeof useTable<typeof adminTableFeatures, T>>
  visibleColumns: ReturnType<ReturnType<typeof useTable<typeof adminTableFeatures, T>>["getAllLeafColumns"]>
  hasFilters: boolean
}) {
  const [exporting, setExporting] = useState(false)
  const [filtering, setFiltering] = useState(false)
  const phone = useMediaQuery("(width < 48rem)")
  const used = Object.keys(params.filters).filter((k) => k !== tabFilter).length
  const hideable = table.getAllLeafColumns().filter((c) => c.getCanHide())

  const runExport = async (kind: "csv" | "xlsx") => {
    setExporting(true)
    try {
      const data = exportRows ? await exportRows() : (rows ?? [])
      const cols: ExportColumn<T>[] = visibleColumns
        .filter((c) => !c.columnDef.meta?.noExport)
        .flatMap((c) => {
          const meta = c.columnDef.meta
          const header = meta?.label ?? (typeof c.columnDef.header === "string" ? c.columnDef.header : c.id)
          return [
            {
              header,
              value: (row: T) => {
                if (meta?.exportValue) return meta.exportValue(row)
                const accessor = (c.columnDef as { accessorFn?: (r: T, i: number) => unknown }).accessorFn
                const v = accessor ? accessor(row, 0) : (row as Record<string, unknown>)[c.id]
                return v === null || v === undefined ? "" : typeof v === "number" ? v : String(v)
              },
            },
            ...(meta?.alsoExport ?? []),
          ]
        })
      if (kind === "csv") exportCsv(id, cols, data)
      else await exportExcel(id, cols, data)
      toast.success(`Exported ${formatCount(data.length)} ${data.length === 1 ? "row" : "rows"}`)
    } catch (error) {
      toast.error(errorMessage(error) || "The export didn't work. Please try again.")
    } finally {
      setExporting(false)
    }
  }

  if (phone)
    return (
      <div className="flex items-center gap-2" data-guide={G.listSearch}>
        <SearchBox params={params} placeholder={searchPlaceholder} />
        {filters && (
          <>
            <Button variant="outline" className={cn("h-11 rounded-xl bg-card px-3.5", used > 0 && "border-primary text-primary")} onClick={() => setFiltering(true)} aria-haspopup="dialog">
              <SlidersHorizontal data-icon="inline-start" /> Filter
              {used > 0 && <span className="grid size-5 place-items-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">{used}</span>}
            </Button>
            <Sheet open={filtering} onOpenChange={setFiltering}>
              <SheetContent side="bottom" className="max-h-[85dvh] gap-0 rounded-t-3xl p-0">
                <SheetTitle className="px-5 pt-5 pb-3 text-xl">Filter</SheetTitle>
                <SheetDescription className="sr-only">Show only part of this list</SheetDescription>
                <div className="flex min-h-0 flex-col gap-3 overflow-y-auto px-5 pb-4 [&>select]:h-12 [&>select]:w-full [&>button]:h-12 [&>button]:w-full">{filters}</div>
                <div className="flex gap-2 border-t p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
                  <Button variant="outline" size="xl" className="flex-1" disabled={!hasFilters} onClick={params.clearFilters}>
                    Clear
                  </Button>
                  <Button size="xl" className="flex-1" onClick={() => setFiltering(false)}>
                    Show results
                  </Button>
                </div>
              </SheetContent>
            </Sheet>
          </>
        )}
      </div>
    )

  return (
    <div className="flex flex-wrap items-center gap-2" data-guide={G.listSearch}>
      <SearchBox params={params} placeholder={searchPlaceholder} />
      {filters}
      {hasFilters && (
        <Button variant="ghost" size="lg" className="text-muted-foreground" onClick={params.clearFilters}>
          <X data-icon="inline-start" /> Clear
        </Button>
      )}
      <div className="ml-auto flex items-center gap-2">
        {hideable.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="lg" className="bg-card">
                <Columns3 data-icon="inline-start" /> Columns
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuLabel>Show columns</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {hideable.map((c) => (
                <DropdownMenuCheckboxItem key={c.id} checked={c.getIsVisible()} onCheckedChange={(v) => c.toggleVisibility(v === true)} onSelect={(e) => e.preventDefault()}>
                  {c.columnDef.meta?.label ?? (typeof c.columnDef.header === "string" ? c.columnDef.header : c.id)}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="lg" className="bg-card" disabled={exporting}>
              {exporting ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <Download data-icon="inline-start" />} Export
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => void runExport("xlsx")}>Excel (.xlsx)</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => void runExport("csv")}>CSV</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  )
}

function Pager({ params, count, pages }: { params: TableParams; count: number; pages: number }) {
  const from = count === 0 ? 0 : (params.page - 1) * params.pageSize + 1
  const to = Math.min(count, params.page * params.pageSize)
  const around = [params.page - 1, params.page, params.page + 1].filter((p) => p >= 1 && p <= pages)
  const shown = [...new Set([1, ...around, pages])].sort((a, b) => a - b)

  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-3 text-sm">
      <p className="text-muted-foreground tabular-nums">
        {count === 0 ? "No results" : `${formatCount(from)}–${formatCount(to)} of ${formatCount(count)}`}
      </p>
      <div className="flex items-center gap-3">
        <label className="flex items-center gap-2 text-muted-foreground max-md:hidden">
          Rows
          <select
            value={params.pageSize}
            onChange={(e) => params.setPageSize(Number(e.target.value))}
            className="h-9 rounded-lg border bg-card px-2 text-sm text-foreground"
          >
            {PAGE_SIZES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon-sm" aria-label="Previous page" disabled={params.page <= 1} onClick={() => params.setPage(params.page - 1)}>
            <ChevronLeft />
          </Button>
          {shown.map((p, i) => (
            <span key={p} className="flex items-center">
              {i > 0 && shown[i - 1] !== p - 1 && <span className="px-1 text-muted-foreground">…</span>}
              <button
                type="button"
                onClick={() => params.setPage(p)}
                aria-current={p === params.page ? "page" : undefined}
                className={cn(
                  "grid h-11 min-w-9 place-items-center rounded-lg px-2 lg:h-8 lg:min-w-8 text-sm font-medium tabular-nums transition-colors",
                  p === params.page ? "bg-primary text-primary-foreground" : "hover:bg-muted",
                )}
              >
                {p}
              </button>
            </span>
          ))}
          <Button variant="ghost" size="icon-sm" aria-label="Next page" disabled={params.page >= pages} onClick={() => params.setPage(params.page + 1)}>
            <ChevronRight />
          </Button>
        </div>
      </div>
    </nav>
  )
}
