import React, { useRef, useState } from 'react';
import { LocateFixed, Mountain, Loader2 } from 'lucide-react';
import { COMPASS_DIRECTIONS, Property, RoughnessCategory } from '../types/sygma';
import { GeoMap } from '../components/GeoMap';
import { fetchElevationM, geocodeLocation } from '../services/geoLookup';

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
  const [geoStatus, setGeoStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const propRef = useRef(activeProperty);
  propRef.current = activeProperty;

  const clampLat = (v: number) => Math.max(-90, Math.min(90, v));
  const clampLon = (v: number) => Math.max(-180, Math.min(180, v));

  const handleCoords = (latitude: number, longitude: number, altitudeM?: number) => {
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return;
    const lat = Number(clampLat(latitude).toFixed(5));
    const lon = Number(clampLon(longitude).toFixed(5));
    const current = propRef.current;
    const nextAlt =
      typeof altitudeM === 'number' && Number.isFinite(altitudeM)
        ? Math.round(altitudeM)
        : current.altitudeM;

    onUpdateProperty({
      ...current,
      latitude: lat,
      longitude: lon,
      altitudeM: nextAlt,
      atualizadoEm: new Date().toISOString(),
    });

    // Se a altitude não veio junto (ex.: clique ou arraste no mapa), busca automaticamente online
    if (altitudeM === undefined) {
      const targetId = current.id;
      fetchElevationM(lat, lon).then((elev) => {
        if (elev !== null && propRef.current.id === targetId) {
          onUpdateProperty({
            ...propRef.current,
            latitude: lat,
            longitude: lon,
            altitudeM: elev,
            atualizadoEm: new Date().toISOString(),
          });
          setGeoStatus(`Posição e altitude atualizadas: Lat ${lat.toFixed(5)}, Lon ${lon.toFixed(5)}, Alt ${elev} m.`);
        }
      });
    } else {
      setGeoStatus(`Posição e altitude atualizadas: Lat ${lat.toFixed(5)}, Lon ${lon.toFixed(5)}, Alt ${nextAlt} m.`);
    }
  };

  const handleLookupByCity = async () => {
    const current = propRef.current;
    const q = `${current.municipio}, ${current.estado}`;
    setBusy(true);
    setGeoStatus(null);
    try {
      const found = await geocodeLocation(q);
      if (!found) {
        setGeoStatus('Não foi possível consultar coordenadas online. Ajuste clicando no mapa ou digitando manualmente.');
      } else {
        handleCoords(found.latitude, found.longitude, found.altitudeM);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleFetchAltitude = async () => {
    const current = propRef.current;
    setBusy(true);
    setGeoStatus(null);
    try {
      const elev = await fetchElevationM(current.latitude, current.longitude);
      if (elev === null) {
        setGeoStatus('Altitude indisponível offline. Informe o valor manualmente.');
      } else {
        onUpdateProperty({
          ...propRef.current,
          altitudeM: elev,
          atualizadoEm: new Date().toISOString(),
        });
        setGeoStatus(`Altitude atualizada pela elevação do terreno: ${elev} m.`);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display font-bold text-2xl text-white">Georreferenciamento</h1>
        <p className="text-xs text-slate-400">
          Integração com OpenStreetMap, Esri World Imagery, geocodificação Open-Meteo/Nominatim e elevação automática sincronizada com o cadastro do imóvel.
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
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display font-semibold text-sm text-white">Dados Geográficos do Imóvel</h2>
              <span className="text-[10.5px] text-sky-400 font-mono truncate max-w-[140px]">
                {activeProperty.municipio}/{activeProperty.estado}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="text-slate-300">
                Latitude (°)
                <input
                  type="number"
                  step="0.00001"
                  min={-90}
                  max={90}
                  value={activeProperty.latitude}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (Number.isFinite(v)) {
                      onUpdateProperty({
                        ...activeProperty,
                        latitude: Number(clampLat(v).toFixed(5)),
                        atualizadoEm: new Date().toISOString(),
                      });
                    }
                  }}
                  className="mt-1 w-full px-2.5 py-1.5 rounded bg-[#050b17] border border-sky-400/20 text-white font-mono tabular-nums"
                />
              </label>
              <label className="text-slate-300">
                Longitude (°)
                <input
                  type="number"
                  step="0.00001"
                  min={-180}
                  max={180}
                  value={activeProperty.longitude}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (Number.isFinite(v)) {
                      onUpdateProperty({
                        ...activeProperty,
                        longitude: Number(clampLon(v).toFixed(5)),
                        atualizadoEm: new Date().toISOString(),
                      });
                    }
                  }}
                  className="mt-1 w-full px-2.5 py-1.5 rounded bg-[#050b17] border border-sky-400/20 text-white font-mono tabular-nums"
                />
              </label>
              <label className="text-slate-300">
                Altitude (m)
                <input
                  type="number"
                  step="1"
                  min={-50}
                  max={6000}
                  value={activeProperty.altitudeM}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (Number.isFinite(v)) {
                      onUpdateProperty({
                        ...activeProperty,
                        altitudeM: Math.round(v),
                        atualizadoEm: new Date().toISOString(),
                      });
                    }
                  }}
                  className="mt-1 w-full px-2.5 py-1.5 rounded bg-[#050b17] border border-sky-400/20 text-white font-mono tabular-nums"
                />
              </label>
              <label className="text-slate-300">
                Dist. Estação (km)
                <input
                  type="number"
                  step="0.1"
                  value={activeProperty.distanciaEstacaoKm}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (Number.isFinite(v)) {
                      onUpdateProperty({ ...activeProperty, distanciaEstacaoKm: v });
                    }
                  }}
                  className="mt-1 w-full px-2.5 py-1.5 rounded bg-[#050b17] border border-sky-400/20 text-white font-mono tabular-nums"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleLookupByCity}
                disabled={busy}
                className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded bg-sky-600/25 hover:bg-sky-600/40 border border-sky-400/30 text-sky-300 font-medium flex items-center justify-center gap-1.5 disabled:opacity-60"
              >
                {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LocateFixed className="w-3.5 h-3.5" />}
                Buscar por {activeProperty.municipio}/{activeProperty.estado}
              </button>
              <button
                type="button"
                onClick={handleFetchAltitude}
                disabled={busy}
                className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-sky-400/20 text-slate-200 font-medium flex items-center gap-1.5 disabled:opacity-60"
                title="Consultar elevação real do terreno para a latitude/longitude atual"
              >
                <Mountain className="w-3.5 h-3.5 text-orange-400" />
                Altitude
              </button>
            </div>

            {geoStatus && (
              <div className="text-[11px] text-sky-200 bg-sky-950/50 border border-sky-400/25 rounded px-2.5 py-1.5">
                {geoStatus}
              </div>
            )}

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
