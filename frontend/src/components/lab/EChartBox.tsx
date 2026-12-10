import { useEffect, useRef } from "react";
import * as echarts from "echarts";

export interface EChartBoxProps {
  option: echarts.EChartsOption | null;
  className?: string;
  ariaLabel?: string;
}

/**
 * 通用响应式 ECharts 容器组件，封装初始化、更新与窗口尺寸自适应。
 */
export function EChartBox({
  option,
  className = "w-full h-76",
  ariaLabel = "统计可视化图表",
}: EChartBoxProps) {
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
    if (!chartRef.current || !option) return;
    chartRef.current.setOption(option, true);
  }, [option]);

  return <div ref={containerRef} className={className} aria-label={ariaLabel} />;
}
