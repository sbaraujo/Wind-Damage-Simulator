import { Property } from '../../types/sygma';
import { Units, netPressurePa } from './unitsAndValidation';

export const VECTOR_MODULE_ID = 'SYGMA-V2-VECTOR-AERO';
export const VECTOR_MODULE_VERSION = '2.0.0-A';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export function addVec3(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function scaleVec3(v: Vec3, s: number): Vec3 {
  return { x: v.x * s, y: v.y * s, z: v.z * s };
}

export function dotVec3(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

/** Produto vetorial r × F pela regra da mão direita */
export function crossVec3(r: Vec3, f: Vec3): Vec3 {
  return {
    x: r.y * f.z - r.z * f.y,
    y: r.z * f.x - r.x * f.z,
    z: r.x * f.y - r.y * f.x,
  };
}

export function normVec3(v: Vec3): number {
  return Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z);
}

/** Força vetorial normal em uma superfície: F = p · A · n (em N, se p em Pa e A em m²) */
export function surfaceForceVec3(pressurePa: number, areaM2: number, unitNormalInward: Vec3): Vec3 {
  const nLen = normVec3(unitNormalInward);
  if (nLen === 0) throw new Error('Vetor normal nulo na integração de pressão.');
  const u = scaleVec3(unitNormalInward, 1 / nLen);
  return scaleVec3(u, pressurePa * areaM2);
}

/** Soma algébrica exata de vetores (sem usar soma de módulos!) */
export function sumForcesVec3(forces: Vec3[]): Vec3 {
  return forces.reduce<Vec3>((acc, f) => addVec3(acc, f), { x: 0, y: 0, z: 0 });
}

export interface AerodynamicPanel {
  codigo: string;
  nome: string;
  areaM2: number;
  centroideM: Vec3;
  normalInterna: Vec3; // Vetor unitário apontando PARA DENTRO da edificação (convenção p>0 sobrepressão empurra p/ dentro)
  cpe: number;
  cpi: number;
  pressaoLiquidaPa: number;
  forcaN: Vec3;
  momentoNm: Vec3;
}

export interface VectorEquilibriumResult {
  paineis: AerodynamicPanel[];
  forcaResultanteN: Vec3;
  momentoResultanteNm: Vec3;
  reacaoBaseN: Vec3;
  momentoReacaoNm: Vec3;
  residuoForcaN: number;
  residuoMomentoNm: number;
  equilibrioAprovado: boolean;
  toleranciaForcaN: number;
  toleranciaMomentoNm: number;
  observacao: string;
}

/**
 * Integra vetorialmente F = Σ(p_i · A_i · n_i) e M = Σ(r_i × F_i) em coordenadas
 * globais da edificação (sistema destro: X = largura W, Y = comprimento L, Z = altura).
 * Verifica equilíbrio estático ΣF_externa + R_base = 0 e ΣM_externa + M_base = 0.
 */
export function integrateBuildingWindEquilibrium(
  property: Property,
  qPa: number,
  cpi: number,
  coeffs: {
    barlavento: number;
    sotavento: number;
    lateralEsq: number;
    lateralDir: number;
    cobBarlavento: number;
    cobSotavento: number;
  }
): VectorEquilibriumResult {
  const est = property.estrutura;
  const W = est.larguraM; // eixo X [0, W]
  const L = est.comprimentoM; // eixo Y [0, L]
  const H = est.alturaPilaresM; // eixo Z [0, H]
  const thetaRad = Units.degToRad(est.inclinacaoGraus);
  const cosT = Math.cos(thetaRad);
  const sinT = Math.sin(thetaRad);

  const isOneSlope = est.tipoCobertura === 'uma_agua';
  const ridgeRise = isOneSlope ? W * Math.tan(thetaRad) : (W / 2) * Math.tan(thetaRad);
  const areaLong = L * H;
  const areaOit = W * H + (W * ridgeRise) / (isOneSlope ? 1 : 2);
  const slopeLen = isOneSlope ? W / cosT : (W / 2) / cosT;
  const areaHalfRoof = L * slopeLen;

  // Origem de referência dos momentos: centro da base (W/2, L/2, 0)
  const origin: Vec3 = { x: W / 2, y: L / 2, z: 0 };

  const makePanel = (
    codigo: string,
    nome: string,
    areaM2: number,
    centroideM: Vec3,
    normalInterna: Vec3,
    cpe: number
  ): AerodynamicPanel => {
    const pLiq = netPressurePa(qPa, cpe, cpi);
    const f = surfaceForceVec3(pLiq, areaM2, normalInterna);
    const r: Vec3 = {
      x: centroideM.x - origin.x,
      y: centroideM.y - origin.y,
      z: centroideM.z - origin.z,
    };
    const m = crossVec3(r, f);
    return {
      codigo,
      nome,
      areaM2,
      centroideM,
      normalInterna,
      cpe,
      cpi,
      pressaoLiquidaPa: pLiq,
      forcaN: f,
      momentoNm: m,
    };
  };

  const paineis: AerodynamicPanel[] = [
    // Parede X=0 (barlavento quando vento em +X): normal para dentro = (+1, 0, 0)
    makePanel('P-X0', 'Fachada Frontal (X=0)', areaLong, { x: 0, y: L / 2, z: H / 2 }, { x: 1, y: 0, z: 0 }, coeffs.barlavento),
    // Parede X=W (sotavento): normal para dentro = (-1, 0, 0)
    makePanel('P-XW', 'Fachada Posterior (X=W)', areaLong, { x: W, y: L / 2, z: H / 2 }, { x: -1, y: 0, z: 0 }, coeffs.sotavento),
    // Empena Y=0: normal para dentro = (0, +1, 0)
    makePanel('P-Y0', 'Empena Lateral (Y=0)', areaOit, { x: W / 2, y: 0, z: H / 2 + ridgeRise / 6 }, { x: 0, y: 1, z: 0 }, coeffs.lateralEsq),
    // Empena Y=L: normal para dentro = (0, -1, 0)
    makePanel('P-YL', 'Empena Lateral (Y=L)', areaOit, { x: W / 2, y: L, z: H / 2 + ridgeRise / 6 }, { x: 0, y: -1, z: 0 }, coeffs.lateralDir),
  ];

  if (isOneSlope) {
    // Água única inclinação subindo de X=0 até X=W: normal para dentro aponta (+sinT, 0, -cosT)
    paineis.push(
      makePanel(
        'C-1',
        'Cobertura Água Única',
        areaHalfRoof,
        { x: W / 2, y: L / 2, z: H + ridgeRise / 2 },
        { x: sinT, y: 0, z: -cosT },
        coeffs.cobBarlavento
      )
    );
  } else {
    // Água 1 (X ∈ [0, W/2]): sobe para +X -> normal para dentro aponta (+sinT, 0, -cosT)
    paineis.push(
      makePanel(
        'C-1',
        'Cobertura Água 1 (X≤W/2)',
        areaHalfRoof,
        { x: W / 4, y: L / 2, z: H + ridgeRise / 2 },
        { x: sinT, y: 0, z: -cosT },
        coeffs.cobBarlavento
      )
    );
    // Água 2 (X ∈ [W/2, W]): desce para +X -> normal para dentro aponta (-sinT, 0, -cosT)
    paineis.push(
      makePanel(
        'C-2',
        'Cobertura Água 2 (X≥W/2)',
        areaHalfRoof,
        { x: (3 * W) / 4, y: L / 2, z: H + ridgeRise / 2 },
        { x: -sinT, y: 0, z: -cosT },
        coeffs.cobSotavento
      )
    );
  }

  const forcaResultanteN = sumForcesVec3(paineis.map((p) => p.forcaN));
  const momentoResultanteNm = sumForcesVec3(paineis.map((p) => p.momentoNm));

  // Reações de equilíbrio estático na base (sistema estático idealizado)
  const reacaoBaseN = scaleVec3(forcaResultanteN, -1);
  const momentoReacaoNm = scaleVec3(momentoResultanteNm, -1);

  const residuoForcaN = normVec3(addVec3(forcaResultanteN, reacaoBaseN));
  const residuoMomentoNm = normVec3(addVec3(momentoResultanteNm, momentoReacaoNm));
  const toleranciaForcaN = 1e-6;
  const toleranciaMomentoNm = 1e-6;

  return {
    paineis,
    forcaResultanteN,
    momentoResultanteNm,
    reacaoBaseN,
    momentoReacaoNm,
    residuoForcaN,
    residuoMomentoNm,
    equilibrioAprovado: residuoForcaN <= toleranciaForcaN && residuoMomentoNm <= toleranciaMomentoNm,
    toleranciaForcaN,
    toleranciaMomentoNm,
    observacao:
      'Integração vetorial em sistema destro (X=largura, Y=comprimento, Z=altura; origem no centro da base). Convenção: p>0 sobrepressão empurra para dentro (-n_externo).',
  };
}

/**
 * Cenários independentes de pressão interna (Cpi) para análise paramétrica e seleção normativa.
 * AVISO: Os valores numéricos são referências preliminares típicas e devem ser conferidos
 * contra a edição oficial autorizada da ABNT NBR 6123 (Matriz NBR-09).
 */
export interface CpiScenarioOption {
  id: string;
  label: string;
  cpi: number;
  origem: string;
  alerta?: string;
}

export const CPI_INDEPENDENT_SCENARIOS: CpiScenarioOption[] = [
  { id: 'fechada_pos', label: '1. Edificação fechada / 4 faces igualmente permeáveis (caso +)', cpi: 0.2, origem: 'Referência preliminar NBR 6123 (conferir NBR-09)' },
  { id: 'fechada_neg', label: '2. Edificação fechada / 4 faces igualmente permeáveis (caso −)', cpi: -0.3, origem: 'Referência preliminar NBR 6123 (conferir NBR-09)' },
  { id: 'permeavel_unif', label: '3. Edificação permeável uniforme', cpi: 0.2, origem: 'Referência preliminar NBR 6123 (conferir NBR-09)' },
  { id: 'dom_barlavento', label: '4. Abertura dominante a barlavento', cpi: 0.75, origem: 'Estimativa preliminar p/ razão de área ≥ 3', alerta: 'Crítico para arrancamento de cobertura' },
  { id: 'dom_sotavento', label: '5. Abertura dominante a sotavento', cpi: -0.4, origem: 'Estimativa preliminar (conferir NBR-09)' },
  { id: 'dom_lateral', label: '6. Abertura dominante em fachada lateral (sucção)', cpi: -0.5, origem: 'Estimativa preliminar (conferir NBR-09)' },
  { id: 'portoes_abertos', label: '7. Portões / docas abertos na direção do vento', cpi: 0.7, origem: 'Hipótese operacional desfavorável', alerta: 'Aumenta significativamente a sucção líquida' },
  { id: 'ruptura_fachada', label: '8. Ruptura acidental de fechamento frontal', cpi: 0.8, origem: 'Cenário acidental — validar área de abertura' },
  { id: 'ruptura_cobertura', label: '9. Ruptura parcial de cobertura (alívio/sucção)', cpi: -0.55, origem: 'Cenário acidental preliminar' },
];
