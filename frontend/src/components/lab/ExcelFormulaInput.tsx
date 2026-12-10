import { useState } from "react";
import { AlertCircle, CheckCircle2, HelpCircle, Terminal } from "lucide-react";

export interface ExcelFormulaInputProps {
  title: string;
  prompt: string;
  expectedFormulas: string[];
  placeholder?: string;
  hintText?: string;
  value?: string;
  onValidate?: (rawInput: string, isCorrect: boolean) => void;
}

/**
 * 规范化 Excel/WPS 函数表达式：
 * 1. 去除全部空白字符
 * 2. 将中文全角标点转换为半角
 * 3. 统一转为大写并去除前导 '='
 */
export function normalizeExcelFormula(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, "")
    .replace(/（/g, "(")
    .replace(/）/g, ")")
    .replace(/，/g, ",")
    .replace(/：/g, ":")
    .replace(/^=+/, "")
    .toUpperCase();
}

/**
 * Excel/WPS 函数算式校验框：支持规范化比对与即时对错反馈。
 */
export function ExcelFormulaInput({
  title,
  prompt,
  expectedFormulas,
  placeholder = "例如：=AVERAGE(B2:B7)",
  hintText,
  value: controlledValue,
  onValidate,
}: ExcelFormulaInputProps) {
  const [internalValue, setInternalValue] = useState("");
  const [checked, setChecked] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [showHint, setShowHint] = useState(false);

  const inputValue = controlledValue ?? internalValue;

  const checkFormula = (nextVal: string) => {
    const normalizedInput = normalizeExcelFormula(nextVal);
    if (!normalizedInput) {
      setChecked(false);
      setIsCorrect(false);
      onValidate?.(nextVal, false);
      return;
    }
    const normalizedTargets = expectedFormulas.map(normalizeExcelFormula);
    const matched = normalizedTargets.includes(normalizedInput);
    setChecked(true);
    setIsCorrect(matched);
    onValidate?.(nextVal, matched);
  };

  const handleChange = (nextVal: string) => {
    if (controlledValue === undefined) {
      setInternalValue(nextVal);
    }
    if (checked) {
      checkFormula(nextVal);
    } else {
      onValidate?.(nextVal, false);
    }
  };

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-indigo-600" />
          <span className="text-sm font-semibold text-slate-900">{title}</span>
        </div>
        <button
          type="button"
          onClick={() => setShowHint((prev) => !prev)}
          className="no-print inline-flex items-center gap-1 text-xs text-indigo-600 hover:text-indigo-800 cursor-pointer"
        >
          <HelpCircle className="h-3.5 w-3.5" />
          <span>{showHint ? "收起提示" : "查看提示"}</span>
        </button>
      </div>

      <p className="text-xs text-slate-600 leading-relaxed">{prompt}</p>

      <div className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={inputValue}
          onChange={(e) => handleChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              checkFormula(inputValue);
            }
          }}
          placeholder={placeholder}
          className="flex-1 px-3 py-2 rounded-md border border-slate-300 bg-white font-mono text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
        />
        <button
          type="button"
          onClick={() => checkFormula(inputValue)}
          className="no-print px-4 py-2 rounded-md text-xs font-medium bg-slate-900 text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
        >
          校验公式
        </button>
      </div>

      {checked && (
        <div
          className={`flex items-start gap-2 rounded-md px-3 py-2 text-xs ${
            isCorrect
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
              : "bg-rose-50 text-rose-800 border border-rose-200"
          }`}
        >
          {isCorrect ? (
            <>
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
              <span>
                校验通过！算式与目标范围一致（系统已自动兼容大小写、空格与前导{" "}
                <code>=</code> 差异）。
              </span>
            </>
          ) : (
            <>
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
              <span>
                暂未匹配标准算式。请检查函数名称或单元格区域（例如是否遗漏了首列编号列导致列号偏移）。
              </span>
            </>
          )}
        </div>
      )}

      {showHint && (
        <div className="rounded-md bg-white border border-indigo-100 px-3 py-2 text-xs text-slate-700 space-y-1">
          {hintText && <p>{hintText}</p>}
          <p className="font-mono text-indigo-700">
            参考写法：{expectedFormulas[0]}
          </p>
        </div>
      )}
    </div>
  );
}
