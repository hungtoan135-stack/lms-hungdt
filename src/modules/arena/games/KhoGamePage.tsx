import React, { useEffect, useMemo, useState } from 'react';
import {
  Gamepad2,
  QrCode,
  Play,
  Sparkles,
  Radio,
  Music,
  ArrowRight,
  Sliders,
  Trophy,
  Upload,
  Copy,
  Trash2,
} from 'lucide-react';
import QRCode from 'qrcode';
import {
  GAME_CATALOG,
  deleteGamePreset,
  getDefaultMathDeck,
  listGamePresets,
  loadSavedGameConfig,
  type GameConfig,
  type GameDefinition,
  type GamePreset,
  type GameSourceKind,
} from './game-registry';
import { GameSetupPanel } from './GameSetupPanel';
import { GameImportAiModal } from './GameImportAiModal';
import { parseUploadedQuestionFile } from '@core/excel-question-io';
import { GameStageEngine } from './GameStageEngine';
import { GameArtworkBadge } from './GameGraphics';
import { DuckRaceActivity } from './DuckRaceActivity';
import { LiveOnlineHostView, LiveOnlinePlayerView } from './LiveOnlineArena';
import { TBSDAL } from '@core/firebase-dal';
import { audioEngine } from '@core/audio-engine';
import { idb, type GameResultEntry } from '@core/idb-store';
import { examToCanonicalQuestions, parseAnyInputToExam } from '@core/question-adapter';
import { readGameDeckHandoff } from '@core/sync-bus';
import { useWorkspaceStore } from '@/stores/workspace-store';
import type { TBSQuestion } from '@core/types';

type LobbyFilter = 'all' | 'act' | 'team' | 'online' | 'turn';

export const KhoGamePage: React.FC = () => {
  const urlParams = useMemo(() => {
    try {
      return new URLSearchParams(window.location.search);
    } catch {
      return new URLSearchParams();
    }
  }, []);
  const initialMode = urlParams.get('mode') === 'join' ? 'join' : 'lobby';

  const { activeGameDeck, activeGameDeckTitle, setActiveGameDeck, bankQuestions, addBankQuestions, toast } = useWorkspaceStore();

  const [view, setView] = useState<'lobby' | 'setup' | 'duck-race' | 'playing' | 'host' | 'join'>(initialMode);
  const [lobbyFilter, setLobbyFilter] = useState<LobbyFilter>('all');
  const [selectedGame, setSelectedGame] = useState<GameDefinition>(GAME_CATALOG[0]);
  const [setupInitialMode, setSetupInitialMode] = useState<'local' | 'online' | undefined>(undefined);
  const [setupInitialPreset, setSetupInitialPreset] = useState<GamePreset | null>(null);
  const [setupInitialSource, setSetupInitialSource] = useState<GameSourceKind | undefined>(() =>
    urlParams.get('source') === 'edumath' ? 'edumath' : undefined
  );
  const [activeConfig, setActiveConfig] = useState<GameConfig>(() => loadSavedGameConfig(GAME_CATALOG[0]));
  const [activeQuestions, setActiveQuestions] = useState<TBSQuestion[]>([]);

  const [presets, setPresets] = useState<GamePreset[]>(() => listGamePresets());
  const [recentResults, setRecentResults] = useState<GameResultEntry[]>([]);
  const [localFileQuestions, setLocalFileQuestions] = useState<TBSQuestion[]>([]);
  const [localFileName, setLocalFileName] = useState('');
  const [cloudCatalog, setCloudCatalog] = useState<Array<{ code: string; name: string; folder: string }>>([]);
  const [loadingCloudLobby, setLoadingCloudLobby] = useState(false);
  const [gameImportOpen, setGameImportOpen] = useState(false);
  const [musicOn, setMusicOn] = useState(audioEngine.musicEnabled);

  // Live RTDB Room Host states
  const [hostPin, setHostPin] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [joinPin] = useState(urlParams.get('pin') || '');

  useEffect(() => {
    if (urlParams.get('source') === 'edumath') {
      const handoff = readGameDeckHandoff();
      if (handoff?.questions?.length) {
        setActiveGameDeck(handoff.questions, handoff.title);
      }
    }
    TBSDAL.listExamCatalog().then(setCloudCatalog).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLobbyPickCloudExam = async (code: string) => {
    if (!code) return;
    setLoadingCloudLobby(true);
    try {
      const found = await TBSDAL.getExam(code);
      if (!found) {
        toast(`Không tải được đề ${code} từ Cloud.`, 'warning');
        return;
      }
      const qs = examToCanonicalQuestions(found);
      setActiveGameDeck(qs, `[${code}] ${found.meta.title}`);
      setSetupInitialSource('edumath');
      toast(`☁️ Đã nạp ${qs.length} câu từ đề Cloud "${found.meta.title}" — chọn bất kỳ Game nào để chơi ngay!`, 'success');
    } catch {
      toast('Lỗi tải đề từ Cloud.', 'error');
    } finally {
      setLoadingCloudLobby(false);
    }
  };

  useEffect(() => {
    if (view === 'lobby') {
      setPresets(listGamePresets());
      idb.gameResults
        .orderBy('at')
        .reverse()
        .limit(8)
        .toArray()
        .then(setRecentResults)
        .catch(() => {});
    }
  }, [view]);

  const filteredGames = useMemo(() => {
    if (lobbyFilter === 'act') return [];
    return GAME_CATALOG.filter((g) => {
      if (lobbyFilter === 'all') return true;
      if (lobbyFilter === 'online') return g.modes.includes('online');
      if (lobbyFilter === 'team') return g.tags.includes('Thi đấu đội') || g.tags.includes('2 đội');
      if (lobbyFilter === 'turn') return g.tags.includes('Theo lượt');
      return true;
    });
  }, [lobbyFilter]);

  const openGameSetup = (g: GameDefinition, mode?: 'local' | 'online', preset?: GamePreset | null, src?: GameSourceKind) => {
    audioEngine.play('click');
    setSelectedGame(g);
    setSetupInitialMode(mode);
    setSetupInitialPreset(preset || null);
    setSetupInitialSource(src);
    setView('setup');
  };

  const quickPlayGame = (g: GameDefinition) => {
    const saved = loadSavedGameConfig(g);
    const pool =
      saved.sourceKind === 'edumath' && activeGameDeck.length > 0
        ? activeGameDeck
        : saved.sourceKind === 'bank' && bankQuestions.length > 0
          ? bankQuestions
          : saved.sourceKind === 'local-file' && localFileQuestions.length > 0
            ? localFileQuestions
            : getDefaultMathDeck(g.id, saved.defaultGrade);
    const usable = pool.filter((q) => saved.types.includes(q.type));
    const finalDeck = usable.length > 0 ? usable : getDefaultMathDeck(g.id, saved.defaultGrade);
    setSelectedGame(g);
    setActiveConfig(saved);
    setActiveQuestions(finalDeck);
    setView('playing');
    audioEngine.play('go');
  };

  const launchOnlineHost = async (g: GameDefinition, cfg: GameConfig, qs: TBSQuestion[]) => {
    const pin = String(Math.floor(100000 + Math.random() * 900000));
    setSelectedGame(g);
    setActiveConfig(cfg);
    setActiveQuestions(qs);
    setHostPin(pin);
    const joinUrl = new URL(`./arena.html?mode=join&pin=${pin}`, window.location.href).href;
    QRCode.toDataURL(joinUrl, { width: 220 }).then(setQrDataUrl).catch(() => {});
    setView('host');
    try {
      await TBSDAL.createLiveRoom(
        pin,
        {
          gameId: g.id,
          title: g.name,
          kind: g.onlineKind || 'quiz',
          allowGuests: cfg.allowGuests,
          targetClass: cfg.targetClass,
          settings: cfg.params,
        },
        qs
      );
      toast(`Đã mở phòng đấu trực tuyến RTDB! Mã PIN: ${pin}`, 'success');
    } catch {
      toast(`Phòng chờ PIN ${pin} (Chế độ mô phỏng cục bộ — đăng nhập GV để đồng bộ RTDB)`, 'warning');
    }
  };

  const handleLobbyPickLocalFile = async (file: File) => {
    try {
      const { questions: list, exam } = await parseUploadedQuestionFile(file);
      if (list.length === 0) throw new Error('Không tìm thấy câu hỏi hợp lệ trong tệp.');
      setLocalFileQuestions(list);
      setLocalFileName(file.name);
      setActiveGameDeck(list, exam.meta.title || file.name);
      setSetupInitialSource('edumath');
      toast(`Đã nạp ${list.length} câu hỏi từ "${file.name}" — chọn bất kỳ Game nào để chơi ngay!`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Không đọc được tệp câu hỏi.', 'error');
    }
  };

  if (view === 'duck-race') {
    return <DuckRaceActivity onBack={() => setView('lobby')} />;
  }

  if (view === 'setup') {
    return (
      <GameSetupPanel
        game={selectedGame}
        initialPreset={setupInitialPreset}
        initialMode={setupInitialMode}
        initialSourceKind={setupInitialSource}
        localFileQuestions={localFileQuestions}
        localFileName={localFileName}
        onLoadedLocalFile={(qs, name) => {
          setLocalFileQuestions(qs);
          setLocalFileName(name);
        }}
        onBack={() => setView('lobby')}
        onStartLocal={(cfg, qs) => {
          setActiveConfig(cfg);
          setActiveQuestions(qs);
          setView('playing');
          audioEngine.play('go');
        }}
        onStartOnline={(cfg, qs) => {
          launchOnlineHost(selectedGame, cfg, qs);
        }}
      />
    );
  }

  if (view === 'playing') {
    const teamList = activeConfig.teamNames.slice(0, activeConfig.teamCount).map((n, i) => n.trim() || `Đội ${i + 1}`);
    return (
      <GameStageEngine
        game={selectedGame}
        questions={activeQuestions}
        teamNames={teamList}
        config={activeConfig}
        onBackToSetup={() => setView('setup')}
        onExit={() => setView('lobby')}
      />
    );
  }

  if (view === 'host') {
    return (
      <LiveOnlineHostView
        pin={hostPin}
        qrDataUrl={qrDataUrl}
        game={selectedGame}
        config={activeConfig}
        questions={activeQuestions}
        onClose={() => setView('lobby')}
      />
    );
  }

  if (view === 'join') {
    return <LiveOnlinePlayerView initialPin={joinPin} onExit={() => setView('lobby')} />;
  }

  return (
    <div className="space-y-6 tbs-fade-up">
      {/* Edu-Arcade Hero Arena Banner */}
      <div className="tbs-hero-arena rounded-3xl p-5 sm:p-7 text-white flex flex-wrap items-center justify-between gap-4">
        <div className="tbs-hero-grid" />
        <div className="relative z-10 space-y-1.5 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-extrabold bg-white/15 border border-white/20 text-amber-200">
            <Gamepad2 className="w-3.5 h-3.5" /> GAMES MATH FUN TBS • 14 TRÒ CHƠI × 7 KHỐI (6–12)
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
            Sân Chơi Tri Thức — <span className="tbs-shimmer-text">Đấu Trí EduMath TBS</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-200/90 leading-relaxed">
            Thiết lập linh hoạt từng trò chơi như bản V3 (Preset soạn sẵn, chia đội theo lớp, thông số riêng, 4 nguồn đề) kết hợp động cơ{' '}
            <strong>KaTeX + CAS + 2D/3D</strong> và phòng đấu <strong>PIN 6 số / QR</strong>!
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMusicOn(audioEngine.toggleMusic())}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold border transition ${
              musicOn ? 'bg-pink-600 border-pink-400 text-white shadow-lg' : 'bg-white/12 border-white/25 text-white hover:bg-white/20'
            }`}
          >
            <Music className="w-3.5 h-3.5" /> {musicOn ? 'Nhạc nền: BẬT' : 'Nhạc nền: TẮT'}
          </button>
          <button type="button" onClick={() => setView('duck-race')} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold tbs-btn-gold">
            🦆 Đua Vịt Gọi Tên
          </button>
          <button type="button" onClick={() => setView('join')} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold tbs-btn-emerald">
            <QrCode className="w-3.5 h-3.5" /> Nhập PIN Thi Đấu
          </button>
        </div>
      </div>

      {/* Category Filter Bar + Quick Studio Deck & Local File Pill */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ['all', 'Tất cả (14+1)'],
              ['team', 'Thi đấu đội'],
              ['online', 'Trực tuyến (LIVE PIN)'],
              ['turn', 'Theo lượt'],
              ['act', 'Hoạt động (Đua vịt)'],
            ] as Array<[LobbyFilter, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setLobbyFilter(id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition ${
                lobbyFilter === id
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'tbs-glass text-slate-600 dark:text-slate-300 hover:border-indigo-400'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-200 font-bold border border-indigo-200/80 dark:border-indigo-800">
            ✨ Đề sẵn sàng: {activeGameDeck.length} câu ({activeGameDeckTitle.slice(0, 26)})
          </span>
          {cloudCatalog.length > 0 && (
            <select
              defaultValue=""
              disabled={loadingCloudLobby}
              onChange={(e) => {
                handleLobbyPickCloudExam(e.target.value);
                e.target.value = '';
              }}
              className="px-3 py-1.5 rounded-xl font-bold tbs-glass border border-sky-300 dark:border-sky-700 bg-white dark:bg-slate-900 max-w-[230px] truncate"
            >
              <option value="">
                {loadingCloudLobby ? '⏳ Đang tải đề Cloud...' : `☁️ Nạp đề Cloud (${cloudCatalog.length} đề)`}
              </option>
              {cloudCatalog.map((c) => (
                <option key={c.code} value={c.code}>
                  [{c.code}] {c.name}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => setGameImportOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl font-extrabold bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-sm hover:brightness-110"
          >
            <Sparkles className="w-3.5 h-3.5" /> Nhập Đề / AI / Excel 15 Cột
          </button>
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold tbs-glass hover:border-indigo-400 cursor-pointer">
            <Upload className="w-3.5 h-3.5 text-emerald-600" />
            {localFileName ? `File: ${localFileName} (${localFileQuestions.length})` : 'Nạp Excel / JSON / TeX'}
            <input
              type="file"
              accept=".xlsx,.xls,.csv,.json,.tex,.txt"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && handleLobbyPickLocalFile(e.target.files[0])}
            />
          </label>
        </div>
      </div>

      {/* Saved Presets Strip (V3 Quick Launch!) */}
      {presets.length > 0 && (
        <div className="tbs-glass rounded-3xl p-4 sm:p-5 space-y-3 border-l-4 border-amber-500">
          <div className="flex items-center justify-between">
            <div className="text-xs font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" /> Cấu Hình Soạn Sẵn ({presets.length}) — Bấm là vào trận!
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {presets.map((p) => {
              const g = GAME_CATALOG.find((x) => x.id === p.gameId);
              if (!g) return null;
              return (
                <div
                  key={p.id}
                  className="p-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-900/75 flex items-center justify-between gap-2 hover:border-indigo-400 transition"
                >
                  <button
                    type="button"
                    onClick={() => openGameSetup(g, p.cfg.mode, p)}
                    className="flex items-center gap-2.5 text-left min-w-0 flex-1"
                  >
                    <span className="text-xl shrink-0">{g.icon}</span>
                    <div className="min-w-0">
                      <div className="font-extrabold text-xs text-slate-900 dark:text-white truncate">{p.name}</div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {g.name} • {p.cfg.mode === 'online' ? 'Trực tuyến' : `${p.cfg.teamCount} đội`}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPresets(deleteGamePreset(p.id));
                      toast('Đã xóa cấu hình mẫu.', 'info');
                    }}
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/60"
                    title="Xóa mẫu"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 14-Game + Activity Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
        {filteredGames.map((g, idx) => (
          <div key={g.id} className="tbs-arcade-card p-4 flex flex-col justify-between gap-4 overflow-hidden">
            <div
              className="h-1.5 absolute top-0 left-0 right-0"
              style={{ background: `linear-gradient(90deg, ${g.accent}, ${g.accent2})` }}
            />
            <div
              onClick={() => openGameSetup(g)}
              className="flex items-start gap-3.5 pt-1 cursor-pointer group"
              title="Bấm để mở màn hình thiết lập chi tiết trò chơi"
            >
              <div
                className="w-16 h-16 rounded-2xl flex items-center justify-center shrink-0 p-1 shadow-inner relative group-hover:scale-105 transition"
                style={{ background: `radial-gradient(circle, ${g.accent}28 0%, transparent 72%)` }}
              >
                <GameArtworkBadge game={g} size="md" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800">
                    #{idx + 1}
                  </span>
                  {g.onlineKind && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> LIVE RTDB
                    </span>
                  )}
                </div>
                <h3 className="font-black text-sm mt-1.5 leading-snug group-hover:text-indigo-600 dark:group-hover:text-indigo-300 transition">
                  {g.name}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed line-clamp-2">
                  {g.subtitle}
                </p>
              </div>
            </div>

            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => openGameSetup(g, 'local')}
                className="flex-1 py-2 rounded-xl text-xs font-extrabold tbs-btn-primary flex items-center justify-center gap-1.5"
                title="Mở bảng cấu hình chi tiết (số đội, thông số, nguồn đề, trộn câu)"
              >
                <Sliders className="w-3.5 h-3.5" /> Thiết lập &amp; Chơi
              </button>
              <button
                type="button"
                onClick={() => quickPlayGame(g)}
                className="px-2.5 py-2 rounded-xl text-xs font-extrabold bg-slate-100 hover:bg-indigo-100 dark:bg-slate-800 dark:hover:bg-indigo-950 text-indigo-700 dark:text-indigo-200"
                title="Chơi nhanh bằng cấu hình đã lưu gần nhất"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
              </button>
              {g.onlineKind && (
                <button
                  type="button"
                  onClick={() => openGameSetup(g, 'online')}
                  className="px-3 py-2 rounded-xl text-xs font-extrabold tbs-btn-emerald flex items-center gap-1"
                  title="Thiết lập & tạo phòng thi đấu trực tuyến qua mã PIN & QR"
                >
                  <Sparkles className="w-3.5 h-3.5" /> PIN
                </button>
              )}
            </div>
          </div>
        ))}

        {/* Special Activity Card: Duck Race Name Picker */}
        {(lobbyFilter === 'all' || lobbyFilter === 'act') && (
          <div className="tbs-arcade-card p-4 flex flex-col justify-between gap-4 overflow-hidden">
            <div className="h-1.5 absolute top-0 left-0 right-0 bg-gradient-to-r from-amber-500 to-yellow-400" />
            <div onClick={() => setView('duck-race')} className="flex items-start gap-3.5 pt-1 cursor-pointer group">
              <div className="w-16 h-16 rounded-2xl bg-amber-100/80 dark:bg-amber-950/50 flex items-center justify-center shrink-0 p-1.5 shadow-inner">
                <img src="/sprites/duck.png" alt="Đua vịt gọi tên" className="w-13 h-13 object-contain drop-shadow-md" />
              </div>
              <div className="min-w-0">
                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200">
                  Hoạt động • Không cần đề
                </span>
                <h3 className="font-black text-sm mt-1.5 leading-snug group-hover:text-amber-600 transition">
                  🦆 Đua Vịt Gọi Tên Lớp Học
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                  Nhập danh sách lớp để thả đàn vịt bơi đua chọn ngẫu nhiên học sinh lên bảng cực sôi động!
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setView('duck-race')}
              className="w-full py-2 rounded-xl text-xs font-extrabold tbs-btn-gold flex items-center justify-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5 fill-current" /> Mở Đua Vịt Gọi Tên
            </button>
          </div>
        )}
      </div>

      {/* Recent Game Leaderboard & Match History (from IndexedDB) */}
      {recentResults.length > 0 && (
        <div className="tbs-glass rounded-3xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-extrabold text-sm flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-500" /> Lịch Sử Trận Đấu & Bảng Vàng KhoGame
            </h2>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold text-slate-500">{recentResults.length} trận gần nhất</span>
              <button
                type="button"
                onClick={async () => {
                  if (!window.confirm('Xóa toàn bộ lịch sử trận đấu trò chơi trên máy này?')) return;
                  await idb.gameResults.clear().catch(() => {});
                  setRecentResults([]);
                  toast('Đã xóa lịch sử trận đấu cục bộ.', 'info');
                }}
                className="text-[11px] font-bold text-rose-600 hover:underline"
              >
                Xóa lịch sử
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
            {recentResults.map((r, i) => (
              <div
                key={r.id ?? i}
                className="p-3.5 rounded-2xl bg-white/90 dark:bg-slate-900/75 border border-slate-200 dark:border-slate-800 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-1">
                  <div className="font-extrabold text-indigo-600 dark:text-indigo-400 truncate">{r.gameName || r.gameId}</div>
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold shrink-0 ${
                    (r.gameName || '').includes('LIVE PIN')
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}>
                    {(r.gameName || '').includes('LIVE PIN') ? 'LIVE' : 'Lớp'}
                  </span>
                </div>
                <div className="font-black text-slate-900 dark:text-white">👑 {r.winner || '—'}</div>
                <div className="space-y-0.5 pt-1 border-t border-slate-100 dark:border-slate-800">
                  {(r.players || []).slice(0, 3).map((pl, pi) => (
                    <div key={pi} className="text-[11px] text-slate-600 dark:text-slate-400 flex justify-between">
                      <span className="truncate">#{pi + 1} {pl.name}</span>
                      <strong className="font-mono">{pl.score}đ</strong>
                    </div>
                  ))}
                </div>
                <div className="text-[10px] text-slate-400 text-right">
                  {new Date(r.at).toLocaleString('vi-VN')}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <GameImportAiModal
        open={gameImportOpen}
        currentDeck={activeGameDeck}
        currentDeckTitle={activeGameDeckTitle}
        onClose={() => setGameImportOpen(false)}
        onImportQuestions={(qs, deckTitle, opts) => {
          setActiveGameDeck(qs, deckTitle);
          setLocalFileQuestions(qs);
          setLocalFileName(deckTitle);
          setSetupInitialSource('edumath');
          if (opts?.alsoSaveToBank && qs.length > 0) {
            addBankQuestions(qs);
            TBSDAL.saveQuestionsToBank(qs).catch(() => {});
          }
          toast(`🎮 Đã nạp ${qs.length} câu hỏi "${deckTitle}" — chọn bất kỳ trò chơi nào để vào trận!`, 'success');
        }}
      />
    </div>
  );
};
