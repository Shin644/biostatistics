export interface StudentSession {
  student_id: string;
  name: string;
  created_at?: string;
}

export interface LabMeta {
  lab_id: string;
  route: string;
  chapter: string;
  title: string;
  subtitle: string;
  status: "ready" | "planned";
  excel_functions: string[];
  description: string;
}

export interface DatasetColumn {
  key: string;
  label: string;
  unit?: string | null;
  align?: "left" | "right" | "center";
}

export interface ExcelHint {
  label: string;
  formula: string;
  description: string;
}

export interface HistogramBin {
  label: string;
  lower: number;
  upper: number;
  count: number;
  rel_freq: number;
}

export interface Ch0203Summary {
  n: number;
  mean: number;
  median: number;
  std: number;
  variance: number;
  cv: number;
  min: number;
  max: number;
  range: number;
  q1: number;
  q3: number;
  iqr: number;
  values: number[];
  histogram_bins: HistogramBin[];
}

export interface Ch04Summary {
  mu: number;
  sigma: number;
  x_low: number;
  x_high: number;
  u_low: number;
  u_high: number;
  prob_less_low: number;
  prob_between: number;
  prob_greater_high: number;
  target_p: number;
  quantile_x: number;
  sample_mean: number;
  sample_std: number;
}

export interface Ch05Summary {
  n1: number;
  n2: number;
  mean1: number;
  mean2: number;
  std1: number;
  std2: number;
  diff: number;
  pooled_std: number;
  se_diff: number;
  df: number;
  t_value: number;
  p_value: number;
  t_crit_05: number;
  t_crit_01: number;
  ci_low: number;
  ci_high: number;
  significance: "**" | "*" | "ns";
  significance_text: string;
  control_values: number[];
  treatment_values: number[];
}

export interface GroupStat {
  key: string;
  label: string;
  n: number;
  mean: number;
  std: number;
  devsq: number;
  values: number[];
  lsd_letter_05?: string;
  lsd_letter_01?: string;
  duncan_letter_05?: string;
  duncan_letter_01?: string;
}

export interface DuncanRangeRow {
  p: number;
  ssr_05: number;
  lsr_05: number;
  ssr_01: number;
  lsr_01: number;
}

export interface PairwiseComparisonRow {
  group_a: string;
  group_b: string;
  key_a: string;
  key_b: string;
  diff: number;
  span_p: number;
  lsd_p_value: number;
  lsd_sig: "**" | "*" | "ns";
  duncan_lsr_05: number;
  duncan_lsr_01: number;
  duncan_sig: "**" | "*" | "ns";
}

export interface Ch06MultipleComparisons {
  se_mean: number;
  se_diff: number;
  t_crit_05: number;
  t_crit_01: number;
  lsd_05: number;
  lsd_01: number;
  duncan_table: DuncanRangeRow[];
  lsd_letters: Record<string, { lower: string; upper: string }>;
  duncan_letters: Record<string, { lower: string; upper: string }>;
  pairwise: PairwiseComparisonRow[];
}

export interface Ch06LeveneTest {
  stat: number;
  p_value: number;
  homogeneous: boolean;
  conclusion: string;
}

export interface Ch06Summary {
  n_per_group: number;
  k_groups: number;
  total_n: number;
  grand_mean: number;
  ss_between: number;
  ss_within: number;
  ss_total: number;
  df_between: number;
  df_within: number;
  df_total: number;
  ms_between: number;
  ms_within: number;
  f_value: number;
  p_value: number;
  f_crit_05: number;
  f_crit_01: number;
  significance: "**" | "*" | "ns";
  significance_text: string;
  levene_test?: Ch06LeveneTest;
  multiple_comparisons?: Ch06MultipleComparisons;
  group_stats: GroupStat[];
}

export interface ChiSquareRow {
  group: string;
  healthy: number;
  sick: number;
  total: number;
  sick_rate: number;
}

export interface Ch0708Summary {
  n: number;
  mean_x: number;
  mean_y: number;
  std_x: number;
  std_y: number;
  r: number;
  r_squared: number;
  slope: number;
  intercept: number;
  p_value: number;
  points: [number, number][];
  chi_square: {
    rows: ChiSquareRow[];
    expected: number[][];
    chi2_stat: number;
    p_value: number;
    df: number;
    chi2_crit_05: number;
  };
}

export interface AncovaModelMetrics {
  ss_treat: number;
  df_treat: number;
  ms_treat: number;
  ss_err: number;
  df_err: number;
  ms_err: number;
  f_value: number;
  p_value: number;
}

export interface AncovaGroupStat {
  label: string;
  n: number;
  mean_x: number;
  mean_y_raw: number;
  mean_y_adj: number;
  points: [number, number][];
}

export interface Ch1012Summary {
  total_n: number;
  grand_x: number;
  grand_y: number;
  slope_beta: number;
  raw_anova: AncovaModelMetrics;
  ancova: AncovaModelMetrics;
  error_reduction_pct: number;
  group_stats: AncovaGroupStat[];
}

export interface DatasetResponse<TSummary = Record<string, unknown>> {
  lab_id: string;
  student_id: string;
  seed_hex: string;
  title: string;
  subtitle: string;
  columns: DatasetColumn[];
  rows: Record<string, string | number>[];
  summary: TSummary;
  excel_hints: ExcelHint[];
}

export interface SubmissionPayload {
  student_id: string;
  student_name?: string;
  payload: Record<string, unknown>;
  score: number;
  max_score: number;
}

export interface SubmissionRecord {
  id: number;
  student_id: string;
  student_name: string | null;
  lab_id: string;
  payload: Record<string, unknown>;
  score: number;
  max_score: number;
  submitted_at: string;
}
