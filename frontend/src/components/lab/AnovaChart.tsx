import { useEffect, useRef } from "react";
import * as echarts from "echarts";
import type { GroupStat } from "../../types/lab";

export interface AnovaChartProps {
  groupStats: GroupStat[];
  grandMean: number;
  method?: "lsd" | "duncan";
}

/**
 * 使用 ECharts 展示各饲料处理组的增重均值柱状图、显著性字母标记与个体散点分布。
 */
export function AnovaChart({
  groupStats,
  grandMean,
  method = "duncan",
}: AnovaChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const chart = echarts.init(containerRef.current);
    chartRef.current = chart;

    const handleResize = () => chart.resize();
    window.addEventListener("resize", handleResize);
    return () => {
      window.removeEventListener("resize", handleResize);
      chart.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || groupStats.length === 0) return;

    const categories = groupStats.map((g) => g.label.replace(" ", "\n"));
    const barData = groupStats.map((g) => {
      const letter =
        method === "lsd"
          ? g.lsd_letter_05 ?? ""
          : g.duncan_letter_05 ?? "";
      return {
        value: Number(g.mean.toFixed(2)),
        letter,
      };
    });

    const scatterPoints: [number, number][] = [];
    groupStats.forEach((g, gIdx) => {
      g.values.forEach((v, vIdx) => {
        const jitter = (vIdx - (g.values.length - 1) / 2) * 0.045;
        scatterPoints.push([gIdx + jitter, v]);
      });
    });

    const allVals = groupStats.flatMap((g) => g.values);
    const minVal = Math.floor(Math.min(...allVals) - 1.5);
    const maxVal = Math.ceil(Math.max(...allVals) + 2.5);

    chart.setOption({
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
      },
      grid: {
        left: 52,
        right: 28,
        top: 44,
        bottom: 54,
      },
      legend: {
        top: 6,
        right: 16,
        textStyle: { fontSize: 12, color: "#475569" },
      },
      xAxis: {
        type: "category",
        data: categories,
        axisLine: { lineStyle: { color: "#cbd5e1" } },
        axisLabel: { color: "#334155", fontSize: 12, interval: 0 },
      },
      yAxis: {
        type: "value",
        name: "28天增重 (kg)",
        min: minVal,
        max: maxVal,
        nameTextStyle: { color: "#64748b", fontSize: 11 },
        splitLine: { lineStyle: { color: "#f1f5f9" } },
        axisLabel: { color: "#475569", fontSize: 11 },
      },
      series: [
        {
          name: "组均数",
          type: "bar",
          barWidth: "42%",
          data: barData,
          itemStyle: {
            color: "#4f46e5",
            borderRadius: [6, 6, 0, 0],
            opacity: 0.85,
          },
          label: {
            show: true,
            position: "top",
            distance: 6,
            color: "#0f172a",
            fontWeight: "bold",
            fontSize: 12,
            formatter: (params: unknown) => {
              const item = params as {
                data?: { value: number; letter: string };
              };
              if (!item.data) return "";
              return item.data.letter
                ? `${item.data.value.toFixed(2)} ${item.data.letter}`
                : item.data.value.toFixed(2);
            },
          },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { type: "dashed", color: "#0891b2", width: 1.5 },
            label: {
              formatter: `总均数 ${grandMean.toFixed(2)}`,
              color: "#0e7490",
              fontSize: 11,
            },
            data: [{ yAxis: grandMean }],
          },
        },
        {
          name: "个体观测值",
          type: "scatter",
          symbolSize: 8,
          data: scatterPoints,
          itemStyle: {
            color: "#06b6d4",
            borderColor: "#ffffff",
            borderWidth: 1.5,
          },
          z: 5,
        },
      ],
    });
  }, [groupStats, grandMean, method]);

  return (
    <div
      ref={containerRef}
      className="w-full h-80"
      aria-label="单因素方差分析组均数、显著性字母与样本点分布图"
    />
  );
}
