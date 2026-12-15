import React, { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Trophy,
  Flame,
  Sparkles,
  Wrench,
  Layers,
  Upload,
  Download,
  Film,
  Music,
  Shield,
  Award,
  Play,
  Crown,
} from 'lucide-react';
import { GarageCanvas } from './garage/GarageCanvas';
import { exportMeshMapJson, parseGlbArrayBuffer, type LoadedGlbAsset } from './garage/glb-loader';
import { INITIAL_CURRICULUM } from './core/curriculum';
import {
  GRADE_IDS,
  PART_KEYS,
  PART_LABELS,
  TIER_META,
  TIER_RANK,
  type GradeId,
  type MaterialTier,
  type PartKey,
  type Stage,
} from './core/schema';
import {
  EXAM_WAVES,
  MATH_SKILLS,
  SEASONAL_TROPHIES,
  generateQuickSkillStage,
  type ExamWaveId,
} from './core/skills';
import { convertBankQQuestionsTo3DStage } from './core/bankq-bridge';
import { MathForgeStageBattle } from './MathForgeStageBattle';
import { MathForgeTrailerModal } from './MathForgeTrailerModal';
import { audioEngine, BUNDLED_MUSIC_TRACKS, type BgmPreset } from '@core/audio-engine';
import { idb, type MathForgeUserRow } from '@core/idb-store';
import { read3DStageHandoff } from '@core/sync-bus';
import { isTeacherOrAbove, useAuthStore } from '@/stores/auth-store';
import { useWorkspaceStore } from '@/stores/workspace-store';

type ForgeView = 'garage' | 'skills' | 'museum' | 'honor';

const PAINT_PALETTE = [
  { name: 'Xanh Plasma', hex: '#2563eb' },
  { name: 'Đỏ Hyper', hex: '#dc2626' },
  { name: 'Ngọc Lục', hex: '#059669' },
  { name: 'Vàng Titan', hex: '#d97706' },
  { name: 'Tím Cyber', hex: '#7c3aed' },
  { name: 'Xanh Băng', hex: '#0284c7' },
  { name: 'Đen Carbon', hex: '#1e293b' },
  { name: 'Bạc Vũ Trụ', hex: '#94a3b8' },
];

interface PersistedForgeProgress {
  activeGrade: GradeId;
  paintByGrade: Partial<Record<GradeId, string>>;
  plateByGrade: Partial<Record<GradeId, string>>;
  tiersByGrade: Partial<Record<GradeId, Partial<Record<PartKey, MaterialTier>>>>;
  clearedStages: Record<string, number>; // stageId -> bestPct
  completedSkills: string[];
  advancedModules: { thrusters: boolean; halo: boolean; wingOverdrive: boolean };
  totalXp: number;
}

const DEFAULT_PROGRESS: PersistedForgeProgress = {
  activeGrade: 12,
  paintByGrade: {},
  plateByGrade: {},
  tiersByGrade: { 12: { chassis: 'steel' } },
  clearedStages: {},
  completedSkills: [],
  advancedModules: { thrusters: false, halo: false, wingOverdrive: false },
  totalXp: 120,
};

export const MathForge3DApp: React.FC = () => {
  const { session } = useAuthStore();
  const { toast } = useWorkspaceStore();
  const isTeacher = isTeacherOrAbove(session?.role);

  const userKey = useMemo(() => {
    if (session?.student?.id) return `stu:${session.student.id.toUpperCase()}`;
    if (session?.email) return `usr:${session.email.toLowerCase()}`;
    return 'guest:local';
  }, [session]);

  const userDisplayName = session?.displayName || session?.student?.name || 'Học sinh TBS';
  const userClass = session?.student?.cls || (isTeacher ? 'Giáo viên' : 'Tự do');

  const [view, setView] = useState<ForgeView>('garage');
  const [prog, setProg] = useState<PersistedForgeProgress>(DEFAULT_PROGRESS);
  const [exploded, setExploded] = useState(false);
  const [autoRotate, setAutoRotate] = useState(true);
  const [launchMode, setLaunchMode] = useState(false);
  const [customGlb, setCustomGlb] = useState<LoadedGlbAsset | null>(null);
  const [trailerOpen, setTrailerOpen] = useState(false);
  const [bgmTrack, setBgmTrack] = useState<BgmPreset>('01-xuong-3d-khoi-dong.wav');
  const [musicOn, setMusicOn] = useState(audioEngine.musicEnabled);

  const [activeBattle, setActiveBattle] = useState<{
    stage: Stage;
    partKey: PartKey;
    skillId?: string;
  } | null>(null);

  const [bankQHandoff, setBankQHandoff] = useState<ReturnType<typeof read3DStageHandoff>>(null);
  const [honorRows, setHonorRows] = useState<MathForgeUserRow[]>([]);
  const [selectedWave, setSelectedWave] = useState<ExamWaveId>('wave-ghk1');

  // Hydrate per-user progress from IndexedDB (`idb.mathForgeUsers`)
  useEffect(() => {
    idb.mathForgeUsers
      .get(userKey)
      .then((row) => {
        if (row?.dataJson) {
          const parsed = JSON.parse(row.dataJson) as Partial<PersistedForgeProgress>;
          setProg({ ...DEFAULT_PROGRESS, ...parsed });
        }
      })
      .catch(() => {});

    const h = read3DStageHandoff();
    if (h?.questions?.length) {
      setBankQHandoff(h);
    }
  }, [userKey]);

  const saveProgress = (next: PersistedForgeProgress) => {
    setProg(next);
    const totalParts = GRADE_IDS.reduce(
      (sum, g) => sum + Object.keys(next.tiersByGrade[g] || {}).length,
      0
    );
    const row: MathForgeUserRow = {
      userKey,
      displayName: userDisplayName,
      cls: userClass,
      grade: String(next.activeGrade),
      xp: next.totalXp,
      completedParts: totalParts,
      dataJson: JSON.stringify(next),
      updatedAt: new Date().toISOString(),
    };
    idb.mathForgeUsers.put(row).catch(() => {});
  };

  useEffect(() => {
    if (view === 'honor') {
      idb.mathForgeUsers
        .toArray()
        .then((rows) => rows.sort((a, b) => (b.xp || 0) - (a.xp || 0)))
        .then(setHonorRows)
        .catch(() => {});
    }
  }, [view]);

  const grade: GradeId = prog.activeGrade;
  const curriculum = INITIAL_CURRICULUM[grade];
  const paintColor = prog.paintByGrade[grade] || curriculum.accent;
  const licensePlate = prog.plateByGrade[grade] || `TBS-${grade}A1`;
  const assemblyTiers = prog.tiersByGrade[grade] || {};
  const unlockedCount = Object.keys(assemblyTiers).length;

  const handleGlbUpload = async (file: File) => {
    try {
      const buf = await file.arrayBuffer();
      const asset = await parseGlbArrayBuffer(buf, file.name);
      setCustomGlb(asset);
      toast(
        `🚗 Đã nạp mô hình .GLB "${asset.filename}" (${asset.meshes.length} mesh · ${asset.totalTriangles.toLocaleString('vi-VN')} tris)!`,
        asset.budgetPassed ? 'success' : 'warning'
      );
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Lỗi nạp tệp .glb.', 'error');
    }
  };

  const handleBattleComplete = (res: {
    stageId: string;
    scorePct: number;
    tier: MaterialTier | null;
    points: number;
    maxPoints: number;
  }) => {
    if (!activeBattle) return;
    const prevBest = prog.clearedStages[res.stageId] || 0;
    const nextCleared = { ...prog.clearedStages, [res.stageId]: Math.max(prevBest, res.scorePct) };
    const curGradeTiers = { ...(prog.tiersByGrade[grade] || {}) };
    if (res.tier) {
      const existing = curGradeTiers[activeBattle.partKey];
      if (!existing || TIER_RANK[res.tier] > TIER_RANK[existing]) {
        curGradeTiers[activeBattle.partKey] = res.tier;
      }
    }
    const nextSkills =
      activeBattle.skillId && res.scorePct >= 70 && !prog.completedSkills.includes(activeBattle.skillId)
        ? [...prog.completedSkills, activeBattle.skillId]
        : prog.completedSkills;

    const gainedXp = Math.round(res.scorePct * (activeBattle.stage.isBoss ? 2 : 1));
    const next: PersistedForgeProgress = {
      ...prog,
      clearedStages: nextCleared,
      tiersByGrade: { ...prog.tiersByGrade, [grade]: curGradeTiers },
      completedSkills: nextSkills,
      totalXp: prog.totalXp + gainedXp,
    };
    saveProgress(next);

    // Also record to unified Game Results Honor Board
    idb.gameResults
      .add({
        gameId: `mathforge3d-g${grade}`,
        gameName: `MathForge 3D Lớp ${grade} — ${activeBattle.stage.title}`,
        mode: 'mathforge3d',
        winner: userDisplayName,
        players: [{ name: userDisplayName, score: res.scorePct, rank: 1 }],
        at: new Date().toISOString(),
      })
      .catch(() => {});
  };

  return (
    <div className="space-y-4">
      {/* Top Sub-Navigation & Music Bar */}
      <div className="tbs-glass rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['garage', `1. Xưởng 3D & Tháp 42 Tầng (Lớp ${grade})`, Box],
              ['skills', `2. Lò Rèn 8 Kỹ Năng & Cúp (${prog.completedSkills.length}/8)`, Flame],
              ['museum', '3. Bảo Tàng 7 Siêu Xe (Khối 6–12)', Layers],
              ['honor', '4. Bảng Vàng MathForge 3D', Trophy],
            ] as Array<[ForgeView, string, React.ElementType]>
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setView(id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl font-extrabold transition ${
                view === id
                  ? 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white shadow'
                  : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="px-2.5 py-1.5 rounded-xl bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200 font-black">
            ⚡ {prog.totalXp.toLocaleString('vi-VN')} XP
          </span>
          <select
            value={bgmTrack}
            onChange={(e) => {
              const t = e.target.value as BgmPreset;
              setBgmTrack(t);
              if (musicOn) audioEngine.playTrack(t);
            }}
            className="px-2 py-1.5 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 font-bold max-w-[190px]"
          >
            {BUNDLED_MUSIC_TRACKS.map((t) => (
              <option key={t.id} value={t.id}>{t.label}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => {
              const next = audioEngine.toggleMusic(!musicOn, bgmTrack);
              setMusicOn(next);
            }}
            className={`px-2.5 py-1.5 rounded-xl font-bold inline-flex items-center gap-1 ${
              musicOn ? 'bg-emerald-600 text-white' : 'bg-slate-100 dark:bg-slate-800'
            }`}
          >
            <Music className="w-3.5 h-3.5" /> {musicOn ? 'Nhạc: Bật' : 'Nhạc: Tắt'}
          </button>
        </div>
      </div>

      {/* ================================================================= */}
      {/* VIEW 1: 3D GARAGE + 42-FLOOR TOWER + BANKQ HANDOFF                */}
      {/* ================================================================= */}
      {view === 'garage' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          {/* Left 7 cols: Live 3D R3F Garage */}
          <div className="xl:col-span-7 space-y-3">
            {/* Grade Selector 6..12 */}
            <div className="tbs-glass rounded-2xl p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap gap-1">
                {GRADE_IDS.map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => saveProgress({ ...prog, activeGrade: g })}
                    className={`px-3 py-1.5 rounded-xl font-black transition ${
                      g === grade
                        ? 'bg-indigo-600 text-white shadow'
                        : 'bg-slate-100 dark:bg-slate-800 hover:bg-indigo-100 dark:hover:bg-indigo-950'
                    }`}
                  >
                    Lớp {g}
                  </button>
                ))}
              </div>
              <div className="font-black text-cyan-700 dark:text-cyan-300">
                {curriculum.modelName} ({unlockedCount}/6 linh kiện)
              </div>
            </div>

            {/* 3D Canvas Stage */}
            <div className="relative h-[430px] rounded-3xl overflow-hidden border-2 border-cyan-400/40 bg-gradient-to-b from-sky-100 via-blue-50 to-slate-100 dark:from-slate-950 dark:via-indigo-950 dark:to-slate-900 shadow-xl">
              <GarageCanvas
                modelType={curriculum.modelType}
                paintColor={paintColor}
                licensePlate={licensePlate}
                assemblyTiers={assemblyTiers}
                advancedModules={prog.advancedModules}
                exploded={exploded}
                autoRotate={autoRotate}
                launchMode={launchMode}
                customGlb={customGlb}
              />

              {/* Top-left Status Overlay */}
              <div className="absolute top-3 left-3 flex flex-wrap gap-1.5 text-[11px] font-extrabold">
                <span className="px-2.5 py-1 rounded-xl bg-slate-950/75 text-white backdrop-blur">
                  {curriculum.label} • {curriculum.modelName}
                </span>
                <span className="px-2.5 py-1 rounded-xl bg-emerald-600/90 text-white">
                  Đã lắp: {unlockedCount}/6 bộ phận
                </span>
              </div>

              {/* Bottom Controls Overlay */}
              <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setExploded((v) => !v)}
                    className={`px-3 py-1.5 rounded-xl font-bold backdrop-blur ${exploded ? 'bg-amber-500 text-slate-950' : 'bg-slate-950/70 text-white'}`}
                  >
                    {exploded ? 'Thu gọn xe' : 'Tách lớp 3D'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAutoRotate((v) => !v)}
                    className={`px-3 py-1.5 rounded-xl font-bold backdrop-blur ${autoRotate ? 'bg-cyan-500 text-slate-950' : 'bg-slate-950/70 text-white'}`}
                  >
                    {autoRotate ? 'Đang xoay' : 'Dừng xoay'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setLaunchMode((v) => !v)}
                    className={`px-3 py-1.5 rounded-xl font-bold backdrop-blur ${launchMode ? 'bg-rose-500 text-white' : 'bg-slate-950/70 text-white'}`}
                  >
                    🚀 {launchMode ? 'Tắt Launch' : 'Bật Launch'}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setTrailerOpen(true)}
                  className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white font-extrabold inline-flex items-center gap-1 shadow-lg"
                >
                  <Film className="w-3.5 h-3.5" /> Trailer 3D + Quay .WebM
                </button>
              </div>
            </div>

            {/* Paint, Plate, Custom GLB & MeshMap Exporter */}
            <div className="tbs-glass rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-bold text-slate-500">Màu sơn:</span>
                {PAINT_PALETTE.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    title={c.name}
                    onClick={() =>
                      saveProgress({
                        ...prog,
                        paintByGrade: { ...prog.paintByGrade, [grade]: c.hex },
                      })
                    }
                    className={`w-6 h-6 rounded-full border-2 transition ${paintColor === c.hex ? 'border-slate-900 dark:border-white scale-115' : 'border-white/50'}`}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
                <input
                  value={licensePlate}
                  onChange={(e) =>
                    saveProgress({
                      ...prog,
                      plateByGrade: { ...prog.plateByGrade, [grade]: e.target.value.toUpperCase().slice(0, 12) },
                    })
                  }
                  className="ml-2 w-28 px-2 py-1 rounded-lg border dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-black text-center"
                  title="Biển số cá nhân in trực tiếp lên xe 3D"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-700">
                  <Upload className="w-3.5 h-3.5 text-indigo-600" /> Nạp .GLB 3D
                  <input
                    type="file"
                    accept=".glb"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleGlbUpload(f);
                      e.target.value = '';
                    }}
                  />
                </label>
                {customGlb && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        const json = exportMeshMapJson(customGlb);
                        const blob = new Blob([json], { type: 'application/json' });
                        const a = document.createElement('a');
                        a.href = URL.createObjectURL(blob);
                        a.download = `${customGlb.filename.replace(/\.glb$/i, '')}_meshmap.json`;
                        a.click();
                        URL.revokeObjectURL(a.href);
                        toast('📦 Đã xuất tệp meshmap.json chuẩn hóa 6 linh kiện!', 'success');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-600 text-white font-bold"
                    >
                      <Download className="w-3.5 h-3.5" /> Xuất meshmap.json
                    </button>
                    <button
                      type="button"
                      onClick={() => setCustomGlb(null)}
                      className="px-2 py-1.5 rounded-xl text-rose-600 font-bold"
                    >
                      Về xe mặc định
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Strictly Teacher-Gated Demo Controls (Fixes Student Cheat Bug!) */}
            {isTeacher && (
              <div className="tbs-glass rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs border border-amber-300 dark:border-amber-800">
                <span className="font-black text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                  <Shield className="w-4 h-4" /> Chế độ Trình diễn Giáo viên (ẩn hoàn toàn với Học sinh):
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const fullGold = Object.fromEntries(PART_KEYS.map((k) => [k, 'gold' as MaterialTier]));
                      saveProgress({
                        ...prog,
                        tiersByGrade: { ...prog.tiersByGrade, [grade]: fullGold },
                      });
                      toast(`✨ [Demo GV] Đã lắp nhanh toàn bộ 6 linh kiện Hoàng Kim Lớp ${grade}!`, 'info');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 font-extrabold"
                  >
                    Lắp nhanh Hoàng Kim 6/6
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      saveProgress({
                        ...prog,
                        tiersByGrade: { ...prog.tiersByGrade, [grade]: {} },
                      });
                      toast('Đã tháo linh kiện về khung Wireframe.', 'info');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-800 font-bold"
                  >
                    Về Wireframe
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right 5 cols: BankQ Handoff + 6-Floor Knowledge Tower */}
          <div className="xl:col-span-5 space-y-3">
            {bankQHandoff && bankQHandoff.questions.length > 0 && (
              <div className="p-4 rounded-2xl bg-gradient-to-r from-cyan-600 to-teal-600 text-white shadow-lg space-y-2 text-xs">
                <div className="font-black flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-amber-300" /> Đề Chờ Từ BankQ Studio ({bankQHandoff.questions.length} câu · Có đồng hồ đếm ngược!)
                </div>
                <div className="opacity-90">{bankQHandoff.title}</div>
                <button
                  type="button"
                  onClick={() => {
                    const st = convertBankQQuestionsTo3DStage({
                      title: bankQHandoff.title,
                      grade: bankQHandoff.grade,
                      questions: bankQHandoff.questions,
                    });
                    setActiveBattle({ stage: st, partKey: 'wing' });
                  }}
                  className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black inline-flex items-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5" /> Chơi Chặng BankQ 3D Ngay!
                </button>
              </div>
            )}

            <div className="tbs-glass rounded-2xl p-4 space-y-3 max-h-[600px] overflow-y-auto">
              <div>
                <h2 className="font-black text-sm text-slate-900 dark:text-white">
                  Tháp Tri Thức 6 Tầng — Toán Lớp {grade} ({curriculum.floors.length} Tầng)
                </h2>
                <p className="text-[11px] text-slate-500">{curriculum.description}</p>
              </div>

              {curriculum.floors.map((fl) => {
                const tier = assemblyTiers[fl.partKey];
                return (
                  <div key={fl.id} className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="font-black text-indigo-700 dark:text-indigo-300">{fl.name}</div>
                        <div className="text-[11px] text-slate-500">
                          Linh kiện: <b>{PART_LABELS[fl.partKey]}</b> ({fl.assemblyName})
                        </div>
                      </div>
                      {tier ? (
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${TIER_META[tier].colorClass}`}>
                          ✓ {TIER_META[tier].badge}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-500">
                          Chưa lắp
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {fl.stages.map((st, si) => {
                        const best = prog.clearedStages[st.id];
                        return (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => setActiveBattle({ stage: st, partKey: fl.partKey })}
                            className={`px-2.5 py-1.5 rounded-xl font-bold border transition ${
                              best && best >= 70
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-indigo-500'
                            }`}
                          >
                            Ải {fl.floorNumber}.{si + 1} {best ? `(${best}%)` : ''}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => setActiveBattle({ stage: fl.bossStage, partKey: fl.partKey })}
                        className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-rose-600 to-orange-500 text-white font-extrabold hover:brightness-110"
                      >
                        🔥 BOSS Tầng {fl.floorNumber} {prog.clearedStages[fl.bossStage.id] ? `(${prog.clearedStages[fl.bossStage.id]}%)` : ''}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* VIEW 2: SKILL FORGE (5 CORE + 3 ADVANCED + 6 TROPHIES + 3D MODS)  */}
      {/* ================================================================= */}
      {view === 'skills' && (
        <div className="space-y-4 text-xs">
          <div className="tbs-glass rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-black text-base flex items-center gap-2">
                <Wrench className="w-5 h-5 text-amber-500" /> Lò Rèn Kỹ Năng Chuyên Sâu (5 Kỹ Năng Lõi + 3 Kỹ Năng Nâng Cao)
              </h2>
              <p className="text-slate-500">Hoàn thành kỹ năng mở khóa Module 3D đặc biệt (Động cơ Nitro, Vòng Halo, Cánh Overdrive)!</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedWave}
                onChange={(e) => setSelectedWave(e.target.value as ExamWaveId)}
                className="px-3 py-1.5 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
              >
                {EXAM_WAVES.map((w) => (
                  <option key={w.id} value={w.id}>{w.label}</option>
                ))}
              </select>
              {(
                [
                  ['thrusters', '🔥 Động cơ Nitro'],
                  ['halo', '💫 Vòng Halo LED'],
                  ['wingOverdrive', '⚡ Cánh Overdrive'],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() =>
                    saveProgress({
                      ...prog,
                      advancedModules: { ...prog.advancedModules, [k]: !prog.advancedModules[k] },
                    })
                  }
                  className={`px-3 py-1.5 rounded-xl font-bold border ${
                    prog.advancedModules[k] ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700'
                  }`}
                >
                  {lbl}: {prog.advancedModules[k] ? 'Bật' : 'Tắt'}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {MATH_SKILLS.map((sk) => {
              const done = prog.completedSkills.includes(sk.id);
              return (
                <div key={sk.id} className={`tbs-glass rounded-2xl p-4 space-y-2.5 border-t-4 ${sk.zone === 'advanced' ? 'border-amber-500' : 'border-cyan-500'}`}>
                  <div className="flex items-center justify-between">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${sk.zone === 'advanced' ? 'bg-amber-100 text-amber-900' : 'bg-cyan-100 text-cyan-800'}`}>
                      {sk.zone === 'advanced' ? 'NÂNG CAO' : 'KỸ NĂNG LÕI'}
                    </span>
                    {done && <span className="text-emerald-600 font-black">✓ Đã rèn</span>}
                  </div>
                  <div className="font-black text-sm">{sk.name}</div>
                  <p className="text-slate-500 line-clamp-3">{sk.description}</p>
                  <button
                    type="button"
                    onClick={() => {
                      const st = generateQuickSkillStage({
                        skillId: sk.id,
                        grade,
                        waveId: selectedWave,
                      });
                      setActiveBattle({ stage: st, partKey: sk.partKey, skillId: sk.id });
                    }}
                    className="w-full py-2 rounded-xl tbs-btn-primary font-extrabold"
                  >
                    ⚔️ Vào Lò Rèn Ngay
                  </button>
                </div>
              );
            })}
          </div>

          {/* 6 Seasonal Trophies */}
          <div className="tbs-glass rounded-2xl p-4 space-y-3">
            <h3 className="font-black text-sm flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-500" /> Bộ Sưu Tập 6 Cúp Mùa Giải (Seasonal Trophies)
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {SEASONAL_TROPHIES.map((tr, ti) => (
                <div key={tr.id} className="p-3 rounded-2xl border dark:border-slate-800 text-center space-y-1">
                  <div className="text-2xl">{['🌱', '⚡', '🏆', '💎', '👑', '🔥'][ti % 6]}</div>
                  <div className="font-black text-[11px]">{tr.name}</div>
                  <div className="text-[10px] text-slate-500">{tr.unlockHint}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* VIEW 3: 7-GRADE PERSONAL 3D MUSEUM                                */}
      {/* ================================================================= */}
      {view === 'museum' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 text-xs">
          {GRADE_IDS.map((g) => {
            const cur = INITIAL_CURRICULUM[g];
            const tiers = prog.tiersByGrade[g] || {};
            const count = Object.keys(tiers).length;
            const goldCount = Object.values(tiers).filter((t) => t === 'gold').length;
            return (
              <div key={g} className="tbs-glass rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 flex flex-col">
                <div className="h-44 bg-gradient-to-b from-slate-900 to-indigo-950 relative">
                  <GarageCanvas
                    modelType={cur.modelType}
                    paintColor={prog.paintByGrade[g] || cur.accent}
                    licensePlate={prog.plateByGrade[g] || `TBS-${g}A1`}
                    assemblyTiers={tiers}
                    compact
                    autoRotate
                  />
                  <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-slate-950/75 text-white font-black text-[11px]">
                    Khối {g} • {count}/6 linh kiện
                  </span>
                </div>
                <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="font-black text-sm text-slate-900 dark:text-white">{cur.modelName}</div>
                    <div className="text-slate-500 mt-0.5">
                      Hoàng Kim: <b>{goldCount}/6</b> • 6 Tầng Tri Thức KNTT
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      saveProgress({ ...prog, activeGrade: g });
                      setView('garage');
                    }}
                    className="w-full py-2 rounded-xl tbs-btn-primary font-extrabold"
                  >
                    Mở trong Xưởng 3D →
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ================================================================= */}
      {/* VIEW 4: MATHFORGE 3D HONOR BOARD                                  */}
      {/* ================================================================= */}
      {view === 'honor' && (
        <div className="tbs-glass rounded-2xl p-5 space-y-3 text-xs">
          <h2 className="font-black text-base flex items-center gap-2">
            <Crown className="w-5 h-5 text-amber-500" /> Bảng Vàng Kỹ Sư Toán Học MathForge 3D (Lưu riêng từng tài khoản)
          </h2>
          {honorRows.length === 0 ? (
            <div className="py-10 text-center text-slate-400">
              Hoàn thành ít nhất 1 ải Toán 3D để ghi danh lên Bảng Vàng!
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b dark:border-slate-800 text-slate-500">
                    <th className="py-2 px-3">Hạng</th>
                    <th className="py-2 px-3">Học sinh / Kỹ sư</th>
                    <th className="py-2 px-3">Lớp</th>
                    <th className="py-2 px-3">Khối đang chế tạo</th>
                    <th className="py-2 px-3">Linh kiện đã lắp</th>
                    <th className="py-2 px-3 text-right">Tổng XP</th>
                  </tr>
                </thead>
                <tbody>
                  {honorRows.map((row, idx) => (
                    <tr key={row.userKey} className="border-b border-slate-100 dark:border-slate-800/70">
                      <td className="py-2.5 px-3 font-black">{idx === 0 ? '👑 #1' : idx === 1 ? '🥈 #2' : idx === 2 ? '🥉 #3' : `#${idx + 1}`}</td>
                      <td className="py-2.5 px-3 font-bold">{row.displayName || row.userKey}</td>
                      <td className="py-2.5 px-3">{row.cls || '—'}</td>
                      <td className="py-2.5 px-3">Lớp {row.grade || '12'}</td>
                      <td className="py-2.5 px-3 font-mono font-bold text-emerald-600">{row.completedParts ?? 0} / 42</td>
                      <td className="py-2.5 px-3 text-right font-mono font-black text-indigo-600">{(row.xp ?? 0).toLocaleString('vi-VN')} XP</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Active Stage Battle Modal */}
      {activeBattle && (
        <MathForgeStageBattle
          stage={activeBattle.stage}
          partLabel={PART_LABELS[activeBattle.partKey]}
          onComplete={handleBattleComplete}
          onClose={() => setActiveBattle(null)}
        />
      )}

      {/* Cinematic 3D Trailer Modal */}
      {trailerOpen && (
        <MathForgeTrailerModal
          modelType={curriculum.modelType}
          modelName={curriculum.modelName}
          paintColor={paintColor}
          licensePlate={licensePlate}
          onClose={() => setTrailerOpen(false)}
        />
      )}
    </div>
  );
};
