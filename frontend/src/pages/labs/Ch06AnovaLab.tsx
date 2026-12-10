import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  FlaskConical,
  GitCompareArrows,
  Lock,
  Presentation,
  ShieldCheck,
} from "lucide-react";
import { api } from "../../api/client";
import { AnovaExamTable } from "../../components/ch06/AnovaExamTable";
import { TwoWayInteractionDemo } from "../../components/ch06/TwoWayInteractionDemo";
import { TypeIErrorInflationDemo } from "../../components/ch06/TypeIErrorInflationDemo";
import { VarianceDecompositionLab } from "../../components/ch06/VarianceDecompositionLab";
import {
  DatasetPanel,
  ExcelFormulaInput,
  HypothesisStepper,
  MathFormula,
  ThreeLineTable,
} from "../../components/lab";
import { AnovaChart } from "../../components/lab/AnovaChart";
import type { HypothesisResult } from "../../components/lab/HypothesisStepper";
import { LabSubmitCard } from "../../components/lab/LabSubmitCard";
import { useStudentSession } from "../../context/SessionContext";
import { useWorkbench } from "../../context/WorkbenchContext";
import type {
  Ch06Summary,
  DatasetResponse,
  SubmissionRecord,
} from "../../types/lab";

export function Ch06AnovaLab() {
  const { student } = useStudentSession();
  const { mode, setMode } = useWorkbench();
  const isDemoMode = mode === "demo";

  const [dataset, setDataset] = useState<DatasetResponse<Ch06Summary> | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<SubmissionRecord[]>([]);

  // 多重比较方法切换（LSD 最小显著差数法 vs Duncan 新复极差法）
  const [mcMethod, setMcMethod] = useState<"duncan" | "lsd">("duncan");

  // Excel 公式校验状态（4 题）
  const [formulaScores, setFormulaScores] = useState<Record<string, boolean>>({
    mean: false,
    devsq: false,
    fdist: false,
    tinv: false,
  });

  // 上机实训模式：ANOVA 三线表填空核对进度
  const [examPassedCount, setExamPassedCount] = useState(0);

  // 假设检验四步法状态
  const [hypothesisResult, setHypothesisResult] =
    useState<HypothesisResult | null>(null);

  const loadDatasetAndHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ds, subs] = await Promise.all([
        api.getLabDataset<Ch06Summary>("ch06", student.student_id),
        api.listStudentSubmissions(student.student_id).catch(() => []),
      ]);
      setDataset(ds);
      setHistory(subs.filter((s) => s.lab_id === "ch06"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载实验数据失败");
    } finally {
      setLoading(false);
    }
  }, [student.student_id]);

  useEffect(() => {
    setFormulaScores({ mean: false, devsq: false, fdist: false, tinv: false });
    setExamPassedCount(0);
    void loadDatasetAndHistory();
  }, [loadDatasetAndHistory]);

  const handleExamProgress = useCallback((passed: number) => {
    setExamPassedCount(passed);
  }, []);

  const summary = dataset?.summary;
  const levene = summary?.levene_test;
  const mc = summary?.multiple_comparisons;

  // 在上机实训模式下，填完 6 格 ANOVA 表后解锁完整报告；在课堂演示模式下始终可见
  const reportUnlocked = isDemoMode || examPassedCount === 6;

  const descriptiveRows = useMemo(() => {
    if (!summary) return [];
    return summary.group_stats.map((g) => {
      const lower =
        mcMethod === "lsd" ? g.lsd_letter_05 ?? "" : g.duncan_letter_05 ?? "";
      const upper =
        mcMethod === "lsd" ? g.lsd_letter_01 ?? "" : g.duncan_letter_01 ?? "";
      return {
        label: g.label,
        n: g.n,
        mean_sd: `${g.mean.toFixed(2)} ± ${g.std.toFixed(2)}`,
        letter_05: lower,
        letter_01: upper,
        devsq: g.devsq.toFixed(4),
      };
    });
  }, [summary, mcMethod]);

  const anovaRows = useMemo(() => {
    if (!summary) return [];
    return [
      {
        source: "处理间（不同饲料）",
        ss: summary.ss_between.toFixed(4),
        df: summary.df_between,
        ms: summary.ms_between.toFixed(4),
        f: `${summary.f_value.toFixed(4)}${
          summary.significance === "ns" ? "" : summary.significance
        }`,
        p: summary.p_value.toFixed(6),
      },
      {
        source: "组内（随机误差）",
        ss: summary.ss_within.toFixed(4),
        df: summary.df_within,
        ms: summary.ms_within.toFixed(4),
        f: "—",
        p: "—",
      },
      {
        source: "总变异",
        ss: summary.ss_total.toFixed(4),
        df: summary.df_total,
        ms: "—",
        f: "—",
        p: "—",
      },
    ];
  }, [summary]);

  const pairwiseRows = useMemo(() => {
    if (!mc) return [];
    return mc.pairwise.map((pair) => {
      const isLsd = mcMethod === "lsd";
      const sig = isLsd ? pair.lsd_sig : pair.duncan_sig;
      return {
        pair: `${pair.group_a} vs ${pair.group_b}`,
        diff: pair.diff.toFixed(4),
        span_p: pair.span_p,
        crit_05: isLsd ? mc.lsd_05.toFixed(4) : pair.duncan_lsr_05.toFixed(4),
        crit_01: isLsd ? mc.lsd_01.toFixed(4) : pair.duncan_lsr_01.toFixed(4),
        extra: isLsd ? pair.lsd_p_value.toFixed(6) : `LSR(p=${pair.span_p})`,
        sig,
      };
    });
  }, [mc, mcMethod]);

  const hypothesisConfig = useMemo(() => {
    if (!summary) return null;
    const correctDecision: "reject_01" | "reject_05" | "fail_to_reject" =
      summary.p_value < 0.01
        ? "reject_01"
        : summary.p_value < 0.05
        ? "reject_05"
        : "fail_to_reject";

    const isSignificant = summary.p_value < 0.05;
    return {
      h0Options: [
        {
          id: "h0_equal",
          label:
            "H₀: 4 种饲料配方下仔猪 28 天总体平均增重相等；Hₐ: 4 种饲料总体均数不全相等",
          latex:
            "H_0: \\mu_A = \\mu_B = \\mu_C = \\mu_D, \\quad H_A: \\text{至少有两组 } \\mu_i \\text{ 不等}",
        },
        {
          id: "h0_all_diff",
          label: "H₀: 4 种饲料增重均数为 0；Hₐ: 所有组两两均值均不相同",
          latex:
            "H_0: \\mu_1 = \\mu_2 = 0, \\quad H_A: \\mu_A \\ne \\mu_B \\ne \\mu_C \\ne \\mu_D",
        },
      ],
      correctH0Id: "h0_equal",
      statLabel: "F 值",
      expectedStat: summary.f_value,
      expectedPValue: summary.p_value,
      statTolerance: 0.05,
      pTolerance: 0.005,
      correctDecision,
      conclusionOptions: [
        {
          id: "conc_sig",
          label: `不同饲料配方对断奶仔猪 28 天增重有统计学${
            summary.p_value < 0.01 ? "极显著" : "显著"
          }影响（F=${summary.f_value.toFixed(2)}, P=${summary.p_value.toFixed(
            4
          )}），结合多重比较字母标记可明确优势配方并指导生产优选。`,
        },
        {
          id: "conc_ns",
          label: `尚无充分证据表明 4 种饲料配方对断奶仔猪 28 天增重存在显著差异（F=${summary.f_value.toFixed(
            2
          )}, P=${summary.p_value.toFixed(
            4
          )} ≥ 0.05），此时原则上无需展开多重比较，可结合成本综合评价。`,
        },
      ],
      correctConclusionId: isSignificant ? "conc_sig" : "conc_ns",
    };
  }, [summary]);

  // 评分结构：
  // 上机实训模式：Excel公式(30分) + 三线表填空(30分) + 四步法(40分) = 100分
  // 课堂演示模式：Excel公式(40分) + 四步法(60分) = 100分
  const currentScore = useMemo(() => {
    const formulaCorrectCount = Object.values(formulaScores).filter(Boolean).length;
    if (isDemoMode) {
      const formulaPts = (formulaCorrectCount / 4) * 40;
      const stepPts = ((hypothesisResult?.completedSteps ?? 0) / 4) * 60;
      return Math.round(formulaPts + stepPts);
    }
    const formulaPts = (formulaCorrectCount / 4) * 30;
    const examPts = (examPassedCount / 6) * 30;
    const stepPts = ((hypothesisResult?.completedSteps ?? 0) / 4) * 40;
    return Math.round(formulaPts + examPts + stepPts);
  }, [formulaScores, hypothesisResult, examPassedCount, isDemoMode]);

  return (
    <div className="space-y-6">
      {/* 实验头与双模式状态说明 */}
      <section className="bg-white rounded-xl border border-slate-200 p-6 shadow-2xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600">
                <FlaskConical className="h-4 w-4" />
                <span>第 6 章 · 方差分析互动可视化与上机实训工作台</span>
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                  isDemoMode
                    ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                    : "bg-cyan-50 text-cyan-800 border-cyan-200"
                }`}
              >
                {isDemoMode ? (
                  <>
                    <Presentation className="h-3 w-3" />
                    <span>当前：课堂演示模式（开放交互沙盒与参考结果）</span>
                  </>
                ) : (
                  <>
                    <Lock className="h-3 w-3" />
                    <span>当前：上机实训模式（隐藏答案，填表核对解锁报告）</span>
                  </>
                )}
              </span>
            </div>
            <h1 className="text-xl font-bold text-slate-900">
              单因素方差分析（ANOVA）、方差分解原理与多重比较
            </h1>
            <p className="text-sm text-slate-600 max-w-3xl">
              {isDemoMode
                ? "适合课堂投屏讲解与原理探究：可拖动组间效应/组内误差滑块、点击方差分析表联动几何离差线段、编辑单头仔猪增重并演示两因素交互作用。"
                : "适合学生上机考核：锁定当前学号专属数据，需先在 Excel/WPS 计算并填写 ANOVA 三线表 6 项指标，核对通过后解锁多重比较报告并提交打分。"}
            </p>
          </div>

          <div className="flex flex-col items-end gap-2">
            <div className="rounded-lg bg-slate-50 border border-slate-200 px-4 py-2 text-right tabular-nums">
              <div className="text-xs text-slate-500">当前实训得分</div>
              <div className="text-2xl font-bold text-indigo-600">
                {currentScore}{" "}
                <span className="text-sm font-normal text-slate-400">/ 100</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMode(isDemoMode ? "lab" : "demo")}
              className="no-print text-xs font-medium text-indigo-600 hover:text-indigo-800 cursor-pointer"
            >
              切换至{isDemoMode ? "「上机实训模式」" : "「课堂演示模式」"} →
            </button>
          </div>
        </div>
      </section>

      {/* 课堂演示模式专属：互动可视化引擎群 */}
      {isDemoMode && (
        <>
          <TypeIErrorInflationDemo />

          {summary && (
            <VarianceDecompositionLab
              groupStats={summary.group_stats}
              fCrit05={summary.f_crit_05}
              fCrit01={summary.f_crit_01}
              resetKey={`${student.student_id}:${dataset?.seed_hex ?? ""}`}
            />
          )}
        </>
      )}

      {/* 一人一数专属实验数据集（演示与实训模式共用） */}
      <DatasetPanel
        dataset={dataset}
        loading={loading}
        error={error}
        onReload={() => void loadDatasetAndHistory()}
      />

      {/* Levene 方差齐性前提检验 */}
      {levene && (
        <section
          className={`rounded-xl border px-5 py-4 flex flex-wrap items-center justify-between gap-3 ${
            levene.homogeneous
              ? "bg-emerald-50/70 border-emerald-200 text-emerald-900"
              : "bg-amber-50/80 border-amber-200 text-amber-900"
          }`}
        >
          <div className="flex items-start gap-3">
            {levene.homogeneous ? (
              <ShieldCheck className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            )}
            <div className="space-y-0.5">
              <div className="text-sm font-semibold">
                ANOVA 前提检验：Levene 方差齐性检验（Brown-Forsythe 稳健法）
              </div>
              <p className="text-xs opacity-90">{levene.conclusion}</p>
            </div>
          </div>
          <div className="flex items-center gap-4 text-xs font-mono tabular-nums">
            <span>Levene W = {levene.stat.toFixed(4)}</span>
            <span>P = {levene.p_value.toFixed(4)}</span>
          </div>
        </section>
      )}

      {/* Excel / WPS 函数算式校验练习（4 题） */}
      <section className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Excel / WPS 函数算式对照实训（{isDemoMode ? "40" : "30"} 分）
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              假设复制数据粘贴到工作表 A1:E7（B2:B7 至 E2:E7 为 4 种饲料增重），请输入对应函数算式：
            </p>
          </div>
          <span className="text-xs font-medium text-slate-600 tabular-nums">
            通过 {Object.values(formulaScores).filter(Boolean).length} / 4 题
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <ExcelFormulaInput
            title="1. 饲料A组平均数"
            prompt="计算 B2:B7 单元格区域（饲料A组 6 头仔猪）的算术平均数："
            expectedFormulas={["=AVERAGE(B2:B7)"]}
            placeholder="=AVERAGE(B2:B7)"
            hintText="在 Excel 与 WPS 中均使用 AVERAGE(区域) 计算样本均数。"
            onValidate={(_, ok) =>
              setFormulaScores((prev) => ({ ...prev, mean: ok }))
            }
          />
          <ExcelFormulaInput
            title="2. 饲料A组离均差平方和"
            prompt="计算饲料A组（B2:B7）的组内离均差平方和，用于汇总 SSₑ："
            expectedFormulas={["=DEVSQ(B2:B7)"]}
            placeholder="=DEVSQ(B2:B7)"
            hintText="DEVSQ 函数直接返回数据点与其均数之差的平方和。"
            onValidate={(_, ok) =>
              setFormulaScores((prev) => ({ ...prev, devsq: ok }))
            }
          />
          <ExcelFormulaInput
            title="3. 右尾 F 分布精确 P 值"
            prompt="已知 df₁ = 3, df₂ = 20，假设 F 统计量位于单元格 G2，写出右尾精确 P 值函数："
            expectedFormulas={[
              "=F.DIST.RT(G2,3,20)",
              "=FDIST(G2,3,20)",
              ...(summary
                ? [
                    `=F.DIST.RT(${summary.f_value.toFixed(4)},3,20)`,
                    `=F.DIST.RT(${summary.f_value.toFixed(2)},3,20)`,
                    `=FDIST(${summary.f_value.toFixed(4)},3,20)`,
                  ]
                : []),
            ]}
            placeholder="=F.DIST.RT(G2, 3, 20)"
            hintText="支持新版 F.DIST.RT(G2, 3, 20) 或兼容函数 FDIST(G2, 3, 20)。"
            onValidate={(_, ok) =>
              setFormulaScores((prev) => ({ ...prev, fdist: ok }))
            }
          />
          <ExcelFormulaInput
            title="4. 多重比较 LSD 临界 t 值查算"
            prompt="为计算 LSD₀.₀₅，请查算误差自由度 dfₑ = 20、显著性水平 α = 0.05 的双尾临界 t 值："
            expectedFormulas={["=T.INV.2T(0.05,20)", "=TINV(0.05,20)"]}
            placeholder="=T.INV.2T(0.05, 20)"
            hintText="支持 T.INV.2T(0.05, 20) 或兼容函数 TINV(0.05, 20)。"
            onValidate={(_, ok) =>
              setFormulaScores((prev) => ({ ...prev, tinv: ok }))
            }
          />
        </div>
      </section>

      {/* 上机实训模式：先填表核对，答对后再解锁完整三线表与多重比较 */}
      {!isDemoMode && summary && (
        <AnovaExamTable
          summary={summary}
          resetKey={`${student.student_id}:${dataset?.seed_hex ?? ""}`}
          onProgressChange={handleExamProgress}
        />
      )}

      {/* 完整分析报告区（演示模式常驻；实训模式核对 6 格后解锁） */}
      {reportUnlocked && summary && mc ? (
        <>
          {/* 均数与字母标记分布图 + 核心公式 */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-3">
              <h3 className="text-base font-semibold text-slate-900">
                单因素 ANOVA 与多重比较公式速查
              </h3>
              <div className="rounded-lg bg-slate-50 border border-slate-100 p-3">
                <div className="text-xs font-medium text-slate-500 mb-1">
                  平方和分解与 F 统计量
                </div>
                <MathFormula
                  latex="SS_T = SS_t + SS_e, \quad F = \frac{MS_t}{MS_e} = \frac{SS_t/(k-1)}{SS_e/(N-k)}"
                  displayMode
                />
              </div>
              <div className="rounded-lg bg-slate-50 border border-slate-100 p-3">
                <div className="text-xs font-medium text-slate-500 mb-1">
                  {mcMethod === "lsd"
                    ? "LSD 最小显著差数法临界值"
                    : "Duncan 新复极差法临界值（跨度 p = 2, 3, 4）"}
                </div>
                <MathFormula
                  latex={
                    mcMethod === "lsd"
                      ? "LSD_\\alpha = t_{\\alpha/2}(df_e) \\cdot \\sqrt{\\frac{2MS_e}{n}}"
                      : "LSR_\\alpha(p) = SSR_\\alpha(p, df_e) \\cdot \\sqrt{\\frac{MS_e}{n}}"
                  }
                  displayMode
                />
              </div>
            </section>

            <section className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 shadow-2xs">
              <div className="mb-2">
                <h3 className="text-base font-semibold text-slate-900">
                  各饲料组增重均数、显著性字母（α=0.05）与个体分布
                </h3>
                <p className="text-xs text-slate-500">
                  柱顶字母依据当前所选{" "}
                  <span className="font-semibold text-indigo-700">
                    {mcMethod === "duncan" ? "Duncan 新复极差法" : "LSD 法"}
                  </span>{" "}
                  自动标注，不同字母表示组间差异显著
                </p>
              </div>
              <AnovaChart
                groupStats={summary.group_stats}
                grandMean={summary.grand_mean}
                method={mcMethod}
              />
            </section>
          </div>

          {/* 多重比较交互工作台 */}
          <section className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <GitCompareArrows className="h-4 w-4 text-indigo-600" />
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    多重比较交互分析台（LSD vs Duncan 新复极差法）
                  </h3>
                  <p className="text-xs text-slate-500">
                    切换多重比较方法，实时对比临界差数、两两显著性判定与三线表肩标字母
                  </p>
                </div>
              </div>

              <div className="no-print inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => setMcMethod("duncan")}
                  className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                    mcMethod === "duncan"
                      ? "bg-white text-indigo-700 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Duncan 新复极差法（推荐）
                </button>
                <button
                  type="button"
                  onClick={() => setMcMethod("lsd")}
                  className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                    mcMethod === "lsd"
                      ? "bg-white text-indigo-700 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  LSD 最小显著差数法
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                <div className="text-[11px] text-slate-500">组均数标准误 S_x̄</div>
                <div className="text-base font-bold text-slate-900 mt-0.5">
                  {mc.se_mean.toFixed(4)} kg
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                <div className="text-[11px] text-slate-500">
                  均数差标准误 S_(x̄₁-x̄₂)
                </div>
                <div className="text-base font-bold text-slate-900 mt-0.5">
                  {mc.se_diff.toFixed(4)} kg
                </div>
              </div>
              <div className="rounded-lg bg-indigo-50/70 border border-indigo-200 p-3">
                <div className="text-[11px] text-indigo-700">
                  {mcMethod === "lsd" ? "LSD₀.₀₅（α=0.05）" : "Duncan LSR₀.₀₅ (p=2..4)"}
                </div>
                <div className="text-sm font-bold text-indigo-800 mt-1">
                  {mcMethod === "lsd"
                    ? `${mc.lsd_05.toFixed(4)} kg`
                    : mc.duncan_table.map((d) => d.lsr_05.toFixed(2)).join(" / ")}
                </div>
              </div>
              <div className="rounded-lg bg-cyan-50/70 border border-cyan-200 p-3">
                <div className="text-[11px] text-cyan-800">
                  {mcMethod === "lsd" ? "LSD₀.₀₁（α=0.01）" : "Duncan LSR₀.₀₁ (p=2..4)"}
                </div>
                <div className="text-sm font-bold text-cyan-900 mt-1">
                  {mcMethod === "lsd"
                    ? `${mc.lsd_01.toFixed(4)} kg`
                    : mc.duncan_table.map((d) => d.lsr_01.toFixed(2)).join(" / ")}
                </div>
              </div>
            </div>

            <ThreeLineTable
              tableNumber="表 6-3"
              title={`各饲料处理组两两多重比较结果表（${
                mcMethod === "duncan" ? "Duncan 新复极差法" : "LSD 最小显著差数法"
              }）`}
              columns={[
                { key: "pair", label: "对比处理组（高均数 vs 低均数）", align: "left" },
                { key: "diff", label: "均数差 |x̄ᵢ - x̄ⱼ|", align: "right" },
                { key: "span_p", label: "秩次跨度 p", align: "center" },
                {
                  key: "crit_05",
                  label: mcMethod === "lsd" ? "LSD₀.₀₅" : "LSR₀.₀₅",
                  align: "right",
                },
                {
                  key: "crit_01",
                  label: mcMethod === "lsd" ? "LSD₀.₀₁" : "LSR₀.₀₁",
                  align: "right",
                },
                {
                  key: "extra",
                  label: mcMethod === "lsd" ? "双尾 P 值" : "对应临界项",
                  align: "right",
                },
                {
                  key: "sig",
                  label: "显著性",
                  align: "center",
                  render: (val) => {
                    const s = String(val);
                    return (
                      <span
                        className={`inline-flex px-2 py-0.5 rounded text-xs font-semibold ${
                          s === "**"
                            ? "bg-indigo-100 text-indigo-800"
                            : s === "*"
                            ? "bg-cyan-100 text-cyan-800"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {s}
                      </span>
                    );
                  },
                },
              ]}
              rows={pairwiseRows}
              note="注：处理组按平均数从高到低排序后进行两两比较；* P < 0.05，** P < 0.01，ns 表示差异不显著。"
            />
          </section>

          {/* 标准期刊学术三线表 */}
          <section className="bg-white rounded-xl border border-slate-200 p-6 shadow-2xs space-y-8">
            <ThreeLineTable
              tableNumber="表 6-1"
              title={`4 种饲料配方仔猪 28 天增重结果与多重比较字母标记表（${
                mcMethod === "duncan" ? "Duncan 法" : "LSD 法"
              } · 学号 ${student.student_id}）`}
              columns={[
                { key: "label", label: "处理组（饲料配方）", align: "left" },
                { key: "n", label: "样本量 n", align: "center" },
                {
                  key: "mean_sd",
                  label: "28天增重 均数 ± 标准差 (kg)",
                  align: "right",
                  render: (val, row) => (
                    <span>
                      {String(val)}
                      <sup className="ml-0.5 font-semibold text-indigo-700">
                        {String(row.letter_05 ?? "")}
                      </sup>
                    </span>
                  ),
                },
                { key: "letter_05", label: "α=0.05 标记", align: "center" },
                { key: "letter_01", label: "α=0.01 标记", align: "center" },
                { key: "devsq", label: "组内 DEVSQ", align: "right" },
              ]}
              rows={descriptiveRows}
              note={`注：总样本量 N = ${summary.total_n}，总平均数 = ${summary.grand_mean.toFixed(
                4
              )} kg。同列数据肩标不含相同小写字母表示差异显著（P < 0.05），不含相同大写字母表示差异极显著（P < 0.01），含相同字母表示差异不显著（P ≥ 0.05）。`}
            />

            <ThreeLineTable
              tableNumber="表 6-2"
              title="完全随机设计单因素方差分析（ANOVA）结果表"
              columns={[
                { key: "source", label: "变异来源", align: "left" },
                { key: "ss", label: "平方和 (SS)", align: "right" },
                { key: "df", label: "自由度 (df)", align: "center" },
                { key: "ms", label: "均方 (MS)", align: "right" },
                { key: "f", label: "F 值", align: "right" },
                { key: "p", label: "P 值", align: "right" },
              ]}
              rows={anovaRows}
              note={`注：F₀.₀₅(3, 20) = ${summary.f_crit_05.toFixed(
                4
              )}，F₀.₀₁(3, 20) = ${summary.f_crit_01.toFixed(
                4
              )}；* 表示 P < 0.05，** 表示 P < 0.01。当前结论：${
                summary.significance_text
              }。`}
            />
          </section>
        </>
      ) : !isDemoMode ? (
        <section className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center space-y-2">
          <Lock className="h-6 w-6 text-slate-400 mx-auto" />
          <div className="text-sm font-semibold text-slate-700">
            标准学术三线表与 LSD / Duncan 多重比较报告已锁定
          </div>
          <p className="text-xs text-slate-500">
            请完成上方 ANOVA 三线表全部 6 项填空核对后自动解锁（当前已通过 {examPassedCount} / 6 格）。
          </p>
        </section>
      ) : null}

      {/* 课堂演示模式专属：两因素交互作用轮廓图 */}
      {isDemoMode && <TwoWayInteractionDemo />}

      {/* 假设检验四步法引导（实训模式下禁用“填入参考值”快捷按钮） */}
      {hypothesisConfig && (
        <HypothesisStepper
          config={hypothesisConfig}
          resetKey={`${student.student_id}:${dataset?.seed_hex ?? ""}:${mode}`}
          allowAutoFill={isDemoMode}
          onChange={setHypothesisResult}
        />
      )}

      {/* 提交实验记录至后端 */}
      <LabSubmitCard
        labId="ch06"
        student={student}
        score={currentScore}
        disabled={!dataset}
        history={history}
        payload={{
          seed_hex: dataset?.seed_hex,
          workbench_mode: mode,
          mc_method: mcMethod,
          exam_passed_cells: examPassedCount,
          f_value_ref: summary?.f_value,
          p_value_ref: summary?.p_value,
          levene_p_ref: levene?.p_value,
          formula_checks: formulaScores,
          hypothesis_steps: hypothesisResult,
        }}
        onSubmitted={(rec) => setHistory((prev) => [rec, ...prev])}
      />
    </div>
  );
}
