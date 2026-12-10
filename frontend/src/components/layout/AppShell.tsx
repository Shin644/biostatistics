import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { NavLink } from "react-router-dom";
import {
  Activity,
  BarChart3,
  BookOpen,
  ClipboardCheck,
  FlaskConical,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Presentation,
  Printer,
  RefreshCw,
  Sigma,
  TrendingUp,
  UserCheck,
  Wifi,
  WifiOff,
} from "lucide-react";
import { useStudentSession } from "../../context/SessionContext";
import { useWorkbench } from "../../context/WorkbenchContext";

const NAV_LABS = [
  {
    to: "/labs/ch02-03",
    chapter: "第 2–3 章",
    label: "资料整理与描述统计",
    icon: BarChart3,
    ready: true,
  },
  {
    to: "/labs/ch04",
    chapter: "第 4 章",
    label: "正态分布与概率查算",
    icon: Activity,
    ready: true,
  },
  {
    to: "/labs/ch05",
    chapter: "第 5 章",
    label: "t 检验与两类错误仿真",
    icon: Sigma,
    ready: true,
  },
  {
    to: "/labs/ch06",
    chapter: "第 6 章",
    label: "单因素方差分析 (ANOVA)",
    icon: FlaskConical,
    ready: true,
  },
  {
    to: "/labs/ch07-08",
    chapter: "第 7–8 章",
    label: "卡方检验与相关回归",
    icon: TrendingUp,
    ready: true,
  },
  {
    to: "/labs/ch10-12",
    chapter: "第 10/12 章",
    label: "动物试验设计与协方差",
    icon: BookOpen,
    ready: true,
  },
];

const QUICK_STUDENTS = [
  { id: "20240101", name: "张三" },
  { id: "20240102", name: "李四" },
  { id: "20240103", name: "王五" },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { student, syncing, backendOnline, syncError, switchStudent } =
    useStudentSession();
  const { mode, setMode, projectionWide, toggleProjectionWide } =
    useWorkbench();
  const [idInput, setIdInput] = useState(student.student_id);
  const [nameInput, setNameInput] = useState(student.name);

  useEffect(() => {
    setIdInput(student.student_id);
    setNameInput(student.name);
  }, [student.student_id, student.name]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!idInput.trim() || !nameInput.trim()) return;
    await switchStudent(idInput, nameInput);
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* 左侧导航栏（投屏宽屏模式下自动收起） */}
      {!projectionWide && (
      <aside className="no-print w-68 shrink-0 bg-white border-r border-slate-200 flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center shadow-xs">
              <FlaskConical className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight text-slate-900">
                Biostatistics Lab
              </div>
              <div className="text-xs text-slate-500">
                生物统计附试验设计实训台
              </div>
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          <div>
            <div className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              工作台导航
            </div>
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-slate-700 hover:bg-slate-100"
                }`
              }
            >
              <LayoutGrid className="h-4 w-4 shrink-0" />
              <span>实验总览首页</span>
            </NavLink>
          </div>

          <div>
            <div className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              课程实验模块 (6)
            </div>
            <div className="space-y-1">
              {NAV_LABS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      `group flex items-start gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors ${
                        isActive
                          ? "bg-indigo-50 text-indigo-700 font-medium"
                          : "text-slate-700 hover:bg-slate-100"
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 mt-0.5 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-[11px] text-slate-400 font-medium">
                          {item.chapter}
                        </span>
                        {item.ready ? (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-cyan-50 text-cyan-700 border border-cyan-200">
                            可交互
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-500">
                            插槽
                          </span>
                        )}
                      </div>
                      <div className="truncate leading-snug">{item.label}</div>
                    </div>
                  </NavLink>
                );
              })}
            </div>
          </div>

          <div>
            <div className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              教学管理
            </div>
            <NavLink
              to="/teacher"
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-slate-700 hover:bg-slate-100"
                }`
              }
            >
              <ClipboardCheck className="h-4 w-4 shrink-0" />
              <span>教师记录与成绩台</span>
            </NavLink>
          </div>
        </nav>

        <div className="p-4 border-t border-slate-200 text-xs text-slate-500 space-y-1">
          <div className="flex items-center gap-1.5">
            {backendOnline ? (
              <>
                <Wifi className="h-3.5 w-3.5 text-emerald-600" />
                <span className="text-emerald-700 font-medium">
                  FastAPI + SQLite 已联机
                </span>
              </>
            ) : (
              <>
                <WifiOff className="h-3.5 w-3.5 text-rose-600" />
                <span className="text-rose-700 font-medium">
                  后端未连接（请启动 8000 端口）
                </span>
              </>
            )}
          </div>
          {syncError && (
            <p className="text-[11px] text-rose-600 truncate" title={syncError}>
              {syncError}
            </p>
          )}
        </div>
      </aside>
      )}

      {/* 主内容区 */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* 顶部轻量学号切换条 */}
        <header className="no-print sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-6 py-3">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <form
              onSubmit={handleSubmit}
              className="flex flex-wrap items-center gap-2"
            >
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 mr-1">
                <UserCheck className="h-4 w-4 text-indigo-600" />
                <span>当前实验会话</span>
              </div>

              <input
                type="text"
                value={idInput}
                onChange={(e) => setIdInput(e.target.value)}
                placeholder="学号（如 20240101）"
                aria-label="学号"
                className="w-34 px-2.5 py-1.5 text-sm rounded-md border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 tabular-nums"
              />
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="姓名"
                aria-label="姓名"
                className="w-26 px-2.5 py-1.5 text-sm rounded-md border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
              />
              <button
                type="submit"
                disabled={syncing}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-60 transition-colors cursor-pointer"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`}
                />
                <span>切换并同步</span>
              </button>

              <div className="hidden xl:flex items-center gap-1.5 ml-2 pl-3 border-l border-slate-200">
                <span className="text-xs text-slate-400">快速切换演示:</span>
                {QUICK_STUDENTS.map((item) => {
                  const active = student.student_id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => void switchStudent(item.id, item.name)}
                      className={`px-2 py-1 rounded text-xs font-medium transition-colors cursor-pointer tabular-nums ${
                        active
                          ? "bg-cyan-50 text-cyan-800 border border-cyan-300"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200 border border-transparent"
                      }`}
                    >
                      {item.id} {item.name}
                    </button>
                  );
                })}
              </div>
            </form>

            <div className="flex flex-wrap items-center gap-2">
              {/* 系统级双模式切换：课堂互动演示 vs 学生上机实训 */}
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => setMode("demo")}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                    mode === "demo"
                      ? "bg-white text-indigo-700 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Presentation className="h-3.5 w-3.5" />
                  <span>课堂演示</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode("lab")}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                    mode === "lab"
                      ? "bg-white text-cyan-800 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <FlaskConical className="h-3.5 w-3.5" />
                  <span>上机实训</span>
                </button>
              </div>

              <button
                type="button"
                onClick={toggleProjectionWide}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                  projectionWide
                    ? "bg-indigo-600 text-white border-indigo-600"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
                title="收起/展开侧边栏，适合教室大屏投屏演示"
              >
                {projectionWide ? (
                  <>
                    <Minimize2 className="h-3.5 w-3.5" />
                    <span>退出宽屏</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="h-3.5 w-3.5" />
                    <span>投屏宽屏</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                title="打印或导出 PDF 实验报告 (Ctrl+P)"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>打印</span>
              </button>
            </div>
          </div>
        </header>

        {/* 打印时显示的页眉信息 */}
        <div className="hidden print-only border-b border-slate-400 pb-2 mb-4 px-6 pt-2 text-xs text-slate-700">
          <div className="flex justify-between">
            <span>《生物统计附试验设计》实验报告 · Biostatistics Lab</span>
            <span className="tabular-nums">
              学号：{student.student_id} ｜ 姓名：{student.name}
            </span>
          </div>
        </div>

        <main className="flex-1 p-6 print-container">
          <div className="max-w-7xl mx-auto">{children}</div>
        </main>
      </div>
    </div>
  );
}
