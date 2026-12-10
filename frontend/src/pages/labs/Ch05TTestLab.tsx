import { useCallback, useEffect, useMemo, useState } from "react";
import { Sigma, SlidersHorizontal } from "lucide-react";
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
  Ch05Summary,
  DatasetResponse,
  SubmissionRecord,
} from "../../types/lab";

function erf(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) *
      t +
      0.254829592) *
      t) *
      Math.exp(-ax * ax);
  return sign * y;
}

function normCdf(x: number, mu: number, sd: number): number {
  return 0.5 * (1 + erf((x - mu) / (sd * Math.SQRT2)));
}

function normPdf(x: number, mu: number, sd: number): number {
  const z = (x - mu) / sd;
  return Math.exp(-0.5 * z * z) / (sd * Math.sqrt(2 * Math.PI));
}

const Z_BY_ALPHA: Record<number, number> = {
  0.01: 2.5758,
  0.05: 1.96,
  0.1: 1.6449,
};

export function Ch05TTestLab() {
  const { student } = useStudentSession();
  const { mode } = useWorkbench();
  const [dataset, setDataset] = useState<DatasetResponse<Ch05Summary> | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<SubmissionRecord[]>([]);

  // 两类错误与检验效能仿真参数
  const [alpha, setAlpha] = useState<number>(0.05);
  const [delta, setDelta] = useState<number>(90);
  const [simN, setSimN] = useState<number>(10);

  const [formulaScores, setFormulaScores] = useState<Record<string, boolean>>({
    ttest: false,
    tinv: false,
  });
  const [hypothesisResult, setHypothesisResult] =
    useState<HypothesisResult | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ds, subs] = await Promise.all([
        api.getLabDataset<Ch05Summary>("ch05", student.student_id),
        api.listStudentSubmissions(student.student_id).catch(() => []),
      ]);
      setDataset(ds);
      setHistory(subs.filter((s) => s.lab_id === "ch05"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载实验数据失败");
    } finally {
      setLoading(false);
    }
  }, [student.student_id]);

  useEffect(() => {
    setFormulaScores({ ttest: false, tinv: false });
    void loadData();
  }, [loadData]);

  const summary = dataset?.summary;

  // 两类错误仿真计算
  const powerSim = useMemo(() => {
    const sigma = summary?.pooled_std ?? 82;
    const se = sigma * Math.sqrt(2 / simN);
    const zCrit = Z_BY_ALPHA[alpha] ?? 1.96;
    const critX = zCrit * se;
    const beta = normCdf(critX, delta, se);
    const power = 1 - beta;
    return { sigma, se, critX, beta, power };
  }, [summary?.pooled_std, simN, alpha, delta]);

  const simChartOption = useMemo<echarts.EChartsOption>(() => {
    const { se, critX } = powerSim;
    const minX = -3.4 * se;
    const maxX = Math.max(delta + 3.4 * se, critX + 2.5 * se);
    const steps = 110;
    const step = (maxX - minX) / steps;

    const h0Curve: [number, number][] = [];
    const haCurve: [number, number][] = [];
    const alphaArea: [number, number][] = [];
    const betaArea: [number, number][] = [];

    for (let i = 0; i <= steps; i++) {
      const x = Number((minX + i * step).toFixed(1));
      const y0 = Number(normPdf(x, 0, se).toFixed(6));
      const y1 = Number(normPdf(x, delta, se).toFixed(6));
      h0Curve.push([x, y0]);
      haCurve.push([x, y1]);
      if (x >= critX) alphaArea.push([x, y0]);
      if (x <= critX) betaArea.push([x, y1]);
    }

    return {
      tooltip: { trigger: "axis" },
      legend: { top: 4, textStyle: { fontSize: 11 } },
      grid: { left: 52, right: 20, top: 36, bottom: 44 },
      xAxis: {
        type: "value",
        name: "两样本均数差 d̄ (g)",
        nameLocation: "middle",
        nameGap: 26,
      },
      yAxis: {
        type: "value",
        name: "抽样密度",
        splitLine: { lineStyle: { color: "#f1f5f9" } },
      },
      series: [
        {
          name: "H₀ 分布 (δ=0)",
          type: "line",
          smooth: true,
          showSymbol: false,
          data: h0Curve,
          lineStyle: { color: "#4f46e5", width: 2 },
        },
        {
          name: `Hₐ 分布 (δ=${delta}g)`,
          type: "line",
          smooth: true,
          showSymbol: false,
          data: haCurve,
          lineStyle: { color: "#0891b2", width: 2 },
        },
        {
          name: "I 类错误 α/2 区域",
          type: "line",
          smooth: true,
          showSymbol: false,
          data: alphaArea,
          lineStyle: { width: 0 },
          areaStyle: { color: "rgba(239, 68, 68, 0.35)" },
        },
        {
          name: "II 类错误 β 区域",
          type: "line",
          smooth: true,
          showSymbol: false,
          data: betaArea,
          lineStyle: { width: 0 },
          areaStyle: { color: "rgba(245, 158, 11, 0.28)" },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { type: "dashed", color: "#dc2626", width: 1.5 },
            data: [{ xAxis: critX, label: { formatter: `临界线 ${critX.toFixed(1)}g` } }],
          },
        },
      ],
    };
  }, [powerSim, delta]);

  const hypothesisConfig = useMemo(() => {
    if (!summary) return null;
    const correctDecision: "reject_01" | "reject_05" | "fail_to_reject" =
      summary.p_value < 0.01
        ? "reject_01"
        : summary.p_value < 0.05
        ? "reject_05"
        : "fail_to_reject";
    const isSig = summary.p_value < 0.05;
    return {
      h0Options: [
        {
          id: "h0_eq",
          label: "H₀: 益生菌组与对照组肉鸡 42 日龄总体平均体重相等；Hₐ: 两组总体均数不等",
          latex: "H_0: \\mu_1 = \\mu_2, \\quad H_A: \\mu_1 \\ne \\mu_2",
        },
        {
          id: "h0_zero",
          label: "H₀: 两组肉鸡体重均数为 0；Hₐ: 两组体重均大于 0",
          latex: "H_0: \\mu_1 = \\mu_2 = 0, \\quad H_A: \\mu_1 > 0, \\mu_2 > 0",
        },
      ],
      correctH0Id: "h0_eq",
      statLabel: "t 值",
      expectedStat: summary.t_value,
      expectedPValue: summary.p_value,
      statTolerance: 0.05,
      pTolerance: 0.005,
      correctDecision,
      conclusionOptions: [
        {
          id: "conc_sig",
          label: `日粮添加益生菌使肉鸡 42 日龄平均体重提高 ${summary.diff.toFixed(
            1
          )} g（95% CI: ${summary.ci_low.toFixed(1)} ~ ${summary.ci_high.toFixed(
            1
          )} g），差异具有统计学${
            summary.p_value < 0.01 ? "极显著" : "显著"
          }意义（t=${summary.t_value.toFixed(2)}, P=${summary.p_value.toFixed(
            4
          )}）。`,
        },
        {
          id: "conc_ns",
          label: `当前样本下尚不足以认为益生菌组与对照组肉鸡 42 日龄体重存在显著差异（t=${summary.t_value.toFixed(
            2
          )}, P=${summary.p_value.toFixed(4)} ≥ 0.05），建议适当增大样本量以提高检验效能。`,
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
            <Sigma className="h-4 w-4" />
            <span>第 5 章实验 · t 检验与两类错误仿真</span>
          </div>
          <h1 className="text-xl font-bold text-slate-900">
            两独立样本 t 检验与 α / β / 检验效能（1-β）动态仿真
          </h1>
          <p className="text-sm text-slate-600 max-w-3xl">
            基于肉鸡益生菌试验专属数据完成两独立样本 t 检验、95%
            置信区间估计与 Excel 函数实训，并交互调节样本量与显著性水平观察两类错误消长。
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

      {/* 两类错误与检验效能动态仿真 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 shadow-2xs">
          <h3 className="text-base font-semibold text-slate-900 mb-2">
            I 类错误 (α) 与 II 类错误 (β) 抽样分布交互仿真
          </h3>
          <EChartBox
            option={simChartOption}
            ariaLabel="两类错误与检验效能分布图"
          />
        </section>

        <section className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-4">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-indigo-600" />
            <h3 className="text-base font-semibold text-slate-900">
              仿真条件调节
            </h3>
          </div>

          <div className="space-y-3 text-xs tabular-nums">
            <div>
              <div className="text-slate-600 mb-1.5">显著性水平 α（双尾）</div>
              <div className="flex gap-2">
                {[0.01, 0.05, 0.1].map((a) => (
                  <button
                    key={a}
                    type="button"
                    onClick={() => setAlpha(a)}
                    className={`flex-1 py-1.5 rounded-md border font-medium cursor-pointer ${
                      alpha === a
                        ? "bg-indigo-600 text-white border-indigo-600"
                        : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    α = {a}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span className="text-slate-600">真实处理效应 δ (g)</span>
                <span className="font-semibold text-slate-900">{delta} g</span>
              </div>
              <input
                type="range"
                min={30}
                max={160}
                step={5}
                value={delta}
                onChange={(e) => setDelta(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span className="text-slate-600">每组样本量 n (只)</span>
                <span className="font-semibold text-slate-900">{simN} 只</span>
              </div>
              <input
                type="range"
                min={5}
                max={30}
                step={1}
                value={simN}
                onChange={(e) => setSimN(Number(e.target.value))}
                className="w-full accent-cyan-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 tabular-nums">
            <div className="rounded-lg bg-rose-50 border border-rose-200 p-2.5 text-center">
              <div className="text-[11px] text-rose-700">I 类错误 α</div>
              <div className="text-lg font-bold text-rose-700 mt-0.5">
                {(alpha * 100).toFixed(1)}%
              </div>
            </div>
            <div className="rounded-lg bg-amber-50 border border-amber-200 p-2.5 text-center">
              <div className="text-[11px] text-amber-800">II 类错误 β</div>
              <div className="text-lg font-bold text-amber-800 mt-0.5">
                {(powerSim.beta * 100).toFixed(1)}%
              </div>
            </div>
            <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-2.5 text-center">
              <div className="text-[11px] text-emerald-700">检验效能 1-β</div>
              <div className="text-lg font-bold text-emerald-700 mt-0.5">
                {(powerSim.power * 100).toFixed(1)}%
              </div>
            </div>
          </div>

          <div className="rounded-lg bg-slate-50 border border-slate-100 p-2.5">
            <MathFormula
              latex="t = \frac{\bar{x}_2 - \bar{x}_1}{s_p\sqrt{\frac{1}{n_1}+\frac{1}{n_2}}}, \quad df = n_1 + n_2 - 2"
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
              Excel / WPS t 检验函数实训（40 分）
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              假设复制数据粘贴到 A1:C11（B2:B11 为对照组，C2:C11 为试验组）：
            </p>
          </div>
          <span className="text-xs text-slate-600 tabular-nums">
            通过 {Object.values(formulaScores).filter(Boolean).length} / 2 题
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <ExcelFormulaInput
            title="1. 两独立样本等方差双尾 t 检验 P 值"
            prompt="使用 T.TEST 计算对照组 (B2:B11) 与试验组 (C2:C11) 的双尾等方差 P 值："
            expectedFormulas={[
              "=T.TEST(B2:B11,C2:C11,2,2)",
              "=T.TEST(C2:C11,B2:B11,2,2)",
              "=TTEST(B2:B11,C2:C11,2,2)",
              "=TTEST(C2:C11,B2:B11,2,2)",
            ]}
            placeholder="=T.TEST(B2:B11, C2:C11, 2, 2)"
            hintText="参数顺序：数组1, 数组2, 尾数(2=双尾), 类型(2=等方差双样本)。"
            onValidate={(_, ok) =>
              setFormulaScores((prev) => ({ ...prev, ttest: ok }))
            }
          />
          <ExcelFormulaInput
            title="2. 双尾临界 t 值查算"
            prompt="查算显著性水平 α = 0.05、自由度 df = 18 的双尾 t 临界值："
            expectedFormulas={["=T.INV.2T(0.05,18)", "=TINV(0.05,18)"]}
            placeholder="=T.INV.2T(0.05, 18)"
            hintText="支持新版 T.INV.2T(0.05, 18) 或兼容函数 TINV(0.05, 18)。"
            onValidate={(_, ok) =>
              setFormulaScores((prev) => ({ ...prev, tinv: ok }))
            }
          />
        </div>
      </section>

      {/* 标准三线表 */}
      {summary && (
        <section className="bg-white rounded-xl border border-slate-200 p-6 shadow-2xs">
          <ThreeLineTable
            tableNumber="表 5-1"
            title={`益生菌添加对肉鸡 42 日龄体重影响的独立样本 t 检验表（学号 ${student.student_id}）`}
            columns={[
              { key: "group", label: "处理组", align: "left" },
              { key: "n", label: "n", align: "center" },
              { key: "mean_sd", label: "均数 ± 标准差 (g)", align: "right" },
              { key: "diff_ci", label: "组间差值 (95% CI)", align: "right" },
              { key: "t", label: "t 值", align: "right" },
              { key: "p", label: "P 值", align: "right" },
            ]}
            rows={[
              {
                group: "对照组 (基础日粮)",
                n: summary.n1,
                mean_sd: `${summary.mean1.toFixed(2)} ± ${summary.std1.toFixed(2)}`,
                diff_ci: "—",
                t: "—",
                p: "—",
              },
              {
                group: "试验组 (益生菌)",
                n: summary.n2,
                mean_sd: `${summary.mean2.toFixed(2)} ± ${summary.std2.toFixed(2)}`,
                diff_ci: `${summary.diff.toFixed(2)} (${summary.ci_low.toFixed(
                  1
                )} ~ ${summary.ci_high.toFixed(1)})`,
                t: `${summary.t_value.toFixed(4)}${
                  summary.significance === "ns" ? "" : summary.significance
                }`,
                p: summary.p_value.toFixed(6),
              },
            ]}
            note={`注：自由度 df = ${summary.df}，t₀.₀₅(18) = ${summary.t_crit_05.toFixed(
              4
            )}，t₀.₀₁(18) = ${summary.t_crit_01.toFixed(
              4
            )}；* P < 0.05，** P < 0.01。当前判定：${summary.significance_text}。`}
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
        labId="ch05"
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
