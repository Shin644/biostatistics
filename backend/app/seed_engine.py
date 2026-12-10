"""Deterministic per-student dataset generation engine and lab metadata."""

from __future__ import annotations

import hashlib
from typing import Callable

import numpy as np
from scipy import stats

from app.schemas import DatasetColumn, DatasetResponse, ExcelHint, LabMeta

LABS_CATALOG: list[LabMeta] = [
    LabMeta(
        lab_id="ch02-03",
        route="/labs/ch02-03",
        chapter="第 2–3 章",
        title="资料整理与描述统计",
        subtitle="频数分布表、集中趋势与离散程度",
        status="ready",
        excel_functions=["AVERAGE", "MEDIAN", "STDEV.S", "VAR.S", "QUARTILE.INC", "FREQUENCY"],
        description="基于畜牧抽样观测值编制次数分布表，交互观察离群值对平均数、中位数、标准差与变异系数（CV）的影响。",
    ),
    LabMeta(
        lab_id="ch04",
        route="/labs/ch04",
        chapter="第 4 章",
        title="正态分布与概率查算",
        subtitle="概率密度曲线、标准化转换与分位数反查",
        status="ready",
        excel_functions=["NORM.DIST", "NORM.INV", "NORM.S.DIST", "NORM.S.INV", "BINOM.DIST"],
        description="交互调节总体均值与标准差，观察区间概率面积变化，使用 Excel/WPS 概率函数替代传统统计附表查算。",
    ),
    LabMeta(
        lab_id="ch05",
        route="/labs/ch05",
        chapter="第 5 章",
        title="t 检验与两类错误仿真",
        subtitle="两独立样本 t 检验与检验效能 (1-β) 仿真",
        status="ready",
        excel_functions=["T.TEST", "T.DIST.2T", "T.INV.2T", "CONFIDENCE.T"],
        description="完成肉鸡益生菌对比试验的假设检验与置信区间构建，动态仿真 α、β、效应量与样本量关系。",
    ),
    LabMeta(
        lab_id="ch06",
        route="/labs/ch06",
        chapter="第 6 章",
        title="单因素方差分析（ANOVA）",
        subtitle="4 种饲料仔猪增重完全随机试验",
        status="ready",
        excel_functions=["AVERAGE", "DEVSQ", "SUMSQ", "F.DIST.RT", "F.INV.RT"],
        description="基于一人一数饲料增重数据，完成离均差平方和分解、Excel 函数实训、三线表生成与四步法推断。",
    ),
    LabMeta(
        lab_id="ch07-08",
        route="/labs/ch07-08",
        chapter="第 7–8 章",
        title="卡方检验与直线相关回归",
        subtitle="2×2 列联表 χ² 检验与雏鹅生长回归建模",
        status="ready",
        excel_functions=["CHISQ.TEST", "CHISQ.INV.RT", "CORREL", "SLOPE", "INTERCEPT", "RSQ"],
        description="处理疫苗免疫计数资料 χ² 独立性检验，并结合雏鹅初生重与 70 日龄重数据开展直线相关与回归分析。",
    ),
    LabMeta(
        lab_id="ch10-12",
        route="/labs/ch10-12",
        chapter="第 10 / 12 章",
        title="虚拟动物试验设计与协方差矫正",
        subtitle="初始体重协方差分析（ANCOVA）与误差缩减",
        status="ready",
        excel_functions=["RAND", "RANDBETWEEN", "LINEST", "COVARIANCE.S"],
        description="在育肥羊日粮试验中对比未矫正 ANOVA 与初始体重协方差矫正（ANCOVA），直观体验误差均方缩减效果。",
    ),
]


def derive_seed(student_id: str, lab_id: str) -> tuple[str, int]:
    """Derive a deterministic SHA-256 hex digest and integer RNG seed."""
    raw = f"{student_id.strip()}:{lab_id.strip()}".encode("utf-8")
    digest = hashlib.sha256(raw).hexdigest()
    seed_int = int(digest[:16], 16)
    return digest[:12], seed_int


def _generate_ch02_03(student_id: str) -> DatasetResponse:
    """Generate deterministic 60-day piglet weight sample (n=24) for descriptive stats."""
    seed_hex, seed_int = derive_seed(student_id, "ch02-03")
    rng = np.random.default_rng(seed_int)

    n = 24
    mu = float(rng.uniform(20.5, 24.5))
    sigma = float(rng.uniform(2.1, 3.2))
    values = np.round(rng.normal(loc=mu, scale=sigma, size=n), 2)

    rows = [
        {"sample_id": idx + 1, "weight_kg": float(values[idx])}
        for idx in range(n)
    ]

    mean_val = float(np.mean(values))
    median_val = float(np.median(values))
    std_val = float(np.std(values, ddof=1))
    var_val = float(np.var(values, ddof=1))
    cv_val = (std_val / mean_val) * 100.0
    min_val = float(np.min(values))
    max_val = float(np.max(values))
    q1, q3 = np.percentile(values, [25, 75])

    counts, edges = np.histogram(values, bins=6)
    histogram_bins = [
        {
            "label": f"{edges[i]:.1f}–{edges[i + 1]:.1f}",
            "lower": round(float(edges[i]), 2),
            "upper": round(float(edges[i + 1]), 2),
            "count": int(counts[i]),
            "rel_freq": round(float(counts[i]) / n, 4),
        }
        for i in range(len(counts))
    ]

    columns = [
        DatasetColumn(key="sample_id", label="猪只编号", align="center"),
        DatasetColumn(key="weight_kg", label="60日龄体重", unit="kg", align="right"),
    ]

    summary = {
        "n": n,
        "mean": round(mean_val, 4),
        "median": round(median_val, 4),
        "std": round(std_val, 4),
        "variance": round(var_val, 4),
        "cv": round(cv_val, 2),
        "min": round(min_val, 2),
        "max": round(max_val, 2),
        "range": round(max_val - min_val, 2),
        "q1": round(float(q1), 4),
        "q3": round(float(q3), 4),
        "iqr": round(float(q3 - q1), 4),
        "values": [float(v) for v in values],
        "histogram_bins": histogram_bins,
    }

    excel_hints = [
        ExcelHint(
            label="样本算术平均数",
            formula="=AVERAGE(B2:B25)",
            description="计算 24 头 60 日龄商品猪体重的平均数。",
        ),
        ExcelHint(
            label="样本标准差 s",
            formula="=STDEV.S(B2:B25)",
            description="样本标准差自由度为 n-1，对应 Excel 函数 STDEV.S。",
        ),
        ExcelHint(
            label="样本中位数",
            formula="=MEDIAN(B2:B25)",
            description="对极端离群值具有稳健性的集中趋势指标。",
        ),
    ]

    return DatasetResponse(
        lab_id="ch02-03",
        student_id=student_id,
        seed_hex=seed_hex,
        title="某规模猪场 60 日龄商品猪体重抽样测定数据 (kg)",
        subtitle="单变量连续型数量资料 · n = 24（用于频数分布整理与描述统计量计算）",
        columns=columns,
        rows=rows,
        summary=summary,
        excel_hints=excel_hints,
    )


def _generate_ch04(student_id: str) -> DatasetResponse:
    """Generate deterministic normal distribution parameters and egg-weight sample."""
    seed_hex, seed_int = derive_seed(student_id, "ch04")
    rng = np.random.default_rng(seed_int)

    mu = round(float(rng.uniform(58.0, 63.0)), 1)
    sigma = round(float(rng.uniform(3.6, 5.0)), 1)
    x_low = round(mu - float(rng.uniform(0.6, 1.3)) * sigma, 1)
    x_high = round(mu + float(rng.uniform(0.8, 1.6)) * sigma, 1)
    target_p = float(rng.choice([0.90, 0.95]))

    sample_vals = np.round(rng.normal(loc=mu, scale=sigma, size=12), 2)
    rows = [
        {"egg_id": idx + 1, "egg_weight_g": float(sample_vals[idx])}
        for idx in range(12)
    ]

    prob_less_low = float(stats.norm.cdf(x_low, loc=mu, scale=sigma))
    prob_less_high = float(stats.norm.cdf(x_high, loc=mu, scale=sigma))
    prob_between = prob_less_high - prob_less_low
    prob_greater_high = 1.0 - prob_less_high
    quantile_x = float(stats.norm.ppf(target_p, loc=mu, scale=sigma))

    columns = [
        DatasetColumn(key="egg_id", label="样本序号", align="center"),
        DatasetColumn(key="egg_weight_g", label="抽测蛋重", unit="g", align="right"),
    ]

    summary = {
        "mu": mu,
        "sigma": sigma,
        "x_low": x_low,
        "x_high": x_high,
        "u_low": round((x_low - mu) / sigma, 4),
        "u_high": round((x_high - mu) / sigma, 4),
        "prob_less_low": round(prob_less_low, 4),
        "prob_between": round(prob_between, 4),
        "prob_greater_high": round(prob_greater_high, 4),
        "target_p": target_p,
        "quantile_x": round(quantile_x, 2),
        "sample_mean": round(float(np.mean(sample_vals)), 2),
        "sample_std": round(float(np.std(sample_vals, ddof=1)), 2),
    }

    excel_hints = [
        ExcelHint(
            label="左尾累积概率 P(X ≤ x₁)",
            formula=f"=NORM.DIST({x_low},{mu},{sigma},TRUE)",
            description="第 4 参数为 TRUE 时返回累积分布概率，为 FALSE 时返回密度函数高度。",
        ),
        ExcelHint(
            label="分位数反查（前 p 分位点）",
            formula=f"=NORM.INV({target_p},{mu},{sigma})",
            description="已知累积概率 p、总体均值 μ 与标准差 σ，反求对应蛋重临界值。",
        ),
    ]

    return DatasetResponse(
        lab_id="ch04",
        student_id=student_id,
        seed_hex=seed_hex,
        title="蛋鸡高峰期单枚鸡蛋重正态分布参数与抽测样本 (g)",
        subtitle=f"专属总体参数 N(μ={mu}, σ²={sigma}²) · 附随机抽测 12 枚蛋重",
        columns=columns,
        rows=rows,
        summary=summary,
        excel_hints=excel_hints,
    )


def _generate_ch05(student_id: str) -> DatasetResponse:
    """Generate deterministic two-sample broiler weight dataset for t-test."""
    seed_hex, seed_int = derive_seed(student_id, "ch05")
    rng = np.random.default_rng(seed_int)

    n_per_group = 10
    mu_ctrl = float(rng.uniform(2120.0, 2240.0))
    effect = float(rng.uniform(55.0, 145.0))
    sigma = float(rng.uniform(68.0, 95.0))

    ctrl = np.round(rng.normal(loc=mu_ctrl, scale=sigma, size=n_per_group), 1)
    trt = np.round(rng.normal(loc=mu_ctrl + effect, scale=sigma, size=n_per_group), 1)

    rows = [
        {
            "rep": idx + 1,
            "control_g": float(ctrl[idx]),
            "treatment_g": float(trt[idx]),
        }
        for idx in range(n_per_group)
    ]

    mean1 = float(np.mean(ctrl))
    mean2 = float(np.mean(trt))
    std1 = float(np.std(ctrl, ddof=1))
    std2 = float(np.std(trt, ddof=1))
    df = 2 * n_per_group - 2
    sp2 = ((n_per_group - 1) * std1**2 + (n_per_group - 1) * std2**2) / df
    se_diff = float(np.sqrt(sp2 * (2.0 / n_per_group)))
    diff = mean2 - mean1

    t_res = stats.ttest_ind(trt, ctrl, equal_var=True)
    t_val = float(t_res.statistic)
    p_val = float(t_res.pvalue)
    t_crit_05 = float(stats.t.ppf(0.975, df))
    t_crit_01 = float(stats.t.ppf(0.995, df))
    ci_low = diff - t_crit_05 * se_diff
    ci_high = diff + t_crit_05 * se_diff

    if p_val < 0.01:
        sig = "**"
        sig_text = "P < 0.01（极显著差异）"
    elif p_val < 0.05:
        sig = "*"
        sig_text = "P < 0.05（显著差异）"
    else:
        sig = "ns"
        sig_text = "P ≥ 0.05（差异不显著）"

    columns = [
        DatasetColumn(key="rep", label="重复号", align="center"),
        DatasetColumn(key="control_g", label="对照组 (基础日粮)", unit="g", align="right"),
        DatasetColumn(key="treatment_g", label="试验组 (益生菌)", unit="g", align="right"),
    ]

    summary = {
        "n1": n_per_group,
        "n2": n_per_group,
        "mean1": round(mean1, 2),
        "mean2": round(mean2, 2),
        "std1": round(std1, 2),
        "std2": round(std2, 2),
        "diff": round(diff, 2),
        "pooled_std": round(float(np.sqrt(sp2)), 2),
        "se_diff": round(se_diff, 2),
        "df": df,
        "t_value": round(t_val, 4),
        "p_value": round(p_val, 6),
        "t_crit_05": round(t_crit_05, 4),
        "t_crit_01": round(t_crit_01, 4),
        "ci_low": round(ci_low, 2),
        "ci_high": round(ci_high, 2),
        "significance": sig,
        "significance_text": sig_text,
        "control_values": [float(v) for v in ctrl],
        "treatment_values": [float(v) for v in trt],
    }

    excel_hints = [
        ExcelHint(
            label="独立两样本双尾 t 检验 P 值",
            formula="=T.TEST(B2:B11,C2:C11,2,2)",
            description="第 3 参数 2 表示双尾检验，第 4 参数 2 表示等方差两样本 t 检验。",
        ),
        ExcelHint(
            label="临界 t 值 t₀.₀₅(18)",
            formula="=T.INV.2T(0.05,18)",
            description="查算 α = 0.05、自由度 df = 18 的双尾 t 分布临界值。",
        ),
    ]

    return DatasetResponse(
        lab_id="ch05",
        student_id=student_id,
        seed_hex=seed_hex,
        title="新型益生菌对肉鸡 42 日龄体重影响的两样本试验数据 (g)",
        subtitle="两独立样本等方差 t 检验 · 每组 n = 10（同步支持 α/β 两类错误动态仿真）",
        columns=columns,
        rows=rows,
        summary=summary,
        excel_hints=excel_hints,
    )


def _assign_cld_letters(
    sorted_means: list[float],
    non_sig_matrix: list[list[bool]],
    uppercase: bool = False,
) -> list[str]:
    """Assign textbook compact letter display (a/b/c or A/B/C) for descending sorted means."""
    k = len(sorted_means)
    intervals: list[tuple[int, int]] = []
    prev_end = -1
    for start in range(k):
        end = start
        for candidate in range(start + 1, k):
            if non_sig_matrix[start][candidate]:
                end = candidate
            else:
                break
        if end > prev_end:
            intervals.append((start, end))
            prev_end = end

    base_ord = ord("A") if uppercase else ord("a")
    letters = [""] * k
    for idx, (start, end) in enumerate(intervals):
        ch = chr(base_ord + idx)
        for pos in range(start, end + 1):
            letters[pos] += ch
    return letters


def _build_ch06_multiple_comparisons(
    group_stats: list[dict[str, object]],
    ms_within: float,
    df_within: int,
    n_per_group: int,
) -> dict[str, object]:
    """Compute LSD and Duncan multiple comparisons + textbook a/b/c and A/B/C letters."""
    k = len(group_stats)
    se_mean = float(np.sqrt(ms_within / n_per_group))
    se_diff = float(np.sqrt(2.0 * ms_within / n_per_group))

    t_crit_05 = float(stats.t.ppf(0.975, df_within))
    t_crit_01 = float(stats.t.ppf(0.995, df_within))
    lsd_05 = t_crit_05 * se_diff
    lsd_01 = t_crit_01 * se_diff

    # Duncan SSR / LSR for spans p = 2..k
    duncan_ssr_05: dict[int, float] = {}
    duncan_ssr_01: dict[int, float] = {}
    duncan_lsr_05: dict[int, float] = {}
    duncan_lsr_01: dict[int, float] = {}
    for p in range(2, k + 1):
        alpha_p_05 = 1.0 - (1.0 - 0.05) ** (p - 1)
        alpha_p_01 = 1.0 - (1.0 - 0.01) ** (p - 1)
        q05 = float(stats.studentized_range.ppf(1.0 - alpha_p_05, p, df_within))
        q01 = float(stats.studentized_range.ppf(1.0 - alpha_p_01, p, df_within))
        duncan_ssr_05[p] = round(q05, 4)
        duncan_ssr_01[p] = round(q01, 4)
        duncan_lsr_05[p] = round(q05 * se_mean, 4)
        duncan_lsr_01[p] = round(q01 * se_mean, 4)

    # Sort groups descending by mean
    order = sorted(range(k), key=lambda i: float(group_stats[i]["mean"]), reverse=True)
    sorted_means = [float(group_stats[i]["mean"]) for i in order]

    def _lsd_non_sig(crit: float) -> list[list[bool]]:
        mat = [[i == j for j in range(k)] for i in range(k)]
        for i in range(k):
            for j in range(i + 1, k):
                if sorted_means[i] - sorted_means[j] <= crit:
                    mat[i][j] = True
                    mat[j][i] = True
        return mat

    def _duncan_non_sig(lsr_map: dict[int, float]) -> list[list[bool]]:
        mat = [[i == j for j in range(k)] for i in range(k)]
        for span in range(k, 1, -1):
            crit = lsr_map[span]
            for start in range(k - span + 1):
                end = start + span - 1
                if mat[start][end]:
                    continue
                if sorted_means[start] - sorted_means[end] <= crit:
                    for u in range(start, end + 1):
                        for v in range(start, end + 1):
                            mat[u][v] = True
        return mat

    lsd_ns_05 = _lsd_non_sig(lsd_05)
    lsd_ns_01 = _lsd_non_sig(lsd_01)
    duncan_ns_05 = _duncan_non_sig(duncan_lsr_05)
    duncan_ns_01 = _duncan_non_sig(duncan_lsr_01)

    lsd_lower_sorted = _assign_cld_letters(sorted_means, lsd_ns_05, uppercase=False)
    lsd_upper_sorted = _assign_cld_letters(sorted_means, lsd_ns_01, uppercase=True)
    duncan_lower_sorted = _assign_cld_letters(sorted_means, duncan_ns_05, uppercase=False)
    duncan_upper_sorted = _assign_cld_letters(sorted_means, duncan_ns_01, uppercase=True)

    # Map letters back to original group order
    rank_of = {orig_idx: sorted_pos for sorted_pos, orig_idx in enumerate(order)}
    lsd_letters: dict[str, dict[str, str]] = {}
    duncan_letters: dict[str, dict[str, str]] = {}
    for orig_idx, g in enumerate(group_stats):
        pos = rank_of[orig_idx]
        key = str(g["key"])
        lsd_letters[key] = {
            "lower": lsd_lower_sorted[pos],
            "upper": lsd_upper_sorted[pos],
        }
        duncan_letters[key] = {
            "lower": duncan_lower_sorted[pos],
            "upper": duncan_upper_sorted[pos],
        }

    # Pairwise comparison rows (ordered from largest difference / sorted rank)
    pairwise = []
    for i in range(k):
        for j in range(i + 1, k):
            g1 = group_stats[order[i]]
            g2 = group_stats[order[j]]
            diff = sorted_means[i] - sorted_means[j]
            span = j - i + 1
            t_val = diff / se_diff
            p_lsd = float(2.0 * stats.t.sf(abs(t_val), df_within))
            sig_lsd = "**" if not lsd_ns_01[i][j] else ("*" if not lsd_ns_05[i][j] else "ns")
            sig_duncan = (
                "**" if not duncan_ns_01[i][j] else ("*" if not duncan_ns_05[i][j] else "ns")
            )
            pairwise.append(
                {
                    "group_a": str(g1["label"]),
                    "group_b": str(g2["label"]),
                    "key_a": str(g1["key"]),
                    "key_b": str(g2["key"]),
                    "diff": round(diff, 4),
                    "span_p": span,
                    "lsd_p_value": round(p_lsd, 6),
                    "lsd_sig": sig_lsd,
                    "duncan_lsr_05": duncan_lsr_05[span],
                    "duncan_lsr_01": duncan_lsr_01[span],
                    "duncan_sig": sig_duncan,
                }
            )

    return {
        "se_mean": round(se_mean, 4),
        "se_diff": round(se_diff, 4),
        "t_crit_05": round(t_crit_05, 4),
        "t_crit_01": round(t_crit_01, 4),
        "lsd_05": round(lsd_05, 4),
        "lsd_01": round(lsd_01, 4),
        "duncan_table": [
            {
                "p": p,
                "ssr_05": duncan_ssr_05[p],
                "lsr_05": duncan_lsr_05[p],
                "ssr_01": duncan_ssr_01[p],
                "lsr_01": duncan_lsr_01[p],
            }
            for p in range(2, k + 1)
        ],
        "lsd_letters": lsd_letters,
        "duncan_letters": duncan_letters,
        "pairwise": pairwise,
    }


def _generate_ch06(student_id: str) -> DatasetResponse:
    """Generate deterministic 4-diet piglet weight-gain data for one-way ANOVA."""
    seed_hex, seed_int = derive_seed(student_id, "ch06")
    rng = np.random.default_rng(seed_int)

    n_per_group = 6
    base_means = np.array([15.8, 17.3, 18.9, 20.1])
    student_offset = rng.uniform(-0.7, 0.7, size=4)
    scale_factor = float(rng.uniform(0.75, 1.35))
    target_means = base_means + student_offset * scale_factor

    group_specs = [
        ("diet_a", "饲料A (对照组)", "kg"),
        ("diet_b", "饲料B (发酵豆粕)", "kg"),
        ("diet_c", "饲料C (酶制剂)", "kg"),
        ("diet_d", "饲料D (复合益生菌)", "kg"),
    ]

    arrays: list[np.ndarray] = []
    for mu in target_means:
        vals = np.round(rng.normal(loc=mu, scale=1.18, size=n_per_group), 2)
        arrays.append(vals)

    rows: list[dict[str, float | int]] = []
    for idx in range(n_per_group):
        row: dict[str, float | int] = {"rep": idx + 1}
        for g_idx, (key, _, _) in enumerate(group_specs):
            row[key] = float(arrays[g_idx][idx])
        rows.append(row)

    all_values = np.concatenate(arrays)
    grand_mean = float(np.mean(all_values))
    total_n = int(all_values.size)
    k_groups = len(group_specs)

    group_stats: list[dict[str, object]] = []
    ss_within = 0.0
    ss_between = 0.0
    for (key, label, _), arr in zip(group_specs, arrays):
        mean_val = float(np.mean(arr))
        std_val = float(np.std(arr, ddof=1))
        devsq_val = float(np.sum((arr - mean_val) ** 2))
        ss_within += devsq_val
        ss_between += float(arr.size) * (mean_val - grand_mean) ** 2
        group_stats.append(
            {
                "key": key,
                "label": label,
                "n": int(arr.size),
                "mean": round(mean_val, 4),
                "std": round(std_val, 4),
                "devsq": round(devsq_val, 4),
                "values": [float(v) for v in arr],
            }
        )

    ss_total = float(np.sum((all_values - grand_mean) ** 2))
    df_between = k_groups - 1
    df_within = total_n - k_groups
    df_total = total_n - 1
    ms_between = ss_between / df_between
    ms_within = ss_within / df_within

    f_stat, p_val = stats.f_oneway(*arrays)
    f_crit_05 = float(stats.f.ppf(0.95, df_between, df_within))
    f_crit_01 = float(stats.f.ppf(0.99, df_between, df_within))

    # Levene 方差齐性检验（基于中位数的稳健 Brown-Forsythe 形式）
    levene_stat, levene_p = stats.levene(*arrays, center="median")
    levene_homogeneous = bool(levene_p >= 0.05)

    # LSD 与 Duncan 多重比较及字母标记
    mc = _build_ch06_multiple_comparisons(
        group_stats=group_stats,
        ms_within=ms_within,
        df_within=df_within,
        n_per_group=n_per_group,
    )
    lsd_letters = mc["lsd_letters"]
    duncan_letters = mc["duncan_letters"]
    assert isinstance(lsd_letters, dict) and isinstance(duncan_letters, dict)
    for g in group_stats:
        key = str(g["key"])
        g["lsd_letter_05"] = lsd_letters[key]["lower"]
        g["lsd_letter_01"] = lsd_letters[key]["upper"]
        g["duncan_letter_05"] = duncan_letters[key]["lower"]
        g["duncan_letter_01"] = duncan_letters[key]["upper"]

    if p_val < 0.01:
        sig_level = "**"
        sig_text = "P < 0.01（极显著差异）"
    elif p_val < 0.05:
        sig_level = "*"
        sig_text = "P < 0.05（显著差异）"
    else:
        sig_level = "ns"
        sig_text = "P ≥ 0.05（差异不显著）"

    columns = [
        DatasetColumn(key="rep", label="重复号", align="center"),
        *[
            DatasetColumn(key=key, label=label, unit=unit, align="right")
            for key, label, unit in group_specs
        ],
    ]

    summary = {
        "n_per_group": n_per_group,
        "k_groups": k_groups,
        "total_n": total_n,
        "grand_mean": round(grand_mean, 4),
        "ss_between": round(ss_between, 4),
        "ss_within": round(ss_within, 4),
        "ss_total": round(ss_total, 4),
        "df_between": df_between,
        "df_within": df_within,
        "df_total": df_total,
        "ms_between": round(ms_between, 4),
        "ms_within": round(ms_within, 4),
        "f_value": round(float(f_stat), 4),
        "p_value": round(float(p_val), 6),
        "f_crit_05": round(f_crit_05, 4),
        "f_crit_01": round(f_crit_01, 4),
        "significance": sig_level,
        "significance_text": sig_text,
        "levene_test": {
            "stat": round(float(levene_stat), 4),
            "p_value": round(float(levene_p), 6),
            "homogeneous": levene_homogeneous,
            "conclusion": (
                "满足方差齐性前提（P ≥ 0.05），适用标准单因素方差分析"
                if levene_homogeneous
                else "提示方差不齐（P < 0.05），实际科研中建议改用 Welch ANOVA 或数据转换"
            ),
        },
        "multiple_comparisons": mc,
        "group_stats": group_stats,
    }

    excel_hints = [
        ExcelHint(
            label="饲料A组平均数",
            formula="=AVERAGE(B2:B7)",
            description="假设粘贴后第 1 行是表头、A 列为重复号，B2:B7 为饲料A组 6 头仔猪增重。",
        ),
        ExcelHint(
            label="饲料A组离均差平方和",
            formula="=DEVSQ(B2:B7)",
            description="计算该组内离均差平方和，4 个处理组的 DEVSQ 之和即误差平方和 SS_e。",
        ),
        ExcelHint(
            label="右尾 F 检验 P 值",
            formula=f"=F.DIST.RT({round(float(f_stat), 4)}, {df_between}, {df_within})",
            description="由 F 统计量、组间自由度 df_t 与误差自由度 df_e 直接计算精确 P 值。",
        ),
        ExcelHint(
            label="LSD 临界 t 值",
            formula="=T.INV.2T(0.05, 20)",
            description="查算自由度 df_e = 20、α = 0.05 的双尾临界 t 值，乘以差数标准误即得 LSD₀.₀₅。",
        ),
    ]

    return DatasetResponse(
        lab_id="ch06",
        student_id=student_id,
        seed_hex=seed_hex,
        title="4 种不同饲料配方断奶仔猪 28 天增重试验数据 (kg)",
        subtitle="完全随机设计 · 4 个处理组 × 6 个重复（同一学号数据恒定，不同学号独立生成）",
        columns=columns,
        rows=rows,
        summary=summary,
        excel_hints=excel_hints,
    )


def _generate_ch08(student_id: str, lab_id_label: str = "ch08") -> DatasetResponse:
    """Generate deterministic paired gosling birth weight vs 70-day weight data + chi-square table."""
    seed_hex, seed_int = derive_seed(student_id, "ch08")
    rng = np.random.default_rng(seed_int)

    n = 12
    x_shift = float(rng.uniform(-4.0, 4.0))
    slope_true = float(rng.uniform(13.5, 19.5))
    x = np.round(rng.normal(loc=104.0 + x_shift, scale=8.2, size=n), 1)
    y = np.round(1820.0 + slope_true * x + rng.normal(loc=0.0, scale=95.0, size=n), 1)

    rows = [
        {"sample_id": idx + 1, "birth_weight": float(x[idx]), "day70_weight": float(y[idx])}
        for idx in range(n)
    ]

    pearson_res = stats.pearsonr(x, y)
    linreg_res = stats.linregress(x, y)

    # 同步生成第 7 章疫苗免疫 2×2 列联表计数资料（同样确定性）
    vacc_total = 60
    ctrl_total = 60
    vacc_sick = int(rng.integers(5, 14))
    ctrl_sick = int(rng.integers(16, 29))
    observed = np.array(
        [
            [vacc_total - vacc_sick, vacc_sick],
            [ctrl_total - ctrl_sick, ctrl_sick],
        ]
    )
    chi2_stat, chi2_p, chi2_df, expected = stats.chi2_contingency(
        observed, correction=False
    )

    columns = [
        DatasetColumn(key="sample_id", label="个体编号", align="center"),
        DatasetColumn(key="birth_weight", label="雏鹅初生重 (x)", unit="g", align="right"),
        DatasetColumn(key="day70_weight", label="70 日龄重 (y)", unit="g", align="right"),
    ]

    summary = {
        "n": n,
        "mean_x": round(float(np.mean(x)), 2),
        "mean_y": round(float(np.mean(y)), 2),
        "std_x": round(float(np.std(x, ddof=1)), 2),
        "std_y": round(float(np.std(y, ddof=1)), 2),
        "r": round(float(pearson_res.statistic), 4),
        "r_squared": round(float(linreg_res.rvalue ** 2), 4),
        "slope": round(float(linreg_res.slope), 4),
        "intercept": round(float(linreg_res.intercept), 4),
        "p_value": round(float(linreg_res.pvalue), 6),
        "points": [[float(x[i]), float(y[i])] for i in range(n)],
        "chi_square": {
            "rows": [
                {
                    "group": "免疫接种组",
                    "healthy": int(observed[0, 0]),
                    "sick": int(observed[0, 1]),
                    "total": vacc_total,
                    "sick_rate": round(vacc_sick / vacc_total * 100.0, 2),
                },
                {
                    "group": "未免疫对照组",
                    "healthy": int(observed[1, 0]),
                    "sick": int(observed[1, 1]),
                    "total": ctrl_total,
                    "sick_rate": round(ctrl_sick / ctrl_total * 100.0, 2),
                },
            ],
            "expected": [[round(float(v), 2) for v in row] for row in expected],
            "chi2_stat": round(float(chi2_stat), 4),
            "p_value": round(float(chi2_p), 6),
            "df": int(chi2_df),
            "chi2_crit_05": round(float(stats.chi2.ppf(0.95, chi2_df)), 4),
        },
    }

    excel_hints = [
        ExcelHint(
            label="相关系数 r",
            formula="=CORREL(B2:B13, C2:C13)",
            description="计算雏鹅初生重与 70 日龄重之间的 Pearson 积矩相关系数。",
        ),
        ExcelHint(
            label="回归斜率 b",
            formula="=SLOPE(C2:C13, B2:B13)",
            description="注意 Excel SLOPE 第一参数为因变量 y，第二参数为自变量 x。",
        ),
        ExcelHint(
            label="回归截距 a",
            formula="=INTERCEPT(C2:C13, B2:B13)",
            description="计算一元线性回归方程 y = a + bx 的截距项。",
        ),
    ]

    return DatasetResponse(
        lab_id=lab_id_label,
        student_id=student_id,
        seed_hex=seed_hex,
        title="雏鹅初生重与 70 日龄重成对测定数据 (g)",
        subtitle="一元直线相关与回归样本（n = 12 对）· 同步配套第 7 章疫苗免疫 2×2 列联表",
        columns=columns,
        rows=rows,
        summary=summary,
        excel_hints=excel_hints,
    )


def _generate_ch10_12(student_id: str) -> DatasetResponse:
    """Generate deterministic sheep fattening ANCOVA dataset (3 diets x 6 sheep)."""
    seed_hex, seed_int = derive_seed(student_id, "ch10-12")
    rng = np.random.default_rng(seed_int)

    groups = ["日粮A (基础)", "日粮B (高蛋白)", "日粮C (过瘤胃氨基酸)"]
    n_per_group = 6
    total_n = len(groups) * n_per_group

    # 初始体重 x 作为强协变量，且各组初始体重略有随机不均
    base_x_offsets = rng.uniform(-1.5, 1.5, size=len(groups))
    true_treat_effects = np.array([0.0, 1.8, 3.3]) + rng.uniform(-0.3, 0.3, size=3)
    true_beta = float(rng.uniform(1.05, 1.22))

    rows: list[dict[str, float | int | str]] = []
    x_all: list[float] = []
    y_all: list[float] = []
    g_all: list[int] = []

    obs_idx = 1
    for g_idx, g_label in enumerate(groups):
        xs = np.round(
            rng.normal(loc=28.0 + base_x_offsets[g_idx], scale=3.1, size=n_per_group),
            2,
        )
        ys = np.round(
            6.5
            + true_treat_effects[g_idx]
            + true_beta * xs
            + rng.normal(loc=0.0, scale=0.85, size=n_per_group),
            2,
        )
        for rep in range(n_per_group):
            xv = float(xs[rep])
            yv = float(ys[rep])
            rows.append(
                {
                    "sheep_id": obs_idx,
                    "diet": g_label,
                    "block": rep + 1,
                    "init_weight_kg": xv,
                    "final_weight_kg": yv,
                }
            )
            x_all.append(xv)
            y_all.append(yv)
            g_all.append(g_idx)
            obs_idx += 1

    x_arr = np.array(x_all)
    y_arr = np.array(y_all)
    g_arr = np.array(g_all)

    # 1. 未矫正单因素 ANOVA
    grouped_y = [y_arr[g_arr == i] for i in range(len(groups))]
    f_raw, p_raw = stats.f_oneway(*grouped_y)
    grand_y = float(np.mean(y_arr))
    grand_x = float(np.mean(x_arr))
    ss_treat_raw = float(
        sum(len(arr) * (float(np.mean(arr)) - grand_y) ** 2 for arr in grouped_y)
    )
    ss_err_raw = float(
        sum(float(np.sum((arr - float(np.mean(arr))) ** 2)) for arr in grouped_y)
    )
    df_treat = len(groups) - 1
    df_err_raw = total_n - len(groups)
    ms_treat_raw = ss_treat_raw / df_treat
    ms_err_raw = ss_err_raw / df_err_raw

    # 2. 协方差矫正 ANCOVA（OLS 全模型 vs 仅含协变量简化模型）
    # 全模型设计矩阵: [1, I(g==1), I(g==2), x_centered]
    x_c = x_arr - grand_x
    X_full = np.column_stack(
        [
            np.ones(total_n),
            (g_arr == 1).astype(float),
            (g_arr == 2).astype(float),
            x_c,
        ]
    )
    beta_full, _, _, _ = np.linalg.lstsq(X_full, y_arr, rcond=None)
    resid_full = y_arr - X_full @ beta_full
    ss_err_adj = float(np.sum(resid_full**2))
    df_err_adj = total_n - len(groups) - 1
    ms_err_adj = ss_err_adj / df_err_adj
    slope_beta = float(beta_full[3])

    # 仅含协变量简化模型: [1, x_centered]
    X_red = np.column_stack([np.ones(total_n), x_c])
    beta_red, _, _, _ = np.linalg.lstsq(X_red, y_arr, rcond=None)
    resid_red = y_arr - X_red @ beta_red
    ss_err_red = float(np.sum(resid_red**2))

    ss_treat_adj = ss_err_red - ss_err_adj
    ms_treat_adj = ss_treat_adj / df_treat
    f_adj = ms_treat_adj / ms_err_adj
    p_adj = float(stats.f.sf(f_adj, df_treat, df_err_adj))
    error_reduction_pct = (1.0 - ms_err_adj / ms_err_raw) * 100.0

    group_stats = []
    for i, label in enumerate(groups):
        gx = x_arr[g_arr == i]
        gy = y_arr[g_arr == i]
        mean_x_i = float(np.mean(gx))
        mean_y_i = float(np.mean(gy))
        adj_mean_y_i = mean_y_i - slope_beta * (mean_x_i - grand_x)
        group_stats.append(
            {
                "label": label,
                "n": int(len(gy)),
                "mean_x": round(mean_x_i, 2),
                "mean_y_raw": round(mean_y_i, 2),
                "mean_y_adj": round(adj_mean_y_i, 2),
                "points": [[float(gx[j]), float(gy[j])] for j in range(len(gy))],
            }
        )

    columns = [
        DatasetColumn(key="sheep_id", label="羊只编号", align="center"),
        DatasetColumn(key="diet", label="日粮处理", align="left"),
        DatasetColumn(key="block", label="区组号", align="center"),
        DatasetColumn(key="init_weight_kg", label="初始体重 (x)", unit="kg", align="right"),
        DatasetColumn(key="final_weight_kg", label="30天末重 (y)", unit="kg", align="right"),
    ]

    summary = {
        "total_n": total_n,
        "grand_x": round(grand_x, 2),
        "grand_y": round(grand_y, 2),
        "slope_beta": round(slope_beta, 4),
        "raw_anova": {
            "ss_treat": round(ss_treat_raw, 4),
            "df_treat": df_treat,
            "ms_treat": round(ms_treat_raw, 4),
            "ss_err": round(ss_err_raw, 4),
            "df_err": df_err_raw,
            "ms_err": round(ms_err_raw, 4),
            "f_value": round(float(f_raw), 4),
            "p_value": round(float(p_raw), 6),
        },
        "ancova": {
            "ss_treat": round(ss_treat_adj, 4),
            "df_treat": df_treat,
            "ms_treat": round(ms_treat_adj, 4),
            "ss_err": round(ss_err_adj, 4),
            "df_err": df_err_adj,
            "ms_err": round(ms_err_adj, 4),
            "f_value": round(float(f_adj), 4),
            "p_value": round(float(p_adj), 6),
        },
        "error_reduction_pct": round(error_reduction_pct, 2),
        "group_stats": group_stats,
    }

    excel_hints = [
        ExcelHint(
            label="协变量与末重样本协方差",
            formula="=COVARIANCE.S(D2:D19,E2:E19)",
            description="计算初始体重 (D2:D19) 与 30 天末重 (E2:E19) 的样本协方差。",
        ),
        ExcelHint(
            label="随机分组辅助随机数",
            formula="=RAND()",
            description="在动物试验随机化分组时，利用 RAND() 生成 [0,1) 均匀随机数排序分配处理。",
        ),
    ]

    return DatasetResponse(
        lab_id="ch10-12",
        student_id=student_id,
        seed_hex=seed_hex,
        title="3 种育肥日粮对育肥羊末重影响的协方差试验数据 (kg)",
        subtitle="3 处理 × 6 重复（含初始体重协变量 x 与 30 天末重 y，对比 ANOVA 与 ANCOVA 误差缩减）",
        columns=columns,
        rows=rows,
        summary=summary,
        excel_hints=excel_hints,
    )


GENERATORS: dict[str, Callable[[str], DatasetResponse]] = {
    "ch02-03": _generate_ch02_03,
    "ch04": _generate_ch04,
    "ch05": _generate_ch05,
    "ch06": _generate_ch06,
    "ch08": lambda sid: _generate_ch08(sid, "ch08"),
    "ch07-08": lambda sid: _generate_ch08(sid, "ch07-08"),
    "ch10-12": _generate_ch10_12,
}


def generate_dataset(lab_id: str, student_id: str) -> DatasetResponse:
    """Dispatch deterministic dataset generation for a supported lab_id."""
    generator = GENERATORS.get(lab_id)
    if generator is None:
        raise KeyError(f"Unknown lab_id: {lab_id}")
    return generator(student_id)
