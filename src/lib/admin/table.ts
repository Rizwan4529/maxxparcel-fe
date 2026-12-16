import {
  columnVisibilityFeature,
  createColumnHelper,
  rowSelectionFeature,
  rowSortingFeature,
  tableFeatures,
  type CellData,
  type ColumnDef,
  type RowData,
  type TableFeatures,
} from "@tanstack/react-table"

/** The features every admin table has: server-side sorting, row selection for bulk actions, hideable columns. */
export const adminTableFeatures = tableFeatures({ rowSortingFeature, rowSelectionFeature, columnVisibilityFeature })

type Features = typeof adminTableFeatures

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AdminColumn<T extends RowData> = ColumnDef<Features, T, any>

export const adminColumnHelper = <T extends RowData>() => createColumnHelper<Features, T>()

declare module "@tanstack/table-core" {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<in out TFeatures extends TableFeatures, in out TData extends RowData, TValue extends CellData = CellData> {
    /** Name in the column menu and the export header (defaults to the header text) */
    label?: string
    /** Value written to CSV / Excel (defaults to the accessor value) */
    exportValue?: (row: TData) => string | number | null | undefined
    /** Extra classes for this column's cells (e.g. "text-right") */
    className?: string
    /** Not offered in the export */
    noExport?: boolean
    /** More export columns written right after this one (e.g. the email next to a name cell) */
    alsoExport?: { header: string; value: (row: TData) => string | number | null | undefined }[]
  }
}

export type ExportColumn<T> = { header: string; value: (row: T) => string | number | null | undefined }

const csvCell = (v: string | number | null | undefined) => {
  const s = v === null || v === undefined ? "" : String(v)
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  document.body.append(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const stamp = () => new Date().toISOString().slice(0, 10)

/** CSV with a BOM so Excel opens accents and symbols correctly. */
export function exportCsv<T>(name: string, columns: ExportColumn<T>[], rows: T[]) {
  const lines = [columns.map((c) => csvCell(c.header)).join(","), ...rows.map((r) => columns.map((c) => csvCell(c.value(r))).join(","))]
  download(new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" }), `${name}-${stamp()}.csv`)
}

/** An .xlsx with a bold, frozen header row and sensible column widths (exceljs loads only when used). */
export async function exportExcel<T>(name: string, columns: ExportColumn<T>[], rows: T[]) {
  const { default: ExcelJS } = await import("exceljs")
  const book = new ExcelJS.Workbook()
  const sheet = book.addWorksheet(name.slice(0, 31))
  sheet.columns = columns.map((c) => ({
    header: c.header,
    key: c.header,
    width: Math.min(48, Math.max(c.header.length + 2, ...rows.slice(0, 200).map((r) => String(c.value(r) ?? "").length + 2))),
  }))
  rows.forEach((r) => sheet.addRow(columns.map((c) => c.value(r) ?? "")))
  sheet.getRow(1).font = { bold: true }
  sheet.views = [{ state: "frozen", ySplit: 1 }]
  const buffer = await book.xlsx.writeBuffer()
  download(new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `${name}-${stamp()}.xlsx`)
}

export type Sheet = { name: string; columns: string[]; rows: (string | number | null | undefined)[][] }

/** One .xlsx with a sheet per table (bold frozen headers, numbers kept as numbers so Excel can chart them). */
export async function exportWorkbook(name: string, sheets: Sheet[]) {
  const { default: ExcelJS } = await import("exceljs")
  const book = new ExcelJS.Workbook()
  for (const s of sheets) {
    const sheet = book.addWorksheet(s.name.slice(0, 31))
    sheet.columns = s.columns.map((header, i) => ({
      header,
      key: String(i),
      width: Math.min(48, Math.max(header.length + 2, ...s.rows.slice(0, 200).map((r) => String(r[i] ?? "").length + 2))),
    }))
    s.rows.forEach((r) => sheet.addRow(r.map((v) => v ?? "")))
    sheet.getRow(1).font = { bold: true }
    sheet.views = [{ state: "frozen", ySplit: 1 }]
  }
  const buffer = await book.xlsx.writeBuffer()
  download(new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `${name}-${stamp()}.xlsx`)
}
