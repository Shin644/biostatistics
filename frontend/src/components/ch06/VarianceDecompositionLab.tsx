import { useEffect, useMemo, useState } from "react";
import {
  Camera,
  Eye,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import type * as echarts from "echarts";
import { EChartBox } from "../lab/EChartBox";
import { computeLiveOneWayAnova, fPdf, type LiveAnovaResult } from "../../utils/statMath";
import type { GroupStat } from "../../types/lab";

type DecompositionLayer = "total" | "between" | "within";

export interface VarianceDecompositionLabProps {
  groupStats: GroupStat[];
  fCrit05: number;
  fCrit01: number;
  resetKey: string;
}

const GROUP_COLORS = ["#64748b", "#0891b2", "#4f46e5", "#7c3aed"];

/**
 * 第 6 章核心互动可视化引擎：
 * 1. 分组点图 + 可切换/点表联动的几何离差分解（SS_T / SS_t / SS_e）
 * 2. 双滑块实时调节组间效应与组内误差（60fps）
 * 3. 可直接编辑任意个体增重数据 + 快照对比
 * 4. 联动右尾 F(3, 20) 概率密度曲线与实时 F 值指针
 */
export function VarianceDecompositionLab({
  groupStats,
  fCrit05,
  fCrit01,
  resetKey,
}: VarianceDecompositionLabProps) {
  const [layer, setLayer] = useState<DecompositionLayer>("between");
  const [effectScale, setEffectScale] = useState(1.0);
  const [noiseScale, setNoiseScale] = useState(1.0);
  const [baseArrays, setBaseArrays] = useState<number[][]>(() =>
    groupStats.map((g) => [...g.values])
  );
  const [snapshot, setSnapshot] = useState<{
    label: string;
    msBetween: number;
    msWithin: number;
    fValue: number;
    pValue: number;
    etaSquared: number;
  } | null>(null);
  const [showEditor, setShowEditor] = useState(false);

  useEffect(() => {
    setBaseArrays(groupStats.map((g) => [...g.values]));
    setEffectScale(1.0);
    setNoiseScale(1.0);
    setSnapshot(null);
  }, [resetKey, groupStats]);

  const labels = useMemo(
    () => groupStats.map((g) => g.label),
    [groupStats]
  );

  // 将原始数据按「组间效应倍率」与「组内误差倍率」正交缩放：
  // x'_ij = grandMean + effectScale * (mean_i - grandMean) + noiseScale * (x_ij - mean_i)
  const transformedArrays = useMemo(() => {
    const flat = baseArrays.flat();
    if (flat.length === 0) return baseArrays;
    const grandMean = flat.reduce((s, v) => s + v, 0) / flat.length;
    return baseArrays.map((arr) => {
      const m = arr.reduce((s, v) => s + v, 0) / Math.max(1, arr.length);
      return arr.map((v) =>
        Number(
          (grandMean + effectScale * (m - grandMean) + noiseScale * (v - m)).toFixed(2)
        )
      );
    });
  }, [baseArrays, effectScale, noiseScale]);

  const live: LiveAnovaResult = useMemo(
    () => computeLiveOneWayAnova(labels, transformedArrays),
    [labels, transformedArrays]
  );

  const handleCellEdit = (gIdx: number, vIdx: number, raw: string) => {
    const parsed = Number.parseFloat(raw);
    if (!Number.isFinite(parsed)) return;
    // 回到 1.0x 缩放后再直接写入编辑值，避免双层变换迷惑
    setEffectScale(1.0);
    setNoiseScale(1.0);
    setBaseArrays((prev) =>
      prev.map((arr, idx) =>
        idx === gIdx ? arr.map((v, j) => (j === vIdx ? parsed : v)) : arr
      )
    );
  };

  const handleReset = () => {
    setBaseArrays(groupStats.map((g) => [...g.values]));
    setEffectScale(1.0);
    setNoiseScale(1.0);
    setSnapshot(null);
  };

  const handleSaveSnapshot = () => {
    setSnapshot({
      label: `效应 ${effectScale.toFixed(1)}× / 误差 ${noiseScale.toFixed(1)}×`,
      msBetween: live.msBetween,
      msWithin: live.msWithin,
      fValue: live.fValue,
      pValue: live.pValue,
      etaSquared: live.etaSquared,
    });
  };

  // SVG 坐标系计算
  const svgWidth = 560;
  const svgHeight = 310;
  const padLeft = 48;
  const padRight = 24;
  const padTop = 26;
  const padBottom = 46;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;

  const allValues = live.groups.flatMap((g) => g.values);
  const yMin = Math.floor(Math.min(...allValues, 11) - 1);
  const yMax = Math.ceil(Math.max(...allValues, 23) + 1);
  const yToPx = (val: number) =>
    padTop + ((yMax - val) / Math.max(1, yMax - yMin)) * plotH;
  const groupCenterX = (gIdx: number) =>
    padLeft + ((gIdx + 0.5) / Math.max(1, live.groups.length)) * plotW;

  const yTicks = useMemo(() => {
    const count = 5;
    const step = (yMax - yMin) / count;
    return Array.from({ length: count + 1 }, (_, i) =>
      Number((yMin + i * step).toFixed(1))
    );
  }, [yMin, yMax]);

  // 右尾 F(3, 20) 实时分布曲线 ECharts
  const fCurveOption = useMemo<echarts.EChartsOption>(() => {
    const d1 = live.dfBetween;
    const d2 = live.dfWithin;
    const maxF = Math.max(10, Math.min(35, Math.ceil(live.fValue * 1.25)));
    const steps = 120;
    const dx = maxF / steps;

    const fullLine: [number, number][] = [];
    const rej05: [number, number][] = [];
    const rej01: [number, number][] = [];

    for (let i = 1; i <= steps; i++) {
      const x = Number((i * dx).toFixed(3));
      const y = Number(fPdf(x, d1, d2).toFixed(5));
      fullLine.push([x, y]);
      if (x >= fCrit05) rej05.push([x, y]);
      if (x >= fCrit01) rej01.push([x, y]);
    }

    const clampedF = Math.min(live.fValue, maxF);
    const fIsSig01 = live.pValue < 0.01;
    const fIsSig05 = live.pValue < 0.05;
    const needleColor = fIsSig01 ? "#dc2626" : fIsSig05 ? "#d97706" : "#4f46e5";

    return {
      tooltip: {
        trigger: "axis",
        formatter: (params: unknown) => {
          const arr = Array.isArray(params) ? params : [params];
          const first = arr[0] as { value?: [number, number] } | undefined;
          if (!first?.value) return "";
          return `F = ${first.value[0].toFixed(2)}<br/>密度 f(F) = ${first.value[1].toFixed(4)}`;
        },
      },
      grid: { left: 46, right: 20, top: 34, bottom: 38 },
      xAxis: {
        type: "value",
        name: `F(${d1}, ${d2})`,
        nameLocation: "middle",
        nameGap: 22,
        min: 0,
        max: maxF,
      },
      yAxis: {
        type: "value",
        name: "密度",
        splitLine: { lineStyle: { color: "#f1f5f9" } },
      },
      series: [
        {
          name: "α=0.05 拒绝域",
          type: "line",
          smooth: true,
          showSymbol: false,
          data: rej05,
          lineStyle: { width: 0 },
          areaStyle: { color: "rgba(245, 158, 11, 0.28)" },
        },
        {
          name: "α=0.01 极显著拒绝域",
          type: "line",
          smooth: true,
          showSymbol: false,
          data: rej01,
          lineStyle: { width: 0 },
          areaStyle: { color: "rgba(239, 68, 68, 0.35)" },
        },
        {
          name: "F 分布曲线",
          type: "line",
          smooth: true,
          showSymbol: false,
          data: fullLine,
          lineStyle: { color: "#334155", width: 2 },
          markLine: {
            silent: true,
            symbol: "none",
            data: [
              {
                xAxis: fCrit05,
                lineStyle: { type: "dashed", color: "#d97706", width: 1.2 },
                label: { formatter: `F₀.₀₅=${fCrit05.toFixed(2)}`, fontSize: 10 },
              },
              {
                xAxis: fCrit01,
                lineStyle: { type: "dashed", color: "#dc2626", width: 1.2 },
                label: { formatter: `F₀.₀₁=${fCrit01.toFixed(2)}`, fontSize: 10 },
              },
              {
                xAxis: clampedF,
                lineStyle: { type: "solid", color: needleColor, width: 2.5 },
                label: {
                  formatter:
                    live.fValue > maxF
                      ? `当前 F=${live.fValue.toFixed(1)} →`
                      : `当前 F=${live.fValue.toFixed(2)}`,
                  color: needleColor,
                  fontWeight: "bold",
                  fontSize: 11,
                },
              },
            ],
          },
        },
      ],
    };
  }, [live.dfBetween, live.dfWithin, live.fValue, live.pValue, fCrit05, fCrit01]);

  const sigBadge =
    live.pValue < 0.01
      ? {
          text: "P < 0.01 · 极显著差异 (**)",
          cls: "bg-rose-50 text-rose-700 border-rose-200",
        }
      : live.pValue < 0.05
      ? {
          text: "P < 0.05 · 显著差异 (*)",
          cls: "bg-amber-50 text-amber-800 border-amber-200",
        }
      : {
          text: "P ≥ 0.05 · 差异不显著 (ns)",
          cls: "bg-slate-100 text-slate-700 border-slate-300",
        };

  return (
    <section className="bg-white rounded-xl border border-indigo-200 shadow-xs overflow-hidden">
      {/* 顶栏控制条 */}
      <div className="px-5 py-4 bg-gradient-to-r from-indigo-50/80 via-white to-cyan-50/60 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="p-2 rounded-lg bg-indigo-600 text-white mt-0.5">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">
              方差分解交互沙盒：几何离差联动 + 实时 F 分布曲线
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              点击下方方差分析表的任意一行切换几何离差高亮，拖动滑块或直接修改数据，60fps 观察 F 值如何跨过拒绝域
            </p>
          </div>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSaveSnapshot}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-indigo-200 bg-white text-indigo-700 hover:bg-indigo-50 cursor-pointer"
          >
            <Camera className="h-3.5 w-3.5" />
            <span>定格快照 A 对比</span>
          </button>
          <button
            type="button"
            onClick={() => setShowEditor((prev) => !prev)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
              showEditor
                ? "bg-cyan-600 text-white border-cyan-600"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            <span>{showEditor ? "收起数据编辑器" : "直接编辑个体数据"}</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>重置本学号原数据</span>
          </button>
        </div>
      </div>

      <div className="p-5 space-y-5">
        {/* 双滑块 + 实时显著性状态 */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center bg-slate-50 rounded-xl border border-slate-200 p-4">
          <div className="lg:col-span-4 space-y-1.5 tabular-nums">
            <div className="flex justify-between text-xs font-medium">
              <span className="inline-flex items-center gap-1 text-indigo-700">
                <SlidersHorizontal className="h-3.5 w-3.5" />
                处理间效应（拉开组均距）
              </span>
              <span className="font-bold text-indigo-700">
                {effectScale.toFixed(2)}×
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={2.2}
              step={0.05}
              value={effectScale}
              onChange={(e) => setEffectScale(Number(e.target.value))}
              className="w-full accent-indigo-600"
            />
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>0×（无饲料差异）</span>
              <span>1×（原始）</span>
              <span>2.2×（大效应）</span>
            </div>
          </div>

          <div className="lg:col-span-4 space-y-1.5 tabular-nums">
            <div className="flex justify-between text-xs font-medium">
              <span className="inline-flex items-center gap-1 text-cyan-700">
                <SlidersHorizontal className="h-3.5 w-3.5" />
                组内个体波动（随机误差 σ）
              </span>
              <span className="font-bold text-cyan-700">
                {noiseScale.toFixed(2)}×
              </span>
            </div>
            <input
              type="range"
              min={0.2}
              max={2.2}
              step={0.05}
              value={noiseScale}
              onChange={(e) => setNoiseScale(Number(e.target.value))}
              className="w-full accent-cyan-600"
            />
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>0.2×（高度整齐）</span>
              <span>1×（原始）</span>
              <span>2.2×（个体杂乱）</span>
            </div>
          </div>

          <div className="lg:col-span-4 flex flex-col items-start lg:items-end justify-center gap-1.5 tabular-nums">
            <span
              className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${sigBadge.cls}`}
            >
              {sigBadge.text}
            </span>
            <div className="text-xs text-slate-600">
              实时 F ={" "}
              <strong className="text-slate-900">
                {live.fValue.toFixed(2)}
              </strong>{" "}
              ｜ P ={" "}
              <strong className="text-slate-900">
                {live.pValue < 0.0001
                  ? live.pValue.toExponential(2)
                  : live.pValue.toFixed(4)}
              </strong>{" "}
              ｜ 解释度 η² ={" "}
              <strong className="text-indigo-700">
                {(live.etaSquared * 100).toFixed(1)}%
              </strong>
            </div>
          </div>
        </div>

        {/* 左：几何方差分解 SVG 图  |  右：实时 F 分布曲线 */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700">
                几何离差分解视图（点击按钮或下方表格行联动）
              </span>
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-medium">
                {(
                  [
                    { id: "total", label: "总变异 SS_T" },
                    { id: "between", label: "组间变异 SS_t" },
                    { id: "within", label: "组内误差 SS_e" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setLayer(tab.id)}
                    className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                      layer === tab.id
                        ? "bg-white text-indigo-700 shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-2 overflow-x-auto">
              <svg
                viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                className="w-full h-auto min-w-[440px] select-none"
                role="img"
                aria-label="方差分解几何示意图"
              >
                {/* Y 轴网格线与刻度 */}
                {yTicks.map((t) => {
                  const y = yToPx(t);
                  return (
                    <g key={t}>
                      <line
                        x1={padLeft}
                        x2={svgWidth - padRight}
                        y1={y}
                        y2={y}
                        stroke="#e2e8f0"
                        strokeWidth={1}
                      />
                      <text
                        x={padLeft - 8}
                        y={y + 4}
                        textAnchor="end"
                        fontSize={10}
                        fill="#64748b"
                      >
                        {t}
                      </text>
                    </g>
                  );
                })}

                {/* 总均数水平虚线 */}
                <line
                  x1={padLeft}
                  x2={svgWidth - padRight}
                  y1={yToPx(live.grandMean)}
                  y2={yToPx(live.grandMean)}
                  stroke="#0f172a"
                  strokeWidth={1.6}
                  strokeDasharray="6 4"
                />
                <text
                  x={svgWidth - padRight - 4}
                  y={yToPx(live.grandMean) - 6}
                  textAnchor="end"
                  fontSize={10}
                  fontWeight="bold"
                  fill="#0f172a"
                >
                  总均数 x̄.. = {live.grandMean.toFixed(2)}
                </text>

                {/* 各处理组几何元素 */}
                {live.groups.map((g, gIdx) => {
                  const cx = groupCenterX(gIdx);
                  const meanY = yToPx(g.mean);
                  const grandY = yToPx(live.grandMean);
                  const color = GROUP_COLORS[gIdx % GROUP_COLORS.length];

                  return (
                    <g key={g.label}>
                      {/* 组间离差柱带（SS_t 高亮模式） */}
                      {layer === "between" && (
                        <rect
                          x={cx - 34}
                          y={Math.min(meanY, grandY)}
                          width={68}
                          height={Math.max(2, Math.abs(meanY - grandY))}
                          fill="rgba(79, 70, 229, 0.16)"
                          stroke="#4f46e5"
                          strokeWidth={1.5}
                          strokeDasharray="3 2"
                          rx={4}
                        />
                      )}

                      {/* 组均数短横线 */}
                      <line
                        x1={cx - 36}
                        x2={cx + 36}
                        y1={meanY}
                        y2={meanY}
                        stroke={color}
                        strokeWidth={layer === "between" ? 3.2 : 2.2}
                      />
                      <text
                        x={cx}
                        y={meanY - 6}
                        textAnchor="middle"
                        fontSize={10}
                        fontWeight="bold"
                        fill={color}
                      >
                        x̄={g.mean.toFixed(2)}
                      </text>

                      {/* 个体观测点与离差竖线 */}
                      {g.values.map((val, vIdx) => {
                        const px = cx + (vIdx - (g.values.length - 1) / 2) * 11;
                        const py = yToPx(val);
                        return (
                          <g key={vIdx}>
                            {layer === "total" && (
                              <line
                                x1={px}
                                x2={px}
                                y1={py}
                                y2={grandY}
                                stroke="#6366f1"
                                strokeWidth={1.5}
                                strokeOpacity={0.75}
                              />
                            )}
                            {layer === "within" && (
                              <line
                                x1={px}
                                x2={px}
                                y1={py}
                                y2={meanY}
                                stroke="#0891b2"
                                strokeWidth={1.8}
                                strokeOpacity={0.9}
                              />
                            )}
                            <circle
                              cx={px}
                              cy={py}
                              r={4.2}
                              fill={color}
                              stroke="#ffffff"
                              strokeWidth={1.2}
                            >
                              <title>{`${g.label} #${vIdx + 1}: ${val} kg`}</title>
                            </circle>
                          </g>
                        );
                      })}

                      {/* X 轴组标签 */}
                      <text
                        x={cx}
                        y={svgHeight - 18}
                        textAnchor="middle"
                        fontSize={11}
                        fontWeight={600}
                        fill="#334155"
                      >
                        {g.label.split(" ")[0]}
                      </text>
                      <text
                        x={cx}
                        y={svgHeight - 5}
                        textAnchor="middle"
                        fontSize={9.5}
                        fill="#64748b"
                      >
                        {g.label.split(" ")[1] ?? ""}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* SS_t / SS_e 变异分解能量条 */}
            <div className="space-y-1 tabular-nums">
              <div className="flex justify-between text-xs text-slate-600">
                <span>
                  处理间解释变异 SS_t：
                  <strong className="text-indigo-700">
                    {(live.etaSquared * 100).toFixed(1)}%
                  </strong>{" "}
                  ({live.ssBetween.toFixed(2)})
                </span>
                <span>
                  组内随机误差 SS_e：
                  <strong className="text-cyan-700">
                    {((1 - live.etaSquared) * 100).toFixed(1)}%
                  </strong>{" "}
                  ({live.ssWithin.toFixed(2)})
                </span>
              </div>
              <div className="h-3 w-full rounded-full overflow-hidden flex bg-slate-200">
                <div
                  className="bg-indigo-600 transition-all duration-150"
                  style={{ width: `${Math.max(2, live.etaSquared * 100)}%` }}
                />
                <div
                  className="bg-cyan-500 transition-all duration-150"
                  style={{
                    width: `${Math.max(2, (1 - live.etaSquared) * 100)}%`,
                  }}
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-slate-700 mb-1">
                右尾 F({live.dfBetween}, {live.dfWithin}) 分布与实时检验指针
              </div>
              <EChartBox
                option={fCurveOption}
                className="w-full h-64"
                ariaLabel="实时 F 分布曲线与拒绝域"
              />
            </div>

            {/* 点击行即可联动左侧几何离差图的迷你 ANOVA 联动表 */}
            <div className="rounded-lg border border-slate-200 overflow-hidden text-xs tabular-nums">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <th className="px-2.5 py-1.5 text-left">点击行联动图形</th>
                    <th className="px-2 py-1.5 text-right">SS</th>
                    <th className="px-2 py-1.5 text-center">df</th>
                    <th className="px-2 py-1.5 text-right">MS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr
                    onClick={() => setLayer("between")}
                    className={`cursor-pointer transition-colors ${
                      layer === "between"
                        ? "bg-indigo-50 text-indigo-900 font-semibold"
                        : "hover:bg-slate-50"
                    }`}
                  >
                    <td className="px-2.5 py-1.5">处理间 (SS_t)</td>
                    <td className="px-2 py-1.5 text-right">
                      {live.ssBetween.toFixed(2)}
                    </td>
                    <td className="px-2 py-1.5 text-center">{live.dfBetween}</td>
                    <td className="px-2 py-1.5 text-right">
                      {live.msBetween.toFixed(2)}
                    </td>
                  </tr>
                  <tr
                    onClick={() => setLayer("within")}
                    className={`cursor-pointer transition-colors ${
                      layer === "within"
                        ? "bg-cyan-50 text-cyan-900 font-semibold"
                        : "hover:bg-slate-50"
                    }`}
                  >
                    <td className="px-2.5 py-1.5">组内误差 (SS_e)</td>
                    <td className="px-2 py-1.5 text-right">
                      {live.ssWithin.toFixed(2)}
                    </td>
                    <td className="px-2 py-1.5 text-center">{live.dfWithin}</td>
                    <td className="px-2 py-1.5 text-right">
                      {live.msWithin.toFixed(2)}
                    </td>
                  </tr>
                  <tr
                    onClick={() => setLayer("total")}
                    className={`cursor-pointer transition-colors ${
                      layer === "total"
                        ? "bg-slate-200/70 text-slate-900 font-semibold"
                        : "hover:bg-slate-50"
                    }`}
                  >
                    <td className="px-2.5 py-1.5">总变异 (SS_T)</td>
                    <td className="px-2 py-1.5 text-right">
                      {live.ssTotal.toFixed(2)}
                    </td>
                    <td className="px-2 py-1.5 text-center">{live.dfTotal}</td>
                    <td className="px-2 py-1.5 text-right">—</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* 快照 A vs 当前实时状态对比条 */}
        {snapshot && (
          <div className="rounded-lg bg-indigo-50/70 border border-indigo-200 p-3.5 text-xs tabular-nums flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="font-semibold text-indigo-900">
                快照 A（{snapshot.label}）：
              </span>
              MS_t = {snapshot.msBetween.toFixed(2)}，MS_e ={" "}
              {snapshot.msWithin.toFixed(2)}，F = {snapshot.fValue.toFixed(2)}
              ，P = {snapshot.pValue.toFixed(4)}
            </div>
            <div>
              <span className="font-semibold text-cyan-900">当前状态：</span>
              MS_t = {live.msBetween.toFixed(2)}，MS_e ={" "}
              {live.msWithin.toFixed(2)}，F ={" "}
              <strong>{live.fValue.toFixed(2)}</strong>（变化{" "}
              {live.fValue - snapshot.fValue >= 0 ? "+" : ""}
              {(live.fValue - snapshot.fValue).toFixed(2)}）
            </div>
          </div>
        )}

        {/* 可直接编辑的 4×6 仔猪数据微调面板 */}
        {showEditor && (
          <div className="rounded-xl border border-cyan-200 bg-cyan-50/30 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-cyan-900">
                实时数据微调器（试着把任意 1 头仔猪体重改成 30 kg，立刻观察误差 MS_e 暴涨与 F 值下跌）
              </span>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {live.groups.map((g, gIdx) => (
                <div
                  key={g.label}
                  className="bg-white rounded-lg border border-slate-200 p-2.5 space-y-1.5"
                >
                  <div className="text-xs font-semibold text-slate-800 truncate">
                    {g.label}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {g.values.map((val, vIdx) => (
                      <input
                        key={vIdx}
                        type="number"
                        step="0.5"
                        value={val}
                        onChange={(e) =>
                          handleCellEdit(gIdx, vIdx, e.target.value)
                        }
                        className="w-full px-2 py-1 rounded border border-slate-300 text-xs font-mono tabular-nums focus:outline-none focus:border-indigo-500"
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
