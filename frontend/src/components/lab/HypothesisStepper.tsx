import { useEffect, useState } from "react";
import { Check, ChevronRight } from "lucide-react";
import { MathFormula } from "./MathFormula";

export interface HypothesisOption {
  id: string;
  label: string;
  latex?: string;
}

export interface HypothesisConfig {
  h0Options: HypothesisOption[];
  correctH0Id: string;
  statLabel: string;
  expectedStat: number;
  expectedPValue: number;
  statTolerance?: number;
  pTolerance?: number;
  correctDecision: "reject_01" | "reject_05" | "fail_to_reject";
  conclusionOptions: HypothesisOption[];
  correctConclusionId: string;
}

export interface HypothesisResult {
  selectedH0Id: string;
  statInput: string;
  pInput: string;
  decision: string;
  selectedConclusionId: string;
  completedSteps: number;
  allCorrect: boolean;
}

export interface HypothesisStepperProps {
  config: HypothesisConfig;
  resetKey?: string;
  allowAutoFill?: boolean;
  onChange?: (result: HypothesisResult) => void;
}

const STEP_LABELS = [
  { num: 1, title: "提出假设 H₀ / Hₐ" },
  { num: 2, title: "统计量与 P 值核对" },
  { num: 3, title: "统计推断" },
  { num: 4, title: "专业生物学结论" },
];

const DECISION_OPTIONS = [
  {
    id: "reject_01",
    label: "P < 0.01，在 α = 0.01 水平极显著拒绝 H₀，接受 Hₐ",
  },
  {
    id: "reject_05",
    label: "0.01 ≤ P < 0.05，在 α = 0.05 水平显著拒绝 H₀，接受 Hₐ",
  },
  {
    id: "fail_to_reject",
    label: "P ≥ 0.05，在 α = 0.05 水平不拒绝 H₀（尚不能认为存在显著差异）",
  },
] as const;

/**
 * 标准“假设检验四步法”通用引导组件：
 * 提出 H0/HA -> 统计量与 P 值核对 -> 统计推断 -> 专业生物学结论。
 */
export function HypothesisStepper({
  config,
  resetKey,
  allowAutoFill = true,
  onChange,
}: HypothesisStepperProps) {
  const [activeStep, setActiveStep] = useState(1);
  const [selectedH0Id, setSelectedH0Id] = useState("");
  const [statInput, setStatInput] = useState("");
  const [pInput, setPInput] = useState("");
  const [decision, setDecision] = useState("");
  const [selectedConclusionId, setSelectedConclusionId] = useState("");

  useEffect(() => {
    setActiveStep(1);
    setSelectedH0Id("");
    setStatInput("");
    setPInput("");
    setDecision("");
    setSelectedConclusionId("");
  }, [resetKey]);

  const statTol = config.statTolerance ?? 0.05;
  const pTol = config.pTolerance ?? 0.005;

  const step1Done = selectedH0Id === config.correctH0Id;

  const parsedStat = Number.parseFloat(statInput);
  const parsedP = Number.parseFloat(pInput);
  const statMatched =
    Number.isFinite(parsedStat) &&
    Math.abs(parsedStat - config.expectedStat) <= statTol;
  const pMatched =
    Number.isFinite(parsedP) &&
    Math.abs(parsedP - config.expectedPValue) <= pTol;
  const step2Done = statMatched && pMatched;

  const step3Done = decision === config.correctDecision;
  const step4Done = selectedConclusionId === config.correctConclusionId;

  const stepStatus = [step1Done, step2Done, step3Done, step4Done];
  const completedSteps = stepStatus.filter(Boolean).length;

  useEffect(() => {
    onChange?.({
      selectedH0Id,
      statInput,
      pInput,
      decision,
      selectedConclusionId,
      completedSteps,
      allCorrect: completedSteps === 4,
    });
  }, [
    selectedH0Id,
    statInput,
    pInput,
    decision,
    selectedConclusionId,
    completedSteps,
    onChange,
  ]);

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            假设检验四步法引导
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            按规范统计流程依次完成假设设定、检验统计量核对、水平决策与专业结论表述
          </p>
        </div>
        <div className="text-xs font-medium text-indigo-700 bg-indigo-50 border border-indigo-200 px-2.5 py-1 rounded-full tabular-nums">
          已完成 {completedSteps} / 4 步
        </div>
      </div>

      {/* 步骤条 */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border-b border-slate-200 bg-slate-50/70">
        {STEP_LABELS.map((step, idx) => {
          const done = stepStatus[idx];
          const isCurrent = activeStep === step.num;
          return (
            <button
              key={step.num}
              type="button"
              onClick={() => setActiveStep(step.num)}
              className={`flex items-center gap-2.5 px-4 py-3 text-left border-b-2 transition-colors cursor-pointer ${
                isCurrent
                  ? "border-indigo-600 bg-white"
                  : "border-transparent hover:bg-slate-100/80"
              }`}
            >
              <span
                className={`h-6 w-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 tabular-nums ${
                  done
                    ? "bg-emerald-600 text-white"
                    : isCurrent
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-200 text-slate-600"
                }`}
              >
                {done ? <Check className="h-3.5 w-3.5" /> : step.num}
              </span>
              <span
                className={`text-xs font-medium truncate ${
                  isCurrent ? "text-slate-900" : "text-slate-600"
                }`}
              >
                {step.title}
              </span>
            </button>
          );
        })}
      </div>

      <div className="p-5 space-y-4">
        {activeStep === 1 && (
          <div className="space-y-3">
            <p className="text-sm text-slate-700 font-medium">
              第一步：针对本试验“4 种不同饲料配方对断奶仔猪增重的影响”，选择正确的原假设{" "}
              <MathFormula latex="H_0" /> 与备择假设 <MathFormula latex="H_A" />：
            </p>
            <div className="space-y-2">
              {config.h0Options.map((opt) => (
                <label
                  key={opt.id}
                  className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                    selectedH0Id === opt.id
                      ? "border-indigo-500 bg-indigo-50/50"
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <input
                    type="radio"
                    name="step1-h0"
                    checked={selectedH0Id === opt.id}
                    onChange={() => setSelectedH0Id(opt.id)}
                    className="mt-1 accent-indigo-600"
                  />
                  <div className="text-sm text-slate-800 space-y-1">
                    <div>{opt.label}</div>
                    {opt.latex && (
                      <MathFormula latex={opt.latex} className="text-xs" />
                    )}
                  </div>
                </label>
              ))}
            </div>
            {selectedH0Id && (
              <p
                className={`text-xs font-medium ${
                  step1Done ? "text-emerald-700" : "text-rose-600"
                }`}
              >
                {step1Done
                  ? "假设设定准确：单因素 ANOVA 检验的是各处理总体平均数是否全部相等。"
                  : "提示：备择假设是“各总体均数不全相等”（至少有两组不同），而非全部两两不等。"}
              </p>
            )}
          </div>
        )}

        {activeStep === 2 && (
          <div className="space-y-4">
            <p className="text-sm text-slate-700 font-medium">
              第二步：请在 Excel/WPS 或对照上方方差分析三线表，填写并核对检验统计量{" "}
              {config.statLabel} 与精确 <MathFormula latex="P" /> 值：
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  检验统计量 ({config.statLabel})
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    step="0.0001"
                    value={statInput}
                    onChange={(e) => setStatInput(e.target.value)}
                    placeholder={
                      allowAutoFill
                        ? `参考范围约 ${config.expectedStat.toFixed(2)}`
                        : "请填写你计算得到的检验统计量"
                    }
                    className="flex-1 px-3 py-2 rounded-md border border-slate-300 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                  />
                  {allowAutoFill && (
                    <button
                      type="button"
                      onClick={() => setStatInput(config.expectedStat.toFixed(4))}
                      className="no-print px-2.5 py-2 rounded-md text-xs border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 cursor-pointer"
                    >
                      填入参考值
                    </button>
                  )}
                </div>
                {statInput && (
                  <p
                    className={`mt-1 text-xs ${
                      statMatched ? "text-emerald-700" : "text-rose-600"
                    }`}
                  >
                    {statMatched
                      ? "F 值核对正确"
                      : `与参考值偏差超过 ±${statTol}`}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  精确 P 值
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    step="0.000001"
                    value={pInput}
                    onChange={(e) => setPInput(e.target.value)}
                    placeholder={
                      allowAutoFill
                        ? `参考范围约 ${config.expectedPValue.toFixed(4)}`
                        : "请填写你计算得到的精确 P 值"
                    }
                    className="flex-1 px-3 py-2 rounded-md border border-slate-300 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                  />
                  {allowAutoFill && (
                    <button
                      type="button"
                      onClick={() => setPInput(config.expectedPValue.toFixed(6))}
                      className="no-print px-2.5 py-2 rounded-md text-xs border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 cursor-pointer"
                    >
                      填入参考值
                    </button>
                  )}
                </div>
                {pInput && (
                  <p
                    className={`mt-1 text-xs ${
                      pMatched ? "text-emerald-700" : "text-rose-600"
                    }`}
                  >
                    {pMatched
                      ? "P 值核对正确"
                      : `与参考 P 值偏差超过 ±${pTol}`}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {activeStep === 3 && (
          <div className="space-y-3">
            <p className="text-sm text-slate-700 font-medium">
              第三步：根据本试验的统计检验结果
              {allowAutoFill ? (
                <>
                  （<MathFormula latex={`P = ${config.expectedPValue.toFixed(4)}`} />）
                </>
              ) : (
                "（请对照第二步你算出的 P 值）"
              )}
              作出统计推断决策：
            </p>
            <div className="space-y-2">
              {DECISION_OPTIONS.map((opt) => (
                <label
                  key={opt.id}
                  className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                    decision === opt.id
                      ? "border-indigo-500 bg-indigo-50/50"
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <input
                    type="radio"
                    name="step3-decision"
                    checked={decision === opt.id}
                    onChange={() => setDecision(opt.id)}
                    className="accent-indigo-600"
                  />
                  <span className="text-sm text-slate-800">{opt.label}</span>
                </label>
              ))}
            </div>
            {decision && (
              <p
                className={`text-xs font-medium ${
                  step3Done ? "text-emerald-700" : "text-rose-600"
                }`}
              >
                {step3Done
                  ? "统计推断正确！"
                  : "推断结果与当前 P 值所处显著性区间不符，请重新对照。"}
              </p>
            )}
          </div>
        )}

        {activeStep === 4 && (
          <div className="space-y-3">
            <p className="text-sm text-slate-700 font-medium">
              第四步：结合畜牧养殖情境，选择规范的专业生物学结论：
            </p>
            <div className="space-y-2">
              {config.conclusionOptions.map((opt) => (
                <label
                  key={opt.id}
                  className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                    selectedConclusionId === opt.id
                      ? "border-indigo-500 bg-indigo-50/50"
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <input
                    type="radio"
                    name="step4-conclusion"
                    checked={selectedConclusionId === opt.id}
                    onChange={() => setSelectedConclusionId(opt.id)}
                    className="mt-1 accent-indigo-600"
                  />
                  <span className="text-sm text-slate-800 leading-relaxed">
                    {opt.label}
                  </span>
                </label>
              ))}
            </div>
            {selectedConclusionId && (
              <p
                className={`text-xs font-medium ${
                  step4Done ? "text-emerald-700" : "text-rose-600"
                }`}
              >
                {step4Done
                  ? "专业结论规范准确，已阐明统计依据与后续多重比较建议。"
                  : "结论与当前统计推断不匹配，注意区分“拒绝 H₀”与“组间两两差异尚未检验”。"}
              </p>
            )}
          </div>
        )}

        <div className="no-print flex items-center justify-between pt-3 border-t border-slate-100">
          <button
            type="button"
            disabled={activeStep === 1}
            onClick={() => setActiveStep((s) => Math.max(1, s - 1))}
            className="px-3 py-1.5 rounded-md text-xs font-medium border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
          >
            上一步
          </button>
          <button
            type="button"
            disabled={activeStep === 4}
            onClick={() => setActiveStep((s) => Math.min(4, s + 1))}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-medium bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40 cursor-pointer"
          >
            <span>下一步</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
