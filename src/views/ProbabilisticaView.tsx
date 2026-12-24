import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  AreaChart,
  Area,
  Legend,
} from 'recharts';
import { AlertTriangle } from 'lucide-react';
import { Property } from '../types/sygma';
import { evaluateDirection, runMonteCarloFragility } from '../engine/nbr6123';
import { fitGumbel, runLimitStateSimulation } from '../engine/v2/probabilityEngine';

interface ProbabilisticaViewProps {
  activeProperty: Property;
}

export const ProbabilisticaView: React.FC<ProbabilisticaViewProps> = ({ activeProperty }) => {
  const [iterations, setIterations] = useState(5000);
  const [seed, setSeed] = useState(123456);
  const [method, setMethod] = useState<'monte_carlo' | 'lhs'>('monte_carlo');
  const [gumbelMethod, setGumbelMethod] = useState<'momentos' | 'l_momentos'>('momentos');

  const baseEval = useMemo(() => evaluateDirection(activeProperty, 'ENE'), [activeProperty]);

  const mcLimit = useMemo(
    () =>
      runLimitStateSimulation({
        iterations,
        seed,
        method,
        v0Ms: activeProperty.vento.v0Ms,
        vCov: 0.14,
        cpiNominal: baseEval.cpi,
        cpiCov: 0.14,
        s2Nominal: 1.0,
        s2Cov: 0.06,
        rMeanFactor: 1.0,
        rCov: 0.12,
        baseDemandAtV0: baseEval.utilizacaoMax,
        baseResistance: 1.0,
      }),
    [activeProperty.vento.v0Ms, baseEval.cpi, baseEval.utilizacaoMax, iterations, seed, method]
  );

  const fragility = useMemo(() => runMonteCarloFragility(activeProperty, Math.min(2000, iterations)), [activeProperty, iterations]);

  // Série demonstrativa marcada claramente como paramétrica quando não há >=4 anos reais carregados
  const gumbelDemo = useMemo(() => {
    const v0 = activeProperty.vento.v0Ms;
    const synthAnnual = [v0 * 0.62, v0 * 0.68, v0 * 0.74, v0 * 0.66, v0 * 0.79, v0 * 0.71, v0 * 0.82];
    return fitGumbel(synthAnnual, gumbelMethod);
  }, [activeProperty.vento.v0Ms, gumbelMethod]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl text-white">Confiabilidade, Monte Carlo / LHS e Gumbel (v2.0-C)</h1>
          <p className="text-xs text-slate-400">
            Estado limite g(X) = R(X) − S(X) com falha em g ≤ 0, PRNG determinístico seedado, IC 95%, índice β e sensibilidade R² real (sem valores fixos).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label className="flex items-center gap-1.5 text-slate-300">
            Método:
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value as 'monte_carlo' | 'lhs')}
              className="px-2 py-1.5 rounded bg-[#050b17] border border-sky-400/25 text-white"
            >
              <option value="monte_carlo">Monte Carlo</option>
              <option value="lhs">Latin Hypercube (LHS)</option>
            </select>
          </label>
          <label className="flex items-center gap-1.5 text-slate-300">
            N:
            <select
              value={iterations}
              onChange={(e) => setIterations(parseInt(e.target.value, 10))}
              className="px-2 py-1.5 rounded bg-[#050b17] border border-sky-400/25 text-white font-mono"
            >
              <option value={1000}>1.000</option>
              <option value={5000}>5.000</option>
              <option value={10000}>10.000</option>
              <option value={50000}>50.000</option>
            </select>
          </label>
          <label className="flex items-center gap-1.5 text-slate-300">
            Seed:
            <input
              type="number"
              value={seed}
              onChange={(e) => setSeed(parseInt(e.target.value, 10) || 0)}
              className="w-24 px-2 py-1.5 rounded bg-[#050b17] border border-sky-400/25 text-white font-mono"
            />
          </label>
        </div>
      </div>

      {/* KPIs reais */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
        <div className="sygma-card p-3.5">
          <div className="text-[11px] text-slate-400">Prob. de Falha Condicional Pf = P(g ≤ 0)</div>
          <div className="font-mono font-bold text-2xl text-orange-400 mt-0.5">
            {(mcLimit.summary.pf * 100).toFixed(2)}%
          </div>
          <div className="text-[10.5px] text-slate-400 mt-0.5">
            IC 95%: [{(mcLimit.summary.ci95Low * 100).toFixed(2)}%, {(mcLimit.summary.ci95High * 100).toFixed(2)}%]
          </div>
        </div>
        <div className="sygma-card p-3.5">
          <div className="text-[11px] text-slate-400">Índice de Confiabilidade β = −Φ⁻¹(Pf)</div>
          <div className="font-mono font-bold text-2xl text-sky-400 mt-0.5">
            β = {mcLimit.summary.beta.toFixed(3)}
          </div>
          <div className="text-[10.5px] text-slate-400 mt-0.5">
            Erro padrão SE: {(mcLimit.summary.standardError * 100).toFixed(3)}%
          </div>
        </div>
        <div className="sygma-card p-3.5">
          <div className="text-[11px] text-slate-400">Média / Desvio de g(X) = R − S</div>
          <div className="font-mono font-bold text-xl text-white mt-0.5">
            {mcLimit.summary.gMean.toFixed(3)} ± {mcLimit.summary.gStd.toFixed(3)}
          </div>
          <div className="text-[10.5px] text-slate-400 mt-0.5">
            Amostras: {mcLimit.summary.iterations.toLocaleString('pt-BR')} ({method.toUpperCase()})
          </div>
        </div>
        <div className="sygma-card p-3.5">
          <div className="text-[11px] text-slate-400">Checksum de Reprodutibilidade</div>
          <div className="font-mono font-bold text-base text-emerald-400 mt-1 break-all">
            {mcLimit.summary.checksum}
          </div>
          <div className="text-[10.5px] text-slate-400 mt-0.5">
            Seed fixa = {mcLimit.summary.seed} (PROB-MC-01)
          </div>
        </div>
      </div>

      {/* Distribuição R vs S e Sensibilidade Real */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 sygma-card p-4">
          <h2 className="font-display font-semibold text-sm text-white mb-2">
            Histograma Sobreposição: Resistência R(X) vs Solicitação S(X) (normalizados)
          </h2>
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={mcLimit.histogram}>
              <CartesianGrid stroke="rgba(56,189,248,0.12)" strokeDasharray="3 3" />
              <XAxis dataKey="bin" stroke="#94a3b8" fontSize={10} />
              <YAxis stroke="#94a3b8" fontSize={11} unit="%" />
              <Tooltip contentStyle={{ background: '#071224', border: '1px solid rgba(56,189,248,0.35)', fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Area type="monotone" dataKey="resistCount" name="Resistência R(X)" stroke="#10b981" fill="#10b981" fillOpacity={0.22} strokeWidth={2} />
              <Area type="monotone" dataKey="loadCount" name="Solicitação S(X)" stroke="#f97316" fill="#f97316" fillOpacity={0.28} strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="lg:col-span-5 sygma-card p-4">
          <h2 className="font-display font-semibold text-sm text-white mb-1">
            Sensibilidade Calculada (Contribuição R² de Pearson)
          </h2>
          <p className="text-[11px] text-slate-400 mb-2">
            Derivada diretamente das amostras geradas sobre g(X) = R(X) − S(X). Sem valores fixos.
          </p>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={mcLimit.sensitivity} layout="vertical" margin={{ left: 12 }}>
              <CartesianGrid stroke="rgba(56,189,248,0.12)" strokeDasharray="3 3" />
              <XAxis type="number" stroke="#94a3b8" fontSize={11} unit="%" domain={[0, 100]} />
              <YAxis type="category" dataKey="parameter" stroke="#cbd5e1" fontSize={10.5} width={155} />
              <Tooltip contentStyle={{ background: '#071224', border: '1px solid rgba(56,189,248,0.35)', fontSize: 12 }} />
              <Bar dataKey="r2ContributionPct" name="Contribuição R² (%)" fill="#0ea5e9" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Curvas de Fragilidade e Gumbel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 sygma-card p-4">
          <h2 className="font-display font-semibold text-sm text-white mb-2">
            Curvas de Fragilidade — Velocidade (m/s) × Excedência de D1–D4
          </h2>
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={fragility.curve}>
              <CartesianGrid stroke="rgba(56,189,248,0.12)" strokeDasharray="3 3" />
              <XAxis dataKey="vMs" stroke="#94a3b8" fontSize={11} unit=" m/s" />
              <YAxis stroke="#94a3b8" fontSize={11} unit="%" domain={[0, 100]} />
              <Tooltip contentStyle={{ background: '#071224', border: '1px solid rgba(56,189,248,0.35)', fontSize: 12 }} />
              <Line type="monotone" dataKey="pD1" name="P(≥ D1)" stroke="#84cc16" strokeWidth={2} />
              <Line type="monotone" dataKey="pD2" name="P(≥ D2)" stroke="#eab308" strokeWidth={2} />
              <Line type="monotone" dataKey="pD3" name="P(≥ D3)" stroke="#f97316" strokeWidth={2.5} />
              <Line type="monotone" dataKey="pD4" name="P(≥ D4)" stroke="#ef4444" strokeWidth={2.5} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="lg:col-span-6 sygma-card p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display font-semibold text-sm text-white">
              Distribuição de Extremos Gumbel (série curta demonstrativa)
            </h2>
            <select
              value={gumbelMethod}
              onChange={(e) => setGumbelMethod(e.target.value as 'momentos' | 'l_momentos')}
              className="px-2 py-1 rounded bg-[#050b17] border border-sky-400/25 text-xs text-white"
            >
              <option value="momentos">Método dos Momentos</option>
              <option value="l_momentos">L-Momentos</option>
            </select>
          </div>
          {gumbelDemo.sampleWarning && (
            <div className="flex items-start gap-2 p-2 rounded bg-amber-950/50 border border-amber-500/35 text-[11px] text-amber-200">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
              <span>{gumbelDemo.sampleWarning}</span>
            </div>
          )}
          <ResponsiveContainer width="100%" height={195}>
            <LineChart data={gumbelDemo.points}>
              <CartesianGrid stroke="rgba(56,189,248,0.12)" strokeDasharray="3 3" />
              <XAxis dataKey="T" stroke="#94a3b8" fontSize={11} unit="a" />
              <YAxis stroke="#94a3b8" fontSize={11} unit=" m/s" />
              <Tooltip contentStyle={{ background: '#071224', border: '1px solid rgba(56,189,248,0.35)', fontSize: 12 }} />
              <Line type="monotone" dataKey="vMs" name="V(T) m/s" stroke="#38bdf8" strokeWidth={2.5} />
              <Line type="monotone" dataKey="ciHighMs" name="IC 95% Sup." stroke="#f97316" strokeDasharray="4 3" strokeWidth={1.5} />
              <Line type="monotone" dataKey="ciLowMs" name="IC 95% Inf." stroke="#94a3b8" strokeDasharray="4 3" strokeWidth={1.5} />
            </LineChart>
          </ResponsiveContainer>
          <div className="text-[10.5px] font-mono text-slate-400">
            Parâmetros estimados: μ = {gumbelDemo.mu.toFixed(3)} m/s | β_G = {gumbelDemo.betaG.toFixed(3)} m/s | n = {gumbelDemo.n} anos (não substitui V0 normativo oficial)
          </div>
        </div>
      </div>
    </div>
  );
};
