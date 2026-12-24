import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Property } from '../types/sygma';

interface ConsequenciasViewProps {
  activeProperty: Property;
  onUpdateProperty: (updated: Property) => void;
}

const formatBRL = (v: number) =>
  v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });

export const ConsequenciasView: React.FC<ConsequenciasViewProps> = ({
  activeProperty,
  onUpdateProperty,
}) => {
  const c = activeProperty.consequencias;
  const totalPessoas = c.funcionarios + c.clientesPico + c.visitantes + c.terceirizados;
  const totalPatrimonio =
    c.valorImovelBRL + c.valorEquipamentosBRL + c.valorEstoquesBRL + c.valorInstalacoesBRL;

  // Fatores de perda econômica direta + interrupção operacional ilustrativos por estado de dano
  const lossByLevel = [
    { nivel: 'D1', diretaM: Number(((totalPatrimonio * 0.02) / 1e6).toFixed(2)), downtimeDias: 2, opM: Number(((c.faturamentoDiarioBRL * 2) / 1e6).toFixed(2)) },
    { nivel: 'D2', diretaM: Number(((totalPatrimonio * 0.08) / 1e6).toFixed(2)), downtimeDias: 10, opM: Number(((c.faturamentoDiarioBRL * 10) / 1e6).toFixed(2)) },
    { nivel: 'D3', diretaM: Number(((totalPatrimonio * 0.25) / 1e6).toFixed(2)), downtimeDias: 35, opM: Number(((c.faturamentoDiarioBRL * 35) / 1e6).toFixed(2)) },
    { nivel: 'D4', diretaM: Number(((totalPatrimonio * 0.55) / 1e6).toFixed(2)), downtimeDias: 90, opM: Number(((c.faturamentoDiarioBRL * 90) / 1e6).toFixed(2)) },
    { nivel: 'D5', diretaM: Number(((totalPatrimonio * 0.8) / 1e6).toFixed(2)), downtimeDias: 180, opM: Number(((c.faturamentoDiarioBRL * 180) / 1e6).toFixed(2)) },
    { nivel: 'D6', diretaM: Number(((totalPatrimonio * 1.0) / 1e6).toFixed(2)), downtimeDias: 300, opM: Number(((c.faturamentoDiarioBRL * 300) / 1e6).toFixed(2)) },
  ];

  const update = (patch: Partial<Property['consequencias']>) => {
    onUpdateProperty({ ...activeProperty, consequencias: { ...c, ...patch } });
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display font-bold text-2xl text-white">Análise de Consequências</h1>
        <p className="text-xs text-slate-400">
          Exposição ocupacional, patrimonial e interrupção operacional para {activeProperty.nomeEmpreendimento}. Não produz estimativas automáticas de fatalidades sem metodologia validada.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="sygma-card p-3.5">
          <div className="text-[11px] text-slate-400">População Exposta (Pico)</div>
          <div className="font-display font-bold text-2xl text-white tabular-nums mt-0.5">{totalPessoas}</div>
          <div className="text-[10.5px] text-slate-400">Evacuação est.: {c.tempoEvacuacaoMin} min</div>
        </div>
        <div className="sygma-card p-3.5">
          <div className="text-[11px] text-slate-400">Patrimônio Total Exposto</div>
          <div className="font-mono font-bold text-lg text-orange-400 tabular-nums mt-1">{formatBRL(totalPatrimonio)}</div>
        </div>
        <div className="sygma-card p-3.5">
          <div className="text-[11px] text-slate-400">Faturamento Diário</div>
          <div className="font-mono font-bold text-lg text-sky-400 tabular-nums mt-1">{formatBRL(c.faturamentoDiarioBRL)}</div>
        </div>
        <div className="sygma-card p-3.5">
          <div className="text-[11px] text-slate-400">Turnos / Operação</div>
          <div className="font-display font-bold text-2xl text-white tabular-nums mt-0.5">{c.turnosDia}×/dia</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 sygma-card p-4 space-y-3 text-xs">
          <h2 className="font-display font-semibold text-sm text-white">Dados de Ocupação e Patrimônio</h2>
          <div className="grid grid-cols-2 gap-2.5">
            {(
              [
                ['Funcionários', 'funcionarios'],
                ['Clientes (pico)', 'clientesPico'],
                ['Visitantes', 'visitantes'],
                ['Terceirizados', 'terceirizados'],
                ['Valor Imóvel (R$)', 'valorImovelBRL'],
                ['Equipamentos (R$)', 'valorEquipamentosBRL'],
                ['Estoques (R$)', 'valorEstoquesBRL'],
                ['Instalações (R$)', 'valorInstalacoesBRL'],
                ['Faturamento/dia (R$)', 'faturamentoDiarioBRL'],
                ['Tempo Evacuação (min)', 'tempoEvacuacaoMin'],
              ] as const
            ).map(([label, key]) => (
              <label key={key} className="text-slate-300">
                {label}
                <input
                  type="number"
                  value={c[key]}
                  onChange={(e) => update({ [key]: Math.max(0, parseFloat(e.target.value) || 0) })}
                  className="mt-1 w-full px-2.5 py-1.5 rounded bg-[#050b17] border border-sky-400/20 text-white font-mono tabular-nums"
                />
              </label>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 sygma-card p-4 space-y-2">
          <h2 className="font-display font-semibold text-sm text-white">
            Perda Econômica Estimada por Estado de Dano (R$ milhões)
          </h2>
          <p className="text-[11px] text-slate-400">
            Projeção paramétrica preliminar (dano direto + parada operacional estimada). Ajuste conforme apólice e plano de continuidade.
          </p>
          <ResponsiveContainer width="100%" height={270}>
            <BarChart data={lossByLevel}>
              <CartesianGrid stroke="rgba(56,189,248,0.12)" strokeDasharray="3 3" />
              <XAxis dataKey="nivel" stroke="#94a3b8" fontSize={11} />
              <YAxis stroke="#94a3b8" fontSize={11} unit=" M" />
              <Tooltip contentStyle={{ background: '#071224', border: '1px solid rgba(56,189,248,0.35)', fontSize: 12 }} />
              <Bar dataKey="diretaM" name="Dano direto (R$ M)" fill="#f97316" stackId="a" />
              <Bar dataKey="opM" name="Lucros cessantes est. (R$ M)" fill="#0ea5e9" stackId="a" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
