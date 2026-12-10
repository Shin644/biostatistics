# 《生物统计附试验设计》交互式实验教学平台（Biostatistics Lab）

面向高校《生物统计附试验设计》课程的在线实验实训平台，聚焦 **“一人一数”实验数据分发 + Excel/WPS 函数对照实训 + 假设检验四步法引导 + 标准学术三线表产出**。

> 本仓库同时包含课程教学素材（`docx/`、`kownledge/`）与 Biostatistics Lab Phase 1 基础平台骨架（`backend/`、`frontend/`）。

---

## 目录结构

```text
Biostatistics/
├── backend/                     # FastAPI + SQLite 后端服务
│   ├── app/
│   │   ├── main.py              # FastAPI 应用入口、CORS 与 /api/health
│   │   ├── database.py          # 标准库 sqlite3 建表与连接管理
│   │   ├── schemas.py           # Pydantic v2 请求与响应模型
│   │   ├── seed_engine.py       # SHA-256 确定性“一人一数”数据生成引擎
│   │   └── routers/
│   │       ├── session.py       # POST /api/session/login
│   │       ├── labs.py          # /api/labs, dataset, submit, submissions
│   │       └── teacher.py       # GET /api/teacher/records
│   ├── tests/
│   │   └── test_platform.py     # pytest 接口与确定性测试
│   └── requirements.txt
├── frontend/                    # Vite + React + TypeScript + Tailwind CSS 前端
│   ├── src/
│   │   ├── api/client.ts        # /api 请求封装
│   │   ├── context/SessionContext.tsx  # 轻量学号会话与 localStorage 同步
│   │   ├── components/
│   │   │   ├── layout/AppShell.tsx     # 左侧导航 + 顶部学号切换条 + 打印样式
│   │   │   └── lab/                    # 跨章节复用实验组件库
│   │   │       ├── MathFormula.tsx
│   │   │       ├── ThreeLineTable.tsx
│   │   │       ├── DatasetPanel.tsx
│   │   │       ├── ExcelFormulaInput.tsx
│   │   │       ├── HypothesisStepper.tsx
│   │   │       └── AnovaChart.tsx
│   │   └── pages/
│   │       ├── OverviewPage.tsx        # 6 模块实验总览首页 (/)
│   │       ├── TeacherPage.tsx         # 教师记录台 (/teacher)
│   │       └── labs/
│   │           ├── Ch06AnovaLab.tsx    # 第 6 章单因素 ANOVA 可交互演示 (/labs/ch06)
│   │           └── LabSlotPage.tsx     # 其余 5 个标准化实验插槽模板
│   └── vite.config.ts           # /api 代理转发至 http://127.0.0.1:8000
├── docx/                        # 教学系统设计方案文档
└── kownledge/                   # 课程理论课件、教案、讲稿与配套数据表
```

---

## 本地一键启动指南

### 1. 启动后端（FastAPI + Uvicorn + SQLite）

> 要求 Python 3.10+。首次启动会自动在 `backend/biostatistics.db` 初始化 `students` 与 `submissions` 表。

```powershell
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

后端健康检查地址：<http://127.0.0.1:8000/api/health>

### 2. 启动前端（Vite + React）

新开一个终端窗口：

```powershell
cd frontend
npm install
npm run dev
```

浏览器访问：<http://localhost:5173>（Vite 已配置将 `/api/*` 自动代理到 `http://127.0.0.1:8000`）。

### 3. 运行测试与生产构建检查

```powershell
# 后端 pytest 测试
cd backend
python -m pytest -v

# 前端 TypeScript 类型检查与打包
cd frontend
npm run build
```

---

## 后续扩展新章节实验约定

1. **后端数据生成器 (`backend/app/seed_engine.py`)**：
   - 新增 `_generate_<lab_id>(student_id: str) -> DatasetResponse` 函数，统一调用 `derive_seed(student_id, lab_id)`（基于 `sha256(f"{student_id}:{lab_id}")`）构造 `numpy.random.default_rng`，保证“同号同数据、异号异数据”。
   - 在 `GENERATORS` 字典与 `LABS_CATALOG` 元信息中注册对应 `lab_id`，并将 `status` 更新为 `"ready"`。
2. **前端实验页 (`frontend/src/pages/labs/`)**：
   - 按章节新建独立页面组件（如 `Ch04NormalLab.tsx`、`Ch0708CorrRegLab.tsx`），并在 `frontend/src/App.tsx` 中替换对应 `<LabSlotPage />` 路由。
   - 优先复用 `frontend/src/components/lab/` 下的 `MathFormula`、`ThreeLineTable`、`DatasetPanel`、`ExcelFormulaInput`、`HypothesisStepper` 五大通用组件，保持全站学术三线表与 `tabular-nums` 等宽数字风格一致。
