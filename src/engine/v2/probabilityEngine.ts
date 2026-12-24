export const PROB_MODULE_ID = 'SYGMA-V2-PROB-GUMBEL';
export const PROB_MODULE_VERSION = '2.0.0-C';

/**
 * Função erro complementar erfc(x) de precisão dupla (< 1e-14 de erro absoluto em todo o domínio).
 * - x = 0: exatamente 1.0
 * - |x| < 2.5: série de Taylor convergente para erf(x)
 * - |x| >= 2.5: fração contínua de Laplace para erfc(x)
 */
export function erfc(x: number): number {
  if (x === 0) return 1.0;
  const z = Math.abs(x);
  let res: number;
  if (z < 2.5) {
    // erf(z) = (2/sqrt(pi)) * z * sum_{n=0}^inf (-z^2)^n / (n! * (2n+1))
    let term = z;
    let sum = z;
    const z2 = -z * z;
    for (let n = 1; n < 80; n++) {
      term *= z2 / n;
      const contrib = term / (2 * n + 1);
      sum += contrib;
      if (Math.abs(contrib) < 1e-16) break;
    }
    const erfVal = (2 / Math.sqrt(Math.PI)) * sum;
    res = 1 - erfVal;
  } else {
    // Fração contínua de Lentz para erfc(z) = exp(-z^2)/(sqrt(pi)*(z + (1/2)/(z + (2/2)/(z + ...))))
    let cf = z;
    for (let n = 40; n >= 1; n--) {
      cf = z + (n * 0.5) / cf;
    }
    res = Math.exp(-z * z) / (Math.sqrt(Math.PI) * cf);
  }
  return x >= 0 ? res : 2 - res;
}

/** Função distribuição acumulada normal padrão Φ(z) */
export function normalCdf(z: number): number {
  return 0.5 * erfc(-z / Math.SQRT2);
}

/** Probabilidade de falha para índice de confiabilidade β sob hipótese normal padrão: Pf = Φ(-β) */
export function pfFromBeta(beta: number): number {
  return 0.5 * erfc(beta / Math.SQRT2);
}

/** Inversa aproximada de Φ(p) (Acklam, erro < 1.15e-9) para obter β a partir de Pf */
export function normalInvCdf(p: number): number {
  if (p <= 0) return -8;
  if (p >= 1) return 8;
  const a = [
    -3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2,
    1.38357751867269e2, -3.066479806614716e1, 2.506628277459239,
  ];
  const b = [
    -5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2,
    6.680131188771972e1, -1.328068155288572e1,
  ];
  const c = [
    -7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838,
    -2.549732539343734, 4.374664141464968, 2.938163982698783,
  ];
  const d = [
    7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416,
  ];
  const plow = 0.02425;
  const phigh = 1 - plow;
  let q: number;
  let r: number;
  if (p < plow) {
    q = Math.sqrt(-2 * Math.log(p));
    return (
      (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
    );
  }
  if (p <= phigh) {
    q = p - 0.5;
    r = q * q;
    return (
      ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) /
      (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1)
    );
  }
  q = Math.sqrt(-2 * Math.log(1 - p));
  return -(
    (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
    ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
  );
}

/**
 * ==== DISTRIBUIÇÃO DE GUMBEL (EXTREMOS TIPO I — MÁXIMOS) ====
 */
export function gumbelCdf(x: number, mu: number, betaG: number): number {
  if (betaG <= 0) throw new Error('Parâmetro de escala beta_G da Gumbel deve ser > 0.');
  return Math.exp(-Math.exp(-(x - mu) / betaG));
}

export function gumbelInverseCdf(p: number, mu: number, betaG: number): number {
  if (p <= 0 || p >= 1) throw new Error('Probabilidade p deve estar em (0, 1).');
  return mu - betaG * Math.log(-Math.log(p));
}

export interface GumbelFitResult {
  method: 'momentos' | 'l_momentos';
  n: number;
  mu: number;
  betaG: number;
  mean: number;
  std: number;
  sampleWarning: string | null;
  points: Array<{
    T: number;
    vMs: number;
    ciLowMs: number;
    ciHighMs: number;
  }>;
}

const EULER_MASCHERONI = 0.5772156649015329;

export function fitGumbel(
  annualMaximaMs: number[],
  method: 'momentos' | 'l_momentos' = 'momentos'
): GumbelFitResult {
  const clean = annualMaximaMs.filter((v) => Number.isFinite(v) && v > 0).sort((a, b) => a - b);
  const n = clean.length;
  if (n < 2) {
    throw new Error('São necessários pelo menos 2 máximos anuais para ajuste estatístico Gumbel.');
  }

  const mean = clean.reduce((s, v) => s + v, 0) / n;
  const variance = clean.reduce((s, v) => s + (v - mean) ** 2, 0) / (n - 1);
  const std = Math.sqrt(variance);

  let mu: number;
  let betaG: number;

  if (method === 'l_momentos') {
    // L1 = mean; L2 = (2*b1 - b0)
    let b1 = 0;
    for (let i = 0; i < n; i++) {
      b1 += (i / (n - 1)) * clean[i];
    }
    b1 /= n;
    const L1 = mean;
    const L2 = 2 * b1 - L1;
    betaG = Math.max(1e-4, L2 / Math.LN2);
    mu = L1 - EULER_MASCHERONI * betaG;
  } else {
    betaG = Math.max(1e-4, (std * Math.sqrt(6)) / Math.PI);
    mu = mean - EULER_MASCHERONI * betaG;
  }

  let sampleWarning: string | null = null;
  if (n < 10) {
    sampleWarning = `Amostra muito curta (n = ${n} anos): NÃO é suficiente para extrapolações confiáveis em T ≥ 50 anos. Utilize apenas como indicativo exploratório.`;
  } else if (n < 20) {
    sampleWarning = `Amostra moderada (n = ${n} anos): intervalos de confiança elevados para T ≥ 100 anos.`;
  }

  const periods = [2, 5, 10, 25, 50, 100, 200];
  const points = periods.map((T) => {
    const p = 1 - 1 / T;
    const y = -Math.log(-Math.log(p));
    const v = mu + betaG * y;
    // Erro padrão assintótico clássico (método dos momentos / Cramér-Rao aproximado)
    const se = (betaG / Math.sqrt(n)) * Math.sqrt(1.1087 + 0.514 * y + 0.6079 * y * y);
    return {
      T,
      vMs: Number(v.toFixed(2)),
      ciLowMs: Number(Math.max(0, v - 1.96 * se).toFixed(2)),
      ciHighMs: Number((v + 1.96 * se).toFixed(2)),
    };
  });

  return {
    method,
    n,
    mu,
    betaG,
    mean,
    std,
    sampleWarning,
    points,
  };
}

/**
 * ==== GERADOR PSEUDOALEATÓRIO DETERMINÍSTICO SEEDADO (MULBERRY32) ====
 */
export function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sampleStandardNormal(rng: () => number): number {
  const u1 = Math.max(1e-12, rng());
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

export interface MonteCarloRunSummary {
  seed: number;
  iterations: number;
  method: 'monte_carlo' | 'lhs';
  pf: number;
  standardError: number;
  ci95Low: number;
  ci95High: number;
  beta: number;
  gMean: number;
  gStd: number;
  checksum: number; // Permite validar reprodutibilidade exata (PROB-MC-01)
}

/**
 * Executa estado limite g(X) = R(X) - S(X) com falha quando g(X) <= 0.
 * Permite amostragem Monte Carlo simples ou Latin Hypercube (LHS).
 */
export function runLimitStateSimulation(params: {
  iterations: number;
  seed: number;
  method?: 'monte_carlo' | 'lhs';
  v0Ms: number;
  vCov: number;
  cpiNominal: number;
  cpiCov: number;
  s2Nominal: number;
  s2Cov: number;
  rMeanFactor: number;
  rCov: number;
  baseDemandAtV0: number; // S(V0) quando fatores = 1
  baseResistance: number; // R nominal
}): {
  summary: MonteCarloRunSummary;
  sensitivity: Array<{ parameter: string; r2ContributionPct: number; corr: number }>;
  histogram: Array<{ bin: string; resistCount: number; loadCount: number }>;
} {
  const N = Math.max(100, Math.floor(params.iterations));
  const method = params.method ?? 'monte_carlo';
  const rng = createSeededRng(params.seed);

  const sampleUniformStratified = (): number[] => {
    const arr = new Array<number>(N);
    for (let i = 0; i < N; i++) arr[i] = (i + rng()) / N;
    // Fisher-Yates shuffle
    for (let i = N - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  };

  const uV = method === 'lhs' ? sampleUniformStratified() : null;
  const uC = method === 'lhs' ? sampleUniformStratified() : null;
  const uS2 = method === 'lhs' ? sampleUniformStratified() : null;
  const uR = method === 'lhs' ? sampleUniformStratified() : null;

  const vSamples = new Float64Array(N);
  const cpiSamples = new Float64Array(N);
  const s2Samples = new Float64Array(N);
  const rSamples = new Float64Array(N);
  const sSamples = new Float64Array(N);
  const gSamples = new Float64Array(N);

  let fails = 0;
  let gSum = 0;
  let checksum = 0;

  for (let i = 0; i < N; i++) {
    const zV = uV ? normalInvCdf(Math.min(1 - 1e-12, Math.max(1e-12, uV[i]))) : sampleStandardNormal(rng);
    const zC = uC ? normalInvCdf(Math.min(1 - 1e-12, Math.max(1e-12, uC[i]))) : sampleStandardNormal(rng);
    const zS2 = uS2 ? normalInvCdf(Math.min(1 - 1e-12, Math.max(1e-12, uS2[i]))) : sampleStandardNormal(rng);
    const zR = uR ? normalInvCdf(Math.min(1 - 1e-12, Math.max(1e-12, uR[i]))) : sampleStandardNormal(rng);

    const vF = Math.max(0.4, 1 + zV * params.vCov);
    const cpiF = Math.max(0.5, 1 + zC * params.cpiCov);
    const s2F = Math.max(0.55, 1 + zS2 * params.s2Cov);
    const rF = Math.max(0.45, params.rMeanFactor + zR * params.rCov);

    // A solicitação S cresce quadraticamente com velocidade e S2
    const S = params.baseDemandAtV0 * vF * vF * s2F * s2F * cpiF;
    const R = params.baseResistance * rF;
    const g = R - S;

    vSamples[i] = vF;
    cpiSamples[i] = cpiF;
    s2Samples[i] = s2F;
    rSamples[i] = R;
    sSamples[i] = S;
    gSamples[i] = g;
    gSum += g;
    if (g <= 0) fails++;
    if (i < 50) checksum += g * (i + 1) * 1e-3;
  }

  const pf = fails / N;
  const standardError = Math.sqrt((pf * (1 - pf)) / N);
  const ci95Low = Math.max(0, pf - 1.96 * standardError);
  const ci95High = Math.min(1, pf + 1.96 * standardError);
  const beta = pf <= 0 ? 5.0 : pf >= 1 ? -5.0 : -normalInvCdf(pf);

  const gMean = gSum / N;
  let gVar = 0;
  for (let i = 0; i < N; i++) gVar += (gSamples[i] - gMean) ** 2;
  const gStd = Math.sqrt(gVar / Math.max(1, N - 1));

  // Sensibilidade REAL por correlação linear de Pearson com g(X) (normalizada para R²)
  const pearson = (x: Float64Array, y: Float64Array, yMean: number, yStd: number): number => {
    if (yStd === 0) return 0;
    let xMean = 0;
    for (let i = 0; i < N; i++) xMean += x[i];
    xMean /= N;
    let num = 0;
    let xVar = 0;
    for (let i = 0; i < N; i++) {
      const dx = x[i] - xMean;
      num += dx * (y[i] - yMean);
      xVar += dx * dx;
    }
    const xStd = Math.sqrt(xVar / N);
    return xStd === 0 ? 0 : num / (N * xStd * yStd);
  };

  const rawSens = [
    { parameter: 'Velocidade do vento (V)', corr: pearson(vSamples, gSamples, gMean, gStd) },
    { parameter: 'Fator rugosidade (S2)', corr: pearson(s2Samples, gSamples, gMean, gStd) },
    { parameter: 'Coef. pressão interna (Cpi)', corr: pearson(cpiSamples, gSamples, gMean, gStd) },
    { parameter: 'Resistência estrutural (R)', corr: pearson(rSamples, gSamples, gMean, gStd) },
  ];
  const sumR2 = rawSens.reduce((s, r) => s + r.corr * r.corr, 0) || 1;
  const sensitivity = rawSens
    .map((r) => ({
      parameter: r.parameter,
      corr: Number(r.corr.toFixed(3)),
      r2ContributionPct: Number((((r.corr * r.corr) / sumR2) * 100).toFixed(1)),
    }))
    .sort((a, b) => b.r2ContributionPct - a.r2ContributionPct);

  // Histograma comparativo R vs S (18 classes)
  let minVal = Infinity;
  let maxVal = -Infinity;
  for (let i = 0; i < N; i++) {
    if (rSamples[i] < minVal) minVal = rSamples[i];
    if (sSamples[i] < minVal) minVal = sSamples[i];
    if (rSamples[i] > maxVal) maxVal = rSamples[i];
    if (sSamples[i] > maxVal) maxVal = sSamples[i];
  }
  const bins = 18;
  const width = (maxVal - minVal) / bins || 1;
  const rHist = new Array<number>(bins).fill(0);
  const sHist = new Array<number>(bins).fill(0);
  for (let i = 0; i < N; i++) {
    const rb = Math.min(bins - 1, Math.max(0, Math.floor((rSamples[i] - minVal) / width)));
    const sb = Math.min(bins - 1, Math.max(0, Math.floor((sSamples[i] - minVal) / width)));
    rHist[rb]++;
    sHist[sb]++;
  }
  const histogram = Array.from({ length: bins }, (_, idx) => ({
    bin: (minVal + (idx + 0.5) * width).toFixed(2),
    resistCount: Number(((rHist[idx] / N) * 100).toFixed(2)),
    loadCount: Number(((sHist[idx] / N) * 100).toFixed(2)),
  }));

  return {
    summary: {
      seed: params.seed,
      iterations: N,
      method,
      pf,
      standardError,
      ci95Low,
      ci95High,
      beta: Number(beta.toFixed(3)),
      gMean: Number(gMean.toFixed(4)),
      gStd: Number(gStd.toFixed(4)),
      checksum: Number(checksum.toFixed(6)),
    },
    sensitivity,
    histogram,
  };
}
