import { useState } from "react";
import { Check, Copy, Download, Fingerprint, RefreshCw } from "lucide-react";
import type { DatasetResponse } from "../../types/lab";

export interface DatasetPanelProps<TSummary = Record<string, unknown>> {
  dataset: DatasetResponse<TSummary> | null;
  loading?: boolean;
  error?: string | null;
  onReload?: () => void;
}

function escapeCsvCell(value: string | number | undefined): string {
  const str = String(value ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * 展示当前学号专属生成数据集，支持一键复制（TSV 直接粘贴进 Excel/WPS）与导出 CSV。
 */
export function DatasetPanel<TSummary = Record<string, unknown>>({
  dataset,
  loading = false,
  error = null,
  onReload,
}: DatasetPanelProps<TSummary>) {
  const [copied, setCopied] = useState(false);

  const handleCopyTsv = async () => {
    if (!dataset) return;
    const header = dataset.columns.map((c) => c.label).join("\t");
    const lines = dataset.rows.map((row) =>
      dataset.columns.map((c) => String(row[c.key] ?? "")).join("\t")
    );
    const tsv = [header, ...lines].join("\n");
    await navigator.clipboard.writeText(tsv);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2400);
  };

  const handleExportCsv = () => {
    if (!dataset) return;
    const header = dataset.columns.map((c) => escapeCsvCell(c.label)).join(",");
    const lines = dataset.rows.map((row) =>
      dataset.columns.map((c) => escapeCsvCell(row[c.key])).join(",")
    );
    // 添加 UTF-8 BOM，确保 Windows 下 Excel / WPS 打开中文不乱码
    const csvContent = "\uFEFF" + [header, ...lines].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${dataset.lab_id}_${dataset.student_id}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <section className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold text-slate-900">
              {dataset?.title ?? "专属实验数据集"}
            </h3>
            {dataset && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-cyan-50 text-cyan-800 border border-cyan-200 tabular-nums">
                <Fingerprint className="h-3 w-3" />
                学号 {dataset.student_id} · 种子 {dataset.seed_hex}
              </span>
            )}
          </div>
          {dataset?.subtitle && (
            <p className="mt-1 text-xs text-slate-500">{dataset.subtitle}</p>
          )}
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          {onReload && (
            <button
              type="button"
              onClick={onReload}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>刷新</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleCopyTsv()}
            disabled={!dataset || loading}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 ${
              copied
                ? "bg-emerald-600 text-white"
                : "bg-indigo-600 text-white hover:bg-indigo-700"
            }`}
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>已复制，可直贴 Excel/WPS</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>一键复制（进 Excel/WPS）</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!dataset || loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>导出 CSV</span>
          </button>
        </div>
      </div>

      <div className="p-5">
        {error ? (
          <div className="p-4 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
            数据集加载失败：{error}
          </div>
        ) : loading || !dataset ? (
          <div className="py-10 text-center text-sm text-slate-500">
            正在根据学号生成确定性实验数据...
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full border-collapse text-sm tabular-nums">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  {dataset.columns.map((col) => (
                    <th
                      key={col.key}
                      className={`px-3.5 py-2.5 font-semibold text-slate-700 whitespace-nowrap ${
                        col.align === "center"
                          ? "text-center"
                          : col.align === "left"
                          ? "text-left"
                          : "text-right"
                      }`}
                    >
                      {col.label}
                      {col.unit ? (
                        <span className="ml-1 text-xs font-normal text-slate-400">
                          ({col.unit})
                        </span>
                      ) : null}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dataset.rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70">
                    {dataset.columns.map((col) => (
                      <td
                        key={col.key}
                        className={`px-3.5 py-2 text-slate-800 whitespace-nowrap ${
                          col.align === "center"
                            ? "text-center font-medium text-slate-500"
                            : col.align === "left"
                            ? "text-left"
                            : "text-right font-mono"
                        }`}
                      >
                        {row[col.key]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
