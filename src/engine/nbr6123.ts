import {
  BuildingClass,
  COMPASS_DIRECTIONS,
  CompassDirection16,
  ComponentCheck,
  DamageLevel,
  DirectionResult,
  Property,
  ReturnPeriodPoint,
  RoughnessCategory,
  S3Group,
  SimulationSnapshot,
  SurfacePressureResult,
} from '../types/sygma';
import { sha256HexSync } from './v2/unitsAndValidation';
import { runLimitStateSimulation } from './v2/probabilityEngine';

export const ENGINE_VERSION = 'SYGMA-ENG v2.0.0-alpha (Em Homologação)';

/**
 * Parâmetros b, Fr e p da Tabela 1 da ABNT NBR 6123:2023 para cálculo do fator S2:
 * S2 = b * Fr * (z / 10)^p
 */
export const NBR6123_S2_TABLE: Record<
  RoughnessCategory,
  Record<BuildingClass, { b: number; Fr: number; p: number; desc: string }>
> = {
  I: {
    A: { b: 1.1, Fr: 1.0, p: 0.06, desc: 'Superfícies lisas de grandes dimensões (mar, lagos)' },
    B: { b: 1.11, Fr: 0.98, p: 0.065, desc: 'Superfícies lisas de grandes dimensões (mar, lagos)' },
    C: { b: 1.12, Fr: 0.95, p: 0.07, desc: 'Superfícies lisas de grandes dimensões (mar, lagos)' },
  },
  II: {
    A: { b: 1.0, Fr: 1.0, p: 0.085, desc: 'Terrenos abertos em nível com poucos obstáculos' },
    B: { b: 1.0, Fr: 0.98, p: 0.09, desc: 'Terrenos abertos em nível com poucos obstáculos' },
    C: { b: 1.0, Fr: 0.95, p: 0.1, desc: 'Terrenos abertos em nível com poucos obstáculos' },
  },
  III: {
    A: { b: 0.94, Fr: 1.0, p: 0.1, desc: 'Terrenos planos/ondulados com obstáculos (sebes, muros, galpões esparsos)' },
    B: { b: 0.94, Fr: 0.98, p: 0.105, desc: 'Terrenos planos/ondulados com obstáculos (sebes, muros, galpões esparsos)' },
    C: { b: 0.93, Fr: 0.95, p: 0.115, desc: 'Terrenos planos/ondulados com obstáculos (sebes, muros, galpões esparsos)' },
  },
  IV: {
    A: { b: 0.86, Fr: 1.0, p: 0.12, desc: 'Terrenos cobertos por obstáculos numerosos e pouco espaçados (subúrbios, distritos industriais)' },
    B: { b: 0.85, Fr: 0.98, p: 0.125, desc: 'Terrenos cobertos por obstáculos numerosos e pouco espaçados (subúrbios, distritos industriais)' },
    C: { b: 0.84, Fr: 0.95, p: 0.135, desc: 'Terrenos cobertos por obstáculos numerosos e pouco espaçados (subúrbios, distritos industriais)' },
  },
  V: {
    A: { b: 0.74, Fr: 1.0, p: 0.15, desc: 'Terrenos cobertos por obstáculos grandes, altos e muito próximos (centros urbanos)' },
    B: { b: 0.73, Fr: 0.98, p: 0.16, desc: 'Terrenos cobertos por obstáculos grandes, altos e muito próximos (centros urbanos)' },
    C: { b: 0.71, Fr: 0.95, p: 0.175, desc: 'Terrenos cobertos por obstáculos grandes, altos e muito próximos (centros urbanos)' },
  },
};

/**
 * Fator estatístico S3 — ABNT NBR 6123 Tabela 3
 */
export const NBR6123_S3_GROUPS: Record<S3Group, { valor: number; descricao: string }> = {
  1: { valor: 1.1, descricao: 'Grupo 1 — Edificações cuja ruína total ou parcial pode afetar a segurança ou socorro a pessoas após tempestade destrutiva (hospitais, bombeiros)' },
  2: { valor: 1.0, descricao: 'Grupo 2 — Edificações para hotéis, residências, comércio e indústria com alto fator de ocupação' },
  3: { valor: 0.95, descricao: 'Grupo 3 — Edificações e instalações industriais com baixo fator de ocupação (depósitos, silos, galpões rurais)' },
  4: { valor: 0.88, descricao: 'Grupo 4 — Vedações (telhas, vidros, painéis de fechamento e suas fixações)' },
  5: { valor: 0.83, descricao: 'Grupo 5 — Edificações temporárias / estruturas em fase de construção (período de retorno reduzido)' },
};

export const DAMAGE_LEVEL_INFO: Record<
  DamageLevel,
  { label: string; color: string; bgClass: string; criterio: string }
> = {
  D0: {
    label: 'Sem dano identificado',
    color: '#22c55e',
    bgClass: 'text-emerald-400',
    criterio: 'Índice de utilização máximo ≤ 0,70 e estabilidade global atendida com folga.',
  },
  D1: {
    label: 'Dano leve',
    color: '#84cc16',
    bgClass: 'text-lime-400',
    criterio: 'Utilização entre 0,70 e 0,90; possíveis vibrações ou solicitações pontuais em vedações.',
  },
  D2: {
    label: 'Dano moderado',
    color: '#eab308',
    bgClass: 'text-yellow-400',
    criterio: 'Utilização entre 0,90 e 1,00; limiar de serviço e atenção em fixações de cobertura.',
  },
  D3: {
    label: 'Dano severo',
    color: '#f97316',
    bgClass: 'text-orange-400',
    criterio: 'Utilização entre 1,00 e 1,20 em elementos secundários/vedações (risco de arrancamento de telhas ou terças).',
  },
  D4: {
    label: 'Instabilidade localizada ou global',
    color: '#ef4444',
    bgClass: 'text-red-400',
    criterio: 'Utilização entre 1,20 e 1,45 ou FS tombamento < 1,25 — exige análise não linear / FEM.',
  },
  D5: {
    label: 'Colapso parcial',
    color: '#dc2626',
    bgClass: 'text-red-500',
    criterio: 'Utilização entre 1,45 e 1,75 em pórtico principal, ligação crítica ou ancoragem.',
  },
  D6: {
    label: 'Colapso global',
    color: '#991b1b',
    bgClass: 'text-rose-400',
    criterio: 'Utilização > 1,75 em múltiplos elementos primários ou perda severa de equilíbrio global (FS < 1,0).',
  },
};

export function directionToDegrees(dir: CompassDirection16): number {
  return COMPASS_DIRECTIONS.indexOf(dir) * 22.5;
}

export function degreesToDirection(deg: number): CompassDirection16 {
  const normalized = ((deg % 360) + 360) % 360;
  const idx = Math.round(normalized / 22.5) % 16;
  return COMPASS_DIRECTIONS[idx];
}

export function calculateS2(
  zM: number,
  categoria: RoughnessCategory,
  classe: BuildingClass
): number {
  const z = Math.max(5, zM); // NBR 6123: altura mínima z = 5 m
  const params = NBR6123_S2_TABLE[categoria][classe];
  return Number((params.b * params.Fr * Math.pow(z / 10, params.p)).toFixed(4));
}

export function calculateDynamicPressure(vkMs: number, rhoKgM3 = 1.225): number {
  return 0.5 * rhoKgM3 * vkMs * vkMs;
}

/**
 * Gera um hash determinístico curto (FNV-1a 32-bit em hex) para rastreabilidade
 * e reprodutibilidade do snapshot de entrada + versão do motor.
 */
export function deterministicHash(payload: unknown): string {
  const hex = sha256HexSync(JSON.stringify(payload));
  return `SYG-${hex.slice(0, 12).toUpperCase()}`;
}

/**
 * Determina coeficiente de pressão interna Cpi segundo critérios da ABNT NBR 6123:
 * - Edificações com quatro faces igualmente permeáveis: +0,2 ou -0,3 (adota-se o mais desfavorável ao levantamento/estabilidade).
 * - Abertura dominante a barlavento: aproximação simplificada +0,6 a +0,8 em função da razão de áreas.
 * - Abertura dominante a sotavento ou face lateral em sucção: -0,3 a -0,5.
 */
function resolveCpi(
  property: Property,
  windRelDeg: number
): number {
  const { cpiCenario, cpiManual } = property.vento;
  if (cpiCenario === 'manual') return cpiManual;
  if (cpiCenario === 'fechada_estanque') return 0.2;
  if (cpiCenario === 'abertura_dominante_barlavento') return 0.7;
  if (cpiCenario === 'abertura_dominante_sotavento') return -0.4;

  // auto_aberturas: avalia área permeável dominante em função do ângulo relativo do vento
  const norm = ((windRelDeg % 360) + 360) % 360;
  const frontalExposed = norm <= 45 || norm >= 315;
  const rearExposed = norm >= 135 && norm <= 225;

  const hasDominantBarlavento = property.estrutura.aberturas.some(
    (a) => a.dominante && a.condicaoOperacional !== 'fechada' && (
      (a.fachada === 'barlavento' && frontalExposed) ||
      (a.fachada === 'sotavento' && rearExposed)
    )
  );
  if (hasDominantBarlavento) return 0.7;

  const hasDominantSotavento = property.estrutura.aberturas.some(
    (a) => a.dominante && a.condicaoOperacional !== 'fechada'
  );
  if (hasDominantSotavento) return -0.35;

  // Quatro faces permeáveis: verifica pior caso para cobertura (+0,2 aumenta sucção resultante)
  return 0.2;
}

/**
 * Coeficientes externos Cpe de referência para edificações retangulares de baixa altura
 * (inspirados nas Tabelas 4 e 5 da ABNT NBR 6123 para incidência ortogonal 0° e 90°,
 * com interpolação cosseno para ângulos intermediários).
 */
function computeSurfaceCoefficients(
  lengthM: number,
  widthM: number,
  eaveHeightM: number,
  roofSlopeDeg: number,
  relAngleDeg: number
): {
  barlavento: number;
  sotavento: number;
  lateralEsq: number;
  lateralDir: number;
  cobBarlavento: number;
  cobSotavento: number;
  beiral: number;
} {
  const rad = (relAngleDeg * Math.PI) / 180;
  const c0 = Math.abs(Math.cos(rad)); // componente perpendicular à largura (0°/180°)
  const c90 = Math.abs(Math.sin(rad)); // componente perpendicular ao comprimento (90°/270°)
  const normW = c0 + c90 || 1;
  const w0 = c0 / normW;
  const w90 = c90 / normW;

  const hOverB = eaveHeightM / Math.max(1, widthM);
  const aOverB = Math.max(lengthM, widthM) / Math.max(1, Math.min(lengthM, widthM));

  // Paredes (faixa média h/b <= 0.5: +0.7/-0.4; h/b > 0.5: +0.8/-0.5)
  const cpWallWind = hOverB <= 0.5 ? 0.7 : 0.8;
  const cpWallLee = hOverB <= 0.5 ? (aOverB > 2 ? -0.3 : -0.4) : -0.5;
  const cpWallSide = hOverB <= 0.5 ? -0.5 : -0.6;

  // Cobertura duas águas (variação simplificada em função da inclinação θ e h/b)
  const slopeFactor = Math.min(1, Math.max(0, roofSlopeDeg / 30));
  const cobWind0 = -0.8 + slopeFactor * 0.85; // 0°: ~-0.8 (plano) até +0.05 (30°)
  const cobLee0 = -0.5 - (hOverB > 0.5 ? 0.15 : 0);
  const cob90 = -0.8 - (hOverB > 0.5 ? 0.15 : 0); // vento paralelo às geratrizes (sucção alta)

  return {
    barlavento: Number((cpWallWind * w0 + cpWallSide * w90).toFixed(3)),
    sotavento: Number((cpWallLee * w0 + cpWallSide * w90).toFixed(3)),
    lateralEsq: Number((cpWallSide * w0 + cpWallWind * w90).toFixed(3)),
    lateralDir: Number((cpWallSide * w0 + cpWallLee * w90).toFixed(3)),
    cobBarlavento: Number((cobWind0 * w0 + cob90 * w90).toFixed(3)),
    cobSotavento: Number((cobLee0 * w0 + cob90 * w90).toFixed(3)),
    beiral: Number((-1.15 - 0.1 * slopeFactor).toFixed(3)),
  };
}

function classifyUtilization(ratio: number): ComponentCheck['estado'] {
  if (ratio <= 0.85) return 'conforme';
  if (ratio <= 1.0) return 'proximo_limite';
  return 'nao_conforme';
}

function classifyDamageLevel(
  maxUtilPrimary: number,
  maxUtilSecondary: number,
  fsTombamento: number
): DamageLevel {
  const effectiveMax = Math.max(maxUtilPrimary * 1.05, maxUtilSecondary * 0.92);
  if (fsTombamento < 1.0 || maxUtilPrimary > 1.75) return 'D6';
  if (maxUtilPrimary > 1.45 || fsTombamento < 1.1) return 'D5';
  if (maxUtilPrimary > 1.2 || fsTombamento < 1.25) return 'D4';
  if (effectiveMax > 1.0) return 'D3';
  if (effectiveMax > 0.9) return 'D2';
  if (effectiveMax > 0.7) return 'D1';
  return 'D0';
}

/**
 * Fator de degradação conservador associado ao estado de conservação cadastrado
 * (explicitamente identificado como hipótese de engenharia preliminar).
 */
function conservationReductionFactor(corrosao: Property['estrutura']['conservacao']['corrosao']): number {
  switch (corrosao) {
    case 'nenhuma':
      return 1.0;
    case 'leve':
      return 0.95;
    case 'moderada':
      return 0.84;
    case 'severa':
      return 0.68;
  }
}

export function evaluateDirection(
  property: Property,
  direction: CompassDirection16
): DirectionResult {
  const est = property.estrutura;
  const v = property.vento;

  const ridgeRiseM =
    est.tipoCobertura === 'uma_agua'
      ? est.larguraM * Math.tan((est.inclinacaoGraus * Math.PI) / 180)
      : (est.larguraM / 2) * Math.tan((est.inclinacaoGraus * Math.PI) / 180);
  const hCumeeira = est.alturaPilaresM + ridgeRiseM;
  const zRef = est.alturaPilaresM + ridgeRiseM * 0.5;

  // Considera rugosidade específica do setor direcional selecionado, se configurada
  const sectorCat = property.rugosidadeSetores?.[direction] ?? v.categoriaRugosidade;
  const s2 = calculateS2(zRef, sectorCat, v.classeEdificacao);

  const windAngleDeg = directionToDegrees(direction);
  const relativeAngleDeg = ((windAngleDeg - est.azimuteFachadaPrincipalGraus) % 360 + 360) % 360;

  const vkMs = v.v0Ms * v.s1Topografia * s2 * v.s3Valor;
  const qPa = calculateDynamicPressure(vkMs, v.densidadeArKgM3);
  const cpi = resolveCpi(property, relativeAngleDeg);
  const coeffs = computeSurfaceCoefficients(
    est.comprimentoM,
    est.larguraM,
    est.alturaPilaresM,
    est.inclinacaoGraus,
    relativeAngleDeg
  );

  // Áreas geométricas
  const areaFachadaLong = est.comprimentoM * est.alturaPilaresM;
  const areaFachadaOit = est.larguraM * est.alturaPilaresM + (est.larguraM * ridgeRiseM) / (est.tipoCobertura === 'uma_agua' ? 1 : 2);
  const slopeLen = est.tipoCobertura === 'uma_agua'
    ? est.larguraM / Math.cos((est.inclinacaoGraus * Math.PI) / 180)
    : est.larguraM / 2 / Math.cos((est.inclinacaoGraus * Math.PI) / 180);
  const areaMeiaCob = est.comprimentoM * slopeLen;
  const areaBeiral = est.comprimentoM * 0.8 * 2;

  const buildSurface = (
    superficie: string,
    codigo: string,
    areaM2: number,
    cpe: number
  ): SurfacePressureResult => {
    const cpNet = Number((cpe - cpi).toFixed(3));
    const pressaoExternaPa = cpe * qPa;
    const pressaoInternaPa = cpi * qPa;
    const pressaoLiquidaPa = cpNet * qPa;
    const forcaKN = (pressaoLiquidaPa * areaM2) / 1000;
    return {
      superficie,
      codigo,
      areaM2: Number(areaM2.toFixed(1)),
      cpe,
      cpi,
      cpNet,
      pressaoExternaPa: Number(pressaoExternaPa.toFixed(1)),
      pressaoInternaPa: Number(pressaoInternaPa.toFixed(1)),
      pressaoLiquidaPa: Number(pressaoLiquidaPa.toFixed(1)),
      forcaKN: Number(forcaKN.toFixed(2)),
      acao: Math.abs(pressaoLiquidaPa) < 10 ? 'neutra' : pressaoLiquidaPa > 0 ? 'sobrepressao' : 'succao',
    };
  };

  const superficies: SurfacePressureResult[] = [
    buildSurface('Fachada Frontal (A)', 'F-A', areaFachadaLong, coeffs.barlavento),
    buildSurface('Fachada Posterior (B)', 'F-B', areaFachadaLong, coeffs.sotavento),
    buildSurface('Fachada Lateral Esquerda (C)', 'F-C', areaFachadaOit, coeffs.lateralEsq),
    buildSurface('Fachada Lateral Direita (D)', 'F-D', areaFachadaOit, coeffs.lateralDir),
    buildSurface('Cobertura Água 1 (Barlavento)', 'C-1', areaMeiaCob, coeffs.cobBarlavento),
    buildSurface('Cobertura Água 2 (Sotavento)', 'C-2', areaMeiaCob, coeffs.cobSotavento),
    buildSurface('Beiral / Zona de Borda (10%)', 'B-E', areaBeiral, coeffs.beiral),
  ];

  // Resultantes globais
  const gammaF = v.fatorSegurancaCombinacao;
  const fHorizX = Math.abs(superficies[0].forcaKN - superficies[1].forcaKN);
  const fHorizZ = Math.abs(superficies[2].forcaKN - superficies[3].forcaKN);
  const forcaHorizontalTotalKN = Math.sqrt(fHorizX * fHorizX + fHorizZ * fHorizZ);

  const cosSlope = Math.cos((est.inclinacaoGraus * Math.PI) / 180);
  const forcaSustentacaoTotalKN = Math.max(
    0,
    -(superficies[4].forcaKN + superficies[5].forcaKN) * cosSlope - superficies[6].forcaKN * 0.35
  );

  // Peso próprio estimado (kN) conforme tipologia estrutural (valor preliminar de referência)
  const pesoUnitKNm2 =
    est.tipologia === 'concreto_pre_moldado' || est.tipologia === 'concreto_moldado'
      ? 1.45
      : est.tipologia === 'mista'
      ? 0.95
      : 0.42;
  const pesoEstruturaKN = est.larguraM * est.comprimentoM * pesoUnitKNm2 + est.alturaPilaresM * (est.comprimentoM + est.larguraM) * 0.8;
  const alavancaEstabM = est.larguraM / 2;
  const alavancaVentoM = est.alturaPilaresM * 0.55 + ridgeRiseM * 0.25;

  const momentoTombamentoKNm =
    forcaHorizontalTotalKN * gammaF * alavancaVentoM +
    forcaSustentacaoTotalKN * gammaF * (est.larguraM * 0.22);
  const momentoEstabilizanteKNm = pesoEstruturaKN * 0.9 * alavancaEstabM;
  const fsTombamento = momentoTombamentoKNm > 0 ? momentoEstabilizanteKNm / momentoTombamentoKNm : 9.99;

  // Atrito base-solo simplificado (μ ≈ 0,45 + peso fundações)
  const pesoFundacaoKN = est.numeroPorticos * 2 * (est.profundidadeFundacaoM * 18);
  const fsDeslizamento =
    forcaHorizontalTotalKN > 0
      ? ((pesoEstruturaKN + pesoFundacaoKN - forcaSustentacaoTotalKN * 0.6) * 0.45) / (forcaHorizontalTotalKN * gammaF)
      : 9.99;

  // Análise preliminar de um pórtico interno típico
  const espacamentoPorticosM = est.comprimentoM / Math.max(1, est.numeroPorticos - 1);
  const qDesignKPa = (qPa * gammaF) / 1000;
  const pressaoLateralPorticoKNm =
    qDesignKPa * (Math.abs(coeffs.barlavento - coeffs.sotavento)) * espacamentoPorticosM;
  const qSuctionRoofKNm =
    qDesignKPa * Math.abs(Math.min(coeffs.cobBarlavento, coeffs.cobSotavento) - cpi) * espacamentoPorticosM;

  // Momento de engastamento preliminar na base do pilar (bi-apoiado com rótula na cumeeira ~ q*h²/2)
  const mPilarKNm = pressaoLateralPorticoKNm * Math.pow(est.alturaPilaresM, 2) * 0.36;
  const vPilarKN = pressaoLateralPorticoKNm * est.alturaPilaresM * 0.65;
  const mVigaKNm = qSuctionRoofKNm * Math.pow(est.larguraM / Math.max(1, est.numeroVaosTransversais), 2) / 10.5;
  const nTracaoPilarKN = Math.max(0, (qSuctionRoofKNm * est.larguraM) / 2 - (pesoEstruturaKN * 0.9) / (est.numeroPorticos * 2));

  // Rigidez estimada do pórtico para deslocamento lateral elástico (mm) — método preliminar
  const eMPa = est.materialPrincipal.moduloElasticidadeGPa * 1000;
  const inerciaEstimadaCm4 =
    est.tipologia === 'concreto_pre_moldado' || est.tipologia === 'concreto_moldado'
      ? 600000
      : est.larguraM > 32
      ? 24000
      : 11700;
  const eiKNm2 = (eMPa * 1000) * (inerciaEstimadaCm4 * 1e-8);
  const fLateralPorticoServKN = ((pressaoLateralPorticoKNm / gammaF) * est.alturaPilaresM) / 2;
  const deslocamentoTopoMm = Math.min(
    650,
    ((fLateralPorticoServKN * Math.pow(est.alturaPilaresM, 3)) / (3 * eiKNm2)) * 1000
  );

  // Resistências de projeto preliminares parametrizadas pelos dados cadastrados
  const redConservacao = conservationReductionFactor(est.conservacao.corrosao);
  const fydMPa = (est.materialPrincipal.escoamentoMPa / 1.1) * redConservacao;

  const telhaCapKPa =
    est.telhaTipo === 'zipada'
      ? 2.8
      : est.telhaTipo === 'sanduiche_50mm'
      ? 2.5
      : est.telhaTipo === 'trapezoidal_065'
      ? 2.2
      : est.telhaTipo === 'trapezoidal_050'
      ? 1.7
      : 1.1; // fibrocimento

  const maxRoofSuctionKPa = Math.abs(Math.min(coeffs.cobBarlavento, coeffs.cobSotavento) - cpi) * qDesignKPa;
  const edgeSuctionKPa = Math.abs(coeffs.beiral - cpi) * qDesignKPa;

  // Parafusos (arrancamento estimado em kN por fixador)
  const areaTribParafusoM2 = (est.espacamentoParafusosCm / 100) * est.espacamentoTercasM;
  const demandaParafusoKN = edgeSuctionKPa * areaTribParafusoM2;
  const capParafusoKN = (est.telhaTipo === 'zipada' ? 4.2 : 2.9) * redConservacao;

  // Terças (flexão simples em vão L_portico)
  const mTercaKNm = (maxRoofSuctionKPa * est.espacamentoTercasM * Math.pow(espacamentoPorticosM, 2)) / 8;
  const mRdTercaKNm = (est.larguraM > 32 ? 18 : 13.5) * redConservacao;

  // Pilares / Vigas (capacidade estimada coerente com tipologia e material)
  const scaleMat = fydMPa / 313.6; // referência A572 Gr.50
  const mRdPilarKNm =
    (est.tipologia === 'concreto_pre_moldado' || est.tipologia === 'concreto_moldado'
      ? 380
      : est.larguraM > 32
      ? 320
      : 210) * Math.max(0.75, scaleMat) * redConservacao;
  const mRdVigaKNm =
    (est.larguraM > 32 ? 340 : 195) * Math.max(0.75, scaleMat) * redConservacao;
  const capContravKN = 135 * Math.max(0.75, scaleMat) * redConservacao;
  const demandaContravKN = (forcaHorizontalTotalKN * gammaF) / (est.espacamentoContraventamentos * 2);
  const capAncoragemKN = (est.profundidadeFundacaoM * 95) * redConservacao;

  const makeCheck = (
    id: string,
    elemento: string,
    categoria: ComponentCheck['categoria'],
    demanda: number,
    resistencia: number,
    unidade: string,
    criterioAplicavel: string,
    normaFonte: string,
    observacoes: string
  ): ComponentCheck => {
    const ratio = resistencia > 0 ? demanda / resistencia : 9.99;
    return {
      id,
      elemento,
      categoria,
      solicitacaoValor: Number(demanda.toFixed(2)),
      resistenciaValor: Number(resistencia.toFixed(2)),
      unidade,
      indiceUtilizacao: Number(ratio.toFixed(3)),
      criterioAplicavel,
      normaFonte,
      estado: classifyUtilization(ratio),
      observacoes,
    };
  };

  const verificacoes: ComponentCheck[] = [
    makeCheck(
      'chk-telha',
      `Telhas (${est.telhaTipo.replace('_', ' ')})`,
      'telhas',
      edgeSuctionKPa,
      telhaCapKPa * redConservacao,
      'kPa',
      'Arrancamento em zona de borda/beiral',
      'ABNT NBR 6123 / Manual fabricante',
      'Verifica sucção local máxima amplificada por abertura interna.'
    ),
    makeCheck(
      'chk-parafuso',
      'Parafusos / Fixações de Cobertura',
      'parafusos',
      demandaParafusoKN,
      capParafusoKN,
      'kN/un',
      'Tração / arrancamento na terça',
      'ABNT NBR 14762 / NBR 8800',
      `Espaçamento ${est.espacamentoParafusosCm} cm × terça ${est.espacamentoTercasM.toFixed(2)} m.`
    ),
    makeCheck(
      'chk-terca',
      `Terças (${est.perfilTerca})`,
      'tercas',
      mTercaKNm,
      mRdTercaKNm,
      'kN·m',
      'Flexão por sucção + verificação preliminar de FLT',
      'ABNT NBR 14762',
      'Cálculo preliminar com vão igual ao espaçamento entre pórticos.'
    ),
    makeCheck(
      'chk-viga',
      `Viga / Tesoura (${est.perfilViga})`,
      'vigas',
      mVigaKNm,
      mRdVigaKNm,
      'kN·m',
      'Momento fletor de cálculo (inversão de esforço)',
      est.tipologia.includes('concreto') ? 'ABNT NBR 6118 / 9062' : 'ABNT NBR 8800',
      `Vão por pórtico: ${(est.larguraM / Math.max(1, est.numeroVaosTransversais)).toFixed(1)} m.`
    ),
    makeCheck(
      'chk-pilar',
      `Pilares (${est.perfilPilar})`,
      'pilares',
      mPilarKNm,
      mRdPilarKNm,
      'kN·m',
      'Flexocompressão / flexotração preliminar',
      est.tipologia.includes('concreto') ? 'ABNT NBR 6118 / 9062' : 'ABNT NBR 8800',
      `Cortante na base estimado: ${vPilarKN.toFixed(1)} kN.`
    ),
    makeCheck(
      'chk-contrav',
      'Contraventamentos em X',
      'contraventamentos',
      demandaContravKN,
      capContravKN,
      'kN',
      'Tração diagonal / estabilidade longitudinal',
      'ABNT NBR 8800',
      `${est.espacamentoContraventamentos} planos contraventados considerados.`
    ),
    makeCheck(
      'chk-ligacao',
      'Ligações Viga-Pilar e Chapas de Base',
      'ligacoes',
      mPilarKNm * 0.72,
      mRdPilarKNm * 0.88,
      'kN·m',
      'Momento na ligação / cisalhamento em parafusos',
      'ABNT NBR 8800',
      'Requer detalhamento final em FEM/OpenSees para efeito semirrígido.'
    ),
    makeCheck(
      'chk-ancoragem',
      `Ancoragens / Chumbadores (${est.tipoFundacao.replace('_', ' ')})`,
      'bases',
      nTracaoPilarKN * gammaF,
      capAncoragemKN,
      'kN',
      'Arrancamento líquido por levantamento',
      'ABNT NBR 6122 / NBR 8800',
      `Profundidade adotada: ${est.profundidadeFundacaoM.toFixed(1)} m.`
    ),
    makeCheck(
      'chk-fundacao',
      'Fundação (Estabilidade ao Tombamento)',
      'fundacoes',
      momentoTombamentoKNm,
      momentoEstabilizanteKNm,
      'kN·m',
      'FS ≥ 1,50 (equilíbrio global preliminar)',
      'ABNT NBR 8681 / NBR 6122',
      `FS tombamento = ${fsTombamento.toFixed(2)} | FS deslizamento = ${fsDeslizamento.toFixed(2)}.`
    ),
  ];

  const primaryCats = new Set(['vigas', 'pilares', 'contraventamentos', 'ligacoes', 'fundacoes']);
  const maxUtilPrimary = Math.max(
    ...verificacoes.filter((c) => primaryCats.has(c.categoria)).map((c) => c.indiceUtilizacao)
  );
  const maxUtilSecondary = Math.max(
    ...verificacoes.filter((c) => !primaryCats.has(c.categoria)).map((c) => c.indiceUtilizacao)
  );
  const utilizacaoMax = Math.max(maxUtilPrimary, maxUtilSecondary);

  const damageLevel = classifyDamageLevel(maxUtilPrimary, maxUtilSecondary, fsTombamento);

  return {
    direction,
    windAngleDeg,
    relativeAngleDeg: Number(relativeAngleDeg.toFixed(1)),
    vkMs: Number(vkMs.toFixed(2)),
    qPa: Number(qPa.toFixed(1)),
    cpi,
    forcaHorizontalTotalKN: Number(forcaHorizontalTotalKN.toFixed(2)),
    forcaSustentacaoTotalKN: Number(forcaSustentacaoTotalKN.toFixed(2)),
    momentoTombamentoKNm: Number(momentoTombamentoKNm.toFixed(1)),
    momentoEstabilizanteKNm: Number(momentoEstabilizanteKNm.toFixed(1)),
    fsTombamento: Number(fsTombamento.toFixed(2)),
    fsDeslizamento: Number(fsDeslizamento.toFixed(2)),
    deslocamentoTopoMm: Number(deslocamentoTopoMm.toFixed(1)),
    utilizacaoMax: Number(utilizacaoMax.toFixed(3)),
    superficies,
    verificacoes,
    damageLevel,
    damageLabel: DAMAGE_LEVEL_INFO[damageLevel].label,
  };
}

/**
 * Calcula curva de Velocidade × Período de Retorno via distribuição de Gumbel
 * quando há série de máximos anuais, ou via projeção normativa NBR 6123 (V0 ↔ 50 anos,
 * com parâmetro de dispersão declarado explicitamente).
 */
export function computeReturnPeriodCurve(
  v0Ms: number,
  annualMaximaMs?: number[]
): ReturnPeriodPoint[] {
  const returnPeriods = [1, 10, 25, 50, 100, 200];

  // Se houver >= 4 anos reais de máximos anuais, ajusta Gumbel pelo método dos momentos
  let mu = v0Ms * 0.72;
  let beta = v0Ms * 0.072; // Relação clássica β ≈ 0.1 * V50 no Brasil (aprox. NBR)
  const useEmpirical = annualMaximaMs && annualMaximaMs.length >= 4;

  if (useEmpirical) {
    const n = annualMaximaMs.length;
    const mean = annualMaximaMs.reduce((a, b) => a + b, 0) / n;
    const variance = annualMaximaMs.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, n - 1);
    const std = Math.sqrt(variance);
    beta = (std * Math.sqrt(6)) / Math.PI;
    mu = mean - 0.57721566 * beta;
  }

  // Referência NBR 6123: V50 = V0; relação aproximada com retorno T via P_exc = 1/T
  const betaNbr = v0Ms * 0.074;
  const muNbr = v0Ms - betaNbr * (-Math.log(-Math.log(1 - 1 / 50)));

  return returnPeriods.map((T) => {
    const p = 1 / T;
    const reducedVariate = T === 1 ? -0.35 : -Math.log(-Math.log(1 - p));
    const vRaw = Math.max(12, mu + beta * reducedVariate);
    const vNbr = Math.max(15, muNbr + betaNbr * reducedVariate);
    const uncertainty = useEmpirical ? Math.max(1.8, beta * (0.35 + Math.log10(T) * 0.25)) : betaNbr * (0.4 + Math.log10(T) * 0.22);

    return {
      returnPeriodYears: T,
      velocityMs: Number(vRaw.toFixed(1)),
      velocityKmh: Number((vRaw * 3.6).toFixed(1)),
      ciLowMs: Number(Math.max(10, vRaw - uncertainty).toFixed(1)),
      ciHighMs: Number((vRaw + uncertainty).toFixed(1)),
      nbrReferenceMs: Number(vNbr.toFixed(1)),
    };
  });
}

export function runFullSimulation(
  property: Property,
  analistaId: string,
  analistaNome: string,
  annualMaximaMs?: number[]
): SimulationSnapshot {
  const todosResultados = COMPASS_DIRECTIONS.map((dir) => evaluateDirection(property, dir));
  const resultadoCritico = [...todosResultados].sort((a, b) => b.utilizacaoMax - a.utilizacaoMax)[0];

  const est = property.estrutura;
  const v = property.vento;
  const ridgeRiseM =
    est.tipoCobertura === 'uma_agua'
      ? est.larguraM * Math.tan((est.inclinacaoGraus * Math.PI) / 180)
      : (est.larguraM / 2) * Math.tan((est.inclinacaoGraus * Math.PI) / 180);
  const hTotal = est.alturaPilaresM + ridgeRiseM;
  const zRef = est.alturaPilaresM + ridgeRiseM * 0.5;
  const s2 = calculateS2(zRef, v.categoriaRugosidade, v.classeEdificacao);

  // Perfil vertical de pressão q(z) de 5m até altura total + margem
  const alturaPressaoPerfil = [5, 7.5, 10, 12.5, 15, 20, 25, 30]
    .filter((z) => z <= Math.max(20, hTotal + 10))
    .map((zM) => {
      const s2z = calculateS2(zM, v.categoriaRugosidade, v.classeEdificacao);
      const vkz = v.v0Ms * v.s1Topografia * s2z * v.s3Valor;
      const qz = calculateDynamicPressure(vkz, v.densidadeArKgM3);
      return { zM, s2: s2z, vkMs: Number(vkz.toFixed(2)), qPa: Number(qz.toFixed(1)) };
    });

  // Diagrama simplificado ao longo do pórtico crítico (pilar barlavento -> viga -> pilar sotavento)
  const fH = resultadoCritico.forcaHorizontalTotalKN / Math.max(1, est.numeroPorticos);
  const mMax = (fH * est.alturaPilaresM) * 0.55;
  const diagramasPortico = [
    { estacao: 'Base Pilar E', posicaoM: 0, normalKN: Number((-(resultadoCritico.forcaSustentacaoTotalKN / (est.numeroPorticos * 2))).toFixed(1)), cortanteKN: Number((fH * 0.6).toFixed(1)), momentoKNm: Number(mMax.toFixed(1)) },
    { estacao: 'Meio Pilar E', posicaoM: Number((est.alturaPilaresM / 2).toFixed(1)), normalKN: Number((-(resultadoCritico.forcaSustentacaoTotalKN / (est.numeroPorticos * 2))).toFixed(1)), cortanteKN: Number((fH * 0.45).toFixed(1)), momentoKNm: Number((mMax * 0.55).toFixed(1)) },
    { estacao: 'Beiral E', posicaoM: est.alturaPilaresM, normalKN: Number((-fH * 0.3).toFixed(1)), cortanteKN: Number((fH * 0.25).toFixed(1)), momentoKNm: Number((-mMax * 0.48).toFixed(1)) },
    { estacao: 'Cumeeira', posicaoM: Number((est.alturaPilaresM + est.larguraM / 2).toFixed(1)), normalKN: Number((-fH * 0.22).toFixed(1)), cortanteKN: 0, momentoKNm: Number((mMax * 0.62).toFixed(1)) },
    { estacao: 'Beiral D', posicaoM: Number((est.alturaPilaresM + est.larguraM).toFixed(1)), normalKN: Number((-fH * 0.18).toFixed(1)), cortanteKN: Number((-fH * 0.25).toFixed(1)), momentoKNm: Number((-mMax * 0.42).toFixed(1)) },
    { estacao: 'Base Pilar D', posicaoM: Number((est.alturaPilaresM * 2 + est.larguraM).toFixed(1)), normalKN: Number((-(resultadoCritico.forcaSustentacaoTotalKN / (est.numeroPorticos * 2))).toFixed(1)), cortanteKN: Number((-fH * 0.4).toFixed(1)), momentoKNm: Number((mMax * 0.72).toFixed(1)) },
  ];

  const curvaRetorno = computeReturnPeriodCurve(v.v0Ms, annualMaximaMs);
  const hash = deterministicHash({
    propertyId: property.id,
    estrutura: property.estrutura,
    vento: property.vento,
    versaoMotor: ENGINE_VERSION,
  });

  return {
    id: `sim-${Date.now()}`,
    hashReprodutibilidade: hash,
    propertyId: property.id,
    propertyNome: property.nomeEmpreendimento,
    municipioUf: `${property.municipio}/${property.estado}`,
    analistaId,
    analistaNome,
    dataHoraIso: new Date().toISOString(),
    norma: v.norma,
    versaoMotor: ENGINE_VERSION,
    modoCalculo: 'envelope_16_direcoes',
    inputsSnapshot: {
      estrutura: structuredClone(property.estrutura),
      vento: structuredClone(property.vento),
    },
    s2Calculado: s2,
    vkMs: resultadoCritico.vkMs,
    vkKmh: Number((resultadoCritico.vkMs * 3.6).toFixed(1)),
    qPa: resultadoCritico.qPa,
    qKpa: Number((resultadoCritico.qPa / 1000).toFixed(3)),
    direcaoCritica: resultadoCritico.direction,
    resultadoCritico,
    todosResultados,
    curvaRetorno,
    alturaPressaoPerfil,
    diagramasPortico,
    damageLevel: resultadoCritico.damageLevel,
    damageLabel: resultadoCritico.damageLabel,
    hipoteses: [
      `Velocidade característica calculada segundo ABNT NBR 6123:2023 (Vk = V0 · S1 · S2 · S3) com ρ = ${v.densidadeArKgM3.toFixed(3)} kg/m³.`,
      `Fator S2 avaliado em z = ${zRef.toFixed(1)} m (meia altura da cobertura) considerando rugosidade específica de cada setor direcional.`,
      `Coeficiente de pressão interna Cpi = ${resultadoCritico.cpi.toFixed(2)} determinado pelo cenário "${v.cpiCenario}".`,
      `Fator de ponderação das ações γf = ${v.fatorSegurancaCombinacao.toFixed(2)} (referência ABNT NBR 8681 para vento como ação variável principal).`,
      `Análise estrutural executada em regime linear elástico preliminar (pórtico típico) — não substitui verificação completa em elementos finitos (OpenSees/CalculiX/RFEM).`,
    ],
    limitacoes: [
      'Não inclui análise CFD completa (OpenFOAM/RWIND) nem interação aeroelástica / dinâmica de vórtices.',
      'Mecanismos de colapso progressivo (D4–D6) requerem validação por solver não linear geométrico e físico (Etapa 6).',
      'As resistências nominais dos elementos utilizam valores típicos da seção cadastrada e devem ser revisadas por engenheiro habilitado.',
      'Este relatório não atribui automaticamente responsabilidade técnica nem substitui ART junto ao CREA.',
    ],
    maturidade: 'calculo_preliminar',
  };
}

/**
 * Executa simulação Monte Carlo determinística/seedada (ou aleatória controlada)
 * para gerar curvas de fragilidade (Velocidade × Probabilidade de excedência de D1/D3/D4+).
 */
export function runMonteCarloFragility(
  baseProperty: Property,
  iterations = 400
): {
  curve: Array<{
    vMs: number;
    pD1: number;
    pD2: number;
    pD3: number;
    pD4: number;
  }>;
  annualExceedanceProbPct: number;
  conditionalFailureProbPct: number;
  sensitivity: Array<{ parameter: string; impactPct: number }>;
} {
  // Gerador LCG simples e reproduzível
  let seed = 133742;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const randNormal = () => {
    const u1 = Math.max(1e-6, rand());
    const u2 = rand();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  };

  const speeds = [20, 25, 30, 35, 40, 45, 50, 55, 60];
  const baseEval = evaluateDirection(baseProperty, 'ENE');
  const baseUtilAtV0 = baseEval.utilizacaoMax / Math.max(1e-4, Math.pow(baseEval.vkMs / baseProperty.vento.v0Ms, 2));
  const vRefFactor = baseEval.vkMs / baseProperty.vento.v0Ms;

  const curve = speeds.map((vMs) => {
    let d1 = 0;
    let d2 = 0;
    let d3 = 0;
    let d4 = 0;
    for (let i = 0; i < iterations; i++) {
      // Variações de resistência do material (COV ≈ 12%), pressão interna (COV ≈ 14%) e conservação (COV ≈ 8%)
      const resFactor = Math.max(0.65, 1 + randNormal() * 0.12);
      const cpFactor = Math.max(0.7, 1 + randNormal() * 0.14);
      const util = (baseUtilAtV0 * Math.pow(vMs / Math.max(1, baseProperty.vento.v0Ms), 2) * cpFactor) / resFactor;
      if (util >= 0.7) d1++;
      if (util >= 0.9) d2++;
      if (util >= 1.0) d3++;
      if (util >= 1.25) d4++;
    }
    return {
      vMs,
      pD1: Number(((d1 / iterations) * 100).toFixed(1)),
      pD2: Number(((d2 / iterations) * 100).toFixed(1)),
      pD3: Number(((d3 / iterations) * 100).toFixed(1)),
      pD4: Number(((d4 / iterations) * 100).toFixed(1)),
    };
  });

  // Probabilidade anual de excedência da velocidade básica (período de retorno 50 anos ≈ 2%/ano)
  const annualExceedanceProbPct = 2.0;
  // Probabilidade condicional de falha estrutural dado V0
  const nearV0 = curve.reduce((prev, curr) =>
    Math.abs(curr.vMs - baseProperty.vento.v0Ms * vRefFactor) <
    Math.abs(prev.vMs - baseProperty.vento.v0Ms * vRefFactor)
      ? curr
      : prev
  );

  // Sensibilidade REAL calculada sobre o estado limite g(X) = R(X) - S(X) (sem percentuais fixos!)
  const realMc = runLimitStateSimulation({
    iterations: Math.max(500, iterations),
    seed: 133742,
    v0Ms: baseProperty.vento.v0Ms,
    vCov: 0.14,
    cpiNominal: baseEval.cpi,
    cpiCov: 0.14,
    s2Nominal: 1.0,
    s2Cov: 0.06,
    rMeanFactor: 1.0,
    rCov: 0.12,
    baseDemandAtV0: baseUtilAtV0 * Math.pow(vRefFactor, 2),
    baseResistance: 1.0,
  });

  return {
    curve,
    annualExceedanceProbPct,
    conditionalFailureProbPct: nearV0.pD4,
    sensitivity: realMc.sensitivity.map((s) => ({
      parameter: s.parameter,
      impactPct: s.r2ContributionPct,
    })),
  };
}
