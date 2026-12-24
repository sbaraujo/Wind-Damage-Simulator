import React, { useState } from 'react';
import { BRAZIL_STATES_WIND, BrazilStateWindInfo } from '../engine/brazilWindData';
import { BrazilWindMap, v0Color } from '../components/BrazilWindMap';
import { Property } from '../types/sygma';

interface MapasRiscoViewProps {
  properties: Property[];
  activeProperty: Property;
}

export const MapasRiscoView: React.FC<MapasRiscoViewProps> = ({ properties, activeProperty }) => {
  const [regiao, setRegiao] = useState<string>('Todas');
  const [selectedState, setSelectedState] = useState<BrazilStateWindInfo | undefined>(
    BRAZIL_STATES_WIND.find((s) => s.uf === activeProperty.estado)
  );

  const filtered = BRAZIL_STATES_WIND.filter((s) => regiao === 'Todas' || s.regiao === regiao);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl text-white">Mapas Regionais de Risco — Brasil</h1>
          <p className="text-xs text-slate-400">
            Faixas indicativas de velocidade básica V0 (referência ABNT NBR 6123) por unidade federativa. Sempre confirme a isopleta exata na norma vigente.
          </p>
        </div>
        <select
          value={regiao}
          onChange={(e) => setRegiao(e.target.value)}
          className="px-3 py-1.5 rounded-md bg-[#050b17] border border-sky-400/25 text-xs text-white"
        >
          {['Todas', 'Norte', 'Nordeste', 'Centro-Oeste', 'Sudeste', 'Sul'].map((r) => (
            <option key={r} value={r}>Região: {r}</option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 sygma-card p-5 flex items-center justify-center">
          <BrazilWindMap selectedUf={selectedState?.uf} onSelectState={setSelectedState} />
        </div>

        <div className="lg:col-span-6 sygma-card p-4 space-y-3">
          {selectedState && (
            <div className="p-3.5 rounded-lg bg-[#050b17] border border-sky-400/25 text-xs space-y-1">
              <div className="font-display font-bold text-base text-white">
                {selectedState.nome} ({selectedState.uf}) · {selectedState.regiao}
              </div>
              <div className="font-mono text-orange-400 font-semibold tabular-nums">
                V0 referência: {selectedState.v0MinMs}–{selectedState.v0MaxMs} m/s (capital: {selectedState.v0CapitalMs} m/s)
              </div>
              <div className="text-slate-300">Estação de referência: {selectedState.estacaoInmetRef} · Altitude capital: {selectedState.altitudeCapitalM} m</div>
              <div className="text-slate-400">{selectedState.observacaoNormativa}</div>
              <div className="text-sky-300 pt-1">
                Imóveis cadastrados nesta UF: {properties.filter((p) => p.estado === selectedState.uf).length}
              </div>
            </div>
          )}

          <div className="max-h-[300px] overflow-y-auto">
            <table className="w-full text-xs text-left border-collapse tabular-nums">
              <thead className="sticky top-0 bg-[#0b1629]">
                <tr className="border-b border-sky-400/20 text-slate-400">
                  <th className="py-2 pr-2">UF</th>
                  <th className="py-2 px-2">Estado</th>
                  <th className="py-2 px-2 text-right">V0 (m/s)</th>
                  <th className="py-2 pl-2">Estação Ref.</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((s) => (
                  <tr
                    key={s.uf}
                    onClick={() => setSelectedState(s)}
                    className={`border-b border-sky-400/10 cursor-pointer hover:bg-sky-500/10 ${
                      selectedState?.uf === s.uf ? 'bg-sky-500/15' : ''
                    }`}
                  >
                    <td className="py-1.5 pr-2 font-mono font-bold text-white">{s.uf}</td>
                    <td className="py-1.5 px-2 text-slate-200">{s.nome}</td>
                    <td className="py-1.5 px-2 text-right font-mono font-semibold" style={{ color: v0Color(s.v0MaxMs) }}>
                      {s.v0MinMs}–{s.v0MaxMs}
                    </td>
                    <td className="py-1.5 pl-2 text-slate-400">{s.estacaoInmetRef}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
