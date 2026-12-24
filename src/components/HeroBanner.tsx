import React from 'react';
import { WindVortexEmblem } from './SygmaLogo';

interface HeroBannerProps {
  onStartWizard: () => void;
}

export const HeroBanner: React.FC<HeroBannerProps> = ({ onStartWizard }) => {
  return (
    <section
      className="relative overflow-hidden rounded-xl border border-sky-400/20 min-h-[195px] md:min-h-[215px] flex items-center"
      style={{
        background:
          'radial-gradient(ellipse at 72% 18%, rgba(14,165,233,0.28) 0%, rgba(7,22,48,0.96) 52%, #050b17 100%)',
      }}
    >
      {/* Dramatic storm clouds & architectural logistics warehouse SVG scene */}
      <svg
        viewBox="0 0 1200 260"
        className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="skyGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#050d1e" />
            <stop offset="48%" stopColor="#0c2547" />
            <stop offset="100%" stopColor="#061429" />
          </linearGradient>
          <linearGradient id="streamGlow" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#0284c7" stopOpacity="0" />
            <stop offset="35%" stopColor="#38bdf8" stopOpacity="0.9" />
            <stop offset="70%" stopColor="#7dd3fc" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="bldgFront" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#64748b" />
            <stop offset="100%" stopColor="#1e293b" />
          </linearGradient>
          <linearGradient id="bldgSide" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#334155" />
            <stop offset="100%" stopColor="#0f172a" />
          </linearGradient>
          <linearGradient id="bldgRoof" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#94a3b8" />
            <stop offset="100%" stopColor="#475569" />
          </linearGradient>
          <linearGradient id="scrimLeft" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#040914" stopOpacity="0.94" />
            <stop offset="48%" stopColor="#050c1a" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#050c1a" stopOpacity="0.1" />
          </linearGradient>
        </defs>

        <rect width="1200" height="260" fill="url(#skyGrad)" />

        {/* Subtle storm cloud masses */}
        <ellipse cx="780" cy="45" rx="220" ry="60" fill="#1e3a5f" opacity="0.32" />
        <ellipse cx="620" cy="25" rx="180" ry="50" fill="#0f2544" opacity="0.45" />
        <ellipse cx="1020" cy="58" rx="190" ry="55" fill="#1e40af" opacity="0.18" />

        {/* Ground asphalt plane */}
        <polygon points="480,260 1200,260 1200,196 540,196" fill="#0b1526" />
        <line x1="520" y1="226" x2="1200" y2="226" stroke="#38bdf8" strokeOpacity="0.14" strokeWidth="1" />

        {/* Perspective Industrial Logistics Warehouse */}
        <g transform="translate(0, 6)">
          {/* Shadow */}
          <polygon points="590,210 1095,210 1165,232 630,232" fill="#020617" opacity="0.6" />
          {/* Main front wall */}
          <polygon points="610,122 865,102 865,208 610,208" fill="url(#bldgFront)" opacity="0.88" />
          {/* Side logistics dock wall */}
          <polygon points="865,102 1085,122 1085,208 865,208" fill="url(#bldgSide)" opacity="0.92" />
          {/* Sloped metallic roof */}
          <polygon points="602,123 865,94 1094,121 865,104" fill="url(#bldgRoof)" opacity="0.9" />
          <polygon points="602,123 865,94 865,102 610,122" fill="#cbd5e1" opacity="0.35" />

          {/* Vertical cladding ribs */}
          {Array.from({ length: 14 }).map((_, i) => {
            const x = 626 + i * 17.5;
            const t = i / 13;
            const topY = 121 - t * 18;
            return (
              <line
                key={i}
                x1={x}
                y1={topY}
                x2={x}
                y2={208}
                stroke="#cbd5e1"
                strokeOpacity="0.14"
                strokeWidth="1"
              />
            );
          })}

          {/* Translucent upper daylight band */}
          <polygon points="616,136 858,118 858,136 616,152" fill="#7dd3fc" opacity="0.18" />

          {/* Illuminated loading bays */}
          {[886, 932, 978, 1024].map((x, idx) => (
            <g key={x}>
              <rect x={x} y={168} width="34" height="40" fill="#091322" stroke="#475569" strokeWidth="1" />
              {idx % 2 === 0 && (
                <rect x={x + 4} y={173} width="26" height="30" fill="#fbbf24" fillOpacity="0.22" />
              )}
            </g>
          ))}
          {/* Parked freight truck silhouettes */}
          <rect x={922} y={182} width="46" height="24" rx="2" fill="#cbd5e1" opacity="0.72" />
          <rect x={968} y={189} width="14" height="17" rx="2" fill="#64748b" opacity="0.82" />
          <rect x={1014} y={184} width="44" height="22" rx="2" fill="#94a3b8" opacity="0.68" />
          {/* Warm bay interior glow */}
          <ellipse cx="905" cy="204" rx="28" ry="8" fill="#f97316" opacity="0.22" />
          <ellipse cx="1000" cy="204" rx="24" ry="7" fill="#38bdf8" opacity="0.2" />
        </g>

        {/* Electric-blue CFD wind streamlines sweeping over the warehouse */}
        <g fill="none" strokeLinecap="round">
          {[
            { d: 'M 420,165 C 540,140 600,60 760,48 C 910,36 1020,76 1190,42', w: 2.6, op: 0.9, dash: '140 60' },
            { d: 'M 460,185 C 570,152 630,82 790,70 C 935,58 1050,94 1200,68', w: 1.8, op: 0.75, dash: '100 50' },
            { d: 'M 500,130 C 600,82 690,26 855,22 C 990,18 1090,56 1200,28', w: 2.2, op: 0.8, dash: '160 70' },
            { d: 'M 380,205 C 510,180 580,104 745,86 C 895,70 1015,112 1200,92', w: 1.4, op: 0.6, dash: '90 55' },
            { d: 'M 560,72 C 660,30 780,8 930,14 C 1040,18 1130,36 1200,12', w: 1.5, op: 0.55, dash: '110 60' },
          ].map((line, i) => (
            <React.Fragment key={i}>
              <path d={line.d} stroke="url(#streamGlow)" strokeWidth={line.w + 2.5} opacity={line.op * 0.25} />
              <path
                d={line.d}
                stroke="url(#streamGlow)"
                strokeWidth={line.w}
                opacity={line.op}
                strokeDasharray={line.dash}
                className="animate-wind-flow"
                style={{ animationDuration: `${4 + i * 0.8}s` }}
              />
            </React.Fragment>
          ))}
        </g>

        {/* Left contrast scrim */}
        <rect width="1200" height="260" fill="url(#scrimLeft)" />
      </svg>

      {/* Semantic HTML Hero Content */}
      <div className="relative z-10 px-6 md:px-8 py-6 max-w-2xl">
        <div className="flex items-start gap-4">
          <WindVortexEmblem className="w-14 h-14 md:w-16 md:h-16 shrink-0 mt-0.5 hidden sm:block" />
          <div>
            <h1 className="font-display font-extrabold tracking-tight leading-none text-3xl md:text-[42px] text-white">
              SYGMA{' '}
              <span className="italic bg-gradient-to-r from-[#fb923c] via-[#f97316] to-[#ea580c] bg-clip-text text-transparent">
                WIND DAMAGE
              </span>
            </h1>
            <p className="mt-1.5 text-sm md:text-[17px] font-semibold text-slate-100 tracking-wide">
              Extreme Wind &amp; Structural Consequence Analysis
            </p>
            <p className="mt-3 text-xs md:text-sm italic text-slate-300 max-w-md leading-relaxed">
              Simule, analise e previna os impactos de ventos extremos em suas estruturas com base na ABNT NBR 6123:2023.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-sky-300/90">
              <button
                onClick={onStartWizard}
                className="px-3.5 py-1.5 rounded-md bg-orange-500 hover:bg-orange-400 text-white font-semibold transition-colors text-xs whitespace-nowrap"
              >
                Iniciar Nova Análise
              </button>
              <span className="text-slate-400 hidden sm:inline">
                ABNT NBR 6123:2023 · NBR 8800 · NBR 14762 · 16 Direções
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
