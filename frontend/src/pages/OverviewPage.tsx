import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Database,
  FileSpreadsheet,
  FlaskConical,
  Sparkles,
  Table2,
} from "lucide-react";
import { api } from "../api/client";
import { useStudentSession } from "../context/SessionContext";
import type { LabMeta } from "../types/lab";

const FALLBACK_LABS: LabMeta[] = [
  {
    lab_id: "ch02-03",
    route: "/labs/ch02-03",
    chapter: "第 2–3 章",
    title: "资料整理与描述统计",
    subtitle: "频数分布表、集中趋势与离散程度",
    status: "ready",
    excel_functions: ["AVERAGE", "MEDIAN", "STDEV.S", "VAR.S", "QUARTILE.INC", "FREQUENCY"],
    description: "基于畜牧抽样观测值编制次数分布表，计算平均数、标准差与变异系数（CV）。",
  },
  {
    lab_id: "ch04",
    route: "/labs/ch04",
    chapter: "第 4 章",
    title: "正态分布与概率查算",
    subtitle: "概率密度曲线、标准化转换与二项分布",
    status: "ready",
    excel_functions: ["NORM.DIST", "NORM.INV", "NORM.S.DIST", "NORM.S.INV", "BINOM.DIST"],
    description: "交互调节总体均值与标准差，使用 Excel/WPS 概率函数替代传统统计附表查算。",
  },
  {
    lab_id: "ch05",
    route: "/labs/ch05",
    chapter: "第 5 章",
    title: "t 检验与两类错误仿真",
    subtitle: "单样本/成对/独立两样本 t 检验与检验效能",
    status: "ready",
    excel_functions: ["T.TEST", "T.DIST.2T", "T.INV.2T", "CONFIDENCE.T"],
    description: "完成动物对比试验的假设检验与置信区间构建，直观体会 α、β 与样本量关系。",
  },
  {
    lab_id: "ch06",
    route: "/labs/ch06",
    chapter: "第 6 章",
    title: "单因素方差分析（ANOVA）",
    subtitle: "4 种饲料仔猪增重完全随机试验",
    status: "ready",
    excel_functions: ["AVERAGE", "DEVSQ", "SUMSQ", "F.DIST.RT", "F.INV.RT"],
    description: "基于一人一数饲料增重数据，完成离均差平方和分解、Excel 函数实训、三线表生成与四步法推断。",
  },
  {
    lab_id: "ch07-08",
    route: "/labs/ch07-08",
    chapter: "第 7–8 章",
    title: "卡方检验与直线相关回归",
    subtitle: "适合性/独立性检验与雏鹅生长回归建模",
    status: "ready",
    excel_functions: ["CHISQ.TEST", "CHISQ.INV.RT", "CORREL", "SLOPE", "INTERCEPT", "RSQ"],
    description: "处理计数资料 χ² 检验，并结合雏鹅初生重与 70 日龄重数据开展直线相关与回归分析。",
  },
  {
    lab_id: "ch10-12",
    route: "/labs/ch10-12",
    chapter: "第 10 / 12 章",
    title: "虚拟动物试验设计与协方差矫正",
    subtitle: "随机区组、拉丁方设计与初始体重协方差分析",
    status: "ready",
    excel_functions: ["RAND", "RANDBETWEEN", "LINEST", "COVARIANCE.S"],
    description: "在虚拟试验场中控制初始体重等协变量，体验局部控制与统计矫正对误差的缩减效果。",
  },
];

export function OverviewPage() {
  const navigate = useNavigate();
  const { student } = useStudentSession();
  const [labs, setLabs] = useState<LabMeta[]>(FALLBACK_LABS);

  useEffect(() => {
    let active = true;
    api
      .listLabs()
      .then((data) => {
        if (active && data.length > 0) setLabs(data);
      })
      .catch(() => {
        // 保持内置兜底目录，确保离线预览不空白
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      {/* 平台导览横幅 */}
      <section className="bg-white rounded-xl border border-slate-200 p-6 shadow-2xs">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-2 max-w-3xl">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Phase 1 基础实训平台 · 确定性一人一数架构</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              《生物统计附试验设计》交互式实验教学平台
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              当前已绑定学号{" "}
              <span className="font-semibold text-slate-900 tabular-nums">
                {student.student_id}
              </span>{" "}
              （{student.name}
              ）。系统根据学号生成确定性实验数据，支持一键复制进 Excel/WPS
              进行函数算式实训，并通过假设检验四步法输出规范学术三线表。
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate("/labs/ch06")}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-indigo-600 text-white hover:bg-indigo-700 transition-colors cursor-pointer shrink-0"
          >
            <FlaskConical className="h-4 w-4" />
            <span>体验第 6 章交互演示</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6 pt-5 border-t border-slate-100">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-cyan-50 text-cyan-700">
              <Database className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-900">
                一人一数确定性分发
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                基于 SHA-256(学号:实验ID) 固定随机种子，同号恒定、异号独立。
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-indigo-50 text-indigo-700">
              <FileSpreadsheet className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-900">
                Excel / WPS 函数对照
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                TSV 一键粘贴表格 + 规范化公式校验，衔接课堂软件实操。
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-emerald-50 text-emerald-700">
              <Table2 className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-900">
                三线表与四步法报告
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                自动核对统计量并输出标准学术三线表，支持 Ctrl+P 打印存档。
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 6 个实验模块卡片网格 */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            课程实验模块总览（6 个标准化插槽）
          </h2>
          <span className="text-xs text-slate-500">
            点击任意卡片进入对应实验工作台
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {labs.map((lab) => {
            const isReady = lab.status === "ready";
            return (
              <button
                key={lab.lab_id}
                type="button"
                onClick={() => navigate(lab.route)}
                className={`group text-left rounded-xl border p-5 transition-all cursor-pointer flex flex-col justify-between bg-white ${
                  isReady
                    ? "border-indigo-300 ring-1 ring-indigo-100 hover:border-indigo-500 hover:shadow-md"
                    : "border-slate-200 hover:border-slate-300 hover:shadow-sm"
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-indigo-600">
                      {lab.chapter}
                    </span>
                    {isReady ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-cyan-50 text-cyan-800 border border-cyan-200">
                        可交互组件演示
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600">
                        Phase 1 标准化插槽
                      </span>
                    )}
                  </div>

                  <div>
                    <h3 className="text-base font-bold text-slate-900 group-hover:text-indigo-700 transition-colors">
                      {lab.title}
                    </h3>
                    <p className="text-xs font-medium text-slate-500 mt-0.5">
                      {lab.subtitle}
                    </p>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">
                    {lab.description}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 space-y-2.5">
                  <div className="flex flex-wrap gap-1.5">
                    {lab.excel_functions.map((fn) => (
                      <code
                        key={fn}
                        className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[11px]"
                      >
                        {fn}
                      </code>
                    ))}
                  </div>
                  <div className="flex items-center justify-between text-xs font-medium text-indigo-600">
                    <span>{isReady ? "进入完整工作流" : "查看模块插槽"}</span>
                    <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
