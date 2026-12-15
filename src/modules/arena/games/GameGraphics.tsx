import React from 'react';
import { Flame, Heart, Shield, Sparkles, Star, Trophy, Zap } from 'lucide-react';
import { TEAM_COLORS, type GameDefinition } from './game-registry';

/**
 * =========================================================================
 * KHOGAME STUDIO GRAPHICS ENGINE — EDUMATH TBS v4.0
 * =========================================================================
 * Rich vector emblems + animated arena stages for all 14 games:
 *  - Bespoke 3D-shaded SVG emblems for games without unique PNG sprites
 *  - Stadium Tug-of-War with braided SVG rope & properly mirrored sprites
 *  - 4 Themed Racing Tracks (F1 Asphalt, Blue River, Dragon Boat, Grass)
 *  - Olympia Mountain Climber, Kahoot Neon Arena, Millionaire Studio Ladder
 *  - Zombie Defense Battlefield & Sky Carnival Balloon Shooter
 *  - 3D Glossy SVG Die + Adventure Board + Studio Wheel Canvas Renderer
 * =========================================================================
 */

// ---------------------------------------------------------------------------
// 1. UNIQUE EMBLEM ARTWORK FOR ALL 14 GAMES
// ---------------------------------------------------------------------------
export const GameArtworkBadge: React.FC<{
  game: Pick<GameDefinition, 'id' | 'name' | 'sprite' | 'accent' | 'accent2'>;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}> = ({ game, size = 'md', className = '' }) => {
  const dim = size === 'sm' ? 'w-10 h-10' : size === 'lg' ? 'w-16 h-16' : 'w-14 h-14';

  // Custom glossy SVG emblems for games that previously shared generic trophy/pawn PNGs
  switch (game.id) {
    case 'olympia':
      return (
        <svg viewBox="0 0 80 80" className={`${dim} drop-shadow-md shrink-0 ${className}`} aria-label={game.name}>
          <defs>
            <linearGradient id="olySky" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1e3a8a" />
              <stop offset="100%" stopColor="#3b82f6" />
            </linearGradient>
            <linearGradient id="olyGold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="100%" stopColor="#d97706" />
            </linearGradient>
          </defs>
          <rect x="4" y="4" width="72" height="72" rx="20" fill="url(#olySky)" />
          {/* Sun rays */}
          <circle cx="40" cy="25" r="14" fill="#fde047" opacity="0.22" />
          <circle cx="40" cy="25" r="8" fill="url(#olyGold)" />
          {/* Mountain peaks */}
          <path d="M10 64 L32 30 L45 48 L54 36 L70 64 Z" fill="#1e293b" opacity="0.55" />
          <path d="M12 66 L36 28 L58 66 Z" fill="#0f172a" />
          <path d="M36 28 L29 40 L34 38 L37 42 L41 37 L44 40 Z" fill="#f8fafc" />
          {/* Laurel wreath arc */}
          <path d="M20 56 C16 42, 22 24, 34 18" fill="none" stroke="url(#olyGold)" strokeWidth="3.2" strokeLinecap="round" strokeDasharray="4 4" />
          <path d="M60 56 C64 42, 58 24, 46 18" fill="none" stroke="url(#olyGold)" strokeWidth="3.2" strokeLinecap="round" strokeDasharray="4 4" />
          {/* Top star */}
          <path d="M40 10 L42.4 15.2 L48 15.8 L43.8 19.6 L45 25 L40 22.1 L35 25 L36.2 19.6 L32 15.8 L37.6 15.2 Z" fill="#fef08a" stroke="#b45309" strokeWidth="1" />
        </svg>
      );

    case 'dau-truong':
      return (
        <svg viewBox="0 0 80 80" className={`${dim} drop-shadow-md shrink-0 ${className}`} aria-label={game.name}>
          <defs>
            <linearGradient id="dtBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#4f46e5" />
              <stop offset="55%" stopColor="#7c3aed" />
              <stop offset="100%" stopColor="#0ea5e9" />
            </linearGradient>
            <linearGradient id="dtBolt" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="100%" stopColor="#f59e0b" />
            </linearGradient>
          </defs>
          <rect x="4" y="4" width="72" height="72" rx="20" fill="url(#dtBg)" />
          <path d="M40 12 L62 21 V41 C62 55 52 64 40 69 C28 64 18 55 18 41 V21 Z" fill="#0f172a" opacity="0.38" stroke="#38bdf8" strokeWidth="2.5" />
          <path d="M44 17 L27 42 H39 L35 63 L54 36 H42 Z" fill="url(#dtBolt)" stroke="#ffffff" strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
      );

    case 'keo-co':
      return (
        <div className={`${dim} relative flex items-center justify-center shrink-0 ${className}`}>
          <div className="w-full h-full rounded-2xl bg-gradient-to-br from-emerald-500 via-green-600 to-teal-700 p-1 relative overflow-hidden shadow-inner border border-emerald-300/40 flex items-center justify-center">
            <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-[3px] bg-amber-300 shadow" />
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-3 bg-rose-500 rounded-sm" />
            <img src="/sprites/tug-blue.png" alt="Đội Xanh" className="w-[54%] h-[86%] object-contain -mr-1.5 z-10 drop-shadow" />
            <img src="/sprites/tug-red.png" alt="Đội Đỏ" className="w-[54%] h-[86%] object-contain -ml-1.5 -scale-x-100 z-10 drop-shadow" />
          </div>
        </div>
      );

    case 'xuc-xac':
      return (
        <svg viewBox="0 0 80 80" className={`${dim} drop-shadow-md shrink-0 ${className}`} aria-label={game.name}>
          <defs>
            <linearGradient id="dxBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#9333ea" />
              <stop offset="100%" stopColor="#ec4899" />
            </linearGradient>
            <linearGradient id="dxFace" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#e2e8f0" />
            </linearGradient>
          </defs>
          <rect x="4" y="4" width="72" height="72" rx="20" fill="url(#dxBg)" />
          <g transform="rotate(-10 34 42)">
            <rect x="14" y="24" width="32" height="32" rx="7" fill="url(#dxFace)" stroke="#cbd5e1" strokeWidth="1.5" />
            <circle cx="23" cy="33" r="3" fill="#7c3aed" />
            <circle cx="37" cy="33" r="3" fill="#7c3aed" />
            <circle cx="30" cy="40" r="3" fill="#ec4899" />
            <circle cx="23" cy="47" r="3" fill="#7c3aed" />
            <circle cx="37" cy="47" r="3" fill="#7c3aed" />
          </g>
          <g transform="rotate(14 52 38)">
            <rect x="38" y="18" width="28" height="28" rx="6" fill="#fef08a" stroke="#f59e0b" strokeWidth="1.5" />
            <circle cx="46" cy="26" r="2.7" fill="#b45309" />
            <circle cx="58" cy="26" r="2.7" fill="#b45309" />
            <circle cx="46" cy="38" r="2.7" fill="#b45309" />
            <circle cx="58" cy="38" r="2.7" fill="#b45309" />
          </g>
        </svg>
      );

    case 'trieu-phu':
      return (
        <svg viewBox="0 0 80 80" className={`${dim} drop-shadow-md shrink-0 ${className}`} aria-label={game.name}>
          <defs>
            <radialGradient id="tpBg" cx="50%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#1d4ed8" />
              <stop offset="100%" stopColor="#0f172a" />
            </radialGradient>
            <linearGradient id="tpGold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="50%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
          </defs>
          <rect x="4" y="4" width="72" height="72" rx="20" fill="url(#tpBg)" />
          <circle cx="40" cy="40" r="26" fill="none" stroke="url(#tpGold)" strokeWidth="4" />
          <circle cx="40" cy="40" r="20" fill="#1e3a8a" stroke="#fbbf24" strokeWidth="1.5" strokeDasharray="3 3" />
          <text x="40" y="38" textAnchor="middle" fill="#fde047" fontSize="14" fontWeight="900" fontFamily="sans-serif">1.000K</text>
          <text x="40" y="51" textAnchor="middle" fill="#bae6fd" fontSize="8" fontWeight="800" fontFamily="sans-serif">TRIỆU PHÚ</text>
        </svg>
      );

    case 'lat-manh':
      return (
        <svg viewBox="0 0 80 80" className={`${dim} drop-shadow-md shrink-0 ${className}`} aria-label={game.name}>
          <defs>
            <linearGradient id="lmBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f97316" />
              <stop offset="100%" stopColor="#ec4899" />
            </linearGradient>
          </defs>
          <rect x="4" y="4" width="72" height="72" rx="20" fill="url(#lmBg)" />
          <rect x="14" y="14" width="24" height="24" rx="6" fill="#fef08a" />
          <rect x="42" y="14" width="24" height="24" rx="6" fill="#38bdf8" />
          <rect x="14" y="42" width="24" height="24" rx="6" fill="#34d399" />
          <rect x="42" y="42" width="24" height="24" rx="6" fill="#ffffff" opacity="0.28" stroke="#ffffff" strokeWidth="2" strokeDasharray="4 3" />
          <text x="26" y="30" textAnchor="middle" fill="#9a3412" fontSize="13" fontWeight="900">1</text>
          <text x="54" y="30" textAnchor="middle" fill="#0c4a6e" fontSize="13" fontWeight="900">2</text>
          <text x="26" y="58" textAnchor="middle" fill="#065f46" fontSize="13" fontWeight="900">3</text>
          <path d="M54 47 L56 52 L61 52.5 L57.2 55.8 L58.3 60.5 L54 58 L49.7 60.5 L50.8 55.8 L47 52.5 L52 52 Z" fill="#fef08a" />
        </svg>
      );

    case 'vong-quay':
      return (
        <svg viewBox="0 0 80 80" className={`${dim} drop-shadow-md shrink-0 ${className}`} aria-label={game.name}>
          <defs>
            <linearGradient id="vqRim" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="100%" stopColor="#d97706" />
            </linearGradient>
          </defs>
          <circle cx="40" cy="42" r="33" fill="url(#vqRim)" />
          <g transform="translate(40,42)">
            <path d="M0,0 L0,-27 A27,27 0 0,1 19,-19 Z" fill="#3b82f6" />
            <path d="M0,0 L19,-19 A27,27 0 0,1 27,0 Z" fill="#10b981" />
            <path d="M0,0 L27,0 A27,27 0 0,1 19,19 Z" fill="#f59e0b" />
            <path d="M0,0 L19,19 A27,27 0 0,1 0,27 Z" fill="#8b5cf6" />
            <path d="M0,0 L0,27 A27,27 0 0,1 -19,19 Z" fill="#ec4899" />
            <path d="M0,0 L-19,19 A27,27 0 0,1 -27,0 Z" fill="#06b6d4" />
            <path d="M0,0 L-27,0 A27,27 0 0,1 -19,-19 Z" fill="#ef4444" />
            <path d="M0,0 L-19,-19 A27,27 0 0,1 0,-27 Z" fill="#6366f1" />
            <circle cx="0" cy="0" r="8" fill="#ffffff" stroke="#d97706" strokeWidth="2.5" />
          </g>
          <path d="M40 16 L34 6 H46 Z" fill="#dc2626" stroke="#ffffff" strokeWidth="1.5" />
        </svg>
      );

    case 'o-chu':
      return (
        <svg viewBox="0 0 80 80" className={`${dim} drop-shadow-md shrink-0 ${className}`} aria-label={game.name}>
          <defs>
            <linearGradient id="ocBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0284c7" />
              <stop offset="100%" stopColor="#4f46e5" />
            </linearGradient>
          </defs>
          <rect x="4" y="4" width="72" height="72" rx="20" fill="url(#ocBg)" />
          {/* Horizontal row */}
          <rect x="11" y="30" width="18" height="19" rx="4" fill="#ffffff" />
          <rect x="31" y="30" width="18" height="19" rx="4" fill="#fde047" stroke="#f59e0b" strokeWidth="1.5" />
          <rect x="51" y="30" width="18" height="19" rx="4" fill="#ffffff" />
          {/* Vertical keyword column */}
          <rect x="31" y="10" width="18" height="18" rx="4" fill="#fde047" stroke="#f59e0b" strokeWidth="1.5" />
          <rect x="31" y="51" width="18" height="18" rx="4" fill="#fde047" stroke="#f59e0b" strokeWidth="1.5" />
          <text x="20" y="44" textAnchor="middle" fill="#1e293b" fontSize="12" fontWeight="900">T</text>
          <text x="40" y="23" textAnchor="middle" fill="#92400e" fontSize="11" fontWeight="900">Đ</text>
          <text x="40" y="44" textAnchor="middle" fill="#92400e" fontSize="12" fontWeight="900">O</text>
          <text x="60" y="44" textAnchor="middle" fill="#1e293b" fontSize="12" fontWeight="900">Á</text>
          <text x="40" y="64" textAnchor="middle" fill="#92400e" fontSize="11" fontWeight="900">N</text>
        </svg>
      );

    default:
      return (
        <img
          src={game.sprite}
          alt={game.name}
          className={`${dim} object-contain drop-shadow-md shrink-0 ${className}`}
        />
      );
  }
};

// ---------------------------------------------------------------------------
// 2. GLOSSY 3D DIE SVG (Pips 1..6)
// ---------------------------------------------------------------------------
export const DiceFace3D: React.FC<{ value: number; size?: number }> = ({ value, size = 44 }) => {
  const pips: Record<number, Array<[number, number]>> = {
    1: [[25, 25]],
    2: [[14, 14], [36, 36]],
    3: [[14, 14], [25, 25], [36, 36]],
    4: [[14, 14], [36, 14], [14, 36], [36, 36]],
    5: [[14, 14], [36, 14], [25, 25], [14, 36], [36, 36]],
    6: [[14, 13], [36, 13], [14, 25], [36, 25], [14, 37], [36, 37]],
  };
  const dots = pips[Math.max(1, Math.min(6, value))] || pips[1];
  return (
    <svg width={size} height={size} viewBox="0 0 50 50" className="drop-shadow-lg shrink-0">
      <defs>
        <linearGradient id="die3d" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="65%" stopColor="#f1f5f9" />
          <stop offset="100%" stopColor="#cbd5e1" />
        </linearGradient>
      </defs>
      <rect x="3" y="3" width="44" height="44" rx="11" fill="url(#die3d)" stroke="#94a3b8" strokeWidth="1.5" />
      <rect x="6" y="6" width="38" height="12" rx="6" fill="#ffffff" opacity="0.7" />
      {dots.map(([cx, cy], i) => (
        <circle key={i} cx={cx} cy={cy} r="4.2" fill={value === 1 ? '#dc2626' : '#4f46e5'} />
      ))}
    </svg>
  );
};

// ---------------------------------------------------------------------------
// 3. TUG-OF-WAR STADIUM ARENA (Fixes sprite orientation + braided rope + turf)
// ---------------------------------------------------------------------------
export const TugOfWarArena: React.FC<{
  team0: string;
  team1: string;
  tugDelta: number;
  tugGap: number;
  activeTeam: number;
}> = ({ team0, team1, tugDelta, tugGap, activeTeam }) => {
  const clampedPct = Math.max(18, Math.min(82, 50 + (tugDelta / tugGap) * 32));
  const steps = Array.from({ length: tugGap * 2 + 1 }, (_, i) => i - tugGap);

  return (
    <div className="rounded-3xl overflow-hidden shadow-xl border border-emerald-400/40 dark:border-emerald-700/60 bg-gradient-to-b from-sky-900 via-indigo-950 to-emerald-950 text-white">
      {/* Stadium Top Scoreboard Bar */}
      <div className="px-4 py-2.5 bg-slate-950/60 backdrop-blur flex flex-wrap items-center justify-between gap-2 text-xs font-black border-b border-white/10">
        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full ${activeTeam === 0 ? 'bg-blue-600 ring-2 ring-blue-300 shadow-lg' : 'bg-blue-900/60 text-blue-200'}`}>
          ← {team0} (đích -{tugGap})
        </span>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-300 tracking-wide">
          VẠCH GIỮA: {tugDelta > 0 ? `+${tugDelta}` : tugDelta}
        </span>
        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full ${activeTeam === 1 ? 'bg-rose-600 ring-2 ring-rose-300 shadow-lg' : 'bg-rose-900/60 text-rose-200'}`}>
          {team1} (đích +{tugGap}) →
        </span>
      </div>

      {/* Grass Stadium Arena */}
      <div className="relative h-40 sm:h-44 overflow-hidden select-none">
        {/* Sky + Floodlights */}
        <div className="absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-indigo-900 via-sky-800/80 to-emerald-700/20">
          <div className="absolute left-8 top-2 w-24 h-12 rounded-full bg-blue-400/25 blur-xl" />
          <div className="absolute right-8 top-2 w-24 h-12 rounded-full bg-rose-400/25 blur-xl" />
          <div className="absolute left-1/2 -translate-x-1/2 top-1 w-32 h-10 rounded-full bg-amber-300/20 blur-xl" />
        </div>

        {/* Lush Green Striped Stadium Turf */}
        <div className="absolute inset-x-0 bottom-0 top-10 bg-gradient-to-b from-emerald-500 via-green-600 to-emerald-800 tbs-turf-stripes border-t-2 border-emerald-300/60">
          {/* Blue Victory Zone (Left) */}
          <div className="absolute left-0 top-0 bottom-0 w-[14%] bg-gradient-to-r from-blue-600/70 to-transparent border-r-2 border-dashed border-blue-200/80 flex items-end justify-start p-2">
            <span className="text-[10px] font-black uppercase tracking-wider bg-blue-700/90 px-1.5 py-0.5 rounded text-white shadow">
              THẮNG
            </span>
          </div>
          {/* Red Victory Zone (Right) */}
          <div className="absolute right-0 top-0 bottom-0 w-[14%] bg-gradient-to-l from-rose-600/70 to-transparent border-l-2 border-dashed border-rose-200/80 flex items-end justify-end p-2">
            <span className="text-[10px] font-black uppercase tracking-wider bg-rose-700/90 px-1.5 py-0.5 rounded text-white shadow">
              THẮNG
            </span>
          </div>
          {/* Chalk Center Line */}
          <div className="absolute left-1/2 -translate-x-1/2 top-0 bottom-0 w-1.5 bg-white/85 shadow-[0_0_12px_rgba(255,255,255,0.9)]" />
          <div className="absolute left-1/2 -translate-x-1/2 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full border-2 border-white/45 pointer-events-none" />
        </div>

        {/* Animated Pulling Group (Rope + Ribbon + Correctly Oriented Blue & Mirrored Red Sprites) */}
        <div
          className="absolute bottom-2.5 flex items-end justify-center transition-all duration-700 ease-out"
          style={{ left: `${clampedPct}%`, transform: 'translateX(-50%)' }}
        >
          {/* Ground Shadow */}
          <div className="absolute bottom-0.5 w-64 sm:w-80 h-3 rounded-full bg-slate-950/35 blur-sm pointer-events-none" />

          {/* Continuous Braided Rope SVG spanning between both players' hands */}
          <svg
            viewBox="0 0 340 44"
            className="w-64 sm:w-80 h-11 absolute bottom-10 sm:bottom-11 z-10 pointer-events-none drop-shadow"
          >
            <defs>
              <pattern id="braidRope" width="12" height="10" patternUnits="userSpaceOnUse">
                <rect width="12" height="10" fill="#b45309" />
                <path d="M0 10 L6 0 L12 0 L6 10 Z" fill="#f59e0b" />
                <path d="M0 0 L6 10" stroke="#78350f" strokeWidth="1.4" />
              </pattern>
            </defs>
            {/* Main braided rope */}
            <rect x="8" y="13" width="324" height="9" rx="4.5" fill="url(#braidRope)" stroke="#78350f" strokeWidth="1.4" />
            {/* Knots at rope ends */}
            <circle cx="10" cy="17.5" r="5" fill="#92400e" stroke="#fef08a" strokeWidth="1" />
            <circle cx="330" cy="17.5" r="5" fill="#92400e" stroke="#fef08a" strokeWidth="1" />
            {/* Center Red Silk Marker Ribbon */}
            <g className="tbs-anim-ribbon" style={{ transformOrigin: '170px 17px' }}>
              <rect x="164" y="10" width="12" height="14" rx="2" fill="#ef4444" stroke="#ffffff" strokeWidth="1.2" />
              <path d="M166 23 L161 40 L170 35 L179 40 L174 23 Z" fill="#dc2626" stroke="#fecaca" strokeWidth="1" />
            </g>
          </svg>

          {/* Blue Team Athlete (Left side — leaning back left, arms holding rope toward right) */}
          <div className="relative z-20 -mr-10 sm:-mr-12">
            <img
              src="/sprites/tug-blue.png"
              alt={team0}
              className="w-24 h-24 sm:w-28 sm:h-28 object-contain drop-shadow-[0_6px_8px_rgba(0,0,0,0.45)] tbs-anim-tug-left"
            />
          </div>

          {/* Center Gap for Rope & Ribbon */}
          <div className="w-24 sm:w-32 shrink-0" />

          {/* Red Team Athlete (Right side — MIRRORED horizontally so hands grip the rope from the right!) */}
          <div className="relative z-20 -ml-10 sm:-ml-12">
            <img
              src="/sprites/tug-red.png"
              alt={team1}
              className="w-24 h-24 sm:w-28 sm:h-28 object-contain drop-shadow-[0_6px_8px_rgba(0,0,0,0.45)] tbs-anim-tug-right"
            />
          </div>
        </div>
      </div>

      {/* Tension Gauge Bar */}
      <div className="px-4 py-2 bg-slate-950/70 flex items-center justify-center gap-1 border-t border-white/10">
        {steps.map((s) => {
          const isCenter = s === 0;
          const isReached =
            (tugDelta < 0 && s < 0 && s >= tugDelta) ||
            (tugDelta > 0 && s > 0 && s <= tugDelta) ||
            s === tugDelta;
          return (
            <div
              key={s}
              className={`h-2.5 flex-1 max-w-[34px] rounded-full transition-all duration-300 ${
                isCenter
                  ? 'bg-amber-400 shadow-[0_0_8px_#fbbf24]'
                  : isReached
                    ? s < 0
                      ? 'bg-blue-500 shadow-[0_0_8px_#3b82f6]'
                      : 'bg-rose-500 shadow-[0_0_8px_#f43f5e]'
                    : 'bg-white/15'
              }`}
              title={`Mốc ${s}`}
            />
          );
        })}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 4. THEMED RACING ARENA (4 Distinct Environments: F1, Duck River, Dragon Boat, Sack Grass)
// ---------------------------------------------------------------------------
export const ThemedRaceArena: React.FC<{
  game: GameDefinition;
  teams: string[];
  progress: number[];
  goalSteps: number;
  activeTeam: number;
}> = ({ game, teams, progress, goalSteps, activeTeam }) => {
  const isCar = game.id === 'dua-xe';
  const isDuck = game.id === 'dua-vit';
  const isBoat = game.id === 'dua-thuyen';
  const isWater = isDuck || isBoat;

  const containerCls = isCar
    ? 'bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 border-red-500/40 text-white'
    : isWater
      ? isBoat
        ? 'bg-gradient-to-b from-teal-700 via-emerald-700 to-cyan-900 border-amber-400/50 text-white'
        : 'bg-gradient-to-b from-sky-500 via-cyan-600 to-blue-700 border-sky-300/60 text-white'
      : 'bg-gradient-to-b from-lime-500 via-emerald-600 to-green-700 border-yellow-300/60 text-white';

  return (
    <div className={`rounded-3xl p-4 shadow-xl border overflow-hidden space-y-2.5 relative ${containerCls}`}>
      {/* Theme Decorative Top Curb / Flags */}
      {isCar && (
        <div
          className="h-2 -mx-4 -mt-4 mb-2"
          style={{ backgroundImage: 'repeating-linear-gradient(90deg, #ef4444 0 18px, #ffffff 18px 36px)' }}
        />
      )}
      {!isCar && !isWater && (
        <div className="flex justify-between -mx-4 -mt-4 mb-1 px-2 py-1 bg-amber-500/20 border-b border-yellow-200/30 text-[10px] font-black tracking-widest uppercase text-yellow-100">
          <span>SÂN HỘI NHẢY BAO BỐ</span>
          <span>ĐÍCH: {goalSteps} CÂU ĐÚNG</span>
        </div>
      )}

      {teams.map((t, idx) => {
        const pct = Math.min(100, (progress[idx] / goalSteps) * 100);
        const color = TEAM_COLORS[idx % TEAM_COLORS.length];
        const isCurrent = idx === activeTeam;

        return (
          <div
            key={t}
            className={`relative h-14 rounded-2xl flex items-center pl-3 pr-8 overflow-hidden border transition-all ${
              isCar
                ? 'bg-slate-950/75 border-slate-700/90'
                : isWater
                  ? 'bg-sky-950/25 border-white/25 tbs-water-waves'
                  : 'bg-green-950/25 border-white/30 tbs-turf-stripes'
            } ${isCurrent ? 'ring-2 ring-amber-300 shadow-lg' : ''}`}
          >
            {/* Dashed road line / water lane line */}
            <div
              className={`absolute left-32 right-9 top-1/2 -translate-y-1/2 border-t-2 border-dashed ${
                isCar ? 'border-amber-300/40' : 'border-white/30'
              } pointer-events-none`}
            />

            {/* Team Badge */}
            <div className="z-10 w-32 shrink-0 flex items-center gap-2 pr-2">
              <span
                className="w-6 h-6 rounded-lg flex items-center justify-center text-[11px] font-black text-white shadow shrink-0"
                style={{ backgroundColor: color }}
              >
                {idx + 1}
              </span>
              <div className="min-w-0 leading-tight">
                <div className="text-xs font-black truncate text-white drop-shadow-sm">{t}</div>
                <div className="text-[10px] font-bold text-white/80">
                  {progress[idx]}/{goalSteps} bước
                </div>
              </div>
            </div>

            {/* Track Lane */}
            <div className="flex-1 relative h-full">
              {/* Glowing Trail */}
              <div
                className="absolute left-0 top-1/2 -translate-y-1/2 h-3 rounded-full transition-all duration-500 opacity-50"
                style={{
                  width: `${pct}%`,
                  background: isWater
                    ? 'linear-gradient(90deg, transparent, rgba(255,255,255,0.85))'
                    : `linear-gradient(90deg, transparent, ${color})`,
                }}
              />
              {/* 3D Vehicle / Racer Sprite */}
              <div
                className={`absolute top-1/2 transition-all duration-500 ease-out flex items-center ${
                  isWater ? 'tbs-anim-water-bob' : !isCar ? 'tbs-anim-hop' : '-translate-y-1/2'
                }`}
                style={{ left: `calc(${pct}% - ${pct > 15 ? 42 : 8}px)` }}
              >
                <img
                  src={game.sprite}
                  alt={t}
                  className="w-12 h-12 object-contain drop-shadow-[0_4px_6px_rgba(0,0,0,0.45)]"
                  style={{ filter: idx === 0 ? undefined : `hue-rotate(${idx * 68}deg) saturate(1.15)` }}
                />
              </div>
            </div>

            {/* Real Checkered Finish Line Strip */}
            <div className="absolute right-0 top-0 bottom-0 w-5 tbs-checkered-finish opacity-90 border-l-2 border-amber-400" />
          </div>
        );
      })}

      {isCar && (
        <div
          className="h-2 -mx-4 -mb-4 mt-2"
          style={{ backgroundImage: 'repeating-linear-gradient(90deg, #ef4444 0 18px, #ffffff 18px 36px)' }}
        />
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// 5. OLYMPIA MOUNTAIN CLIMBER STAGE (NEW!)
// ---------------------------------------------------------------------------
export const OlympiaMountainStage: React.FC<{
  qIndex: number;
  hopeStar: boolean;
  totalQuestions: number;
}> = ({ qIndex, hopeStar, totalQuestions }) => {
  const rounds = [
    { name: 'Khởi động', sub: 'C1–C3', range: [0, 2] },
    { name: 'Vượt CNV', sub: 'C4–C6', range: [3, 5] },
    { name: 'Tăng tốc', sub: 'C7–C9', range: [6, 8] },
    { name: 'Về đích', sub: 'C10+', range: [9, 99] },
  ];
  const curRound = qIndex < 3 ? 0 : qIndex < 6 ? 1 : qIndex < 9 ? 2 : 3;
  const climbPct = Math.min(100, Math.round(((qIndex + 1) / Math.max(1, totalQuestions)) * 100));

  return (
    <div className="rounded-3xl p-4 sm:p-5 bg-gradient-to-r from-slate-950 via-blue-950 to-indigo-950 text-white relative overflow-hidden shadow-xl border border-amber-400/35">
      {/* Mountain Silhouette SVG Backdrop */}
      <svg viewBox="0 0 800 130" preserveAspectRatio="none" className="absolute inset-0 w-full h-full opacity-25 pointer-events-none">
        <path d="M0 130 L160 55 L290 100 L480 20 L630 85 L740 42 L800 130 Z" fill="#60a5fa" />
        <path d="M480 20 L452 54 L472 48 L484 58 L498 46 L510 54 Z" fill="#ffffff" />
      </svg>

      <div className="relative z-10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-400" />
            <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-amber-200">
              Hành Trình Chinh Phục Đỉnh Olympia ({climbPct}%)
            </span>
          </div>
          {hopeStar && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400 text-slate-950 text-xs font-black shadow-[0_0_18px_#fbbf24] animate-pulse">
              <Star className="w-3.5 h-3.5 fill-slate-950" /> NGÔI SAO HY VỌNG ĐANG BẬT (×2 ĐIỂM)
            </span>
          )}
        </div>

        <div className="grid grid-cols-4 gap-2">
          {rounds.map((r, idx) => {
            const active = idx === curRound;
            const done = idx < curRound;
            return (
              <div
                key={r.name}
                className={`p-2.5 rounded-2xl border text-center transition-all ${
                  active
                    ? 'bg-gradient-to-b from-amber-400/25 to-amber-600/20 border-amber-400 shadow-[0_0_16px_rgba(251,191,36,0.3)] scale-[1.02]'
                    : done
                      ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-100'
                      : 'bg-white/5 border-white/10 text-slate-300'
                }`}
              >
                <div className="text-[10px] font-bold opacity-80">VÒNG {idx + 1}</div>
                <div className="text-xs font-black mt-0.5 truncate">{r.name}</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 6. KAHOOT NEON ESPORTS ARENA STAGE (NEW!)
// ---------------------------------------------------------------------------
export const KahootArenaStage: React.FC<{
  teams: string[];
  scores: number[];
  streak: number;
  qTimeLeft: number;
  perQuestionTime: number;
}> = ({ teams, scores, streak, qTimeLeft, perQuestionTime }) => {
  const timePct = perQuestionTime > 0 ? Math.max(0, Math.min(100, (qTimeLeft / perQuestionTime) * 100)) : 100;
  const maxScore = Math.max(500, ...scores);

  return (
    <div className="rounded-3xl p-4 bg-gradient-to-r from-indigo-950 via-violet-950 to-sky-950 text-white shadow-xl border border-cyan-400/30 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-cyan-200">
          <Zap className="w-4 h-4 text-amber-300 fill-amber-300" />
          Đấu Trường Tốc Độ — Thưởng tốc độ tức thì
        </div>
        <div className="flex items-center gap-2">
          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-black ${streak >= 2 ? 'bg-orange-500 text-white shadow-[0_0_14px_#f97316]' : 'bg-white/10 text-slate-200'}`}>
            <Flame className="w-3.5 h-3.5" /> Chuỗi Streak: {streak}
          </span>
        </div>
      </div>

      {/* Live Speed Bonus Energy Bar */}
      {perQuestionTime > 0 && (
        <div className="space-y-1">
          <div className="flex justify-between text-[11px] font-bold text-cyan-100/80">
            <span>Thanh năng lượng thưởng tốc độ</span>
            <span className="font-mono">{qTimeLeft}s / {perQuestionTime}s</span>
          </div>
          <div className="h-3 rounded-full bg-slate-900/90 overflow-hidden border border-white/15 p-0.5">
            <div
              className={`h-full rounded-full transition-all duration-1000 ${
                timePct > 50 ? 'bg-gradient-to-r from-emerald-400 to-cyan-400' : timePct > 25 ? 'bg-gradient-to-r from-amber-400 to-orange-500' : 'bg-rose-500'
              }`}
              style={{ width: `${timePct}%` }}
            />
          </div>
        </div>
      )}

      {/* Mini Team Power Bars */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {teams.map((t, i) => (
          <div key={t} className="bg-white/8 rounded-xl px-2.5 py-1.5 border border-white/10">
            <div className="flex justify-between text-[11px] font-bold">
              <span className="truncate">{t}</span>
              <span className="text-amber-300">{scores[i]}đ</span>
            </div>
            <div className="h-1.5 rounded-full bg-slate-900 mt-1 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${Math.max(4, (scores[i] / maxScore) * 100)}%`, backgroundColor: TEAM_COLORS[i % TEAM_COLORS.length] }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 7. MILLIONAIRE STUDIO SPOTLIGHT LADDER (NEW!)
// ---------------------------------------------------------------------------
export const MillionaireStudioStage: React.FC<{
  qIndex: number;
  ladder: number[];
}> = ({ qIndex, ladder }) => {
  return (
    <div className="rounded-3xl p-4 bg-gradient-to-b from-slate-950 via-blue-950 to-slate-950 text-white shadow-xl border border-amber-400/40 relative overflow-hidden space-y-2.5">
      {/* Studio Spotlights */}
      <div className="absolute -top-10 left-1/4 w-44 h-44 bg-sky-400/15 rounded-full blur-2xl pointer-events-none" />
      <div className="absolute -top-10 right-1/4 w-44 h-44 bg-amber-400/15 rounded-full blur-2xl pointer-events-none" />

      <div className="relative z-10 flex items-center justify-between text-xs font-black">
        <span className="text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
          <Sparkles className="w-4 h-4" /> Thang Điểm Triệu Phú (15 Mốc)
        </span>
        <span className="text-cyan-200">
          Mốc hiện tại: <strong className="text-amber-300">{ladder[Math.min(qIndex, ladder.length - 1)].toLocaleString('vi-VN')}đ</strong>
        </span>
      </div>

      <div className="relative z-10 grid grid-cols-5 sm:grid-cols-15 gap-1">
        {ladder.map((val, idx) => {
          const isCur = idx === qIndex;
          const isDone = idx < qIndex;
          const isSafe = idx === 4 || idx === 9 || idx === 14;
          const shortVal = val >= 1000000 ? '1M' : val >= 1000 ? `${val / 1000}K` : String(val);
          return (
            <div
              key={val}
              className={`py-1.5 px-1 rounded-lg text-center border text-[10px] font-black transition-all ${
                isCur
                  ? 'bg-amber-400 text-slate-950 border-white shadow-[0_0_12px_#fbbf24] scale-105'
                  : isDone
                    ? 'bg-emerald-600/70 text-white border-emerald-400/60'
                    : isSafe
                      ? 'bg-indigo-800/80 text-amber-300 border-amber-400/60'
                      : 'bg-white/5 text-slate-300 border-white/10'
              }`}
              title={`Câu ${idx + 1}: ${val.toLocaleString('vi-VN')} điểm`}
            >
              <div className="opacity-70 text-[9px]">{idx + 1}</div>
              <div>{shortVal}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 8. SHOOTER BATTLEFIELD (Zombie Garden Defense & Sky Carnival Balloons — NEW!)
// ---------------------------------------------------------------------------
export const ShooterBattleStage: React.FC<{
  gameId: string;
  lives: number;
  initialLives: number;
  streak: number;
  qTimeLeft: number;
  perQuestionTime: number;
  feedbackOk: boolean | null;
}> = ({ gameId, lives, initialLives, streak, qTimeLeft, perQuestionTime, feedbackOk }) => {
  const elapsedRatio = perQuestionTime > 0 ? Math.max(0, Math.min(1, 1 - qTimeLeft / perQuestionTime)) : 0.2;

  if (gameId === 'zombie') {
    // Zombie advances from right (86%) toward the defense fence (16%) as timer runs down
    const zombieLeftPct = Math.max(18, Math.min(86, 86 - elapsedRatio * 66));
    return (
      <div className="rounded-3xl overflow-hidden shadow-xl border border-emerald-500/40 bg-gradient-to-b from-slate-950 via-indigo-950 to-emerald-950 text-white">
        <div className="px-4 py-2 bg-slate-950/70 flex items-center justify-between text-xs font-black border-b border-white/10">
          <div className="flex items-center gap-1.5 text-rose-400">
            <Shield className="w-4 h-4 text-emerald-400" />
            <span>Hàng rào:</span>
            {Array.from({ length: initialLives }, (_, i) => (
              <Heart
                key={i}
                className={`w-4 h-4 transition-all ${i < lives ? 'fill-rose-500 text-rose-500' : 'text-slate-600'}`}
              />
            ))}
          </div>
          <span className="text-amber-300">Combo: {streak} • ⏱ {qTimeLeft}s</span>
        </div>

        <div className="relative h-36 sm:h-40 overflow-hidden select-none">
          {/* Moon & Night Sky */}
          <div className="absolute right-10 top-3 w-10 h-10 rounded-full bg-amber-100/90 shadow-[0_0_24px_#fef08a]" />
          {/* Dark Lawn */}
          <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-b from-emerald-800 to-green-950 tbs-turf-stripes border-t-2 border-emerald-500/50" />

          {/* Fortified Wooden Barricade on Left */}
          <svg viewBox="0 0 80 120" className="w-16 h-28 absolute left-3 bottom-2 z-20 drop-shadow-lg">
            <rect x="10" y="20" width="14" height="95" rx="3" fill="#92400e" stroke="#451a03" strokeWidth="2" />
            <rect x="30" y="14" width="14" height="101" rx="3" fill="#b45309" stroke="#451a03" strokeWidth="2" />
            <rect x="50" y="22" width="14" height="93" rx="3" fill="#92400e" stroke="#451a03" strokeWidth="2" />
            <rect x="4" y="42" width="66" height="10" rx="2" fill="#78350f" stroke="#451a03" strokeWidth="1.5" />
            <rect x="4" y="76" width="66" height="10" rx="2" fill="#78350f" stroke="#451a03" strokeWidth="1.5" />
          </svg>

          {/* Laser Beam on Correct Answer */}
          {feedbackOk === true && (
            <div className="absolute left-16 right-12 top-1/2 h-2.5 bg-gradient-to-r from-cyan-300 via-white to-emerald-400 rounded-full shadow-[0_0_20px_#22d3ee] z-30 animate-pulse" />
          )}

          {/* Advancing Zombie 3D Sprite (flipped to walk left toward barricade) */}
          <div
            className="absolute bottom-2 z-20 transition-all duration-1000 ease-linear"
            style={{
              left: `${zombieLeftPct}%`,
              transform: 'translateX(-50%)',
              opacity: feedbackOk === true ? 0.25 : 1,
            }}
          >
            <img
              src="/sprites/zombie.png"
              alt="Zombie"
              className="w-24 h-24 sm:w-28 sm:h-28 object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.6)] tbs-anim-zombie"
            />
          </div>
        </div>
      </div>
    );
  }

  // Sky Carnival Balloon Shooter (`bong-bay`)
  const balloonColors = [
    { letter: 'A', fill: '#ef4444', shine: '#fca5a5', delay: '0s' },
    { letter: 'B', fill: '#3b82f6', shine: '#93c5fd', delay: '0.4s' },
    { letter: 'C', fill: '#10b981', shine: '#6ee7b7', delay: '0.8s' },
    { letter: 'D', fill: '#f59e0b', shine: '#fde047', delay: '1.2s' },
  ];

  return (
    <div className="rounded-3xl overflow-hidden shadow-xl border border-sky-300/60 bg-gradient-to-b from-sky-400 via-sky-300 to-cyan-100 dark:from-sky-900 dark:via-indigo-900 dark:to-slate-900">
      <div className="px-4 py-2 bg-slate-950/35 text-white flex items-center justify-between text-xs font-black backdrop-blur-sm">
        <div className="flex items-center gap-1.5">
          <span>Bắn Bóng Bay:</span>
          {Array.from({ length: initialLives }, (_, i) => (
            <Heart key={i} className={`w-4 h-4 ${i < lives ? 'fill-rose-500 text-rose-500' : 'text-white/30'}`} />
          ))}
        </div>
        <span>Combo: {streak} • ⏱ {qTimeLeft}s</span>
      </div>

      <div className="relative h-36 sm:h-40 flex items-center justify-around px-6 overflow-hidden select-none">
        {/* Fluffy Clouds */}
        <div className="absolute left-8 top-4 w-20 h-7 rounded-full bg-white/60 blur-[1px]" />
        <div className="absolute right-12 top-6 w-24 h-8 rounded-full bg-white/50 blur-[1px]" />

        {balloonColors.map((b) => (
          <div
            key={b.letter}
            className="relative flex flex-col items-center tbs-anim-balloon"
            style={{ animationDelay: b.delay }}
          >
            <svg viewBox="0 0 64 90" className="w-16 h-24 sm:w-20 sm:h-28 drop-shadow-lg">
              <ellipse cx="32" cy="30" rx="22" ry="26" fill={b.fill} />
              <ellipse cx="24" cy="21" rx="6" ry="10" fill={b.shine} opacity="0.65" transform="rotate(-18 24 21)" />
              <path d="M29 56 L35 56 L32 61 Z" fill={b.fill} />
              <path d="M32 61 Q26 70 33 78 Q38 84 31 89" fill="none" stroke="#475569" strokeWidth="1.6" />
              <text x="32" y="36" textAnchor="middle" fill="#ffffff" fontSize="18" fontWeight="900" fontFamily="sans-serif">
                {b.letter}
              </text>
            </svg>
          </div>
        ))}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 9. TILES HIDDEN SCENIC MATH ARTWORK BACKDROP
// ---------------------------------------------------------------------------
export const TilesHiddenArtBackdrop: React.FC<{ keyword?: string }> = ({ keyword }) => (
  <svg viewBox="0 0 600 220" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
    <defs>
      <linearGradient id="tileSky" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#1e1b4b" />
        <stop offset="50%" stopColor="#312e81" />
        <stop offset="100%" stopColor="#0284c7" />
      </linearGradient>
      <radialGradient id="tileSun" cx="50%" cy="45%" r="45%">
        <stop offset="0%" stopColor="#fef08a" />
        <stop offset="50%" stopColor="#f59e0b" stopOpacity="0.6" />
        <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
      </radialGradient>
    </defs>
    <rect width="600" height="220" fill="url(#tileSky)" />
    <circle cx="300" cy="95" r="95" fill="url(#tileSun)" />
    {/* Mathematical geometric arcs & polyhedron accents */}
    <circle cx="300" cy="110" r="68" fill="none" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="6 4" opacity="0.7" />
    <polygon points="300,32 370,152 230,152" fill="none" stroke="#fde047" strokeWidth="2.5" opacity="0.85" />
    <path d="M0 175 Q150 115 300 155 T600 135 L600 220 L0 220 Z" fill="#0f172a" opacity="0.55" />
    <text x="300" y="122" textAnchor="middle" fill="#ffffff" fontSize="28" fontWeight="900" letterSpacing="4" fontFamily="sans-serif">
      {(keyword || 'TOÁN HỌC').toUpperCase()}
    </text>
    <text x="85" y="65" fill="#7dd3fc" fontSize="22" fontWeight="700" opacity="0.5">π</text>
    <text x="515" y="75" fill="#fde047" fontSize="22" fontWeight="700" opacity="0.5">∑ ∫</text>
    <text x="115" y="185" fill="#a5b4fc" fontSize="18" fontWeight="700" opacity="0.5">f(x)</text>
    <text x="480" y="185" fill="#6ee7b7" fontSize="18" fontWeight="700" opacity="0.5">Oxyz</text>
  </svg>
);

// ---------------------------------------------------------------------------
// 10. UPGRADED STUDIO WHEEL OF FORTUNE CANVAS RENDERER
// ---------------------------------------------------------------------------
export function drawStudioWheel(
  canvas: HTMLCanvasElement,
  segments: ReadonlyArray<{ label: string; color: string }>,
  wheelAngle: number
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;
  const cx = W / 2;
  const cy = H / 2;
  const outerR = Math.min(W, H) / 2 - 12;
  const innerR = outerR - 12;

  ctx.clearRect(0, 0, W, H);

  // Outer Drop Shadow + Metallic Gold Bezel
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.35)';
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  const rimGrad = ctx.createLinearGradient(0, 0, W, H);
  rimGrad.addColorStop(0, '#fef08a');
  rimGrad.addColorStop(0.5, '#f59e0b');
  rimGrad.addColorStop(1, '#b45309');
  ctx.fillStyle = rimGrad;
  ctx.fill();
  ctx.restore();

  // 16 Marquee Bulbs on Bezel
  for (let b = 0; b < 16; b++) {
    const ba = (b / 16) * Math.PI * 2 + wheelAngle * 0.2;
    const bx = cx + Math.cos(ba) * (outerR - 6);
    const by = cy + Math.sin(ba) * (outerR - 6);
    ctx.beginPath();
    ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = b % 2 === 0 ? '#ffffff' : '#fef08a';
    ctx.fill();
  }

  // Colored Wedges
  const n = segments.length;
  const slice = (Math.PI * 2) / n;
  segments.forEach((seg, i) => {
    const a0 = wheelAngle + i * slice;
    const a1 = a0 + slice;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, innerR, a0, a1);
    ctx.closePath();
    ctx.fillStyle = seg.color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a0 + slice / 2);
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 3;
    ctx.font = '800 12px "Be Vietnam Pro", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(seg.label, innerR - 14, 4);
    ctx.restore();
  });

  // Glossy Top-Left Radial Sheen
  const sheen = ctx.createRadialGradient(cx - innerR * 0.3, cy - innerR * 0.3, 10, cx, cy, innerR);
  sheen.addColorStop(0, 'rgba(255,255,255,0.28)');
  sheen.addColorStop(0.6, 'rgba(255,255,255,0.03)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.16)');
  ctx.beginPath();
  ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
  ctx.fillStyle = sheen;
  ctx.fill();

  // 3D Center Hub Medallion
  ctx.beginPath();
  ctx.arc(cx, cy, 22, 0, Math.PI * 2);
  const hubGrad = ctx.createRadialGradient(cx - 5, cy - 5, 3, cx, cy, 22);
  hubGrad.addColorStop(0, '#ffffff');
  hubGrad.addColorStop(0.6, '#fde047');
  hubGrad.addColorStop(1, '#d97706');
  ctx.fillStyle = hubGrad;
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#78350f';
  ctx.font = '900 11px "Be Vietnam Pro", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('QUAY', cx, cy + 4);

  // Ruby-Gold Right Pointer Arrow (aligned to angle 0 where winner is computed!)
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = 6;
  ctx.beginPath();
  ctx.moveTo(cx + innerR - 10, cy);
  ctx.lineTo(cx + outerR + 9, cy - 12);
  ctx.lineTo(cx + outerR + 9, cy + 12);
  ctx.closePath();
  ctx.fillStyle = '#dc2626';
  ctx.fill();
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
}
