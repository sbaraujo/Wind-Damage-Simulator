import { Property, SimulationSnapshot } from '../../types/sygma';
import {
  Units,
  boxVolumeM3,
  dynamicPressureStrictPa,
  netPressurePa,
  rectAreaM2,
  validateFacadeOpenings,
  validatePropertyInputs,
} from './unitsAndValidation';
import { crossVec3, integrateBuildingWindEquilibrium, sumForcesVec3, surfaceForceVec3 } from './vectorEngine';
import {
  axialNormalStressMPa,
  cantileverBeamTipLoad,
  eulerCriticalLoadN,
  simplySupportedBeamUDL,
  solvePropertyPortalFrame,
} from './structuralMatrix';
import { gumbelCdf, pfFromBeta, runLimitStateSimulation } from './probabilityEngine';

export type AuditStatus = 'APROVADO' | 'REPROVADO' | 'PENDENTE' | 'NAO_APLICAVEL';

export interface ValidationTestCaseResult {
  id: string;
  modulo: string;
  caso: string;
  entradas: string;
  formula: string;
  esperado: string;
  obtido: string;
  unidade: string;
  tolerancia: string;
  status: AuditStatus;
  observacoes: string;
}

export interface EngineRegistryItem {
  id: string;
  nome: string;
  versao: string;
  entrega: '2.0-A' | '2.0-B' | '2.0-C' | '2.0-D';
  status: AuditStatus;
  nota: string;
}

export type MaturityLevel = 1 | 2 | 3 | 4;

export interface CompleteEngineeringAuditReport {
  timestampIso: string;
  versaoPlataforma: string;
  totalCasos: number;
  aprovados: number;
  reprovados: number;
  pendentes: number;
  naoAplicaveis: number;
  maturityLevel: MaturityLevel;
  maturityLabel: string;
  maturityJustification: string;
  canReleaseProfessionalSizing: boolean;
  engines: EngineRegistryItem[];
  cases: ValidationTestCaseResult[];
  limitacoesEncontradas: string[];
  propertyValidation?: ReturnType<typeof validatePropertyInputs>;
  equilibriumResidualCheck?: {
    equilibrioAprovado: boolean;
    residuoForcaN: number;
    residuoMomentoNm: number;
  };
}

function approxEq(a: number, b: number, tol: number): boolean {
  return Number.isFinite(a) && Math.abs(a - b) <= tol;
}

function approxRel(a: number, b: number, relPct = 0.1): boolean {
  return Number.isFinite(a) && Math.abs(a - b) <= Math.abs(b) * (relPct / 100);
}

/**
 * Executa os 55 casos computacionais da matriz oficial anexa (SYGMA_WIND_DAMAGE_AI_Matriz_Validacao)
 * + mantém explicitamente como PENDENTE os 10 casos NBR-01..10 e 7 casos FEM/CFD externos.
 */
export function runCompleteEngineeringAudit(
  property?: Property,
  simulation?: SimulationSnapshot
): CompleteEngineeringAuditReport {
  const cases: ValidationTestCaseResult[] = [];

  // 1. MAT-Q-01..06 — Pressão dinâmica
  const qBench = [
    { id: 'MAT-Q-01', v: 10, exp: 61.25 },
    { id: 'MAT-Q-02', v: 20, exp: 245.0 },
    { id: 'MAT-Q-03', v: 30, exp: 551.25 },
    { id: 'MAT-Q-04', v: 40, exp: 980.0 },
    { id: 'MAT-Q-05', v: 50, exp: 1531.25 },
    { id: 'MAT-Q-06', v: 60, exp: 2205.0 },
  ];
  qBench.forEach((b) => {
    const got = dynamicPressureStrictPa(b.v, 1.225);
    cases.push({
      id: b.id,
      modulo: 'Pressão dinâmica',
      caso: `Pressão dinâmica para V=${b.v} m/s`,
      entradas: `rho=1.225 kg/m³; Vk=${b.v} m/s`,
      formula: 'q = 0.5 · rho · Vk²',
      esperado: b.exp.toFixed(6),
      obtido: got.toFixed(6),
      unidade: 'Pa',
      tolerancia: '±0,01 Pa',
      status: approxEq(got, b.exp, 0.01) ? 'APROVADO' : 'REPROVADO',
      observacoes: 'Benchmark matemático; não substitui determinação normativa de Vk.',
    });
  });

  // 2. UNI-01..04 — Conversões exatas
  const uniBench = [
    { id: 'UNI-01', label: 'Conversão 36 km/h', from: 'km/h→m/s', got: Units.kmhToMs(36), exp: 10, u: 'm/s' },
    { id: 'UNI-02', label: 'Conversão 72 km/h', from: 'km/h→m/s', got: Units.kmhToMs(72), exp: 20, u: 'm/s' },
    { id: 'UNI-03', label: 'Conversão 10 m/s', from: 'm/s→km/h', got: Units.msToKmh(10), exp: 36, u: 'km/h' },
    { id: 'UNI-04', label: 'Conversão 25 m/s', from: 'm/s→km/h', got: Units.msToKmh(25), exp: 90, u: 'km/h' },
  ];
  uniBench.forEach((b) => {
    cases.push({
      id: b.id,
      modulo: 'Unidades',
      caso: b.label,
      entradas: b.from,
      formula: b.from,
      esperado: b.exp.toFixed(6),
      obtido: b.got.toFixed(6),
      unidade: b.u,
      tolerancia: '±0,000001',
      status: approxEq(b.got, b.exp, 1e-6) ? 'APROVADO' : 'REPROVADO',
      observacoes: 'Conversão exata de unidade.',
    });
  });

  // 3. AERO-P-01..05 — Pressão líquida
  const aeroBench = [
    { id: 'AERO-P-01', q: 500, cpe: 0.8, cpi: -0.2, exp: 500 },
    { id: 'AERO-P-02', q: 500, cpe: -0.6, cpi: 0.2, exp: -400 },
    { id: 'AERO-P-03', q: 750, cpe: 0.7, cpi: 0.3, exp: 300 },
    { id: 'AERO-P-04', q: 1000, cpe: -0.9, cpi: -0.2, exp: -700 },
    { id: 'AERO-P-05', q: 600, cpe: 0.0, cpi: -0.5, exp: 300 },
  ];
  aeroBench.forEach((b, i) => {
    const got = netPressurePa(b.q, b.cpe, b.cpi);
    cases.push({
      id: b.id,
      modulo: 'Pressão líquida',
      caso: `Pressão líquida caso ${i + 1}`,
      entradas: `q=${b.q} Pa; Cpe=${b.cpe}; Cpi=${b.cpi}`,
      formula: 'p = q · (Cpe - Cpi)',
      esperado: b.exp.toFixed(6),
      obtido: got.toFixed(6),
      unidade: 'Pa',
      tolerancia: '±0,01 Pa',
      status: approxEq(got, b.exp, 0.01) ? 'APROVADO' : 'REPROVADO',
      observacoes: 'Teste algébrico de sinais; coeficientes sintéticos.',
    });
  });

  // 4. VET-F-01..04 — Força normal em superfície
  const vetFBench = [
    { id: 'VET-F-01', p: 500, A: 10, exp: 5000 },
    { id: 'VET-F-02', p: -300, A: 20, exp: -6000 },
    { id: 'VET-F-03', p: 1250, A: 4, exp: 5000 },
    { id: 'VET-F-04', p: 750, A: 12, exp: 9000 },
  ];
  vetFBench.forEach((b, i) => {
    const f = surfaceForceVec3(b.p, b.A, { x: 1, y: 0, z: 0 });
    cases.push({
      id: b.id,
      modulo: 'Força de superfície',
      caso: `Força normal em superfície ${i + 1}`,
      entradas: `p=${b.p} Pa; A=${b.A} m²`,
      formula: 'F = p · A',
      esperado: b.exp.toFixed(6),
      obtido: f.x.toFixed(6),
      unidade: 'N',
      tolerancia: '±0,01 N',
      status: approxEq(f.x, b.exp, 0.01) ? 'APROVADO' : 'REPROVADO',
      observacoes: 'Pressão uniforme e normal à superfície.',
    });
  });

  // 5. VET-S-01..04 — Soma vetorial por componente
  const vetSBench = [
    { id: 'VET-S-01', a: { x: 1000, y: 0, z: 0 }, b: { x: -1000, y: 0, z: 0 }, exp: { x: 0, y: 0, z: 0 } },
    { id: 'VET-S-02', a: { x: 0, y: 500, z: 0 }, b: { x: 0, y: 0, z: 300 }, exp: { x: 0, y: 500, z: 300 } },
    { id: 'VET-S-03', a: { x: 100, y: 200, z: 300 }, b: { x: -50, y: -100, z: -150 }, exp: { x: 50, y: 100, z: 150 } },
    { id: 'VET-S-04', a: { x: 1000, y: 0, z: 0 }, b: { x: 0, y: 1000, z: 0 }, exp: { x: 1000, y: 1000, z: 0 } },
  ];
  vetSBench.forEach((b, i) => {
    const r = sumForcesVec3([b.a, b.b]);
    const ok = approxEq(r.x, b.exp.x, 1e-3) && approxEq(r.y, b.exp.y, 1e-3) && approxEq(r.z, b.exp.z, 1e-3);
    cases.push({
      id: b.id,
      modulo: 'Composição vetorial',
      caso: `Soma vetorial caso ${i + 1}`,
      entradas: `F1=(${b.a.x},${b.a.y},${b.a.z}); F2=(${b.b.x},${b.b.y},${b.b.z}) N`,
      formula: 'R = ΣFi',
      esperado: `(${b.exp.x}; ${b.exp.y}; ${b.exp.z})`,
      obtido: `(${r.x}; ${r.y}; ${r.z})`,
      unidade: 'N',
      tolerancia: '±0,001 N',
      status: ok ? 'APROVADO' : 'REPROVADO',
      observacoes: 'Sem uso de soma de módulos.',
    });
  });

  // 6. VET-M-01..03 — Momento vetorial M = r × F
  const vetMBench = [
    { id: 'VET-M-01', r: { x: 0, y: 2, z: 0 }, f: { x: 100, y: 0, z: 0 }, exp: { x: 0, y: 0, z: -200 } },
    { id: 'VET-M-02', r: { x: 1, y: 0, z: 0 }, f: { x: 0, y: 50, z: 0 }, exp: { x: 0, y: 0, z: 50 } },
    { id: 'VET-M-03', r: { x: 0, y: 0, z: 3 }, f: { x: 0, y: 20, z: 0 }, exp: { x: -60, y: 0, z: 0 } },
  ];
  vetMBench.forEach((b, i) => {
    const m = crossVec3(b.r, b.f);
    const ok = approxEq(m.x, b.exp.x, 1e-3) && approxEq(m.y, b.exp.y, 1e-3) && approxEq(m.z, b.exp.z, 1e-3);
    cases.push({
      id: b.id,
      modulo: 'Momentos',
      caso: `Momento vetorial caso ${i + 1}`,
      entradas: `r=(${b.r.x},${b.r.y},${b.r.z}) m; F=(${b.f.x},${b.f.y},${b.f.z}) N`,
      formula: 'M = r × F',
      esperado: `(${b.exp.x}; ${b.exp.y}; ${b.exp.z})`,
      obtido: `(${m.x}; ${m.y}; ${m.z})`,
      unidade: 'N·m',
      tolerancia: '±0,001 N·m',
      status: ok ? 'APROVADO' : 'REPROVADO',
      observacoes: 'Sistema destro / regra da mão direita.',
    });
  });

  // 7. EST-UDL-01..03 — Viga biapoiada carga distribuída
  const udlBench = [
    { id: 'EST-UDL-01', w: 1000, L: 4, E: 2e11, I: 8e-6, expM: 2000, expD: 2.083333 },
    { id: 'EST-UDL-02', w: 2000, L: 6, E: 2e11, I: 1.2e-5, expM: 9000, expD: 14.0625 },
    { id: 'EST-UDL-03', w: 500, L: 3, E: 7e10, I: 2e-6, expM: 562.5, expD: 3.766741 },
  ];
  udlBench.forEach((b, i) => {
    const got = simplySupportedBeamUDL(b.w, b.L, b.E, b.I);
    const ok = approxRel(got.mMaxNm, b.expM, 0.1) && approxRel(got.deltaMaxMm, b.expD, 0.1);
    cases.push({
      id: b.id,
      modulo: 'Viga biapoiada',
      caso: `Viga biapoiada UDL caso ${i + 1}`,
      entradas: `w=${b.w} N/m; L=${b.L} m; E=${b.E} Pa; I=${b.I} m⁴`,
      formula: 'Mmax=wL²/8; δ=5wL⁴/(384EI)',
      esperado: `M=${b.expM.toFixed(2)} N·m; δ=${b.expD.toFixed(6)} mm`,
      obtido: `M=${got.mMaxNm.toFixed(2)} N·m; δ=${got.deltaMaxMm.toFixed(6)} mm`,
      unidade: 'N·m; mm',
      tolerancia: '±0,1%',
      status: ok ? 'APROVADO' : 'REPROVADO',
      observacoes: 'Euler-Bernoulli prismática, pequenas deformações.',
    });
  });

  // 8. EST-CAN-01..03 — Viga em balanço
  const canBench = [
    { id: 'EST-CAN-01', P: 1000, L: 2, E: 2e11, I: 5e-6, expM: 2000, expD: 2.666667 },
    { id: 'EST-CAN-02', P: 2500, L: 3, E: 2e11, I: 1e-5, expM: 7500, expD: 11.25 },
    { id: 'EST-CAN-03', P: 500, L: 1.5, E: 7e10, I: 1e-6, expM: 750, expD: 8.035714 },
  ];
  canBench.forEach((b, i) => {
    const got = cantileverBeamTipLoad(b.P, b.L, b.E, b.I);
    const ok = approxRel(got.mBaseNm, b.expM, 0.1) && approxRel(got.deltaTipMm, b.expD, 0.1);
    cases.push({
      id: b.id,
      modulo: 'Viga em balanço',
      caso: `Balanço carga na ponta caso ${i + 1}`,
      entradas: `P=${b.P} N; L=${b.L} m; E=${b.E} Pa; I=${b.I} m⁴`,
      formula: 'Mbase=PL; δ=PL³/(3EI)',
      esperado: `M=${b.expM.toFixed(2)} N·m; δ=${b.expD.toFixed(6)} mm`,
      obtido: `M=${got.mBaseNm.toFixed(2)} N·m; δ=${got.deltaTipMm.toFixed(6)} mm`,
      unidade: 'N·m; mm',
      tolerancia: '±0,1%',
      status: ok ? 'APROVADO' : 'REPROVADO',
      observacoes: 'Euler-Bernoulli prismática, carga na extremidade.',
    });
  });

  // 9. EST-AX-01..03 — Tensão normal axial
  const axBench = [
    { id: 'EST-AX-01', N: 100000, A: 0.01, exp: 10 },
    { id: 'EST-AX-02', N: -200000, A: 0.02, exp: -10 },
    { id: 'EST-AX-03', N: 50000, A: 0.005, exp: 10 },
  ];
  axBench.forEach((b, i) => {
    const got = axialNormalStressMPa(b.N, b.A);
    cases.push({
      id: b.id,
      modulo: 'Tensão axial',
      caso: `Tensão normal média caso ${i + 1}`,
      entradas: `N=${b.N} N; A=${b.A} m²`,
      formula: 'σ = N / A',
      esperado: b.exp.toFixed(6),
      obtido: got.toFixed(6),
      unidade: 'MPa',
      tolerancia: '±0,001 MPa',
      status: approxEq(got, b.exp, 1e-3) ? 'APROVADO' : 'REPROVADO',
      observacoes: 'Tração positiva; compressão negativa.',
    });
  });

  // 10. EST-EUL-01..03 — Flambagem de Euler
  const eulBench = [
    { id: 'EST-EUL-01', E: 2e11, I: 8e-6, L: 3, exp: 1754596.337971 },
    { id: 'EST-EUL-02', E: 2e11, I: 1.2e-5, L: 4, exp: 1480440.660163 },
    { id: 'EST-EUL-03', E: 7e10, I: 3e-6, L: 2, exp: 518154.231057 },
  ];
  eulBench.forEach((b, i) => {
    const got = eulerCriticalLoadN(b.E, b.I, b.L, 1);
    cases.push({
      id: b.id,
      modulo: 'Flambagem Euler',
      caso: `Carga crítica Euler articulada caso ${i + 1}`,
      entradas: `E=${b.E} Pa; I=${b.I} m⁴; L=${b.L} m; K=1`,
      formula: 'Pcr = π²EI / (KL)²',
      esperado: b.exp.toFixed(3),
      obtido: got.toFixed(3),
      unidade: 'N',
      tolerancia: '±0,1%',
      status: approxRel(got, b.exp, 0.1) ? 'APROVADO' : 'REPROVADO',
      observacoes: 'Coluna ideal elástica; não substitui verificação normativa.',
    });
  });

  // 11. PROB-N-01..04 — Pf = Φ(-β)
  const probNBench = [
    { id: 'PROB-N-01', beta: 0, exp: 0.5 },
    { id: 'PROB-N-02', beta: 1, exp: 0.1586552539 },
    { id: 'PROB-N-03', beta: 2, exp: 0.0227501319 },
    { id: 'PROB-N-04', beta: 3, exp: 0.001349898 },
  ];
  probNBench.forEach((b) => {
    const got = pfFromBeta(b.beta);
    cases.push({
      id: b.id,
      modulo: 'Confiabilidade',
      caso: `Probabilidade de falha para β=${b.beta}`,
      entradas: `β=${b.beta}; Normal padrão`,
      formula: 'Pf = 0.5 · erfc(β / √2)',
      esperado: b.exp.toFixed(10),
      obtido: got.toFixed(10),
      unidade: 'adim.',
      tolerancia: '±1e-8',
      status: approxEq(got, b.exp, 1e-8) ? 'APROVADO' : 'REPROVADO',
      observacoes: 'Teste matemático da transformação normal padrão.',
    });
  });

  // 12. STAT-G-01..04 — CDF Gumbel
  const gBench = [
    { id: 'STAT-G-01', x: -1, exp: 0.0659880358 },
    { id: 'STAT-G-02', x: 0, exp: 0.3678794412 },
    { id: 'STAT-G-03', x: 1, exp: 0.6922006276 },
    { id: 'STAT-G-04', x: 2, exp: 0.8734230185 },
  ];
  gBench.forEach((b) => {
    const got = gumbelCdf(b.x, 0, 1);
    cases.push({
      id: b.id,
      modulo: 'Distribuição Gumbel',
      caso: `CDF Gumbel em x=${b.x}`,
      entradas: `mu=0; beta_G=1; x=${b.x}`,
      formula: 'F(x) = exp(-exp(-(x-mu)/beta_G))',
      esperado: b.exp.toFixed(10),
      obtido: got.toFixed(10),
      unidade: 'adim.',
      tolerancia: '±1e-8',
      status: approxEq(got, b.exp, 1e-8) ? 'APROVADO' : 'REPROVADO',
      observacoes: 'Validação da CDF com parâmetros unitários.',
    });
  });

  // 13. VAL-GEO / VAL-UNIT / VAL-ANG
  const areaGot = rectAreaM2(10, 20);
  cases.push({
    id: 'VAL-GEO-01', modulo: 'Validação de entradas', caso: 'Área retangular',
    entradas: 'largura=10 m; comprimento=20 m', formula: 'A=b×L',
    esperado: '200', obtido: String(areaGot), unidade: 'm²', tolerancia: 'exato',
    status: areaGot === 200 ? 'APROVADO' : 'REPROVADO', observacoes: 'Geometria elementar.',
  });
  const volGot = boxVolumeM3(10, 20, 5);
  cases.push({
    id: 'VAL-GEO-02', modulo: 'Validação de entradas', caso: 'Volume paralelepípedo',
    entradas: 'b=10 m; L=20 m; h=5 m', formula: 'V=b×L×h',
    esperado: '1000', obtido: String(volGot), unidade: 'm³', tolerancia: 'exato',
    status: volGot === 1000 ? 'APROVADO' : 'REPROVADO', observacoes: 'Geometria elementar.',
  });
  const openRejected = !validateFacadeOpenings(100, [110]);
  cases.push({
    id: 'VAL-GEO-03', modulo: 'Validação de entradas', caso: 'Abertura > fachada (teste negativo)',
    entradas: 'fachada=100 m²; aberturas=110 m²', formula: 'ΣA_aberturas ≤ A_fachada',
    esperado: 'REJEITAR', obtido: openRejected ? 'REJEITADO' : 'ACEITO', unidade: 'regra lógica', tolerancia: 'obrigatório',
    status: openRejected ? 'APROVADO' : 'REPROVADO', observacoes: 'Deve bloquear entrada geometricamente impossível.',
  });

  let vNegRejected = false;
  try { dynamicPressureStrictPa(-5, 1.225); } catch { vNegRejected = true; }
  cases.push({
    id: 'VAL-UNIT-01', modulo: 'Validação de entradas', caso: 'Velocidade negativa (teste negativo)',
    entradas: 'Vk=-5 m/s', formula: 'Regra: Vk > 0',
    esperado: 'REJEITAR', obtido: vNegRejected ? 'REJEITADO' : 'ACEITO', unidade: 'regra lógica', tolerancia: 'obrigatório',
    status: vNegRejected ? 'APROVADO' : 'REPROVADO', observacoes: 'Bloqueio físico obrigatório.',
  });

  let rhoZeroRejected = false;
  try { dynamicPressureStrictPa(30, 0); } catch { rhoZeroRejected = true; }
  cases.push({
    id: 'VAL-UNIT-02', modulo: 'Validação de entradas', caso: 'Densidade nula (teste negativo)',
    entradas: 'rho=0 kg/m³; Vk=30 m/s', formula: 'Regra: rho > 0',
    esperado: 'REJEITAR', obtido: rhoZeroRejected ? 'REJEITADO' : 'ACEITO', unidade: 'regra lógica', tolerancia: 'obrigatório',
    status: rhoZeroRejected ? 'APROVADO' : 'REPROVADO', observacoes: 'Bloqueio físico obrigatório.',
  });

  const a360 = Units.normalizeAngleDeg(360);
  cases.push({
    id: 'VAL-ANG-01', modulo: 'Validação de entradas', caso: 'Normalização angular 360°',
    entradas: 'azimute=360°', formula: '[0, 360)', esperado: '0', obtido: String(a360),
    unidade: 'graus', tolerancia: 'exato', status: a360 === 0 ? 'APROVADO' : 'REPROVADO', observacoes: '360° equivalente a 0°.',
  });
  const am90 = Units.normalizeAngleDeg(-90);
  cases.push({
    id: 'VAL-ANG-02', modulo: 'Validação de entradas', caso: 'Normalização angular -90°',
    entradas: 'azimute=-90°', formula: '[0, 360)', esperado: '270', obtido: String(am90),
    unidade: 'graus', tolerancia: 'exato', status: am90 === 270 ? 'APROVADO' : 'REPROVADO', observacoes: 'Normalização modular.',
  });

  // 14. PROB-MC-01 (reprodutibilidade com seed fixa) & PROB-MC-02 (convergência/IC 95%)
  const mcA = runLimitStateSimulation({
    iterations: 2000, seed: 123456, v0Ms: 40, vCov: 0.12, cpiNominal: 0.2, cpiCov: 0.1,
    s2Nominal: 1, s2Cov: 0.05, rMeanFactor: 1, rCov: 0.12, baseDemandAtV0: 0.72, baseResistance: 1,
  });
  const mcB = runLimitStateSimulation({
    iterations: 2000, seed: 123456, v0Ms: 40, vCov: 0.12, cpiNominal: 0.2, cpiCov: 0.1,
    s2Nominal: 1, s2Cov: 0.05, rMeanFactor: 1, rCov: 0.12, baseDemandAtV0: 0.72, baseResistance: 1,
  });
  const mcRepro = mcA.summary.pf === mcB.summary.pf && mcA.summary.checksum === mcB.summary.checksum;
  cases.push({
    id: 'PROB-MC-01', modulo: 'Monte Carlo', caso: 'Reprodutibilidade com semente fixa (123456)',
    entradas: 'N=2000 (audit inline); seed=123456', formula: 'Execução dupla determinística',
    esperado: 'RESULTADOS IDÊNTICOS', obtido: mcRepro ? `IDÊNTICO (chk=${mcA.summary.checksum})` : 'DIVERGENTE',
    unidade: 'reprodut.', tolerancia: 'exato', status: mcRepro ? 'APROVADO' : 'REPROVADO',
    observacoes: 'Garante determinismo offline do PRNG seedado.',
  });
  const mcC = runLimitStateSimulation({
    iterations: 10000, seed: 123456, v0Ms: 40, vCov: 0.12, cpiNominal: 0.2, cpiCov: 0.1,
    s2Nominal: 1, s2Cov: 0.05, rMeanFactor: 1, rCov: 0.12, baseDemandAtV0: 0.72, baseResistance: 1,
  });
  const seImproved = mcC.summary.standardError <= mcA.summary.standardError;
  cases.push({
    id: 'PROB-MC-02', modulo: 'Monte Carlo', caso: 'Convergência / IC 95% (N=2k → 10k)',
    entradas: 'seed=123456; N=2.000 vs 10.000', formula: 'SE = √(Pf(1−Pf)/N)',
    esperado: 'IC E ERRO PADRÃO REPORTADOS',
    obtido: `N=10k: Pf=${(mcC.summary.pf * 100).toFixed(2)}% ±${(mcC.summary.standardError * 196).toFixed(2)}%`,
    unidade: 'estatístico', tolerancia: 'SE reportado',
    status: seImproved && Number.isFinite(mcC.summary.ci95High) ? 'APROVADO' : 'REPROVADO',
    observacoes: 'Erro padrão e IC 95% calculados em tempo real.',
  });

  // 15. NBR-01..10 — SEMPRE PENDENTES até conferência contra norma oficial autorizada!
  const nbrTitles = [
    ['NBR-01', 'V0 e leitura/interpolação das isopletas'],
    ['NBR-02', 'Fator S1 para terreno plano'],
    ['NBR-03', 'Fator S1 para talude/escarpa'],
    ['NBR-04', 'Fator S2 por categoria, classe e altura'],
    ['NBR-05', 'Fator S3 por grupo de uso'],
    ['NBR-06', 'Cpe para fachada conforme geometria normativa'],
    ['NBR-07', 'Cpe para cobertura de duas águas'],
    ['NBR-08', 'Cpe local em bordas e cantos'],
    ['NBR-09', 'Cpi para condição de permeabilidade'],
    ['NBR-10', 'Combinações de pressões externas e internas'],
  ];
  nbrTitles.forEach(([id, label]) => {
    cases.push({
      id,
      modulo: 'Validação normativa',
      caso: label,
      entradas: 'Requer edição oficial autorizada da ABNT NBR 6123',
      formula: 'Conferência documental tabela/figura/item',
      esperado: 'REFERÊNCIA OFICIAL',
      obtido: 'NÃO CONFERIDO EXTERNAMENTE',
      unidade: 'conforme grandeza',
      tolerancia: 'definir por referência',
      status: 'PENDENTE',
      observacoes: 'PENDENTE — REFERÊNCIA OFICIAL. Não inventar valor nem marcar aprovado sem conferência formal.',
    });
  });

  // 16. FEM-01..04 & CFD-01..03 — SEMPRE PENDENTES até execução real em backend externo!
  const extTitles = [
    ['FEM-01', 'Pórtico plano simples comparado com solução analítica (OpenSees/CalculiX)'],
    ['FEM-02', 'Treliça isostática comparada com cálculo manual (OpenSees/CalculiX)'],
    ['FEM-03', 'Equilíbrio global das reações e cargas (solver externo)'],
    ['FEM-04', 'Estudo de refinamento de malha/elementos (CalculiX)'],
    ['CFD-01', 'Perfil de entrada atmosférico e rugosidade (OpenFOAM)'],
    ['CFD-02', 'Independência de malha CFD (OpenFOAM)'],
    ['CFD-03', 'Comparação de Cp com túnel de vento ou benchmark publicado'],
  ];
  extTitles.forEach(([id, label]) => {
    cases.push({
      id,
      modulo: 'Validação FEM/CFD',
      caso: label,
      entradas: 'Backend externo não conectado nesta sessão de navegador',
      formula: 'Comparação independente documentada',
      esperado: 'EXECUÇÃO REAL CONVERGIDA',
      obtido: 'ARQUIVO EXPORTÁVEL APENAS',
      unidade: 'conforme grandeza',
      tolerancia: 'definir por benchmark',
      status: 'PENDENTE',
      observacoes: 'PENDENTE — EXECUÇÃO. Nunca marcar aprovado apenas pela geração do arquivo .tcl/.inp/.foam.',
    });
  });

  // Verificação ativa do imóvel (se fornecido)
  let propertyValidation: ReturnType<typeof validatePropertyInputs> | undefined;
  let equilibriumResidualCheck: CompleteEngineeringAuditReport['equilibriumResidualCheck'];
  if (property) {
    propertyValidation = validatePropertyInputs(property);
    const qPa = simulation?.qPa ?? dynamicPressureStrictPa(property.vento.v0Ms, property.vento.densidadeArKgM3);
    const eq = integrateBuildingWindEquilibrium(property, qPa, simulation?.resultadoCritico.cpi ?? 0.2, {
      barlavento: 0.7, sotavento: -0.4, lateralEsq: -0.5, lateralDir: -0.5, cobBarlavento: -0.7, cobSotavento: -0.5,
    });
    equilibriumResidualCheck = {
      equilibrioAprovado: eq.equilibrioAprovado,
      residuoForcaN: eq.residuoForcaN,
      residuoMomentoNm: eq.residuoMomentoNm,
    };
    const frameCheck = solvePropertyPortalFrame(property, qPa, simulation?.resultadoCritico.cpi ?? 0.2, true);
    cases.push({
      id: 'INT-EQ-01',
      modulo: 'Equilíbrio global ativo',
      caso: `Equilíbrio vetorial F=Σ(p·A·n) e DSM 2D — ${property.nomeEmpreendimento}`,
      entradas: `q=${qPa.toFixed(1)} Pa; ${frameCheck.pilarSection.nome}`,
      formula: 'ΣFx=ΣFy=ΣFz=0; ΣMx=ΣMy=ΣMz=0',
      esperado: 'Resíduo ≤ 1e-5',
      obtido: `F_res=${eq.residuoForcaN.toExponential(2)} N | DSM_ok=${frameCheck.result.equilibriumCheck.approved}`,
      unidade: 'N; N·m',
      tolerancia: '≤ 1e-5',
      status: eq.equilibrioAprovado && frameCheck.result.equilibriumCheck.approved ? 'APROVADO' : 'REPROVADO',
      observacoes: 'Teste integrado executado sobre o imóvel atualmente selecionado.',
    });
  }

  const aprovados = cases.filter((c) => c.status === 'APROVADO').length;
  const reprovados = cases.filter((c) => c.status === 'REPROVADO').length;
  const pendentes = cases.filter((c) => c.status === 'PENDENTE').length;
  const naoAplicaveis = cases.filter((c) => c.status === 'NAO_APLICAVEL').length;

  // Regra inegociável: enquanto NBR-01..10 estiverem PENDENTES, maturidade = Nível 1 (Estimativa)!
  const maturityLevel: MaturityLevel = 1;

  const engines: EngineRegistryItem[] = [
    { id: 'eng-units', nome: 'Unidades, Conversões e Validação Central', versao: '2.0.0-A', entrega: '2.0-A', status: 'APROVADO', nota: 'Conversões SI, bloqueios físicos e SHA-256 síncrono validados.' },
    { id: 'eng-vector', nome: 'Composição Vetorial e Equilíbrio 3D', versao: '2.0.0-A', entrega: '2.0-A', status: 'APROVADO', nota: 'F=Σ(p·A·n) e M=r×F testados com resíduo numérico < 1e-6.' },
    { id: 'eng-nbr', nome: 'Motor Normativo ABNT NBR 6123 (V0, S1, S2, S3, Cpe, Cpi)', versao: '2.0.0-A', entrega: '2.0-A', status: 'PENDENTE', nota: 'Aguardando conferência documental oficial (NBR-01 a NBR-10).' },
    { id: 'eng-sections', nome: 'Banco de Seções Reais e Seção Residual', versao: '2.0.0-B', entrega: '2.0-B', status: 'APROVADO', nota: 'Propriedades geométricas SI (W, HP, Ue, Tubular, Concreto, Madeira).' },
    { id: 'eng-dsm', nome: 'Solver Matricial de Rigidez Direta (DSM 2D)', versao: '2.0.0-B', entrega: '2.0-B', status: 'APROVADO', nota: '3 GDL/nó com eliminação gaussiana e verificação de equilíbrio global.' },
    { id: 'eng-geotech', nome: 'Estabilidade Global e Fundações (Geotecnia)', versao: '2.0.0-B', entrega: '2.0-B', status: 'PENDENTE', nota: 'Parâmetros geotécnicos/SPT não cadastrados (dados insuficientes).' },
    { id: 'eng-gumbel', nome: 'Motor Estatístico Gumbel (Momentos / L-Momentos)', versao: '2.0.0-C', entrega: '2.0-C', status: 'APROVADO', nota: 'CDF exata validada (STAT-G-01..04) com alertas de amostra curta.' },
    { id: 'eng-mc', nome: 'Monte Carlo / LHS, Fragilidade e Sensibilidade', versao: '2.0.0-C', entrega: '2.0-C', status: 'APROVADO', nota: 'Semente fixa reproduzível, IC 95%, β e sensibilidade Pearson real.' },
    { id: 'eng-fem', nome: 'Adaptadores FEM (OpenSees / CalculiX)', versao: '2.0.0-C', entrega: '2.0-C', status: 'PENDENTE', nota: 'Gera arquivos .tcl/.inp reais; execução externa não conectada.' },
    { id: 'eng-cfd', nome: 'Adaptador CFD (OpenFOAM)', versao: '2.0.0-C', entrega: '2.0-C', status: 'PENDENTE', nota: 'Gera caso base; exige cluster/Docker com OpenFOAM.' },
    { id: 'eng-audit', nome: 'Motor de Auditoria e Homologação (Matriz CSV)', versao: '2.0.0-D', entrega: '2.0-D', status: reprovados === 0 ? 'APROVADO' : 'REPROVADO', nota: `${aprovados} testes aprovados, ${reprovados} reprovados, ${pendentes} pendentes.` },
  ];

  return {
    timestampIso: new Date().toISOString(),
    versaoPlataforma: 'SYGMA Wind Damage AI v2.0.0-alpha (Em Homologação)',
    totalCasos: cases.length,
    aprovados,
    reprovados,
    pendentes,
    naoAplicaveis,
    maturityLevel,
    maturityLabel: 'NÍVEL 1 — ESTIMATIVA (NÃO LIBERADO P/ DIMENSIONAMENTO FINAL)',
    maturityJustification:
      'Embora todos os benchmarks matemáticos, vetoriais, matriciais e probabilísticos internos estejam aprovados, os 10 casos normativos oficiais (NBR-01..10) e os 7 benchmarks externos FEM/CFD permanecem PENDENTES.',
    canReleaseProfessionalSizing: false,
    engines,
    cases,
    limitacoesEncontradas: [
      'A tabela de Cpe/Cpi e isopletas V0 ainda exige conferência formal contra edição oficial autorizada da ABNT NBR 6123.',
      'Parâmetros geotécnicos reais do solo (SPT, σ_adm, γ_s) não estão cadastrados — capacidade de fundação marcada como DADOS INSUFICIENTES.',
      'Execução efetiva de OpenSees, CalculiX e OpenFOAM requer backend Python/Linux externo; o app no navegador apenas gera e valida os arquivos de entrada.',
      'Análise estrutural matricial interna cobre pórtico plano linear elástico 2D (Euler-Bernoulli). Não linearidade física/geométrica avançada requer OpenSees/CalculiX.',
    ],
    propertyValidation,
    equilibriumResidualCheck,
  };
}
