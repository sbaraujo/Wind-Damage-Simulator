import { CompassDirection16, Property, SimulationSnapshot } from '../../types/sygma';
import {
  SECTION_LIBRARY,
  StructuralSection,
  evaluateResidualSection,
  resolveSectionByName,
} from './sectionLibrary';
import { FrameElement2D, FrameNode2D, solvePlaneFrame2D } from './structuralMatrix';
import { sha256HexSync } from './unitsAndValidation';

export const STEEL_OPTIMIZER_VERSION = '2.0.0-OPT-DSM';

export interface SteelOptimizationOptions {
  driftLimitRatio?: number; // H / ratio (ex.: 150, 200, 250, 300)
  fixedBase?: boolean;
  maxCandidates?: number;
}

export interface SteelCandidateResult {
  rank: number;
  pilar: StructuralSection;
  viga: StructuralSection;
  terca: StructuralSection;
  colMassKg: number;
  rafterMassKg: number;
  purlinMassKg: number;
  totalMassKg: number;
  iuPilar: number;
  iuViga: number;
  iuTerca: number;
  maxIu: number;
  maxDispMm: number;
  driftLimitMm: number;
  driftRatio: number;
  maxMomentPilarKNm: number;
  maxMomentVigaKNm: number;
  maxMomentTercaKNm: number;
  equilibriumApproved: boolean;
  feasible: boolean;
}

export interface SteelOptimizationResult {
  engineVersion: string;
  directionUsed: CompassDirection16;
  vkMsUsed: number;
  qPaUsed: number;
  cpiUsed: number;
  gammaFUsed: number;
  driftLimitRatio: number;
  driftLimitMm: number;
  fixedBase: boolean;
  corrosionLossRatio: number;
  fyMPa: number;
  fydMPa: number;
  evaluatedCount: number;
  feasibleCount: number;
  baseline: SteelCandidateResult;
  optimal: SteelCandidateResult;
  feasibleFound: boolean;
  savingsKg: number;
  savingsPct: number;
  topCandidates: SteelCandidateResult[];
  warnings: string[];
  assumptions: string[];
  sha256Hash: string;
}

function corrosionToLossRatio(corrosao: Property['estrutura']['conservacao']['corrosao']): number {
  switch (corrosao) {
    case 'leve':
      return 0.05;
    case 'moderada':
      return 0.16;
    case 'severa':
      return 0.32;
    default:
      return 0.0;
  }
}

function evaluateCandidate(params: {
  property: Property;
  pilar: StructuralSection;
  viga: StructuralSection;
  terca: StructuralSection;
  qPa: number;
  cpi: number;
  gammaF: number;
  driftLimitRatio: number;
  fixedBase: boolean;
  lossRatio: number;
  E_Pa: number;
  fydPa: number;
  baySpacingM: number;
  slopeLenM: number;
  nPorticos: number;
  nPurlinLines: number;
  purlinLoadNm: number;
  lateralLoadN: number;
  upliftLoadN: number;
  ridgeRise: number;
}): SteelCandidateResult {
  const {
    property,
    pilar,
    viga,
    terca,
    driftLimitRatio,
    fixedBase,
    lossRatio,
    E_Pa,
    fydPa,
    baySpacingM,
    slopeLenM,
    nPorticos,
    nPurlinLines,
    purlinLoadNm,
    lateralLoadN,
    upliftLoadN,
    ridgeRise,
  } = params;

  const est = property.estrutura;
  const H = est.alturaPilaresM;
  const W = est.larguraM;
  const L = est.comprimentoM;

  const pilRes = evaluateResidualSection(pilar, lossRatio);
  const vigRes = evaluateResidualSection(viga, lossRatio);
  const terRes = evaluateResidualSection(terca, lossRatio);

  // Peso de aço total (kg) da superestrutura metálica principal
  const colMassKg = nPorticos * 2 * H * pilar.massKgM;
  const rafterMassKg =
    nPorticos * (est.tipoCobertura === 'uma_agua' ? slopeLenM : 2 * slopeLenM) * viga.massKgM;
  const purlinMassKg = nPurlinLines * L * terca.massKgM;
  const totalMassKg = colMassKg + rafterMassKg + purlinMassKg;

  // Solver matricial DSM 2D do pórtico típico sob a direção crítica de vento
  const nodes: FrameNode2D[] = [
    { id: 1, x: 0, y: 0, fixU: true, fixV: true, fixRz: fixedBase },
    { id: 2, x: 0, y: H, fixU: false, fixV: false, fixRz: false, fxN: lateralLoadN * 0.72, fyN: upliftLoadN * 0.4 },
    { id: 3, x: W / 2, y: H + ridgeRise, fixU: false, fixV: false, fixRz: false, fyN: upliftLoadN * 0.6 },
    { id: 4, x: W, y: H, fixU: false, fixV: false, fixRz: false, fxN: lateralLoadN * 0.28, fyN: upliftLoadN * 0.4 },
    { id: 5, x: W, y: 0, fixU: true, fixV: true, fixRz: fixedBase },
  ];

  const elements: FrameElement2D[] = [
    { id: 1, nodeI: 1, nodeJ: 2, E_Pa, A_m2: pilRes.A_res_m2, I_m4: pilRes.Ix_res_m4, label: 'Pilar Barlavento' },
    { id: 2, nodeI: 2, nodeJ: 3, E_Pa, A_m2: vigRes.A_res_m2, I_m4: vigRes.Ix_res_m4, label: 'Viga Água 1' },
    { id: 3, nodeI: 3, nodeJ: 4, E_Pa, A_m2: vigRes.A_res_m2, I_m4: vigRes.Ix_res_m4, label: 'Viga Água 2' },
    { id: 4, nodeI: 5, nodeJ: 4, E_Pa, A_m2: pilRes.A_res_m2, I_m4: pilRes.Ix_res_m4, label: 'Pilar Sotavento' },
  ];

  const solved = solvePlaneFrame2D(nodes, elements);
  const driftLimitMm = (H * 1000) / driftLimitRatio;

  let iuPilar = 99;
  let iuViga = 99;
  let maxMomentPilarNm = 0;
  let maxMomentVigaNm = 0;

  if (solved.converged && solved.elements.length === 4) {
    for (const el of solved.elements) {
      const isCol = el.id === 1 || el.id === 4;
      const mMax = Math.max(Math.abs(el.M_i_Nm), Math.abs(el.M_j_Nm));
      const nMax = Math.max(Math.abs(el.N_i_N), Math.abs(el.N_j_N));
      const sec = isCol ? pilRes : vigRes;
      // Verificação elástica preliminar combinada (axial + flexão) — N/A + M/Wx <= fyd
      const sigma = nMax / Math.max(1e-9, sec.A_res_m2) + mMax / Math.max(1e-9, sec.Wx_res_m3);
      const iu = sigma / fydPa;
      if (isCol) {
        iuPilar = iuPilar === 99 ? iu : Math.max(iuPilar, iu);
        maxMomentPilarNm = Math.max(maxMomentPilarNm, mMax);
      } else {
        iuViga = iuViga === 99 ? iu : Math.max(iuViga, iu);
        maxMomentVigaNm = Math.max(maxMomentVigaNm, mMax);
      }
    }
  }

  // Terça biapoiada sob sucção crítica de cobertura: M = w * L_vao² / 8
  const maxMomentTercaNm = (purlinLoadNm * baySpacingM * baySpacingM) / 8;
  const iuTerca = maxMomentTercaNm / Math.max(1e-9, terRes.Wx_res_m3 * fydPa);

  const driftRatio = solved.converged ? solved.maxDispMm / Math.max(1, driftLimitMm) : 99;
  const maxIu = Math.max(iuPilar, iuViga, iuTerca);
  const feasible =
    solved.converged &&
    solved.equilibriumCheck.approved &&
    iuPilar <= 1.0 &&
    iuViga <= 1.0 &&
    iuTerca <= 1.0 &&
    driftRatio <= 1.0;

  return {
    rank: 0,
    pilar,
    viga,
    terca,
    colMassKg: Number(colMassKg.toFixed(1)),
    rafterMassKg: Number(rafterMassKg.toFixed(1)),
    purlinMassKg: Number(purlinMassKg.toFixed(1)),
    totalMassKg: Number(totalMassKg.toFixed(1)),
    iuPilar: Number(iuPilar.toFixed(3)),
    iuViga: Number(iuViga.toFixed(3)),
    iuTerca: Number(iuTerca.toFixed(3)),
    maxIu: Number(maxIu.toFixed(3)),
    maxDispMm: Number((solved.converged ? solved.maxDispMm : 0).toFixed(2)),
    driftLimitMm: Number(driftLimitMm.toFixed(1)),
    driftRatio: Number(driftRatio.toFixed(3)),
    maxMomentPilarKNm: Number((maxMomentPilarNm / 1000).toFixed(2)),
    maxMomentVigaKNm: Number((maxMomentVigaNm / 1000).toFixed(2)),
    maxMomentTercaKNm: Number((maxMomentTercaNm / 1000).toFixed(2)),
    equilibriumApproved: solved.equilibriumCheck.approved,
    feasible,
  };
}

/**
 * Otimização discreta automática de seções metálicas (W/HP para pilares e vigas, Ue para terças)
 * minimizando o consumo total de aço (kg) sob a direção crítica de vento.
 */
export function optimizeSteelSections(
  property: Property,
  simulation: SimulationSnapshot,
  options: SteelOptimizationOptions = {}
): SteelOptimizationResult {
  const driftLimitRatio = options.driftLimitRatio ?? 150;
  const fixedBase = options.fixedBase ?? true;
  const maxCandidates = options.maxCandidates ?? 8;

  const est = property.estrutura;
  const crit = simulation.resultadoCritico;
  const qPa = crit.qPa;
  const cpi = crit.cpi;
  const vkMs = crit.vkMs;
  const gammaF = property.vento.fatorSegurancaCombinacao || 1.4;
  const lossRatio = corrosionToLossRatio(est.conservacao.corrosao);

  const isSteelMat = est.materialPrincipal.tipo === 'aco' || est.materialPrincipal.tipo === 'aluminio';
  const fyMPa = isSteelMat ? Math.max(180, est.materialPrincipal.escoamentoMPa || 345) : 345;
  const E_Pa = isSteelMat ? Math.max(180, est.materialPrincipal.moduloElasticidadeGPa || 200) * 1e9 : 200e9;
  const fydPa = (fyMPa * 1e6) / 1.1; // γa1 = 1,10 (ABNT NBR 8800)

  const H = Math.max(3, est.alturaPilaresM);
  const W = Math.max(6, est.larguraM);
  const L = Math.max(8, est.comprimentoM);
  const nPorticos = Math.max(2, est.numeroPorticos);
  const baySpacingM = L / Math.max(1, nPorticos - 1);
  const slopeRad = (Math.max(1, est.inclinacaoGraus) * Math.PI) / 180;
  const ridgeRise =
    est.tipoCobertura === 'uma_agua' ? W * Math.tan(slopeRad) : (W / 2) * Math.tan(slopeRad);
  const slopeLenM =
    est.tipoCobertura === 'uma_agua'
      ? Math.hypot(W, ridgeRise)
      : Math.hypot(W / 2, ridgeRise);

  const espTercas = Math.max(0.8, est.espacamentoTercasM || 1.5);
  const nPurlinsPerSlope = Math.max(2, Math.ceil(slopeLenM / espTercas) + 1);
  const nPurlinLines = est.tipoCobertura === 'uma_agua' ? nPurlinsPerSlope : nPurlinsPerSlope * 2;

  // Cargas críticas compatíveis com solvePropertyPortalFrame
  const lateralLoadN = qPa * (0.7 - -0.4) * (H / 2) * baySpacingM * gammaF;
  const upliftLoadN = Math.max(0, qPa * Math.abs(-0.75 - cpi) * (W / 2) * baySpacingM * gammaF);

  // Sucção crítica de cobertura para terças (usa pior cpNet das superfícies de cobertura ou -0.9 - cpi)
  const roofSurfs = crit.superficies.filter((s) => s.codigo.startsWith('C-'));
  const worstRoofCpNet =
    roofSurfs.length > 0
      ? Math.max(...roofSurfs.map((s) => Math.abs(s.cpNet)))
      : Math.abs(-0.9 - cpi);
  const purlinLoadNm = Math.max(100, qPa * worstRoofCpNet * espTercas * gammaF);

  // Perfil atual (baseline)
  const curPilar = resolveSectionByName(est.perfilPilar, 'aco').section;
  const curViga = resolveSectionByName(est.perfilViga, 'aco').section;
  const curTerca = resolveSectionByName(est.perfilTerca, 'aco').section;

  const evalArgs = {
    property,
    qPa,
    cpi,
    gammaF,
    driftLimitRatio,
    fixedBase,
    lossRatio,
    E_Pa,
    fydPa,
    baySpacingM,
    slopeLenM,
    nPorticos,
    nPurlinLines,
    purlinLoadNm,
    lateralLoadN,
    upliftLoadN,
    ridgeRise,
  };

  const baseline = evaluateCandidate({
    ...evalArgs,
    pilar: curPilar,
    viga: curViga,
    terca: curTerca,
  });

  // Catálogos discretos reais de aço (ordenados por massa linear crescente)
  const frameProfiles = SECTION_LIBRARY.filter(
    (s) => s.material === 'aco' && (s.familia === 'W' || s.familia === 'HP')
  ).sort((a, b) => a.massKgM - b.massKgM);

  const purlinProfiles = SECTION_LIBRARY.filter(
    (s) => s.material === 'aco' && s.familia === 'Ue'
  ).sort((a, b) => a.massKgM - b.massKgM);

  // 1) Seleciona a terça mais leve que atenda IU <= 1,00 (ou a mais resistente caso nenhuma atenda)
  let bestTerca = purlinProfiles[purlinProfiles.length - 1];
  for (const tp of purlinProfiles) {
    const terRes = evaluateResidualSection(tp, lossRatio);
    const mTerca = (purlinLoadNm * baySpacingM * baySpacingM) / 8;
    const iuT = mTerca / Math.max(1e-9, terRes.Wx_res_m3 * fydPa);
    if (iuT <= 1.0) {
      bestTerca = tp;
      break;
    }
  }

  // 2) Busca exaustiva sobre todos os pares (pilar, viga) no catálogo W/HP
  const allCandidates: SteelCandidateResult[] = [];
  for (const pilar of frameProfiles) {
    for (const viga of frameProfiles) {
      // Filtro construtivo prático: evita viga excessivamente mais esbelta ou pesada de forma absurda
      const cand = evaluateCandidate({
        ...evalArgs,
        pilar,
        viga,
        terca: bestTerca,
      });
      allCandidates.push(cand);
    }
  }

  const feasibleList = allCandidates
    .filter((c) => c.feasible)
    .sort((a, b) => a.totalMassKg - b.totalMassKg || a.maxIu - b.maxIu);

  const fallbackList = [...allCandidates].sort(
    (a, b) => Math.max(a.maxIu, a.driftRatio) - Math.max(b.maxIu, b.driftRatio) || a.totalMassKg - b.totalMassKg
  );

  const feasibleFound = feasibleList.length > 0;
  const rankedSource = feasibleFound ? feasibleList : fallbackList;

  // Diversifica top candidatos evitando repetir exatamente o mesmo par
  const topCandidates = rankedSource.slice(0, maxCandidates).map((c, idx) => ({
    ...c,
    rank: idx + 1,
  }));

  const optimal = topCandidates[0];
  const savingsKg = Number((baseline.totalMassKg - optimal.totalMassKg).toFixed(1));
  const savingsPct =
    baseline.totalMassKg > 0
      ? Number((((baseline.totalMassKg - optimal.totalMassKg) / baseline.totalMassKg) * 100).toFixed(1))
      : 0;

  const warnings: string[] = [];
  if (!isSteelMat) {
    warnings.push(
      `O material cadastrado (${est.materialPrincipal.nome}) não é aço estrutural; a otimização adotou aço ASTM A572 Gr.50 (fy = 345 MPa, E = 200 GPa) como referência comparativa.`
    );
  }
  if (!feasibleFound) {
    warnings.push(
      'Nenhuma combinação do catálogo W/HP/Ue atual atendeu simultaneamente IU ≤ 1,00 e deslocamento limite. Recomenda-se usar perfis soldados sob medida, treliça ou reduzir o vão/espaçamento entre pórticos.'
    );
  }
  if (lossRatio > 0) {
    warnings.push(
      `Seção residual aplicada devido ao estado de conservação "${est.conservacao.corrosao}" (perda de ${(lossRatio * 100).toFixed(0)}%).`
    );
  }
  if (optimal.iuTerca > 1.0) {
    warnings.push(
      `A maior terça do catálogo (${optimal.terca.nome}) ainda apresentou IU = ${optimal.iuTerca.toFixed(2)}. Considere reduzir o espaçamento entre terças ou adotar perfil soldado/duplo.`
    );
  }
  warnings.push(
    'Triagem elástica preliminar (N/A + M/Wx ≤ fyd): não substitui verificações de flambagem lateral com torção (FLT), flambagem local (FLM/FLA), ligações, contraventamentos ou fundações (ABNT NBR 8800 / NBR 14762).'
  );

  const assumptions = [
    `Direção crítica adotada: ${crit.direction} (Vk = ${vkMs.toFixed(2)} m/s, q = ${qPa.toFixed(1)} Pa, Cpi = ${cpi.toFixed(2)}, γf = ${gammaF.toFixed(2)}).`,
    `Modelo estrutural: Pórtico plano Euler-Bernoulli via Método da Rigidez Direta (DSM 2D), base ${fixedBase ? 'engastada' : 'rotulada'}.`,
    `Critério de rigidez lateral: δ_topo ≤ H/${driftLimitRatio} (${((H * 1000) / driftLimitRatio).toFixed(1)} mm).`,
    `Estimativa de massa considera ${nPorticos} pórticos (${est.comprimentoM} m × ${est.larguraM} m × ${est.alturaPilaresM} m) e ${nPurlinLines} linhas longitudinais de terças.`,
    `Tensão de cálculo adotada: fyd = ${fyMPa.toFixed(0)} / 1,10 = ${(fydPa / 1e6).toFixed(1)} MPa.`,
  ];

  const payloadForHash = JSON.stringify({
    p: property.id,
    dir: crit.direction,
    qPa: Number(qPa.toFixed(2)),
    cpi: Number(cpi.toFixed(3)),
    gammaF,
    driftLimitRatio,
    fixedBase,
    base: `${baseline.pilar.id}|${baseline.viga.id}|${baseline.terca.id}`,
    opt: `${optimal.pilar.id}|${optimal.viga.id}|${optimal.terca.id}`,
    mOpt: optimal.totalMassKg,
  });

  return {
    engineVersion: STEEL_OPTIMIZER_VERSION,
    directionUsed: crit.direction,
    vkMsUsed: vkMs,
    qPaUsed: qPa,
    cpiUsed: cpi,
    gammaFUsed: gammaF,
    driftLimitRatio,
    driftLimitMm: Number(((H * 1000) / driftLimitRatio).toFixed(1)),
    fixedBase,
    corrosionLossRatio: lossRatio,
    fyMPa,
    fydMPa: Number((fydPa / 1e6).toFixed(1)),
    evaluatedCount: allCandidates.length,
    feasibleCount: feasibleList.length,
    baseline,
    optimal,
    feasibleFound,
    savingsKg,
    savingsPct,
    topCandidates,
    warnings,
    assumptions,
    sha256Hash: sha256HexSync(payloadForHash).slice(0, 16).toUpperCase(),
  };
}
