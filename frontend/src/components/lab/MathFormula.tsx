import { useMemo } from "react";
import katex from "katex";

export interface MathFormulaProps {
  latex: string;
  displayMode?: boolean;
  className?: string;
}

/**
 * 封装 KaTeX 渲染行内或块级统计公式。
 */
export function MathFormula({
  latex,
  displayMode = false,
  className = "",
}: MathFormulaProps) {
  const html = useMemo(() => {
    return katex.renderToString(latex, {
      displayMode,
      throwOnError: false,
      strict: false,
    });
  }, [latex, displayMode]);

  if (displayMode) {
    return (
      <div
        className={`my-2 overflow-x-auto py-1 text-slate-900 ${className}`}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }

  return (
    <span
      className={`inline-block align-middle text-slate-900 ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
