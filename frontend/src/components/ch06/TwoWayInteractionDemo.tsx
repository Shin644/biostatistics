import { useMemo, useState } from "react";
import { Layers } from "lucide-react";
import type * as echarts from "echarts";
import { EChartBox } from "../lab/EChartBox";

/**
 * 第六章两因素方差分析（交互作用轮廓图）互动演示：
 * 以「饲料配方（A1基础 / A2益生菌）× 仔猪品种（B1杜洛克 / B2长白）」直观展示主效应与交互作用。
 */
export function TwoWayInteractionDemo() {
  // interaction = 0 表示平行无交互；>0 表示协同增效；<-4 表示交叉反转交互
  const [interaction, setInteraction] = useState(0);

  const means = useMemo(() => {
    const a1b1 = 16.0;
    const a2b1 = 19.2;
    const a1b2 = 17.5;
    const a2b2 = Number((20.7 + interaction).toFixed(2));
    return { a1b1, a2b1, a1b2, a2b2 };
  }, [interaction]);

  const diagnosis = useMemo(() => {
    const slope1 = means.a2b1 - means.a1b1;
    const slope2 = means.a2b2 - means.a1b2;
    if (Math.abs(interaction) < 0.35) {
      return {
        tag: "无明显交互作用（两线近似平行）",
        color: "bg-slate-100 text-slate-700 border-slate-300",
        desc: `益生菌在两个品种上的增重提升幅度几乎一致（杜洛克 +${slope1.toFixed(
          1
        )} kg，长白 +${slope2.toFixed(1)} kg），可以直接单独解读饲料主效应与品种主效应。`,
      };
    }
    if (slope1 * slope2 > 0) {
      return {
        tag: "量变型协同交互（斜率不等但不交叉）",
        color: "bg-indigo-50 text-indigo-700 border-indigo-200",
        desc: `益生菌对两个品种均有效，但在长白猪上增幅（+${slope2.toFixed(
          1
        )} kg）明显不同于杜洛克（+${slope1.toFixed(1)} kg），说明存在品种×日粮协同交互。`,
      };
    }
    return {
      tag: "质变型交叉交互（两线相交反转）",
      color: "bg-rose-50 text-rose-700 border-rose-200",
      desc: `同一饲料在不同品种上方向相反（杜洛克 +${slope1.toFixed(
        1
      )} kg，长白 ${slope2.toFixed(
        1
      )} kg）！此时必须按品种分别分析简单效应，切忌直接泛化主效应结论。`,
    };
  }, [means, interaction]);

  const option = useMemo<echarts.EChartsOption>(
    () => ({
      tooltip: { trigger: "axis" },
      legend: { top: 4, textStyle: { fontSize: 12 } },
      grid: { left: 52, right: 24, top: 38, bottom: 38 },
      xAxis: {
        type: "category",
        data: ["A₁ 基础日粮", "A₂ 益生菌日粮"],
        axisLabel: { fontSize: 12, color: "#334155" },
      },
      yAxis: {
        type: "value",
        name: "28天平均增重 (kg)",
        min: 13,
        max: 25,
        splitLine: { lineStyle: { color: "#f1f5f9" } },
      },
      series: [
        {
          name: "B₁ 杜洛克猪",
          type: "line",
          symbolSize: 10,
          data: [means.a1b1, means.a2b1],
          lineStyle: { color: "#4f46e5", width: 3 },
          itemStyle: { color: "#4f46e5" },
        },
        {
          name: "B₂ 长白猪",
          type: "line",
          symbolSize: 10,
          data: [means.a1b2, means.a2b2],
          lineStyle: { color: "#0891b2", width: 3 },
          itemStyle: { color: "#0891b2" },
        },
      ],
    }),
    [means]
  );

  return (
    <section className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="p-2 rounded-lg bg-cyan-50 text-cyan-700 mt-0.5">
            <Layers className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              拓展演示：两因素方差分析（A 饲料配方 × B 仔猪品种）交互作用轮廓图
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              切换典型场景或拖动交互强度，直观区分“平行无交互”、“协同交互”与“交叉反转交互”
            </p>
          </div>
        </div>
        <div className="no-print flex flex-wrap gap-1.5 text-xs">
          {[
            { label: "平行（无交互）", val: 0 },
            { label: "协同增效", val: 2.8 },
            { label: "交叉反转", val: -5.2 },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => setInteraction(preset.val)}
              className={`px-2.5 py-1 rounded-md border font-medium cursor-pointer ${
                Math.abs(interaction - preset.val) < 0.05
                  ? "bg-indigo-600 text-white border-indigo-600"
                  : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
        <div className="lg:col-span-7">
          <EChartBox
            option={option}
            className="w-full h-64"
            ariaLabel="两因素方差分析交互作用图"
          />
        </div>
        <div className="lg:col-span-5 space-y-3">
          <div className="space-y-1.5 tabular-nums">
            <div className="flex justify-between text-xs font-medium">
              <span className="text-slate-600">交互效应强度 δ_AB (kg)</span>
              <span className="font-bold text-indigo-700">
                {interaction >= 0 ? `+${interaction.toFixed(1)}` : interaction.toFixed(1)}{" "}
                kg
              </span>
            </div>
            <input
              type="range"
              min={-6.0}
              max={3.5}
              step={0.1}
              value={interaction}
              onChange={(e) => setInteraction(Number(e.target.value))}
              className="w-full accent-indigo-600"
            />
          </div>

          <div className={`rounded-lg border p-3.5 space-y-1.5 ${diagnosis.color}`}>
            <div className="text-xs font-bold">{diagnosis.tag}</div>
            <p className="text-xs leading-relaxed opacity-90">{diagnosis.desc}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
