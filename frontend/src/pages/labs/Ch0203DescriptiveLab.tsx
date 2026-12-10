import { useCallback, useEffect, useMemo, useState } from "react";
import { BarChart3, SlidersHorizontal } from "lucide-react";
import type * as echarts from "echarts";
import { api } from "../../api/client";
import {
  DatasetPanel,
  ExcelFormulaInput,
  MathFormula,
  ThreeLineTable,
} from "../../components/lab";
import { EChartBox } from "../../components/lab/EChartBox";
import { LabSubmitCard } from "../../components/lab/LabSubmitCard";
import { useStudentSession } from "../../context/SessionContext";
import type {
  Ch0203Summary,
  DatasetResponse,
  SubmissionRecord,
} from "../../types/lab";

function computeStats(arr: number[]) {
  const sorted = [...arr].sort((a, b) => a - b);
  const n = sorted.length;
  const mean = sorted.reduce((s, v) => s + v, 0) / n;
  const median =
    n % 2 === 1
      ? sorted[(n - 1) / 2]
      : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
  const variance =
    sorted.reduce((s, v) => s + (v - mean) ** 2, 0) / Math.max(1, n - 1);
  const std = Math.sqrt(variance);
  const cv = (std / mean) * 100;
  return { mean, median, std, cv };
}

export function Ch0203DescriptiveLab() {
  const { student } = useStudentSession();
  const [dataset, setDataset] =
    useState<DatasetResponse<Ch0203Summary> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<SubmissionRecord[]>([]);

  // 离群值注入交互（0 表示不注入，>0 表示额外加入一个极端观测值）
  const [outlierDelta, setOutlierDelta] = useState(0);
  const [formulaScores, setFormulaScores] = useState<Record<string, boolean>>({
    mean: false,
    median: false,
    std: false,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ds, subs] = await Promise.all([
        api.getLabDataset<Ch0203Summary>("ch02-03", student.student_id),
        api.listStudentSubmissions(student.student_id).catch(() => []),
      ]);
      setDataset(ds);
      setHistory(subs.filter((s) => s.lab_id === "ch02-03"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载实验数据失败");
    } finally {
      setLoading(false);
    }
  }, [student.student_id]);

  useEffect(() => {
    setOutlierDelta(0);
    setFormulaScores({ mean: false, median: false, std: false });
    void loadData();
  }, [loadData]);

  const summary = dataset?.summary;

  const outlierStats = useMemo(() => {
    if (!summary) return null;
    if (outlierDelta === 0) {
      return {
        mean: summary.mean,
        median: summary.median,
        std: summary.std,
        cv: summary.cv,
        injectedValue: null as number | null,
      };
    }
    const injectedValue = Number((summary.max + outlierDelta).toFixed(2));
    const stats = computeStats([...summary.values, injectedValue]);
    return { ...stats, injectedValue };
  }, [summary, outlierDelta]);

  const histogramOption = useMemo<echarts.EChartsOption | null>(() => {
    if (!summary) return null;
    return {
      tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
      grid: { left: 48, right: 24, top: 32, bottom: 48 },
      xAxis: {
        type: "category",
        name: "体重区间 (kg)",
        nameLocation: "middle",
        nameGap: 30,
        data: summary.histogram_bins.map((b) => b.label),
        axisLabel: { color: "#334155", fontSize: 11 },
      },
      yAxis: {
        type: "value",
        name: "频数 (头)",
        minInterval: 1,
        splitLine: { lineStyle: { color: "#f1f5f9" } },
      },
      series: [
        {
          name: "频数",
          type: "bar",
          barWidth: "56%",
          data: summary.histogram_bins.map((b) => b.count),
          itemStyle: {
            color: "#4f46e5",
            borderRadius: [5, 5, 0, 0],
            opacity: 0.88,
          },
        },
      ],
    };
  }, [summary]);

  const score = useMemo(() => {
    const passed = Object.values(formulaScores).filter(Boolean).length;
    const outlierBonus = outlierDelta > 0 ? 10 : 0;
    return Math.min(100, Math.round((passed / 3) * 90) + outlierBonus);
  }, [formulaScores, outlierDelta]);

  return (
    <div className="space-y-6">
      <section className="bg-white rounded-xl border border-slate-200 p-6 shadow-2xs flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600">
            <BarChart3 className="h-4 w-4" />
            <span>第 2–3 章实验 · 资料整理与描述统计</span>
          </div>
          <h1 className="text-xl font-bold text-slate-900">
            60 日龄商品猪体重频数分布与描述统计量实训
          </h1>
          <p className="text-sm text-slate-600 max-w-3xl">
            通过个人专属 24 头抽样数据完成频数直方图观察、离群值稳健性对比实验及
            Excel 描述统计函数校验，生成规范描述统计三线表。
          </p>
        </div>
        <div className="rounded-lg bg-slate-50 border border-slate-200 px-4 py-2.5 text-right tabular-nums">
          <div className="text-xs text-slate-500">当前实训得分</div>
          <div className="text-2xl font-bold text-indigo-600">
            {score}{" "}
            <span className="text-sm font-normal text-slate-400">/ 100</span>
          </div>
        </div>
      </section>

      <DatasetPanel
        dataset={dataset}
        loading={loading}
        error={error}
        onReload={() => void loadData()}
      />

      {/* 频数直方图 + 离群值敏感度互动实验 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-base font-semibold text-slate-900">
              体重次数分布直方图（6 组等距分组）
            </h3>
            {summary && (
              <span className="text-xs text-slate-500 tabular-nums">
                全距 R = {summary.range.toFixed(2)} kg
              </span>
            )}
          </div>
          <EChartBox
            option={histogramOption}
            ariaLabel="60日龄商品猪体重频数直方图"
          />
        </section>

        <section className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-4">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-indigo-600" />
            <h3 className="text-base font-semibold text-slate-900">
              离群值敏感度互动对比
            </h3>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            向右拖动滑块，在样本中额外混入 1 个极端大值（如录入错位），观察
            <strong>算术平均数 / 标准差</strong> 与 <strong>中位数</strong>{" "}
            的抗干扰能力差异：
          </p>

          <div className="space-y-2">
            <div className="flex justify-between text-xs font-medium text-slate-700 tabular-nums">
              <span>额外注入离群偏移量</span>
              <span className="text-indigo-700">
                {outlierDelta === 0
                  ? "未注入（原始 n=24）"
                  : `+${outlierDelta} kg（新增值 ${outlierStats?.injectedValue} kg）`}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={30}
              step={2}
              value={outlierDelta}
              onChange={(e) => setOutlierDelta(Number(e.target.value))}
              className="w-full accent-indigo-600"
            />
          </div>

          {summary && outlierStats && (
            <div className="grid grid-cols-2 gap-3 pt-1 tabular-nums">
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                <div className="text-[11px] text-slate-500">平均数 x̄ (kg)</div>
                <div className="text-lg font-bold text-slate-900 mt-0.5">
                  {outlierStats.mean.toFixed(2)}
                </div>
                <div className="text-[11px] text-indigo-600">
                  变化 {(outlierStats.mean - summary.mean >= 0 ? "+" : "")}
                  {(outlierStats.mean - summary.mean).toFixed(2)}
                </div>
              </div>

              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                <div className="text-[11px] text-slate-500">中位数 M (kg)</div>
                <div className="text-lg font-bold text-slate-900 mt-0.5">
                  {outlierStats.median.toFixed(2)}
                </div>
                <div className="text-[11px] text-emerald-700">
                  变化 {(outlierStats.median - summary.median >= 0 ? "+" : "")}
                  {(outlierStats.median - summary.median).toFixed(2)}
                </div>
              </div>

              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                <div className="text-[11px] text-slate-500">标准差 s (kg)</div>
                <div className="text-lg font-bold text-slate-900 mt-0.5">
                  {outlierStats.std.toFixed(2)}
                </div>
                <div className="text-[11px] text-rose-600">
                  变化 {(outlierStats.std - summary.std >= 0 ? "+" : "")}
                  {(outlierStats.std - summary.std).toFixed(2)}
                </div>
              </div>

              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                <div className="text-[11px] text-slate-500">变异系数 CV (%)</div>
                <div className="text-lg font-bold text-slate-900 mt-0.5">
                  {outlierStats.cv.toFixed(2)}%
                </div>
                <div className="text-[11px] text-slate-500">
                  原始 {summary.cv.toFixed(2)}%
                </div>
              </div>
            </div>
          )}

          <div className="rounded-lg bg-slate-50 border border-slate-100 p-3">
            <MathFormula
              latex="s = \sqrt{\frac{\sum(x_i-\bar{x})^2}{n-1}}, \quad CV = \frac{s}{\bar{x}} \times 100\%"
              displayMode
            />
          </div>
        </section>
      </div>

      {/* Excel 函数实训 */}
      <section className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Excel / WPS 描述统计函数校验（90 分 + 离群互动 10 分）
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              假设复制上表粘贴到 A1:B25（B2:B25 为 24 头猪体重），请输入对应函数算式：
            </p>
          </div>
          <span className="text-xs text-slate-600 tabular-nums">
            通过 {Object.values(formulaScores).filter(Boolean).length} / 3 题
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <ExcelFormulaInput
            title="1. 样本算术平均数"
            prompt="计算 B2:B25 体重数据的算术平均数："
            expectedFormulas={["=AVERAGE(B2:B25)"]}
            placeholder="=AVERAGE(B2:B25)"
            onValidate={(_, ok) =>
              setFormulaScores((prev) => ({ ...prev, mean: ok }))
            }
          />
          <ExcelFormulaInput
            title="2. 样本中位数"
            prompt="计算 B2:B25 体重数据的中位数（用于抗极端值对照）："
            expectedFormulas={["=MEDIAN(B2:B25)"]}
            placeholder="=MEDIAN(B2:B25)"
            onValidate={(_, ok) =>
              setFormulaScores((prev) => ({ ...prev, median: ok }))
            }
          />
          <ExcelFormulaInput
            title="3. 样本标准差 s"
            prompt="计算 B2:B25 的无偏样本标准差（分母为 n-1）："
            expectedFormulas={["=STDEV.S(B2:B25)", "=STDEV(B2:B25)"]}
            placeholder="=STDEV.S(B2:B25)"
            hintText="推荐使用 STDEV.S(B2:B25)，同时兼容旧版函数 STDEV(B2:B25)。"
            onValidate={(_, ok) =>
              setFormulaScores((prev) => ({ ...prev, std: ok }))
            }
          />
        </div>
      </section>

      {/* 标准学术三线表 */}
      {summary && (
        <section className="bg-white rounded-xl border border-slate-200 p-6 shadow-2xs grid grid-cols-1 lg:grid-cols-2 gap-8">
          <ThreeLineTable
            tableNumber="表 2-1"
            title={`60 日龄商品猪体重描述统计表（学号 ${student.student_id}）`}
            columns={[
              { key: "metric", label: "统计指标", align: "left" },
              { key: "value", label: "计算结果", align: "right" },
              { key: "unit", label: "单位", align: "center" },
            ]}
            rows={[
              { metric: "样本量 (n)", value: summary.n, unit: "头" },
              { metric: "算术平均数 (x̄)", value: summary.mean.toFixed(2), unit: "kg" },
              { metric: "中位数 (M)", value: summary.median.toFixed(2), unit: "kg" },
              { metric: "样本标准差 (s)", value: summary.std.toFixed(2), unit: "kg" },
              { metric: "变异系数 (CV)", value: `${summary.cv.toFixed(2)}%`, unit: "%" },
              {
                metric: "四分位距 (IQR = Q₃ - Q₁)",
                value: summary.iqr.toFixed(2),
                unit: "kg",
              },
              {
                metric: "最小值 ~ 最大值",
                value: `${summary.min.toFixed(2)} ~ ${summary.max.toFixed(2)}`,
                unit: "kg",
              },
            ]}
            note="注：变异系数 CV 可消除量纲与均数大小影响，常用于不同性状或不同生长阶段整齐度比较。"
          />

          <ThreeLineTable
            tableNumber="表 2-2"
            title="体重频数分布表（6 组等距）"
            columns={[
              { key: "label", label: "组段 (kg)", align: "left" },
              { key: "count", label: "频数 (头)", align: "right" },
              { key: "rel_freq", label: "频率 (%)", align: "right" },
            ]}
            rows={summary.histogram_bins.map((b) => ({
              label: b.label,
              count: b.count,
              rel_freq: `${(b.rel_freq * 100).toFixed(1)}%`,
            }))}
            note={`注：合计 n = ${summary.n} 头，频率之和为 100.0%。`}
          />
        </section>
      )}

      <LabSubmitCard
        labId="ch02-03"
        student={student}
        score={score}
        disabled={!dataset}
        history={history}
        payload={{
          seed_hex: dataset?.seed_hex,
          formula_checks: formulaScores,
          outlier_tested: outlierDelta > 0,
        }}
        onSubmitted={(rec) => setHistory((prev) => [rec, ...prev])}
      />
    </div>
  );
}
