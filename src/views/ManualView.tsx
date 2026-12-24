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
} from 'lucide-react';
import { exportUserManualPdf } from '../engine/pdfReport';

interface ManualChapter {
  id: string;
  num: string;
  title: string;
  summary: string;
  image?: {
    src: string;
    caption: string;
    alt: string;
  };
  sections: Array<{
    heading: string;
    paragraphs: string[];
    bullets?: string[];
    table?: {
      headers: string[];
      rows: string[][];
    };
    formula?: string;
    callout?: string;
  }>;
}

const MANUAL_CHAPTERS: ManualChapter[] = [
  {
    id: 'visao-geral',
    num: '01',
    title: 'Visão Geral e Arquitetura do Sistema',
    summary: 'Propósito da plataforma, módulos integrados e fluxo de trabalho técnico do início ao laudo.',
    sections: [
      {
        heading: 'O que é o SYGMA Wind Damage',
        paragraphs: [
          'O SYGMA Wind Damage é uma plataforma de engenharia voltada à análise preliminar de ações de vento extremo e consequências estruturais em galpões industriais, centros logísticos, supermercados e edificações comerciais no Brasil.',
          'Toda a base de cálculo segue as formulações da ABNT NBR 6123:2023 (Forças devidas ao vento em edificações), permitindo obter resultados reproduzíveis, auditáveis e rastreados por hash único de simulação.',
        ],
        bullets: [
          'Cadastro completo de imóveis, geometria, aberturas (Cpi) e estado de conservação.',
          'Gestão completa de analistas responsáveis (cadastrar, editar, ativar e excluir).',
          'Mapa interativo do Brasil com contornos geográficos reais das 27 UFs (100% offline).',
          'Simulação dinâmica em 3D com partículas de vento, rajadas e oscilação estrutural.',
          'Relatórios técnicos em PDF com gráficos vetoriais, impressão direta em A4 e exportação CSV/JSON.',
          'Operação offline (PWA + Service Worker) e pacote portátil para execução via pendrive.',
        ],
      },
      {
        heading: 'Fluxo de Trabalho Recomendado',
        paragraphs: [
          'Para garantir consistência normativa e rastreabilidade do laudo, siga esta sequência:',
        ],
        table: {
          headers: ['Etapa', 'Menu', 'Ação Principal', 'Resultado'],
          rows: [
            ['1', 'Analistas de Consequências', 'Cadastrar e ativar o engenheiro/analista responsável', 'Nome, CREA e UF gravados nos relatórios'],
            ['2', 'Cadastro de Imóveis', 'Informar dimensões, cobertura, aberturas e ocupação', 'Modelo geométrico base validado'],
            ['3', 'Georreferenciamento', 'Definir Lat/Lon e rugosidade setorial (I–V)', 'V0 e S2 ajustados ao local'],
            ['4', 'Meteorologia / Histórico', 'Consultar Open-Meteo ou importar CSV INMET', 'Série de rajadas e extremos locais'],
            ['5', 'Modelagem 3D', 'Ajustar tipologia e visualizar simulação dinâmica', 'Inspeção visual de sucção e deslocamento'],
            ['6', 'Cálculos Normativos', 'Executar envoltória das 16 direções', 'Direção crítica, Vk, q, FS e D0–D6'],
            ['7', 'Relatórios Técnicos', 'Emitir PDF Completo/Executivo ou imprimir', 'Documento técnico pronto para arquivamento'],
          ],
        },
      },
    ],
  },
  {
    id: 'cadastro-analistas',
    num: '02',
    title: 'Cadastro de Imóveis, Aberturas (Cpi) e Analistas',
    summary: 'Como gerenciar responsáveis técnicos (CRUD completo) e configurar corretamente a envoltória de aberturas.',
    sections: [
      {
        heading: 'Gestão de Analistas (Cadastrar, Editar, Ativar e Excluir)',
        paragraphs: [
          'Acesse o menu "Analistas de Consequências". O analista marcado como Ativo aparece no cabeçalho superior, assina todas as simulações executadas e é identificado automaticamente na capa e no rodapé de assinatura dos relatórios PDF.',
        ],
        bullets: [
          'Cadastrar: clique em "Novo Analista", preencha nome completo, empresa, CREA/UF, especialidade, e-mail e perfil (Administrador, Engenheiro Estrutural, Analista de Consequências, Operador ou Visualizador).',
          'Editar: clique no ícone de lápis no cartão do analista para corrigir dados sem perder o histórico de simulações.',
          'Ativar: clique em "Ativar" para trocar imediatamente o responsável técnico da sessão.',
          'Excluir: clique no ícone de lixeira e confirme na barra de confirmação exibida no próprio cartão. O sistema impede excluir o único analista restante.',
        ],
      },
      {
        heading: 'Aberturas e Coeficiente de Pressão Interna (Cpi)',
        paragraphs: [
          'A definição correta das aberturas (portões, docas, janelas e venezianas) é determinante para evitar subestimar as forças de arrancamento da cobertura. Quando uma abertura dominante a barlavento rompe ou permanece aberta durante uma tempestade, a pressão interna positiva soma-se à sucção externa do telhado.',
        ],
        table: {
          headers: ['Cenário de Abertura', 'Cpi Típico', 'Impacto na Cobertura'],
          rows: [
            ['Edificação fechada / estanque (4 faces permeáveis iguais)', '+0,20 / −0,30', 'Moderado (usa-se o mais desfavorável)'],
            ['Abertura dominante a barlavento (portão aberto p/ vento)', '+0,70 a +0,80', 'Crítico — eleva fortemente a sucção líquida'],
            ['Abertura dominante a sotavento ou face lateral', '−0,30 a −0,50', 'Reduz arrancamento, aumenta pressão interna em paredes'],
          ],
        },
      },
    ],
  },
  {
    id: 'georreferenciamento',
    num: '03',
    title: 'Georreferenciamento, Mapa do Brasil e Rugosidades I–V',
    summary: 'Entenda os contornos reais das 27 UFs no Dashboard e como classificar a rugosidade do entorno conforme NBR 6123.',
    image: {
      src: '/src/assets/images/manual_nbr6123_roughness_1798106360445.jpg',
      alt: 'Categorias de rugosidade do terreno I a V e perfil vertical de vento da ABNT NBR 6123',
      caption: 'Figura 1 — Categorias de rugosidade do terreno (I a V) conforme ABNT NBR 6123:2023 e perfil vertical de crescimento da velocidade do vento com a altura z.',
    },
    sections: [
      {
        heading: 'Mapa do Brasil com Polígonos Reais (Offline)',
        paragraphs: [
          'O mapa exibido na tela de entrada (Dashboard) utiliza os polígonos geográficos simplificados de todos os 27 estados brasileiros, embutidos diretamente no aplicativo. Mesmo em campo, sem acesso à internet ou rodando a partir de um pendrive, o mapa renderiza com nitidez e exibe a velocidade básica de referência V0 (m/s) de cada UF ao passar o mouse ou clicar.',
        ],
      },
      {
        heading: 'Categorias de Rugosidade do Terreno (NBR 6123)',
        paragraphs: [
          'O fator S2 depende da categoria de rugosidade do terreno a barlavento da edificação, da classe de dimensão da edificação (A, B ou C) e da altura acima do solo (z).',
        ],
        table: {
          headers: ['Categoria', 'Descrição do Terreno', 'Exemplos Típicos', 'Efeito em S2'],
          rows: [
            ['I', 'Superfícies lisas de grandes dimensões (> 5 km)', 'Mar calmo, lagos, rios extensos', 'Maior velocidade (menor atrito)'],
            ['II', 'Terrenos abertos em nível ou pouco ondulados', 'Zonas rurais, aeroportos, campos', 'Alta velocidade'],
            ['III', 'Terrenos planos com obstáculos baixos e esparsos', 'Subúrbios, distritos industriais', 'Intermediária'],
            ['IV', 'Terrenos cobertos por obstáculos numerosos', 'Áreas urbanas residenciais/comerciais', 'Reduzida pelo atrito'],
            ['V', 'Terrenos com obstáculos altos e densos', 'Centros urbanos verticalizados', 'Menor velocidade (alta turbulência)'],
          ],
        },
      },
    ],
  },
  {
    id: 'meteorologia',
    num: '04',
    title: 'Motor Meteorológico e Importação de CSV',
    summary: 'Como combinar Open-Meteo, reanálise ERA5 e dados de estações automáticas INMET/BDMEP.',
    sections: [
      {
        heading: 'Fontes Suportadas',
        paragraphs: [
          'A aba "Meteorologia" permite consultar séries de vento reais para a latitude e longitude do imóvel ativo através da API pública Open-Meteo (quando houver internet) ou importar manualmente arquivos CSV exportados do INMET / BDMEP (funciona 100% offline).',
        ],
        bullets: [
          'Sempre compare rajadas máximas registradas localmente (3 s) com a velocidade básica normativa V0 da NBR 6123.',
          'Em regiões sujeitas a tempestades convectivas severas ou microexplosões (Sul, Oeste PR, MS, SP), recomenda-se documentar eventos históricos na aba "Banco de Eventos".',
        ],
      },
    ],
  },
  {
    id: 'simulacao-3d',
    num: '05',
    title: 'Biblioteca Paramétrica e Simulação Dinâmica 3D',
    summary: 'Como operar o túnel de vento 3D interativo, partículas aerodinâmicas, rajadas e zonas de sucção.',
    image: {
      src: '/src/assets/images/manual_wind_pressure_zones_1798106360877.jpg',
      alt: 'Corte isométrico de galpão com zonas de sobrepressão em laranja e sucção em ciano',
      caption: 'Figura 2 — Zonas aerodinâmicas típicas sob vento lateral: sobrepressão positiva na fachada de barlavento (laranja) e sucção intensa na cobertura, bordas e cumeeira (ciano).',
    },
    sections: [
      {
        heading: 'Recursos da Simulação Dinâmica 3D',
        paragraphs: [
          'O visualizador 3D do SYGMA gera automaticamente a estrutura paramétrica (pórticos, pilares, treliças, terças, cobertura e fechamentos) a partir das dimensões cadastradas do imóvel.',
          'Durante a simulação dinâmica em tempo real, o motor anima centenas de partículas de fluxo de ar desviadas aerodinamicamente sobre o telhado em duas águas, aplica modulação harmônica de rajadas e produz oscilação estrutural proporcional à velocidade Vk e à altura da edificação.',
        ],
        bullets: [
          'Controles de Câmera: clique esquerdo para rotacionar, scroll para zoom e botão direito para mover (pan).',
          'Botão Play / Pausa: inicia ou congela a animação de vento e rajadas para inspeção detalhada ou captura de tela.',
          'Seletor de Velocidade (0,5× / 1× / 2×): acelera ou desacelera o escoamento das partículas de ar.',
          'Indicador de Rajada ao Vivo: exibe instantaneamente a velocidade modulada pela rajada (m/s) e a pressão dinâmica correspondente.',
          'Seletor de Direção (16 rumos): rotaciona o campo de vento para visualizar o impacto em qualquer ângulo de incidência.',
        ],
      },
    ],
  },
  {
    id: 'nbr6123',
    num: '06',
    title: 'Cálculos Normativos ABNT NBR 6123:2023',
    summary: 'Equações, fatores S1/S2/S3, pressão dinâmica e envoltória direcional de 16 rumos.',
    sections: [
      {
        heading: 'Formulações Fundamentais',
        paragraphs: [
          'O motor interno determina a velocidade característica do vento Vk e a pressão dinâmica de obstrução q em todas as 16 direções cardeais e colaterais (N, NNE, NE, ENE, E, ESE, SE, SSE, S, SSO, SO, OSO, O, ONO, NO, NNO).',
        ],
        formula: 'Vk = V0 · S1 · S2 · S3    |    q = 0,5 · ρ · Vk²    |    p = q · (Cpe − Cpi)',
        table: {
          headers: ['Variável', 'Unidade', 'Significado Técnico'],
          rows: [
            ['V0', 'm/s', 'Velocidade básica do vento (rajada 3 s, período de retorno 50 anos, z = 10 m, Cat. II)'],
            ['S1', 'adimensional', 'Fator topográfico (1,00 plano; > 1,00 morros/taludes; 0,90 vales protegidos)'],
            ['S2', 'adimensional', 'Fator de rugosidade do terreno, dimensões da edificação (Classe A/B/C) e altura z'],
            ['S3', 'adimensional', 'Fator estatístico (Grupo 1: 1,10 essenciais; Grupo 2: 1,00 normal; Grupo 3: 0,95 baixo)'],
            ['ρ', 'kg/m³', 'Massa específica do ar (padrão 1,225 kg/m³ ao nível do mar, ajustável por altitude)'],
            ['Cpe / Cpi', 'adimensional', 'Coeficientes de pressão externa e interna por superfície'],
          ],
        },
        callout: 'Importante: valores positivos de pressão líquida (p > 0) representam sobrepressão (empurrando a superfície para dentro); valores negativos (p < 0) representam sucção (arrancamento para fora).',
      },
    ],
  },
  {
    id: 'estrutural-danos',
    num: '07',
    title: 'Análise Estrutural, Solvers e Estados D0–D6',
    summary: 'Modos críticos de falha por vento extremo, escala de dano SYGMA e integração com OpenSees/CalculiX/OpenFOAM.',
    image: {
      src: '/src/assets/images/manual_damage_mechanisms_1798106359876.jpg',
      alt: 'Pontos críticos de falha progressiva por vento extremo em estrutura metálica industrial',
      caption: 'Figura 3 — Mecanismos progressivos de dano por vento extremo: arrancamento de telhas em borda, flambagem de terças, sobrecarga em ligação de beiral, deslocamento lateral de pórtico e arrancamento de chumbadores.',
    },
    sections: [
      {
        heading: 'Escala Preliminar de Estados de Dano (D0 a D6)',
        paragraphs: [
          'Com base no máximo Índice de Utilização (IU = Solicitação / Resistência), no Fator de Segurança ao Tombamento e no deslocamento de topo, o SYGMA classifica cada direção analisada na escala D0–D6:',
        ],
        table: {
          headers: ['Nível', 'Classificação', 'Interpretação Preliminar'],
          rows: [
            ['D0', 'Sem Dano', 'Comportamento elástico dentro de todas as folgas normativas (IU < 0,65).'],
            ['D1', 'Dano Superficial', 'Solicitações elevadas em fixações/vedações sem comprometimento estrutural.'],
            ['D2', 'Dano Leve', 'Possível perda localizada de telhas ou ruflos em bordas/cumeeira.'],
            ['D3', 'Dano Moderado / Severo', 'Elementos próximos ou acima do limite (IU ≥ 1,00); risco de destelhamento parcial.'],
            ['D4', 'Dano Severo', 'Falha em fechamentos/terças com aumento abrupto de pressão interna.'],
            ['D5', 'Dano Estrutural Grave', 'Escoamento/instabilidade em pórticos principais ou ancoragens.'],
            ['D6', 'Colapso Iminente', 'Comprometimento global severo exigindo interdição e reforço imediato.'],
          ],
        },
      },
      {
        heading: 'Integração Avançada (OpenSees / CalculiX / OpenFOAM)',
        paragraphs: [
          'O SYGMA gera arquivos de entrada prontos (TCL para OpenSees, INP para CalculiX e caso base OpenFOAM) na aba "Análise Estrutural". Esses arquivos devem ser executados em servidor/estação local com os solvers instalados para análises não lineares geométricas, de material e CFD completo.',
        ],
      },
    ],
  },
  {
    id: 'relatorios-impressao',
    num: '08',
    title: 'Relatórios Detalhados em PDF e Impressão',
    summary: 'Emissão de laudos executivos e completos com gráficos vetoriais, impressão limpa em A4 e exportação de dados.',
    sections: [
      {
        heading: 'Opções de Saída na Aba Relatórios Técnicos',
        paragraphs: [
          'A geração de documentos ocorre localmente no navegador, sem envio de dados para servidores externos, e funciona mesmo no modo offline ou a partir de pendrive.',
        ],
        bullets: [
          'Baixar PDF Completo: gera arquivo A4 com capa escura SYGMA, escala visual D0–D6, KPIs, parâmetros NBR 6123, verificação colorida de elementos, gráfico vetorial de pressões por superfície, gráfico de barras de IU para as 16 direções, curva preliminar de Velocidade × Período de Retorno, consequências, hipóteses, limitações e bloco de assinatura.',
          'Gerar PDF p/ Impressão: gera o mesmo PDF completo com marcador automático de abertura do diálogo de impressão.',
          'PDF Executivo: resumo gerencial de 2 páginas focado em decisão rápida.',
          'Imprimir Página Atual (ou Ctrl+P): o CSS de impressão oculta automaticamente menus e barras escuras, gerando saída limpa em preto sobre fundo branco pronta para impressora.',
          'Exportar CSV e JSON: exporta a tabela completa de 16 direções (compatível com Excel) e o snapshot imutável para auditoria.',
        ],
      },
    ],
  },
  {
    id: 'offline-pendrive',
    num: '09',
    title: 'Operação Offline, Backup e Cópia para Pendrive',
    summary: 'Como rodar o SYGMA Wind Damage 100% sem internet e transportar o sistema completo em um pendrive.',
    image: {
      src: '/src/assets/images/manual_offline_pendrive_1798106361394.jpg',
      alt: 'Notebook executando o SYGMA Wind Damage offline conectado a um pendrive',
      caption: 'Figura 4 — Operação portátil em campo via pendrive USB sem necessidade de conexão com a internet.',
    },
    sections: [
      {
        heading: 'Como Copiar o Sistema para um Pendrive (Passo a Passo)',
        paragraphs: [
          'Na aba "Configurações", o SYGMA disponibiliza um kit completo para uso portátil offline:',
        ],
        bullets: [
          '1. Gere a versão compilada do aplicativo executando "npm run build" na pasta do projeto. Isso cria a pasta dist/ contendo o sistema, o mapa do Brasil em JSON, o Service Worker e as 4 ilustrações deste manual.',
          '2. Copie a pasta dist/ para uma pasta no pendrive (ex.: PENDRIVE/SYGMA_WIND_PORTATIL/dist/).',
          '3. Em Configurações → Pacote Portátil para Pendrive, clique em "Baixar Inicializador Windows (.bat)", "Baixar Script Linux/Mac (.sh)" e "Baixar Instruções LEIAME_PENDRIVE.txt", colocando-os ao lado da pasta dist/.',
          '4. Clique em "Exportar Backup (JSON)" e salve o arquivo em PENDRIVE/SYGMA_WIND_PORTATIL/backups/.',
          '5. Em qualquer outro computador sem internet, conecte o pendrive e dê duplo clique em INICIAR_SYGMA_WINDOWS.bat (ou execute ./iniciar_sygma_linux_mac.sh no Linux/macOS). O sistema abrirá em http://localhost:4173.',
          '6. Para carregar seus imóveis, analistas e simulações no novo computador, abra Configurações → "Restaurar Backup (Importar JSON)" e selecione o arquivo salvo na pasta backups/.',
        ],
        callout: 'Nota: apenas consultas em tempo real à API Open-Meteo e imagens de satélite online requerem internet. Todos os cálculos NBR 6123, mapa do Brasil, simulação 3D, manual ilustrado e emissão de PDF funcionam 100% offline.',
      },
    ],
  },
  {
    id: 'limitacoes',
    num: '10',
    title: 'Limitações Técnicas, Validação e Boas Práticas',
    summary: 'Responsabilidade técnica profissional e checklist de validação antes de emitir parecer final.',
    sections: [
      {
        heading: 'Responsabilidade Técnica e ART',
        paragraphs: [
          'O SYGMA Wind Damage atua como ferramenta de apoio à engenharia para triagem, simulação preliminar paramétrica, estudo de cenários e geração de memória de cálculo rastreável. Seus resultados não substituem o dimensionamento estrutural definitivo, ensaios em túnel de vento, CFD/FEM validado nem a emissão de ART/RRT por profissional legalmente habilitado junto ao CREA/CAU.',
        ],
        bullets: [
          'Confira sempre a altitude e a densidade do ar (ρ) para cidades em planalto.',
          'Valide se há efeitos de vizinhança (efeito Venturi / galpões muito próximos) que exigem CFD.',
          'Inspecione in loco o estado de conservação de parafusos autobrocantes, terças e chumbadores.',
          'Arquive o arquivo JSON de backup junto ao PDF emitido para garantir reprodutibilidade futura.',
        ],
      },
    ],
  },
];

export const ManualView: React.FC = () => {
  const [activeId, setActiveId] = useState<string>(MANUAL_CHAPTERS[0].id);
  const [search, setSearch] = useState('');
  const [pdfLoading, setPdfLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const filteredChapters = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return MANUAL_CHAPTERS;
    return MANUAL_CHAPTERS.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.summary.toLowerCase().includes(q) ||
        c.sections.some(
          (s) =>
            s.heading.toLowerCase().includes(q) ||
            s.paragraphs.some((p) => p.toLowerCase().includes(q)) ||
            (s.bullets ?? []).some((b) => b.toLowerCase().includes(q))
        )
    );
  }, [search]);

  const handleDownloadManualPdf = async () => {
    setPdfLoading(true);
    try {
      await exportUserManualPdf();
      setMsg('Manual completo ilustrado (SYGMA_Manual_do_Usuario_Completo.pdf) baixado com sucesso.');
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
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 no-print">
        <div>
          <div className="flex items-center gap-2 text-sky-400 text-xs font-semibold uppercase tracking-wider mb-1">
            <BookOpen className="w-4 h-4" /> Documentação Técnica Oficial
          </div>
          <h1 className="font-display font-bold text-2xl text-white">Manual Ilustrado do Usuário — SYGMA Wind Damage</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Guia completo e passo a passo com diagramas técnicos, equações NBR 6123, simulação dinâmica 3D, impressão de PDFs e execução offline em pendrive.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleDownloadManualPdf}
            disabled={pdfLoading}
            className="px-4 py-2 rounded-md bg-orange-500 hover:bg-orange-400 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-60"
          >
            {pdfLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />}
            {pdfLoading ? 'Gerando PDF...' : 'Baixar Manual PDF Ilustrado'}
          </button>
          <button
            onClick={() => window.print()}
            className="px-3.5 py-2 rounded-md border border-sky-400/35 hover:bg-sky-500/10 text-sky-300 text-xs font-semibold flex items-center gap-1.5"
          >
            <Printer className="w-4 h-4" /> Imprimir Manual
          </button>
        </div>
      </div>

      {msg && (
        <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-md bg-emerald-950/60 border border-emerald-500/35 text-xs text-emerald-300 no-print">
          <CheckCircle2 className="w-4 h-4" /> {msg}
        </div>
      )}

      {/* Capa imprimível (aparece só na impressão) */}
      <div className="hidden print:block pb-6 mb-6 border-b-2 border-slate-800">
        <h1 className="text-3xl font-bold">SYGMA WIND DAMAGE — Manual Técnico do Usuário</h1>
        <p className="text-sm mt-1">Guia Ilustrado de Operação, Engenharia de Vento (ABNT NBR 6123:2023), Simulação 3D e Uso Offline/Pendrive</p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Índice lateral navegável */}
        <aside className="xl:col-span-3 xl:sticky xl:top-20 sygma-card p-3.5 space-y-3 no-print">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar no manual..."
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
                  <span className="leading-snug flex-1">{cap.title}</span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                </button>
              );
            })}
            {filteredChapters.length === 0 && (
              <p className="text-[11px] text-slate-500 px-2 py-3">Nenhum capítulo encontrado para “{search}”.</p>
            )}
          </nav>
        </aside>

        {/* Conteúdo dos capítulos */}
        <div className="xl:col-span-9 space-y-5">
          {filteredChapters.map((cap) => (
            <article
              key={cap.id}
              id={`manual-cap-${cap.id}`}
              className="sygma-card print-surface p-5 md:p-6 space-y-4 scroll-mt-20"
            >
              <header className="border-b border-sky-400/15 pb-3">
                <span className="font-mono text-xs text-orange-400 font-semibold">CAPÍTULO {cap.num}</span>
                <h2 className="font-display font-bold text-xl text-white mt-0.5">{cap.title}</h2>
                <p className="text-xs text-slate-400 mt-1">{cap.summary}</p>
              </header>

              {cap.image && (
                <figure className="rounded-lg overflow-hidden border border-sky-400/20 bg-[#050b17]">
                  <img
                    src={cap.image.src}
                    alt={cap.image.alt}
                    referrerPolicy="no-referrer"
                    className="w-full h-auto max-h-[420px] object-cover block"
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

                    {sec.paragraphs.map((p, pi) => (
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
