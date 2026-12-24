import React, { useMemo, useState } from 'react';
import { Download, Code2, CheckCircle2, AlertTriangle, XCircle, Layers, Scale } from 'lucide-react';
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
import { SECTION_LIBRARY } from '../engine/v2/sectionLibrary';
import { evaluateFoundationSeparation, solvePropertyPortalFrame } from '../engine/v2/structuralMatrix';
import { integrateBuildingWindEquilibrium } from '../engine/v2/vectorEngine';

interface AnaliseEstruturalViewProps {
  activeProperty: Property;
  latestSimulation?: SimulationSnapshot;
}

export const AnaliseEstruturalView: React.FC<AnaliseEstruturalViewProps> = ({
  activeProperty,
  latestSimulation,
}) => {
  const [deckTab, setDeckTab] = useState<'opensees' | 'calculix' | 'openfoam'>('opensees');
  const [fixedBase, setFixedBase] = useState(true);

  const qPa = latestSimulation?.qPa ?? 0.5 * activeProperty.vento.densidadeArKgM3 * activeProperty.vento.v0Ms ** 2;
  const cpi = latestSimulation?.resultadoCritico.cpi ?? 0.2;

  const dsm = useMemo(
    () => solvePropertyPortalFrame(activeProperty, qPa, cpi, fixedBase),
    [activeProperty, qPa, cpi, fixedBase]
  );

  const vecEq = useMemo(
    () =>
      integrateBuildingWindEquilibrium(activeProperty, qPa, cpi, {
        barlavento: 0.7,
        sotavento: -0.4,
        lateralEsq: -0.5,
        lateralDir: -0.5,
        cobBarlavento: -0.7,
        cobSotavento: -0.5,
      }),
    [activeProperty, qPa, cpi]
  );

  const foundationSep = useMemo(
    () =>
      evaluateFoundationSeparation(
        latestSimulation?.resultadoCritico.fsTombamento ?? 1.5,
        latestSimulation?.resultadoCritico.fsDeslizamento ?? 1.5,
        vecEq.equilibrioAprovado && dsm.result.equilibriumCheck.approved
      ),
    [latestSimulation, vecEq.equilibrioAprovado, dsm.result.equilibriumCheck.approved]
  );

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
        <h1 className="font-display font-bold text-2xl text-white">Análise Estrutural Matricial e Solvers (v2.0-B)</h1>
        <p className="text-xs text-slate-400">
          Equilíbrio vetorial 3D (F=Σp·A·n), solver matricial de rigidez direta 2D (3 GDL/nó), banco de seções reais SI, separação geotécnica e exportadores OpenSees/CalculiX/OpenFOAM.
        </p>
      </div>

      {/* Painel Equilíbrio Vetorial + Solver Matricial DSM 2D */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-5 sygma-card p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display font-semibold text-sm text-white flex items-center gap-2">
              <Scale className="w-4 h-4 text-sky-400" />
              Equilíbrio Vetorial Global 3D (v2.0-A)
            </h2>
            <span className={`font-mono text-[10.5px] font-bold ${vecEq.equilibrioAprovado ? 'text-emerald-400' : 'text-red-400'}`}>
              {vecEq.equilibrioAprovado ? 'ΣF=0 / ΣM=0 OK' : 'RESÍDUO ALTO'}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 tabular-nums font-mono text-[11px]">
            <div className="p-2 rounded bg-[#050b17] border border-sky-400/15">
              <div className="text-slate-400">Fx (kN)</div>
              <div className="text-white font-bold">{(vecEq.forcaResultanteN.x / 1000).toFixed(2)}</div>
            </div>
            <div className="p-2 rounded bg-[#050b17] border border-sky-400/15">
              <div className="text-slate-400">Fy (kN)</div>
              <div className="text-white font-bold">{(vecEq.forcaResultanteN.y / 1000).toFixed(2)}</div>
            </div>
            <div className="p-2 rounded bg-[#050b17] border border-sky-400/15">
              <div className="text-slate-400">Fz (kN)</div>
              <div className="text-sky-300 font-bold">{(vecEq.forcaResultanteN.z / 1000).toFixed(2)}</div>
            </div>
            <div className="p-2 rounded bg-[#050b17] border border-sky-400/15">
              <div className="text-slate-400">Mx (kN·m)</div>
              <div className="text-orange-300 font-bold">{(vecEq.momentoResultanteNm.x / 1000).toFixed(1)}</div>
            </div>
            <div className="p-2 rounded bg-[#050b17] border border-sky-400/15">
              <div className="text-slate-400">My (kN·m)</div>
              <div className="text-orange-300 font-bold">{(vecEq.momentoResultanteNm.y / 1000).toFixed(1)}</div>
            </div>
            <div className="p-2 rounded bg-[#050b17] border border-sky-400/15">
              <div className="text-slate-400">Mz (kN·m)</div>
              <div className="text-orange-300 font-bold">{(vecEq.momentoResultanteNm.z / 1000).toFixed(1)}</div>
            </div>
          </div>
          <div className="text-[11px] text-slate-400 font-mono">
            Resíduo: |ΣF| = {vecEq.residuoForcaN.toExponential(2)} N · |ΣM| = {vecEq.residuoMomentoNm.toExponential(2)} N·m
          </div>

          <div className="pt-2 border-t border-sky-400/15 space-y-1.5">
            <div className="font-semibold text-white">Status Separado — Fundações / Geotecnia</div>
            <div className="grid grid-cols-3 gap-2 text-[11px]">
              <div className="p-2 rounded bg-[#050b17] border border-sky-400/15">
                <div className="text-slate-400">Estrutural</div>
                <div className="font-semibold text-amber-300 uppercase">{foundationSep.estruturalStatus.replace('_', ' ')}</div>
              </div>
              <div className="p-2 rounded bg-[#050b17] border border-sky-400/15">
                <div className="text-slate-400">Equilíbrio</div>
                <div className={`font-semibold uppercase ${foundationSep.equilibrioStatus === 'aprovado' ? 'text-emerald-400' : 'text-red-400'}`}>
                  {foundationSep.equilibrioStatus}
                </div>
              </div>
              <div className="p-2 rounded bg-[#050b17] border border-red-500/30">
                <div className="text-slate-400">Geotécnico</div>
                <div className="font-semibold text-red-300">DADOS INSUF.</div>
              </div>
            </div>
            <p className="text-[10.5px] text-slate-400 leading-snug">{foundationSep.resumo}</p>
          </div>
        </div>

        <div className="xl:col-span-7 sygma-card p-4 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display font-semibold text-sm text-white flex items-center gap-2">
                <Layers className="w-4 h-4 text-orange-400" />
                Solver Matricial de Rigidez Direta 2D (DSM — Euler-Bernoulli)
              </h2>
              <p className="text-[11px] text-slate-400">
                Pilar: <span className="text-sky-300 font-mono">{dsm.pilarSection.nome}</span> (I={((dsm.pilarSection.Ix_m4) * 1e8).toFixed(0)} cm⁴) ·
                Viga: <span className="text-sky-300 font-mono">{dsm.vigaSection.nome}</span> (I={((dsm.vigaSection.Ix_m4) * 1e8).toFixed(0)} cm⁴)
              </p>
            </div>
            <label className="flex items-center gap-1.5 text-[11px] text-slate-300">
              <input type="checkbox" checked={fixedBase} onChange={(e) => setFixedBase(e.target.checked)} className="accent-orange-500" />
              Bases engastadas
            </label>
          </div>

          {dsm.result.converged ? (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-[11px] text-left border-collapse tabular-nums font-mono">
                  <thead>
                    <tr className="border-b border-sky-400/20 text-slate-400">
                      <th className="py-1.5 pr-2">Barra</th>
                      <th className="py-1.5 px-2 text-right">L (m)</th>
                      <th className="py-1.5 px-2 text-right">N_i (kN)</th>
                      <th className="py-1.5 px-2 text-right">V_i (kN)</th>
                      <th className="py-1.5 px-2 text-right">M_i (kN·m)</th>
                      <th className="py-1.5 pl-2 text-right">M_j (kN·m)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dsm.result.elements.map((el) => (
                      <tr key={el.id} className="border-b border-sky-400/10">
                        <td className="py-1.5 pr-2 font-sans text-white">{el.label}</td>
                        <td className="py-1.5 px-2 text-right text-slate-300">{el.lengthM.toFixed(2)}</td>
                        <td className="py-1.5 px-2 text-right text-slate-200">{(el.N_i_N / 1000).toFixed(2)}</td>
                        <td className="py-1.5 px-2 text-right text-sky-300">{(el.V_i_N / 1000).toFixed(2)}</td>
                        <td className="py-1.5 px-2 text-right text-orange-300">{(el.M_i_Nm / 1000).toFixed(2)}</td>
                        <td className="py-1.5 pl-2 text-right text-orange-300">{(el.M_j_Nm / 1000).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-wrap justify-between gap-2 text-[11px] font-mono text-slate-300 pt-1">
                <span>Desl. nodal máx.: <strong className="text-sky-300">{dsm.result.maxDispMm.toFixed(2)} mm</strong></span>
                <span>GDL livres: <strong className="text-white">{dsm.result.nFreeDof}</strong></span>
                <span className={dsm.result.equilibriumCheck.approved ? 'text-emerald-400' : 'text-red-400'}>
                  Equilíbrio DSM: ΣFx={(dsm.result.equilibriumCheck.sumFxN).toExponential(1)} N · ΣFy={(dsm.result.equilibriumCheck.sumFyN).toExponential(1)} N
                </span>
              </div>
            </>
          ) : (
            <div className="p-3 rounded bg-red-950/40 border border-red-500/35 text-red-300">
              Falha no solver matricial: {dsm.result.error}
            </div>
          )}
        </div>
      </div>

      {/* Banco de Seções Reais */}
      <div className="sygma-card p-4 space-y-2.5">
        <h2 className="font-display font-semibold text-sm text-white">
          Banco de Seções Reais Verificáveis (SI: m², m³, m⁴)
        </h2>
        <div className="overflow-x-auto max-h-[220px]">
          <table className="w-full text-[11px] text-left border-collapse tabular-nums font-mono">
            <thead className="sticky top-0 bg-[#071020]">
              <tr className="border-b border-sky-400/20 text-slate-400">
                <th className="py-1.5 pr-2 font-sans">Perfil</th>
                <th className="py-1.5 px-2 font-sans">Família</th>
                <th className="py-1.5 px-2 text-right">A (cm²)</th>
                <th className="py-1.5 px-2 text-right">Ix (cm⁴)</th>
                <th className="py-1.5 px-2 text-right">Wx (cm³)</th>
                <th className="py-1.5 px-2 text-right">Massa (kg/m)</th>
                <th className="py-1.5 pl-2 font-sans">Origem</th>
              </tr>
            </thead>
            <tbody>
              {SECTION_LIBRARY.map((sec) => (
                <tr key={sec.id} className="border-b border-sky-400/10 hover:bg-sky-500/5">
                  <td className="py-1.5 pr-2 font-sans font-medium text-white">{sec.nome}</td>
                  <td className="py-1.5 px-2 font-sans text-sky-400">{sec.familia}</td>
                  <td className="py-1.5 px-2 text-right text-slate-200">{(sec.A_m2 * 1e4).toFixed(1)}</td>
                  <td className="py-1.5 px-2 text-right text-slate-200">{(sec.Ix_m4 * 1e8).toFixed(0)}</td>
                  <td className="py-1.5 px-2 text-right text-slate-200">{(sec.Wx_m3 * 1e6).toFixed(1)}</td>
                  <td className="py-1.5 px-2 text-right text-slate-300">{sec.massKgM.toFixed(1)}</td>
                  <td className="py-1.5 pl-2 font-sans text-slate-400">{sec.origem}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {latestSimulation && (
        <>
          <div className="sygma-card p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display font-semibold text-sm text-white">
                Verificação Individual dos Elementos — Direção Crítica ({latestSimulation.direcaoCritica})
              </h2>
              <span className="text-[11px] text-amber-300">
                Preliminar (Nível 1) · Conferir seções e NBR oficial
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

      {/* Adaptadores FEM/CFD com estado honesto */}
      <div className="sygma-card p-4 space-y-4">
        <div>
          <h2 className="font-display font-semibold text-base text-white flex items-center gap-2">
            <Code2 className="w-4 h-4 text-sky-400" />
            Integração de Solvers Especializados (OpenSees · CalculiX · OpenFOAM)
          </h2>
          <p className="text-xs text-slate-400">
            Status honesto: apenas geração de arquivos de entrada está ativa no navegador. Nenhuma simulação externa é declarada como concluída ou validada sem execução real.
          </p>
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

        <pre className="p-3.5 rounded-lg bg-[#030712] border border-sky-400/20 text-[11px] font-mono text-sky-100 overflow-x-auto max-h-[240px]">
          {deckContent}
        </pre>
      </div>
    </div>
  );
};
