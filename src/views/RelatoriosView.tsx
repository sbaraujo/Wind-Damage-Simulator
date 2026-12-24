import React, { useState } from 'react';
import { FileText, Download, CheckCircle2, Printer, BookOpen, Loader2 } from 'lucide-react';
import { Analyst, IssuedReport, Property, SimulationSnapshot } from '../types/sygma';
import { exportSimulationCsv, exportSimulationPdf, exportUserManualPdf } from '../engine/pdfReport';
import { downloadTextFile } from '../engine/solverAdapters';
import { DAMAGE_LEVEL_INFO } from '../engine/nbr6123';

interface RelatoriosViewProps {
  simulations: SimulationSnapshot[];
  properties: Property[];
  analysts: Analyst[];
  activeAnalyst: Analyst;
  reports: IssuedReport[];
  onRecordReport: (rep: IssuedReport) => void;
}

export const RelatoriosView: React.FC<RelatoriosViewProps> = ({
  simulations,
  properties,
  analysts,
  activeAnalyst,
  reports,
  onRecordReport,
}) => {
  const [selectedSimId, setSelectedSimId] = useState<string>(simulations[0]?.id ?? '');
  const [lastIssued, setLastIssued] = useState<string | null>(null);
  const [manualLoading, setManualLoading] = useState(false);

  const sim = simulations.find((s) => s.id === selectedSimId) ?? simulations[0];
  const prop = properties.find((p) => p.id === sim?.propertyId) ?? properties[0];

  const handlePdf = (mode: 'completo' | 'executivo', autoPrint = false) => {
    if (!sim || !prop) return;
    const analyst = analysts.find((a) => a.id === sim.analistaId) ?? activeAnalyst;
    const code = exportSimulationPdf(sim, prop, analyst, mode, { autoPrint });
    onRecordReport({
      id: `rep-${Date.now()}`,
      codigoUnico: code,
      simulationId: sim.id,
      propertyNome: prop.nomeEmpreendimento,
      tipo: mode,
      analistaNome: analyst.nomeCompleto,
      emitidoEm: new Date().toISOString(),
      formato: 'PDF',
    });
    setLastIssued(
      autoPrint
        ? `Relatório ${code}.pdf preparado para impressão e baixado.`
        : `Relatório ${code}.pdf gerado com gráficos vetoriais e tabelas.`
    );
    setTimeout(() => setLastIssued(null), 5000);
  };

  const handleManualPdf = async () => {
    setManualLoading(true);
    try {
      await exportUserManualPdf();
      setLastIssued('Manual ilustrado SYGMA_Manual_do_Usuario_Completo.pdf baixado.');
      setTimeout(() => setLastIssued(null), 5000);
    } finally {
      setManualLoading(false);
    }
  };

  const handleCsv = () => {
    if (!sim) return;
    exportSimulationCsv(sim);
    onRecordReport({
      id: `rep-${Date.now()}`,
      codigoUnico: `CSV-${sim.hashReprodutibilidade}`,
      simulationId: sim.id,
      propertyNome: sim.propertyNome,
      tipo: 'completo',
      analistaNome: activeAnalyst.nomeCompleto,
      emitidoEm: new Date().toISOString(),
      formato: 'CSV',
    });
  };

  const handleJson = () => {
    if (!sim) return;
    downloadTextFile(
      `SYGMA_snapshot_${sim.hashReprodutibilidade}.json`,
      JSON.stringify(sim, null, 2),
      'application/json'
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 no-print">
        <div>
          <h1 className="font-display font-bold text-2xl text-white">Relatórios Técnicos e Impressão</h1>
          <p className="text-xs text-slate-400">
            PDFs detalhados com capa, gráficos vetoriais de pressão e 16 direções, curva de retorno, tabelas NBR 6123, impressão direta e manual ilustrado.
          </p>
        </div>
        <button
          onClick={handleManualPdf}
          disabled={manualLoading}
          className="px-3.5 py-2 rounded-md border border-sky-400/35 bg-sky-500/10 hover:bg-sky-500/20 text-xs font-semibold text-sky-300 flex items-center gap-1.5 disabled:opacity-60"
        >
          {manualLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <BookOpen className="w-4 h-4" />}
          {manualLoading ? 'Gerando Manual PDF...' : 'Baixar Manual do Usuário (PDF)'}
        </button>
      </div>

      {lastIssued && (
        <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-md bg-emerald-950/60 border border-emerald-500/35 text-xs text-emerald-300 no-print">
          <CheckCircle2 className="w-4 h-4" /> {lastIssued}
        </div>
      )}

      {sim && prop ? (
        <>
          <div className="sygma-card p-5 space-y-4 no-print">
            <label className="block text-xs text-slate-300 max-w-xl">
              Simulação Base (Snapshot Imutável)
              <select
                value={sim.id}
                onChange={(e) => setSelectedSimId(e.target.value)}
                className="mt-1.5 w-full px-3 py-2 rounded-md bg-[#050b17] border border-sky-400/25 text-sm text-white"
              >
                {simulations.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.propertyNome} — {s.hashReprodutibilidade} — {s.damageLevel} ({new Date(s.dataHoraIso).toLocaleDateString('pt-BR')})
                  </option>
                ))}
              </select>
            </label>

            <div className="flex flex-wrap gap-2.5">
              <button
                onClick={() => handlePdf('completo', false)}
                className="px-4 py-2.5 rounded-md bg-orange-500 hover:bg-orange-400 text-xs font-bold text-white flex items-center gap-2"
              >
                <FileText className="w-4 h-4" /> Baixar PDF Completo
              </button>
              <button
                onClick={() => handlePdf('completo', true)}
                className="px-4 py-2.5 rounded-md bg-amber-600 hover:bg-amber-500 text-xs font-bold text-white flex items-center gap-2"
              >
                <Printer className="w-4 h-4" /> Gerar PDF p/ Impressão
              </button>
              <button
                onClick={() => handlePdf('executivo', false)}
                className="px-4 py-2.5 rounded-md bg-sky-600 hover:bg-sky-500 text-xs font-bold text-white flex items-center gap-2"
              >
                <FileText className="w-4 h-4" /> PDF Executivo
              </button>
              <button
                onClick={() => window.print()}
                className="px-4 py-2.5 rounded-md border border-slate-500 hover:bg-slate-800 text-xs font-semibold text-slate-100 flex items-center gap-2"
              >
                <Printer className="w-4 h-4" /> Imprimir Página Atual
              </button>
              <button
                onClick={handleCsv}
                className="px-4 py-2.5 rounded-md border border-sky-400/30 hover:bg-sky-500/10 text-xs font-semibold text-sky-300 flex items-center gap-2"
              >
                <Download className="w-4 h-4" /> Exportar CSV
              </button>
              <button
                onClick={handleJson}
                className="px-4 py-2.5 rounded-md border border-slate-600 hover:bg-slate-800 text-xs font-semibold text-slate-200 flex items-center gap-2"
              >
                <Download className="w-4 h-4" /> Exportar JSON
              </button>
            </div>
          </div>

          {/* Pré-visualização imprimível */}
          <div className="sygma-card print-surface p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-sky-400/15 pb-3">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-sky-400 font-semibold">Pré-visualização para Impressão</p>
                <h2 className="font-display font-bold text-lg text-white mt-0.5">{prop.nomeEmpreendimento}</h2>
                <p className="text-xs text-slate-400">
                  {prop.municipio}/{prop.estado} · {sim.norma} · Hash {sim.hashReprodutibilidade} · Analista: {sim.analistaNome}
                </p>
              </div>
              <div className="text-right tabular-nums">
                <span className="text-xs text-slate-400 block">Estado Preliminar</span>
                <span className="font-display font-bold text-xl text-orange-400">
                  {sim.damageLevel} — {DAMAGE_LEVEL_INFO[sim.damageLevel].label}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
              <div className="p-3 rounded-md bg-[#050b17] border border-sky-400/15">
                <div className="text-slate-400">Vk</div>
                <div className="text-white font-bold text-base">{sim.vkMs.toFixed(1)} m/s</div>
                <div className="text-slate-500">{sim.vkKmh.toFixed(1)} km/h</div>
              </div>
              <div className="p-3 rounded-md bg-[#050b17] border border-sky-400/15">
                <div className="text-slate-400">Pressão dinâmica q</div>
                <div className="text-white font-bold text-base">{sim.qPa.toFixed(0)} Pa</div>
                <div className="text-slate-500">{sim.qKpa.toFixed(3)} kPa</div>
              </div>
              <div className="p-3 rounded-md bg-[#050b17] border border-sky-400/15">
                <div className="text-slate-400">Direção Crítica</div>
                <div className="text-orange-400 font-bold text-base">{sim.direcaoCritica}</div>
                <div className="text-slate-500">Cpi {sim.resultadoCritico.cpi.toFixed(2)}</div>
              </div>
              <div className="p-3 rounded-md bg-[#050b17] border border-sky-400/15">
                <div className="text-slate-400">FS Tombamento</div>
                <div className="text-white font-bold text-base">{sim.resultadoCritico.fsTombamento.toFixed(2)}</div>
                <div className="text-slate-500">Desl. {sim.resultadoCritico.deslocamentoTopoMm.toFixed(1)} mm</div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse tabular-nums">
                <thead>
                  <tr className="border-b border-sky-400/20 text-slate-400">
                    <th className="py-1.5 pr-3">Superfície</th>
                    <th className="py-1.5 px-2 text-right">Área (m²)</th>
                    <th className="py-1.5 px-2 text-right">Cpe</th>
                    <th className="py-1.5 px-2 text-right">Cpi</th>
                    <th className="py-1.5 px-2 text-right">p Líq. (Pa)</th>
                    <th className="py-1.5 pl-2 text-right">Força (kN)</th>
                  </tr>
                </thead>
                <tbody>
                  {sim.resultadoCritico.superficies.map((s) => (
                    <tr key={s.superficie} className="border-b border-sky-400/10">
                      <td className="py-1.5 pr-3 text-slate-200">{s.superficie}</td>
                      <td className="py-1.5 px-2 text-right text-slate-300">{s.areaM2.toFixed(1)}</td>
                      <td className="py-1.5 px-2 text-right text-slate-300">{s.cpe.toFixed(2)}</td>
                      <td className="py-1.5 px-2 text-right text-slate-300">{s.cpi.toFixed(2)}</td>
                      <td className="py-1.5 px-2 text-right font-mono text-sky-300">{s.pressaoLiquidaPa.toFixed(1)}</td>
                      <td className="py-1.5 pl-2 text-right font-mono text-white">{s.forcaKN.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <div className="sygma-card p-6 text-sm text-slate-400">
          Execute ao menos uma simulação antes de emitir relatórios.
        </div>
      )}

      {/* Histórico */}
      <div className="sygma-card p-4 space-y-2 no-print">
        <h2 className="font-display font-semibold text-sm text-white">Histórico de Relatórios Emitidos ({reports.length})</h2>
        {reports.length === 0 ? (
          <p className="text-xs text-slate-400 py-3">Nenhum relatório emitido nesta sessão ainda.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse tabular-nums">
              <thead>
                <tr className="border-b border-sky-400/20 text-slate-400">
                  <th className="py-2 pr-3">Código</th>
                  <th className="py-2 px-2">Imóvel</th>
                  <th className="py-2 px-2">Tipo</th>
                  <th className="py-2 px-2">Formato</th>
                  <th className="py-2 px-2">Analista</th>
                  <th className="py-2 pl-2 text-right">Data/Hora</th>
                </tr>
              </thead>
              <tbody>
                {reports.map((r) => (
                  <tr key={r.id} className="border-b border-sky-400/10">
                    <td className="py-2 pr-3 font-mono text-sky-400">{r.codigoUnico}</td>
                    <td className="py-2 px-2 text-white">{r.propertyNome}</td>
                    <td className="py-2 px-2 capitalize text-slate-300">{r.tipo}</td>
                    <td className="py-2 px-2 font-mono text-orange-400">{r.formato}</td>
                    <td className="py-2 px-2 text-slate-300">{r.analistaNome}</td>
                    <td className="py-2 pl-2 text-right text-slate-400">
                      {new Date(r.emitidoEm).toLocaleString('pt-BR')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
