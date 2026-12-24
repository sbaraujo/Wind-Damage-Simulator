export const SECTION_LIB_ID = 'SYGMA-V2-SECTIONS';
export const SECTION_LIB_VERSION = '2.0.0-B';

export type SectionFamily = 'W' | 'I' | 'HP' | 'U' | 'Ue' | 'L' | 'Tubular' | 'Concreto' | 'Madeira';

export interface StructuralSection {
  id: string;
  nome: string;
  familia: SectionFamily;
  material: 'aco' | 'concreto' | 'madeira';
  massKgM: number;
  A_m2: number;
  Ix_m4: number;
  Iy_m4: number;
  Wx_m3: number;
  Wy_m3: number;
  Zx_m3?: number;
  rx_m: number;
  ry_m: number;
  d_mm: number;
  bf_mm: number;
  tw_mm?: number;
  tf_mm?: number;
  origem: string;
}

/**
 * Banco de seções verificáveis com propriedades geométricas reais (SI: m², m³, m⁴).
 * Valores de referência baseados em catálogos abertos (Gerdau Açominas / NBR 8800 / NBR 6118 / NBR 7190).
 */
export const SECTION_LIBRARY: StructuralSection[] = [
  // Perfis W (Aço ASTM A572 Gr.50)
  {
    id: 'W200x26.6',
    nome: 'W 200 × 26,6',
    familia: 'W',
    material: 'aco',
    massKgM: 26.6,
    A_m2: 34.2e-4,
    Ix_m4: 2611e-8,
    Iy_m4: 253e-8,
    Wx_m3: 252.3e-6,
    Wy_m3: 38.0e-6,
    Zx_m3: 282.5e-6,
    rx_m: 0.0874,
    ry_m: 0.0272,
    d_mm: 207,
    bf_mm: 133,
    tw_mm: 5.8,
    tf_mm: 8.4,
    origem: 'Tabela aberta Gerdau Perfis W (conferir lote)',
  },
  {
    id: 'W250x32.7',
    nome: 'W 250 × 32,7',
    familia: 'W',
    material: 'aco',
    massKgM: 32.7,
    A_m2: 42.1e-4,
    Ix_m4: 4937e-8,
    Iy_m4: 473e-8,
    Wx_m3: 382.7e-6,
    Wy_m3: 64.8e-6,
    Zx_m3: 428.5e-6,
    rx_m: 0.1083,
    ry_m: 0.0335,
    d_mm: 258,
    bf_mm: 146,
    tw_mm: 6.1,
    tf_mm: 9.1,
    origem: 'Tabela aberta Gerdau Perfis W (conferir lote)',
  },
  {
    id: 'W310x38.7',
    nome: 'W 310 × 38,7',
    familia: 'W',
    material: 'aco',
    massKgM: 38.7,
    A_m2: 49.7e-4,
    Ix_m4: 8581e-8,
    Iy_m4: 727e-8,
    Wx_m3: 553.6e-6,
    Wy_m3: 88.1e-6,
    Zx_m3: 620.0e-6,
    rx_m: 0.1314,
    ry_m: 0.0382,
    d_mm: 310,
    bf_mm: 165,
    tw_mm: 5.8,
    tf_mm: 9.7,
    origem: 'Tabela aberta Gerdau Perfis W (conferir lote)',
  },
  {
    id: 'W360x51.0',
    nome: 'W 360 × 51,0',
    familia: 'W',
    material: 'aco',
    massKgM: 51.0,
    A_m2: 64.8e-4,
    Ix_m4: 14222e-8,
    Iy_m4: 1212e-8,
    Wx_m3: 801.2e-6,
    Wy_m3: 141.7e-6,
    Zx_m3: 897.8e-6,
    rx_m: 0.1481,
    ry_m: 0.0432,
    d_mm: 355,
    bf_mm: 171,
    tw_mm: 7.2,
    tf_mm: 11.6,
    origem: 'Tabela aberta Gerdau Perfis W (conferir lote)',
  },
  {
    id: 'W410x60.0',
    nome: 'W 410 × 60,0',
    familia: 'W',
    material: 'aco',
    massKgM: 60.0,
    A_m2: 76.2e-4,
    Ix_m4: 21787e-8,
    Iy_m4: 1205e-8,
    Wx_m3: 1070.6e-6,
    Wy_m3: 135.4e-6,
    Zx_m3: 1212.0e-6,
    rx_m: 0.1691,
    ry_m: 0.0398,
    d_mm: 407,
    bf_mm: 178,
    tw_mm: 7.7,
    tf_mm: 12.8,
    origem: 'Tabela aberta Gerdau Perfis W (conferir lote)',
  },
  {
    id: 'HP310x79.0',
    nome: 'HP 310 × 79,0',
    familia: 'HP',
    material: 'aco',
    massKgM: 79.0,
    A_m2: 100.0e-4,
    Ix_m4: 16316e-8,
    Iy_m4: 5289e-8,
    Wx_m3: 1084.1e-6,
    Wy_m3: 345.7e-6,
    rx_m: 0.1277,
    ry_m: 0.0727,
    d_mm: 299,
    bf_mm: 306,
    tw_mm: 11.0,
    tf_mm: 11.0,
    origem: 'Tabela aberta Gerdau Perfis HP (conferir lote)',
  },
  // Perfil U enrijecido (terças típicas)
  {
    id: 'Ue200x75x25x2.65',
    nome: 'Ue 200 × 75 × 25 × 2,65',
    familia: 'Ue',
    material: 'aco',
    massKgM: 7.89,
    A_m2: 10.05e-4,
    Ix_m4: 604e-8,
    Iy_m4: 80.5e-8,
    Wx_m3: 60.4e-6,
    Wy_m3: 16.0e-6,
    rx_m: 0.0775,
    ry_m: 0.0283,
    d_mm: 200,
    bf_mm: 75,
    tw_mm: 2.65,
    tf_mm: 2.65,
    origem: 'Propriedade nominal seção dobrada (NBR 14762)',
  },
  {
    id: 'Ue250x85x25x3.00',
    nome: 'Ue 250 × 85 × 25 × 3,00',
    familia: 'Ue',
    material: 'aco',
    massKgM: 10.6,
    A_m2: 13.5e-4,
    Ix_m4: 1235e-8,
    Iy_m4: 126e-8,
    Wx_m3: 98.8e-6,
    Wy_m3: 21.8e-6,
    rx_m: 0.0956,
    ry_m: 0.0306,
    d_mm: 250,
    bf_mm: 85,
    tw_mm: 3.0,
    tf_mm: 3.0,
    origem: 'Propriedade nominal seção dobrada (NBR 14762)',
  },
  // Perfil Tubular retangular
  {
    id: 'TUB200x100x6.3',
    nome: 'Tubo Ret. 200 × 100 × 6,3',
    familia: 'Tubular',
    material: 'aco',
    massKgM: 27.6,
    A_m2: 35.1e-4,
    Ix_m4: 1790e-8,
    Iy_m4: 590e-8,
    Wx_m3: 179.0e-6,
    Wy_m3: 118.0e-6,
    rx_m: 0.0714,
    ry_m: 0.041,
    d_mm: 200,
    bf_mm: 100,
    tw_mm: 6.3,
    tf_mm: 6.3,
    origem: 'Seção tubular oca fechada nominal',
  },
  // Concreto Pré-moldado / Moldado
  {
    id: 'CONC_30x50',
    nome: 'Pilar Concreto 30 × 50 cm',
    familia: 'Concreto',
    material: 'concreto',
    massKgM: 375.0,
    A_m2: 0.15,
    Ix_m4: (0.3 * Math.pow(0.5, 3)) / 12,
    Iy_m4: (0.5 * Math.pow(0.3, 3)) / 12,
    Wx_m3: (0.3 * Math.pow(0.5, 2)) / 6,
    Wy_m3: (0.5 * Math.pow(0.3, 2)) / 6,
    rx_m: 0.5 / Math.sqrt(12),
    ry_m: 0.3 / Math.sqrt(12),
    d_mm: 500,
    bf_mm: 300,
    origem: 'Seção retangular exata b×h³/12 (NBR 6118)',
  },
  {
    id: 'CONC_40x60',
    nome: 'Pilar Concreto 40 × 60 cm',
    familia: 'Concreto',
    material: 'concreto',
    massKgM: 600.0,
    A_m2: 0.24,
    Ix_m4: (0.4 * Math.pow(0.6, 3)) / 12,
    Iy_m4: (0.6 * Math.pow(0.4, 3)) / 12,
    Wx_m3: (0.4 * Math.pow(0.6, 2)) / 6,
    Wy_m3: (0.6 * Math.pow(0.4, 2)) / 6,
    rx_m: 0.6 / Math.sqrt(12),
    ry_m: 0.4 / Math.sqrt(12),
    d_mm: 600,
    bf_mm: 400,
    origem: 'Seção retangular exata b×h³/12 (NBR 6118)',
  },
  // Madeira Estrutural (MLC / Maciça)
  {
    id: 'MAD_15x30',
    nome: 'Viga/Pilar Madeira 15 × 30 cm',
    familia: 'Madeira',
    material: 'madeira',
    massKgM: 33.75,
    A_m2: 0.045,
    Ix_m4: (0.15 * Math.pow(0.3, 3)) / 12,
    Iy_m4: (0.3 * Math.pow(0.15, 3)) / 12,
    Wx_m3: (0.15 * Math.pow(0.3, 2)) / 6,
    Wy_m3: (0.3 * Math.pow(0.15, 2)) / 6,
    rx_m: 0.3 / Math.sqrt(12),
    ry_m: 0.15 / Math.sqrt(12),
    d_mm: 300,
    bf_mm: 150,
    origem: 'Seção retangular exata b×h³/12 (NBR 7190)',
  },
];

/**
 * Tenta encontrar o perfil mais próximo do nome textual cadastrado no imóvel;
 * retorna sempre o perfil encontrado + aviso se foi fallback.
 */
export function resolveSectionByName(
  name: string,
  material: 'aco' | 'concreto' | 'madeira'
): { section: StructuralSection; matchedExact: boolean } {
  const norm = name.toLowerCase().replace(/[\s×x,.-]/g, '');
  const exact = SECTION_LIBRARY.find((s) => s.id.toLowerCase().replace(/[\s×x,.-]/g, '') === norm);
  if (exact) return { section: exact, matchedExact: true };

  const partial = SECTION_LIBRARY.find(
    (s) => s.material === material && (norm.includes(s.familia.toLowerCase()) && norm.includes(String(Math.round(s.d_mm / 10))))
  );
  if (partial) return { section: partial, matchedExact: false };

  const fallback =
    material === 'concreto'
      ? SECTION_LIBRARY.find((s) => s.id === 'CONC_30x50')!
      : material === 'madeira'
      ? SECTION_LIBRARY.find((s) => s.id === 'MAD_15x30')!
      : SECTION_LIBRARY.find((s) => s.id === 'W310x38.7')!;
  return { section: fallback, matchedExact: false };
}

/**
 * Propriedades residuais baseadas em perda medida de espessura/área (evita dupla penalização).
 */
export function evaluateResidualSection(
  section: StructuralSection,
  lossRatio: number
): { A_res_m2: number; Ix_res_m4: number; Wx_res_m3: number; lossPct: number } {
  const r = Math.min(0.85, Math.max(0, lossRatio));
  const retain = 1 - r;
  return {
    A_res_m2: section.A_m2 * retain,
    Ix_res_m4: section.Ix_m4 * retain, // aproximação de 1ª ordem para espessura uniforme
    Wx_res_m3: section.Wx_m3 * retain,
    lossPct: Number((r * 100).toFixed(1)),
  };
}
