import { useCallback, useEffect, useMemo, useState } from "react";
import { Activity, RotateCcw } from "lucide-react";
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
  Ch04Summary,
  DatasetResponse,
  SubmissionRecord,
} from "../../types/lab";

/** Abramowitz & Stegun 7.1.26 误差函数近似，精度约 1.5e-7 */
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

function normalCdf(x: number, mu: number, sigma: number): number {
  return 0.5 * (1 + erf((x - mu) / (sigma * Math.SQRT2)));
}

function normalPdf(x: number, mu: number, sigma: number): number {
  const z = (x - mu) / sigma;
  return Math.exp(-0.5 * z * z) / (sigma * Math.sqrt(2 * Math.PI));
}

export function Ch04NormalLab() {
  const { student } = useStudentSession();
  const [dataset, setDataset] = useState<DatasetResponse<Ch04Summary> | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<SubmissionRecord[]>([]);

  // 交互参数状态
  const [mu, setMu] = useState(60);
  const [sigma, setSigma] = useState(4.2);
  const [xLow, setXLow] = useState(56);
  const [xHigh, setXHigh] = useState(65);
  const [formulaScores, setFormulaScores] = useState<Record<string, boolean>>({
    cdf: false,
    inv: false,
    std: false,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ds, subs] = await Promise.all([
        api.getLabDataset<Ch04Summary>("ch04", student.student_id),
        api.listStudentSubmissions(student.student_id).catch(() => []),
      ]);
      setDataset(ds);
      setMu(ds.summary.mu);
      setSigma(ds.summary.sigma);
      setXLow(ds.summary.x_low);
      setXHigh(ds.summary.x_high);
      setHistory(subs.filter((s) => s.lab_id === "ch04"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载实验数据失败");
    } finally {
      setLoading(false);
    }
  }, [student.student_id]);

  useEffect(() => {
    setFormulaScores({ cdf: false, inv: false, std: false });
    void loadData();
  }, [loadData]);

  const summary = dataset?.summary;

  const liveProbs = useMemo(() => {
    const low = Math.min(xLow, xHigh);
    const high = Math.max(xLow, xHigh);
    const pLow = normalCdf(low, mu, sigma);
    const pHigh = normalCdf(high, mu, sigma);
    return {
      low,
      high,
      uLow: (low - mu) / sigma,
      uHigh: (high - mu) / sigma,
      pLess: pLow,
      pBetween: Math.max(0, pHigh - pLow),
      pGreater: Math.max(0, 1 - pHigh),
    };
  }, [mu, sigma, xLow, xHigh]);

  const chartOption = useMemo<echarts.EChartsOption>(() => {
    const minX = mu - 3.8 * sigma;
    const maxX = mu + 3.8 * sigma;
    const steps = 120;
    const stepSize = (maxX - minX) / steps;
    const fullSeries: [number, number][] = [];
    const shadedSeries: [number, number][] = [];

    for (let i = 0; i <= steps; i++) {
      const x = Number((minX + i * stepSize).toFixed(2));
      const y = Number(normalPdf(x, mu, sigma).toFixed(5));
      fullSeries.push([x, y]);
      if (x >= liveProbs.low && x <= liveProbs.high) {
        shadedSeries.push([x, y]);
      }
    }

    return {
      tooltip: {
        trigger: "axis",
        formatter: (params: unknown) => {
          const arr = Array.isArray(params) ? params : [params];
          const first = arr[0] as { value?: [number, number] } | undefined;
          if (!first?.value) return "";
          return `蛋重 x = ${first.value[0]} g<br/>密度 f(x) = ${first.value[1].toFixed(
            4
          )}`;
        },
      },
      grid: { left: 54, right: 24, top: 32, bottom: 44 },
      xAxis: {
        type: "value",
        name: "蛋重 x (g)",
        nameLocation: "middle",
        nameGap: 26,
        min: Number(minX.toFixed(1)),
        max: Number(maxX.toFixed(1)),
      },
      yAxis: {
        type: "value",
        name: "概率密度 f(x)",
        splitLine: { lineStyle: { color: "#f1f5f9" } },
      },
      series: [
        {
          name: "区间概率面积",
          type: "line",
          smooth: true,
          showSymbol: false,
          data: shadedSeries,
          lineStyle: { width: 0 },
          areaStyle: { color: "rgba(79, 70, 229, 0.28)" },
        },
        {
          name: "正态密度曲线",
          type: "line",
          smooth: true,
          showSymbol: false,
          data: fullSeries,
          lineStyle: { color: "#4f46e5", width: 2.5 },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { type: "dashed", color: "#0891b2" },
            data: [
              { xAxis: mu, label: { formatter: `μ=${mu}` } },
              { xAxis: liveProbs.low, label: { formatter: `x₁=${liveProbs.low}` } },
              { xAxis: liveProbs.high, label: { formatter: `x₂=${liveProbs.high}` } },
            ],
          },
        },
      ],
    };
  }, [mu, sigma, liveProbs]);

  const score = useMemo(() => {
    const passed = Object.values(formulaScores).filter(Boolean).length;
    return Math.round((passed / 3) * 100);
  }, [formulaScores]);

  return (
    <div className="space-y-6">
      <section className="bg-white rounded-xl border border-slate-200 p-6 shadow-2xs flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600">
            <Activity className="h-4 w-4" />
            <span>第 4 章实验 · 正态分布与概率查算</span>
          </div>
          <h1 className="text-xl font-bold text-slate-900">
            蛋鸡单枚蛋重正态分布曲线互动与 Excel 概率函数查算
          </h1>
          <p className="text-sm text-slate-600 max-w-3xl">
            拖动总体参数与区间边界直观观察密度曲线形态与阴影概率面积，并用{" "}
            <code>NORM.DIST</code> / <code>NORM.INV</code> 替代传统统计附表完成查算。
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

      {/* 交互正态曲线 + 参数调节面板 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-slate-900">
              正态概率密度与区间面积动态图
            </h3>
            {summary && (
              <button
                type="button"
                onClick={() => {
                  setMu(summary.mu);
                  setSigma(summary.sigma);
                  setXLow(summary.x_low);
                  setXHigh(summary.x_high);
                }}
                className="no-print inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>恢复本学号参数</span>
              </button>
            )}
          </div>
          <EChartBox option={chartOption} ariaLabel="正态分布概率密度曲线" />
        </section>

        <section className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-4">
          <h3 className="text-base font-semibold text-slate-900">
            参数调节与标准化 u 实时换算
          </h3>

          <div className="space-y-3 text-xs tabular-nums">
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-slate-600">总体均数 μ (g)</span>
                <span className="font-semibold text-slate-900">{mu.toFixed(1)}</span>
              </div>
              <input
                type="range"
                min={52}
                max={68}
                step={0.1}
                value={mu}
                onChange={(e) => setMu(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span className="text-slate-600">总体标准差 σ (g)</span>
                <span className="font-semibold text-slate-900">
                  {sigma.toFixed(1)}
                </span>
              </div>
              <input
                type="range"
                min={2.0}
                max={7.0}
                step={0.1}
                value={sigma}
                onChange={(e) => setSigma(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-600">下界 x₁ (g)</span>
                  <span className="font-semibold">{xLow.toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min={45}
                  max={72}
                  step={0.1}
                  value={xLow}
                  onChange={(e) => setXLow(Number(e.target.value))}
                  className="w-full accent-cyan-600"
                />
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-600">上界 x₂ (g)</span>
                  <span className="font-semibold">{xHigh.toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min={45}
                  max={75}
                  step={0.1}
                  value={xHigh}
                  onChange={(e) => setXHigh(Number(e.target.value))}
                  className="w-full accent-cyan-600"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 pt-1 tabular-nums">
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-center">
              <div className="text-[11px] text-slate-500">P(X ≤ x₁)</div>
              <div className="text-base font-bold text-slate-900 mt-0.5">
                {(liveProbs.pLess * 100).toFixed(2)}%
              </div>
              <div className="text-[10px] text-slate-400">
                u₁ = {liveProbs.uLow.toFixed(2)}
              </div>
            </div>
            <div className="rounded-lg bg-indigo-50 border border-indigo-200 p-2.5 text-center">
              <div className="text-[11px] text-indigo-700 font-medium">
                区间阴影概率
              </div>
              <div className="text-base font-bold text-indigo-700 mt-0.5">
                {(liveProbs.pBetween * 100).toFixed(2)}%
              </div>
              <div className="text-[10px] text-indigo-500">
                P(x₁ ≤ X ≤ x₂)
              </div>
            </div>
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-center">
              <div className="text-[11px] text-slate-500">P(X &gt; x₂)</div>
              <div className="text-base font-bold text-slate-900 mt-0.5">
                {(liveProbs.pGreater * 100).toFixed(2)}%
              </div>
              <div className="text-[10px] text-slate-400">
                u₂ = {liveProbs.uHigh.toFixed(2)}
              </div>
            </div>
          </div>

          <div className="rounded-lg bg-slate-50 border border-slate-100 p-2.5">
            <MathFormula
              latex="u = \frac{x - \mu}{\sigma} \sim N(0,1), \quad P(x_1 \le X \le x_2) = \Phi(u_2) - \Phi(u_1)"
              displayMode
            />
          </div>
        </section>
      </div>

      {/* Excel 概率函数实训 */}
      {summary && (
        <section className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Excel / WPS 正态概率函数查算实训（100 分）
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                按当前学号专属总体参数 μ = {summary.mu}，σ = {summary.sigma}{" "}
                写出对应概率查算公式：
              </p>
            </div>
            <span className="text-xs text-slate-600 tabular-nums">
              通过 {Object.values(formulaScores).filter(Boolean).length} / 3 题
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <ExcelFormulaInput
              title="1. 左尾累积概率 NORM.DIST"
              prompt={`求蛋重不超过 x₁ = ${summary.x_low} g 的累积概率 P(X ≤ ${summary.x_low})：`}
              expectedFormulas={[
                `=NORM.DIST(${summary.x_low},${summary.mu},${summary.sigma},TRUE)`,
                `=NORM.DIST(${summary.x_low},${summary.mu},${summary.sigma},1)`,
                `=NORMDIST(${summary.x_low},${summary.mu},${summary.sigma},TRUE)`,
                `=NORMDIST(${summary.x_low},${summary.mu},${summary.sigma},1)`,
              ]}
              placeholder={`=NORM.DIST(${summary.x_low}, ${summary.mu}, ${summary.sigma}, TRUE)`}
              hintText="第 4 参数填 TRUE（或 1）表示累积分布函数 CDF。"
              onValidate={(_, ok) =>
                setFormulaScores((prev) => ({ ...prev, cdf: ok }))
              }
            />
            <ExcelFormulaInput
              title="2. 分位数反查 NORM.INV"
              prompt={`已知累积概率 p = ${summary.target_p}，反求对应蛋重临界值 x：`}
              expectedFormulas={[
                `=NORM.INV(${summary.target_p},${summary.mu},${summary.sigma})`,
                `=NORMINV(${summary.target_p},${summary.mu},${summary.sigma})`,
              ]}
              placeholder={`=NORM.INV(${summary.target_p}, ${summary.mu}, ${summary.sigma})`}
              hintText="NORM.INV(概率, 均数, 标准差) 直接返回分位点。"
              onValidate={(_, ok) =>
                setFormulaScores((prev) => ({ ...prev, inv: ok }))
              }
            />
            <ExcelFormulaInput
              title="3. 标准正态查算 NORM.S.DIST"
              prompt="查询标准正态分布 N(0,1) 在 u = 1.96 处的左尾累积概率："
              expectedFormulas={[
                "=NORM.S.DIST(1.96,TRUE)",
                "=NORM.S.DIST(1.96,1)",
                "=NORMSDIST(1.96)",
              ]}
              placeholder="=NORM.S.DIST(1.96, TRUE)"
              hintText="对应标准正态附表中 u = 1.96 时左尾面积约 0.9750。"
              onValidate={(_, ok) =>
                setFormulaScores((prev) => ({ ...prev, std: ok }))
              }
            />
          </div>
        </section>
      )}

      {summary && (
        <section className="bg-white rounded-xl border border-slate-200 p-6 shadow-2xs">
          <ThreeLineTable
            tableNumber="表 4-1"
            title={`专属正态分布 N(${summary.mu}, ${summary.sigma}²) 概率查算核对表`}
            columns={[
              { key: "item", label: "查算项目", align: "left" },
              { key: "u", label: "标准化 u 值", align: "right" },
              { key: "result", label: "参考结果", align: "right" },
            ]}
            rows={[
              {
                item: `左尾概率 P(X ≤ ${summary.x_low} g)`,
                u: summary.u_low.toFixed(4),
                result: `${(summary.prob_less_low * 100).toFixed(2)}% (${summary.prob_less_low.toFixed(
                  4
                )})`,
              },
              {
                item: `区间概率 P(${summary.x_low} ≤ X ≤ ${summary.x_high} g)`,
                u: `${summary.u_low.toFixed(2)} ~ ${summary.u_high.toFixed(2)}`,
                result: `${(summary.prob_between * 100).toFixed(2)}% (${summary.prob_between.toFixed(
                  4
                )})`,
              },
              {
                item: `右尾概率 P(X > ${summary.x_high} g)`,
                u: summary.u_high.toFixed(4),
                result: `${(summary.prob_greater_high * 100).toFixed(2)}% (${summary.prob_greater_high.toFixed(
                  4
                )})`,
              },
              {
                item: `前 ${(summary.target_p * 100).toFixed(0)}% 分位点蛋重`,
                u: summary.target_p === 0.95 ? "1.6449" : "1.2816",
                result: `${summary.quantile_x.toFixed(2)} g`,
              },
            ]}
            note="注：以上参考值与 Excel/WPS 的 NORM.DIST / NORM.INV 计算结果完全一致。"
          />
        </section>
      )}

      <DatasetPanel
        dataset={dataset}
        loading={loading}
        error={error}
        onReload={() => void loadData()}
      />

      <LabSubmitCard
        labId="ch04"
        student={student}
        score={score}
        disabled={!dataset}
        history={history}
        payload={{
          seed_hex: dataset?.seed_hex,
          formula_checks: formulaScores,
        }}
        onSubmitted={(rec) => setHistory((prev) => [rec, ...prev])}
      />
    </div>
  );
}
