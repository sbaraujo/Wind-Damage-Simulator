import React, { useState } from 'react';
import { COMPASS_DIRECTIONS, CompassDirection16, Property, SimulationSnapshot } from '../types/sygma';
import { evaluateDirection } from '../engine/nbr6123';
import { StructuralViewer3D } from '../components/StructuralViewer3D';

interface Modelagem3DViewProps {
  activeProperty: Property;
  latestSimulation?: SimulationSnapshot;
}

export const Modelagem3DView: React.FC<Modelagem3DViewProps> = ({ activeProperty, latestSimulation }) => {
  const [selectedDir, setSelectedDir] = useState<CompassDirection16>(
    latestSimulation?.direcaoCritica ?? 'ENE'
  );
  const dirResult = evaluateDirection(activeProperty, selectedDir);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl text-white">Modelagem e Simulação 3D Interativa</h1>
          <p className="text-xs text-slate-400">
            {activeProperty.nomeEmpreendimento} · {activeProperty.estrutura.templateNome} · {activeProperty.estrutura.materialPrincipal.nome}
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-400">Direção do vento:</span>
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
    </div>
  );
};
