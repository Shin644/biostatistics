import { useState } from "react";
import { CheckCircle2, Send } from "lucide-react";
import { api } from "../../api/client";
import type { StudentSession, SubmissionRecord } from "../../types/lab";

export interface LabSubmitCardProps {
  labId: string;
  student: StudentSession;
  score: number;
  maxScore?: number;
  payload: Record<string, unknown>;
  disabled?: boolean;
  history: SubmissionRecord[];
  onSubmitted: (record: SubmissionRecord) => void;
}

/**
 * 通用实验提交与历史记录卡片：统一写入 SQLite 并反馈提交编号。
 */
export function LabSubmitCard({
  labId,
  student,
  score,
  maxScore = 100,
  payload,
  disabled = false,
  history,
  onSubmitted,
}: LabSubmitCardProps) {
  const [submitting, setSubmitting] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  const handleSubmit = async () => {
    setSubmitting(true);
    setBanner(null);
    try {
      const record = await api.submitLab(labId, {
        student_id: student.student_id,
        student_name: student.name,
        score,
        max_score: maxScore,
        payload,
      });
      onSubmitted(record);
      setBanner(
        `已成功提交至 SQLite！记录编号 #${record.id}，当前实训得分 ${record.score} / ${record.max_score}`
      );
    } catch (err) {
      setBanner(
        `提交失败：${err instanceof Error ? err.message : "请检查后端服务"}`
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="no-print bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            提交实验记录至教学管理台
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            提交后将把学号、数据种子指纹与实训作答结果写入 SQLite，教师端可实时查阅。
          </p>
        </div>
        <button
          type="button"
          disabled={disabled || submitting}
          onClick={() => void handleSubmit()}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors cursor-pointer"
        >
          <Send className="h-4 w-4" />
          <span>{submitting ? "正在提交..." : "提交实验记录"}</span>
        </button>
      </div>

      {banner && (
        <div className="flex items-center gap-2 rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>{banner}</span>
        </div>
      )}

      {history.length > 0 && (
        <div className="pt-2 border-t border-slate-100">
          <div className="text-xs font-semibold text-slate-600 mb-2">
            当前学号在本实验的历史提交（共 {history.length} 条）：
          </div>
          <div className="space-y-1.5">
            {history.slice(0, 5).map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 text-xs px-3 py-2 rounded-md bg-slate-50 border border-slate-100 tabular-nums"
              >
                <span className="font-medium text-slate-700">
                  记录 #{item.id} · 得分 {item.score} / {item.max_score}
                </span>
                <span className="text-slate-400">
                  {new Date(item.submitted_at).toLocaleString("zh-CN")}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
