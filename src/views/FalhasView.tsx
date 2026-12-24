import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { DAMAGE_LEVEL_INFO } from '../engine/nbr6123';
import { DamageLevel, SimulationSnapshot } from '../types/sygma';

interface FalhasViewProps {
  latestSimulation?: SimulationSnapshot;
}

const LEVELS: DamageLevel[] = ['D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6'];

export const FalhasView: React.FC<FalhasViewProps> = ({ latestSimulation }) => {
  const activeLevel = latestSimulation?.damageLevel;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display font-bold text-2xl text-white">Análise de Falhas e Estados de Dano (D0–D6)</h1>
        <p className="text-xs text-slate-400">
          Classificação preliminar baseada em critérios físicos de utilização e estabilidade. Colapso progressivo exige análise não linear explícita (OpenSees/Abaqus).
        </p>
      </div>

      <div className="p-4 rounded-lg bg-amber-950/35 border border-amber-500/35 flex items-start gap-3 text-xs text-amber-100">
        <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <strong>Nota de engenharia obrigatória:</strong> Esta versão não executa animação fictícia de colapso nem classifica ruína global por um único índice de tensão ou critério H/100. Quando o nível preliminar atinge <strong>D3 ou superior</strong>, recomenda-se exportar o script OpenSees/CalculiX na aba <em>Análise Estrutural</em> para verificação de segunda ordem (P-Delta), flambagem e redistribuição de esforços.
        </div>
      </div>

      {latestSimulation && (
        <div className="sygma-card p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
          <div>
            <div className="text-slate-400">Estado Preliminar Atual</div>
            <div className={`font-display font-bold text-2xl mt-0.5 ${DAMAGE_LEVEL_INFO[latestSimulation.damageLevel].bgClass}`}>
              {latestSimulation.damageLevel}
            </div>
            <div className="text-slate-200">{latestSimulation.damageLabel}</div>
          </div>
          <div>
            <div className="text-slate-400">FS Tombamento</div>
            <div className="font-mono font-bold text-xl text-white tabular-nums mt-0.5">
              {latestSimulation.resultadoCritico.fsTombamento.toFixed(2)}
            </div>
            <div className="text-slate-400">Mínimo recomendado ≥ 1,50</div>
          </div>
          <div>
            <div className="text-slate-400">FS Deslizamento</div>
            <div className="font-mono font-bold text-xl text-white tabular-nums mt-0.5">
              {latestSimulation.resultadoCritico.fsDeslizamento.toFixed(2)}
            </div>
            <div className="text-slate-400">Atrito preliminar base-solo</div>
          </div>
          <div>
            <div className="text-slate-400">Elementos Não Conformes</div>
            <div className="font-mono font-bold text-xl text-orange-400 tabular-nums mt-0.5">
              {latestSimulation.resultadoCritico.verificacoes.filter((c) => c.estado === 'nao_conforme').length} / {latestSimulation.resultadoCritico.verificacoes.length}
            </div>
            <div className="text-slate-400">Direção {latestSimulation.direcaoCritica}</div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
        {LEVELS.map((lvl) => {
          const info = DAMAGE_LEVEL_INFO[lvl];
          const isCurrent = activeLevel === lvl;
          return (
            <div
              key={lvl}
              className={`sygma-card p-4 space-y-2 ${isCurrent ? 'border-orange-500 ring-1 ring-orange-500/40' : ''}`}
            >
              <div className="flex items-center justify-between">
                <span className="font-display font-extrabold text-xl" style={{ color: info.color }}>
                  {lvl}
                </span>
                {isCurrent && (
                  <span className="text-[10.5px] font-semibold text-orange-300">Estado atual</span>
                )}
              </div>
              <div className="font-semibold text-sm text-white">{info.label}</div>
              <p className="text-[11px] text-slate-400 leading-relaxed">{info.criterio}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
};
