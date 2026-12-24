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
} from 'recharts';
import { Property } from '../types/sygma';
import { runMonteCarloFragility } from '../engine/nbr6123';

interface ProbabilisticaViewProps {
  activeProperty: Property;
}

export const ProbabilisticaView: React.FC<ProbabilisticaViewProps> = ({ activeProperty }) => {
  const [iterations, setIterations] = useState(400);
  const mc = useMemo(() => runMonteCarloFragility(activeProperty, iterations), [activeProperty, iterations]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl text-white">Análise Probabilística e Monte Carlo</h1>
          <p className="text-xs text-slate-400">
            Curvas de fragilidade diferenciando probabilidade anual de ocorrência do vento de probabilidade condicional de falha estrutural.
          </p>
        </div>
        <label className="flex items-center gap-2 text-xs text-slate-300">
          Amostras Monte Carlo:
          <select
            value={iterations}
            onChange={(e) => setIterations(parseInt(e.target.value, 10))}
            className="px-2.5 py-1.5 rounded bg-[#050b17] border border-sky-400/25 text-white font-mono"
          >
            <option value={200}>200</option>
            <option value={400}>400</option>
            <option value={1000}>1.000</option>
          </select>
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="sygma-card p-3.5">
          <div className="text-[11px] text-slate-400">Prob. Anual de Excedência de V0 (TR=50 anos)</div>
          <div className="font-mono font-bold text-2xl text-sky-400 tabular-nums mt-0.5">
            {mc.annualExceedanceProbPct.toFixed(1)}% / ano
          </div>
        </div>
        <div className="sygma-card p-3.5">
          <div className="text-[11px] text-slate-400">Prob. Condicional de D4+ dado Vk de projeto</div>
          <div className="font-mono font-bold text-2xl text-orange-400 tabular-nums mt-0.5">
            {mc.conditionalFailureProbPct.toFixed(1)}%
          </div>
        </div>
        <div className="sygma-card p-3.5">
          <div className="text-[11px] text-slate-400">Incerteza Considerada</div>
          <div className="text-xs text-slate-200 mt-1 leading-relaxed">
            Resistência COV 12% · Pressão interna Cpi COV 14% · Simulação reproduzível (seed fixa).
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 sygma-card p-4">
          <h2 className="font-display font-semibold text-sm text-white mb-2">
            Curvas de Fragilidade — Velocidade (m/s) × Probabilidade de Excedência (%)
          </h2>
          <ResponsiveContainer width="100%" height={270}>
            <LineChart data={mc.curve}>
              <CartesianGrid stroke="rgba(56,189,248,0.12)" strokeDasharray="3 3" />
              <XAxis dataKey="vMs" stroke="#94a3b8" fontSize={11} unit=" m/s" />
              <YAxis stroke="#94a3b8" fontSize={11} unit="%" domain={[0, 100]} />
              <Tooltip contentStyle={{ background: '#071224', border: '1px solid rgba(56,189,248,0.35)', fontSize: 12 }} />
              <Line type="monotone" dataKey="pD1" name="P(≥ D1 Leve)" stroke="#84cc16" strokeWidth={2} />
              <Line type="monotone" dataKey="pD2" name="P(≥ D2 Moderado)" stroke="#eab308" strokeWidth={2} />
              <Line type="monotone" dataKey="pD3" name="P(≥ D3 Severo)" stroke="#f97316" strokeWidth={2.5} />
              <Line type="monotone" dataKey="pD4" name="P(≥ D4 Instabilidade)" stroke="#ef4444" strokeWidth={2.5} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="lg:col-span-5 sygma-card p-4">
          <h2 className="font-display font-semibold text-sm text-white mb-2">
            Sensibilidade Paramétrica (Influência Relativa %)
          </h2>
          <ResponsiveContainer width="100%" height={270}>
            <BarChart data={mc.sensitivity} layout="vertical" margin={{ left: 20 }}>
              <CartesianGrid stroke="rgba(56,189,248,0.12)" strokeDasharray="3 3" />
              <XAxis type="number" stroke="#94a3b8" fontSize={11} unit="%" />
              <YAxis type="category" dataKey="parameter" stroke="#cbd5e1" fontSize={10.5} width={150} />
              <Tooltip contentStyle={{ background: '#071224', border: '1px solid rgba(56,189,248,0.35)', fontSize: 12 }} />
              <Bar dataKey="impactPct" name="Impacto (%)" fill="#0ea5e9" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
