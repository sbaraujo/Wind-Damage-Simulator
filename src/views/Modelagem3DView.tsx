import React, { useMemo, useState } from 'react';
import {
  Sparkles,
  CheckCircle2,
  FileDown,
  AlertTriangle,
  ArrowRight,
  SlidersHorizontal,
} from 'lucide-react';
import {
  Analyst,
  COMPASS_DIRECTIONS,
  CompassDirection16,
  IssuedReport,
  Property,
  SimulationSnapshot,
} from '../types/sygma';
import { evaluateDirection, runFullSimulation } from '../engine/nbr6123';
import { StructuralViewer3D } from '../components/StructuralViewer3D';
import {
  SteelCandidateResult,
  SteelOptimizationResult,
  optimizeSteelSections,
} from '../engine/v2/steelOptimizer';
import { exportSteelOptimizationPdf } from '../engine/pdfReport';

interface Modelagem3DViewProps {
  activeProperty: Property;
  latestSimulation?: SimulationSnapshot;
  activeAnalyst?: Analyst;
  onApplyOptimizedSections?: (updated: Property, summary: string) => void;
  onRecordReport?: (rep: IssuedReport) => void;
}

function UtilBar({ label, value }: { label: string; value: number }) {
  const pct = Math.min(100, Math.round(value * 100));
  const color =
    value <= 0.75 ? 'bg-emerald-500' : value <= 0.92 ? 'bg-sky-400' : value <= 1.0 ? 'bg-amber-400' : 'bg-red-500';
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-slate-300">{label}</span>
        <span className={`font-mono font-semibold tabular-nums ${value <= 1.0 ? 'text-white' : 'text-red-400'}`}>
          IU {value.toFixed(3)} ({pct}%)
        </span>
      </div>
      <div className="h-1.5 rounded-full bg-[#050b17] overflow-hidden border border-sky-400/15">
        <div className={`h-full ${color} transition-all`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export const Modelagem3DView: React.FC<Modelagem3DViewProps> = ({
  activeProperty,
  latestSimulation,
  activeAnalyst,
  onApplyOptimizedSections,
  onRecordReport,
}) => {
  const [selectedDir, setSelectedDir] = useState<CompassDirection16>(
    latestSimulation?.direcaoCritica ?? 'ENE'
  );
  const [fixedBase, setFixedBase] = useState(true);
  const [driftLimitRatio, setDriftLimitRatio] = useState(150);
  const [optResult, setOptResult] = useState<SteelOptimizationResult | null>(null);
  const [appliedMsg, setAppliedMsg] = useState<string | null>(null);

  const dirResult = evaluateDirection(activeProperty, selectedDir);

  // Garante sempre uma simulação compatível com o imóvel ativo para a otimização crítica
  const effectiveSimulation = useMemo(() => {
    if (latestSimulation && latestSimulation.propertyId === activeProperty.id) {
      return latestSimulation;
    }
    return runFullSimulation(
      activeProperty,
      activeAnalyst?.id ?? 'an-1',
      activeAnalyst?.nomeCompleto ?? 'Analista'
    );
  }, [latestSimulation, activeProperty, activeAnalyst]);

  const handleRunOptimization = () => {
    const res = optimizeSteelSections(activeProperty, effectiveSimulation, {
      fixedBase,
      driftLimitRatio,
      maxCandidates: 8,
    });
    setOptResult(res);
    setSelectedDir(res.directionUsed);
    setAppliedMsg(null);
  };

  const handleApplyCandidate = (cand: SteelCandidateResult) => {
    const updated: Property = {
      ...activeProperty,
      estrutura: {
        ...activeProperty.estrutura,
        perfilPilar: cand.pilar.id,
        perfilViga: cand.viga.id,
        perfilTerca: cand.terca.id,
      },
      atualizadoEm: new Date().toISOString(),
    };
    const summary = `Pilar ${cand.pilar.id}, Viga ${cand.viga.id}, Terça ${cand.terca.id} (${cand.totalMassKg.toFixed(0)} kg)`;
    onApplyOptimizedSections?.(updated, summary);
    setAppliedMsg(`Seções aplicadas ao modelo 3D e simulação atualizada: ${summary}.`);
    setTimeout(() => setAppliedMsg(null), 6000);
  };

  const handleExportPdf = () => {
    const res =
      optResult ??
      optimizeSteelSections(activeProperty, effectiveSimulation, {
        fixedBase,
        driftLimitRatio,
        maxCandidates: 8,
      });
    if (!optResult) setOptResult(res);
    const code = exportSteelOptimizationPdf(res, activeProperty, activeAnalyst);
    onRecordReport?.({
      id: `rep-opt-${Date.now()}`,
      codigoUnico: code,
      simulationId: effectiveSimulation.id,
      propertyNome: activeProperty.nomeEmpreendimento,
      tipo: 'executivo',
      analistaNome: activeAnalyst?.nomeCompleto ?? effectiveSimulation.analistaNome,
      emitidoEm: new Date().toISOString(),
      formato: 'PDF',
    });
    setAppliedMsg(`Relatório PDF de otimização (${code}.pdf) exportado com sucesso.`);
    setTimeout(() => setAppliedMsg(null), 5000);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl text-white">Modelagem e Simulação 3D Interativa</h1>
          <p className="text-xs text-slate-400">
            {activeProperty.nomeEmpreendimento} · {activeProperty.estrutura.templateNome} · {activeProperty.estrutura.materialPrincipal.nome}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            onClick={handleRunOptimization}
            className="px-3.5 py-1.5 rounded-md bg-orange-500 hover:bg-orange-400 text-white font-semibold flex items-center gap-1.5 whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" /> Otimizar Seções (Menor Aço)
          </button>
          <span className="text-slate-400 ml-1">Direção:</span>
          <select
            value={selectedDir}
            onChange={(e) => setSelectedDir(e.target.value as CompassDirection16)}
            className="px-3 py-1.5 rounded-md bg-[#050b17] border border-sky-400/25 text-white font-mono"
          >
            {COMPASS_DIRECTIONS.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </div>
      </div>

      {appliedMsg && (
        <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-md bg-emerald-950/60 border border-emerald-500/35 text-xs text-emerald-300">
          <CheckCircle2 className="w-4 h-4 shrink-0" /> {appliedMsg}
        </div>
      )}

      {/* Compact metric strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
        <div className="sygma-card p-3">
          <div className="text-slate-400 text-[10.5px]">Vk ({selectedDir})</div>
          <div className="font-mono font-bold text-base text-white tabular-nums">{dirResult.vkMs.toFixed(2)} m/s</div>
        </div>
        <div className="sygma-card p-3">
          <div className="text-slate-400 text-[10.5px]">Pressão Dinâmica q</div>
          <div className="font-mono font-bold text-base text-sky-400 tabular-nums">{dirResult.qPa.toFixed(0)} Pa</div>
        </div>
        <div className="sygma-card p-3">
          <div className="text-slate-400 text-[10.5px]">Força Horizontal</div>
          <div className="font-mono font-bold text-base text-white tabular-nums">{dirResult.forcaHorizontalTotalKN.toFixed(1)} kN</div>
        </div>
        <div className="sygma-card p-3">
          <div className="text-slate-400 text-[10.5px]">Levantamento Cobertura</div>
          <div className="font-mono font-bold text-base text-orange-400 tabular-nums">{dirResult.forcaSustentacaoTotalKN.toFixed(1)} kN</div>
        </div>
        <div className="sygma-card p-3">
          <div className="text-slate-400 text-[10.5px]">Deslocamento Topo (Elást.)</div>
          <div className="font-mono font-bold text-base text-white tabular-nums">{dirResult.deslocamentoTopoMm.toFixed(1)} mm</div>
        </div>
      </div>

      <StructuralViewer3D
        estrutura={activeProperty.estrutura}
        directionResult={dirResult}
      />

      {/* Otimizador Automático de Seções Metálicas (Menor Consumo de Aço) */}
      <div className="sygma-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-sky-400/15 pb-3">
          <div>
            <h2 className="font-display font-bold text-base text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-orange-400" />
              Otimização Automática de Seções Metálicas (DSM 2D)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Seleciona a combinação mais leve de perfis reais (Gerdau W/HP + terças Ue) para suportar a direção crítica ({effectiveSimulation.direcaoCritica}) com menor consumo de aço.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="flex items-center gap-1.5 bg-[#050b17] border border-sky-400/20 rounded-md px-2.5 py-1.5 text-slate-300">
              <SlidersHorizontal className="w-3.5 h-3.5 text-sky-400" />
              <span>Base:</span>
              <select
                value={fixedBase ? 'engastada' : 'rotulada'}
                onChange={(e) => setFixedBase(e.target.value === 'engastada')}
                className="bg-transparent text-white font-medium focus:outline-none"
              >
                <option value="engastada" className="bg-[#071224]">Engastada</option>
                <option value="rotulada" className="bg-[#071224]">Rotulada</option>
              </select>
            </label>
            <label className="flex items-center gap-1.5 bg-[#050b17] border border-sky-400/20 rounded-md px-2.5 py-1.5 text-slate-300">
              <span>Desloc. máx.:</span>
              <select
                value={driftLimitRatio}
                onChange={(e) => setDriftLimitRatio(parseInt(e.target.value, 10))}
                className="bg-transparent text-white font-mono focus:outline-none"
              >
                <option value={150} className="bg-[#071224]">H/150</option>
                <option value={200} className="bg-[#071224]">H/200</option>
                <option value={250} className="bg-[#071224]">H/250</option>
                <option value={300} className="bg-[#071224]">H/300</option>
              </select>
            </label>
            <button
              onClick={handleRunOptimization}
              className="px-3.5 py-1.5 rounded-md bg-sky-600 hover:bg-sky-500 text-white font-semibold flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" /> {optResult ? 'Recalcular' : 'Executar Otimização'}
            </button>
            <button
              onClick={handleExportPdf}
              className="px-3.5 py-1.5 rounded-md border border-sky-400/35 bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 font-semibold flex items-center gap-1.5"
            >
              <FileDown className="w-3.5 h-3.5" /> Exportar Relatório PDF
            </button>
          </div>
        </div>

        {!optResult ? (
          <div className="p-4 rounded-lg bg-[#050b17] border border-sky-400/15 text-xs text-slate-300 flex flex-wrap items-center justify-between gap-3">
            <div>
              Clique em <strong className="text-white">Executar Otimização</strong> para varrer o catálogo discreto de perfis metálicos W/HP e terças Ue sobre o pórtico 2D da direção crítica <strong className="text-orange-400">{effectiveSimulation.direcaoCritica}</strong> (Vk = {effectiveSimulation.vkMs.toFixed(1)} m/s, q = {effectiveSimulation.qPa.toFixed(0)} Pa).
            </div>
            <button
              onClick={handleRunOptimization}
              className="px-4 py-2 rounded-md bg-orange-500 hover:bg-orange-400 text-white font-semibold flex items-center gap-1.5"
            >
              Otimizar Agora <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Resumo Antes x Depois */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-[#050b17] border border-sky-400/15">
                <div className="text-slate-400 text-[10.5px]">Consumo Atual (Referência)</div>
                <div className="font-mono font-bold text-lg text-white tabular-nums mt-0.5">
                  {optResult.baseline.totalMassKg.toLocaleString('pt-BR', { maximumFractionDigits: 0 })} kg
                </div>
                <div className="text-[10.5px] text-slate-400 font-mono truncate mt-0.5">
                  {optResult.baseline.pilar.id} · {optResult.baseline.viga.id}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#050b17] border border-sky-400/35">
                <div className="text-sky-300 text-[10.5px]">Consumo Otimizado</div>
                <div className="font-mono font-bold text-lg text-sky-300 tabular-nums mt-0.5">
                  {optResult.optimal.totalMassKg.toLocaleString('pt-BR', { maximumFractionDigits: 0 })} kg
                </div>
                <div className="text-[10.5px] text-slate-300 font-mono truncate mt-0.5">
                  {optResult.optimal.pilar.id} · {optResult.optimal.viga.id}
                </div>
              </div>
              <div
                className={`p-3 rounded-lg border ${
                  optResult.savingsKg >= 0
                    ? 'bg-emerald-950/35 border-emerald-500/35'
                    : 'bg-amber-950/35 border-amber-500/35'
                }`}
              >
                <div className="text-[10.5px] text-slate-300">
                  {optResult.savingsKg >= 0 ? 'Economia Estimada de Aço' : 'Reforço de Aço Necessário'}
                </div>
                <div
                  className={`font-mono font-bold text-lg tabular-nums mt-0.5 ${
                    optResult.savingsKg >= 0 ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  {optResult.savingsKg >= 0 ? '-' : '+'}
                  {Math.abs(optResult.savingsKg).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} kg (
                  {optResult.savingsKg >= 0 ? '-' : '+'}
                  {Math.abs(optResult.savingsPct).toFixed(1)}%)
                </div>
                <div className="text-[10.5px] text-slate-400 mt-0.5">
                  {optResult.feasibleCount} / {optResult.evaluatedCount} pares viáveis
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#050b17] border border-sky-400/15 flex flex-col justify-between gap-2">
                <div>
                  <div className="text-slate-400 text-[10.5px]">Deslocamento Topo (Otim.)</div>
                  <div className="font-mono font-bold text-lg text-white tabular-nums mt-0.5">
                    {optResult.optimal.maxDispMm.toFixed(1)} mm
                  </div>
                  <div className="text-[10.5px] text-slate-400">
                    Limite H/{optResult.driftLimitRatio}: {optResult.driftLimitMm.toFixed(1)} mm
                  </div>
                </div>
              </div>
            </div>

            {/* Barras de utilização da solução ótima + ação principal */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center p-3.5 rounded-lg bg-[#050b17] border border-sky-400/20">
              <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <UtilBar label={`Pilar (${optResult.optimal.pilar.nome})`} value={optResult.optimal.iuPilar} />
                <UtilBar label={`Viga (${optResult.optimal.viga.nome})`} value={optResult.optimal.iuViga} />
                <UtilBar label={`Terça (${optResult.optimal.terca.nome})`} value={optResult.optimal.iuTerca} />
              </div>
              <div className="lg:col-span-4 flex flex-wrap lg:justify-end gap-2">
                <button
                  onClick={() => handleApplyCandidate(optResult.optimal)}
                  className="px-4 py-2 rounded-md bg-orange-500 hover:bg-orange-400 text-xs font-bold text-white flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" /> Aplicar no Modelo 3D
                </button>
              </div>
            </div>

            {/* Tabela de ranking */}
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse tabular-nums">
                <thead>
                  <tr className="border-b border-sky-400/20 text-slate-400">
                    <th className="py-2 pr-2">#</th>
                    <th className="py-2 px-2">Pilar</th>
                    <th className="py-2 px-2">Viga / Rafter</th>
                    <th className="py-2 px-2">Terça</th>
                    <th className="py-2 px-2 text-right">Aço Total (kg)</th>
                    <th className="py-2 px-2 text-right">IU Pilar</th>
                    <th className="py-2 px-2 text-right">IU Viga</th>
                    <th className="py-2 px-2 text-right">IU Terça</th>
                    <th className="py-2 px-2 text-right">Desl. (mm)</th>
                    <th className="py-2 pl-2 text-right">Ação</th>
                  </tr>
                </thead>
                <tbody>
                  {optResult.topCandidates.map((c) => {
                    const isBest = c.rank === 1;
                    return (
                      <tr
                        key={`${c.pilar.id}-${c.viga.id}-${c.terca.id}`}
                        className={`border-b border-sky-400/10 ${isBest ? 'bg-sky-500/10' : 'hover:bg-slate-900/40'}`}
                      >
                        <td className="py-2 pr-2 font-mono text-sky-400">{c.rank}</td>
                        <td className="py-2 px-2 font-mono text-white">{c.pilar.nome}</td>
                        <td className="py-2 px-2 font-mono text-white">{c.viga.nome}</td>
                        <td className="py-2 px-2 font-mono text-slate-300">{c.terca.nome}</td>
                        <td className="py-2 px-2 text-right font-mono font-bold text-orange-300">
                          {c.totalMassKg.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}
                        </td>
                        <td className={`py-2 px-2 text-right font-mono ${c.iuPilar <= 1 ? 'text-emerald-400' : 'text-red-400'}`}>
                          {c.iuPilar.toFixed(2)}
                        </td>
                        <td className={`py-2 px-2 text-right font-mono ${c.iuViga <= 1 ? 'text-emerald-400' : 'text-red-400'}`}>
                          {c.iuViga.toFixed(2)}
                        </td>
                        <td className={`py-2 px-2 text-right font-mono ${c.iuTerca <= 1 ? 'text-emerald-400' : 'text-red-400'}`}>
                          {c.iuTerca.toFixed(2)}
                        </td>
                        <td className="py-2 px-2 text-right font-mono text-slate-200">
                          {c.maxDispMm.toFixed(1)}
                        </td>
                        <td className="py-2 pl-2 text-right">
                          <button
                            onClick={() => handleApplyCandidate(c)}
                            className="px-2.5 py-1 rounded bg-sky-600/25 hover:bg-sky-600/45 border border-sky-400/30 text-sky-300 text-[11px] font-medium"
                          >
                            Aplicar
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Avisos honestos (pré-dimensionamento) */}
            <div className="p-3 rounded-lg bg-amber-950/35 border border-amber-500/30 text-[11px] text-amber-200 space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-amber-300">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                Escopo Preliminar (Hash SHA-256: {optResult.sha256Hash})
              </div>
              {optResult.warnings.map((w, idx) => (
                <div key={idx} className="text-amber-100/90">• {w}</div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
