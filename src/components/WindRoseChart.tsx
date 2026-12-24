import React, { useState } from 'react';
import { COMPASS_DIRECTIONS, CompassDirection16, WindRoseBin } from '../types/sygma';

interface WindRoseChartProps {
  bins: WindRoseBin[];
  predominantDirection: CompassDirection16;
  predominantPct: number;
  meanSpeedMs: number;
  maxGustMs: number;
  compact?: boolean;
  onSelectDirection?: (dir: CompassDirection16) => void;
  selectedDirection?: CompassDirection16;
}

export const WindRoseChart: React.FC<WindRoseChartProps> = ({
  bins,
  predominantDirection,
  predominantPct,
  meanSpeedMs,
  maxGustMs,
  compact = false,
  onSelectDirection,
  selectedDirection,
}) => {
  const [hovered, setHovered] = useState<WindRoseBin | null>(null);

  const size = 250;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = 86;

  const maxFreq = Math.max(8, ...bins.map((b) => b.frequencyPct));
  const rings = [0.25, 0.5, 0.75, 1.0];

  const activeInfo = hovered ?? bins.find((b) => b.direction === (selectedDirection ?? predominantDirection));

  return (
    <div className={`flex ${compact ? 'flex-col sm:flex-row' : 'flex-col md:flex-row'} items-center gap-4 w-full`}>
      <div className="relative shrink-0 mx-auto" style={{ width: compact ? 210 : 250, height: compact ? 210 : 250 }}>
        <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full">
          {/* Concentric grid rings */}
          {rings.map((r) => (
            <circle
              key={r}
              cx={cx}
              cy={cy}
              r={maxR * r}
              fill="none"
              stroke="#38bdf8"
              strokeOpacity="0.22"
              strokeWidth="0.9"
            />
          ))}
          {/* Radial axes */}
          {COMPASS_DIRECTIONS.map((dir, i) => {
            const ang = (i * 22.5 - 90) * (Math.PI / 180);
            const x2 = cx + Math.cos(ang) * maxR;
            const y2 = cy + Math.sin(ang) * maxR;
            const lx = cx + Math.cos(ang) * (maxR + 17);
            const ly = cy + Math.sin(ang) * (maxR + 17);
            return (
              <g key={dir}>
                <line x1={cx} y1={cy} x2={x2} y2={y2} stroke="#38bdf8" strokeOpacity="0.18" strokeWidth="0.8" />
                <text
                  x={lx}
                  y={ly + 3.5}
                  textAnchor="middle"
                  className="fill-slate-300 text-[9.5px] font-semibold"
                >
                  {dir}
                </text>
              </g>
            );
          })}

          {/* Frequency wedges */}
          {bins.map((bin, i) => {
            const r = Math.max(6, (bin.frequencyPct / maxFreq) * maxR);
            const halfSpan = 8.5; // degrees
            const a1 = ((i * 22.5 - halfSpan - 90) * Math.PI) / 180;
            const a2 = ((i * 22.5 + halfSpan - 90) * Math.PI) / 180;
            const x1 = cx + Math.cos(a1) * r;
            const y1 = cy + Math.sin(a1) * r;
            const x2 = cx + Math.cos(a2) * r;
            const y2 = cy + Math.sin(a2) * r;
            const isSel = selectedDirection === bin.direction || hovered?.direction === bin.direction;
            const fill =
              isSel
                ? '#f97316'
                : bin.maxGustMs >= 32
                ? '#38bdf8'
                : bin.frequencyPct === Math.max(...bins.map((b) => b.frequencyPct))
                ? '#0ea5e9'
                : '#0284c7';

            const d = `M ${cx} ${cy} L ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z`;

            return (
              <path
                key={bin.direction}
                d={d}
                fill={fill}
                fillOpacity={isSel ? 0.95 : 0.78}
                stroke={isSel ? '#fed7aa' : '#7dd3fc'}
                strokeOpacity={isSel ? 1 : 0.45}
                strokeWidth={isSel ? 1.2 : 0.7}
                className="cursor-pointer transition-opacity hover:opacity-100"
                onMouseEnter={() => setHovered(bin)}
                onMouseLeave={() => setHovered(null)}
                onClick={() => onSelectDirection?.(bin.direction)}
              />
            );
          })}
          <circle cx={cx} cy={cy} r="3" fill="#e0f2fe" />
        </svg>
      </div>

      {/* Numeric summary */}
      <div className="flex-1 min-w-[120px] space-y-3 text-left w-full sm:w-auto px-1">
        <div>
          <div className="text-[11px] text-slate-400">Direção Predominante</div>
          <div className="font-display font-bold text-lg text-white tabular-nums leading-tight">
            {predominantDirection} <span className="text-sky-400 font-semibold">({predominantPct.toFixed(0)}%)</span>
          </div>
        </div>
        <div>
          <div className="text-[11px] text-slate-400">Velocidade Média</div>
          <div className="font-mono font-semibold text-base text-slate-100 tabular-nums">
            {meanSpeedMs.toFixed(1)} m/s
          </div>
        </div>
        <div>
          <div className="text-[11px] text-slate-400">Rajada Máxima</div>
          <div className="font-mono font-semibold text-base text-orange-400 tabular-nums">
            {maxGustMs.toFixed(1)} m/s
          </div>
        </div>
        {hovered && activeInfo && (
          <div className="pt-2 border-t border-sky-400/15 text-[11px] text-slate-300 tabular-nums">
            Setor <strong className="text-white">{activeInfo.direction}</strong>: {activeInfo.frequencyPct.toFixed(1)}% · rajada {activeInfo.maxGustMs.toFixed(1)} m/s
          </div>
        )}
      </div>
    </div>
  );
};
