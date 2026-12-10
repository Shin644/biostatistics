import { useCallback, useEffect, useMemo, useState } from "react";
import { TrendingUp } from "lucide-react";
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
  Ch0708Summary,
  DatasetResponse,
  SubmissionRecord,
} from "../../types/lab";

export function Ch0708CorrRegLab() {
  const { student } = useStudentSession();
  const { mode } = useWorkbench();
  const [dataset, setDataset] =
    useState<DatasetResponse<Ch0708Summary> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<SubmissionRecord[]>([]);

  const [formulaScores, setFormulaScores] = useState<Record<string, boolean>>({
    correl: false,
    slope: false,
    intercept: false,
  });
  const [hypothesisResult, setHypothesisResult] =
    useState<HypothesisResult | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ds, subs] = await Promise.all([
        api.getLabDataset<Ch0708Summary>("ch07-08", student.student_id),
        api.listStudentSubmissions(student.student_id).catch(() => []),
      ]);
      setDataset(ds);
      setHistory(subs.filter((s) => s.lab_id === "ch07-08"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载实验数据失败");
    } finally {
      setLoading(false);
    }
  }, [student.student_id]);

  useEffect(() => {
    setFormulaScores({ correl: false, slope: false, intercept: false });
    void loadData();
  }, [loadData]);

  const summary = dataset?.summary;

  const scatterOption = useMemo<echarts.EChartsOption | null>(() => {
    if (!summary) return null;
    const xs = summary.points.map((p) => p[0]);
    const minX = Math.floor(Math.min(...xs) - 3);
    const maxX = Math.ceil(Math.max(...xs) + 3);
    const linePts: [number, number][] = [
      [minX, Number((summary.intercept + summary.slope * minX).toFixed(1))],
      [maxX, Number((summary.intercept + summary.slope * maxX).toFixed(1))],
    ];

    return {
      tooltip: {
        trigger: "item",
        formatter: (params: unknown) => {
          const p = params as { value?: [number, number]; seriesName?: string };
          if (!p.value) return "";
          return `${p.seriesName}<br/>初生重 x: ${p.value[0]} g<br/>70日龄重 y: ${p.value[1]} g`;
        },
      },
      legend: { top: 4, textStyle: { fontSize: 12 } },
      grid: { left: 60, right: 24, top: 38, bottom: 46 },
      xAxis: {
        type: "value",
        name: "雏鹅初生重 x (g)",
        nameLocation: "middle",
        nameGap: 28,
        min: minX,
        max: maxX,
      },
      yAxis: {
        type: "value",
        name: "70 日龄重 y (g)",
        scale: true,
        splitLine: { lineStyle: { color: "#f1f5f9" } },
      },
      series: [
        {
          name: "实测个体 (n=12)",
          type: "scatter",
          symbolSize: 10,
          data: summary.points,
          itemStyle: {
            color: "#06b6d4",
            borderColor: "#ffffff",
            borderWidth: 1.5,
          },
        },
        {
          name: `回归线 ŷ = ${summary.intercept.toFixed(
            1
          )} + ${summary.slope.toFixed(2)}x`,
          type: "line",
          showSymbol: false,
          data: linePts,
          lineStyle: { color: "#4f46e5", width: 2.5 },
        },
      ],
    };
  }, [summary]);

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
          id: "h0_rho0",
          label: "H₀: 雏鹅初生重与 70 日龄重总体相关系数 ρ = 0；Hₐ: ρ ≠ 0",
          latex: "H_0: \\rho = 0 \\;(\\beta = 0), \\quad H_A: \\rho \\ne 0 \\;(\\beta \\ne 0)",
        },
        {
          id: "h0_rho1",
          label: "H₀: 两者总体相关系数 ρ = 1；Hₐ: ρ < 1",
          latex: "H_0: \\rho = 1, \\quad H_A: \\rho < 1",
        },
      ],
      correctH0Id: "h0_rho0",
      statLabel: "相关系数 r",
      expectedStat: summary.r,
      expectedPValue: summary.p_value,
      statTolerance: 0.02,
      pTolerance: 0.005,
      correctDecision,
      conclusionOptions: [
        {
          id: "conc_sig",
          label: `雏鹅初生重与 70 日龄重呈统计学${
            summary.p_value < 0.01 ? "极显著" : "显著"
          }正相关（r=${summary.r.toFixed(4)}, R²=${summary.r_squared.toFixed(
            4
          )}, P=${summary.p_value.toFixed(
            4
          )}），初生重每增加 1 g，70 日龄重平均增加约 ${summary.slope.toFixed(
            2
          )} g。`,
        },
        {
          id: "conc_ns",
          label: `尚不能认为雏鹅初生重与 70 日龄重之间存在显著线性相关（r=${summary.r.toFixed(
            4
          )}, P=${summary.p_value.toFixed(4)} ≥ 0.05）。`,
        },
      ],
      correctConclusionId: isSig ? "conc_sig" : "conc_ns",
    };
  }, [summary]);

  const score = useMemo(() => {
    const formulaPassed = Object.values(formulaScores).filter(Boolean).length;
    const formulaPts = Math.round((formulaPassed / 3) * 40);
    const stepPts = ((hypothesisResult?.completedSteps ?? 0) / 4) * 60;
    return Math.round(formulaPts + stepPts);
  }, [formulaScores, hypothesisResult]);

  return (
    <div className="space-y-6">
      <section className="bg-white rounded-xl border border-slate-200 p-6 shadow-2xs flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600">
            <TrendingUp className="h-4 w-4" />
            <span>第 7–8 章实验 · 卡方检验与直线相关回归</span>
          </div>
          <h1 className="text-xl font-bold text-slate-900">
            雏鹅生长直线相关回归建模与疫苗免疫 2×2 列联表 χ² 检验
          </h1>
          <p className="text-sm text-slate-600 max-w-3xl">
            结合当前学号专属雏鹅成对测定数据绘制散点与最小二乘拟合线，完成{" "}
            <code>CORREL</code> / <code>SLOPE</code> / <code>INTERCEPT</code>{" "}
            实训，并同步核对第 7 章免疫列联表 χ² 独立性检验三线表。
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

      {/* 散点回归图 + 核心公式 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-base font-semibold text-slate-900">
              雏鹅初生重与 70 日龄重散点及回归拟合图
            </h3>
            {summary && (
              <span className="text-xs font-medium text-indigo-700 tabular-nums">
                r = {summary.r.toFixed(4)} · R² = {summary.r_squared.toFixed(4)}
              </span>
            )}
          </div>
          <EChartBox
            option={scatterOption}
            ariaLabel="雏鹅生长散点与线性回归图"
          />
        </section>

        <section className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-3">
          <h3 className="text-base font-semibold text-slate-900">
            核心统计公式（KaTeX）
          </h3>
          <div className="rounded-lg bg-slate-50 border border-slate-100 p-3">
            <div className="text-xs text-slate-500 mb-1">
              Pearson 相关系数 r 与回归方程
            </div>
            <MathFormula
              latex="r = \frac{\sum(x_i-\bar{x})(y_i-\bar{y})}{\sqrt{\sum(x_i-\bar{x})^2\sum(y_i-\bar{y})^2}}"
              displayMode
            />
            <MathFormula
              latex="\hat{y} = a + bx, \quad b = \frac{SP_{xy}}{SS_x}, \quad a = \bar{y} - b\bar{x}"
              displayMode
            />
          </div>
          <div className="rounded-lg bg-slate-50 border border-slate-100 p-3">
            <div className="text-xs text-slate-500 mb-1">
              第 7 章 2×2 列联表 χ² 统计量
            </div>
            <MathFormula
              latex="\chi^2 = \sum \frac{(O - E)^2}{E}, \quad df = (r-1)(c-1) = 1"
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
              Excel / WPS 相关与回归函数实训（40 分）
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              假设粘贴后 B2:B13 为雏鹅初生重 (x)，C2:C13 为 70 日龄重 (y)：
            </p>
          </div>
          <span className="text-xs text-slate-600 tabular-nums">
            通过 {Object.values(formulaScores).filter(Boolean).length} / 3 题
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <ExcelFormulaInput
            title="1. 相关系数 r"
            prompt="计算初生重 (B2:B13) 与 70 日龄重 (C2:C13) 的相关系数："
            expectedFormulas={[
              "=CORREL(B2:B13,C2:C13)",
              "=CORREL(C2:C13,B2:B13)",
            ]}
            placeholder="=CORREL(B2:B13, C2:C13)"
            onValidate={(_, ok) =>
              setFormulaScores((prev) => ({ ...prev, correl: ok }))
            }
          />
          <ExcelFormulaInput
            title="2. 回归斜率 b"
            prompt="计算一元回归方程 ŷ = a + bx 的斜率 b（注意 y 在前、x 在后）："
            expectedFormulas={["=SLOPE(C2:C13,B2:B13)"]}
            placeholder="=SLOPE(C2:C13, B2:B13)"
            hintText="SLOPE(known_y's, known_x's) 必须先填因变量 C2:C13，再填自变量 B2:B13。"
            onValidate={(_, ok) =>
              setFormulaScores((prev) => ({ ...prev, slope: ok }))
            }
          />
          <ExcelFormulaInput
            title="3. 回归截距 a"
            prompt="计算一元回归方程的截距项 a："
            expectedFormulas={["=INTERCEPT(C2:C13,B2:B13)"]}
            placeholder="=INTERCEPT(C2:C13, B2:B13)"
            hintText="与 SLOPE 相同，第一参数为 y (C2:C13)，第二参数为 x (B2:B13)。"
            onValidate={(_, ok) =>
              setFormulaScores((prev) => ({ ...prev, intercept: ok }))
            }
          />
        </div>
      </section>

      {/* 双三线表：第 8 章回归结果 + 第 7 章列联表 χ² 检验 */}
      {summary && (
        <section className="bg-white rounded-xl border border-slate-200 p-6 shadow-2xs space-y-8">
          <ThreeLineTable
            tableNumber="表 8-1"
            title={`雏鹅初生重 (x) 与 70 日龄重 (y) 直线相关与回归参数表（学号 ${student.student_id}）`}
            columns={[
              { key: "item", label: "统计参数", align: "left" },
              { key: "value", label: "估计值", align: "right" },
              { key: "remark", label: "统计含义", align: "left" },
            ]}
            rows={[
              {
                item: "样本对数 n",
                value: summary.n,
                remark: "自由度 df = n - 2 = 10",
              },
              {
                item: "相关系数 r",
                value: summary.r.toFixed(4),
                remark: `决定系数 R² = ${summary.r_squared.toFixed(4)}`,
              },
              {
                item: "回归斜率 b",
                value: summary.slope.toFixed(4),
                remark: "初生重每增 1 g 对应 70 日龄重平均增量 (g)",
              },
              {
                item: "回归截距 a",
                value: summary.intercept.toFixed(2),
                remark: `回归方程：ŷ = ${summary.intercept.toFixed(
                  2
                )} + ${summary.slope.toFixed(4)}x`,
              },
              {
                item: "显著性检验 P 值",
                value: summary.p_value.toFixed(6),
                remark:
                  summary.p_value < 0.01
                    ? "P < 0.01（极显著）"
                    : summary.p_value < 0.05
                    ? "P < 0.05（显著）"
                    : "P ≥ 0.05（不显著）",
              },
            ]}
            note="注：* P < 0.05，** P < 0.01。"
          />

          <ThreeLineTable
            tableNumber="表 7-1"
            title="配套计数资料：某禽病疫苗免疫效果 2×2 列联表 χ² 独立性检验"
            columns={[
              { key: "group", label: "分组", align: "left" },
              { key: "healthy", label: "健康 (羽)", align: "right" },
              { key: "sick", label: "发病 (羽)", align: "right" },
              { key: "total", label: "合计", align: "right" },
              { key: "sick_rate", label: "发病率 (%)", align: "right" },
            ]}
            rows={summary.chi_square.rows.map((r) => ({
              group: r.group,
              healthy: r.healthy,
              sick: r.sick,
              total: r.total,
              sick_rate: `${r.sick_rate.toFixed(2)}%`,
            }))}
            note={`注：Pearson χ² = ${summary.chi_square.chi2_stat.toFixed(
              4
            )}，df = ${summary.chi_square.df}，χ²₀.₀₅(1) = ${summary.chi_square.chi2_crit_05.toFixed(
              4
            )}，P = ${summary.chi_square.p_value.toFixed(6)}（${
              summary.chi_square.p_value < 0.05
                ? "免疫接种显著降低发病率"
                : "尚无显著差异"
            }）。`}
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
        labId="ch07-08"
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
