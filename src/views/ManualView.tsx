import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Printer,
  FileDown,
  Search,
  Loader2,
  CheckCircle2,
  ChevronRight,
  AlertTriangle,
  ShieldAlert,
} from 'lucide-react';
import { exportUserManualPdf } from '../engine/pdfReport';

interface ManualChapter {
  id: string;
  num: string;
  release?: string;
  title: string;
  summary: string;
  image?: {
    src: string;
    caption: string;
    alt: string;
  };
  sections: Array<{
    heading: string;
    paragraphs?: string[];
    bullets?: string[];
    table?: {
      headers: string[];
      rows: string[][];
    };
    formula?: string;
    callout?: string;
  }>;
}

const MANUAL_CHAPTERS_V2: ManualChapter[] = [
  {
    id: 'arquitetura-v2',
    num: '01',
    release: 'v2.0',
    title: 'Arquitetura Modular e As Quatro Entregas (2.0-A a 2.0-D)',
    summary: 'Visão geral da reengenharia matemática, estrutural, probabilística e de homologação do SYGMA Wind Damage AI.',
    image: {
      src: '/src/assets/images/v2_validation_pipeline_1798107520404.jpg',
      alt: 'Fluxo de engenharia em quatro entregas progressivas: 2.0-A, 2.0-B, 2.0-C e 2.0-D',
      caption: 'Figura 1 — Arquitetura de homologação em quatro entregas sequenciais (2.0-A Motor Matemático → 2.0-B Motor Estrutural → 2.0-C Confiabilidade e Solvers → 2.0-D Auditoria e Validação Independente).',
    },
    sections: [
      {
        heading: 'Princípio Inegociável da Versão 2.0',
        paragraphs: [
          'A confiabilidade matemática e física prevalece sobre a aparência da interface. A plataforma não libera dimensionamento profissional definitivo enquanto os coeficientes Cpe/Cpi oficiais (NBR-01..10), as propriedades geotécnicas reais e os benchmarks externos FEM/CFD não forem formalmente conferidos e validados.',
        ],
        table: {
          headers: ['Entrega', 'Escopo Técnico', 'Estado Atual', 'Critério de Liberação'],
          rows: [
            ['2.0-A', 'Unidades SI, validação central, SHA-256, pressão líquida e equilíbrio vetorial 3D', 'Benchmarks internos aprovados / NBR pendente', 'Conferir NBR-01..NBR-10 em edição oficial'],
            ['2.0-B', 'Banco de seções reais SI, DSM 2D (3 GDL/nó), benchmarks analíticos e fundações separadas', 'DSM e seções aprovados / Geotecnia pendente', 'Cadastrar SPT/solo e validar NBR 8800/6118'],
            ['2.0-C', 'Gumbel (Momentos/L-Momentos), Monte Carlo/LHS seedado, β, R² real e adaptadores FEM/CFD', 'Estatística aprovada / Solvers externos pendentes', 'Executar OpenSees/CalculiX/OpenFOAM real'],
            ['2.0-D', 'Suíte permanente de testes (72 casos CSV), auditoria runCompleteEngineeringAudit() e travas', 'Ativo (Nível 1 — Estimativa)', 'Zerar reprovações e pendências obrigatórias'],
          ],
        },
        callout: 'Trava de segurança ativa: o usuário NÃO pode marcar manualmente uma análise como "Validada". O nível de maturidade (1 a 4) é calculado automaticamente conforme as pendências efetivamente concluídas.',
      },
    ],
  },
  {
    id: 'entrega-2a-vetor',
    num: '02',
    release: '2.0-A',
    title: 'Motor Matemático, Unidades, Cpe/Cpi e Equilíbrio Vetorial 3D',
    summary: 'Conversões SI centralizadas, bloqueios físicos, hash SHA-256 síncrono e integração vetorial real F = Σ(pᵢ·Aᵢ·nᵢ).',
    image: {
      src: '/src/assets/images/v2_vector_equilibrium_3d_1798107518341.jpg',
      alt: 'Integração vetorial de pressões e momentos em galpão duas águas com eixos XYZ',
      caption: 'Figura 2 — Integração vetorial em sistema destro: sobrepressão (laranja) e sucção (ciano) projetadas ao longo dos vetores normais internos nᵢ de cada superfície, gerando resultantes globais (Fx, Fy, Fz) e momentos (Mx, My, Mz).',
    },
    sections: [
      {
        heading: 'Sistema Central de Unidades e Validação Física',
        paragraphs: [
          'Todas as conversões críticas (km/h ↔ m/s, Pa ↔ kPa ↔ MPa ↔ GPa, N ↔ kN ↔ tf, cm⁴ → m⁴, normalização angular modular [0, 360)) residem no módulo central src/engine/v2/unitsAndValidation.ts. Entradas fisicamente impossíveis (Vk ≤ 0, ρ ≤ 0, ΣA_aberturas > A_fachada) são bloqueadas antes do cálculo.',
        ],
        formula: 'q = 0,5 · ρ · Vk²   |   p = q · (Cpe − Cpi)   |   F = Σ(pᵢ · Aᵢ · nᵢ)   |   M = Σ(rᵢ × Fᵢ)',
        table: {
          headers: ['Cenário Cpi', 'Condição Física', 'Observação Técnica'],
          rows: [
            ['1–2', 'Edificação fechada / 4 faces igualmente permeáveis', 'Avalia casos +0,20 e −0,30 (pendente NBR-09)'],
            ['3', 'Edificação permeável uniforme', 'Sem abertura dominante isolada'],
            ['4–6', 'Abertura dominante (barlavento, sotavento ou lateral)', 'Crítico quando exposta a sobrepressão frontal'],
            ['7–9', 'Portões abertos, ruptura de fachada ou ruptura de cobertura', 'Cenários operacionais e acidentais desfavoráveis'],
          ],
        },
      },
      {
        heading: 'Verificação Automática de Equilíbrio Global',
        paragraphs: [
          'O motor vetorial substitui qualquer soma simplificada de módulos por composição algébrica por componente (Rx, Ry, Rz) e produto vetorial destro (M = r × F), verificando o resíduo numérico |ΣF + R_base| ≤ 1e−6 N e |ΣM + M_base| ≤ 1e−6 N·m. A rastreabilidade de cada simulação agora utiliza hash SHA-256 síncrono (100% compatível offline/pendrive).',
        ],
      },
    ],
  },
  {
    id: 'rugosidades-nbr',
    num: '03',
    release: '2.0-A',
    title: 'Georreferenciamento, Mapa Real do Brasil e Rugosidades I–V',
    summary: 'Contornos geográficos offline das 27 UFs, fatores V0, S1, S2 e S3 e controle de pendência normativa.',
    image: {
      src: '/src/assets/images/manual_nbr6123_roughness_1798106360445.jpg',
      alt: 'Categorias de rugosidade do terreno I a V e perfil vertical de velocidade',
      caption: 'Figura 3 — Categorias de rugosidade I a V (ABNT NBR 6123) e variação vertical da velocidade característica Vk(z).',
    },
    sections: [
      {
        heading: 'Fator S2 Setorial e Controle de Origem',
        paragraphs: [
          'O mapa do Brasil exibido no Dashboard usa polígonos reais das 27 unidades federativas embutidos offline (72 KB). Os valores estaduais são referências indicativas rápidas e NÃO substituem a leitura oficial das isopletas para o município específico do empreendimento.',
        ],
        formula: 'S2(z) = b · Fr · (z / 10)^p    (z ≥ 5,0 m)   |   Vk = V0 · S1 · S2 · S3',
        bullets: [
          'Sempre registre a coordenada (Lat/Lon), altitude e origem de V0.',
          'Configure a rugosidade do entorno para cada uma das 16 direções na aba Georreferenciamento.',
          'Confira o grupo S3 contra o uso e ocupação reais da edificação (Grupo 1: 1,10; Grupo 2: 1,00; Grupo 3: 0,95; Grupo 4: 0,88; Grupo 5: 0,83).',
        ],
      },
    ],
  },
  {
    id: 'entrega-2b-estrutural',
    num: '04',
    release: '2.0-B',
    title: 'Motor Estrutural Matricial (DSM 2D), Seções Reais e Fundações',
    summary: 'Solver de Rigidez Direta Euler-Bernoulli (3 GDL/nó), banco de perfis verificáveis SI e separação geotécnica.',
    image: {
      src: '/src/assets/images/v2_matrix_frame_dsm_1798107518580.jpg',
      alt: 'Pórtico plano 2D do Método da Rigidez Direta com graus de liberdade e seção W',
      caption: 'Figura 4 — Pórtico plano 2D resolvido pelo Método da Rigidez Direta (DSM): nós 1 a 5, graus de liberdade (u, v, θ), diagrama de momento fletor e seção transversal metálica real.',
    },
    sections: [
      {
        heading: 'Banco de Seções Reais e Seção Residual',
        paragraphs: [
          'O motor 2.0-B disponibiliza perfis reais (W, HP, Ue, Tubular, Concreto retangular e Madeira) com propriedades verificáveis em SI (A em m², Ix/Iy em m⁴, Wx/Wy em m³). Quando há perda medida por corrosão, use a função de seção residual — evitando dupla aplicação de coeficientes de redução.',
        ],
      },
      {
        heading: 'Benchmarks Analíticos Implementados',
        table: {
          headers: ['Benchmark', 'Fórmula Analítica', 'Casos na Matriz'],
          rows: [
            ['Viga biapoiada UDL', 'Mmax = wL²/8  |  δmax = 5wL⁴/(384EI)', 'EST-UDL-01..03 (±0,1%)'],
            ['Viga em balanço', 'Mbase = PL  |  δponta = PL³/(3EI)', 'EST-CAN-01..03 (±0,1%)'],
            ['Tensão normal axial', 'σ = N / A (tração +, compressão −)', 'EST-AX-01..03 (±0,001 MPa)'],
            ['Flambagem de Euler', 'Pcr = π²EI / (KL)²', 'EST-EUL-01..03 (±0,1%)'],
          ],
        },
        callout: 'Fundações e Geotecnia: os resultados de equilíbrio, verificação estrutural preliminar e capacidade geotécnica são reportados separadamente. Sem parâmetros de solo/SPT cadastrados, o status geotécnico permanece explicitamente como "DADOS INSUFICIENTES".',
      },
    ],
  },
  {
    id: 'aerodinamica-danos',
    num: '05',
    release: '2.0-B',
    title: 'Zonas Aerodinâmicas, Simulação Dinâmica 3D e Danos D1–D6',
    summary: 'Escoamento animado em 3D, sobrepressão/sucção e taxonomia própria de mecanismos físicos de falha.',
    image: {
      src: '/src/assets/images/manual_wind_pressure_zones_1798106360877.jpg',
      alt: 'Corte isométrico com pressões de vento em galpão',
      caption: 'Figura 5 — Zonas de sobrepressão positiva a barlavento (laranja) e sucção intensa na cobertura, bordas e sotavento (ciano).',
    },
    sections: [
      {
        heading: 'Operação do Túnel de Vento Dinâmico 3D',
        paragraphs: [
          'A aba Modelagem 3D exibe partículas aerodinâmicas desviadas sobre a cobertura, variação harmônica de rajadas e oscilação elástica proporcional à velocidade Vk. Use os botões Play/Pausa, velocidade (0,5× / 1× / 2×) e rumo (16 direções) para inspecionar a estrutura.',
        ],
        callout: 'Atenção: a oscilação e eventual deformação exibida no 3D possui amplificação gráfica para inspeção visual. Consulte sempre os valores numéricos em milímetros no painel DSM 2D.',
      },
    ],
  },
  {
    id: 'mecanismos-falha',
    num: '06',
    release: '2.0-B',
    title: 'Mecanismos Progressivos de Falha e Taxonomia D0–D6',
    summary: 'Como interpretar corretamente cada classe de dano da plataforma sem confundir com classificação normativa universal.',
    image: {
      src: '/src/assets/images/manual_damage_mechanisms_1798106359876.jpg',
      alt: 'Mecanismos progressivos de falha por vento extremo em galpão metálico',
      caption: 'Figura 6 — Sequência física típica de dano: arrancamento de telhas em borda → flambagem de terças → sobrecarga em ligação de beiral → deslocamento lateral de pórtico → arrancamento de chumbadores.',
    },
    sections: [
      {
        heading: 'Taxonomia Própria de Danos SYGMA',
        table: {
          headers: ['Classe', 'Descrição', 'Mecanismo Físico Associado'],
          rows: [
            ['D0', 'Sem dano identificado', 'Regime elástico dentro de todas as folgas'],
            ['D1', 'Danos superficiais / não estruturais', 'Vibrações e solicitações pontuais em vedações'],
            ['D2', 'Danos localizados em fechamentos', 'Perda localizada de telhas/ruflos em bordas'],
            ['D3', 'Perda de secundários / cobertura', 'Destelhamento parcial ou flexão crítica de terças'],
            ['D4', 'Instabilidade localizada relevante', 'Falha em fechamentos alterando Cpi / elementos primários no limite'],
            ['D5', 'Colapso parcial', 'Comprometimento de pórticos ou ligações em setor específico'],
            ['D6', 'Colapso global / perda de equilíbrio', 'Instabilidade generalizada — exige validação não linear FEM'],
          ],
        },
      },
    ],
  },
  {
    id: 'entrega-2c-probabilistica',
    num: '07',
    release: '2.0-C',
    title: 'Confiabilidade: Gumbel, Monte Carlo / LHS e Sensibilidade Real',
    summary: 'Estado limite g(X) = R(X) − S(X), PRNG seedado reprodutível, intervalo de confiança 95% e alertas de amostra curta.',
    image: {
      src: '/src/assets/images/v2_gumbel_montecarlo_1798107519063.jpg',
      alt: 'Diagrama conceitual de estado limite g(X)=R(X)-S(X) e curva de extremos Gumbel',
      caption: 'Figura 7 — Ilustração conceitual da sobreposição Resistência R(X) × Solicitação S(X) com região de falha g(X) ≤ 0 (esquerda) e forma geral da CDF Gumbel (direita). Os valores exatos e bandas IC 95% são calculados ao vivo na aba Análise Probabilística.',
    },
    sections: [
      {
        heading: 'Formulações Implementadas',
        formula: 'g(X) = R(X) − S(X)   |   Pf = P(g ≤ 0)   |   β = −Φ⁻¹(Pf)   |   F_Gumbel(x) = exp(−exp(−(x − μ)/β_G))',
        bullets: [
          'Monte Carlo e Latin Hypercube Sampling (LHS): PRNG Mulberry32 determinístico com semente (seed) configurável pelo usuário, garantindo reprodutibilidade exata (caso PROB-MC-01).',
          'Sensibilidade Paramétrica Real: os índices apresentados no gráfico são a contribuição relativa R² de Pearson calculada diretamente sobre as amostras geradas — eliminando totalmente os percentuais fixos da v1.0.',
          'Gumbel (Momentos e L-Momentos): calcula μ, β_G e IC 95% assintótico, emitindo alerta automático quando a amostra tiver menos de 10 ou 20 anos de máximos anuais.',
          'Função erfc(x) de alta precisão: todos os testes PROB-N-01..04 (β = 0, 1, 2, 3) e STAT-G-01..04 atendem tolerância ±1e−8.',
        ],
      },
      {
        heading: 'Adaptadores Externos FEM/CFD (OpenSees · CalculiX · OpenFOAM)',
        paragraphs: [
          'O aplicativo gera arquivos de entrada parametrizados (.tcl, .inp e caso OpenFOAM). Nenhuma simulação externa é classificada como "executada", "convergida" ou "validada" até que um backend Python/Linux conectado execute o solver real e importe os resultados.',
        ],
      },
    ],
  },
  {
    id: 'entrega-2d-homologacao',
    num: '08',
    release: '2.0-D',
    title: 'Homologação, Matriz de Validação (72 Casos) e Auditoria',
    summary: 'Como executar runCompleteEngineeringAudit(), exportar a matriz CSV/JSON e entender os 4 níveis de maturidade.',
    sections: [
      {
        heading: 'Estados de Auditoria e Níveis de Maturidade',
        table: {
          headers: ['Nível', 'Rótulo', 'Requisitos Obrigatórios'],
          rows: [
            ['1', 'Estimativa (atual)', 'Benchmarks internos aprovados, mas NBR oficial e/ou solvers externos pendentes'],
            ['2', 'Cálculo Normativo', 'Entradas completas + NBR-01..10 conferidos em edição oficial autorizada'],
            ['3', 'Verificação Independente', 'Comparação aprovada contra cálculo manual ou software independente (FEM-01..04)'],
            ['4', 'Validação Avançada', 'Ensaios, independência de malha CFD (CFD-01..03) e auditoria completa assinada'],
          ],
        },
        bullets: [
          'Acesse o menu "Validação e Homologação" para executar ao vivo todos os 55 testes computacionais da planilha oficial.',
          'Os 10 casos NBR-01..10 permanecem marcados como PENDENTE até conferência documental formal.',
          'Os 7 casos FEM-01..04 e CFD-01..03 permanecem marcados como PENDENTE até execução real em backend externo.',
          'Exporte a matriz atualizada em CSV ou o relatório estruturado JSON para compor o dossiê de homologação.',
        ],
      },
    ],
  },
  {
    id: 'offline-pendrive-v2',
    num: '09',
    release: 'Operação',
    title: 'Analistas (CRUD), Relatórios PDF, Uso Offline e Pendrive',
    summary: 'Guia prático para gerenciar responsáveis técnicos, imprimir laudos em A4 e transportar o sistema 100% offline.',
    image: {
      src: '/src/assets/images/manual_offline_pendrive_1798106361394.jpg',
      alt: 'Execução portátil offline do SYGMA Wind Damage a partir de pendrive USB',
      caption: 'Figura 8 — Execução portátil do SYGMA Wind Damage em campo a partir de pendrive USB, com cache PWA e backup JSON.',
    },
    sections: [
      {
        heading: 'Como Executar via Pendrive (100% Offline)',
        bullets: [
          '1. Gere o pacote de produção com "npm run build" (a pasta dist/ inclui o app, o mapa do Brasil em JSON, as 8 ilustrações deste manual, manifest.json e sw.js).',
          '2. Copie a pasta dist/ para o pendrive (ex.: PENDRIVE/SYGMA_WIND_PORTATIL/dist/).',
          '3. Em Configurações → Pacote Portátil para Pendrive, baixe INICIAR_SYGMA_WINDOWS.bat, iniciar_sygma_linux_mac.sh e LEIAME_PENDRIVE.txt.',
          '4. Exporte seu backup JSON (imóveis, analistas, simulações, eventos e relatórios) para PENDRIVE/SYGMA_WIND_PORTATIL/backups/.',
          '5. Em outro computador sem internet, abra o script .bat (Windows) ou .sh (Linux/macOS) e restaure o backup JSON em Configurações.',
        ],
      },
    ],
  },
];

export const ManualView: React.FC = () => {
  const [activeId, setActiveId] = useState<string>(MANUAL_CHAPTERS_V2[0].id);
  const [search, setSearch] = useState('');
  const [pdfLoading, setPdfLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const filteredChapters = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return MANUAL_CHAPTERS_V2;
    return MANUAL_CHAPTERS_V2.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.summary.toLowerCase().includes(q) ||
        (c.release ?? '').toLowerCase().includes(q) ||
        c.sections.some(
          (s) =>
            s.heading.toLowerCase().includes(q) ||
            (s.paragraphs ?? []).some((p) => p.toLowerCase().includes(q)) ||
            (s.bullets ?? []).some((b) => b.toLowerCase().includes(q))
        )
    );
  }, [search]);

  const handleDownloadManualPdf = async () => {
    setPdfLoading(true);
    try {
      await exportUserManualPdf();
      setMsg('Manual Técnico v2.0 ilustrado (SYGMA_Manual_do_Usuario_Completo.pdf) baixado.');
      setTimeout(() => setMsg(null), 5000);
    } finally {
      setPdfLoading(false);
    }
  };

  const scrollToChapter = (id: string) => {
    setActiveId(id);
    const el = document.getElementById(`manual-cap-${id}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 no-print">
        <div>
          <div className="flex items-center gap-2 text-sky-400 text-xs font-semibold uppercase tracking-wider mb-1">
            <BookOpen className="w-4 h-4" /> Documentação Técnica Oficial · Versão 2.0
          </div>
          <h1 className="font-display font-bold text-2xl text-white">
            Manual Técnico Ultradetalhado — SYGMA Wind Damage AI v2.0
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Especificação completa das entregas 2.0-A, 2.0-B, 2.0-C e 2.0-D com 8 ilustrações técnicas, equações, benchmarks da matriz CSV e guia offline/pendrive.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleDownloadManualPdf}
            disabled={pdfLoading}
            className="px-4 py-2 rounded-md bg-orange-500 hover:bg-orange-400 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-60"
          >
            {pdfLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />}
            {pdfLoading ? 'Gerando PDF v2.0...' : 'Baixar Manual PDF v2.0'}
          </button>
          <button
            onClick={() => window.print()}
            className="px-3.5 py-2 rounded-md border border-sky-400/35 hover:bg-sky-500/10 text-sky-300 text-xs font-semibold flex items-center gap-1.5"
          >
            <Printer className="w-4 h-4" /> Imprimir Manual
          </button>
        </div>
      </div>

      {/* Aviso de homologação */}
      <div className="sygma-card p-3.5 border-amber-500/35 bg-amber-950/20 flex items-center gap-2.5 text-xs text-amber-200 no-print">
        <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
        <span>
          Versão em homologação (<strong>Nível 1 — Estimativa</strong>): não utilize como ferramenta de dimensionamento profissional definitivo antes da conferência oficial de <strong>NBR-01..10</strong> e validação externa <strong>FEM/CFD</strong>.
        </span>
      </div>

      {msg && (
        <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-md bg-emerald-950/60 border border-emerald-500/35 text-xs text-emerald-300 no-print">
          <CheckCircle2 className="w-4 h-4" /> {msg}
        </div>
      )}

      <div className="hidden print:block pb-6 mb-6 border-b-2 border-slate-800">
        <h1 className="text-3xl font-bold">SYGMA WIND DAMAGE AI v2.0 — Manual Técnico Ultradetalhado</h1>
        <p className="text-sm mt-1">Reengenharia Matemática (2.0-A), Estrutural (2.0-B), Confiabilidade (2.0-C) e Homologação (2.0-D)</p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <aside className="xl:col-span-3 xl:sticky xl:top-20 sygma-card p-3.5 space-y-3 no-print">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar no manual v2.0..."
              className="w-full pl-8 pr-3 py-1.5 rounded-md bg-[#050b17] border border-sky-400/20 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
            />
          </div>

          <nav className="space-y-1 max-h-[65vh] overflow-y-auto pr-1">
            {filteredChapters.map((cap) => {
              const active = cap.id === activeId;
              return (
                <button
                  key={cap.id}
                  onClick={() => scrollToChapter(cap.id)}
                  className={`w-full text-left px-2.5 py-2 rounded-md text-xs flex items-start gap-2 transition-colors ${
                    active
                      ? 'bg-orange-500/15 border border-orange-500/35 text-white'
                      : 'border border-transparent text-slate-300 hover:bg-sky-500/10 hover:text-white'
                  }`}
                >
                  <span className="font-mono text-[10px] text-orange-400 mt-0.5 shrink-0">{cap.num}</span>
                  <div className="flex-1 min-w-0">
                    {cap.release && (
                      <span className="text-[9px] font-mono text-sky-400 uppercase block leading-none mb-0.5">
                        {cap.release}
                      </span>
                    )}
                    <span className="leading-snug block">{cap.title}</span>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                </button>
              );
            })}
          </nav>
        </aside>

        <div className="xl:col-span-9 space-y-5">
          {filteredChapters.map((cap) => (
            <article
              key={cap.id}
              id={`manual-cap-${cap.id}`}
              className="sygma-card print-surface p-5 md:p-6 space-y-4 scroll-mt-20"
            >
              <header className="border-b border-sky-400/15 pb-3">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-orange-400 font-semibold">CAPÍTULO {cap.num}</span>
                  {cap.release && (
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-400/25">
                      {cap.release}
                    </span>
                  )}
                </div>
                <h2 className="font-display font-bold text-xl text-white mt-0.5">{cap.title}</h2>
                <p className="text-xs text-slate-400 mt-1">{cap.summary}</p>
              </header>

              {cap.image && (
                <figure className="rounded-lg overflow-hidden border border-sky-400/20 bg-[#050b17]">
                  <img
                    src={cap.image.src}
                    alt={cap.image.alt}
                    referrerPolicy="no-referrer"
                    className="w-full h-auto max-h-[430px] object-cover block"
                    loading="lazy"
                  />
                  <figcaption className="px-3.5 py-2 text-[11px] text-slate-300 bg-[#071020] border-t border-sky-400/15 italic">
                    {cap.image.caption}
                  </figcaption>
                </figure>
              )}

              <div className="space-y-4">
                {cap.sections.map((sec, idx) => (
                  <section key={idx} className="space-y-2.5">
                    <h3 className="font-display font-semibold text-sm text-sky-300">{sec.heading}</h3>

                    {(sec.paragraphs ?? []).map((p, pi) => (
                      <p key={pi} className="text-xs md:text-[13px] text-slate-200 leading-relaxed">
                        {p}
                      </p>
                    ))}

                    {sec.formula && (
                      <div className="px-4 py-3 rounded-md bg-[#050b17] border border-orange-500/30 font-mono text-xs md:text-sm text-orange-300 overflow-x-auto">
                        {sec.formula}
                      </div>
                    )}

                    {sec.bullets && (
                      <ul className="space-y-1.5 pl-4 list-disc text-xs md:text-[13px] text-slate-200 leading-relaxed">
                        {sec.bullets.map((b, bi) => (
                          <li key={bi}>{b}</li>
                        ))}
                      </ul>
                    )}

                    {sec.table && (
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs text-left border-collapse">
                          <thead>
                            <tr className="bg-[#071020] border-b border-sky-400/25 text-sky-300">
                              {sec.table.headers.map((h) => (
                                <th key={h} className="py-2 px-3 font-semibold whitespace-nowrap">
                                  {h}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {sec.table.rows.map((row, ri) => (
                              <tr key={ri} className="border-b border-sky-400/10 hover:bg-sky-500/5">
                                {row.map((cell, ci) => (
                                  <td
                                    key={ci}
                                    className={`py-2 px-3 ${ci === 0 ? 'font-semibold text-white whitespace-nowrap' : 'text-slate-300'}`}
                                  >
                                    {cell}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {sec.callout && (
                      <div className="flex items-start gap-2.5 p-3 rounded-md bg-amber-950/35 border border-amber-500/30 text-xs text-amber-200 leading-relaxed">
                        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                        <span>{sec.callout}</span>
                      </div>
                    )}
                  </section>
                ))}
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
};
