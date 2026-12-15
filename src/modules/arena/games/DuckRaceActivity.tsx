import React, { useEffect, useRef, useState } from 'react';
import { Play, RotateCcw, Trophy, Sparkles } from 'lucide-react';
import confetti from 'canvas-confetti';
import { audioEngine } from '@core/audio-engine';

interface Racer {
  id: number;
  name: string;
  progress: number;
  status: string;
  finishedRank?: number;
}

const PACKS = [
  { id: 'duck', label: 'Vịt 3D', sprite: '/sprites/duck.png' },
  { id: 'car', label: 'Xe đua 3D', sprite: '/sprites/car.png' },
  { id: 'boat', label: 'Thuyền rồng 3D', sprite: '/sprites/boat.png' },
  { id: 'animals', label: 'Thú cưng', emojis: ['🦊', '🐼', '🦁', '🐸', '🐵', '🐰', '🐯', '🦄'] },
  { id: 'space', label: 'Vũ trụ', emojis: ['🚀', '🛸', '☄️', '🌟', '🛰️', '🪐', '👽', '🤖'] },
];

export const DuckRaceActivity: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [namesInput, setNamesInput] = useState('An\nBình\nChâu\nDũng\nHà\nKhánh\nLinh\nMinh');
  const [packId, setPackId] = useState('duck');
  const [winnerCount, setWinnerCount] = useState(1);
  const [racers, setRacers] = useState<Racer[]>([]);
  const [running, setRunning] = useState(false);
  const [winners, setWinners] = useState<Racer[]>([]);
  const timerRef = useRef<number | null>(null);

  const pack = PACKS.find((p) => p.id === packId) || PACKS[0];

  const startRace = () => {
    const names = namesInput
      .split(/[\n,]/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 40);
    if (names.length < 2) return;
    const init: Racer[] = names.map((name, i) => ({ id: i, name, progress: 0, status: '' }));
    setRacers(init);
    setWinners([]);
    setRunning(true);
    audioEngine.play('go');
  };

  useEffect(() => {
    if (!running) return;
    timerRef.current = window.setInterval(() => {
      setRacers((prev) => {
        const finishedSoFar = prev.filter((r) => r.finishedRank !== undefined).length;
        let nextRank = finishedSoFar + 1;

        const next = prev.map((r) => {
          if (r.finishedRank !== undefined) return r;
          const roll = Math.random();
          let step = 1.6 + Math.random() * 3.4;
          let status = '';
          if (roll > 0.94) {
            step = 7.5;
            status = '🚀 Tên lửa!';
          } else if (roll > 0.87) {
            step = 5.4;
            status = '⚡ Turbo';
          } else if (roll < 0.06) {
            step = -0.8;
            status = '🍌 Trượt vỏ chuối';
          } else if (roll < 0.13) {
            step = 0.2;
            status = '💤 Buồn ngủ';
          }
          const prog = Math.max(0, Math.min(100, r.progress + step));
          if (prog >= 100) {
            return { ...r, progress: 100, status: '🏁 Về đích!', finishedRank: nextRank++ };
          }
          return { ...r, progress: prog, status };
        });

        const done = next.filter((r) => r.finishedRank !== undefined).sort((a, b) => (a.finishedRank ?? 99) - (b.finishedRank ?? 99));
        if (done.length >= Math.min(winnerCount, next.length)) {
          setRunning(false);
          setWinners(done.slice(0, winnerCount));
          audioEngine.play('win');
          confetti({ particleCount: 110, spread: 75, origin: { y: 0.65 } });
        }
        return next;
      });
    }, 110);

    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [running, winnerCount]);

  return (
    <div className="tbs-glass rounded-3xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-black flex items-center gap-2">
            🦆 Đua Vịt Gọi Tên Lớp Học (Tối đa 40 học sinh)
          </h2>
          <p className="text-xs text-slate-500">Hoạt động gọi tên kiểm tra bài cũ siêu vui có sự kiện đường đua ngẫu nhiên!</p>
        </div>
        <button type="button" onClick={onBack} className="px-3 py-1.5 rounded-xl text-xs font-bold border">
          ← Về Sảnh KhoGame
        </button>
      </div>

      {racers.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-2 text-xs">
            <label className="font-bold block">Danh sách học sinh (dán từ Excel, mỗi dòng 1 tên):</label>
            <textarea
              rows={9}
              value={namesInput}
              onChange={(e) => setNamesInput(e.target.value)}
              className="w-full p-3 rounded-2xl border dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            />
          </div>
          <div className="space-y-4 text-xs">
            <div>
              <label className="font-bold block mb-2">Chọn bộ nhân vật đua:</label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {PACKS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPackId(p.id)}
                    className={`p-3 rounded-xl border font-bold flex items-center gap-2 ${
                      packId === p.id ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-200' : 'dark:border-slate-700'
                    }`}
                  >
                    {'sprite' in p ? (
                      <img src={p.sprite} alt={p.label} className="w-7 h-7 object-contain" />
                    ) : (
                      <span className="text-lg">{p.emojis?.[0]}</span>
                    )}
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="font-bold block mb-1">Số học sinh được chọn về đích: {winnerCount}</label>
              <input type="range" min={1} max={5} value={winnerCount} onChange={(e) => setWinnerCount(Number(e.target.value))} className="w-full accent-indigo-600" />
            </div>
            <button type="button" onClick={startRace} className="w-full py-3 rounded-2xl text-sm font-extrabold tbs-btn-primary flex items-center justify-center gap-2">
              <Play className="w-4 h-4" /> Xuất Phát Đường Đua!
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {winners.length > 0 && (
            <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border-2 border-amber-400 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Trophy className="w-8 h-8 text-amber-500" />
                <div>
                  <div className="text-xs font-bold text-amber-700 dark:text-amber-300 uppercase">Chúc mừng người được gọi tên!</div>
                  <div className="text-lg font-black">{winners.map((w, i) => `#${i + 1} ${w.name}`).join(' • ')}</div>
                </div>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={startRace} className="px-4 py-2 rounded-xl text-xs font-bold tbs-btn-primary flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" /> Đua lại
                </button>
                <button type="button" onClick={() => setRacers([])} className="px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1">
                  <RotateCcw className="w-3.5 h-3.5" /> Sửa danh sách
                </button>
              </div>
            </div>
          )}

          {/* Upgraded Themed Race Track */}
          <div
            className={`space-y-2 p-4 rounded-3xl border shadow-xl ${
              packId === 'car'
                ? 'bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 border-red-500/40 text-white'
                : packId === 'space'
                  ? 'bg-gradient-to-b from-slate-950 via-indigo-950 to-violet-950 border-indigo-400/40 text-white'
                  : packId === 'boat'
                    ? 'bg-gradient-to-b from-teal-700 via-emerald-700 to-cyan-900 border-amber-400/50 text-white'
                    : 'bg-gradient-to-b from-sky-500 via-cyan-600 to-blue-700 border-sky-300/60 text-white'
            }`}
          >
            {racers.map((r, idx) => (
              <div
                key={r.id}
                className={`relative h-12 rounded-2xl overflow-hidden flex items-center pl-3 pr-7 border ${
                  packId === 'car'
                    ? 'bg-slate-950/75 border-slate-700'
                    : packId === 'space'
                      ? 'bg-indigo-950/60 border-indigo-500/30'
                      : 'bg-sky-950/20 border-white/25 tbs-water-waves'
                }`}
              >
                <div className="absolute left-28 right-7 top-1/2 -translate-y-1/2 border-t border-dashed border-white/30 pointer-events-none" />
                <span className="text-xs font-black z-10 w-24 truncate drop-shadow-sm">
                  {idx + 1}. {r.name}
                </span>
                <div className="flex-1 relative h-full">
                  <div
                    className={`absolute top-1/2 transition-all duration-100 flex items-center gap-1 ${
                      packId === 'duck' || packId === 'boat' ? 'tbs-anim-water-bob' : '-translate-y-1/2'
                    }`}
                    style={{ left: `calc(${r.progress}% - ${r.progress > 15 ? 40 : 6}px)` }}
                  >
                    {'sprite' in pack ? (
                      <img
                        src={pack.sprite}
                        alt=""
                        className="w-10 h-10 object-contain drop-shadow-[0_3px_5px_rgba(0,0,0,0.45)]"
                        style={{ filter: idx === 0 ? undefined : `hue-rotate(${(idx * 47) % 360}deg)` }}
                      />
                    ) : (
                      <span className="text-2xl drop-shadow">{pack.emojis?.[idx % (pack.emojis?.length || 1)]}</span>
                    )}
                    {r.status && <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-slate-950/85 text-amber-300 border border-white/20 whitespace-nowrap shadow">{r.status}</span>}
                  </div>
                </div>
                <div className="absolute right-0 top-0 bottom-0 w-5 tbs-checkered-finish opacity-90 border-l-2 border-amber-400" />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
