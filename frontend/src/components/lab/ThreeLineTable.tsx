import type { ReactNode } from "react";

export interface ThreeLineColumn<TRow = Record<string, unknown>> {
  key: string;
  label: string;
  align?: "left" | "right" | "center";
  render?: (value: unknown, row: TRow) => ReactNode;
}

export interface ThreeLineTableProps<TRow = Record<string, unknown>> {
  tableNumber?: string;
  title: string;
  columns: ThreeLineColumn<TRow>[];
  rows: TRow[];
  note?: string;
  className?: string;
}

const ALIGN_CLASS: Record<"left" | "right" | "center", string> = {
  left: "text-left",
  right: "text-right",
  center: "text-center",
};

/**
 * 标准学术三线表组件：
 * 顶底线加粗、表头下细线、无竖线、数字等宽对齐、支持表题与显著性表注。
 */
export function ThreeLineTable<TRow extends Record<string, unknown>>({
  tableNumber,
  title,
  columns,
  rows,
  note,
  className = "",
}: ThreeLineTableProps<TRow>) {
  return (
    <figure className={`print-break-inside-avoid ${className}`}>
      <figcaption className="mb-2 text-sm font-semibold text-slate-900 text-center">
        {tableNumber ? <span className="mr-2">{tableNumber}</span> : null}
        <span>{title}</span>
      </figcaption>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm tabular-nums text-slate-800">
          <thead>
            <tr className="border-t-2 border-b border-slate-900">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`px-3 py-2 font-semibold text-slate-900 whitespace-nowrap ${
                    ALIGN_CLASS[col.align ?? "right"]
                  }`}
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="border-b-2 border-slate-900">
            {rows.map((row, rowIndex) => (
              <tr
                key={rowIndex}
                className="hover:bg-slate-50/80 transition-colors"
              >
                {columns.map((col) => {
                  const val = row[col.key];
                  return (
                    <td
                      key={col.key}
                      className={`px-3 py-2 whitespace-nowrap ${
                        ALIGN_CLASS[col.align ?? "right"]
                      }`}
                    >
                      {col.render ? col.render(val, row) : String(val ?? "—")}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {note && (
        <p className="mt-2 text-xs text-slate-600 leading-relaxed">{note}</p>
      )}
    </figure>
  );
}
