import {
  Analyst,
  AppSettings,
  AuditEntry,
  COMPASS_DIRECTIONS,
  CompassDirection16,
  HistoricalEvent,
  IssuedReport,
  Property,
  RoughnessCategory,
  SimulationSnapshot,
  WeatherDataset,
} from '../types/sygma';
import { STRUCTURAL_TEMPLATES } from '../engine/brazilWindData';
import { runFullSimulation } from '../engine/nbr6123';

const STORAGE_KEY = 'sygma_wind_damage_state_v1';

export interface SygmaState {
  analysts: Analyst[];
  activeAnalystId: string;
  properties: Property[];
  activePropertyId: string;
  simulations: SimulationSnapshot[];
  weatherByProperty: Record<string, WeatherDataset>;
  events: HistoricalEvent[];
  reports: IssuedReport[];
  auditLog: AuditEntry[];
  settings: AppSettings;
}

function uniformRoughness(cat: RoughnessCategory): Record<CompassDirection16, RoughnessCategory> {
  const out = {} as Record<CompassDirection16, RoughnessCategory>;
  COMPASS_DIRECTIONS.forEach((d) => {
    out[d] = cat;
  });
  return out;
}

const DEFAULT_ANALYSTS: Analyst[] = [
  {
    id: 'an-1',
    nomeCompleto: 'Eng. Sergio Araujo',
    empresa: 'SYGMA Engenharia e Tecnologia',
    documentoProtegido: '***.***.***-00',
    crea: '5069123456',
    ufCrea: 'SP',
    especialidade: 'Engenharia Estrutural & Ventos Extremos',
    email: 'eng.sergio@sygma.eng.br',
    telefone: '(11) 99999-0000',
    enderecoProfissional: 'Av. Paulista, São Paulo/SP',
    responsabilidade: 'Coordenação técnica e revisão normativa NBR 6123',
    perfil: 'administrador',
    dataCadastro: '2026-01-15',
  },
  {
    id: 'an-2',
    nomeCompleto: 'Eng. Mariana Costa',
    empresa: 'SYGMA Riscos & Consequências',
    documentoProtegido: '***.***.***-42',
    crea: '2618456789',
    ufCrea: 'PR',
    especialidade: 'Análise de Consequências e Confiabilidade',
    email: 'mariana.costa@sygma.eng.br',
    telefone: '(41) 98888-1122',
    enderecoProfissional: 'Curitiba/PR',
    responsabilidade: 'Modelagem de fragilidade e impacto patrimonial',
    perfil: 'analista_consequencias',
    dataCadastro: '2026-03-10',
  },
];

const tpl07 = STRUCTURAL_TEMPLATES.find((t) => t.id === 'modelo_07_cd_logistico')!.defaults;
const tpl01 = STRUCTURAL_TEMPLATES.find((t) => t.id === 'modelo_01_duas_aguas')!.defaults;
const tpl06 = STRUCTURAL_TEMPLATES.find((t) => t.id === 'modelo_06_supermercado')!.defaults;
const tpl05 = STRUCTURAL_TEMPLATES.find((t) => t.id === 'modelo_05_premoldado')!.defaults;

const DEFAULT_PROPERTIES: Property[] = [
  {
    id: 'prop-cd-sp',
    nomeEmpreendimento: 'CD Logístico SP (Exemplo de Referência)',
    razaoSocial: 'Plataforma Logística Anhanguera S.A.',
    endereco: 'Rod. Anhanguera, km 32 — Cajamar',
    municipio: 'São Paulo',
    estado: 'SP',
    cep: '07750-000',
    tipoAtividade: 'Logística e Armazenagem',
    anoConstrucao: 2022,
    areaConstruidaM2: 4608,
    pavimentos: 1,
    latitude: -23.3556,
    longitude: -46.8769,
    altitudeM: 760,
    exposicaoGeografica: 'Distrito logístico semiaberto em planalto paulista',
    obstaculosProximos: 'Galpões adjacentes a oeste e sul (altura média 12 m)',
    edificacoesVizinhas: 'Cobertura de baixa rugosidade no quadrante ENE/E',
    rugosidadeSetores: { ...uniformRoughness('III'), ENE: 'II', E: 'II', NE: 'II' },
    estacaoRef: 'INMET A701 (Mirante de Santana)',
    distanciaEstacaoKm: 26.4,
    estrutura: structuredClone(tpl07),
    vento: {
      norma: 'ABNT NBR 6123:2023',
      v0Ms: 40,
      s1Topografia: 1.0,
      s1Descricao: 'plano',
      categoriaRugosidade: 'III',
      classeEdificacao: 'C',
      grupoS3: 2,
      s3Valor: 1.0,
      densidadeArKgM3: 1.225,
      cpiCenario: 'auto_aberturas',
      cpiManual: 0.2,
      fatorSegurancaCombinacao: 1.4,
    },
    consequencias: {
      funcionarios: 140,
      clientesPico: 12,
      visitantes: 18,
      terceirizados: 45,
      turnosDia: 3,
      valorImovelBRL: 28500000,
      valorEquipamentosBRL: 14200000,
      valorEstoquesBRL: 42000000,
      valorInstalacoesBRL: 6500000,
      faturamentoDiarioBRL: 850000,
      rotaFugaPrincipal: 'Portões laterais leste/oeste + saídas de emergência das docas',
      tempoEvacuacaoMin: 6,
    },
    isReferenceExample: true,
    atualizadoEm: '2026-12-20T14:30:00Z',
  },
  {
    id: 'prop-galpao-pr',
    nomeEmpreendimento: 'Galpão Industrial Cascavel (Exemplo)',
    razaoSocial: 'Oeste Metais Indústria Ltda.',
    endereco: 'Distrito Industrial — BR-277',
    municipio: 'Cascavel',
    estado: 'PR',
    cep: '85804-000',
    tipoAtividade: 'Indústria Metalmecânica',
    anoConstrucao: 2018,
    areaConstruidaM2: 1152,
    pavimentos: 1,
    latitude: -24.9555,
    longitude: -53.4552,
    altitudeM: 781,
    exposicaoGeografica: 'Área aberta periférica com baixa proteção eólica',
    obstaculosProximos: 'Poucas árvores esparsas a 120 m',
    edificacoesVizinhas: 'Terreno aberto nos quadrantes SO e O',
    rugosidadeSetores: uniformRoughness('II'),
    estacaoRef: 'INMET A824',
    distanciaEstacaoKm: 11.2,
    estrutura: structuredClone(tpl01),
    vento: {
      norma: 'ABNT NBR 6123:2023',
      v0Ms: 47,
      s1Topografia: 1.0,
      s1Descricao: 'plano',
      categoriaRugosidade: 'II',
      classeEdificacao: 'B',
      grupoS3: 3,
      s3Valor: 0.95,
      densidadeArKgM3: 1.225,
      cpiCenario: 'abertura_dominante_barlavento',
      cpiManual: 0.7,
      fatorSegurancaCombinacao: 1.4,
    },
    consequencias: {
      funcionarios: 48,
      clientesPico: 6,
      visitantes: 4,
      terceirizados: 10,
      turnosDia: 2,
      valorImovelBRL: 6400000,
      valorEquipamentosBRL: 9200000,
      valorEstoquesBRL: 4500000,
      valorInstalacoesBRL: 1800000,
      faturamentoDiarioBRL: 210000,
      rotaFugaPrincipal: 'Saídas frontais e acesso lateral norte',
      tempoEvacuacaoMin: 4,
    },
    isReferenceExample: true,
    atualizadoEm: '2026-12-18T11:10:00Z',
  },
  {
    id: 'prop-super-rs',
    nomeEmpreendimento: 'Supermercado Porto Alegre (Exemplo)',
    razaoSocial: 'Rede Sul Varejo Alimentício Ltda.',
    endereco: 'Av. Sertório — Zona Norte',
    municipio: 'Porto Alegre',
    estado: 'RS',
    cep: '91040-000',
    tipoAtividade: 'Comércio Varejista de Grande Porte',
    anoConstrucao: 2019,
    areaConstruidaM2: 3024,
    pavimentos: 1,
    latitude: -30.0028,
    longitude: -51.1631,
    altitudeM: 12,
    exposicaoGeografica: 'Corredor urbano com exposição moderada ao quadrante SO/S',
    obstaculosProximos: 'Avenida larga e estacionamento frontal desimpedido',
    edificacoesVizinhas: 'Edificações baixas no entorno imediato',
    rugosidadeSetores: { ...uniformRoughness('III'), SO: 'II', S: 'II' },
    estacaoRef: 'INMET A801',
    distanciaEstacaoKm: 7.4,
    estrutura: structuredClone(tpl06),
    vento: {
      norma: 'ABNT NBR 6123:2023',
      v0Ms: 45,
      s1Topografia: 1.0,
      s1Descricao: 'plano',
      categoriaRugosidade: 'III',
      classeEdificacao: 'C',
      grupoS3: 2,
      s3Valor: 1.0,
      densidadeArKgM3: 1.225,
      cpiCenario: 'auto_aberturas',
      cpiManual: 0.2,
      fatorSegurancaCombinacao: 1.4,
    },
    consequencias: {
      funcionarios: 95,
      clientesPico: 320,
      visitantes: 25,
      terceirizados: 18,
      turnosDia: 2,
      valorImovelBRL: 19500000,
      valorEquipamentosBRL: 8400000,
      valorEstoquesBRL: 7800000,
      valorInstalacoesBRL: 4200000,
      faturamentoDiarioBRL: 420000,
      rotaFugaPrincipal: 'Frente principal e 3 portas antipânico laterais',
      tempoEvacuacaoMin: 5,
    },
    isReferenceExample: true,
    atualizadoEm: '2026-12-12T09:00:00Z',
  },
  {
    id: 'prop-dep-go',
    nomeEmpreendimento: 'Depósito Pré-Moldado Goiânia (Exemplo)',
    razaoSocial: 'AgroCentro Armazenagem Ltda.',
    endereco: 'Anel Viário — Aparecida de Goiânia',
    municipio: 'Goiânia',
    estado: 'GO',
    cep: '74900-000',
    tipoAtividade: 'Armazenagem Agrícola e Insumos',
    anoConstrucao: 2016,
    areaConstruidaM2: 1800,
    pavimentos: 1,
    latitude: -16.7746,
    longitude: -49.2542,
    altitudeM: 755,
    exposicaoGeografica: 'Região suburbana plana com ventos convectivos sazonais',
    obstaculosProximos: 'Muros de divisa de 2,5 m',
    edificacoesVizinhas: 'Galpões vizinhos a 25 m de distância',
    rugosidadeSetores: uniformRoughness('III'),
    estacaoRef: 'INMET A002',
    distanciaEstacaoKm: 13.8,
    estrutura: structuredClone(tpl05),
    vento: {
      norma: 'ABNT NBR 6123:2023',
      v0Ms: 35,
      s1Topografia: 1.0,
      s1Descricao: 'plano',
      categoriaRugosidade: 'III',
      classeEdificacao: 'B',
      grupoS3: 3,
      s3Valor: 0.95,
      densidadeArKgM3: 1.15,
      cpiCenario: 'fechada_estanque',
      cpiManual: 0.2,
      fatorSegurancaCombinacao: 1.4,
    },
    consequencias: {
      funcionarios: 26,
      clientesPico: 5,
      visitantes: 3,
      terceirizados: 8,
      turnosDia: 1,
      valorImovelBRL: 11200000,
      valorEquipamentosBRL: 3900000,
      valorEstoquesBRL: 15800000,
      valorInstalacoesBRL: 1600000,
      faturamentoDiarioBRL: 180000,
      rotaFugaPrincipal: 'Doca sul e porta lateral leste',
      tempoEvacuacaoMin: 3,
    },
    isReferenceExample: true,
    atualizadoEm: '2026-12-05T16:20:00Z',
  },
];

const DEFAULT_EVENTS: HistoricalEvent[] = [
  {
    id: 'ev-1',
    titulo: 'Ciclone extratropical no RS/SC',
    municipio: 'Porto Alegre',
    estado: 'RS',
    data: '2023-07-13',
    fenomeno: 'ciclone_extratropical',
    rajadaEstimadaMs: 33.4,
    fonte: 'INMET / Defesa Civil RS',
    danosRelatados: 'Destelhamentos extensos em galpões logísticos e queda de placas de fechamento.',
    estruturasAfetadas: 'Coberturas metálicas leves, pavilhões esportivos e fachadas envidraçadas.',
    nivelSeveridade: 'D3',
    confiabilidade: 'confirmado',
  },
  {
    id: 'ev-2',
    titulo: 'Tempestade severa na Região Metropolitana de SP',
    municipio: 'São Paulo',
    estado: 'SP',
    data: '2024-10-11',
    fenomeno: 'tempestade_severa',
    rajadaEstimadaMs: 29.9,
    fonte: 'INMET / CGE-SP (registro 107,6 km/h)',
    danosRelatados: 'Queda de energia prolongada, árvores derrubadas e avarias em coberturas comerciais.',
    estruturasAfetadas: 'Coberturas trapezoidais e letreiros comerciais.',
    nivelSeveridade: 'D2',
    confiabilidade: 'confirmado',
  },
  {
    id: 'ev-3',
    titulo: 'Tempestade convectiva com microexplosão — Oeste PR',
    municipio: 'Cascavel',
    estado: 'PR',
    data: '2024-02-22',
    fenomeno: 'microexplosao',
    rajadaEstimadaMs: 36.2,
    fonte: 'SIMEPAR / Registros técnicos regionais',
    danosRelatados: 'Arrancamento de telhas zipadas em borda e flambagem localizada em terças.',
    estruturasAfetadas: 'Galpões agroindustriais e aviários.',
    nivelSeveridade: 'D4',
    confiabilidade: 'estimado',
  },
  {
    id: 'ev-4',
    titulo: 'Ciclone bomba no Sul do Brasil',
    municipio: 'Florianópolis',
    estado: 'SC',
    data: '2020-06-30',
    fenomeno: 'ciclone_extratropical',
    rajadaEstimadaMs: 35.8,
    fonte: 'EPAGRI/CIRAM / INMET',
    danosRelatados: 'Destelhamentos em larga escala e colapso parcial de estruturas metálicas antigas.',
    estruturasAfetadas: 'Supermercados, galpões metálicos e hangares.',
    nivelSeveridade: 'D5',
    confiabilidade: 'confirmado',
  },
];

export function loadInitialState(): SygmaState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SygmaState;
      if (parsed.properties?.length && parsed.analysts?.length) {
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }

  // Gera simulações iniciais reais (calculadas deterministicamente pelo motor NBR 6123)
  const simSP = runFullSimulation(DEFAULT_PROPERTIES[0], DEFAULT_ANALYSTS[0].id, DEFAULT_ANALYSTS[0].nomeCompleto);
  const simPR = runFullSimulation(DEFAULT_PROPERTIES[1], DEFAULT_ANALYSTS[0].id, DEFAULT_ANALYSTS[0].nomeCompleto);
  const simRS = runFullSimulation(DEFAULT_PROPERTIES[2], DEFAULT_ANALYSTS[1].id, DEFAULT_ANALYSTS[1].nomeCompleto);

  return {
    analysts: DEFAULT_ANALYSTS,
    activeAnalystId: DEFAULT_ANALYSTS[0].id,
    properties: DEFAULT_PROPERTIES,
    activePropertyId: DEFAULT_PROPERTIES[0].id,
    simulations: [simSP, simPR, simRS],
    weatherByProperty: {},
    events: DEFAULT_EVENTS,
    reports: [],
    auditLog: [
      {
        id: 'aud-1',
        timestamp: new Date().toISOString(),
        usuario: DEFAULT_ANALYSTS[0].nomeCompleto,
        acao: 'Inicialização do banco local',
        modulo: 'Sistema',
        detalhes: '4 imóveis de referência carregados e 3 simulações preliminares calculadas pelo motor ABNT NBR 6123:2023.',
      },
    ],
    settings: {
      unidadeVelocidade: 'm/s',
      unidadePressao: 'Pa',
      unidadeForca: 'kN',
      solverBackendUrl: 'http://localhost:8000',
      inmetApiTokenConfigured: false,
      autoSalvar: true,
    },
  };
}

export function saveState(state: SygmaState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // quota or privacy mode fallback
  }
}

export function resetState(): SygmaState {
  localStorage.removeItem(STORAGE_KEY);
  return loadInitialState();
}
