import React from 'react';
import { COMPASS_DIRECTIONS, Property, RoughnessCategory } from '../types/sygma';
import { GeoMap } from '../components/GeoMap';

interface GeoViewProps {
  properties: Property[];
  activeProperty: Property;
  onSelectProperty: (id: string) => void;
  onUpdateProperty: (updated: Property) => void;
}

export const GeoView: React.FC<GeoViewProps> = ({
  properties,
  activeProperty,
  onSelectProperty,
  onUpdateProperty,
}) => {
  const handleCoords = (latitude: number, longitude: number) => {
    onUpdateProperty({ ...activeProperty, latitude, longitude, atualizadoEm: new Date().toISOString() });
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display font-bold text-2xl text-white">Georreferenciamento</h1>
        <p className="text-xs text-slate-400">
          Integração real com OpenStreetMap, Esri World Imagery e geocodificação Nominatim para posicionamento e análise de rugosidade por setor.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 sygma-card p-4">
          <GeoMap
            properties={properties}
            activeProperty={activeProperty}
            onSelectCoordinates={handleCoords}
            onSelectProperty={onSelectProperty}
          />
        </div>

        <div className="lg:col-span-4 space-y-4">
          <div className="sygma-card p-4 space-y-3 text-xs">
            <h2 className="font-display font-semibold text-sm text-white">Dados Geográficos do Imóvel</h2>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="text-slate-300">
                Latitude
                <input
                  type="number"
                  step="0.0001"
                  value={activeProperty.latitude}
                  onChange={(e) => handleCoords(parseFloat(e.target.value) || 0, activeProperty.longitude)}
                  className="mt-1 w-full px-2.5 py-1.5 rounded bg-[#050b17] border border-sky-400/20 text-white font-mono tabular-nums"
                />
              </label>
              <label className="text-slate-300">
                Longitude
                <input
                  type="number"
                  step="0.0001"
                  value={activeProperty.longitude}
                  onChange={(e) => handleCoords(activeProperty.latitude, parseFloat(e.target.value) || 0)}
                  className="mt-1 w-full px-2.5 py-1.5 rounded bg-[#050b17] border border-sky-400/20 text-white font-mono tabular-nums"
                />
              </label>
              <label className="text-slate-300">
                Altitude (m)
                <input
                  type="number"
                  value={activeProperty.altitudeM}
                  onChange={(e) =>
                    onUpdateProperty({ ...activeProperty, altitudeM: parseFloat(e.target.value) || 0 })
                  }
                  className="mt-1 w-full px-2.5 py-1.5 rounded bg-[#050b17] border border-sky-400/20 text-white font-mono tabular-nums"
                />
              </label>
              <label className="text-slate-300">
                Dist. Estação (km)
                <input
                  type="number"
                  step="0.1"
                  value={activeProperty.distanciaEstacaoKm}
                  onChange={(e) =>
                    onUpdateProperty({ ...activeProperty, distanciaEstacaoKm: parseFloat(e.target.value) || 0 })
                  }
                  className="mt-1 w-full px-2.5 py-1.5 rounded bg-[#050b17] border border-sky-400/20 text-white font-mono tabular-nums"
                />
              </label>
            </div>
            <label className="block text-slate-300">
              Estação Meteorológica de Referência
              <input
                value={activeProperty.estacaoRef}
                onChange={(e) => onUpdateProperty({ ...activeProperty, estacaoRef: e.target.value })}
                className="mt-1 w-full px-2.5 py-1.5 rounded bg-[#050b17] border border-sky-400/20 text-white"
              />
            </label>
            <label className="block text-slate-300">
              Exposição Geográfica / Obstáculos Próximos
              <textarea
                rows={2}
                value={activeProperty.exposicaoGeografica}
                onChange={(e) => onUpdateProperty({ ...activeProperty, exposicaoGeografica: e.target.value })}
                className="mt-1 w-full px-2.5 py-1.5 rounded bg-[#050b17] border border-sky-400/20 text-white"
              />
            </label>
          </div>

          <div className="sygma-card p-4 space-y-2 text-xs">
            <h2 className="font-display font-semibold text-sm text-white">Rugosidade NBR 6123 por Setor</h2>
            <p className="text-[11px] text-slate-400">
              Ajuste a categoria de rugosidade (I–V) para cada direção de aproximação do vento.
            </p>
            <div className="grid grid-cols-4 gap-1.5 pt-1">
              {COMPASS_DIRECTIONS.map((dir) => (
                <label key={dir} className="bg-[#050b17] border border-sky-400/15 rounded p-1.5 text-center">
                  <div className="text-[10px] text-sky-300 font-semibold">{dir}</div>
                  <select
                    value={activeProperty.rugosidadeSetores[dir]}
                    onChange={(e) =>
                      onUpdateProperty({
                        ...activeProperty,
                        rugosidadeSetores: {
                          ...activeProperty.rugosidadeSetores,
                          [dir]: e.target.value as RoughnessCategory,
                        },
                      })
                    }
                    className="w-full bg-transparent text-center text-white font-mono text-[11px] focus:outline-none mt-0.5"
                  >
                    {(['I', 'II', 'III', 'IV', 'V'] as RoughnessCategory[]).map((c) => (
                      <option key={c} value={c} className="bg-[#071224]">
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
