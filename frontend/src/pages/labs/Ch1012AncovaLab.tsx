import { useCallback, useEffect, useMemo, useState } from "react";
import { BookOpen, Sparkles } from "lucide-react";
import type * as echarts from "echarts";
import { api } from "../../api/client";
import {
  DatasetPanel,
  ExcelFormulaInput,
  HypothesisStepper,
  MathFormula,
  ThreeLineTable,
} from "../../components/lab";
import { EChartBox } from "../../components/lab/EChartBox";
import type { HypothesisResult } from "../../components/lab/HypothesisStepper";
import { LabSubmitCard } from "../../components/lab/LabSubmitCard";
import { useStudentSession } from "../../context/SessionContext";
import { useWorkbench } from "../../context/WorkbenchContext";
import type {
  Ch1012Summary,
  DatasetResponse,
  SubmissionRecord,
} from "../../types/lab";

const GROUP_COLORS = ["#64748b", "#0891b2", "#4f46e5"];

export function Ch1012AncovaLab() {
  const { student } = useStudentSession();
  const { mode } = useWorkbench();
  const [dataset, setDataset] =
    useState<DatasetResponse<Ch1012Summary> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<SubmissionRecord[]>([]);

  const [showParallelLines, setShowParallelLines] = useState(true);
  const [formulaScores, setFormulaScores] = useState<Record<string, boolean>>({
    cov: false,
    rand: false,
  });
  const [hypothesisResult, setHypothesisResult] =
    useState<HypothesisResult | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ds, subs] = await Promise.all([
        api.getLabDataset<Ch1012Summary>("ch10-12", student.student_id),
        api.listStudentSubmissions(student.student_id).catch(() => []),
      ]);
      setDataset(ds);
      setHistory(subs.filter((s) => s.lab_id === "ch10-12"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载实验数据失败");
    } finally {
      setLoading(false);
    }
  }, [student.student_id]);

  useEffect(() => {
    setFormulaScores({ cov: false, rand: false });
    void loadData();
  }, [loadData]);

  const summary = dataset?.summary;

  const ancovaChartOption = useMemo<echarts.EChartsOption | null>(() => {
    if (!summary) return null;
    const allX = summary.group_stats.flatMap((g) => g.points.map((p) => p[0]));
    const minX = Math.floor(Math.min(...allX) - 1);
    const maxX = Math.ceil(Math.max(...allX) + 1);

    const series: echarts.SeriesOption[] = [];
    summary.group_stats.forEach((g, idx) => {
      const color = GROUP_COLORS[idx % GROUP_COLORS.length];
      series.push({
        name: g.label,
        type: "scatter",
        symbolSize: 10,
        data: g.points,
        itemStyle: { color, borderColor: "#fff", borderWidth: 1.5 },
      });

      if (showParallelLines) {
        const yAtMin =
          g.mean_y_adj + summary.slope_beta * (minX - summary.grand_x);
        const yAtMax =
          g.mean_y_adj + summary.slope_beta * (maxX - summary.grand_x);
        series.push({
          name: `${g.label} 回归线`,
          type: "line",
          showSymbol: false,
          silent: true,
          data: [
            [minX, Number(yAtMin.toFixed(2))],
            [maxX, Number(yAtMax.toFixed(2))],
          ],
          lineStyle: { color, width: 2, type: "solid" },
        });
      }
    });

    return {
      tooltip: {
        trigger: "item",
        formatter: (params: unknown) => {
          const p = params as { seriesName?: string; value?: [number, number] };
          if (!p.value) return "";
          return `${p.seriesName}<br/>初始体重 x: ${p.value[0]} kg<br/>30天末重 y: ${p.value[1]} kg`;
        },
      },
      legend: {
        top: 4,
        data: summary.group_stats.map((g) => g.label),
        textStyle: { fontSize: 12 },
      },
      grid: { left: 56, right: 24, top: 38, bottom: 46 },
      xAxis: {
        type: "value",
        name: "初始体重 x (kg)",
        nameLocation: "middle",
        nameGap: 28,
        min: minX,
        max: maxX,
      },
      yAxis: {
        type: "value",
        name: "30 天末重 y (kg)",
        scale: true,
        splitLine: { lineStyle: { color: "#f1f5f9" } },
      },
      series,
    };
  }, [summary, showParallelLines]);

  const hypothesisConfig = useMemo(() => {
    if (!summary) return null;
    const anc = summary.ancova;
    const correctDecision: "reject_01" | "reject_05" | "fail_to_reject" =
      anc.p_value < 0.01
        ? "reject_01"
        : anc.p_value < 0.05
        ? "reject_05"
        : "fail_to_reject";
    const isSig = anc.p_value < 0.05;
    return {
      h0Options: [
        {
          id: "h0_adj_eq",
          label: "H₀: 扣除初始体重影响后，3 种育肥日粮的矫正总体末重均数相等；Hₐ: 不全相等",
          latex: "H_0: \\tau_A = \\tau_B = \\tau_C = 0, \\quad H_A: \\text{至少有一项 } \\tau_i \\ne 0",
        },
        {
          id: "h0_beta0",
          label: "H₀: 初始体重与末重完全无关且各组末重均为 0",
          latex: "H_0: \\beta = 0, \\mu = 0",
        },
      ],
      correctH0Id: "h0_adj_eq",
      statLabel: "ANCOVA F 值",
      expectedStat: anc.f_value,
      expectedPValue: anc.p_value,
      statTolerance: 0.1,
      pTolerance: 0.005,
      correctDecision,
      conclusionOptions: [
        {
          id: "conc_sig",
          label: `经初始体重协方差矫正后，误差均方由 ${summary.raw_anova.ms_err.toFixed(
            2
          )} 降至 ${anc.ms_err.toFixed(2)}（降幅 ${summary.error_reduction_pct.toFixed(
            1
          )}%），3 种育肥日粮对育肥羊 30 天末重存在统计学${
            anc.p_value < 0.01 ? "极显著" : "显著"
          }影响（F=${anc.f_value.toFixed(2)}, P=${anc.p_value.toFixed(4)}）。`,
        },
        {
          id: "conc_ns",
          label: `经初始体重协方差矫正后，3 种育肥日粮对育肥羊 30 天末重仍无显著差异（F=${anc.f_value.toFixed(
            2
          )}, P=${anc.p_value.toFixed(4)} ≥ 0.05）。`,
        },
      ],
      correctConclusionId: isSig ? "conc_sig" : "conc_ns",
    };
  }, [summary]);

  const score = useMemo(() => {
    const formulaPassed = Object.values(formulaScores).filter(Boolean).length;
    const formulaPts = Math.round((formulaPassed / 2) * 40);
    const stepPts = ((hypothesisResult?.completedSteps ?? 0) / 4) * 60;
    return Math.round(formulaPts + stepPts);
  }, [formulaScores, hypothesisResult]);

  return (
    <div className="space-y-6">
      <section className="bg-white rounded-xl border border-slate-200 p-6 shadow-2xs flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600">
            <BookOpen className="h-4 w-4" />
            <span>第 10 / 12 章实验 · 虚拟动物试验设计与协方差矫正</span>
          </div>
          <h1 className="text-xl font-bold text-slate-900">
            育肥羊日粮试验：初始体重协方差分析（ANCOVA）误差缩减对比
          </h1>
          <p className="text-sm text-slate-600 max-w-3xl">
            动物个体初始体重差异往往会掩盖真实的日粮处理效应。本实验对比直接单因素
            ANOVA 与引入初始体重协变量（ANCOVA）后的误差均方（MSₑ）变化与矫正均数。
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

      {/* 误差缩减核心指标亮点条 */}
      {summary && (
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4 tabular-nums">
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs">
            <div className="text-xs text-slate-500">未矫正 ANOVA 误差均方 MSₑ</div>
            <div className="text-2xl font-bold text-slate-700 mt-1">
              {summary.raw_anova.ms_err.toFixed(3)}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              F = {summary.raw_anova.f_value.toFixed(2)}, P ={" "}
              {summary.raw_anova.p_value.toFixed(4)}
            </div>
          </div>
          <div className="bg-white rounded-xl border border-indigo-200 p-4 shadow-2xs">
            <div className="text-xs text-indigo-600 font-medium">
              协方差矫正 ANCOVA 误差均方 MSₑ
            </div>
            <div className="text-2xl font-bold text-indigo-700 mt-1">
              {summary.ancova.ms_err.toFixed(3)}
            </div>
            <div className="text-xs text-indigo-600 mt-1">
              F = {summary.ancova.f_value.toFixed(2)}, P ={" "}
              {summary.ancova.p_value.toFixed(6)}
            </div>
          </div>
          <div className="bg-emerald-50 rounded-xl border border-emerald-200 p-4 shadow-2xs">
            <div className="inline-flex items-center gap-1 text-xs text-emerald-700 font-medium">
              <Sparkles className="h-3.5 w-3.5" />
              <span>试验误差均方缩减幅度</span>
            </div>
            <div className="text-2xl font-bold text-emerald-700 mt-1">
              -{summary.error_reduction_pct.toFixed(1)}%
            </div>
            <div className="text-xs text-emerald-700/80 mt-1">
              公共回归斜率 b = {summary.slope_beta.toFixed(3)} kg/kg
            </div>
          </div>
        </section>
      )}

      <DatasetPanel
        dataset={dataset}
        loading={loading}
        error={error}
        onReload={() => void loadData()}
      />

      {/* ANCOVA 平行回归图 + 模型公式 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-slate-900">
              初始体重 (x) — 末重 (y) 平行回归协方差散点图
            </h3>
            <label className="no-print inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={showParallelLines}
                onChange={(e) => setShowParallelLines(e.target.checked)}
                className="accent-indigo-600"
              />
              <span>显示组内平行回归线</span>
            </label>
          </div>
          <EChartBox
            option={ancovaChartOption}
            ariaLabel="协方差分析平行回归散点图"
          />
        </section>

        <section className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-3">
          <h3 className="text-base font-semibold text-slate-900">
            协方差分析线性模型与矫正均数公式
          </h3>
          <div className="rounded-lg bg-slate-50 border border-slate-100 p-3">
            <div className="text-xs text-slate-500 mb-1">协方差统计模型</div>
            <MathFormula
              latex="y_{ij} = \mu + \tau_i + \beta(x_{ij} - \bar{x}_{..}) + \varepsilon_{ij}"
              displayMode
            />
          </div>
          <div className="rounded-lg bg-slate-50 border border-slate-100 p-3">
            <div className="text-xs text-slate-500 mb-1">
              处理组矫正平均数（对齐至共同初始体重{" "}
              <MathFormula latex="\bar{x}_{..}" />）
            </div>
            <MathFormula
              latex="\hat{y}_{i,\text{adj}} = \bar{y}_i - b(\bar{x}_i - \bar{x}_{..})"
              displayMode
            />
          </div>
          <p className="text-xs text-slate-500 leading-relaxed">
            试验设计中可通过“随机区组（局部控制）”事先平衡初重，或在统计阶段通过“协方差矫正（ANCOVA）”事后剔除初重线性变异，显著提升处理间比较的灵敏度。
          </p>
        </section>
      </div>

      {/* Excel 函数实训 */}
      <section className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Excel / WPS 试验设计与协方差函数实训（40 分）
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              假设复制数据粘贴到 A1:E19（D2:D19 为初始体重 x，E2:E19 为末重 y）：
            </p>
          </div>
          <span className="text-xs text-slate-600 tabular-nums">
            通过 {Object.values(formulaScores).filter(Boolean).length} / 2 题
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <ExcelFormulaInput
            title="1. 初始体重与末重的样本协方差"
            prompt="计算 D2:D19 与 E2:E19 之间的样本协方差："
            expectedFormulas={[
              "=COVARIANCE.S(D2:D19,E2:E19)",
              "=COVARIANCE.S(E2:E19,D2:D19)",
            ]}
            placeholder="=COVARIANCE.S(D2:D19, E2:E19)"
            hintText="样本协方差使用 COVARIANCE.S(数组1, 数组2)（分母为 n-1）。"
            onValidate={(_, ok) =>
              setFormulaScores((prev) => ({ ...prev, cov: ok }))
            }
          />
          <ExcelFormulaInput
            title="2. 随机化分组辅助随机数函数"
            prompt="在动物试验随机分组时，写出生成 [0, 1) 均匀分布随机数的 Excel 函数："
            expectedFormulas={["=RAND()"]}
            placeholder="=RAND()"
            hintText="在辅助列输入 =RAND() 后按随机数列排序即可实现完全随机或区组内随机化。"
            onValidate={(_, ok) =>
              setFormulaScores((prev) => ({ ...prev, rand: ok }))
            }
          />
        </div>
      </section>

      {/* 双三线表：矫正均数对比 + ANOVA vs ANCOVA 对比 */}
      {summary && (
        <section className="bg-white rounded-xl border border-slate-200 p-6 shadow-2xs space-y-8">
          <ThreeLineTable
            tableNumber="表 12-1"
            title={`3 种育肥日粮原始末重均数与协方差矫正均数对比表（学号 ${student.student_id}）`}
            columns={[
              { key: "label", label: "日粮处理", align: "left" },
              { key: "n", label: "样本量 n", align: "center" },
              { key: "mean_x", label: "平均初始体重 x̄ (kg)", align: "right" },
              { key: "mean_y_raw", label: "原始末重均数 ȳ (kg)", align: "right" },
              {
                key: "mean_y_adj",
                label: "矫正末重均数 ŷ_adj (kg)",
                align: "right",
              },
            ]}
            rows={summary.group_stats.map((g) => ({
              label: g.label,
              n: g.n,
              mean_x: g.mean_x.toFixed(2),
              mean_y_raw: g.mean_y_raw.toFixed(2),
              mean_y_adj: g.mean_y_adj.toFixed(2),
            }))}
            note={`注：总平均初始体重 x̄.. = ${summary.grand_x.toFixed(
              2
            )} kg，组内回归系数 b = ${summary.slope_beta.toFixed(4)}。`}
          />

          <ThreeLineTable
            tableNumber="表 12-2"
            title="未矫正单因素 ANOVA 与初始体重协方差矫正 ANCOVA 检验效率对比表"
            columns={[
              { key: "method", label: "分析方法", align: "left" },
              { key: "df_err", label: "误差自由度 dfₑ", align: "center" },
              { key: "ss_err", label: "误差平方和 SSₑ", align: "right" },
              { key: "ms_err", label: "误差均方 MSₑ", align: "right" },
              { key: "f", label: "处理间 F 值", align: "right" },
              { key: "p", label: "P 值", align: "right" },
            ]}
            rows={[
              {
                method: "未矫正单因素 ANOVA",
                df_err: summary.raw_anova.df_err,
                ss_err: summary.raw_anova.ss_err.toFixed(4),
                ms_err: summary.raw_anova.ms_err.toFixed(4),
                f: summary.raw_anova.f_value.toFixed(4),
                p: summary.raw_anova.p_value.toFixed(6),
              },
              {
                method: "初始体重协方差 ANCOVA",
                df_err: summary.ancova.df_err,
                ss_err: summary.ancova.ss_err.toFixed(4),
                ms_err: summary.ancova.ms_err.toFixed(4),
                f: summary.ancova.f_value.toFixed(4),
                p: summary.ancova.p_value.toFixed(6),
              },
            ]}
            note={`注：引入协变量后误差自由度减少 1，但误差均方 MSₑ 下降 ${summary.error_reduction_pct.toFixed(
              1
            )}%，显著提高了检验效率。`}
          />
        </section>
      )}

      {hypothesisConfig && (
        <HypothesisStepper
          config={hypothesisConfig}
          resetKey={`${student.student_id}:${dataset?.seed_hex ?? ""}:${mode}`}
          allowAutoFill={mode === "demo"}
          onChange={setHypothesisResult}
        />
      )}

      <LabSubmitCard
        labId="ch10-12"
        student={student}
        score={score}
        disabled={!dataset}
        history={history}
        payload={{
          seed_hex: dataset?.seed_hex,
          formula_checks: formulaScores,
          hypothesis_steps: hypothesisResult,
        }}
        onSubmitted={(rec) => setHistory((prev) => [rec, ...prev])}
      />
    </div>
  );
}
