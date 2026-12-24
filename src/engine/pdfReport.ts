import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Analyst, DamageLevel, Property, SimulationSnapshot } from '../types/sygma';
import { DAMAGE_LEVEL_INFO } from './nbr6123';
import { SteelOptimizationResult } from './v2/steelOptimizer';

const DAMAGE_ORDER: DamageLevel[] = ['D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6'];
const DAMAGE_COLORS: Record<DamageLevel, [number, number, number]> = {
  D0: [16, 185, 129],
  D1: [52, 211, 153],
  D2: [250, 204, 21],
  D3: [249, 115, 22],
  D4: [234, 88, 12],
  D5: [239, 68, 68],
  D6: [185, 28, 28],
};

function drawPageHeader(doc: jsPDF, pageTitle: string, rightText: string) {
  doc.setFillColor(7, 16, 32);
  doc.rect(0, 0, 210, 18, 'F');
  doc.setFillColor(249, 115, 22);
  doc.rect(0, 18, 210, 1.2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.text('SYGMA WIND DAMAGE', 14, 11.2);
  doc.setTextColor(148, 163, 184);
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`${pageTitle}  |  ${rightText}`, 196, 11.2, { align: 'right' });
}

function drawDamageScaleBar(doc: jsPDF, x: number, y: number, w: number, active: DamageLevel) {
  const segW = w / DAMAGE_ORDER.length;
  DAMAGE_ORDER.forEach((lvl, idx) => {
    const [r, g, b] = DAMAGE_COLORS[lvl];
    const isAct = lvl === active;
    doc.setFillColor(r, g, b);
    doc.rect(x + idx * segW, y, segW - 1, isAct ? 6.5 : 4, 'F');
    if (isAct) {
      doc.setDrawColor(255, 255, 255);
      doc.setLineWidth(0.5);
      doc.rect(x + idx * segW, y, segW - 1, 6.5, 'S');
    }
    doc.setFontSize(7);
    doc.setFont('helvetica', isAct ? 'bold' : 'normal');
    doc.setTextColor(isAct ? 255 : 180, isAct ? 255 : 192, isAct ? 255 : 210);
    doc.text(lvl, x + idx * segW + (segW - 1) / 2, y + (isAct ? 10.5 : 8.5), { align: 'center' });
  });
}

function drawDirectionalBarChart(
  doc: jsPDF,
  simulation: SimulationSnapshot,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const items = simulation.todosResultados;
  const maxIU = Math.max(1.2, ...items.map((r) => r.utilizacaoMax)) * 1.08;

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.25);
  doc.roundedRect(x, y, w, h, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Índice de Utilização Máximo (IU) por Direção do Vento (16 rumos)', x + 4, y + 6);

  const plotX = x + 12;
  const plotY = y + 11;
  const plotW = w - 18;
  const plotH = h - 22;

  // Grid & limit line IU = 1.0
  const yLimit = plotY + plotH - (1.0 / maxIU) * plotH;
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.15);
  [0.25, 0.5, 0.75, 1.0, 1.25].forEach((val) => {
    if (val > maxIU) return;
    const gy = plotY + plotH - (val / maxIU) * plotH;
    doc.line(plotX, gy, plotX + plotW, gy);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text(val.toFixed(2), plotX - 2, gy + 1.5, { align: 'right' });
  });

  // Bars
  const slotW = plotW / items.length;
  items.forEach((item, idx) => {
    const barH = Math.min(plotH, (item.utilizacaoMax / maxIU) * plotH);
    const bx = plotX + idx * slotW + slotW * 0.16;
    const bw = slotW * 0.68;
    const by = plotY + plotH - barH;
    const isCrit = item.direction === simulation.direcaoCritica;

    if (isCrit) {
      doc.setFillColor(249, 115, 22);
    } else if (item.utilizacaoMax >= 1.0) {
      doc.setFillColor(220, 38, 38);
    } else if (item.utilizacaoMax >= 0.85) {
      doc.setFillColor(234, 179, 8);
    } else {
      doc.setFillColor(14, 165, 233);
    }
    doc.rect(bx, by, bw, barH, 'F');

    doc.setFontSize(5.8);
    doc.setFont('helvetica', isCrit ? 'bold' : 'normal');
    doc.setTextColor(isCrit ? 194 : 71, isCrit ? 65 : 85, isCrit ? 12 : 105);
    doc.text(item.direction, bx + bw / 2, plotY + plotH + 4.5, { align: 'center' });
  });

  // Limit dashed line IU = 1.0
  doc.setDrawColor(220, 38, 38);
  doc.setLineWidth(0.35);
  doc.setLineDashPattern([1.5, 1.2], 0);
  doc.line(plotX, yLimit, plotX + plotW, yLimit);
  doc.setLineDashPattern([], 0);
  doc.setFontSize(6.2);
  doc.setTextColor(220, 38, 38);
  doc.text('Limite IU = 1,00', plotX + plotW - 1, yLimit - 1.5, { align: 'right' });

  // Legend
  const ly = y + h - 3.2;
  const legend: Array<{ label: string; color: [number, number, number] }> = [
    { label: 'Crítica', color: [249, 115, 22] },
    { label: 'IU < 0,85', color: [14, 165, 233] },
    { label: '0,85–1,00', color: [234, 179, 8] },
    { label: 'IU ≥ 1,00', color: [220, 38, 38] },
  ];
  let lx = plotX;
  legend.forEach((l) => {
    doc.setFillColor(...l.color);
    doc.rect(lx, ly - 2.1, 2.8, 2.2, 'F');
    doc.setTextColor(71, 85, 105);
    doc.setFontSize(6.2);
    doc.setFont('helvetica', 'normal');
    doc.text(l.label, lx + 4, ly);
    lx += 24;
  });
}

function drawSurfacePressureChart(
  doc: jsPDF,
  simulation: SimulationSnapshot,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const surfs = simulation.resultadoCritico.superficies.slice(0, 8);
  const maxAbs = Math.max(200, ...surfs.map((s) => Math.abs(s.pressaoLiquidaPa))) * 1.15;

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.25);
  doc.roundedRect(x, y, w, h, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`Pressões Líquidas por Superfície — Dir. ${simulation.direcaoCritica} (Pa)`, x + 4, y + 6);

  const labelW = 54;
  const plotX = x + labelW;
  const plotW = w - labelW - 14;
  const zeroX = plotX + plotW * 0.5;
  const rowH = (h - 14) / Math.max(1, surfs.length);

  doc.setDrawColor(100, 116, 139);
  doc.setLineWidth(0.25);
  doc.line(zeroX, y + 9, zeroX, y + h - 5);

  surfs.forEach((s, idx) => {
    const ry = y + 10 + idx * rowH;
    const barW = (Math.abs(s.pressaoLiquidaPa) / maxAbs) * (plotW * 0.48);
    const isPos = s.pressaoLiquidaPa >= 0;
    const shortName = s.superficie.length > 28 ? s.superficie.slice(0, 27) + '…' : s.superficie;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(51, 65, 85);
    doc.text(shortName, x + 4, ry + rowH * 0.58);

    if (isPos) {
      doc.setFillColor(249, 115, 22);
      doc.rect(zeroX, ry + rowH * 0.18, barW, rowH * 0.56, 'F');
      doc.setTextColor(194, 65, 12);
      doc.text(`+${s.pressaoLiquidaPa.toFixed(0)} Pa`, zeroX + barW + 1.5, ry + rowH * 0.58);
    } else {
      doc.setFillColor(14, 165, 233);
      doc.rect(zeroX - barW, ry + rowH * 0.18, barW, rowH * 0.56, 'F');
      doc.setTextColor(3, 105, 161);
      doc.text(`${s.pressaoLiquidaPa.toFixed(0)} Pa`, zeroX - barW - 1.5, ry + rowH * 0.58, { align: 'right' });
    }
  });
}

function drawReturnPeriodChart(
  doc: jsPDF,
  property: Property,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const periods = [10, 25, 50, 100, 200, 500];
  // Relação indicativa de S3 / Gumbel compatível com ABNT NBR 6123 (V50 = V0)
  const v0 = property.vento.v0Ms;
  const values = periods.map((T) => {
    const factor = 1 + 0.082 * Math.log(T / 50);
    return Number((v0 * Math.max(0.75, factor)).toFixed(1));
  });
  const minV = Math.floor(Math.min(...values) * 0.85);
  const maxV = Math.ceil(Math.max(...values) * 1.1);

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.25);
  doc.roundedRect(x, y, w, h, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Curva Preliminar: Velocidade de Vento × Período de Retorno (V0 = ' + v0.toFixed(1) + ' m/s)', x + 4, y + 6);

  const px = x + 14;
  const py = y + 11;
  const pw = w - 22;
  const ph = h - 20;

  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.15);
  for (let i = 0; i <= 4; i++) {
    const val = minV + ((maxV - minV) * i) / 4;
    const gy = py + ph - ((val - minV) / (maxV - minV)) * ph;
    doc.line(px, gy, px + pw, gy);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.2);
    doc.setTextColor(100, 116, 139);
    doc.text(`${val.toFixed(0)}`, px - 2, gy + 1.5, { align: 'right' });
  }

  const pts = periods.map((T, i) => ({
    T,
    v: values[i],
    cx: px + (i / (periods.length - 1)) * pw,
    cy: py + ph - ((values[i] - minV) / (maxV - minV)) * ph,
  }));

  doc.setDrawColor(249, 115, 22);
  doc.setLineWidth(0.8);
  for (let i = 0; i < pts.length - 1; i++) {
    doc.line(pts[i].cx, pts[i].cy, pts[i + 1].cx, pts[i + 1].cy);
  }

  pts.forEach((pt) => {
    doc.setFillColor(249, 115, 22);
    doc.circle(pt.cx, pt.cy, 1.3, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(15, 23, 42);
    doc.text(`${pt.v} m/s`, pt.cx, pt.cy - 2.6, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.2);
    doc.setTextColor(71, 85, 105);
    doc.text(`${pt.T}a`, pt.cx, py + ph + 4.5, { align: 'center' });
  });
}

export function exportSimulationPdf(
  simulation: SimulationSnapshot,
  property: Property,
  analyst: Analyst | undefined,
  mode: 'completo' | 'executivo',
  options?: { autoPrint?: boolean }
): string {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const reportCode = `SYG-REL-${simulation.hashReprodutibilidade.replace('SYG-', '')}-${mode === 'completo' ? 'C' : 'E'}`;
  const nowStr = new Date().toLocaleString('pt-BR');

  // ====== CAPA ======
  doc.setFillColor(5, 11, 23);
  doc.rect(0, 0, 210, 297, 'F');

  // Decorative angled accent strips
  doc.setFillColor(14, 165, 233);
  doc.rect(0, 0, 210, 3, 'F');
  doc.setFillColor(249, 115, 22);
  doc.rect(14, 38, 36, 3.2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(30);
  doc.text('SYGMA', 14, 58);
  doc.setTextColor(249, 115, 22);
  doc.text('WIND DAMAGE', 58, 58);

  doc.setTextColor(56, 189, 248);
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'normal');
  doc.text('EXTREME WIND & STRUCTURAL CONSEQUENCE ANALYSIS', 14, 67);

  doc.setTextColor(241, 245, 249);
  doc.setFontSize(17.5);
  doc.setFont('helvetica', 'bold');
  doc.text(
    mode === 'completo'
      ? 'RELATÓRIO TÉCNICO COMPLETO\nDE AÇÕES DO VENTO E CONSEQUÊNCIAS ESTRUTURAIS'
      : 'RELATÓRIO EXECUTIVO\nDE AVALIAÇÃO DE VULNERABILIDADE AO VENTO',
    14,
    96
  );

  doc.setFillColor(11, 24, 46);
  doc.roundedRect(14, 126, 182, 86, 3, 3, 'F');
  doc.setDrawColor(56, 189, 248);
  doc.setLineWidth(0.35);
  doc.roundedRect(14, 126, 182, 86, 3, 3, 'S');

  doc.setFontSize(9.5);
  const coverRows: Array<[string, string]> = [
    ['Empreendimento', property.nomeEmpreendimento],
    ['Localização', `${property.municipio}/${property.estado} — Lat ${property.latitude.toFixed(4)}, Lon ${property.longitude.toFixed(4)}`],
    ['Tipologia Estrutural', property.estrutura.templateNome],
    ['Norma Aplicada', simulation.norma],
    ['Motor de Cálculo', `${simulation.versaoMotor} · Hash ${simulation.hashReprodutibilidade}`],
    ['Responsável / Analista', analyst ? `${analyst.nomeCompleto} (${analyst.crea || 'Sem CREA'}/${analyst.ufCrea || '-'})` : simulation.analistaNome],
    ['Data de Emissão', nowStr],
    ['Código Único', reportCode],
  ];
  coverRows.forEach(([k, v], i) => {
    const y = 138 + i * 9.2;
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(56, 189, 248);
    doc.text(`${k}:`, 20, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(241, 245, 249);
    const valLines = doc.splitTextToSize(String(v), 120);
    doc.text(valLines[0], 70, y);
  });

  // Destaque do resultado global na capa + Escala visual D0–D6
  const dmgInfo = DAMAGE_LEVEL_INFO[simulation.damageLevel];
  doc.setFillColor(15, 29, 54);
  doc.roundedRect(14, 224, 182, 42, 3, 3, 'F');
  doc.setDrawColor(249, 115, 22);
  doc.setLineWidth(0.3);
  doc.roundedRect(14, 224, 182, 42, 3, 3, 'S');

  doc.setTextColor(249, 115, 22);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.text(`Estado de Dano Preliminar: ${simulation.damageLevel} — ${dmgInfo.label}`, 20, 235);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(226, 232, 240);
  doc.text(
    `Vk = ${simulation.vkMs.toFixed(2)} m/s (${simulation.vkKmh.toFixed(1)} km/h)   |   q = ${simulation.qPa.toFixed(1)} Pa   |   Dir. Crítica: ${simulation.direcaoCritica}   |   FS Tomb.: ${simulation.resultadoCritico.fsTombamento.toFixed(2)}`,
    20,
    243
  );
  drawDamageScaleBar(doc, 20, 249, 170, simulation.damageLevel);

  doc.setFontSize(7.8);
  doc.setTextColor(148, 163, 184);
  doc.text(
    'AVISO TÉCNICO: Documento gerado automaticamente para análise preliminar conforme ABNT NBR 6123:2023. Não substitui projeto estrutural detalhado, análise FEM/CFD ou ART.',
    14,
    280,
    { maxWidth: 182 }
  );

  // ====== PÁGINA 2 — RESUMO & PARÂMETROS NBR 6123 ======
  doc.addPage();
  drawPageHeader(doc, '1. Parâmetros Normativos e Verificações', `Código: ${reportCode}`);

  // KPI strip
  const kpis: Array<{ label: string; value: string; sub: string }> = [
    { label: 'Velocidade Vk', value: `${simulation.vkMs.toFixed(1)} m/s`, sub: `${simulation.vkKmh.toFixed(1)} km/h` },
    { label: 'Pressão Dinâmica q', value: `${simulation.qPa.toFixed(0)} Pa`, sub: `${simulation.qKpa.toFixed(3)} kPa` },
    { label: 'Direção Crítica', value: simulation.direcaoCritica, sub: `Cpi = ${simulation.resultadoCritico.cpi.toFixed(2)}` },
    { label: 'FS Tombamento', value: simulation.resultadoCritico.fsTombamento.toFixed(2), sub: `Desl.: ${simulation.resultadoCritico.deslocamentoTopoMm.toFixed(1)} mm` },
  ];
  kpis.forEach((k, i) => {
    const kx = 14 + i * 46;
    doc.setFillColor(11, 24, 46);
    doc.roundedRect(kx, 25, 44, 19, 2, 2, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.text(k.label, kx + 3.5, 31);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(255, 255, 255);
    doc.text(k.value, kx + 3.5, 37.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(56, 189, 248);
    doc.text(k.sub, kx + 3.5, 41.8);
  });

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('1. Caracterização do Imóvel e Parâmetros de Vento', 14, 53);

  autoTable(doc, {
    startY: 57,
    theme: 'grid',
    headStyles: { fillColor: [7, 16, 32], textColor: [255, 255, 255], fontSize: 8.5 },
    bodyStyles: { fontSize: 8.1, textColor: [30, 41, 59] },
    head: [['Parâmetro', 'Valor', 'Referência / Unidade']],
    body: [
      ['Razão Social / Empreendimento', `${property.razaoSocial} — ${property.nomeEmpreendimento}`, 'Cadastro'],
      ['Endereço / Município', `${property.endereco} — ${property.municipio}/${property.estado}`, `CEP ${property.cep}`],
      ['Dimensões (C × L × H pilares)', `${property.estrutura.comprimentoM} × ${property.estrutura.larguraM} × ${property.estrutura.alturaPilaresM} m`, 'Geometria'],
      ['Inclinação / Nº Pórticos', `${property.estrutura.inclinacaoGraus}° / ${property.estrutura.numeroPorticos} pórticos`, 'Estrutura'],
      ['Material Principal', property.estrutura.materialPrincipal.nome, `fy = ${property.estrutura.materialPrincipal.escoamentoMPa} MPa`],
      ['Velocidade Básica V0', `${property.vento.v0Ms.toFixed(1)} m/s (${(property.vento.v0Ms * 3.6).toFixed(1)} km/h)`, 'ABNT NBR 6123:2023'],
      ['Fator Topográfico S1', property.vento.s1Topografia.toFixed(2), property.vento.s1Descricao],
      ['Fator S2 (Rugosidade/Dim./Alt.)', simulation.s2Calculado.toFixed(4), `Cat. ${property.vento.categoriaRugosidade} · Classe ${property.vento.classeEdificacao}`],
      ['Fator Estatístico S3', property.vento.s3Valor.toFixed(2), `Grupo ${property.vento.grupoS3}`],
      ['Velocidade Característica Vk', `${simulation.vkMs.toFixed(2)} m/s (${simulation.vkKmh.toFixed(1)} km/h)`, 'Vk = V0 · S1 · S2 · S3'],
      ['Pressão Dinâmica q', `${simulation.qPa.toFixed(1)} Pa (${simulation.qKpa.toFixed(3)} kPa)`, `ρ = ${property.vento.densidadeArKgM3.toFixed(3)} kg/m³`],
      ['Momento Tombamento / Estab.', `${simulation.resultadoCritico.momentoTombamentoKNm.toFixed(1)} / ${simulation.resultadoCritico.momentoEstabilizanteKNm.toFixed(1)} kN·m`, `FS = ${simulation.resultadoCritico.fsTombamento.toFixed(2)}`],
    ],
  });

  const yAfterP1 = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 155;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('2. Verificação Preliminar dos Componentes (Direção Crítica)', 14, yAfterP1 + 10);

  autoTable(doc, {
    startY: yAfterP1 + 14,
    theme: 'striped',
    headStyles: { fillColor: [7, 16, 32], textColor: [255, 255, 255], fontSize: 8.2 },
    bodyStyles: { fontSize: 7.8, textColor: [30, 41, 59] },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 4) {
        const val = String(data.cell.raw);
        if (val === 'Não conforme') data.cell.styles.textColor = [185, 28, 28];
        else if (val === 'Próx. limite') data.cell.styles.textColor = [161, 98, 7];
        else data.cell.styles.textColor = [4, 120, 87];
        data.cell.styles.fontStyle = 'bold';
      }
    },
    head: [['Elemento', 'Solicitação', 'Resistência', 'IU', 'Estado', 'Critério']],
    body: simulation.resultadoCritico.verificacoes.map((c) => [
      c.elemento,
      `${c.solicitacaoValor.toFixed(2)} ${c.unidade}`,
      `${c.resistenciaValor.toFixed(2)} ${c.unidade}`,
      c.indiceUtilizacao.toFixed(3),
      c.estado === 'conforme' ? 'Conforme' : c.estado === 'proximo_limite' ? 'Próx. limite' : 'Não conforme',
      c.normaFonte,
    ]),
  });

  // ====== PÁGINA 3 — COMPLETO: GRÁFICOS, PRESSÕES, 16 DIREÇÕES ======
  if (mode === 'completo') {
    doc.addPage();
    drawPageHeader(doc, '2. Pressões, Gráficos Direcionais e Envoltória 16 Direções', `Código: ${reportCode}`);
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.text(`3. Pressões e Forças — Direção Crítica (${simulation.direcaoCritica})`, 14, 27);

    autoTable(doc, {
      startY: 31,
      theme: 'grid',
      headStyles: { fillColor: [7, 16, 32], fontSize: 7.8 },
      bodyStyles: { fontSize: 7.4 },
      head: [['Superfície', 'Área (m²)', 'Cpe', 'Cpi', 'p Líq. (Pa)', 'Força (kN)', 'Ação']],
      body: simulation.resultadoCritico.superficies.map((s) => [
        s.superficie,
        s.areaM2.toFixed(1),
        s.cpe.toFixed(2),
        s.cpi.toFixed(2),
        s.pressaoLiquidaPa.toFixed(1),
        s.forcaKN.toFixed(2),
        s.acao === 'sobrepressao' ? 'Sobrepressão' : s.acao === 'succao' ? 'Sucção' : 'Neutra',
      ]),
    });

    const yAfterSurf = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 100;
    drawSurfacePressureChart(doc, simulation, 14, yAfterSurf + 4, 182, 46);
    drawDirectionalBarChart(doc, simulation, 14, yAfterSurf + 54, 182, 46);

    const yTable16 = yAfterSurf + 106;
    if (yTable16 > 195) {
      doc.addPage();
      drawPageHeader(doc, '3. Tabela Completa — 16 Direções', `Código: ${reportCode}`);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11.5);
      doc.setTextColor(15, 23, 42);
      doc.text('4. Envoltória Direcional Completa (16 Direções)', 14, 28);
      autoTable(doc, {
        startY: 32,
        theme: 'striped',
        headStyles: { fillColor: [7, 16, 32], fontSize: 7.8 },
        bodyStyles: { fontSize: 7.4 },
        head: [['Dir.', 'Âng. (°)', 'Vk (m/s)', 'q (Pa)', 'F horiz (kN)', 'F lev. (kN)', 'FS Tomb.', 'Desl. (mm)', 'IU máx', 'Nível']],
        body: simulation.todosResultados.map((r) => [
          r.direction,
          `${r.windAngleDeg}°`,
          r.vkMs.toFixed(1),
          r.qPa.toFixed(0),
          r.forcaHorizontalTotalKN.toFixed(1),
          r.forcaSustentacaoTotalKN.toFixed(1),
          r.fsTombamento.toFixed(2),
          r.deslocamentoTopoMm.toFixed(1),
          r.utilizacaoMax.toFixed(2),
          r.damageLevel,
        ]),
      });
    } else {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text('4. Envoltória Direcional (16 Direções Cardeais e Colaterais)', 14, yTable16);
      autoTable(doc, {
        startY: yTable16 + 4,
        theme: 'striped',
        headStyles: { fillColor: [7, 16, 32], fontSize: 7.4 },
        bodyStyles: { fontSize: 7 },
        head: [['Dir.', 'Vk (m/s)', 'q (Pa)', 'F horiz (kN)', 'F lev. (kN)', 'FS Tomb.', 'Desl. (mm)', 'IU máx', 'Nível']],
        body: simulation.todosResultados.map((r) => [
          r.direction,
          r.vkMs.toFixed(1),
          r.qPa.toFixed(0),
          r.forcaHorizontalTotalKN.toFixed(1),
          r.forcaSustentacaoTotalKN.toFixed(1),
          r.fsTombamento.toFixed(2),
          r.deslocamentoTopoMm.toFixed(1),
          r.utilizacaoMax.toFixed(2),
          r.damageLevel,
        ]),
      });
    }

    // ====== PÁGINA FINAL — PERÍODO DE RETORNO, CONSEQUÊNCIAS, HIPÓTESES, ASSINATURA ======
    doc.addPage();
    drawPageHeader(doc, '4. Curva de Retorno, Consequências e Responsabilidade', `Código: ${reportCode}`);

    drawReturnPeriodChart(doc, property, 14, 26, 182, 48);

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.text('5. Exposição Patrimonial e Ocupação Cadastrada', 14, 83);

    const totalVal =
      property.consequencias.valorImovelBRL +
      property.consequencias.valorEquipamentosBRL +
      property.consequencias.valorEstoquesBRL +
      property.consequencias.valorInstalacoesBRL;
    const totalPessoas =
      property.consequencias.funcionarios +
      property.consequencias.clientesPico +
      property.consequencias.visitantes +
      property.consequencias.terceirizados;

    autoTable(doc, {
      startY: 87,
      theme: 'grid',
      headStyles: { fillColor: [7, 16, 32], fontSize: 8.5 },
      bodyStyles: { fontSize: 8 },
      head: [['Indicador de Consequência', 'Valor Cadastrado']],
      body: [
        ['População potencialmente exposta (pico)', `${totalPessoas} pessoas`],
        ['Valor patrimonial total exposto', totalVal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })],
        ['Faturamento diário informado', property.consequencias.faturamentoDiarioBRL.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })],
        ['Tempo estimado de evacuação', `${property.consequencias.tempoEvacuacaoMin} min`],
        ['Rota de fuga principal', property.consequencias.rotaFugaPrincipal],
      ],
    });

    let y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 140) + 10;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('6. Hipóteses de Cálculo Adotadas', 14, y);
    y += 6;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    simulation.hipoteses.forEach((h) => {
      const lines = doc.splitTextToSize(`• ${h}`, 180);
      doc.text(lines, 16, y);
      y += lines.length * 4.3 + 1.2;
    });

    y += 5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('7. Limitações e Responsabilidade Técnica', 14, y);
    y += 6;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    simulation.limitacoes.forEach((l) => {
      const lines = doc.splitTextToSize(`• ${l}`, 180);
      doc.text(lines, 16, y);
      y += lines.length * 4.3 + 1.2;
    });

    // Bloco de assinatura
    const sigY = Math.min(260, y + 18);
    doc.setDrawColor(100, 116, 139);
    doc.setLineWidth(0.3);
    doc.line(14, sigY, 102, sigY);
    doc.setFontSize(8.2);
    doc.setTextColor(30, 41, 59);
    doc.text(
      analyst
        ? `${analyst.nomeCompleto} — ${analyst.especialidade}\nCREA: ${analyst.crea || 'Não informado'}/${analyst.ufCrea || '-'}  |  ${analyst.empresa}`
        : `${simulation.analistaNome} — Revisão profissional requerida`,
      14,
      sigY + 4.5
    );
    doc.text(`Hash de Reprodutibilidade: ${simulation.hashReprodutibilidade}`, 196, sigY + 4.5, { align: 'right' });
  }

  // Rodapé em todas as páginas
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    if (p > 1) {
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.2);
      doc.line(14, 284, 196, 284);
      doc.setFontSize(7.6);
      doc.setTextColor(100, 116, 139);
      doc.text(`SYGMA Wind Damage · ${simulation.versaoMotor} · Emitido em ${nowStr}`, 14, 289.5);
      doc.text(`Página ${p} de ${totalPages}`, 196, 289.5, { align: 'right' });
    }
  }

  if (options?.autoPrint) {
    doc.autoPrint({ variant: 'non-conform' });
  }
  doc.save(`${reportCode}.pdf`);
  return reportCode;
}

export function exportSimulationCsv(simulation: SimulationSnapshot): void {
  const headers = [
    'Direcao',
    'Angulo_Global_graus',
    'Angulo_Relativo_graus',
    'Vk_m_s',
    'q_Pa',
    'Cpi',
    'Forca_Horizontal_kN',
    'Forca_Levantamento_kN',
    'Momento_Tombamento_kNm',
    'Momento_Estabilizante_kNm',
    'FS_Tombamento',
    'FS_Deslizamento',
    'Deslocamento_Topo_mm',
    'Indice_Utilizacao_Max',
    'Nivel_Dano',
  ];
  const rows = simulation.todosResultados.map((r) => [
    r.direction,
    r.windAngleDeg,
    r.relativeAngleDeg,
    r.vkMs,
    r.qPa,
    r.cpi,
    r.forcaHorizontalTotalKN,
    r.forcaSustentacaoTotalKN,
    r.momentoTombamentoKNm,
    r.momentoEstabilizanteKNm,
    r.fsTombamento,
    r.fsDeslizamento,
    r.deslocamentoTopoMm,
    r.utilizacaoMax,
    r.damageLevel,
  ]);
  const csv = [headers.join(';'), ...rows.map((row) => row.join(';'))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `SYGMA_${simulation.hashReprodutibilidade}_16direcoes.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

async function loadImageAsDataUrl(src: string): Promise<string | null> {
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Falha ao carregar imagem'));
      img.src = src;
    });
    const canvas = document.createElement('canvas');
    const maxW = 1280;
    const scale = img.naturalWidth > maxW ? maxW / img.naturalWidth : 1;
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.86);
  } catch {
    return null;
  }
}

export async function exportUserManualPdf(): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const nowStr = new Date().toLocaleDateString('pt-BR');

  const [imgPipe, imgVec, imgDsm, imgProb, imgRough, imgUsb] = await Promise.all([
    loadImageAsDataUrl('/src/assets/images/v2_validation_pipeline_1798107520404.jpg'),
    loadImageAsDataUrl('/src/assets/images/v2_vector_equilibrium_3d_1798107518341.jpg'),
    loadImageAsDataUrl('/src/assets/images/v2_matrix_frame_dsm_1798107518580.jpg'),
    loadImageAsDataUrl('/src/assets/images/v2_gumbel_montecarlo_1798107519063.jpg'),
    loadImageAsDataUrl('/src/assets/images/manual_nbr6123_roughness_1798106360445.jpg'),
    loadImageAsDataUrl('/src/assets/images/manual_offline_pendrive_1798106361394.jpg'),
  ]);

  // CAPA DO MANUAL V2.0
  doc.setFillColor(5, 11, 23);
  doc.rect(0, 0, 210, 297, 'F');
  doc.setFillColor(14, 165, 233);
  doc.rect(0, 0, 210, 4, 'F');
  doc.setFillColor(249, 115, 22);
  doc.rect(14, 38, 42, 3.5, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(28);
  doc.text('SYGMA', 14, 58);
  doc.setTextColor(249, 115, 22);
  doc.text('WIND DAMAGE AI', 56, 58);

  doc.setTextColor(56, 189, 248);
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'normal');
  doc.text('MANUAL TÉCNICO ULTRADETALHADO — REENGENHARIA VERSÃO 2.0 (2.0-A A 2.0-D)', 14, 68);

  doc.setTextColor(241, 245, 249);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('Motor Matemático, Análise Matricial,\nConfiabilidade (Gumbel / Monte Carlo)\ne Homologação Integral', 14, 98);

  if (imgPipe) {
    doc.addImage(imgPipe, 'JPEG', 14, 140, 182, 102);
  }

  doc.setFontSize(9);
  doc.setTextColor(251, 191, 36);
  doc.text('ESTADO: NÍVEL 1 — ESTIMATIVA (NÃO LIBERADO PARA DIMENSIONAMENTO PROFISSIONAL DEFINITIVO)', 14, 260);
  doc.setTextColor(148, 163, 184);
  doc.text(`Versão 2.0.0-alpha  |  Referência: ABNT NBR 6123 / Matriz de Validação CSV  |  Gerado em ${nowStr}`, 14, 270);
  doc.text('SYGMA AIS — Engenharia a favor da vida', 14, 277);

  const writeSection = (title: string, paragraphs: string[], image?: { data: string | null; caption: string; h?: number }) => {
    doc.addPage();
    drawPageHeader(doc, title, 'Manual Técnico v2.0');
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13.5);
    doc.text(title, 14, 30);

    let y = 39;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(30, 41, 59);
    paragraphs.forEach((p) => {
      const lines = doc.splitTextToSize(p, 182);
      if (y + lines.length * 4.8 > 270) {
        doc.addPage();
        drawPageHeader(doc, title, 'Manual Técnico v2.0 (cont.)');
        y = 28;
      }
      doc.text(lines, 14, y);
      y += lines.length * 4.8 + 4;
    });

    if (image?.data) {
      const ih = image.h ?? 98;
      if (y + ih + 14 > 280) {
        doc.addPage();
        drawPageHeader(doc, title, 'Diagrama Técnico');
        y = 28;
      }
      doc.addImage(image.data, 'JPEG', 14, y + 2, 182, ih);
      doc.setFontSize(8);
      doc.setFont('helvetica', 'italic');
      doc.setTextColor(71, 85, 105);
      doc.text(image.caption, 14, y + ih + 7, { maxWidth: 182 });
    }
  };

  writeSection(
    '2.0-A — Motor Matemático, Unidades, Cpe/Cpi e Equilíbrio Vetorial',
    [
      'A Entrega 2.0-A centraliza todas as conversões dimensionais SI (km/h <-> m/s, Pa <-> kPa <-> MPa <-> GPa, N <-> kN <-> tf, normalização angular [0,360)), bloqueia entradas impossíveis (Vk <= 0, rho <= 0, soma de aberturas > área da fachada) e substitui o hash FNV-1a por SHA-256 síncrono offline.',
      'A composição de forças deixa de usar soma de módulos e passa a integrar vetorialmente F = soma(p_i * A_i * n_i) e M = soma(r_i x F_i) em sistema destro (X=largura, Y=comprimento, Z=altura), verificando resíduo numérico |soma F + R_base| <= 1e-6 N e |soma M + M_base| <= 1e-6 N.m.',
      'Os 9 cenários independentes de Cpi (fechada +, fechada -, permeável, aberturas dominantes barlavento/sotavento/lateral, portões abertos, ruptura fachada e ruptura cobertura) são avaliados separadamente e marcados como pendentes de conferência em edição oficial da ABNT NBR 6123 (NBR-09).',
    ],
    { data: imgVec, caption: 'Figura 1 — Integração vetorial de pressões e momentos sobre as faces reais do galpão (Entrega 2.0-A).' }
  );

  writeSection(
    '2.0-A — Georreferenciamento, Mapa Real e Rugosidades I–V',
    [
      'O mapa do Brasil no Dashboard utiliza polígonos geográficos simplificados das 27 unidades federativas embarcados offline (72 KB). Os valores estaduais servem apenas como triagem visual e não substituem a leitura oficial das isopletas para o município do projeto.',
      'O fator S2 = b * Fr * (z / 10)^p é avaliado para cada setor direcional com altura mínima z >= 5 m.',
    ],
    { data: imgRough, caption: 'Figura 2 — Categorias de rugosidade do terreno I a V e perfil vertical de vento (ABNT NBR 6123).' }
  );

  writeSection(
    '2.0-B — Solver Matricial DSM 2D, Seções Reais e Fundações',
    [
      'A Entrega 2.0-B adiciona o banco de seções reais verificáveis em SI (perfis W, HP, Ue, Tubulares, Concreto retangular e Madeira com A, Ix, Iy, Wx, Wy e origem documentada) e função de seção residual para avaliar corrosão medida sem dupla penalização.',
      'O solver matricial de Rigidez Direta (DSM) resolve pórticos planos Euler-Bernoulli (3 graus de liberdade por nó: u, v, theta) via eliminação gaussiana com pivotamento parcial, retornando deslocamentos, reações, esforços internos (N, V, M) e verificação independente de equilíbrio global.',
      'Fundações: o módulo separa explicitamente resultado estrutural preliminar, equilíbrio global e capacidade geotécnica. Sem dados geotécnicos reais (SPT, sigma_adm, gamma_s), o status geotécnico é reportado como DADOS INSUFICIENTES.',
    ],
    { data: imgDsm, caption: 'Figura 3 — Esquema do Método da Rigidez Direta (DSM) 2D e seção metálica W real (Entrega 2.0-B).' }
  );

  writeSection(
    '2.0-C — Confiabilidade: Gumbel, Monte Carlo / LHS e Solvers',
    [
      'A Entrega 2.0-C reconstrói o motor probabilístico sobre a função de estado limite g(X) = R(X) - S(X) (falha em g <= 0), utilizando PRNG determinístico Mulberry32 com semente (seed) configurável para reprodutibilidade exata (PROB-MC-01).',
      'Foram eliminados todos os percentuais de sensibilidade fixos da versão 1.0: agora a contribuição relativa de cada variável (V, S2, Cpi, R) é calculada dinamicamente por correlação linear de Pearson (R^2) diretamente sobre as amostras geradas.',
      'O ajuste Gumbel suporta Método dos Momentos e L-Momentos, calcula bandas de confiança de 95% e emite alerta automático quando n < 10 ou n < 20 anos. Os adaptadores OpenSees, CalculiX e OpenFOAM geram arquivos reais, mas permanecem explicitamente como PENDENTE — EXECUÇÃO.',
    ],
    { data: imgProb, caption: 'Figura 4 — Diagrama conceitual do estado limite g(X) = R(X) - S(X) e distribuição Gumbel (Entrega 2.0-C).' }
  );

  writeSection(
    '2.0-D — Homologação, Matriz CSV (72 Casos) e Uso em Pendrive',
    [
      'A função runCompleteEngineeringAudit() executa automaticamente todos os 55 benchmarks computacionais da matriz anexa (MAT-Q, UNI, AERO-P, VET-F/S/M, EST-UDL/CAN/AX/EUL, PROB-N, STAT-G, VAL-GEO/UNIT/ANG, PROB-MC) e mantém explicitamente como PENDENTE os 10 casos NBR-01..10 e os 7 casos FEM/CFD externos.',
      'Enquanto qualquer item obrigatório permanecer pendente, a trava de maturidade mantém a plataforma em NÍVEL 1 — ESTIMATIVA e bloqueia a liberação para dimensionamento profissional definitivo.',
      'Operação Offline e Pendrive: execute "npm run build", copie a pasta dist/ para o pendrive junto com INICIAR_SYGMA_WINDOWS.bat, iniciar_sygma_linux_mac.sh, LEIAME_PENDRIVE.txt e o arquivo JSON de backup exportado na aba Configurações.',
    ],
    { data: imgUsb, caption: 'Figura 5 — Operação offline portátil via pendrive USB e restauração de backup JSON.' }
  );

  const totalPages = doc.getNumberOfPages();
  for (let p = 2; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.2);
    doc.line(14, 284, 196, 284);
    doc.setFontSize(7.6);
    doc.setTextColor(100, 116, 139);
    doc.text('SYGMA Wind Damage AI v2.0 — Manual Técnico Ultradetalhado', 14, 289.5);
    doc.text(`Página ${p} de ${totalPages}`, 196, 289.5, { align: 'right' });
  }

  doc.save('SYGMA_Manual_do_Usuario_Completo.pdf');
}

function drawOptimizationMassChart(
  doc: jsPDF,
  opt: SteelOptimizationResult,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const bars = [
    { label: 'Atual', kg: opt.baseline.totalMassKg, color: [100, 116, 139] as [number, number, number] },
    ...opt.topCandidates.slice(0, 5).map((c, idx) => ({
      label: `#${idx + 1} ${c.pilar.id.replace('x', '×')}/${c.viga.id.replace('x', '×')}`,
      kg: c.totalMassKg,
      color: (idx === 0 ? [249, 115, 22] : [14, 165, 233]) as [number, number, number],
    })),
  ];
  const maxKg = Math.max(100, ...bars.map((b) => b.kg)) * 1.15;

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.25);
  doc.roundedRect(x, y, w, h, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Comparativo de Consumo Total de Aço (kg) — Atual × Melhores Combinações', x + 4, y + 6);

  const labelW = 54;
  const plotX = x + labelW;
  const plotW = w - labelW - 22;
  const rowH = (h - 13) / Math.max(1, bars.length);

  bars.forEach((b, idx) => {
    const ry = y + 10 + idx * rowH;
    const barW = (b.kg / maxKg) * plotW;

    doc.setFont('helvetica', idx <= 1 ? 'bold' : 'normal');
    doc.setFontSize(6.6);
    doc.setTextColor(30, 41, 59);
    const lbl = b.label.length > 26 ? b.label.slice(0, 25) + '…' : b.label;
    doc.text(lbl, x + 4, ry + rowH * 0.6);

    doc.setFillColor(...b.color);
    doc.rect(plotX, ry + rowH * 0.16, barW, rowH * 0.58, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.6);
    doc.setTextColor(15, 23, 42);
    doc.text(
      `${b.kg.toLocaleString('pt-BR', { maximumFractionDigits: 0 })} kg`,
      plotX + barW + 2,
      ry + rowH * 0.6
    );
  });
}

export function exportSteelOptimizationPdf(
  opt: SteelOptimizationResult,
  property: Property,
  analyst: Analyst | undefined,
  options?: { autoPrint?: boolean }
): string {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const reportCode = `SYG-OPT-${opt.sha256Hash.slice(0, 8)}`;
  const nowStr = new Date().toLocaleString('pt-BR');

  // ====== PÁGINA 1 — CABEÇALHO & COMPARATIVO ANTES × DEPOIS ======
  doc.setFillColor(5, 11, 23);
  doc.rect(0, 0, 210, 38, 'F');
  doc.setFillColor(14, 165, 233);
  doc.rect(0, 0, 210, 2.5, 'F');
  doc.setFillColor(249, 115, 22);
  doc.rect(0, 38, 210, 1.5, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(19);
  doc.text('SYGMA', 14, 17);
  doc.setTextColor(249, 115, 22);
  doc.text('WIND DAMAGE', 42, 17);

  doc.setTextColor(226, 232, 240);
  doc.setFontSize(11);
  doc.text('RELATÓRIO DE OTIMIZAÇÃO DE SEÇÕES METÁLICAS (MENOR CONSUMO DE AÇO)', 14, 26);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Código: ${reportCode}   |   Hash SHA-256: ${opt.sha256Hash}   |   Emitido em ${nowStr}   |   Motor: ${opt.engineVersion}`,
    14,
    33
  );

  // KPI strip
  const savingsLabel =
    opt.savingsKg >= 0
      ? `-${opt.savingsKg.toLocaleString('pt-BR', { maximumFractionDigits: 0 })} kg (-${opt.savingsPct.toFixed(1)}%)`
      : `+${Math.abs(opt.savingsKg).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} kg (+${Math.abs(opt.savingsPct).toFixed(1)}%)`;

  const kpis: Array<{ label: string; value: string; sub: string; accent?: [number, number, number] }> = [
    {
      label: 'Direção Crítica',
      value: opt.directionUsed,
      sub: `Vk=${opt.vkMsUsed.toFixed(1)} m/s · q=${opt.qPaUsed.toFixed(0)} Pa`,
    },
    {
      label: 'Peso Atual',
      value: `${opt.baseline.totalMassKg.toLocaleString('pt-BR', { maximumFractionDigits: 0 })} kg`,
      sub: `${opt.baseline.pilar.id} / ${opt.baseline.viga.id}`,
    },
    {
      label: 'Peso Otimizado',
      value: `${opt.optimal.totalMassKg.toLocaleString('pt-BR', { maximumFractionDigits: 0 })} kg`,
      sub: `${opt.optimal.pilar.id} / ${opt.optimal.viga.id}`,
      accent: [56, 189, 248],
    },
    {
      label: opt.savingsKg >= 0 ? 'Economia de Aço' : 'Reforço Necessário',
      value: savingsLabel,
      sub: opt.feasibleFound ? 'Viável (IU ≤ 1,00)' : 'Verificar catálogo',
      accent: opt.savingsKg >= 0 ? [52, 211, 153] : [249, 115, 22],
    },
  ];
  kpis.forEach((k, i) => {
    const kx = 14 + i * 46;
    doc.setFillColor(11, 24, 46);
    doc.roundedRect(kx, 45, 44, 19, 2, 2, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(148, 163, 184);
    doc.text(k.label, kx + 3, 50.5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...(k.accent ?? [255, 255, 255]));
    doc.text(k.value, kx + 3, 56.8);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.2);
    doc.setTextColor(203, 213, 225);
    doc.text(k.sub, kx + 3, 61.5);
  });

  // Dados do imóvel e parâmetros da otimização
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('1. Identificação do Imóvel e Parâmetros de Otimização', 14, 73);

  autoTable(doc, {
    startY: 76,
    theme: 'grid',
    headStyles: { fillColor: [7, 16, 32], fontSize: 8 },
    bodyStyles: { fontSize: 7.8, textColor: [30, 41, 59] },
    head: [['Parâmetro', 'Valor', 'Parâmetro', 'Valor']],
    body: [
      ['Empreendimento', property.nomeEmpreendimento, 'Município / UF', `${property.municipio}/${property.estado}`],
      [
        'Geometria (C × L × H)',
        `${property.estrutura.comprimentoM} × ${property.estrutura.larguraM} × ${property.estrutura.alturaPilaresM} m`,
        'Nº de Pórticos / Inclinação',
        `${property.estrutura.numeroPorticos} / ${property.estrutura.inclinacaoGraus}°`,
      ],
      [
        'Direção Crítica / Vk',
        `${opt.directionUsed} (${opt.vkMsUsed.toFixed(2)} m/s)`,
        'Pressão q / Cpi / γf',
        `${opt.qPaUsed.toFixed(1)} Pa / ${opt.cpiUsed.toFixed(2)} / ${opt.gammaFUsed.toFixed(2)}`,
      ],
      [
        'Base / Limite Desloc.',
        `${opt.fixedBase ? 'Engastada' : 'Rotulada'} / H/${opt.driftLimitRatio} (${opt.driftLimitMm.toFixed(1)} mm)`,
        'Aço (fy / fyd) / Perda Corrosão',
        `${opt.fyMPa} / ${opt.fydMPa} MPa / ${(opt.corrosionLossRatio * 100).toFixed(0)}%`,
      ],
      [
        'Combinações Avaliadas',
        `${opt.evaluatedCount} (${opt.feasibleCount} viáveis)`,
        'Responsável / Analista',
        analyst ? `${analyst.nomeCompleto} (${analyst.crea || 'S/ CREA'})` : 'Revisão pendente',
      ],
    ],
  });

  const yAfterInfo = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 120;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('2. Comparativo Técnico: Seções Atuais × Seções Otimizadas', 14, yAfterInfo + 9);

  autoTable(doc, {
    startY: yAfterInfo + 12,
    theme: 'striped',
    headStyles: { fillColor: [7, 16, 32], fontSize: 8 },
    bodyStyles: { fontSize: 7.8, textColor: [30, 41, 59] },
    head: [['Item', 'Atual (Referência)', 'Otimizado (Menor Aço)', 'Variação / Status']],
    body: [
      ['Perfil dos Pilares', opt.baseline.pilar.nome, opt.optimal.pilar.nome, `${opt.baseline.colMassKg.toFixed(0)} → ${opt.optimal.colMassKg.toFixed(0)} kg`],
      ['Perfil das Vigas / Tesouras', opt.baseline.viga.nome, opt.optimal.viga.nome, `${opt.baseline.rafterMassKg.toFixed(0)} → ${opt.optimal.rafterMassKg.toFixed(0)} kg`],
      ['Perfil das Terças', opt.baseline.terca.nome, opt.optimal.terca.nome, `${opt.baseline.purlinMassKg.toFixed(0)} → ${opt.optimal.purlinMassKg.toFixed(0)} kg`],
      [
        'Consumo Total de Aço (kg)',
        `${opt.baseline.totalMassKg.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} kg`,
        `${opt.optimal.totalMassKg.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} kg`,
        savingsLabel,
      ],
      ['IU Pilar (N/A + M/Wx)/fyd', opt.baseline.iuPilar.toFixed(3), opt.optimal.iuPilar.toFixed(3), opt.optimal.iuPilar <= 1 ? 'OK (≤ 1,00)' : 'Excede limite'],
      ['IU Viga (N/A + M/Wx)/fyd', opt.baseline.iuViga.toFixed(3), opt.optimal.iuViga.toFixed(3), opt.optimal.iuViga <= 1 ? 'OK (≤ 1,00)' : 'Excede limite'],
      ['IU Terça (M/Wx)/fyd', opt.baseline.iuTerca.toFixed(3), opt.optimal.iuTerca.toFixed(3), opt.optimal.iuTerca <= 1 ? 'OK (≤ 1,00)' : 'Excede limite'],
      [
        'Deslocamento Topo (mm)',
        `${opt.baseline.maxDispMm.toFixed(1)} mm`,
        `${opt.optimal.maxDispMm.toFixed(1)} mm`,
        `Limite: ${opt.driftLimitMm.toFixed(1)} mm`,
      ],
      [
        'Momento Máx. Pilar / Viga',
        `${opt.baseline.maxMomentPilarKNm.toFixed(1)} / ${opt.baseline.maxMomentVigaKNm.toFixed(1)} kN·m`,
        `${opt.optimal.maxMomentPilarKNm.toFixed(1)} / ${opt.optimal.maxMomentVigaKNm.toFixed(1)} kN·m`,
        opt.optimal.equilibriumApproved ? 'Equilíbrio OK' : 'Verificar equil.',
      ],
    ],
  });

  const yAfterComp = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 195;
  drawOptimizationMassChart(doc, opt, 14, yAfterComp + 6, 182, 54);

  // ====== PÁGINA 2 — RANKING DE ALTERNATIVAS, HIPÓTESES, AVISOS E ASSINATURA ======
  doc.addPage();
  drawPageHeader(doc, 'Ranking de Combinações e Premissas', `Código: ${reportCode}`);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.text('3. Melhores Combinações Avaliadas (Catálogo Gerdau W/HP + Ue)', 14, 28);

  autoTable(doc, {
    startY: 32,
    theme: 'grid',
    headStyles: { fillColor: [7, 16, 32], fontSize: 7.4 },
    bodyStyles: { fontSize: 7.2, textColor: [30, 41, 59] },
    head: [['#', 'Pilar', 'Viga', 'Terça', 'Aço (kg)', 'IU Pilar', 'IU Viga', 'IU Terça', 'Desl. (mm)', 'Status']],
    body: opt.topCandidates.map((c) => [
      c.rank,
      c.pilar.nome,
      c.viga.nome,
      c.terca.nome,
      c.totalMassKg.toLocaleString('pt-BR', { maximumFractionDigits: 0 }),
      c.iuPilar.toFixed(2),
      c.iuViga.toFixed(2),
      c.iuTerca.toFixed(2),
      c.maxDispMm.toFixed(1),
      c.feasible ? 'Viável' : 'Acima lim.',
    ]),
  });

  let y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 110) + 10;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('4. Premissas de Cálculo (DSM 2D)', 14, y);
  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.3);
  doc.setTextColor(51, 65, 85);
  opt.assumptions.forEach((a) => {
    const lines = doc.splitTextToSize(`• ${a}`, 180);
    doc.text(lines, 16, y);
    y += lines.length * 4.3 + 1.4;
  });

  y += 5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(180, 83, 9);
  doc.text('5. Avisos Técnicos e Limitações (Pré-dimensionamento)', 14, y);
  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.3);
  doc.setTextColor(51, 65, 85);
  opt.warnings.forEach((w) => {
    const lines = doc.splitTextToSize(`• ${w}`, 180);
    doc.text(lines, 16, y);
    y += lines.length * 4.3 + 1.4;
  });

  // Assinatura
  const sigY = Math.min(258, y + 20);
  doc.setDrawColor(100, 116, 139);
  doc.setLineWidth(0.3);
  doc.line(14, sigY, 108, sigY);
  doc.setFontSize(8.2);
  doc.setTextColor(30, 41, 59);
  doc.text(
    analyst
      ? `${analyst.nomeCompleto} — ${analyst.especialidade}\nCREA: ${analyst.crea || 'Não informado'}/${analyst.ufCrea || '-'}  |  ${analyst.empresa}`
      : 'Responsável Técnico — Revisão obrigatória antes de fabricação/obra',
    14,
    sigY + 4.5
  );
  doc.text(`Hash SHA-256: ${opt.sha256Hash}`, 196, sigY + 4.5, { align: 'right' });

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.2);
    doc.line(14, 284, 196, 284);
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text('SYGMA Wind Damage AI v2.0 — Relatório de Otimização de Seções Metálicas (Nível 1 — Estimativa)', 14, 289.5);
    doc.text(`Página ${p} de ${totalPages}`, 196, 289.5, { align: 'right' });
  }

  if (options?.autoPrint) {
    doc.autoPrint({ variant: 'non-conform' });
  }
  doc.save(`${reportCode}.pdf`);
  return reportCode;
}
