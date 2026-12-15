import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  MonitorPlay,
  Dices,
  PenTool,
  Maximize2,
  Minimize2,
  Timer,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  Plus,
  Trash2,
  RotateCcw,
  Sparkles,
  CheckCircle2,
  XCircle,
  Split,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Trophy,
  X,
  Award,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { MathContent, QuestionImageView } from '@/components/MathContent';
import { InteractivePlotView, InteractiveSolidView } from '@/components/InteractiveFigure';
import { resolveCorrectOptionIndex } from '@core/grading-engine';
import { stripOptionPrefix } from '@math/math-renderer';
import { audioEngine, type SpinSoundStyle } from '@core/audio-engine';
import { useWorkspaceStore } from '@/stores/workspace-store';
import type { TBSExamPackage, TBSQuestion } from '@core/types';

interface TeamEntry {
  id: string;
  name: string;
  score: number;
  color: string;
  bgSoft: string;
}

const DEFAULT_TEAM_PALETTE = [
  { color: '#2563eb', bgSoft: 'from-blue-50 to-sky-50 dark:from-blue-950/50 dark:to-sky-950/40' },
  { color: '#dc2626', bgSoft: 'from-rose-50 to-red-50 dark:from-rose-950/50 dark:to-red-950/40' },
  { color: '#059669', bgSoft: 'from-emerald-50 to-teal-50 dark:from-emerald-950/50 dark:to-teal-950/40' },
  { color: '#d97706', bgSoft: 'from-amber-50 to-yellow-50 dark:from-amber-950/50 dark:to-yellow-950/40' },
  { color: '#7c3aed', bgSoft: 'from-violet-50 to-purple-50 dark:from-violet-950/50 dark:to-purple-950/40' },
  { color: '#db2777', bgSoft: 'from-pink-50 to-fuchsia-50 dark:from-pink-950/50 dark:to-fuchsia-950/40' },
];

const INITIAL_TEAMS: TeamEntry[] = [
  { id: 't1', name: 'Đội 1 (Xanh)', score: 0, ...DEFAULT_TEAM_PALETTE[0] },
  { id: 't2', name: 'Đội 2 (Đỏ)', score: 0, ...DEFAULT_TEAM_PALETTE[1] },
  { id: 't3', name: 'Đội 3 (Lục)', score: 0, ...DEFAULT_TEAM_PALETTE[2] },
  { id: 't4', name: 'Đội 4 (Vàng)', score: 0, ...DEFAULT_TEAM_PALETTE[3] },
];

const SOUND_STYLES: Array<{ id: SpinSoundStyle; label: string; desc: string }> = [
  { id: 'drumroll', label: '🥁 Trống dồn kịch tính', desc: 'Nhịp trống dồn dập + hợp âm bùng nổ' },
  { id: 'wheel', label: '🎡 Vòng quay cơ học', desc: 'Tiếng chốt gỗ cạch-cạch tăng cao độ' },
  { id: 'gameshow', label: '⚡ Game Show TV', desc: 'Nhạc điện tử ngũ cung + fanfare TV' },
  { id: 'mute', label: '🔇 Tắt tiếng quay', desc: 'Chỉ chạy hiệu ứng ánh sáng & vòng quay' },
];

const DURATION_OPTIONS = [
  { ms: 2200, label: 'Nhanh (2.2s)' },
  { ms: 3600, label: 'Chuẩn hồi hộp (3.6s)' },
  { ms: 5400, label: 'Siêu kịch tính (5.4s)' },
];

type FontPreset = 'md' | 'lg' | 'xl';

interface TeacherPresentationTabProps {
  exam: TBSExamPackage;
}

export const TeacherPresentationTab: React.FC<TeacherPresentationTabProps> = ({ exam }) => {
  const { setWhiteboardOverlayOpen, toast } = useWorkspaceStore();

  const allQuestions: TBSQuestion[] = useMemo(
    () => [...(exam.round1 || []), ...(exam.round2 || []), ...(exam.round3 || [])],
    [exam]
  );

  const presBoxRef = useRef<HTMLDivElement | null>(null);
  const wheelCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const spinRafRef = useRef<number | null>(null);

  const [presIdx, setPresIdx] = useState(0);
  const [presShowAns, setPresShowAns] = useState(false);
  const [presFullscreen, setPresFullscreen] = useState(false);
  const [fontPreset, setFontPreset] = useState<FontPreset>('lg');

  // Interactive slide state (per-question reveal & 50:50)
  const [pickedOptionIdx, setPickedOptionIdx] = useState<number | null>(null);
  const [wrongOptionIdxs, setWrongOptionIdxs] = useState<number[]>([]);
  const [eliminated5050, setEliminated5050] = useState<number[]>([]);
  const [revealedTF, setRevealedTF] = useState<Record<number, boolean>>({});

  // Slide Countdown Timer
  const [timerSec, setTimerSec] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);

  // Teams & Suspense Roulette Settings
  const [teams, setTeams] = useState<TeamEntry[]>(INITIAL_TEAMS);
  const [pickedTeamId, setPickedTeamId] = useState<string | null>(null);
  const [spotlightTeamIdx, setSpotlightTeamIdx] = useState<number | null>(null);
  const [isSpinning, setIsSpinning] = useState(false);
  const [wheelModalOpen, setWheelModalOpen] = useState(false);
  const [wheelAngle, setWheelAngle] = useState(0);
  const [winnerBanner, setWinnerBanner] = useState<TeamEntry | null>(null);

  // Customizable Spin & Sound Options (persisted in localStorage)
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [spinSound, setSpinSound] = useState<SpinSoundStyle>(
    () => (localStorage.getItem('tbs_pres_spin_sound') as SpinSoundStyle) || 'drumroll'
  );
  const [spinVolume, setSpinVolume] = useState<number>(() => {
    const v = parseFloat(localStorage.getItem('tbs_pres_spin_vol') || '0.85');
    return isNaN(v) ? 0.85 : v;
  });
  const [spinDurationMs, setSpinDurationMs] = useState<number>(() => {
    const v = parseInt(localStorage.getItem('tbs_pres_spin_ms') || '3600', 10);
    return isNaN(v) ? 3600 : v;
  });
  const [showBigWheel, setShowBigWheel] = useState(true);
  const [noRepeatTeam, setNoRepeatTeam] = useState(true);

  const curQ = allQuestions[Math.min(presIdx, Math.max(0, allQuestions.length - 1))];
  const pickedTeam = teams.find((t) => t.id === pickedTeamId) || null;
  const correctIdx = curQ && curQ.type === 'MC' ? resolveCorrectOptionIndex(curQ) : -1;

  // Reset per-question interactive state on slide change
  useEffect(() => {
    setPresShowAns(false);
    setPickedOptionIdx(null);
    setWrongOptionIdxs([]);
    setEliminated5050([]);
    setRevealedTF({});
  }, [presIdx, exam.meta.code]);

  // Persist spin settings
  useEffect(() => {
    try {
      localStorage.setItem('tbs_pres_spin_sound', spinSound);
      localStorage.setItem('tbs_pres_spin_vol', String(spinVolume));
      localStorage.setItem('tbs_pres_spin_ms', String(spinDurationMs));
    } catch {}
  }, [spinSound, spinVolume, spinDurationMs]);

  // Countdown tick
  useEffect(() => {
    if (!timerRunning || timerSec <= 0) return;
    const id = window.setInterval(() => {
      setTimerSec((s) => {
        if (s <= 1) {
          setTimerRunning(false);
          audioEngine.play('bell');
          return 0;
        }
        if (s <= 6) audioEngine.play('tick');
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, timerSec]);

  // Cleanup animation frame
  useEffect(() => {
    return () => {
      if (spinRafRef.current !== null) window.cancelAnimationFrame(spinRafRef.current);
    };
  }, []);

  // Draw dazzling Canvas Roulette Wheel whenever angle/teams/modal open changes
  const drawWheel = useCallback(
    (angle: number, activeIdx: number | null) => {
      const canvas = wheelCanvasRef.current;
      if (!canvas || teams.length === 0) return;
      const dpr = window.devicePixelRatio || 1;
      const size = 340;
      if (canvas.width !== size * dpr) {
        canvas.width = size * dpr;
        canvas.height = size * dpr;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      const cx = size / 2;
      const cy = size / 2;
      const outerR = size / 2 - 14;
      const slice = (Math.PI * 2) / teams.length;

      // Outer luminous bezel ring with festive bulbs
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, outerR + 9, 0, Math.PI * 2);
      ctx.fillStyle = '#0f172a';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#f59e0b';
      ctx.stroke();

      const bulbCount = 24;
      for (let b = 0; b < bulbCount; b++) {
        const ba = (b / bulbCount) * Math.PI * 2;
        const bx = cx + (outerR + 4.5) * Math.cos(ba);
        const by = cy + (outerR + 4.5) * Math.sin(ba);
        ctx.beginPath();
        ctx.arc(bx, by, 2.4, 0, Math.PI * 2);
        ctx.fillStyle = (b + Math.floor(angle * 4)) % 2 === 0 ? '#fde047' : '#ffffff';
        ctx.fill();
      }
      ctx.restore();

      // Team wedges
      teams.forEach((team, i) => {
        const a0 = angle + i * slice;
        const a1 = a0 + slice;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, outerR - 2, a0, a1);
        ctx.closePath();
        ctx.fillStyle = team.color;
        ctx.fill();

        if (activeIdx === i) {
          ctx.fillStyle = 'rgba(255,255,255,0.22)';
          ctx.fill();
        }
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Team name text radially aligned
        ctx.translate(cx, cy);
        ctx.rotate(a0 + slice / 2);
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 15px "Be Vietnam Pro", sans-serif';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0,0,0,0.45)';
        ctx.shadowBlur = 4;
        const label = team.name.length > 14 ? `${team.name.slice(0, 13)}…` : team.name;
        ctx.fillText(label, outerR - 22, 0);
        ctx.restore();
      });

      // Center cap
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, 26, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(15,23,42,0.35)';
      ctx.shadowBlur = 10;
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#4f46e5';
      ctx.stroke();
      ctx.fillStyle = '#4f46e5';
      ctx.font = '900 13px "Be Vietnam Pro", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('TBS', cx, cy + 0.5);
      ctx.restore();

      // Top pointer arrow (12 o'clock = -PI/2)
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx, 24);
      ctx.lineTo(cx - 13, 3);
      ctx.lineTo(cx + 13, 3);
      ctx.closePath();
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#991b1b';
      ctx.lineWidth = 2.5;
      ctx.shadowColor = 'rgba(250,204,21,0.8)';
      ctx.shadowBlur = 10;
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    },
    [teams]
  );

  useEffect(() => {
    if (wheelModalOpen) {
      drawWheel(wheelAngle, spotlightTeamIdx);
    }
  }, [wheelModalOpen, wheelAngle, spotlightTeamIdx, drawWheel]);

  const getTeamIndexAtTopPointer = useCallback(
    (angle: number, count: number): number => {
      if (count <= 0) return 0;
      const slice = (Math.PI * 2) / count;
      // Top pointer is at -PI/2 in canvas coordinates
      const rel = (((-Math.PI / 2 - angle) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      return Math.floor(rel / slice) % count;
    },
    []
  );

  const startSuspenseSpin = () => {
    if (isSpinning || teams.length < 2) return;
    if (spinRafRef.current !== null) window.cancelAnimationFrame(spinRafRef.current);

    setWinnerBanner(null);
    setIsSpinning(true);
    if (showBigWheel) setWheelModalOpen(true);

    // Choose target team cleanly (respecting noRepeatTeam if enabled)
    let candidateIdxs = teams.map((_, idx) => idx);
    if (noRepeatTeam && pickedTeamId && teams.length > 1) {
      const filtered = candidateIdxs.filter((idx) => teams[idx].id !== pickedTeamId);
      if (filtered.length > 0) candidateIdxs = filtered;
    }
    const targetIdx = candidateIdxs[Math.floor(Math.random() * candidateIdxs.length)];

    const slice = (Math.PI * 2) / teams.length;
    // Desired final angle so that targetIdx sits cleanly under -PI/2 (with slight natural jitter inside wedge)
    const jitter = (Math.random() - 0.5) * slice * 0.55;
    const baseFinal = -Math.PI / 2 - (targetIdx + 0.5) * slice + jitter;
    const startAngle = wheelAngle;
    const fullSpins = Math.max(5, Math.round(spinDurationMs / 620));
    // Ensure positive forward rotation
    const normalizedDelta = (((baseFinal - startAngle) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const totalRotation = fullSpins * Math.PI * 2 + normalizedDelta;

    const startTime = performance.now();
    let lastWedgeIdx = getTeamIndexAtTopPointer(startAngle, teams.length);

    const frame = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / spinDurationMs);
      // Dramatic suspense easing (fast start, long nail-biting slow finish!)
      const eased = 1 - Math.pow(1 - t, 3.6);
      const currentAngle = startAngle + totalRotation * eased;
      const curIdx = getTeamIndexAtTopPointer(currentAngle, teams.length);

      setWheelAngle(currentAngle);
      setSpotlightTeamIdx(curIdx);

      if (curIdx !== lastWedgeIdx) {
        lastWedgeIdx = curIdx;
        audioEngine.playSpinTick(spinSound, t, spinVolume);
      }

      if (t < 1) {
        spinRafRef.current = window.requestAnimationFrame(frame);
      } else {
        spinRafRef.current = null;
        const winIdx = getTeamIndexAtTopPointer(currentAngle, teams.length);
        const winner = teams[winIdx];
        setIsSpinning(false);
        setSpotlightTeamIdx(winIdx);
        setPickedTeamId(winner.id);
        setWinnerBanner(winner);
        audioEngine.playSpinWinner(spinSound, spinVolume);
        confetti({ particleCount: 70, spread: 65, origin: { x: 0.25, y: 0.6 } });
        confetti({ particleCount: 70, spread: 65, origin: { x: 0.75, y: 0.6 } });
        toast(`🎯 Đến lượt ${winner.name} trả lời!`, 'success');
      }
    };

    spinRafRef.current = window.requestAnimationFrame(frame);
  };

  const awardPoints = (teamId: string, delta: number) => {
    setTeams((prev) =>
      prev.map((t) => (t.id === teamId ? { ...t, score: Math.max(0, t.score + delta) } : t))
    );
    if (delta > 0) {
      audioEngine.play('correct');
      confetti({ particleCount: 40, spread: 50, origin: { y: 0.7 } });
    } else {
      audioEngine.play('wrong');
    }
  };

  const handleClickMCOption = (optIdx: number) => {
    if (!curQ || eliminated5050.includes(optIdx)) return;
    if (optIdx === correctIdx) {
      setPickedOptionIdx(optIdx);
      setPresShowAns(true);
      audioEngine.play('win');
      confetti({ particleCount: 85, spread: 70, origin: { y: 0.65 } });
    } else {
      if (!wrongOptionIdxs.includes(optIdx)) {
        setWrongOptionIdxs((prev) => [...prev, optIdx]);
      }
      audioEngine.play('wrong');
    }
  };

  const handleUse5050 = () => {
    if (!curQ || curQ.type !== 'MC' || correctIdx < 0 || eliminated5050.length > 0) return;
    const wrongChoices = [0, 1, 2, 3].filter((i) => i !== correctIdx).sort(() => Math.random() - 0.5).slice(0, 2);
    setEliminated5050(wrongChoices);
    audioEngine.play('powerup');
    toast('Đã loại bỏ 2 phương án sai (50:50)!', 'info');
  };

  const qTextSizeClass =
    fontPreset === 'xl'
      ? 'text-2xl sm:text-[28px] leading-relaxed'
      : fontPreset === 'lg'
        ? 'text-xl sm:text-2xl leading-relaxed'
        : 'text-base sm:text-lg leading-relaxed';

  const optTextSizeClass =
    fontPreset === 'xl'
      ? 'text-xl sm:text-2xl'
      : fontPreset === 'lg'
        ? 'text-base sm:text-xl'
        : 'text-sm sm:text-base';

  return (
    <div
      ref={presBoxRef}
      className={`tbs-glass rounded-3xl p-5 sm:p-6 space-y-5 ${
        presFullscreen ? 'bg-slate-50 dark:bg-slate-950 overflow-y-auto p-6 sm:p-8' : ''
      }`}
    >
      {/* Top Projector Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center shadow-lg shadow-indigo-500/25">
            <MonitorPlay className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white leading-tight">
              Trình Chiếu Giảng Bài & Thi Đấu Đội Nhóm
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {exam.meta.title} • {allQuestions.length} câu hỏi
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Timer pill */}
          {timerSec > 0 && (
            <button
              type="button"
              onClick={() => setTimerRunning((r) => !r)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono font-black text-white shadow ${
                timerSec <= 10 ? 'bg-rose-600 animate-pulse' : 'bg-indigo-600'
              }`}
              title="Bấm để tạm dừng / tiếp tục"
            >
              <Timer className="w-3.5 h-3.5" />
              {Math.floor(timerSec / 60)}:{String(timerSec % 60).padStart(2, '0')}
            </button>
          )}
          <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden text-xs font-bold">
            {[30, 60].map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => {
                  setTimerSec(sec);
                  setTimerRunning(true);
                }}
                className="px-2.5 py-1.5 hover:bg-rose-50 dark:hover:bg-rose-950 text-rose-600 dark:text-rose-400 border-r last:border-r-0 border-slate-200 dark:border-slate-700"
                title={`Đếm ngược ${sec} giây`}
              >
                ⏱ {sec}s
              </button>
            ))}
          </div>

          {/* Suspense Team Spin Button + Customizer */}
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              disabled={isSpinning}
              onClick={startSuspenseSpin}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold bg-gradient-to-r from-violet-600 via-fuchsia-600 to-pink-600 hover:brightness-110 text-white shadow-lg shadow-fuchsia-500/30 disabled:opacity-60 transition"
            >
              <Dices className={`w-4 h-4 ${isSpinning ? 'animate-spin' : ''}`} />
              {isSpinning ? 'Đang quay hồi hộp...' : 'Quay Đội Hồi Hộp'}
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              title="Tùy chỉnh âm thanh quay, tốc độ & danh sách đội"
              className="p-2 rounded-xl bg-violet-100 dark:bg-violet-950 text-violet-700 dark:text-violet-200 hover:bg-violet-200 dark:hover:bg-violet-900 border border-violet-200 dark:border-violet-800"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
          </div>

          {/* Projector Font Size Switcher */}
          <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden text-xs font-bold">
            {(['md', 'lg', 'xl'] as FontPreset[]).map((p, idx) => (
              <button
                key={p}
                type="button"
                onClick={() => setFontPreset(p)}
                title={`Cỡ chữ trình chiếu: ${p === 'md' ? 'Vừa' : p === 'lg' ? 'Lớn' : 'Siêu lớn máy chiếu'}`}
                className={`px-2 py-1.5 transition ${
                  fontPreset === p ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {idx === 0 ? 'A' : idx === 1 ? 'A+' : 'A++'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setWhiteboardOverlayOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold tbs-btn-gold"
          >
            <PenTool className="w-3.5 h-3.5" /> Bảng Trắng
          </button>

          {curQ?.type === 'MC' && (
            <button
              type="button"
              disabled={eliminated5050.length > 0 || presShowAns}
              onClick={handleUse5050}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-extrabold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200 hover:bg-amber-200 disabled:opacity-40"
              title="Loại 2 phương án sai"
            >
              <Split className="w-3.5 h-3.5" /> 50:50
            </button>
          )}

          <button
            type="button"
            onClick={() => setPresShowAns((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-extrabold tbs-btn-primary"
          >
            {presShowAns ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            {presShowAns ? 'Ẩn Đáp án' : 'Hiện Đáp án'}
          </button>

          <button
            type="button"
            onClick={async () => {
              try {
                if (!document.fullscreenElement && presBoxRef.current) {
                  await presBoxRef.current.requestFullscreen();
                  setPresFullscreen(true);
                } else if (document.fullscreenElement) {
                  await document.exitFullscreen();
                  setPresFullscreen(false);
                }
              } catch {}
            }}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800"
            title="Toàn màn hình máy chiếu"
          >
            {presFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Live Team Scoreboard with Animated Spotlight */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-4 gap-3">
        {teams.map((t, i) => {
          const isSpotlight = spotlightTeamIdx === i && isSpinning;
          const isSelected = pickedTeamId === t.id && !isSpinning;
          return (
            <div
              key={t.id}
              onClick={() => {
                if (!isSpinning) {
                  setPickedTeamId(t.id);
                  setSpotlightTeamIdx(i);
                }
              }}
              className={`cursor-pointer p-3.5 rounded-2xl border-2 bg-gradient-to-br ${t.bgSoft} flex items-center justify-between transition-all duration-150 ${
                isSpotlight
                  ? 'scale-[1.05] ring-4 ring-amber-400 shadow-2xl shadow-amber-400/40'
                  : isSelected
                    ? 'scale-[1.02] ring-4 ring-indigo-400/70 shadow-xl'
                    : 'hover:scale-[1.01] shadow-sm'
              }`}
              style={{ borderColor: t.color }}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: t.color }} />
                  <div className="text-xs sm:text-sm font-extrabold truncate" style={{ color: t.color }}>
                    {t.name}
                  </div>
                </div>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white leading-none">
                    {t.score}
                  </span>
                  {isSelected && (
                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-400 text-slate-900 shadow-sm">
                      Đang lượt
                    </span>
                  )}
                </div>
              </div>
              <div className="flex flex-col gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={() => awardPoints(t.id, 10)}
                  className="px-2.5 py-0.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold shadow-sm"
                >
                  +10
                </button>
                <button
                  type="button"
                  onClick={() => awardPoints(t.id, -5)}
                  className="px-2.5 py-0.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold shadow-sm"
                >
                  -5
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Vibrant Projector Question & Answer Card */}
      {!curQ ? (
        <div className="p-12 text-center rounded-3xl border-2 border-dashed border-slate-300 dark:border-slate-700 text-slate-400 text-sm font-semibold">
          Đề thi hiện tại chưa có câu hỏi nào để trình chiếu. Hãy thêm câu hỏi ở các tab Phần I / II / III hoặc nạp đề từ Kho Đề Lưu Cloud.
        </div>
      ) : (
        <div className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-white via-indigo-50/30 to-sky-50/40 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/30 border-2 border-indigo-200/80 dark:border-indigo-800/70 shadow-2xl">
          {/* Colorful Top Accent Ribbon */}
          <div className="h-2 w-full bg-gradient-to-r from-indigo-600 via-sky-500 to-emerald-400" />

          <div className="p-5 sm:p-8 space-y-6">
            {/* Slide Meta Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-indigo-100 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs sm:text-sm font-black bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-md shadow-indigo-500/25">
                  <Sparkles className="w-3.5 h-3.5" />
                  CÂU {presIdx + 1} / {allQuestions.length}
                </span>
                <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200">
                  {curQ.type === 'MC' ? 'Trắc nghiệm 4 phương án' : curQ.type === 'TF' ? 'Đúng / Sai (4 mệnh đề)' : 'Trả lời ngắn'}
                </span>
                {curQ.level && (
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200">
                    {curQ.level}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                {pickedTeam && (
                  <span
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold text-white shadow-sm"
                    style={{ backgroundColor: pickedTeam.color }}
                  >
                    🎯 Lượt: {pickedTeam.name}
                  </span>
                )}
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wide hidden sm:inline">
                  {exam.meta.title}
                </span>
              </div>
            </div>

            {/* Question Stem */}
            <div className={`${qTextSizeClass} font-semibold text-slate-900 dark:text-white tracking-normal`}>
              <MathContent content={curQ.text} />
            </div>

            {curQ.image && <QuestionImageView image={curQ.image} />}
            {curQ.plot && <InteractivePlotView config={curQ.plot} height={340} />}
            {curQ.solid && <InteractiveSolidView config={curQ.solid} height={340} />}

            {/* 4 DISTINCT 3D PASTEL OPTION CARDS (MC) */}
            {curQ.type === 'MC' && curQ.options && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                {curQ.options.map((rawOpt, oi) => {
                  const cleanOpt = stripOptionPrefix(rawOpt);
                  const isEliminated = eliminated5050.includes(oi);
                  const isCorrectOpt = oi === correctIdx;
                  const isWrongPicked = wrongOptionIdxs.includes(oi);
                  const isRevealedCorrect = (presShowAns || pickedOptionIdx === oi) && isCorrectOpt;

                  return (
                    <button
                      key={oi}
                      type="button"
                      disabled={isEliminated}
                      onClick={() => handleClickMCOption(oi)}
                      className={`tbs-opt-card tbs-opt-${oi % 4} rounded-2xl p-4 sm:p-5 text-left flex items-center gap-4 ${
                        isEliminated
                          ? 'opacity-25 line-through cursor-not-allowed'
                          : isRevealedCorrect
                            ? 'ring-4 ring-emerald-500 scale-[1.015] shadow-2xl shadow-emerald-500/25'
                            : isWrongPicked
                              ? 'opacity-55 ring-2 ring-rose-500'
                              : 'cursor-pointer'
                      }`}
                    >
                      <span className="tbs-opt-key w-11 h-11 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center font-black text-lg sm:text-xl shrink-0">
                        {['A', 'B', 'C', 'D'][oi]}
                      </span>
                      <div className={`${optTextSizeClass} font-bold text-slate-900 dark:text-white flex-1 min-w-0 leading-snug`}>
                        <MathContent content={cleanOpt} inline />
                      </div>
                      {isRevealedCorrect && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-600 text-white text-xs font-extrabold shrink-0 shadow">
                          <CheckCircle2 className="w-4 h-4" /> Đúng
                        </span>
                      )}
                      {isWrongPicked && !isRevealedCorrect && (
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-rose-600 text-white text-xs font-extrabold shrink-0">
                          <XCircle className="w-4 h-4" /> Sai
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* TRUE / FALSE 4 COLORFUL INTERACTIVE STATEMENT CARDS */}
            {curQ.type === 'TF' && curQ.statements && (
              <div className="grid grid-cols-1 gap-3 pt-1">
                {curQ.statements.map((st, si) => {
                  const shown = presShowAns || revealedTF[si];
                  return (
                    <button
                      key={si}
                      type="button"
                      onClick={() => {
                        setRevealedTF((prev) => ({ ...prev, [si]: !prev[si] }));
                        audioEngine.play('pop');
                      }}
                      className={`tbs-opt-card tbs-opt-${si % 4} rounded-2xl p-4 text-left flex items-center justify-between gap-4`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span className="tbs-opt-key w-10 h-10 rounded-xl flex items-center justify-center font-black text-base shrink-0 uppercase">
                          {['a', 'b', 'c', 'd'][si]}
                        </span>
                        <div className={`${optTextSizeClass} font-bold text-slate-900 dark:text-white leading-snug`}>
                          <MathContent content={st.text} inline />
                        </div>
                      </div>
                      {shown ? (
                        <span
                          className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-black text-white shadow shrink-0 ${
                            st.isTrue ? 'bg-emerald-600' : 'bg-rose-600'
                          }`}
                        >
                          {st.isTrue ? '✓ ĐÚNG' : '✕ SAI'}
                        </span>
                      ) : (
                        <span className="px-3 py-1 rounded-xl text-xs font-bold bg-white/80 dark:bg-slate-900/80 text-slate-500 border border-slate-300 dark:border-slate-700 shrink-0">
                          Bấm lật
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* SHORT ANSWER MYSTERY GOLD CARD */}
            {curQ.type === 'SA' && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setPresShowAns((v) => !v);
                    audioEngine.play('correct');
                  }}
                  className="w-full p-5 rounded-2xl border-2 border-amber-300 dark:border-amber-700 bg-gradient-to-r from-amber-50 via-yellow-50 to-orange-50 dark:from-amber-950/40 dark:to-orange-950/30 flex items-center justify-between gap-4 hover:scale-[1.005] transition shadow-md"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white flex items-center justify-center font-black shadow">
                      <Award className="w-5 h-5" />
                    </span>
                    <div className="text-left">
                      <div className="text-xs font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                        Đáp số Trả lời ngắn
                      </div>
                      <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                        {presShowAns ? curQ.answer : '• • • (Bấm để mở đáp số)'}
                      </div>
                    </div>
                  </div>
                  <span className="px-3.5 py-2 rounded-xl text-xs font-extrabold tbs-btn-gold">
                    {presShowAns ? 'Ẩn đáp số' : 'Mở đáp số'}
                  </span>
                </button>
              </div>
            )}

            {/* Revealed Solution + Quick Bonus Point Button for Picked Team */}
            {presShowAns && (
              <div className="p-5 rounded-2xl bg-gradient-to-r from-emerald-50 to-teal-50/80 dark:from-emerald-950/50 dark:to-teal-950/40 border-2 border-emerald-200 dark:border-emerald-800 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-black text-base text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    Đáp án chuẩn: {curQ.answer}
                  </div>
                  {pickedTeam && (
                    <button
                      type="button"
                      onClick={() => awardPoints(pickedTeam.id, 10)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-extrabold text-white shadow-md hover:brightness-110 transition"
                      style={{ backgroundColor: pickedTeam.color }}
                    >
                      <Trophy className="w-3.5 h-3.5" /> +10đ cho {pickedTeam.name}
                    </button>
                  )}
                </div>
                {curQ.explanation && (
                  <div className="text-sm sm:text-base text-slate-700 dark:text-slate-200 leading-relaxed pt-1 border-t border-emerald-200/70 dark:border-emerald-800/60">
                    <MathContent content={curQ.explanation} />
                  </div>
                )}
              </div>
            )}

            {/* Footer Prev / Question Dots / Next */}
            <div className="flex items-center justify-between gap-3 pt-2 border-t border-indigo-100 dark:border-slate-800">
              <button
                type="button"
                disabled={presIdx === 0}
                onClick={() => setPresIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-extrabold border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-indigo-400 disabled:opacity-35 transition"
              >
                <ChevronLeft className="w-4 h-4" /> Câu trước
              </button>

              <div className="hidden md:flex items-center gap-1 overflow-x-auto max-w-md py-1">
                {allQuestions.map((q, idx) => (
                  <button
                    key={`${q.type}_${q.id}_${idx}`}
                    type="button"
                    onClick={() => setPresIdx(idx)}
                    className={`w-7 h-7 rounded-lg text-xs font-extrabold shrink-0 transition ${
                      idx === presIdx
                        ? 'bg-indigo-600 text-white shadow'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-indigo-100'
                    }`}
                  >
                    {idx + 1}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={presIdx >= allQuestions.length - 1}
                onClick={() => setPresIdx((i) => Math.min(allQuestions.length - 1, i + 1))}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-2xl text-xs sm:text-sm font-extrabold tbs-btn-primary disabled:opacity-35"
              >
                Câu tiếp <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DRAMATIC SUSPENSE ROULETTE WHEEL MODAL (Portaled above everything) */}
      {wheelModalOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4"
            onClick={() => !isSpinning && setWheelModalOpen(false)}
          >
            <div
              className="w-full max-w-lg rounded-3xl bg-gradient-to-b from-slate-900 via-indigo-950 to-slate-900 border-2 border-amber-400/60 p-6 text-center text-white shadow-2xl space-y-5 relative tbs-fade-up"
              onClick={(e) => e.stopPropagation()}
            >
              {!isSpinning && (
                <button
                  type="button"
                  onClick={() => setWheelModalOpen(false)}
                  className="absolute top-4 right-4 p-1.5 rounded-xl bg-white/10 hover:bg-rose-600 text-white transition"
                >
                  <X className="w-5 h-5" />
                </button>
              )}

              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-400/40 text-amber-300 text-xs font-extrabold uppercase tracking-wider">
                  <Sparkles className="w-3.5 h-3.5" /> Vòng Quay Chọn Đội Thi Đấu
                </div>
                <h3 className="text-xl font-black">
                  {isSpinning
                    ? '🥁 Hồi hộp... Đội nào sẽ lên sàn?!'
                    : winnerBanner
                      ? `🎉 CHÚC MỪNG ${winnerBanner.name.toUpperCase()}!`
                      : 'Sẵn sàng quay chọn đội'}
                </h3>
              </div>

              <div className="flex justify-center">
                <canvas ref={wheelCanvasRef} className="w-[340px] h-[340px] max-w-full drop-shadow-[0_12px_36px_rgba(250,204,21,0.35)]" />
              </div>

              {winnerBanner && !isSpinning && (
                <div
                  className="p-4 rounded-2xl border-2 border-white/40 shadow-xl space-y-1 animate-bounce"
                  style={{ backgroundColor: winnerBanner.color }}
                >
                  <div className="text-xs font-bold uppercase tracking-widest opacity-90">Đội được chọn trả lời</div>
                  <div className="text-2xl font-black">🎯 {winnerBanner.name}</div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={isSpinning}
                  onClick={startSuspenseSpin}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl text-sm font-extrabold tbs-btn-gold disabled:opacity-50"
                >
                  <Dices className="w-4 h-4" /> Quay lại
                </button>
                <button
                  type="button"
                  disabled={isSpinning}
                  onClick={() => setWheelModalOpen(false)}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-2xl text-sm font-extrabold tbs-btn-emerald disabled:opacity-50"
                >
                  Vào Trả Lời Ngay →
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* CUSTOMIZE SPIN AUDIO & TEAMS MODAL (Portaled above everything) */}
      {settingsOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setSettingsOpen(false)}
          >
            <div
              className="w-full max-w-xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden tbs-fade-up"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-violet-100 dark:bg-violet-950 text-violet-600 flex items-center justify-center">
                    <SlidersHorizontal className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                      Tùy Chỉnh Vòng Quay, Âm Thanh & Đội Chơi
                    </h3>
                    <p className="text-xs text-slate-500">Chọn nhạc hiệu hồi hộp, độ dài vòng quay và quản lý các đội</p>
                  </div>
                </div>
                <button type="button" onClick={() => setSettingsOpen(false)} className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
                {/* Sound Style Picker */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                      {spinSound === 'mute' ? <VolumeX className="w-4 h-4 text-rose-500" /> : <Volume2 className="w-4 h-4 text-indigo-600" />}
                      Hiệu ứng âm thanh quay đội
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        audioEngine.playSpinTick(spinSound, 0.4, spinVolume);
                        window.setTimeout(() => audioEngine.playSpinTick(spinSound, 0.8, spinVolume), 160);
                        window.setTimeout(() => audioEngine.playSpinWinner(spinSound, spinVolume), 340);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-200 font-bold hover:bg-indigo-200"
                    >
                      🔊 Nghe thử
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {SOUND_STYLES.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          setSpinSound(st.id);
                          audioEngine.playSpinTick(st.id, 0.6, spinVolume);
                        }}
                        className={`p-3 rounded-2xl border text-left transition ${
                          spinSound === st.id
                            ? 'border-indigo-600 bg-indigo-50/90 dark:bg-indigo-950/60 ring-2 ring-indigo-400/40'
                            : 'border-slate-200 dark:border-slate-700 hover:border-indigo-300'
                        }`}
                      >
                        <div className="font-extrabold text-slate-900 dark:text-white">{st.label}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{st.desc}</div>
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-3 pt-1">
                    <span className="font-bold text-slate-500 whitespace-nowrap">Âm lượng quay:</span>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={spinVolume}
                      onChange={(e) => setSpinVolume(Number(e.target.value))}
                      className="flex-1 accent-indigo-600"
                    />
                    <span className="font-mono font-bold w-10 text-right">{Math.round(spinVolume * 100)}%</span>
                  </div>
                </div>

                {/* Duration & Behavior */}
                <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <div className="font-extrabold text-slate-700 dark:text-slate-200">Độ hồi hộp (Thời gian quay)</div>
                  <div className="grid grid-cols-3 gap-2">
                    {DURATION_OPTIONS.map((opt) => (
                      <button
                        key={opt.ms}
                        type="button"
                        onClick={() => setSpinDurationMs(opt.ms)}
                        className={`py-2 px-2.5 rounded-xl border font-bold transition ${
                          spinDurationMs === opt.ms
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow'
                            : 'border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    <label className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 cursor-pointer font-semibold">
                      <input type="checkbox" checked={showBigWheel} onChange={(e) => setShowBigWheel(e.target.checked)} className="accent-indigo-600" />
                      Hiện Vòng quay lớn giữa màn hình
                    </label>
                    <label className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 cursor-pointer font-semibold">
                      <input type="checkbox" checked={noRepeatTeam} onChange={(e) => setNoRepeatTeam(e.target.checked)} className="accent-indigo-600" />
                      Không lặp lại đội vừa gọi
                    </label>
                  </div>
                </div>

                {/* Teams List Editor */}
                <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-slate-700 dark:text-slate-200">
                      Danh sách đội chơi ({teams.length}/6 đội)
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setTeams((prev) => prev.map((t) => ({ ...t, score: 0 })))}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <RotateCcw className="w-3 h-3" /> Reset điểm
                      </button>
                      <button
                        type="button"
                        disabled={teams.length >= 6}
                        onClick={() => {
                          const idx = teams.length;
                          const pal = DEFAULT_TEAM_PALETTE[idx % DEFAULT_TEAM_PALETTE.length];
                          setTeams((prev) => [
                            ...prev,
                            { id: `t_${Date.now()}`, name: `Đội ${idx + 1}`, score: 0, ...pal },
                          ]);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold disabled:opacity-40"
                      >
                        <Plus className="w-3 h-3" /> Thêm đội
                      </button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {teams.map((t, idx) => (
                      <div key={t.id} className="flex items-center gap-2">
                        <span className="w-4 h-4 rounded-full shrink-0" style={{ backgroundColor: t.color }} />
                        <input
                          value={t.name}
                          onChange={(e) =>
                            setTeams((prev) => prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))
                          }
                          className="flex-1 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold"
                        />
                        <button
                          type="button"
                          disabled={teams.length <= 2}
                          onClick={() => setTeams((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950 disabled:opacity-30"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900">
                <button
                  type="button"
                  onClick={() => setSettingsOpen(false)}
                  className="px-5 py-2 rounded-xl text-xs font-extrabold tbs-btn-primary"
                >
                  Xong & Lưu cài đặt
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
