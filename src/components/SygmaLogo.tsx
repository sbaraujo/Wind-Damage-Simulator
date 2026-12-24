import React from 'react';

export const SygmaMark: React.FC<{ className?: string }> = ({ className = 'w-9 h-9' }) => (
  <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="sygmaOrangeGrad" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#ffb347" />
        <stop offset="55%" stopColor="#f97316" />
        <stop offset="100%" stopColor="#c2410c" />
      </linearGradient>
    </defs>
    {/* Estilized bold geometric S matching reference */}
    <path
      d="M12 10L34 6L39 14L20 18L36 25L32 39L10 42L6 34L25 30L9 23L12 10Z"
      fill="url(#sygmaOrangeGrad)"
    />
    <path
      d="M14 14L31 11M18 35L30 33"
      stroke="#fff7ed"
      strokeOpacity="0.45"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>
);

export const WindVortexEmblem: React.FC<{ className?: string }> = ({ className = 'w-14 h-14' }) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="vortexBlue" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#7dd3fc" />
        <stop offset="60%" stopColor="#0ea5e9" />
        <stop offset="100%" stopColor="#1d4ed8" />
      </linearGradient>
    </defs>
    <circle cx="32" cy="32" r="26" stroke="url(#vortexBlue)" strokeWidth="2.5" strokeDasharray="110 28" opacity="0.7" />
    <path d="M12 20C22 10 44 10 52 24" stroke="#38bdf8" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M10 38C22 50 42 52 54 38" stroke="#0ea5e9" strokeWidth="2.2" strokeLinecap="round" opacity="0.85" />
    {/* Minimal turbine rotor */}
    <circle cx="32" cy="32" r="4" fill="#38bdf8" />
    <path d="M32 28L30 10L34 10L32 28Z" fill="#e0f2fe" />
    <path d="M35.5 34L51 42L48.5 45L35.5 34Z" fill="#38bdf8" />
    <path d="M28.5 34L13 42L15.5 45L28.5 34Z" fill="#7dd3fc" />
  </svg>
);
