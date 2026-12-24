import React, { useState } from 'react';
import { Download, Code2, CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Property, SimulationSnapshot } from '../types/sygma';
import {
  SOLVER_ADAPTERS,
  downloadTextFile,
  generateCalculiXInp,
  generateOpenFoamCase,
  generateOpenSeesTcl,
} from '../engine/solverAdapters';

interface AnaliseEstruturalViewProps {
  activeProperty: Property;
  latestSimulation?: SimulationSnapshot;
}

export const AnaliseEstruturalView: React.FC<AnaliseEstruturalViewProps> = ({
  activeProperty,
  latestSimulation,
}) => {
  const [deckTab, setDeckTab] = useState<'opensees' | 'calculix' | 'openfoam'>('opensees');

  const deckContent =
    deckTab === 'opensees'
      ? generateOpenSeesTcl(activeProperty, latestSimulation)
      : deckTab === 'calculix'
      ? generateCalculiXInp(activeProperty, latestSimulation)
      : generateOpenFoamCase(activeProperty, latestSimulation);

  const deckExt = deckTab === 'opensees' ? 'tcl' : deckTab === 'calculix' ? 'inp' : 'foam';

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display font-bold text-2xl text-white">Análise Estrutural e Integração de Solvers</h1>
        <p className="text-xs text-slate-400">
          Verificação preliminar por pórtico típico (NBR 8800 / NBR 14762 / NBR 6118) + exportadores reais para OpenSees, CalculiX e OpenFOAM.
        </p>
      </div>

      {latestSimulation && (
        <>
          {/* Tabela de verificação dos componentes */}
          <div className="sygma-card p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display font-semibold text-sm text-white">
                Verificação Individual dos Elementos — Direção Crítica ({latestSimulation.direcaoCritica})
              </h2>
              <span className="text-[11px] text-amber-300">
                Cálculo preliminar · Não substitui FEM 3D completo
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse tabular-nums">
                <thead>
                  <tr className="border-b border-sky-400/20 text-slate-400">
                    <th className="py-2 pr-3">Elemento</th>
                    <th className="py-2 px-2 text-right">Solicitação</th>
                    <th className="py-2 px-2 text-right">Resistência</th>
                    <th className="py-2 px-2 text-right">IU</th>
                    <th className="py-2 px-2">Estado</th>
                    <th className="py-2 px-2">Norma / Critério</th>
                  </tr>
                </thead>
                <tbody>
                  {latestSimulation.resultadoCritico.verificacoes.map((c) => (
                    <tr key={c.id} className="border-b border-sky-400/10 hover:bg-sky-500/5">
                      <td className="py-2 pr-3 font-medium text-white">{c.elemento}</td>
                      <td className="py-2 px-2 text-right font-mono">{c.solicitacaoValor.toFixed(2)} {c.unidade}</td>
                      <td className="py-2 px-2 text-right font-mono">{c.resistenciaValor.toFixed(2)} {c.unidade}</td>
                      <td className="py-2 px-2 text-right font-mono font-bold text-slate-100">{c.indiceUtilizacao.toFixed(3)}</td>
                      <td className="py-2 px-2">
                        {c.estado === 'conforme' ? (
                          <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Conforme
                          </span>
                        ) : c.estado === 'proximo_limite' ? (
                          <span className="inline-flex items-center gap-1 text-amber-400 font-medium">
                            <AlertTriangle className="w-3.5 h-3.5" /> Próx. limite
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-red-400 font-medium">
                            <XCircle className="w-3.5 h-3.5" /> Não conforme
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-2 text-slate-400">{c.normaFonte}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Diagramas simplificados do pórtico */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="sygma-card p-4">
              <h2 className="font-display font-semibold text-sm text-white mb-2">
                Diagrama de Momento Fletor — Pórtico Típico (kN·m)
              </h2>
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={latestSimulation.diagramasPortico}>
                  <CartesianGrid stroke="rgba(56,189,248,0.12)" strokeDasharray="3 3" />
                  <XAxis dataKey="estacao" stroke="#94a3b8" fontSize={10} />
                  <YAxis stroke="#94a3b8" fontSize={11} />
                  <Tooltip contentStyle={{ background: '#071224', border: '1px solid rgba(56,189,248,0.35)', fontSize: 12 }} />
                  <Line type="linear" dataKey="momentoKNm" name="Momento (kN·m)" stroke="#f97316" strokeWidth={2.5} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="sygma-card p-4">
              <h2 className="font-display font-semibold text-sm text-white mb-2">
                Diagrama de Cortante e Normal — Pórtico Típico (kN)
              </h2>
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={latestSimulation.diagramasPortico}>
                  <CartesianGrid stroke="rgba(56,189,248,0.12)" strokeDasharray="3 3" />
                  <XAxis dataKey="estacao" stroke="#94a3b8" fontSize={10} />
                  <YAxis stroke="#94a3b8" fontSize={11} />
                  <Tooltip contentStyle={{ background: '#071224', border: '1px solid rgba(56,189,248,0.35)', fontSize: 12 }} />
                  <Line type="linear" dataKey="cortanteKN" name="Cortante (kN)" stroke="#38bdf8" strokeWidth={2.2} />
                  <Line type="linear" dataKey="normalKN" name="Normal (kN)" stroke="#a78bfa" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}

      {/* Adaptadores de Solvers Externos (Etapas 4 e 5) */}
      <div className="sygma-card p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-semibold text-base text-white flex items-center gap-2">
              <Code2 className="w-4 h-4 text-sky-400" />
              Integração de Solvers Especializados (OpenSees · CalculiX · OpenFOAM)
            </h2>
            <p className="text-xs text-slate-400">
              Gere e baixe arquivos de entrada reais parametrizados a partir do imóvel ativo. A execução numérica FEM/CFD completa exige backend Python/Linux com o solver instalado.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-2.5 text-xs">
          {SOLVER_ADAPTERS.map((ad) => (
            <div key={ad.id} className="p-3 rounded-lg bg-[#050b17] border border-sky-400/15 space-y-1">
              <div className="font-semibold text-white">{ad.nome}</div>
              <div className="text-[10.5px] text-sky-400">{ad.categoria}</div>
              <div className="text-[10.5px] text-amber-300 leading-snug">{ad.statusLabel}</div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-sky-400/15">
          <div className="flex items-center gap-1 p-1 bg-[#050b17] rounded-md border border-sky-400/15 text-xs">
            {(['opensees', 'calculix', 'openfoam'] as const).map((id) => (
              <button
                key={id}
                onClick={() => setDeckTab(id)}
                className={`px-3 py-1 rounded font-medium ${deckTab === id ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'}`}
              >
                {id === 'opensees' ? 'OpenSees (.tcl)' : id === 'calculix' ? 'CalculiX (.inp)' : 'OpenFOAM (caso)'}
              </button>
            ))}
          </div>
          <button
            onClick={() =>
              downloadTextFile(`SYGMA_${activeProperty.id}_${deckTab}.${deckExt}`, deckContent)
            }
            className="px-3.5 py-1.5 rounded-md bg-orange-500 hover:bg-orange-400 text-xs font-semibold text-white flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Baixar arquivo .{deckExt}
          </button>
        </div>

        <pre className="p-3.5 rounded-lg bg-[#030712] border border-sky-400/20 text-[11px] font-mono text-sky-100 overflow-x-auto max-h-[260px]">
          {deckContent}
        </pre>
      </div>
    </div>
  );
};
