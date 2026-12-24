import { Property } from '../../types/sygma';

export const UNITS_MODULE_ID = 'SYGMA-V2-UNITS-VALIDATOR';
export const UNITS_MODULE_VERSION = '2.0.0-A';

export type ValidationSeverity = 'ERRO' | 'ALERTA' | 'INFORMACAO';

export interface ValidationIssue {
  code: string;
  severity: ValidationSeverity;
  campo: string;
  mensagem: string;
  referencia?: string;
}

export interface ValidationResult {
  valid: boolean; // false se houver qualquer ERRO
  issues: ValidationIssue[];
  errorCount: number;
  warningCount: number;
  infoCount: number;
}

/**
 * Sistema central de conversões dimensionais exatas (SI).
 * Impede fatores aproximados espalhados pelos componentes.
 */
export const Units = {
  kmhToMs(kmh: number): number {
    return kmh / 3.6;
  },
  msToKmh(ms: number): number {
    return ms * 3.6;
  },
  paToKpa(pa: number): number {
    return pa / 1000;
  },
  kpaToPa(kpa: number): number {
    return kpa * 1000;
  },
  paToMpa(pa: number): number {
    return pa / 1e6;
  },
  mpaToPa(mpa: number): number {
    return mpa * 1e6;
  },
  gpaToPa(gpa: number): number {
    return gpa * 1e9;
  },
  nToKn(n: number): number {
    return n / 1000;
  },
  knToN(kn: number): number {
    return kn * 1000;
  },
  knToTf(kn: number): number {
    return kn / 9.80665;
  },
  tfToKn(tf: number): number {
    return tf * 9.80665;
  },
  nmToKnm(nm: number): number {
    return nm / 1000;
  },
  knmToNm(knm: number): number {
    return knm * 1000;
  },
  mToMm(m: number): number {
    return m * 1000;
  },
  mmToM(mm: number): number {
    return mm / 1000;
  },
  cm4ToM4(cm4: number): number {
    return cm4 * 1e-8;
  },
  cm2ToM2(cm2: number): number {
    return cm2 * 1e-4;
  },
  cm3ToM3(cm3: number): number {
    return cm3 * 1e-6;
  },
  /** Normalização angular modular estrita para [0, 360) */
  normalizeAngleDeg(deg: number): number {
    const m = ((deg % 360) + 360) % 360;
    return m === 360 || Object.is(m, -0) ? 0 : m;
  },
  degToRad(deg: number): number {
    return (deg * Math.PI) / 180;
  },
  radToDeg(rad: number): number {
    return (rad * 180) / Math.PI;
  },
} as const;

export function rectAreaM2(widthM: number, lengthM: number): number {
  if (!Number.isFinite(widthM) || !Number.isFinite(lengthM) || widthM <= 0 || lengthM <= 0) {
    throw new Error('Dimensões inválidas: largura e comprimento devem ser > 0.');
  }
  return widthM * lengthM;
}

export function boxVolumeM3(widthM: number, lengthM: number, heightM: number): number {
  if (
    !Number.isFinite(widthM) ||
    !Number.isFinite(lengthM) ||
    !Number.isFinite(heightM) ||
    widthM <= 0 ||
    lengthM <= 0 ||
    heightM <= 0
  ) {
    throw new Error('Dimensões inválidas: b, L e h devem ser > 0.');
  }
  return widthM * lengthM * heightM;
}

/** Pressão dinâmica exata q = 0.5 * rho * Vk² (Pa) com guarda dimensional */
export function dynamicPressureStrictPa(vkMs: number, rhoKgM3: number): number {
  if (!Number.isFinite(vkMs) || vkMs <= 0) {
    throw new Error(`Velocidade inválida (Vk=${vkMs} m/s). Deve ser estritamente positiva (Vk > 0).`);
  }
  if (!Number.isFinite(rhoKgM3) || rhoKgM3 <= 0) {
    throw new Error(`Massa específica do ar inválida (rho=${rhoKgM3} kg/m³). Deve ser > 0.`);
  }
  return 0.5 * rhoKgM3 * vkMs * vkMs;
}

/** Pressão líquida exata p = q * (Cpe - Cpi) (Pa) */
export function netPressurePa(qPa: number, cpe: number, cpi: number): number {
  if (!Number.isFinite(qPa) || qPa < 0) {
    throw new Error(`Pressão dinâmica inválida (q=${qPa} Pa). Deve ser >= 0.`);
  }
  if (!Number.isFinite(cpe) || !Number.isFinite(cpi)) {
    throw new Error('Coeficientes Cpe/Cpi inválidos (NaN ou infinito).');
  }
  return qPa * (cpe - cpi);
}

/** Verifica consistência geométrica das aberturas em uma fachada */
export function validateFacadeOpenings(facadeAreaM2: number, openingAreasM2: number[]): boolean {
  if (!Number.isFinite(facadeAreaM2) || facadeAreaM2 <= 0) return false;
  const sum = openingAreasM2.reduce((acc, a) => acc + (Number.isFinite(a) && a >= 0 ? a : Infinity), 0);
  return sum <= facadeAreaM2;
}

/**
 * Implementação SHA-256 síncrona pura em TypeScript (offline, determinística,
 * compatível com file:// / pendrive sem depender de WebCrypto async).
 */
export function sha256HexSync(message: string): string {
  const bytes = new TextEncoder().encode(message);
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);

  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const W = new Uint32Array(64);
  const rotr = (n: number, b: number) => (n >>> b) | (n << (32 - b));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) W[i] = view.getUint32(offset + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
      const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }

    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e;
      e = (d + temp1) >>> 0;
      d = c; c = b; b = a;
      a = (temp1 + temp2) >>> 0;
    }

    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }

  return Array.from(H)
    .map((v) => v.toString(16).padStart(8, '0'))
    .join('');
}

/**
 * Validação centralizada de entradas antes de qualquer cálculo normativo/estrutural.
 */
export function validatePropertyInputs(property: Property): ValidationResult {
  const issues: ValidationIssue[] = [];
  const est = property.estrutura;
  const v = property.vento;

  const push = (code: string, severity: ValidationSeverity, campo: string, mensagem: string, referencia?: string) => {
    issues.push({ code, severity, campo, mensagem, referencia });
  };

  // Parâmetros de vento
  if (!Number.isFinite(v.v0Ms) || v.v0Ms <= 0) {
    push('VAL-V0-01', 'ERRO', 'vento.v0Ms', 'Velocidade básica V0 deve ser estritamente positiva (> 0 m/s).', 'ABNT NBR 6123');
  } else if (v.v0Ms < 25 || v.v0Ms > 55) {
    push('VAL-V0-02', 'ALERTA', 'vento.v0Ms', `V0 = ${v.v0Ms.toFixed(1)} m/s fora da faixa típica das isopletas brasileiras (30–50 m/s). Confirme origem oficial.`, 'ABNT NBR 6123');
  }

  if (!Number.isFinite(v.densidadeArKgM3) || v.densidadeArKgM3 <= 0) {
    push('VAL-RHO-01', 'ERRO', 'vento.densidadeArKgM3', 'Massa específica do ar (ρ) deve ser > 0 kg/m³.', 'Física básica');
  }

  if (!Number.isFinite(v.s1Topografia) || v.s1Topografia < 0.7 || v.s1Topografia > 2.0) {
    push('VAL-S1-01', 'ERRO', 'vento.s1Topografia', 'Fator topográfico S1 fora do domínio físico admissível (0,70–2,00).', 'ABNT NBR 6123');
  } else if (v.s1Topografia !== 1.0 && v.s1Descricao === 'plano') {
    push('VAL-S1-02', 'ALERTA', 'vento.s1Topografia', 'Terreno marcado como "plano", mas S1 ≠ 1,00. Registre a origem do valor.', 'ABNT NBR 6123');
  }

  // Correspondência S3
  const expectedS3: Record<number, number> = { 1: 1.1, 2: 1.0, 3: 0.95, 4: 0.88, 5: 0.83 };
  if (Math.abs(v.s3Valor - (expectedS3[v.grupoS3] ?? 1.0)) > 0.005) {
    push(
      'VAL-S3-01',
      'ALERTA',
      'vento.s3Valor',
      `Valor S3 (${v.s3Valor.toFixed(2)}) difere da referência típica do Grupo ${v.grupoS3} (${expectedS3[v.grupoS3]?.toFixed(2)}). Confirme justificativa normativa.`,
      'ABNT NBR 6123 Tabela 3'
    );
  }

  // Geometria
  if (est.comprimentoM <= 0 || est.larguraM <= 0 || est.alturaPilaresM <= 0) {
    push('VAL-GEO-01', 'ERRO', 'estrutura.dimensoes', 'Comprimento, largura e altura dos pilares devem ser > 0 m.');
  }
  if (est.inclinacaoGraus < 0 || est.inclinacaoGraus >= 75) {
    push('VAL-GEO-02', 'ERRO', 'estrutura.inclinacaoGraus', 'Inclinação da cobertura deve estar entre 0° e 75°.');
  }
  if (est.numeroPorticos < 2) {
    push('VAL-GEO-03', 'ERRO', 'estrutura.numeroPorticos', 'Número mínimo de pórticos é 2.');
  }

  // Aberturas vs área da fachada
  const areaFachadaLong = est.comprimentoM * est.alturaPilaresM;
  const ridgeRise =
    est.tipoCobertura === 'uma_agua'
      ? est.larguraM * Math.tan(Units.degToRad(est.inclinacaoGraus))
      : (est.larguraM / 2) * Math.tan(Units.degToRad(est.inclinacaoGraus));
  const areaFachadaOit = est.larguraM * est.alturaPilaresM + (est.larguraM * ridgeRise) / (est.tipoCobertura === 'uma_agua' ? 1 : 2);
  const sumByFacade: Record<string, number> = {
    barlavento: 0,
    sotavento: 0,
    lateral_esq: 0,
    lateral_dir: 0,
    cobertura: 0,
  };
  est.aberturas.forEach((op) => {
    sumByFacade[op.fachada] = (sumByFacade[op.fachada] ?? 0) + Math.max(0, op.areaM2);
  });
  if (sumByFacade.barlavento > areaFachadaLong || sumByFacade.sotavento > areaFachadaLong) {
    push('VAL-OPEN-01', 'ERRO', 'estrutura.aberturas', 'Soma das áreas de abertura em fachada frontal/posterior excede a área bruta da fachada.');
  }
  if (sumByFacade.lateral_esq > areaFachadaOit || sumByFacade.lateral_dir > areaFachadaOit) {
    push('VAL-OPEN-02', 'ERRO', 'estrutura.aberturas', 'Soma das áreas de abertura em empena lateral excede a área bruta da fachada.');
  }

  // Avisos de homologação / dados não conferidos
  if (property.isReferenceExample) {
    push('INF-REF-01', 'INFORMACAO', 'property', 'Este é um imóvel de exemplo de referência. Substitua todos os dados antes de emitir laudo real.');
  }
  push(
    'INF-GEOTECH-01',
    'ALERTA',
    'estrutura.fundacao',
    'Parâmetros geotécnicos do solo (tensão admissível σ_adm, SPT, peso específico γ_s e atrito base-solo) não cadastrados: verificação geotécnica classificada como DADOS INSUFICIENTES.',
    'ABNT NBR 6122'
  );
  push(
    'INF-NBR-01',
    'INFORMACAO',
    'vento.norma',
    'Coeficientes Cpe/Cpi e isopletas devem ser conferidos contra edição oficial autorizada da ABNT NBR 6123 antes de uso para dimensionamento definitivo (Maturidade Nível 1).',
    'Matriz NBR-01..NBR-10'
  );

  const errorCount = issues.filter((i) => i.severity === 'ERRO').length;
  const warningCount = issues.filter((i) => i.severity === 'ALERTA').length;
  const infoCount = issues.filter((i) => i.severity === 'INFORMACAO').length;

  return {
    valid: errorCount === 0,
    issues,
    errorCount,
    warningCount,
    infoCount,
  };
}
