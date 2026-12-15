import React, { useId } from 'react';

interface BrandLogoDTH3DProps {
  size?: 'sm' | 'md' | 'lg';
  statusDot?: 'online' | 'offline';
  className?: string;
}

const SIZE_MAP = {
  sm: 'w-10 h-10',
  md: 'w-12 h-12',
  lg: 'w-16 h-16',
};

/**
 * 3D Metallic Sapphire & Gold Emblem Logo — "ĐTH" (ThS. Đặng Thanh Hùng)
 * Layered SVG bevel extrusion, faceted math-prism glow, and metallic gold rim
 * with crisp Vietnamese "Đ" crossbar at every DPI.
 */
export const BrandLogoDTH3D: React.FC<BrandLogoDTH3DProps> = ({
  size = 'md',
  statusDot,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 select-none transition-transform duration-300 group-hover:scale-105 group-hover:-translate-y-0.5 ${SIZE_MAP[size]} ${className}`}
      style={{
        filter: 'drop-shadow(0 6px 12px rgba(2, 132, 199, 0.38)) drop-shadow(0 2px 4px rgba(15, 23, 42, 0.32))',
      }}
      aria-label="Logo 3D ĐTH"
    >
      <svg viewBox="0 0 120 120" className="w-full h-full overflow-visible" role="img" aria-label="Logo 3D ĐTH">
        <defs>
          {/* Deep 3D physical bottom pedestal extrusion */}
          <linearGradient id={`${uid}-base`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1e3a8a" />
            <stop offset="50%" stopColor="#0c4a6e" />
            <stop offset="100%" stopColor="#020617" />
          </linearGradient>

          {/* Main Sapphire-Cyan 3D glossy dome body */}
          <radialGradient id={`${uid}-face`} cx="30%" cy="22%" r="82%">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="32%" stopColor="#0284c7" />
            <stop offset="72%" stopColor="#1d4ed8" />
            <stop offset="100%" stopColor="#0f172a" />
          </radialGradient>

          {/* 3D Metallic Gold Bevel Ring */}
          <linearGradient id={`${uid}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fef9c3" />
            <stop offset="28%" stopColor="#fbbf24" />
            <stop offset="58%" stopColor="#d97706" />
            <stop offset="82%" stopColor="#fef08a" />
            <stop offset="100%" stopColor="#92400e" />
          </linearGradient>

          {/* 3D Top Face Metallic Letter Gradient */}
          <linearGradient id={`${uid}-text`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="48%" stopColor="#fef9c3" />
            <stop offset="80%" stopColor="#fde047" />
            <stop offset="100%" stopColor="#f59e0b" />
          </linearGradient>

          {/* Glossy upper crystal glass reflection */}
          <linearGradient id={`${uid}-gloss`} x1="15%" y1="0%" x2="80%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.62" />
            <stop offset="45%" stopColor="#ffffff" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>

          {/* Ambient inner cyan glow */}
          <radialGradient id={`${uid}-glow`} cx="50%" cy="55%" r="50%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#0284c7" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Layer 1: 3D Extruded Bottom Rim (gives thick 3D block depth) */}
        <rect x="8" y="16" width="104" height="100" rx="28" fill={`url(#${uid}-base)`} />
        <rect x="8" y="13" width="104" height="100" rx="28" fill="#92400e" opacity="0.85" />

        {/* Layer 2: Metallic Gold Outer Bevel Frame */}
        <rect
          x="8"
          y="7"
          width="104"
          height="100"
          rx="28"
          fill={`url(#${uid}-gold)`}
        />

        {/* Layer 3: Inner Sapphire 3D Faceted Face */}
        <rect
          x="13.5"
          y="12.5"
          width="93"
          height="89"
          rx="23"
          fill={`url(#${uid}-face)`}
        />

        {/* Subtle 3D Mathematical Geometric Prism Lines inside background */}
        <g stroke="#bae6fd" strokeOpacity="0.22" strokeWidth="1.3" fill="none">
          <polygon points="60,18 98,38 98,76 60,96 22,76 22,38" />
          <line x1="60" y1="18" x2="60" y2="96" strokeDasharray="3 3" />
          <line x1="22" y1="38" x2="98" y2="76" strokeOpacity="0.15" />
          <line x1="98" y1="38" x2="22" y2="76" strokeOpacity="0.15" />
        </g>

        {/* Center radial energy highlight */}
        <circle cx="60" cy="58" r="38" fill={`url(#${uid}-glow)`} />

        {/* Layer 4: Curved Specular Glass Dome Sheen */}
        <path
          d="M 35 14 H 85 C 97 14 105 22 105 34 V 46 C 82 57 38 57 15 46 V 34 C 15 22 23 14 35 14 Z"
          fill={`url(#${uid}-gloss)`}
        />

        {/* Layer 5: Multi-Stepped 3D Extruded "ĐTH" Typography */}
        <g
          fontFamily="'Be Vietnam Pro', 'Montserrat', 'Inter', system-ui, sans-serif"
          fontWeight="900"
          fontSize="37"
          textAnchor="middle"
          letterSpacing="-1.2"
        >
          {/* Soft ambient shadow */}
          <text x="61.5" y="75.5" fill="#020617" opacity="0.65">ĐTH</text>
          {/* Stepped 3D Metallic Bronze Extrusion */}
          <text x="60" y="74.2" fill="#451a03">ĐTH</text>
          <text x="60" y="72.6" fill="#78350f">ĐTH</text>
          <text x="60" y="71.0" fill="#b45309">ĐTH</text>
          <text x="60" y="69.5" fill="#d97706">ĐTH</text>
          {/* Crisp Front Luminous Platinum-Gold Face */}
          <text
            x="60"
            y="68"
            fill={`url(#${uid}-text)`}
            stroke="#fffbeb"
            strokeWidth="0.65"
            paintOrder="stroke"
          >
            ĐTH
          </text>
        </g>

        {/* Subtle golden accent bar + tiny sparkle star at top right */}
        <rect x="34" y="81" width="52" height="3.2" rx="1.6" fill={`url(#${uid}-gold)`} opacity="0.92" />
        <path
          d="M93 21 L95 26 L100 28 L95 30 L93 35 L91 30 L86 28 L91 26 Z"
          fill="#fef9c3"
          opacity="0.95"
        />
      </svg>

      {statusDot && (
        <span
          title={statusDot === 'online' ? 'Trực tuyến' : 'Chế độ Ngoại tuyến PWA'}
          className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white dark:border-slate-900 ${
            statusDot === 'online' ? 'bg-emerald-500' : 'bg-amber-400'
          }`}
        />
      )}
    </div>
  );
};
