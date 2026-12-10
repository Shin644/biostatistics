import { useMemo, useState } from "react";
import { Flame } from "lucide-react";
import type * as echarts from "echarts";
import { EChartBox } from "../lab/EChartBox";
import { MathFormula } from "../lab/MathFormula";

/**
 * 第六章讲稿开篇互动导入：
 * 直观演示为什么多组比较不能反复做两两 t 检验（检验次数 C(k,2) 与整体 I 类错误率膨胀）。
 */
export function TypeIErrorInflationDemo() {
  const [kGroups, setKGroups] = useState(5);
  const [alpha, setAlpha] = useState(0.05);

  const pairs = (kGroups * (kGroups - 1)) / 2;
  const familyWiseError = 1 - Math.pow(1 - alpha, pairs);

  const chartOption = useMemo<echarts.EChartsOption>(() => {
    const ks = [2, 3, 4, 5, 6, 7, 8, 9, 10];
    const rates = ks.map((k) => {
      const m = (k * (k - 1)) / 2;
      return Number(((1 - Math.pow(1 - alpha, m)) * 100).toFixed(1));
    });

    return {
      tooltip: {
        trigger: "axis",
        formatter: (params: unknown) => {
          const arr = Array.isArray(params) ? params : [params];
          const first = arr[0] as { name?: string; value?: number } | undefined;
          if (!first?.name) return "";
          const k = Number(first.name);
          const m = (k * (k - 1)) / 2;
          return `处理组数 k = ${k}<br/>两两 t 检验次数 C(${k},2) = ${m} 次<br/>整体 I 类错误率 = <b>${first.value}%</b>`;
        },
      },
      grid: { left: 52, right: 20, top: 28, bottom: 40 },
      xAxis: {
        type: "category",
        name: "处理组数 k",
        nameLocation: "middle",
        nameGap: 24,
        data: ks.map(String),
      },
      yAxis: {
        type: "value",
        name: "假阳性风险 (%)",
        min: 0,
        max: 100,
        splitLine: { lineStyle: { color: "#f1f5f9" } },
      },
      series: [
        {
          name: "整体 I 类错误率",
          type: "line",
          smooth: true,
          symbolSize: 8,
          data: rates.map((val, idx) => ({
            value: val,
            itemStyle: {
              color: ks[idx] === kGroups ? "#dc2626" : "#4f46e5",
              borderWidth: ks[idx] === kGroups ? 3 : 1,
            },
            symbolSize: ks[idx] === kGroups ? 12 : 7,
          })),
          lineStyle: { color: "#4f46e5", width: 2.5 },
          areaStyle: { color: "rgba(239, 68, 68, 0.12)" },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { type: "dashed", color: "#0891b2" },
            data: [
              {
                yAxis: alpha * 100,
                label: { formatter: `名义 α=${(alpha * 100).toFixed(0)}%` },
              },
            ],
          },
        },
      ],
    };
  }, [kGroups, alpha]);

  return (
    <section className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="p-2 rounded-lg bg-rose-50 text-rose-600 mt-0.5">
            <Flame className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              情境导入：为什么多组比较不能反复做 t 检验？（I 类错误膨胀模拟器）
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              拖动处理组数 k，直观体会讲稿中“两两 t 检验次数剧增、假阳性概率失控”的核心痛点
            </p>
          </div>
        </div>
        <div className="inline-flex items-center gap-1.5 text-xs">
          <span className="text-slate-500">单次 α:</span>
          {[0.01, 0.05, 0.1].map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => setAlpha(a)}
              className={`px-2 py-1 rounded border font-medium cursor-pointer tabular-nums ${
                alpha === a
                  ? "bg-indigo-600 text-white border-indigo-600"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              {a}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
        <div className="lg:col-span-5 space-y-4">
          <div className="space-y-2">
            <div className="flex justify-between text-xs font-medium tabular-nums">
              <span className="text-slate-600">试验处理组数 k</span>
              <span className="text-indigo-700 font-bold text-sm">
                k = {kGroups} 个处理
              </span>
            </div>
            <input
              type="range"
              min={2}
              max={10}
              step={1}
              value={kGroups}
              onChange={(e) => setKGroups(Number(e.target.value))}
              className="w-full accent-indigo-600"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 tabular-nums">
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
              <div className="text-[11px] text-slate-500">
                两两 t 检验次数 C(k, 2)
              </div>
              <div className="text-2xl font-bold text-slate-900 mt-0.5">
                {pairs} <span className="text-xs font-normal">次</span>
              </div>
            </div>
            <div className="rounded-lg bg-rose-50 border border-rose-200 p-3">
              <div className="text-[11px] text-rose-700">
                整体犯 I 类错误概率 α*
              </div>
              <div className="text-2xl font-bold text-rose-700 mt-0.5">
                {(familyWiseError * 100).toFixed(1)}%
              </div>
            </div>
          </div>

          <div className="rounded-lg bg-slate-50 border border-slate-100 p-3 space-y-1.5">
            <MathFormula
              latex={`\\alpha^* = 1 - (1 - \\alpha)^{C_k^2} = 1 - (1 - ${alpha})^{${pairs}} = ${(
                familyWiseError * 100
              ).toFixed(1)}\\%`}
              displayMode
            />
            <p className="text-xs text-slate-600 leading-relaxed">
              当 <MathFormula latex={`k = ${kGroups}`} /> 时，哪怕各处理总体均数完全相同（
              <MathFormula latex="H_0" /> 为真），做 {pairs} 次两两{" "}
              <MathFormula latex="t" /> 检验也有{" "}
              <strong className="text-rose-700">
                {(familyWiseError * 100).toFixed(1)}%
              </strong>{" "}
              的概率误判存在显著差异！因此必须使用 <strong>方差分析（ANOVA）</strong>{" "}
              进行整体 F 检验。
            </p>
          </div>
        </div>

        <div className="lg:col-span-7">
          <EChartBox
            option={chartOption}
            className="w-full h-64"
            ariaLabel="多次 t 检验 I 类错误率膨胀曲线"
          />
        </div>
      </div>
    </section>
  );
}
