import { Property } from '../../types/sygma';
import { StructuralSection, resolveSectionByName } from './sectionLibrary';

export const STRUCT_MATRIX_ID = 'SYGMA-V2-DSM-2D';
export const STRUCT_MATRIX_VERSION = '2.0.0-B';

/**
 * ==== BENCHMARKS ANALÍTICOS INDEPENDENTES (MATRIZ DE VALIDAÇÃO EST-*) ====
 */
export function simplySupportedBeamUDL(wNm: number, lengthM: number, EPa: number, IM4: number) {
  const mMaxNm = (wNm * lengthM * lengthM) / 8;
  const deltaMaxM = (5 * wNm * Math.pow(lengthM, 4)) / (384 * EPa * IM4);
  return { mMaxNm, deltaMaxMm: deltaMaxM * 1000 };
}

export function cantileverBeamTipLoad(pN: number, lengthM: number, EPa: number, IM4: number) {
  const mBaseNm = pN * lengthM;
  const deltaTipM = (pN * Math.pow(lengthM, 3)) / (3 * EPa * IM4);
  return { mBaseNm, deltaTipMm: deltaTipM * 1000 };
}

export function axialNormalStressMPa(forceN: number, areaM2: number): number {
  if (areaM2 <= 0) throw new Error('Área deve ser > 0 m².');
  return forceN / areaM2 / 1e6;
}

export function eulerCriticalLoadN(EPa: number, IM4: number, lengthM: number, K = 1.0): number {
  if (lengthM <= 0 || K <= 0) throw new Error('Comprimento efetivo KL deve ser > 0 m.');
  return (Math.PI * Math.PI * EPa * IM4) / Math.pow(K * lengthM, 2);
}

/**
 * ==== SOLVER MATRICIAL DE RIGIDEZ DIRETA — PÓRTICO PLANO 2D (3 GDL/nó: u, v, θ) ====
 */
export interface FrameNode2D {
  id: number;
  x: number; // m
  y: number; // m
  fixU: boolean;
  fixV: boolean;
  fixRz: boolean;
  fxN?: number;
  fyN?: number;
  mzNm?: number;
}

export interface FrameElement2D {
  id: number;
  nodeI: number;
  nodeJ: number;
  E_Pa: number;
  A_m2: number;
  I_m4: number;
  label?: string;
}

export interface FrameElementResult2D {
  id: number;
  label: string;
  lengthM: number;
  N_i_N: number;
  V_i_N: number;
  M_i_Nm: number;
  N_j_N: number;
  V_j_N: number;
  M_j_Nm: number;
}

export interface FrameSolveResult2D {
  converged: boolean;
  nNodes: number;
  nElements: number;
  nFreeDof: number;
  displacements: Array<{ nodeId: number; u_mm: number; v_mm: number; rz_mrad: number }>;
  reactions: Array<{ nodeId: number; rx_N: number; ry_N: number; mz_Nm: number }>;
  elements: FrameElementResult2D[];
  maxDispMm: number;
  equilibriumCheck: {
    sumFxN: number;
    sumFyN: number;
    sumMzNm: number;
    approved: boolean;
  };
  error?: string;
}

/** Eliminação gaussiana com pivotamento parcial para sistema linear A·x = b */
function solveLinearSystem(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxVal = Math.abs(M[col][col]);
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(M[r][col]) > maxVal) {
        maxVal = Math.abs(M[r][col]);
        pivotRow = r;
      }
    }
    if (maxVal < 1e-14) {
      throw new Error('Matriz de rigidez singular ou mecanismo instável detectado.');
    }
    if (pivotRow !== col) {
      const tmp = M[col];
      M[col] = M[pivotRow];
      M[pivotRow] = tmp;
    }
    const pivot = M[col][col];
    for (let r = col + 1; r < n; r++) {
      const factor = M[r][col] / pivot;
      for (let c = col; c <= n; c++) {
        M[r][c] -= factor * M[col][c];
      }
    }
  }

  const x = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let sum = M[i][n];
    for (let j = i + 1; j < n; j++) {
      sum -= M[i][j] * x[j];
    }
    x[i] = sum / M[i][i];
  }
  return x;
}

function localFrameStiffness(E: number, A: number, I: number, L: number): number[][] {
  const eaL = (E * A) / L;
  const ei = E * I;
  const c1 = (12 * ei) / (L * L * L);
  const c2 = (6 * ei) / (L * L);
  const c3 = (4 * ei) / L;
  const c4 = (2 * ei) / L;
  return [
    [eaL, 0, 0, -eaL, 0, 0],
    [0, c1, c2, 0, -c1, c2],
    [0, c2, c3, 0, -c2, c4],
    [-eaL, 0, 0, eaL, 0, 0],
    [0, -c1, -c2, 0, c1, -c2],
    [0, c2, c4, 0, -c2, c3],
  ];
}

function transMatrix(c: number, s: number): number[][] {
  return [
    [c, s, 0, 0, 0, 0],
    [-s, c, 0, 0, 0, 0],
    [0, 0, 1, 0, 0, 0],
    [0, 0, 0, c, s, 0],
    [0, 0, 0, -s, c, 0],
    [0, 0, 0, 0, 0, 1],
  ];
}

function matMul(A: number[][], B: number[][]): number[][] {
  const m = A.length;
  const n = B[0].length;
  const p = B.length;
  const out = Array.from({ length: m }, () => new Array<number>(n).fill(0));
  for (let i = 0; i < m; i++) {
    for (let k = 0; k < p; k++) {
      const aik = A[i][k];
      if (aik === 0) continue;
      for (let j = 0; j < n; j++) {
        out[i][j] += aik * B[k][j];
      }
    }
  }
  return out;
}

function transpose(A: number[][]): number[][] {
  return A[0].map((_, j) => A.map((row) => row[j]));
}

export function solvePlaneFrame2D(
  nodes: FrameNode2D[],
  elements: FrameElement2D[]
): FrameSolveResult2D {
  try {
    const nodeIndex = new Map<number, number>();
    nodes.forEach((n, idx) => nodeIndex.set(n.id, idx));
    const nDof = nodes.length * 3;
    const K = Array.from({ length: nDof }, () => new Array<number>(nDof).fill(0));
    const F = new Array<number>(nDof).fill(0);
    const fixed = new Array<boolean>(nDof).fill(false);

    nodes.forEach((n, idx) => {
      const b = idx * 3;
      F[b] = n.fxN ?? 0;
      F[b + 1] = n.fyN ?? 0;
      F[b + 2] = n.mzNm ?? 0;
      fixed[b] = n.fixU;
      fixed[b + 1] = n.fixV;
      fixed[b + 2] = n.fixRz;
    });

    const elemCache = elements.map((el) => {
      const ni = nodes[nodeIndex.get(el.nodeI)!];
      const nj = nodes[nodeIndex.get(el.nodeJ)!];
      const dx = nj.x - ni.x;
      const dy = nj.y - ni.y;
      const L = Math.hypot(dx, dy);
      if (L <= 1e-9) throw new Error(`Elemento ${el.id} com comprimento nulo.`);
      const c = dx / L;
      const s = dy / L;
      const kLocal = localFrameStiffness(el.E_Pa, el.A_m2, el.I_m4, L);
      const T = transMatrix(c, s);
      const TT = transpose(T);
      const kGlobal = matMul(TT, matMul(kLocal, T));
      const idxI = nodeIndex.get(el.nodeI)! * 3;
      const idxJ = nodeIndex.get(el.nodeJ)! * 3;
      const map = [idxI, idxI + 1, idxI + 2, idxJ, idxJ + 1, idxJ + 2];
      for (let i = 0; i < 6; i++) {
        for (let j = 0; j < 6; j++) {
          K[map[i]][map[j]] += kGlobal[i][j];
        }
      }
      return { el, L, kLocal, T, map };
    });

    const freeDofs: number[] = [];
    for (let i = 0; i < nDof; i++) if (!fixed[i]) freeDofs.push(i);
    if (freeDofs.length === 0) throw new Error('Nenhum grau de liberdade livre.');

    const Kff = freeDofs.map((ri) => freeDofs.map((ci) => K[ri][ci]));
    const Ff = freeDofs.map((ri) => F[ri]);
    const uf = solveLinearSystem(Kff, Ff);

    const u = new Array<number>(nDof).fill(0);
    freeDofs.forEach((dof, idx) => {
      u[dof] = uf[idx];
    });

    // Reações globais: R = K * u - F
    const R = new Array<number>(nDof).fill(0);
    for (let i = 0; i < nDof; i++) {
      let ku = 0;
      for (let j = 0; j < nDof; j++) ku += K[i][j] * u[j];
      R[i] = ku - F[i];
    }

    const displacements = nodes.map((n, idx) => ({
      nodeId: n.id,
      u_mm: u[idx * 3] * 1000,
      v_mm: u[idx * 3 + 1] * 1000,
      rz_mrad: u[idx * 3 + 2] * 1000,
    }));

    const maxDispMm = Math.max(0, ...displacements.map((d) => Math.hypot(d.u_mm, d.v_mm)));

    const reactions = nodes
      .filter((n) => n.fixU || n.fixV || n.fixRz)
      .map((n) => {
        const idx = nodeIndex.get(n.id)!;
        return {
          nodeId: n.id,
          rx_N: R[idx * 3],
          ry_N: R[idx * 3 + 1],
          mz_Nm: R[idx * 3 + 2],
        };
      });

    // Esforços internos nos extremos locais f_local = kLocal * T * u_elem
    const elementResults: FrameElementResult2D[] = elemCache.map(({ el, L, kLocal, T, map }) => {
      const uElem = map.map((d) => u[d]);
      const uLocal = T.map((row) => row.reduce((sum, val, k) => sum + val * uElem[k], 0));
      const fLocal = kLocal.map((row) => row.reduce((sum, val, k) => sum + val * uLocal[k], 0));
      return {
        id: el.id,
        label: el.label ?? `Barra ${el.id}`,
        lengthM: L,
        N_i_N: fLocal[0],
        V_i_N: fLocal[1],
        M_i_Nm: fLocal[2],
        N_j_N: fLocal[3],
        V_j_N: fLocal[4],
        M_j_Nm: fLocal[5],
      };
    });

    // Verificação independente de equilíbrio global (ΣFx, ΣFy, ΣMz em relação à origem (0,0))
    let sumFxN = 0;
    let sumFyN = 0;
    let sumMzNm = 0;
    nodes.forEach((n, idx) => {
      const fx = (n.fxN ?? 0) + (n.fixU ? R[idx * 3] : 0);
      const fy = (n.fyN ?? 0) + (n.fixV ? R[idx * 3 + 1] : 0);
      const mz = (n.mzNm ?? 0) + (n.fixRz ? R[idx * 3 + 2] : 0);
      sumFxN += fx;
      sumFyN += fy;
      sumMzNm += mz + n.x * fy - n.y * fx;
    });

    const scaleF = Math.max(1, ...nodes.map((n) => Math.hypot(n.fxN ?? 0, n.fyN ?? 0)));
    const approved = Math.abs(sumFxN) <= scaleF * 1e-6 && Math.abs(sumFyN) <= scaleF * 1e-6 && Math.abs(sumMzNm) <= scaleF * 1e-5;

    return {
      converged: true,
      nNodes: nodes.length,
      nElements: elements.length,
      nFreeDof: freeDofs.length,
      displacements,
      reactions,
      elements: elementResults,
      maxDispMm,
      equilibriumCheck: { sumFxN, sumFyN, sumMzNm, approved },
    };
  } catch (err) {
    return {
      converged: false,
      nNodes: nodes.length,
      nElements: elements.length,
      nFreeDof: 0,
      displacements: [],
      reactions: [],
      elements: [],
      maxDispMm: 0,
      equilibriumCheck: { sumFxN: NaN, sumFyN: NaN, sumMzNm: NaN, approved: false },
      error: err instanceof Error ? err.message : 'Erro desconhecido no solver matricial.',
    };
  }
}

/**
 * Monta e resolve o pórtico principal 2D real do imóvel ativo (5 nós, 4 barras)
 * usando propriedades geométricas reais do banco de seções.
 */
export function solvePropertyPortalFrame(
  property: Property,
  qPa: number,
  cpi: number,
  fixedBase = true
): {
  result: FrameSolveResult2D;
  pilarSection: StructuralSection;
  vigaSection: StructuralSection;
  pilarExact: boolean;
  vigaExact: boolean;
  lateralLoadN: number;
  upliftLoadN: number;
} {
  const est = property.estrutura;
  const matType =
    est.materialPrincipal.tipo === 'concreto'
      ? 'concreto'
      : est.materialPrincipal.tipo === 'madeira'
      ? 'madeira'
      : 'aco';

  const pilRes = resolveSectionByName(est.perfilPilar, matType);
  const vigRes = resolveSectionByName(est.perfilViga, matType);

  const E = est.materialPrincipal.moduloElasticidadeGPa * 1e9; // Pa
  const H = est.alturaPilaresM;
  const W = est.larguraM;
  const ridgeRise =
    est.tipoCobertura === 'uma_agua'
      ? W * Math.tan((est.inclinacaoGraus * Math.PI) / 180)
      : (W / 2) * Math.tan((est.inclinacaoGraus * Math.PI) / 180);

  const baySpacingM = est.comprimentoM / Math.max(1, est.numeroPorticos - 1);
  const gammaF = property.vento.fatorSegurancaCombinacao;
  // Cargas nodais equivalentes em regime preliminar para pórtico típico
  const lateralLoadN = qPa * (0.7 - -0.4) * (H / 2) * baySpacingM * gammaF;
  const upliftLoadN = Math.max(0, qPa * Math.abs(-0.75 - cpi) * (W / 2) * baySpacingM * gammaF);

  const nodes: FrameNode2D[] = [
    { id: 1, x: 0, y: 0, fixU: true, fixV: true, fixRz: fixedBase },
    { id: 2, x: 0, y: H, fixU: false, fixV: false, fixRz: false, fxN: lateralLoadN * 0.72, fyN: upliftLoadN * 0.4 },
    { id: 3, x: W / 2, y: H + ridgeRise, fixU: false, fixV: false, fixRz: false, fyN: upliftLoadN * 0.6 },
    { id: 4, x: W, y: H, fixU: false, fixV: false, fixRz: false, fxN: lateralLoadN * 0.28, fyN: upliftLoadN * 0.4 },
    { id: 5, x: W, y: 0, fixU: true, fixV: true, fixRz: fixedBase },
  ];

  const elements: FrameElement2D[] = [
    { id: 1, nodeI: 1, nodeJ: 2, E_Pa: E, A_m2: pilRes.section.A_m2, I_m4: pilRes.section.Ix_m4, label: 'Pilar Barlavento' },
    { id: 2, nodeI: 2, nodeJ: 3, E_Pa: E, A_m2: vigRes.section.A_m2, I_m4: vigRes.section.Ix_m4, label: 'Viga Água 1' },
    { id: 3, nodeI: 3, nodeJ: 4, E_Pa: E, A_m2: vigRes.section.A_m2, I_m4: vigRes.section.Ix_m4, label: 'Viga Água 2' },
    { id: 4, nodeI: 5, nodeJ: 4, E_Pa: E, A_m2: pilRes.section.A_m2, I_m4: pilRes.section.Ix_m4, label: 'Pilar Sotavento' },
  ];

  return {
    result: solvePlaneFrame2D(nodes, elements),
    pilarSection: pilRes.section,
    vigaSection: vigRes.section,
    pilarExact: pilRes.matchedExact,
    vigaExact: vigRes.matchedExact,
    lateralLoadN,
    upliftLoadN,
  };
}

/**
 * Classificação separada de estabilidade e fundações (evita mascarar falta de dados geotécnicos).
 */
export interface FoundationVerificationStatus {
  estruturalStatus: 'preliminar_ok' | 'atencao' | 'nao_conforme';
  geotecnicoStatus: 'dados_insuficientes';
  equilibrioStatus: 'aprovado' | 'reprovado';
  resumo: string;
}

export function evaluateFoundationSeparation(
  fsTombamento: number,
  fsDeslizamento: number,
  equilibriumApproved: boolean
): FoundationVerificationStatus {
  const estruturalStatus =
    fsTombamento >= 1.5 && fsDeslizamento >= 1.5
      ? 'preliminar_ok'
      : fsTombamento >= 1.15
      ? 'atencao'
      : 'nao_conforme';
  return {
    estruturalStatus,
    geotecnicoStatus: 'dados_insuficientes',
    equilibrioStatus: equilibriumApproved ? 'aprovado' : 'reprovado',
    resumo:
      'Capacidade de carga do solo, recalque, tensão de contato e atrito real não verificados (parâmetros geotécnicos/SPT não cadastrados — ABNT NBR 6122).',
  };
}
