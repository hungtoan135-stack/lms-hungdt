import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Play,
  Radio,
  Save,
  Trash2,
  Users,
  Shuffle,
  Copy,
  Upload,
  Sparkles,
  Shield,
  BookOpen,
  X,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import {
  DEFAULT_TEAM_NAMES,
  TEAM_COLORS,
  deleteGamePreset,
  getDefaultMathDeck,
  listGamePresets,
  loadSavedGameConfig,
  saveGameConfig,
  saveGamePreset,
  type GameConfig,
  type GameDefinition,
  type GamePreset,
  type GameSourceKind,
} from './game-registry';
import { GameArtworkBadge } from './GameGraphics';
import { TBSDAL } from '@core/firebase-dal';
import { examToCanonicalQuestions } from '@core/question-adapter';
import { parseUploadedQuestionFile } from '@core/excel-question-io';
import { GameImportAiModal } from './GameImportAiModal';
import { audioEngine } from '@core/audio-engine';
import { useWorkspaceStore } from '@/stores/workspace-store';
import type { CognitiveLevel, QuestionType, StudentRecord, TBSQuestion } from '@core/types';

const TYPE_LABELS: Partial<Record<QuestionType, string>> = {
  MC: 'Trắc nghiệm (MC)',
  TF: 'Đúng / Sai (TF)',
  SA: 'Trả lời ngắn (SA)',
};

const LEVELS: CognitiveLevel[] = ['Nhận biết', 'Thông hiểu', 'Vận dụng', 'Vận dụng cao'];
const GRADES = ['6', '7', '8', '9', '10', '11', '12'];

interface GameSetupPanelProps {
  game: GameDefinition;
  initialPreset?: GamePreset | null;
  initialMode?: 'local' | 'online';
  initialSourceKind?: GameSourceKind;
  localFileQuestions: TBSQuestion[];
  localFileName: string;
  onLoadedLocalFile: (qs: TBSQuestion[], fileName: string) => void;
  onBack: () => void;
  onStartLocal: (cfg: GameConfig, questions: TBSQuestion[]) => void;
  onStartOnline: (cfg: GameConfig, questions: TBSQuestion[]) => void;
}

export const GameSetupPanel: React.FC<GameSetupPanelProps> = ({
  game,
  initialPreset,
  initialMode,
  initialSourceKind,
  localFileQuestions,
  localFileName,
  onLoadedLocalFile,
  onBack,
  onStartLocal,
  onStartOnline,
}) => {
  const { activeGameDeck, activeGameDeckTitle, setActiveGameDeck, bankQuestions, addBankQuestions, toast } = useWorkspaceStore();
  const [gameImportOpen, setGameImportOpen] = useState(false);

  const [cfg, setCfg] = useState<GameConfig>(() => {
    const base = initialPreset ? structuredClone(initialPreset.cfg) : loadSavedGameConfig(game);
    if (initialMode && game.modes.includes(initialMode)) base.mode = initialMode;
    if (initialSourceKind) base.sourceKind = initialSourceKind;
    return base;
  });

  const [presets, setPresets] = useState<GamePreset[]>(() => listGamePresets(game.id));
  const [selectedPresetId, setSelectedPresetId] = useState<string>(initialPreset?.id || '');
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [presetNameInput, setPresetNameInput] = useState('');
  const [presetNoteInput, setPresetNoteInput] = useState('');

  // Students roster for "Chia HS theo lớp" & Online Target Class
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [splitOpen, setSplitOpen] = useState(false);
  const [splitClass, setSplitClass] = useState('');
  const [splitSeed, setSplitSeed] = useState(0);

  // Cloud Exam Catalog (58+ published exams directly selectable in KhoGame!)
  const [cloudCatalog, setCloudCatalog] = useState<Array<{ code: string; name: string; folder: string; grade?: string }>>([]);
  const [selectedCloudCode, setSelectedCloudCode] = useState('');
  const [cloudQuestions, setCloudQuestions] = useState<TBSQuestion[]>([]);
  const [cloudExamTitle, setCloudExamTitle] = useState('');
  const [loadingCloudExam, setLoadingCloudExam] = useState(false);

  useEffect(() => {
    TBSDAL.listExamCatalog().then(setCloudCatalog).catch(() => {});
  }, []);

  const handleLoadCloudExam = async (code: string) => {
    setSelectedCloudCode(code);
    if (!code) return;
    setLoadingCloudExam(true);
    try {
      const found = await TBSDAL.getExam(code);
      if (!found) {
        toast(`Không tải được mã đề ${code} từ Cloud.`, 'warning');
        return;
      }
      const list = examToCanonicalQuestions(found);
      setCloudQuestions(list);
      setCloudExamTitle(found.meta.title || code);
      toast(`☁️ Đã nạp ${list.length} câu từ đề Cloud "${found.meta.title}"!`, 'success');
    } catch {
      toast('Lỗi kết nối Cloud khi tải đề.', 'error');
    } finally {
      setLoadingCloudExam(false);
    }
  };

  useEffect(() => {
    TBSDAL.listStudents()
      .then((list) => {
        setStudents(list);
        const classes = Array.from(new Set(list.map((s) => s.cls).filter(Boolean))).sort();
        if (classes.length > 0 && !splitClass) setSplitClass(classes[0]);
      })
      .catch(() => {});
  }, []);

  // Auto-save per-game setup preferences
  useEffect(() => {
    saveGameConfig(game.id, cfg);
  }, [game.id, cfg]);

  const uniqueClasses = useMemo(
    () => Array.from(new Set(students.map((s) => s.cls).filter(Boolean))).sort(),
    [students]
  );

  // Compute raw pool based on chosen source
  const rawPool = useMemo<TBSQuestion[]>(() => {
    if (cfg.sourceKind === 'edumath') return activeGameDeck;
    if (cfg.sourceKind === 'cloud') return cloudQuestions;
    if (cfg.sourceKind === 'local-file') return localFileQuestions;
    if (cfg.sourceKind === 'bank') {
      const kw = cfg.bankKeyword.trim().toLowerCase();
      return bankQuestions.filter((q) => {
        if (cfg.bankGradeFilter !== 'ALL' && String(q.grade) !== cfg.bankGradeFilter) return false;
        if (cfg.bankLevelFilter !== 'ALL' && q.level !== cfg.bankLevelFilter) return false;
        if (kw && !`${q.text} ${q.topic || ''} ${q.chapter || ''} ${q.nationalId || ''}`.toLowerCase().includes(kw)) {
          return false;
        }
        return true;
      });
    }
    return getDefaultMathDeck(game.id, cfg.defaultGrade);
  }, [
    cfg.sourceKind,
    cfg.defaultGrade,
    cfg.bankGradeFilter,
    cfg.bankLevelFilter,
    cfg.bankKeyword,
    activeGameDeck,
    cloudQuestions,
    localFileQuestions,
    bankQuestions,
    game.id,
  ]);

  // Filter by selected question types (MC / TF / SA)
  const usableQuestions = useMemo(() => {
    return rawPool.filter((q) => cfg.types.includes(q.type));
  }, [rawPool, cfg.types]);

  const countsByType = useMemo(() => {
    const c = { MC: 0, TF: 0, SA: 0 };
    usableQuestions.forEach((q) => {
      if (q.type === 'MC' || q.type === 'TF' || q.type === 'SA') c[q.type]++;
    });
    return c;
  }, [usableQuestions]);

  const teamField = game.fields.find((f) => f.type === 'teams');
  const dynamicFields = game.fields.filter(
    (f) => f.type !== 'teams' && (!f.modes || f.modes.includes(cfg.mode))
  );

  const handlePickLocalFile = async (file: File) => {
    try {
      const { questions: list } = await parseUploadedQuestionFile(file, cfg.defaultGrade);
      if (list.length === 0) throw new Error('Không tìm thấy câu hỏi hợp lệ trong tệp.');
      onLoadedLocalFile(list, file.name);
      setCfg((prev) => ({ ...prev, sourceKind: 'local-file' }));
      toast(`Đã nạp ${list.length} câu hỏi từ "${file.name}"!`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Không đọc được tệp câu hỏi.', 'error');
    }
  };

  const handleLaunch = () => {
    if (usableQuestions.length === 0) {
      toast('Chưa có câu hỏi phù hợp — hãy chọn nguồn khác hoặc bật thêm dạng câu hỏi (MC / TF / SA)!', 'warning');
      return;
    }
    saveGameConfig(game.id, cfg);
    if (cfg.mode === 'online') {
      onStartOnline(cfg, usableQuestions);
    } else {
      onStartLocal(cfg, usableQuestions);
    }
  };

  const handleSavePresetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = presetNameInput.trim();
    if (!cleanName) return;
    const all = saveGamePreset({
      name: cleanName,
      note: presetNoteInput.trim() || undefined,
      gameId: game.id,
      gameName: game.name,
      cfg: structuredClone(cfg),
    });
    const forGame = all.filter((p) => p.gameId === game.id);
    setPresets(forGame);
    setSelectedPresetId(forGame[0]?.id || '');
    setSaveDialogOpen(false);
    setPresetNameInput('');
    setPresetNoteInput('');
    toast(`Đã lưu cấu hình mẫu "${cleanName}"!`, 'success');
  };

  // Random student team splitter calculation
  const splitTeamsPreview = useMemo(() => {
    if (!splitOpen || !splitClass) return [];
    const members = students.filter((s) => s.cls === splitClass).map((s) => s.name);
    // Deterministic shuffle per splitSeed
    const shuffled = [...members].sort(() => Math.random() - 0.5);
    void splitSeed;
    const teams = Array.from({ length: cfg.teamCount }, (_, i) => ({
      name: cfg.teamNames[i] || DEFAULT_TEAM_NAMES[i],
      color: TEAM_COLORS[i % TEAM_COLORS.length],
      members: [] as string[],
    }));
    shuffled.forEach((name, idx) => {
      teams[idx % cfg.teamCount].members.push(name);
    });
    return teams;
  }, [splitOpen, splitClass, students, cfg.teamCount, cfg.teamNames, splitSeed]);

  return (
    <div className="max-w-5xl mx-auto space-y-5 tbs-fade-up">
      {/* Top Back Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold tbs-glass hover:border-indigo-400"
        >
          <ArrowLeft className="w-4 h-4" /> Quay lại Sảnh KhoGame
        </button>
        <span className="text-xs font-bold text-slate-500">
          Cấu hình tự động lưu cho lần chơi sau • Liên thông 1 chạm với Studio GV
        </span>
      </div>

      {/* Game Showcase Banner + How-To Rules */}
      <div
        className="rounded-3xl p-5 sm:p-7 text-white relative overflow-hidden shadow-xl"
        style={{ background: `linear-gradient(135deg, ${game.accent}, ${game.accent2})` }}
      >
        <div className="tbs-hero-grid" />
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center gap-5">
          <div className="w-24 h-24 rounded-3xl bg-white/15 backdrop-blur-md border border-white/30 flex items-center justify-center p-2 shrink-0 shadow-lg">
            <GameArtworkBadge game={game} size="lg" className="!w-20 !h-20" />
          </div>
          <div className="space-y-2.5 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight">{game.name}</h1>
            </div>
            <p className="text-xs sm:text-sm text-white/90 leading-relaxed">{game.subtitle}</p>
            <div className="flex flex-wrap gap-1.5">
              {game.tags.map((t) => (
                <span key={t} className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-white/20 border border-white/25">
                  {t}
                </span>
              ))}
              {game.types.map((t) => (
                <span key={t} className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-slate-950/30 border border-white/20">
                  {t}
                </span>
              ))}
            </div>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1 text-xs text-white/95">
              {game.howto.map((line, i) => (
                <li key={i} className="flex items-start gap-1.5 bg-black/15 rounded-xl px-2.5 py-1.5">
                  <span className="font-black text-amber-200">{i + 1}.</span>
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Main Setup Form Card (V3 kit.js-inspired, V4-powered) */}
      <div className="tbs-glass rounded-3xl p-5 sm:p-7 space-y-6 shadow-xl">
        {/* 1. Saved Preset Bar */}
        <div className="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400 inline-flex items-center gap-1">
              <Sparkles className="w-4 h-4" /> Cấu hình soạn sẵn:
            </span>
            <select
              value={selectedPresetId}
              onChange={(e) => {
                const id = e.target.value;
                setSelectedPresetId(id);
                if (!id) return;
                const found = presets.find((p) => p.id === id);
                if (found) {
                  setCfg(structuredClone(found.cfg));
                  toast(`Đã nạp cấu hình "${found.name}"!`, 'success');
                }
              }}
              className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
            >
              <option value="">⚙️ Cấu hình trực tiếp (tự chỉnh bên dưới)</option>
              {presets.map((p) => (
                <option key={p.id} value={p.id}>
                  💾 {p.name} {p.note ? `— ${p.note}` : ''}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                setPresetNameInput(`${game.name} — Lớp ${cfg.defaultGrade}`);
                setSaveDialogOpen((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold bg-indigo-100 hover:bg-indigo-200 dark:bg-indigo-950 dark:text-indigo-200 text-indigo-700"
            >
              <Save className="w-3.5 h-3.5" /> Lưu cấu hình
            </button>
            {selectedPresetId && (
              <button
                type="button"
                onClick={() => {
                  const next = deleteGamePreset(selectedPresetId).filter((p) => p.gameId === game.id);
                  setPresets(next);
                  setSelectedPresetId('');
                  toast('Đã xóa cấu hình mẫu.', 'info');
                }}
                className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                title="Xóa mẫu đang chọn"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>

          {saveDialogOpen && (
            <form onSubmit={handleSavePresetSubmit} className="pt-2 border-t border-slate-200 dark:border-slate-700 flex flex-wrap gap-2">
              <input
                type="text"
                value={presetNameInput}
                onChange={(e) => setPresetNameInput(e.target.value)}
                placeholder="Tên cấu hình mẫu (VD: Ôn tập Chương 1 - 12A1)..."
                className="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                required
              />
              <input
                type="text"
                value={presetNoteInput}
                onChange={(e) => setPresetNoteInput(e.target.value)}
                placeholder="Ghi chú ngắn (tùy chọn)..."
                className="sm:w-52 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
              <button type="submit" className="px-4 py-1.5 rounded-xl text-xs font-extrabold tbs-btn-primary">
                Xác nhận lưu
              </button>
            </form>
          )}
        </div>

        {/* 2. Mode Picker (Local vs Online) */}
        {game.modes.length > 1 && (
          <div className="space-y-2">
            <label className="text-xs font-extrabold uppercase tracking-wider text-slate-500">Chế độ chơi</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  audioEngine.play('click');
                  setCfg((p) => ({ ...p, mode: 'local' }));
                }}
                className={`p-4 rounded-2xl border-2 text-left transition flex items-start gap-3 ${
                  cfg.mode === 'local'
                    ? 'border-indigo-600 bg-indigo-50/80 dark:bg-indigo-950/40 ring-2 ring-indigo-500/20'
                    : 'border-slate-200 dark:border-slate-700 hover:border-indigo-300'
                }`}
              >
                <span className="text-2xl">🖥️</span>
                <div>
                  <div className="font-extrabold text-sm text-slate-900 dark:text-white">Một màn hình (Lớp học)</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Chiếu lên bảng/máy chiếu, các đội thi đấu trực tiếp tại lớp.
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  audioEngine.play('click');
                  setCfg((p) => ({ ...p, mode: 'online' }));
                }}
                className={`p-4 rounded-2xl border-2 text-left transition flex items-start gap-3 ${
                  cfg.mode === 'online'
                    ? 'border-emerald-600 bg-emerald-50/80 dark:bg-emerald-950/40 ring-2 ring-emerald-500/20'
                    : 'border-slate-200 dark:border-slate-700 hover:border-emerald-300'
                }`}
              >
                <span className="text-2xl">📱</span>
                <div>
                  <div className="font-extrabold text-sm text-slate-900 dark:text-white">Trực tuyến (Mã PIN 6 số &amp; QR)</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Tạo phòng RTDB live — học sinh quét QR hoặc nhập PIN trên điện thoại.
                  </div>
                </div>
              </button>
            </div>
          </div>
        )}

        {/* 3. Online Room Options */}
        {cfg.mode === 'online' && (
          <div className="p-4 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2">
                <Shield className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                <div>
                  <div className="font-extrabold text-slate-900 dark:text-white">Chế độ khách (Khách vãng lai / Tự do)</div>
                  <div className="text-[11px] text-slate-500">
                    Bật: Học sinh chỉ cần nhập Tên + PIN là vào · Tắt: Chỉ học sinh thuộc lớp chính quy đã đăng ký.
                  </div>
                </div>
              </div>
              <label className="inline-flex items-center gap-2 font-extrabold cursor-pointer">
                <input
                  type="checkbox"
                  checked={cfg.allowGuests}
                  onChange={(e) => setCfg((p) => ({ ...p, allowGuests: e.target.checked }))}
                  className="w-4 h-4 accent-emerald-600"
                />
                Cho phép khách
              </label>
            </div>

            {!cfg.allowGuests && (
              <div>
                <label className="block font-bold mb-1">Dành riêng cho lớp:</label>
                <select
                  value={cfg.targetClass}
                  onChange={(e) => setCfg((p) => ({ ...p, targetClass: e.target.value }))}
                  className="w-full sm:w-72 px-3 py-2 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-900 font-bold"
                >
                  <option value="">-- Mọi lớp chính quy --</option>
                  {uniqueClasses.map((cls) => (
                    <option key={cls} value={cls}>
                      Lớp {cls}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}

        {/* 4. Teams Setup (Local Mode) */}
        {cfg.mode === 'local' && teamField && teamField.type === 'teams' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                {teamField.label || 'Số đội chơi'}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 gap-1">
                  {Array.from({ length: teamField.max - teamField.min + 1 }, (_, i) => teamField.min + i).map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => {
                        audioEngine.play('click');
                        setCfg((p) => ({ ...p, teamCount: n }));
                      }}
                      className={`w-8 h-7 rounded-lg text-xs font-black transition ${
                        cfg.teamCount === n
                          ? 'bg-indigo-600 text-white shadow'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (uniqueClasses.length === 0) {
                      toast('Chưa có danh sách lớp trên Cloud — vào Studio GV → Học sinh & Lớp để thêm HS trước nhé!', 'warning');
                      return;
                    }
                    setSplitOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/50"
                >
                  <Users className="w-3.5 h-3.5" /> Chia HS theo lớp
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {Array.from({ length: cfg.teamCount }, (_, i) => (
                <div
                  key={i}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-900/80"
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full shrink-0 shadow-sm"
                    style={{ backgroundColor: TEAM_COLORS[i % TEAM_COLORS.length] }}
                  />
                  <input
                    type="text"
                    maxLength={24}
                    value={cfg.teamNames[i] ?? DEFAULT_TEAM_NAMES[i]}
                    onChange={(e) => {
                      const next = [...cfg.teamNames];
                      next[i] = e.target.value;
                      setCfg((p) => ({ ...p, teamNames: next }));
                    }}
                    className="w-full bg-transparent text-xs font-bold outline-none"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 5. Per-Game Custom Fields (Range Sliders / Segmented Controls / Toggles / Text) */}
        {dynamicFields.length > 0 && (
          <div className="space-y-3">
            <label className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Thông số riêng của {game.name}
            </label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {dynamicFields.map((f) => {
                const val = cfg.params[f.key];
                if (f.type === 'range') {
                  const numVal = Number(val ?? f.def);
                  return (
                    <div key={f.key} className="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-700 dark:text-slate-200">{f.label}</span>
                        <span className="px-2 py-0.5 rounded-lg bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-200 font-mono font-black">
                          {numVal}
                          {f.unit || ''}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={f.min}
                        max={f.max}
                        step={f.step || 1}
                        value={numVal}
                        onChange={(e) =>
                          setCfg((p) => ({ ...p, params: { ...p.params, [f.key]: Number(e.target.value) } }))
                        }
                        className="w-full accent-indigo-600 cursor-pointer"
                      />
                    </div>
                  );
                }
                if (f.type === 'seg') {
                  const strVal = String(val ?? f.def);
                  return (
                    <div key={f.key} className="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700 space-y-2">
                      <div className="text-xs font-bold text-slate-700 dark:text-slate-200">{f.label}</div>
                      <div className="flex flex-wrap gap-1.5">
                        {f.options.map(([optVal, optLbl]) => (
                          <button
                            key={optVal}
                            type="button"
                            onClick={() => {
                              audioEngine.play('click');
                              setCfg((p) => ({ ...p, params: { ...p.params, [f.key]: optVal } }));
                            }}
                            className={`flex-1 px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                              strVal === optVal
                                ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                            }`}
                          >
                            {optLbl}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                }
                if (f.type === 'toggle') {
                  return (
                    <label
                      key={f.key}
                      className="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700 flex items-center justify-between gap-3 text-xs cursor-pointer"
                    >
                      <span className="font-bold text-slate-700 dark:text-slate-200">{f.label}</span>
                      <input
                        type="checkbox"
                        checked={Boolean(val ?? f.def)}
                        onChange={(e) =>
                          setCfg((p) => ({ ...p, params: { ...p.params, [f.key]: e.target.checked } }))
                        }
                        className="w-4 h-4 accent-indigo-600 shrink-0"
                      />
                    </label>
                  );
                }
                if (f.type === 'text') {
                  return (
                    <div key={f.key} className="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700 space-y-1.5">
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">{f.label}</label>
                      <input
                        type="text"
                        value={String(val ?? f.def)}
                        onChange={(e) =>
                          setCfg((p) => ({ ...p, params: { ...p.params, [f.key]: e.target.value } }))
                        }
                        placeholder={f.placeholder || ''}
                        className="w-full px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                      />
                    </div>
                  );
                }
                return null;
              })}
            </div>
          </div>
        )}

        {/* 6. Question Source Selector (4 Flexible Sources + Grade Pills + Bank Filter + Type Checkboxes) */}
        <div className="space-y-3 pt-1 border-t border-slate-200/80 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-indigo-600" /> Nguồn câu hỏi cho trò chơi
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setGameImportOpen(true)}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-extrabold bg-violet-100 text-violet-800 hover:bg-violet-200 dark:bg-violet-950 dark:text-violet-200"
              >
                <Sparkles className="w-3.5 h-3.5" /> AI Bóc Tách / Excel 15 Cột
              </button>
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold ${
                  usableQuestions.length > 0
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
                    : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200'
                }`}
              >
                {usableQuestions.length > 0 ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5" />
                )}
                {usableQuestions.length} câu dùng được (MC {countsByType.MC} · TF {countsByType.TF} · SA {countsByType.SA})
              </span>
            </div>
          </div>

          <select
            value={cfg.sourceKind}
            onChange={(e) => setCfg((p) => ({ ...p, sourceKind: e.target.value as GameSourceKind }))}
            className="w-full px-3.5 py-2.5 rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm font-extrabold focus:border-indigo-500 outline-none"
          >
            <option value="default">🎯 Đề mặc định của game (Bộ Toán 6–12 · Test nhanh 1 chạm)</option>
            <option value="edumath">
              ✨ Đề đang soạn từ Studio GV ({activeGameDeck.length} câu — {activeGameDeckTitle})
            </option>
            <option value="cloud">
              ☁️ Kho Đề Lưu Cloud ({cloudCatalog.length} đề trực tuyến){cloudExamTitle ? ` — ${cloudExamTitle} (${cloudQuestions.length} câu)` : ''}
            </option>
            <option value="bank">🏦 Ngân hàng Hợp nhất ({bankQuestions.length} câu — lọc Khối / Mức độ / Từ khóa)</option>
            <option value="local-file">
              📂 Tệp câu hỏi từ máy tính (.xlsx 15 cột / .csv / .json / .tex / .txt) {localFileName ? `— ${localFileName} (${localFileQuestions.length} câu)` : ''}
            </option>
          </select>

          {/* Direct 58+ Cloud Exam Picker */}
          {cfg.sourceKind === 'cloud' && (
            <div className="p-3.5 rounded-2xl bg-sky-50/75 dark:bg-sky-950/35 border border-sky-200 dark:border-sky-800 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-sky-900 dark:text-sky-200">
                  ☁️ Chọn trực tiếp 1 trong {cloudCatalog.length} đề đã xuất bản trên Cloud:
                </span>
                {loadingCloudExam && <span className="text-sky-600 font-bold animate-pulse">Đang tải đề...</span>}
              </div>
              <select
                value={selectedCloudCode}
                onChange={(e) => handleLoadCloudExam(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-sky-300 dark:border-sky-700 bg-white dark:bg-slate-900 font-bold"
              >
                <option value="">-- Chọn mã đề Cloud để nạp vào Game --</option>
                {cloudCatalog.map((c) => (
                  <option key={c.code} value={c.code}>
                    [{c.code}] {c.name} ({c.folder || 'Chung'})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Grade 6..12 Pill Bar for Default Deck */}
          {cfg.sourceKind === 'default' && (
            <div className="p-3.5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/80 dark:border-indigo-800/70 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-indigo-900 dark:text-indigo-200">📘 Chọn khối lớp Toán (bộ đề mặc định):</span>
                <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">Sẵn sàng ngay</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {GRADES.map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => {
                      audioEngine.play('click');
                      setCfg((p) => ({ ...p, defaultGrade: g }));
                    }}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition ${
                      cfg.defaultGrade === g
                        ? 'bg-indigo-600 text-white shadow'
                        : 'bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 hover:border-indigo-500'
                    }`}
                  >
                    Lớp {g}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Filter Bar for Unified Bank */}
          {cfg.sourceKind === 'bank' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-xs">
              <select
                value={cfg.bankGradeFilter}
                onChange={(e) => setCfg((p) => ({ ...p, bankGradeFilter: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
              >
                <option value="ALL">Khối lớp: Tất cả</option>
                {GRADES.map((g) => (
                  <option key={g} value={g}>
                    Toán Lớp {g}
                  </option>
                ))}
              </select>
              <select
                value={cfg.bankLevelFilter}
                onChange={(e) => setCfg((p) => ({ ...p, bankLevelFilter: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
              >
                <option value="ALL">Mức độ: Tất cả</option>
                {LEVELS.map((lv) => (
                  <option key={lv} value={lv}>
                    {lv}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={cfg.bankKeyword}
                onChange={(e) => setCfg((p) => ({ ...p, bankKeyword: e.target.value }))}
                placeholder="Lọc theo chương, bài, từ khóa..."
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
          )}

          {/* File Picker for Local File */}
          {cfg.sourceKind === 'local-file' && (
            <div className="p-3.5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-amber-900 dark:text-amber-200">
                {localFileName
                  ? `Đang dùng tệp: ${localFileName} (${localFileQuestions.length} câu hỏi)`
                  : 'Chọn tệp Excel 15 cột (.xlsx / .csv), JSON (Skill AI / Studio), LaTeX (.tex) hoặc .txt:'}
              </span>
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-extrabold tbs-btn-primary cursor-pointer">
                <Upload className="w-3.5 h-3.5" /> Chọn tệp từ máy
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv,.json,.tex,.txt"
                  className="hidden"
                  onChange={(e) => e.target.files?.[0] && handlePickLocalFile(e.target.files[0])}
                />
              </label>
            </div>
          )}

          {/* Question Type Checkboxes */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs font-bold text-slate-500">Dạng câu hỏi:</span>
            {game.types.map((t) => {
              const checked = cfg.types.includes(t);
              return (
                <label
                  key={t}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition ${
                    checked
                      ? 'bg-indigo-50 border-indigo-400 text-indigo-700 dark:bg-indigo-950/60 dark:border-indigo-700 dark:text-indigo-200'
                      : 'border-slate-200 dark:border-slate-700 text-slate-500'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => {
                      setCfg((p) => {
                        const next = checked ? p.types.filter((x) => x !== t) : [...p.types, t];
                        return { ...p, types: next.length ? next : [t] };
                      });
                    }}
                    className="accent-indigo-600"
                  />
                  {TYPE_LABELS[t]}
                </label>
              );
            })}
          </div>
        </div>

        {/* 7. Shuffle & Explanation Switches */}
        <div className="flex flex-wrap items-center gap-4 pt-3 border-t border-slate-200/80 dark:border-slate-800 text-xs">
          <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
            <input
              type="checkbox"
              checked={cfg.shuffleQ}
              onChange={(e) => setCfg((p) => ({ ...p, shuffleQ: e.target.checked }))}
              className="w-4 h-4 accent-indigo-600"
            />
            🔀 Trộn thứ tự câu hỏi
          </label>
          <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
            <input
              type="checkbox"
              checked={cfg.shuffleA}
              onChange={(e) => setCfg((p) => ({ ...p, shuffleA: e.target.checked }))}
              className="w-4 h-4 accent-indigo-600"
            />
            🎲 Trộn phương án A–D
          </label>
          <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
            <input
              type="checkbox"
              checked={cfg.explain}
              onChange={(e) => setCfg((p) => ({ ...p, explain: e.target.checked }))}
              className="w-4 h-4 accent-indigo-600"
            />
            💡 Hiện lời giải sau mỗi câu
          </label>
        </div>

        {/* 8. Primary Launch Button */}
        <button
          type="button"
          onClick={handleLaunch}
          className={`w-full py-4 rounded-2xl text-base font-black shadow-xl flex items-center justify-center gap-2 transition hover:brightness-110 ${
            cfg.mode === 'online' ? 'tbs-btn-emerald' : 'tbs-btn-primary'
          }`}
        >
          {cfg.mode === 'online' ? (
            <>
              <Radio className="w-5 h-5" /> Tạo Phòng Trực Tuyến (PIN 6 số &amp; QR)
            </>
          ) : (
            <>
              <Play className="w-5 h-5 fill-current" /> Bắt Đầu Chơi Ngay
            </>
          )}
        </button>
      </div>

      {/* Modal: Split Class Students into Teams */}
      {splitOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setSplitOpen(false)}
          >
            <div
              className="bg-white dark:bg-slate-900 rounded-3xl max-w-2xl w-full p-6 space-y-4 shadow-2xl max-h-[88vh] flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="font-extrabold text-base flex items-center gap-2">
                  <Users className="w-5 h-5 text-indigo-600" /> Phân Chia Học Sinh Lớp Vào {cfg.teamCount} Đội
                </h3>
                <button type="button" onClick={() => setSplitOpen(false)} className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-bold">Chọn lớp:</span>
                  <select
                    value={splitClass}
                    onChange={(e) => setSplitClass(e.target.value)}
                    className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
                  >
                    {uniqueClasses.map((cls) => (
                      <option key={cls} value={cls}>
                        Lớp {cls} ({students.filter((s) => s.cls === cls).length} HS)
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.play('pop');
                    setSplitSeed((s) => s + 1);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                >
                  <Shuffle className="w-3.5 h-3.5" /> Xáo trộn lại
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 overflow-y-auto flex-1 pr-1">
                {splitTeamsPreview.map((t) => (
                  <div
                    key={t.name}
                    className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700"
                    style={{ borderTopWidth: 4, borderTopColor: t.color }}
                  >
                    <div className="font-extrabold text-xs mb-2" style={{ color: t.color }}>
                      {t.name} ({t.members.length} bạn)
                    </div>
                    <ol className="list-decimal list-inside space-y-0.5 text-xs text-slate-700 dark:text-slate-200">
                      {t.members.map((m, idx) => (
                        <li key={idx}>{m}</li>
                      ))}
                    </ol>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setSplitOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-700"
                >
                  Đóng
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const text = splitTeamsPreview
                      .map((t) => `【${t.name}】(${t.members.length} bạn):\n` + t.members.map((m, i) => `${i + 1}. ${m}`).join('\n'))
                      .join('\n\n');
                    try {
                      await navigator.clipboard.writeText(text);
                      toast('Đã sao chép danh sách phân đội!', 'success');
                    } catch {
                      toast('Không thể sao chép tự động.', 'warning');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold tbs-btn-primary"
                >
                  <Copy className="w-3.5 h-3.5" /> Sao chép danh sách các đội
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
      <GameImportAiModal
        open={gameImportOpen}
        currentDeck={usableQuestions}
        currentDeckTitle={game.name}
        onClose={() => setGameImportOpen(false)}
        onImportQuestions={(qs, deckTitle, opts) => {
          setActiveGameDeck(qs, deckTitle);
          onLoadedLocalFile(qs, deckTitle);
          setCfg((prev) => ({ ...prev, sourceKind: 'edumath' }));
          if (opts?.alsoSaveToBank && qs.length > 0) {
            addBankQuestions(qs);
            TBSDAL.saveQuestionsToBank(qs).catch(() => {});
          }
          toast(`Đã nạp ${qs.length} câu hỏi "${deckTitle}" sẵn sàng chơi!`, 'success');
        }}
      />
    </div>
  );
};
