import React, { useMemo, useState } from 'react';
import { geoMercator, geoPath } from 'd3-geo';
import type { GeoPermissibleObjects } from 'd3-geo';
import { BRAZIL_STATES_WIND, BrazilStateWindInfo } from '../engine/brazilWindData';
import brazilGeo from '../data/brazilStatesGeo.json';

interface BrazilWindMapProps {
  selectedUf?: string;
  onSelectState?: (state: BrazilStateWindInfo) => void;
  compact?: boolean;
}

// Color scale matching ABNT NBR 6123 V0 isopleth palette from the reference image
export function v0Color(v0: number): string {
  if (v0 >= 48) return '#ef4444'; // > 50 / extreme
  if (v0 >= 45) return '#f97316'; // 45–50
  if (v0 >= 40) return '#eab308'; // 40–45
  if (v0 >= 35) return '#84cc16'; // 35–40
  if (v0 >= 32) return '#22c55e'; // 30–35
  if (v0 >= 30) return '#06b6d4'; // 25–30
  return '#2563eb';
}

const LEGEND = [
  { label: '> 50', color: '#ef4444' },
  { label: '45 – 50', color: '#f97316' },
  { label: '40 – 45', color: '#eab308' },
  { label: '35 – 40', color: '#84cc16' },
  { label: '30 – 35', color: '#22c55e' },
  { label: '25 – 30', color: '#06b6d4' },
  { label: '< 25', color: '#2563eb' },
];

const SHOW_UF_LABELS = new Set([
  'AM', 'PA', 'MT', 'MG', 'BA', 'MS', 'GO', 'SP', 'PR', 'SC', 'RS', 'TO', 'MA', 'PI', 'CE', 'PE', 'RO', 'AC', 'RR', 'AP', 'RJ',
]);

export const BrazilWindMap: React.FC<BrazilWindMapProps> = ({
  selectedUf,
  onSelectState,
  compact = false,
}) => {
  const [hovered, setHovered] = useState<BrazilStateWindInfo | null>(null);
  const infoMap = useMemo(() => new Map(BRAZIL_STATES_WIND.map((s) => [s.uf, s])), []);
  const active = hovered ?? (selectedUf ? infoMap.get(selectedUf) : null);

  const width = 380;
  const height = 360;

  const { features } = useMemo(() => {
    const fc = brazilGeo as unknown as GeoJSON.FeatureCollection;
    const projection = geoMercator().fitExtent(
      [
        [16, 12],
        [width - 14, height - 14],
      ],
      fc as unknown as GeoPermissibleObjects
    );
    const pathGen = geoPath(projection);

    const items = fc.features.map((f) => {
      const uf = String(f.properties?.uf ?? '');
      const d = pathGen(f as unknown as GeoPermissibleObjects) ?? '';
      const centroid = pathGen.centroid(f as unknown as GeoPermissibleObjects);
      return {
        uf,
        nome: String(f.properties?.nome ?? ''),
        d,
        cx: Number.isFinite(centroid[0]) ? centroid[0] : 0,
        cy: Number.isFinite(centroid[1]) ? centroid[1] : 0,
      };
    });
    return { features: items };
  }, []);

  return (
    <div className="flex items-center justify-between gap-2 w-full h-full">
      <div className="relative flex-1 min-w-0 flex items-center justify-center">
        <svg viewBox={`0 0 ${width} ${height}`} className={`w-full ${compact ? 'max-h-[222px]' : 'max-h-[440px]'}`}>
          <defs>
            <filter id="sygmaGlowState" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="0" stdDeviation="3" floodColor="#38bdf8" floodOpacity="0.55" />
            </filter>
            {/* Regional smooth color gradients per state for rich cartographic look */}
            <linearGradient id="brNorth" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0ea5e9" />
              <stop offset="100%" stopColor="#06b6d4" />
            </linearGradient>
            <linearGradient id="brMidWest" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22c55e" />
              <stop offset="100%" stopColor="#eab308" />
            </linearGradient>
            <linearGradient id="brSouth" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#eab308" />
              <stop offset="55%" stopColor="#f97316" />
              <stop offset="100%" stopColor="#ef4444" />
            </linearGradient>
            <linearGradient id="brSP" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#f97316" />
              <stop offset="55%" stopColor="#eab308" />
              <stop offset="100%" stopColor="#84cc16" />
            </linearGradient>
            <linearGradient id="brMG" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22c55e" />
              <stop offset="100%" stopColor="#eab308" />
            </linearGradient>
          </defs>

          {/* Subtle cartographic aura */}
          <ellipse cx="195" cy="180" rx="158" ry="152" fill="#0ea5e9" fillOpacity="0.06" />

          {features.map((feat) => {
            const st = infoMap.get(feat.uf);
            if (!st) return null;
            const isSel = selectedUf === feat.uf || hovered?.uf === feat.uf;

            let fill = v0Color(st.v0MaxMs);
            if (feat.uf === 'AM' || feat.uf === 'PA' || feat.uf === 'RR' || feat.uf === 'AP') fill = 'url(#brNorth)';
            else if (feat.uf === 'MT' || feat.uf === 'GO') fill = 'url(#brMidWest)';
            else if (feat.uf === 'RS' || feat.uf === 'SC' || feat.uf === 'PR') fill = 'url(#brSouth)';
            else if (feat.uf === 'SP') fill = 'url(#brSP)';
            else if (feat.uf === 'MG') fill = 'url(#brMG)';

            return (
              <g key={feat.uf}>
                <path
                  d={feat.d}
                  fill={fill}
                  fillOpacity={isSel ? 1 : 0.88}
                  stroke={isSel ? '#ffffff' : '#050b17'}
                  strokeWidth={isSel ? 1.8 : 0.85}
                  strokeLinejoin="round"
                  filter={isSel ? 'url(#sygmaGlowState)' : undefined}
                  className="cursor-pointer transition-opacity hover:opacity-100"
                  onMouseEnter={() => setHovered(st)}
                  onMouseLeave={() => setHovered(null)}
                  onClick={() => onSelectState?.(st)}
                />
                {!compact && SHOW_UF_LABELS.has(feat.uf) && (
                  <text
                    x={feat.cx}
                    y={feat.cy + 3}
                    textAnchor="middle"
                    className="fill-[#050b17] text-[8.5px] font-bold pointer-events-none select-none"
                    style={{ textShadow: '0 0 2px rgba(255,255,255,0.65)' }}
                  >
                    {feat.uf}
                  </text>
                )}
              </g>
            );
          })}

          {/* Compass rose at bottom-left */}
          <g transform="translate(54, 286)" className="pointer-events-none">
            <circle cx="0" cy="0" r="24" fill="#050b17" fillOpacity="0.45" stroke="#38bdf8" strokeOpacity="0.32" strokeWidth="1" />
            <polygon points="0,-19 4,0 0,19 -4,0" fill="#e2e8f0" opacity="0.9" />
            <polygon points="-19,0 0,-4 19,0 0,4" fill="#94a3b8" opacity="0.75" />
            <text x="0" y="-24" textAnchor="middle" className="fill-slate-100 text-[10px] font-bold">N</text>
            <text x="0" y="34" textAnchor="middle" className="fill-slate-400 text-[9.5px] font-semibold">S</text>
            <text x="-30" y="3.5" textAnchor="middle" className="fill-slate-400 text-[9.5px] font-semibold">O</text>
            <text x="30" y="3.5" textAnchor="middle" className="fill-slate-400 text-[9.5px] font-semibold">L</text>
          </g>
        </svg>

        {active && (
          <div className="absolute bottom-1 right-1 bg-[#050b17]/95 border border-sky-400/35 rounded-md px-2.5 py-1.5 text-[11px] pointer-events-none max-w-[205px]">
            <div className="font-semibold text-white">
              {active.nome} ({active.uf})
            </div>
            <div className="font-mono text-orange-400 tabular-nums">
              V0: {active.v0MinMs}–{active.v0MaxMs} m/s
            </div>
            {!compact && <div className="text-[10px] text-slate-400 mt-0.5 leading-snug">{active.observacaoNormativa}</div>}
          </div>
        )}
      </div>

      {/* Color Scale Legend */}
      <div className="shrink-0 pr-1">
        <div className="text-[11px] font-semibold text-slate-200 mb-1.5 leading-tight">
          Velocidade
          <br />
          <span className="text-slate-400 font-normal">(m/s)</span>
        </div>
        <div className="space-y-1">
          {LEGEND.map((item) => (
            <div key={item.label} className="flex items-center gap-1.5 text-[10.5px] text-slate-300 tabular-nums">
              <span className="w-3 h-3 rounded-[2px] shrink-0" style={{ backgroundColor: item.color }} />
              <span className="whitespace-nowrap">{item.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
