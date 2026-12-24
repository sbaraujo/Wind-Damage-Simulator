import React, { useState } from 'react';
import { Play, AlertCircle } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  BuildingClass,
  CompassDirection16,
  Property,
  RoughnessCategory,
  S3Group,
  SimulationSnapshot,
} from '../types/sygma';
import { NBR6123_S3_GROUPS, DAMAGE_LEVEL_INFO } from '../engine/nbr6123';

interface CalculosViewProps {
  mode: 'calculos' | 'simulacao';
  activeProperty: Property;
  latestSimulation?: SimulationSnapshot;
  onUpdateProperty: (updated: Property) => void;
  onRunSimulation: () => void;
}

export const CalculosView: React.FC<CalculosViewProps> = ({
  mode,
  activeProperty,
  latestSimulation,
  onUpdateProperty,
  onRunSimulation,
}) => {
  const [selectedDir, setSelectedDir] = useState<CompassDirection16 | null>(null);
  const v = activeProperty.vento;

  const activeDirResult =
    latestSimulation?.todosResultados.find((r) => r.direction === selectedDir) ??
    latestSimulation?.resultadoCritico;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl text-white">
            {mode === 'calculos'
              ? 'Cálculos Normativos — ABNT NBR 6123:2023'
              : 'Simulação de Vento — 16 Direções Cardeais e Colaterais'}
          </h1>
          <p className="text-xs text-slate-400">
            Imóvel ativo: {activeProperty.nomeEmpreendimento} · Norma: {v.norma}
          </p>
        </div>
        <button
          onClick={onRunSimulation}
          className="px-5 py-2.5 rounded-md bg-orange-500 hover:bg-orange-400 text-xs font-bold text-white flex items-center gap-2 whitespace-nowrap"
        >
          <Play className="w-4 h-4 fill-white" /> EXECUTAR ANÁLISE DE TODAS AS DIREÇÕES
        </button>
      </div>

      {/* Painel de entrada normativa */}
      <div className="sygma-card p-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
        <label className="text-slate-300">
          V0 Básica (m/s)
          <input
            type="number"
            step="1"
            value={v.v0Ms}
            onChange={(e) =>
              onUpdateProperty({ ...activeProperty, vento: { ...v, v0Ms: Math.max(20, parseFloat(e.target.value) || 30) } })
            }
            className="mt-1 w-full px-2.5 py-2 rounded bg-[#050b17] border border-sky-400/20 text-white font-mono tabular-nums"
          />
        </label>
        <label className="text-slate-300">
          S1 (Topográfico)
          <input
            type="number"
            step="0.05"
            value={v.s1Topografia}
            onChange={(e) =>
              onUpdateProperty({ ...activeProperty, vento: { ...v, s1Topografia: Math.max(0.8, parseFloat(e.target.value) || 1) } })
            }
            className="mt-1 w-full px-2.5 py-2 rounded bg-[#050b17] border border-sky-400/20 text-white font-mono tabular-nums"
          />
        </label>
        <label className="text-slate-300">
          Rugosidade S2
          <select
            value={v.categoriaRugosidade}
            onChange={(e) =>
              onUpdateProperty({
                ...activeProperty,
                vento: { ...v, categoriaRugosidade: e.target.value as RoughnessCategory },
              })
            }
            className="mt-1 w-full px-2.5 py-2 rounded bg-[#050b17] border border-sky-400/20 text-white"
          >
            {(['I', 'II', 'III', 'IV', 'V'] as RoughnessCategory[]).map((c) => (
              <option key={c} value={c}>Cat. {c}</option>
            ))}
          </select>
        </label>
        <label className="text-slate-300">
          Classe
          <select
            value={v.classeEdificacao}
            onChange={(e) =>
              onUpdateProperty({
                ...activeProperty,
                vento: { ...v, classeEdificacao: e.target.value as BuildingClass },
              })
            }
            className="mt-1 w-full px-2.5 py-2 rounded bg-[#050b17] border border-sky-400/20 text-white"
          >
            <option value="A">Classe A</option>
            <option value="B">Classe B</option>
            <option value="C">Classe C</option>
          </select>
        </label>
        <label className="text-slate-300">
          Grupo S3
          <select
            value={v.grupoS3}
            onChange={(e) => {
              const g = parseInt(e.target.value, 10) as S3Group;
              onUpdateProperty({
                ...activeProperty,
                vento: { ...v, grupoS3: g, s3Valor: NBR6123_S3_GROUPS[g].valor },
              });
            }}
            className="mt-1 w-full px-2.5 py-2 rounded bg-[#050b17] border border-sky-400/20 text-white"
          >
            {([1, 2, 3, 4, 5] as S3Group[]).map((g) => (
              <option key={g} value={g}>G{g} ({NBR6123_S3_GROUPS[g].valor})</option>
            ))}
          </select>
        </label>
        <label className="text-slate-300">
          Cenário Cpi
          <select
            value={v.cpiCenario}
            onChange={(e) =>
              onUpdateProperty({
                ...activeProperty,
                vento: { ...v, cpiCenario: e.target.value as Property['vento']['cpiCenario'] },
              })
            }
            className="mt-1 w-full px-2.5 py-2 rounded bg-[#050b17] border border-sky-400/20 text-white"
          >
            <option value="auto_aberturas">Auto (aberturas)</option>
            <option value="fechada_estanque">Fechada (+0,20)</option>
            <option value="abertura_dominante_barlavento">Dom. barlav. (+0,70)</option>
            <option value="abertura_dominante_sotavento">Dom. sotav. (−0,40)</option>
          </select>
        </label>
      </div>

      {/* Formula readout strip */}
      {latestSimulation ? (
        <>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <div className="sygma-card p-3">
              <div className="text-[10.5px] text-slate-400">Fator S2 Calculado</div>
              <div className="font-mono font-bold text-lg text-white tabular-nums mt-0.5">{latestSimulation.s2Calculado.toFixed(4)}</div>
            </div>
            <div className="sygma-card p-3">
              <div className="text-[10.5px] text-slate-400">Vk = V0 · S1 · S2 · S3</div>
              <div className="font-mono font-bold text-lg text-sky-400 tabular-nums mt-0.5">
                {latestSimulation.vkMs.toFixed(2)} m/s
              </div>
              <div className="text-[10px] text-slate-400 tabular-nums">{latestSimulation.vkKmh.toFixed(1)} km/h</div>
            </div>
            <div className="sygma-card p-3">
              <div className="text-[10.5px] text-slate-400">Pressão Dinâmica q = ½ρVk²</div>
              <div className="font-mono font-bold text-lg text-orange-400 tabular-nums mt-0.5">
                {latestSimulation.qPa.toFixed(1)} Pa
              </div>
              <div className="text-[10px] text-slate-400 tabular-nums">{latestSimulation.qKpa.toFixed(3)} kPa</div>
            </div>
            <div className="sygma-card p-3">
              <div className="text-[10.5px] text-slate-400">Direção Crítica</div>
              <div className="font-display font-bold text-lg text-white mt-0.5">{latestSimulation.direcaoCritica}</div>
              <div className="text-[10px] text-slate-400 tabular-nums">Cpi = {latestSimulation.resultadoCritico.cpi.toFixed(2)}</div>
            </div>
            <div className="sygma-card p-3">
              <div className="text-[10.5px] text-slate-400">Hash de Reprodutibilidade</div>
              <div className="font-mono font-semibold text-sm text-emerald-400 mt-1">{latestSimulation.hashReprodutibilidade}</div>
              <div className="text-[10px] text-slate-400">{latestSimulation.versaoMotor}</div>
            </div>
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="sygma-card p-4">
              <h2 className="font-display font-semibold text-sm text-white mb-2">
                Envoltória Direcional — Índice de Utilização Máximo por Direção
              </h2>
              <ResponsiveContainer width="100%" height={235}>
                <BarChart data={latestSimulation.todosResultados}>
                  <CartesianGrid stroke="rgba(56,189,248,0.12)" strokeDasharray="3 3" />
                  <XAxis dataKey="direction" stroke="#94a3b8" fontSize={10} />
                  <YAxis stroke="#94a3b8" fontSize={11} />
                  <Tooltip
                    contentStyle={{ background: '#071224', border: '1px solid rgba(56,189,248,0.35)', fontSize: 12 }}
                    formatter={(val: unknown) => [Number(val).toFixed(3), 'IU máx']}
                  />
                  <Bar
                    dataKey="utilizacaoMax"
                    fill="#0ea5e9"
                    radius={[3, 3, 0, 0]}
                    onClick={(data) => {
                      if (data && data.direction) setSelectedDir(data.direction as CompassDirection16);
                    }}
                    className="cursor-pointer"
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="sygma-card p-4">
              <h2 className="font-display font-semibold text-sm text-white mb-2">
                Perfil Vertical — Pressão Dinâmica q(z) × Altura (Pa)
              </h2>
              <ResponsiveContainer width="100%" height={235}>
                <LineChart data={latestSimulation.alturaPressaoPerfil}>
                  <CartesianGrid stroke="rgba(56,189,248,0.12)" strokeDasharray="3 3" />
                  <XAxis dataKey="zM" stroke="#94a3b8" fontSize={11} unit=" m" />
                  <YAxis stroke="#94a3b8" fontSize={11} unit=" Pa" width={54} />
                  <Tooltip
                    contentStyle={{ background: '#071224', border: '1px solid rgba(56,189,248,0.35)', fontSize: 12 }}
                    formatter={(val: unknown) => [`${Number(val).toFixed(1)} Pa`, 'q(z)']}
                    labelFormatter={(l) => `Altura z = ${l} m`}
                  />
                  <Line type="monotone" dataKey="qPa" stroke="#f97316" strokeWidth={2.5} dot={{ r: 3.5 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Tabela de pressões por superfície */}
          {activeDirResult && (
            <div className="sygma-card p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display font-semibold text-sm text-white">
                  Pressões Externas, Internas e Forças — Direção {activeDirResult.direction} (ângulo relativo {activeDirResult.relativeAngleDeg}°)
                </h2>
                <span className={`text-xs font-semibold ${DAMAGE_LEVEL_INFO[activeDirResult.damageLevel].bgClass}`}>
                  {activeDirResult.damageLevel} · {activeDirResult.damageLabel}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse tabular-nums">
                  <thead>
                    <tr className="border-b border-sky-400/20 text-slate-400">
                      <th className="py-2 pr-3">Superfície</th>
                      <th className="py-2 px-2 text-right">Área (m²)</th>
                      <th className="py-2 px-2 text-right">Cpe</th>
                      <th className="py-2 px-2 text-right">Cpi</th>
                      <th className="py-2 px-2 text-right">Cp,net</th>
                      <th className="py-2 px-2 text-right">p Liq. (Pa)</th>
                      <th className="py-2 px-2 text-right">Força (kN)</th>
                      <th className="py-2 pl-2">Ação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeDirResult.superficies.map((s) => (
                      <tr key={s.codigo} className="border-b border-sky-400/10 hover:bg-sky-500/5">
                        <td className="py-2 pr-3 text-white font-medium">{s.superficie}</td>
                        <td className="py-2 px-2 text-right font-mono">{s.areaM2.toFixed(1)}</td>
                        <td className="py-2 px-2 text-right font-mono">{s.cpe.toFixed(2)}</td>
                        <td className="py-2 px-2 text-right font-mono">{s.cpi.toFixed(2)}</td>
                        <td className="py-2 px-2 text-right font-mono">{s.cpNet.toFixed(2)}</td>
                        <td className="py-2 px-2 text-right font-mono font-semibold text-slate-100">{s.pressaoLiquidaPa.toFixed(1)}</td>
                        <td className="py-2 px-2 text-right font-mono font-semibold text-sky-300">{s.forcaKN.toFixed(2)}</td>
                        <td className="py-2 pl-2">
                          <span className={s.acao === 'sobrepressao' ? 'text-orange-400' : 'text-sky-400'}>
                            {s.acao === 'sobrepressao' ? 'Sobrepressão' : s.acao === 'succao' ? 'Sucção' : 'Neutra'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="sygma-card p-8 text-center text-sm text-slate-400 flex flex-col items-center gap-2">
          <AlertCircle className="w-6 h-6 text-sky-400" />
          Execute a análise para gerar as tabelas normativas e a envoltória de 16 direções.
        </div>
      )}
    </div>
  );
};
