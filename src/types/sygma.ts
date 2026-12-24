export type NavSection =
  | 'dashboard'
  | 'imoveis'
  | 'georreferenciamento'
  | 'analistas'
  | 'meteorologia'
  | 'historico'
  | 'biblioteca'
  | 'modelagem3d'
  | 'calculos'
  | 'simulacao'
  | 'estrutural'
  | 'falhas'
  | 'consequencias'
  | 'probabilistica'
  | 'mapas'
  | 'relatorios'
  | 'eventos'
  | 'manual'
  | 'validacao'
  | 'configuracoes'
  | 'auditoria';

export type CompassDirection16 =
  | 'N'
  | 'NNE'
  | 'NE'
  | 'ENE'
  | 'E'
  | 'ESE'
  | 'SE'
  | 'SSE'
  | 'S'
  | 'SSO'
  | 'SO'
  | 'OSO'
  | 'O'
  | 'ONO'
  | 'NO'
  | 'NNO';

export const COMPASS_DIRECTIONS: CompassDirection16[] = [
  'N',
  'NNE',
  'NE',
  'ENE',
  'E',
  'ESE',
  'SE',
  'SSE',
  'S',
  'SSO',
  'SO',
  'OSO',
  'O',
  'ONO',
  'NO',
  'NNO',
];

export type RoughnessCategory = 'I' | 'II' | 'III' | 'IV' | 'V';
export type BuildingClass = 'A' | 'B' | 'C';
export type S3Group = 1 | 2 | 3 | 4 | 5;

export type StructuralTypology =
  | 'portico_metalico'
  | 'trelica_metalica'
  | 'concreto_pre_moldado'
  | 'concreto_moldado'
  | 'madeira'
  | 'mista'
  | 'espacial'
  | 'cobertura_independente';

export type RoofType = 'duas_aguas' | 'uma_agua' | 'shed' | 'trelica' | 'arco' | 'plana';

export type UserRole =
  | 'administrador'
  | 'engenheiro_estrutural'
  | 'analista_consequencias'
  | 'operador'
  | 'visualizador';

export interface Analyst {
  id: string;
  nomeCompleto: string;
  empresa: string;
  documentoProtegido: string; // Mascarado na exibição
  crea: string;
  ufCrea: string;
  especialidade: string;
  email: string;
  telefone: string;
  enderecoProfissional: string;
  responsabilidade: string;
  perfil: UserRole;
  dataCadastro: string;
}

export interface Opening {
  id: string;
  tipo:
    | 'porta'
    | 'portao'
    | 'janela'
    | 'lanternim'
    | 'exaustor'
    | 'veneziana'
    | 'permanente'
    | 'temporaria';
  fachada: 'barlavento' | 'sotavento' | 'lateral_esq' | 'lateral_dir' | 'cobertura';
  areaM2: number;
  permeabilidade: number; // 0 a 1
  dominante: boolean;
  condicaoOperacional: 'fechada' | 'aberta' | 'parcial' | 'rompivel';
}

export interface MaterialProps {
  nome: string;
  tipo: 'aco' | 'concreto' | 'madeira' | 'aluminio' | 'telha_metalica' | 'fibrocimento' | 'sanduiche';
  moduloElasticidadeGPa: number;
  resistenciaCaracteristicaMPa: number;
  escoamentoMPa: number;
  tracaoMPa: number;
  compressaoMPa: number;
  massaEspecificaKgM3: number;
  poisson: number;
}

export interface ConservationState {
  idadeAnos: number;
  corrosao: 'nenhuma' | 'leve' | 'moderada' | 'severa';
  deformacoesExistentes: boolean;
  deterioracao: string;
  danosAnteriores: string;
  falhasManutencao: string;
  modificacoesEstruturais: string;
  reforcosExistentes: string;
  historicoEventosVento: string;
}

export interface StructuralParams {
  templateId: string;
  templateNome: string;
  tipologia: StructuralTypology;
  tipoCobertura: RoofType;
  comprimentoM: number; // L (eixo Z no 3D)
  larguraM: number; // W / vão transversal (eixo X no 3D)
  alturaPilaresM: number; // h1 (pé-direito)
  inclinacaoGraus: number; // θ
  numeroPorticos: number;
  numeroVaosTransversais: number;
  alturaFechamentoM: number;
  azimuteFachadaPrincipalGraus: number; // Orientação do eixo L em relação ao Norte (0–359°)
  materialPrincipal: MaterialProps;
  perfilPilar: string;
  perfilViga: string;
  perfilTerca: string;
  espacamentoTercasM: number;
  espacamentoContraventamentos: number;
  tipoFundacao: 'sapata_isolada' | 'bloco_estacas' | 'radier' | 'tubulao';
  profundidadeFundacaoM: number;
  telhaTipo: 'trapezoidal_050' | 'trapezoidal_065' | 'zipada' | 'sanduiche_50mm' | 'fibrocimento_6mm';
  espacamentoParafusosCm: number;
  aberturas: Opening[];
  conservacao: ConservationState;
}

export interface WindParams {
  norma: 'ABNT NBR 6123:2023' | 'EN 1991-1-4' | 'ASCE/SEI 7-22';
  v0Ms: number; // Velocidade básica
  s1Topografia: number; // Fator topográfico S1
  s1Descricao: 'plano' | 'talude_ou_morro' | 'vale_profundo';
  categoriaRugosidade: RoughnessCategory;
  classeEdificacao: BuildingClass;
  grupoS3: S3Group;
  s3Valor: number;
  densidadeArKgM3: number;
  cpiCenario: 'auto_aberturas' | 'fechada_estanque' | 'abertura_dominante_barlavento' | 'abertura_dominante_sotavento' | 'manual';
  cpiManual: number;
  fatorSegurancaCombinacao: number; // γf (ex: 1.4 NBR 8681 para vento principal)
}

export interface ConsequenceData {
  funcionarios: number;
  clientesPico: number;
  visitantes: number;
  terceirizados: number;
  turnosDia: number;
  valorImovelBRL: number;
  valorEquipamentosBRL: number;
  valorEstoquesBRL: number;
  valorInstalacoesBRL: number;
  faturamentoDiarioBRL: number;
  rotaFugaPrincipal: string;
  tempoEvacuacaoMin: number;
}

export interface Property {
  id: string;
  nomeEmpreendimento: string;
  razaoSocial: string;
  endereco: string;
  municipio: string;
  estado: string;
  cep: string;
  tipoAtividade: string;
  anoConstrucao: number;
  areaConstruidaM2: number;
  pavimentos: number;
  latitude: number;
  longitude: number;
  altitudeM: number;
  exposicaoGeografica: string;
  obstaculosProximos: string;
  edificacoesVizinhas: string;
  rugosidadeSetores: Record<CompassDirection16, RoughnessCategory>;
  estacaoRef: string;
  distanciaEstacaoKm: number;
  estrutura: StructuralParams;
  vento: WindParams;
  consequencias: ConsequenceData;
  isReferenceExample?: boolean;
  atualizadoEm: string;
}

export interface WindRecord {
  data: string;
  hora: string;
  velocidadeMediaMs: number;
  rajadaMaxMs: number;
  direcaoGraus: number;
  direcao: CompassDirection16;
  temperaturaC?: number;
  pressaoHpa?: number;
  umidadePct?: number;
  fonte: string;
  qualidade: 'verificado' | 'reanalise' | 'importado';
}

export interface WindRoseBin {
  direction: CompassDirection16;
  angleDeg: number;
  frequencyPct: number;
  meanSpeedMs: number;
  maxGustMs: number;
  count: number;
}

export interface ForecastPoint {
  time: string;
  label: string;
  windSpeedMs: number;
  windGustMs: number;
  windDirDeg: number;
  direction: CompassDirection16;
  temperatureC: number;
}

export interface ReturnPeriodPoint {
  returnPeriodYears: number;
  velocityMs: number;
  velocityKmh: number;
  ciLowMs: number;
  ciHighMs: number;
  nbrReferenceMs: number;
}

export interface SurfacePressureResult {
  superficie: string;
  codigo: string;
  areaM2: number;
  cpe: number;
  cpi: number;
  cpNet: number;
  pressaoExternaPa: number;
  pressaoInternaPa: number;
  pressaoLiquidaPa: number;
  forcaKN: number;
  acao: 'sobrepressao' | 'succao' | 'neutra';
}

export interface ComponentCheck {
  id: string;
  elemento: string;
  categoria:
    | 'telhas'
    | 'parafusos'
    | 'tercas'
    | 'trelicas'
    | 'vigas'
    | 'pilares'
    | 'contraventamentos'
    | 'ligacoes'
    | 'bases'
    | 'fundacoes';
  solicitacaoValor: number;
  resistenciaValor: number;
  unidade: string;
  indiceUtilizacao: number; // demanda / resistência
  criterioAplicavel: string;
  normaFonte: string;
  estado: 'conforme' | 'proximo_limite' | 'nao_conforme' | 'nao_avaliado';
  observacoes: string;
}

export type DamageLevel = 'D0' | 'D1' | 'D2' | 'D3' | 'D4' | 'D5' | 'D6';

export interface DirectionResult {
  direction: CompassDirection16;
  windAngleDeg: number; // ângulo global do vento vindo de
  relativeAngleDeg: number; // ângulo relativo ao eixo da edificação
  vkMs: number;
  qPa: number;
  cpi: number;
  forcaHorizontalTotalKN: number;
  forcaSustentacaoTotalKN: number; // levantamento (+ para cima)
  momentoTombamentoKNm: number;
  momentoEstabilizanteKNm: number;
  fsTombamento: number;
  fsDeslizamento: number;
  deslocamentoTopoMm: number;
  utilizacaoMax: number;
  superficies: SurfacePressureResult[];
  verificacoes: ComponentCheck[];
  damageLevel: DamageLevel;
  damageLabel: string;
}

export interface SimulationSnapshot {
  id: string;
  hashReprodutibilidade: string;
  propertyId: string;
  propertyNome: string;
  municipioUf: string;
  analistaId: string;
  analistaNome: string;
  dataHoraIso: string;
  norma: string;
  versaoMotor: string;
  modoCalculo: 'normativo_preliminar_linear' | 'envelope_16_direcoes';
  inputsSnapshot: {
    estrutura: StructuralParams;
    vento: WindParams;
  };
  s2Calculado: number;
  vkMs: number;
  vkKmh: number;
  qPa: number;
  qKpa: number;
  direcaoCritica: CompassDirection16;
  resultadoCritico: DirectionResult;
  todosResultados: DirectionResult[];
  curvaRetorno: ReturnPeriodPoint[];
  alturaPressaoPerfil: Array<{ zM: number; s2: number; vkMs: number; qPa: number }>;
  diagramasPortico: Array<{
    estacao: string;
    posicaoM: number;
    normalKN: number;
    cortanteKN: number;
    momentoKNm: number;
  }>;
  damageLevel: DamageLevel;
  damageLabel: string;
  hipoteses: string[];
  limitacoes: string[];
  maturidade: 'calculo_preliminar' | 'verificacao_numerica';
}

export interface HistoricalEvent {
  id: string;
  titulo: string;
  municipio: string;
  estado: string;
  data: string;
  fenomeno: 'tempestade_severa' | 'microexplosao' | 'vendaval' | 'ciclone_extratropical' | 'tornado' | 'frente_fria';
  rajadaEstimadaMs: number;
  fonte: string;
  danosRelatados: string;
  estruturasAfetadas: string;
  nivelSeveridade: DamageLevel;
  confiabilidade: 'confirmado' | 'estimado' | 'em_analise';
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  usuario: string;
  acao: string;
  modulo: string;
  detalhes: string;
  referenciaId?: string;
}

export interface IssuedReport {
  id: string;
  codigoUnico: string;
  simulationId: string;
  propertyNome: string;
  tipo: 'completo' | 'executivo';
  analistaNome: string;
  emitidoEm: string;
  formato: 'PDF' | 'CSV' | 'JSON';
}

export interface WeatherDataset {
  propertyId: string;
  source: string;
  fetchedAt: string;
  periodStart: string;
  periodEnd: string;
  latitude: number;
  longitude: number;
  isLiveApi: boolean;
  records: WindRecord[];
  forecast: ForecastPoint[];
  windRose: WindRoseBin[];
  annualMaximaMs: Array<{ year: number; maxGustMs: number; meanSpeedMs: number }>;
  predominantDirection: CompassDirection16;
  predominantPct: number;
  meanSpeedMs: number;
  maxGustMs: number;
  warnings: string[];
}

export interface AppSettings {
  unidadeVelocidade: 'm/s' | 'km/h';
  unidadePressao: 'Pa' | 'kPa';
  unidadeForca: 'kN' | 'tf';
  solverBackendUrl: string;
  inmetApiTokenConfigured: boolean;
  autoSalvar: boolean;
}
