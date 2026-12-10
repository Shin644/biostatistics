import { useCallback, useEffect, useMemo, useState } from "react";
import { ClipboardCheck, FileDown, RefreshCw, Search } from "lucide-react";
import { api } from "../api/client";
import type { SubmissionRecord } from "../types/lab";

export function TeacherPage() {
  const [records, setRecords] = useState<SubmissionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [keyword, setKeyword] = useState("");

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getTeacherRecords();
      setRecords(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载教师记录失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchRecords();
  }, [fetchRecords]);

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    if (!q) return records;
    return records.filter(
      (r) =>
        r.student_id.toLowerCase().includes(q) ||
        (r.student_name ?? "").toLowerCase().includes(q) ||
        r.lab_id.toLowerCase().includes(q)
    );
  }, [records, keyword]);

  const stats = useMemo(() => {
    const uniqueStudents = new Set(records.map((r) => r.student_id)).size;
    const avgScore =
      records.length > 0
        ? records.reduce((acc, r) => acc + r.score, 0) / records.length
        : 0;
    return {
      total: records.length,
      uniqueStudents,
      avgScore: avgScore.toFixed(1),
    };
  }, [records]);

  return (
    <div className="space-y-6">
      <section className="bg-white rounded-xl border border-slate-200 p-6 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600">
              <ClipboardCheck className="h-4 w-4" />
              <span>教学管理台</span>
            </div>
            <h1 className="text-xl font-bold text-slate-900">
              学生实验提交记录与成绩总览
            </h1>
            <p className="text-sm text-slate-600">
              实时读取 SQLite 数据库中的全班实验提交记录，支持按学号或姓名检索。
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void fetchRecords()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
              />
              <span>刷新记录</span>
            </button>

            <button
              type="button"
              disabled
              title="成绩单批量导出功能将在后续阶段开放"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium border border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed"
            >
              <FileDown className="h-4 w-4" />
              <span>导出成绩单（预留）</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-5 pt-5 border-t border-slate-100 tabular-nums">
          <div className="rounded-lg bg-slate-50 border border-slate-200 p-3.5">
            <div className="text-xs text-slate-500">累计提交记录</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">
              {stats.total}
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 border border-slate-200 p-3.5">
            <div className="text-xs text-slate-500">已参与学生人数</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">
              {stats.uniqueStudents}
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 border border-slate-200 p-3.5">
            <div className="text-xs text-slate-500">平均实验得分</div>
            <div className="text-2xl font-bold text-indigo-600 mt-1">
              {stats.avgScore}
            </div>
          </div>
        </div>
      </section>

      <section className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-slate-900">
            提交明细表（{filtered.length} 条）
          </h2>
          <div className="relative w-full sm:w-72">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="按学号、姓名或章节 ID 筛选..."
              className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
            />
          </div>
        </div>

        <div className="p-5">
          {error ? (
            <div className="p-4 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
              {error}
            </div>
          ) : loading ? (
            <div className="py-12 text-center text-sm text-slate-500">
              正在查询提交记录...
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              暂无实验提交记录。可先前往“第 6 章单因素方差分析”完成实训并点击提交。
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full border-collapse text-sm tabular-nums">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-700">
                    <th className="px-4 py-2.5 text-center font-semibold">
                      记录 ID
                    </th>
                    <th className="px-4 py-2.5 text-left font-semibold">学号</th>
                    <th className="px-4 py-2.5 text-left font-semibold">姓名</th>
                    <th className="px-4 py-2.5 text-left font-semibold">
                      实验模块
                    </th>
                    <th className="px-4 py-2.5 text-right font-semibold">
                      得分
                    </th>
                    <th className="px-4 py-2.5 text-left font-semibold">
                      种子指纹 / 摘要
                    </th>
                    <th className="px-4 py-2.5 text-right font-semibold">
                      提交时间
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((rec) => {
                    const seedHex =
                      typeof rec.payload?.seed_hex === "string"
                        ? rec.payload.seed_hex
                        : "—";
                    return (
                      <tr key={rec.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5 text-center text-slate-500">
                          #{rec.id}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-slate-900">
                          {rec.student_id}
                        </td>
                        <td className="px-4 py-2.5 text-slate-800">
                          {rec.student_name ?? "未登记"}
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="inline-flex px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-xs font-medium">
                            {rec.lab_id}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right font-semibold text-slate-900">
                          {rec.score} / {rec.max_score}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs text-slate-500">
                          {seedHex}
                        </td>
                        <td className="px-4 py-2.5 text-right text-xs text-slate-500 whitespace-nowrap">
                          {new Date(rec.submitted_at).toLocaleString("zh-CN")}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
