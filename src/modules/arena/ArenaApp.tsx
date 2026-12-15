import React, { lazy, Suspense, useState } from 'react';
import { Gamepad2, Box, Sparkles } from 'lucide-react';
import { KhoGamePage } from './games/KhoGamePage';

const MathForge3DApp = lazy(() =>
  import('./mathforge3d/MathForge3DApp').then((m) => ({ default: m.MathForge3DApp }))
);

type ArenaTab = 'games' | 'mathforge3d';

function getInitialArenaTab(): ArenaTab {
  try {
    const p = new URLSearchParams(window.location.search);
    if (p.get('mode') === '3d') return 'mathforge3d';
  } catch {
    // ignore
  }
  return 'games';
}

export const ArenaApp: React.FC = () => {
  const [tab, setTab] = useState<ArenaTab>(getInitialArenaTab);

  const switchTab = (next: ArenaTab) => {
    setTab(next);
    try {
      const url = new URL(window.location.href);
      if (next === 'mathforge3d') url.searchParams.set('mode', '3d');
      else url.searchParams.delete('mode');
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore
    }
  };

  return (
    <div className="max-w-[1560px] mx-auto px-3 sm:px-5 py-4 space-y-4">
      {/* Arena Mode Switcher: 14 Classroom Games + Live PIN vs MathForge 3D */}
      <div className="tbs-glass rounded-2xl p-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => switchTab('games')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold transition ${
              tab === 'games' ? 'tbs-btn-primary shadow' : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <Gamepad2 className="w-4 h-4" /> 14 Gameshow Lớp Học, Đua Vịt &amp; Live PIN/QR
          </button>
          <button
            type="button"
            onClick={() => switchTab('mathforge3d')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold transition ${
              tab === 'mathforge3d'
                ? 'bg-gradient-to-r from-cyan-600 to-teal-600 text-white shadow'
                : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <Box className="w-4 h-4" /> Game 3D (MathForge 3D) — Thu Thập Mảnh Ghép &amp; Tháp 42 Tầng (6–12)
          </button>
        </div>
        <div className="hidden lg:flex items-center gap-1.5 text-[11px] font-bold text-slate-500 px-2">
          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
          98 Bộ Đề 6–12 · RTDB Live PIN/QR · Lắp Ráp 7 Siêu Xe 3D · 42 Tầng
        </div>
      </div>

      {tab === 'games' ? (
        <KhoGamePage />
      ) : (
        <Suspense
          fallback={
            <div className="tbs-glass rounded-3xl p-12 text-center space-y-2">
              <div className="text-sm font-black animate-pulse text-cyan-600">
                🚀 Đang khởi động Xưởng 3D WebGL (Three.js + React Three Fiber)...
              </div>
            </div>
          }
        >
          <MathForge3DApp />
        </Suspense>
      )}
    </div>
  );
};
