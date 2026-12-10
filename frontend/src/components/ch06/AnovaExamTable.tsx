import { useEffect, useState } from "react";
import { CheckCircle2, Lock, Unlock } from "lucide-react";
import type { Ch06Summary } from "../../types/lab";

export interface AnovaExamTableProps {
  summary: Ch06Summary;
  resetKey: string;
  onProgressChange?: (passedCount: number, totalCount: number) => void;
}

interface FieldSpec {
  key: "ss_t" | "ss_e" | "ms_t" | "ms_e" | "f_val" | "p_val";
  label: string;
  expected: number;
  tol: number;
  hint: string;
}

/**
 * 上机实训模式专用：可填写核对的 ANOVA 三线表。
 * 学生在 Excel/WPS 计算完后填入 SS_t、SS_e、MS_t、MS_e、F、P，逐格容差判分。
 */
export function AnovaExamTable({
  summary,
  resetKey,
  onProgressChange,
}: AnovaExamTableProps) {
  const [inputs, setInputs] = useState<Record<string, string>>({
    ss_t: "",
    ss_e: "",
    ms_t: "",
    ms_e: "",
    f_val: "",
    p_val: "",
  });
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    setInputs({
      ss_t: "",
      ss_e: "",
      ms_t: "",
      ms_e: "",
      f_val: "",
      p_val: "",
    });
    setChecked(false);
  }, [resetKey]);

  const fields: Record<FieldSpec["key"], FieldSpec> = {
    ss_t: {
      key: "ss_t",
      label: "处理间 SS_t",
      expected: summary.ss_between,
      tol: Math.max(0.1, summary.ss_between * 0.015),
      hint: "SS_t = Σ n_i(x̄_i - x̄..)²，或直接由 Excel 单因素方差分析输出读取",
    },
    ss_e: {
      key: "ss_e",
      label: "组内误差 SS_e",
      expected: summary.ss_within,
      tol: Math.max(0.1, summary.ss_within * 0.015),
      hint: "SS_e 等于 4 个处理组各自的 DEVSQ 之和",
    },
    ms_t: {
      key: "ms_t",
      label: "处理间均方 MS_t",
      expected: summary.ms_between,
      tol: Math.max(0.05, summary.ms_between * 0.015),
      hint: "MS_t = SS_t / df_t = SS_t / 3",
    },
    ms_e: {
      key: "ms_e",
      label: "误差均方 MS_e",
      expected: summary.ms_within,
      tol: Math.max(0.03, summary.ms_within * 0.015),
      hint: "MS_e = SS_e / df_e = SS_e / 20",
    },
    f_val: {
      key: "f_val",
      label: "F 统计量",
      expected: summary.f_value,
      tol: Math.max(0.05, summary.f_value * 0.015),
      hint: "F = MS_t / MS_e",
    },
    p_val: {
      key: "p_val",
      label: "精确 P 值",
      expected: summary.p_value,
      tol: 0.005,
      hint: "在 Excel 中使用 =F.DIST.RT(F值, 3, 20)",
    },
  };

  const isFieldCorrect = (key: FieldSpec["key"]): boolean => {
    const raw = inputs[key];
    const parsed = Number.parseFloat(raw);
    if (!Number.isFinite(parsed)) return false;
    return Math.abs(parsed - fields[key].expected) <= fields[key].tol;
  };

  const allKeys: FieldSpec["key"][] = [
    "ss_t",
    "ss_e",
    "ms_t",
    "ms_e",
    "f_val",
    "p_val",
  ];
  const passedCount = allKeys.filter(isFieldCorrect).length;
  const allPassed = passedCount === allKeys.length;

  useEffect(() => {
    onProgressChange?.(passedCount, allKeys.length);
  }, [passedCount, allKeys.length, onProgressChange]);

  const renderInput = (key: FieldSpec["key"], placeholder: string) => {
    const val = inputs[key];
    const ok = isFieldCorrect(key);
    const showError = checked && val.trim() !== "" && !ok;
    const showMissing = checked && val.trim() === "";
    return (
      <div className="inline-flex flex-col items-end">
        <input
          type="number"
          step="0.0001"
          value={val}
          onChange={(e) =>
            setInputs((prev) => ({ ...prev, [key]: e.target.value }))
          }
          placeholder={placeholder}
          aria-label={fields[key].label}
          className={`w-28 px-2 py-1 rounded border text-right font-mono text-xs tabular-nums focus:outline-none focus:ring-2 ${
            ok
              ? "border-emerald-400 bg-emerald-50/70 text-emerald-900 focus:ring-emerald-300"
              : showError || showMissing
              ? "border-rose-400 bg-rose-50/70 text-rose-900 focus:ring-rose-300"
              : "border-slate-300 bg-white text-slate-900 focus:ring-indigo-300"
          }`}
        />
        {showError && (
          <span className="text-[10px] text-rose-600 mt-0.5 max-w-36 text-right leading-tight">
            {fields[key].hint}
          </span>
        )}
      </div>
    );
  };

  return (
    <section className="bg-white rounded-xl border border-cyan-300 shadow-2xs p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          {allPassed ? (
            <Unlock className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <Lock className="h-5 w-5 text-cyan-700 shrink-0 mt-0.5" />
          )}
          <div>
            <h3 className="text-base font-bold text-slate-900">
              上机实训核心任务：填写单因素 ANOVA 三线表并自动判分（30 分）
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              实训模式下隐藏参考结果。请将你的专属数据复制进 Excel/WPS 完成计算后，填入下方 6 个关键单元格（允许 ±1.5% 舍入误差）：
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-cyan-50 text-cyan-800 border border-cyan-200 tabular-nums">
            已通过 {passedCount} / 6 格
          </span>
          <button
            type="button"
            onClick={() => setChecked(true)}
            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 cursor-pointer"
          >
            核对填空
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm tabular-nums text-slate-800">
          <thead>
            <tr className="border-t-2 border-b border-slate-900">
              <th className="px-3 py-2 text-left font-semibold">变异来源</th>
              <th className="px-3 py-2 text-right font-semibold">平方和 (SS)</th>
              <th className="px-3 py-2 text-center font-semibold">自由度 (df)</th>
              <th className="px-3 py-2 text-right font-semibold">均方 (MS)</th>
              <th className="px-3 py-2 text-right font-semibold">F 值</th>
              <th className="px-3 py-2 text-right font-semibold">P 值</th>
            </tr>
          </thead>
          <tbody className="border-b-2 border-slate-900">
            <tr>
              <td className="px-3 py-2.5 font-medium">处理间（不同饲料）</td>
              <td className="px-3 py-2.5 text-right">
                {renderInput("ss_t", "填入 SS_t")}
              </td>
              <td className="px-3 py-2.5 text-center">{summary.df_between}</td>
              <td className="px-3 py-2.5 text-right">
                {renderInput("ms_t", "填入 MS_t")}
              </td>
              <td className="px-3 py-2.5 text-right">
                {renderInput("f_val", "填入 F 值")}
              </td>
              <td className="px-3 py-2.5 text-right">
                {renderInput("p_val", "填入 P 值")}
              </td>
            </tr>
            <tr>
              <td className="px-3 py-2.5 font-medium">组内（随机误差）</td>
              <td className="px-3 py-2.5 text-right">
                {renderInput("ss_e", "填入 SS_e")}
              </td>
              <td className="px-3 py-2.5 text-center">{summary.df_within}</td>
              <td className="px-3 py-2.5 text-right">
                {renderInput("ms_e", "填入 MS_e")}
              </td>
              <td className="px-3 py-2.5 text-right text-slate-400">—</td>
              <td className="px-3 py-2.5 text-right text-slate-400">—</td>
            </tr>
            <tr>
              <td className="px-3 py-2.5 font-medium">总变异</td>
              <td className="px-3 py-2.5 text-right font-mono text-slate-600">
                {summary.ss_total.toFixed(4)}
              </td>
              <td className="px-3 py-2.5 text-center">{summary.df_total}</td>
              <td className="px-3 py-2.5 text-right text-slate-400">—</td>
              <td className="px-3 py-2.5 text-right text-slate-400">—</td>
              <td className="px-3 py-2.5 text-right text-slate-400">—</td>
            </tr>
          </tbody>
        </table>
      </div>

      {allPassed ? (
        <div className="flex items-center gap-2 rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs text-emerald-800 font-medium">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>
            全部 6 项方差分析统计量核对通过！下方已为你解锁完整期刊规范三线表与 LSD / Duncan 多重比较结果。
          </span>
        </div>
      ) : (
        <p className="text-xs text-slate-500">
          提示：已知总变异 SS_T = {summary.ss_total.toFixed(4)} 可用来验算{" "}
          <code>SS_t + SS_e = SS_T</code>。完成全部 6 格核对后自动解锁下方完整报告；如需讲课演示可切换顶部「课堂演示」模式。
        </p>
      )}
    </section>
  );
}
