/**
 * 纯前端实时统计计算内核：
 * 用于 60fps 交互沙盒（拖动参数、编辑单个观测值、实时绘制 F 分布密度曲线与精确 P 值）。
 */

/** Lanczos 近似计算 ln(Gamma(z)) */
export function logGamma(z: number): number {
  const g = 7;
  const p = [
    0.99999999999980993,
    676.5203681218851,
    -1259.1392167224028,
    771.32342877765313,
    -176.61502916214059,
    12.507343278686905,
    -0.13857109526572012,
    9.9843695780195716e-6,
    1.5056327351493116e-7,
  ];
  if (z < 0.5) {
    return (
      Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z)
    );
  }
  const zm1 = z - 1;
  let x = p[0];
  for (let i = 1; i < g + 2; i++) {
    x += p[i] / (zm1 + i);
  }
  const t = zm1 + g + 0.5;
  return (
    0.5 * Math.log(2 * Math.PI) +
    (zm1 + 0.5) * Math.log(t) -
    t +
    Math.log(x)
  );
}

export function logBeta(a: number, b: number): number {
  return logGamma(a) + logGamma(b) - logGamma(a + b);
}

function betacf(a: number, b: number, x: number): number {
  const MAXIT = 150;
  const EPS = 3e-12;
  const FPMIN = 1e-30;

  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < FPMIN) d = FPMIN;
  d = 1 / d;
  let h = d;

  for (let m = 1; m <= MAXIT; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    h *= d * c;

    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < EPS) break;
  }
  return h;
}

/** 正则化不完全 Beta 函数 I_x(a, b) */
export function regularizedIncompleteBeta(
  x: number,
  a: number,
  b: number
): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(
    logGamma(a + b) -
      logGamma(a) -
      logGamma(b) +
      a * Math.log(x) +
      b * Math.log(1 - x)
  );
  if (x < (a + 1) / (a + b + 2)) {
    return (bt * betacf(a, b, x)) / a;
  }
  return 1 - (bt * betacf(b, a, 1 - x)) / b;
}

/** F(d1, d2) 概率密度函数 */
export function fPdf(x: number, d1: number, d2: number): number {
  if (x <= 0) return 0;
  const half1 = d1 / 2;
  const half2 = d2 / 2;
  const logVal =
    half1 * Math.log(d1) +
    half2 * Math.log(d2) +
    (half1 - 1) * Math.log(x) -
    ((d1 + d2) / 2) * Math.log(d1 * x + d2) -
    logBeta(half1, half2);
  return Math.exp(logVal);
}

/** F(d1, d2) 右尾 P 值 P(F >= fVal) */
export function fRightTailP(fVal: number, d1: number, d2: number): number {
  if (!Number.isFinite(fVal) || fVal <= 0) return 1;
  const x = d2 / (d2 + d1 * fVal);
  return regularizedIncompleteBeta(x, d2 / 2, d1 / 2);
}

export interface LiveAnovaGroup {
  label: string;
  values: number[];
  mean: number;
  std: number;
  devsq: number;
}

export interface LiveAnovaResult {
  groups: LiveAnovaGroup[];
  grandMean: number;
  totalN: number;
  ssBetween: number;
  ssWithin: number;
  ssTotal: number;
  dfBetween: number;
  dfWithin: number;
  dfTotal: number;
  msBetween: number;
  msWithin: number;
  fValue: number;
  pValue: number;
  etaSquared: number;
}

/** 实时单因素 ANOVA 完整分解计算 */
export function computeLiveOneWayAnova(
  labels: string[],
  arrays: number[][]
): LiveAnovaResult {
  const flat = arrays.flat();
  const totalN = flat.length;
  const k = arrays.length;
  const grandMean = flat.reduce((s, v) => s + v, 0) / Math.max(1, totalN);

  let ssBetween = 0;
  let ssWithin = 0;

  const groups: LiveAnovaGroup[] = arrays.map((vals, idx) => {
    const n = vals.length;
    const mean = vals.reduce((s, v) => s + v, 0) / Math.max(1, n);
    const devsq = vals.reduce((s, v) => s + (v - mean) ** 2, 0);
    const std = Math.sqrt(devsq / Math.max(1, n - 1));
    ssWithin += devsq;
    ssBetween += n * (mean - grandMean) ** 2;
    return {
      label: labels[idx] ?? `组${idx + 1}`,
      values: vals,
      mean,
      std,
      devsq,
    };
  });

  const ssTotal = ssBetween + ssWithin;
  const dfBetween = k - 1;
  const dfWithin = totalN - k;
  const dfTotal = totalN - 1;
  const msBetween = ssBetween / Math.max(1, dfBetween);
  const msWithin = ssWithin / Math.max(1, dfWithin);
  const fValue = msWithin > 1e-12 ? msBetween / msWithin : 999;
  const pValue = fRightTailP(fValue, dfBetween, dfWithin);
  const etaSquared = ssTotal > 1e-12 ? ssBetween / ssTotal : 0;

  return {
    groups,
    grandMean,
    totalN,
    ssBetween,
    ssWithin,
    ssTotal,
    dfBetween,
    dfWithin,
    dfTotal,
    msBetween,
    msWithin,
    fValue,
    pValue,
    etaSquared,
  };
}
