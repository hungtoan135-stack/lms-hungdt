import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Radio,
  Copy,
  Users,
  Play,
  SkipForward,
  Eye,
  Trophy,
  Clock,
  CheckCircle2,
  XCircle,
  Flame,
  QrCode,
  ArrowRight,
  ExternalLink,
  Send,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { MathContent, QuestionImageView } from '@/components/MathContent';
import { InteractivePlotView, InteractiveSolidView } from '@/components/InteractiveFigure';
import { TBSDAL } from '@core/firebase-dal';
import { idb } from '@core/idb-store';
import { audioEngine } from '@core/audio-engine';
import { resolveCorrectOptionIndex } from '@core/grading-engine';
import { checkMathEquivalence } from '@math/cas-engine';
import { stripOptionPrefix } from '@math/math-renderer';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { useAuthStore } from '@/stores/auth-store';
import {
  KahootArenaStage,
  MillionaireStudioStage,
  OlympiaMountainStage,
  ThemedRaceArena,
  TugOfWarArena,
} from './GameGraphics';
import type { GameConfig, GameDefinition } from './game-registry';
import type { TBSQuestion } from '@core/types';

export interface LivePlayerRecord {
  pid: string;
  name: string;
  avatar?: string;
  score: number;
  correct: number;
  wrong: number;
  streak: number;
  lastQi?: number;
  lastAnswer?: string | number;
  lastCorrect?: boolean;
  lastDelta?: number;
  online?: boolean;
}

type LivePhase = 'lobby' | 'question' | 'reveal' | 'ended';

const PLAYER_AVATARS = ['🎓', '🚀', '🦊', '🐯', '⚡', '🦁', '🐼', '🏆'];

// =========================================================================
// 1. HOST LIVE RTDB CONTROL STAGE (Teacher / Projector)
// =========================================================================
interface LiveOnlineHostViewProps {
  pin: string;
  qrDataUrl: string;
  game: GameDefinition;
  config: GameConfig;
  questions: TBSQuestion[];
  onClose: () => void;
}

export const LiveOnlineHostView: React.FC<LiveOnlineHostViewProps> = ({
  pin,
  qrDataUrl,
  game,
  config,
  questions,
  onClose,
}) => {
  const { toast } = useWorkspaceStore();

  const [phase, setPhase] = useState<LivePhase>('lobby');
  const [qi, setQi] = useState(0);
  // Fixed minutes-vs-seconds bug: only read `qtime` (seconds), never Race/Tug `time` (minutes)!
  const rawQtime = Number(config.params?.qtime);
  const questionDuration = Math.max(10, Math.min(120, Number.isFinite(rawQtime) && rawQtime >= 5 ? rawQtime : 25));
  const [timeLeft, setTimeLeft] = useState(questionDuration);
  const [players, setPlayers] = useState<LivePlayerRecord[]>([]);
  const savedResultRef = useRef(false);

  const curQ = questions[qi];
  const joinUrl = new URL(`./arena.html?mode=join&pin=${pin}`, window.location.href).href;

  // Subscribe to RTDB room players in real time
  useEffect(() => {
    if (!pin) return;
    try {
      return TBSDAL.watchLiveRoom(pin, (data) => {
        const playersObj = (data?.players || {}) as Record<string, Partial<LivePlayerRecord>>;
        const list: LivePlayerRecord[] = Object.entries(playersObj).map(([pid, p]) => ({
          pid,
          name: String(p.name || pid),
          avatar: p.avatar || '🎓',
          score: Number(p.score || 0),
          correct: Number(p.correct || 0),
          wrong: Number(p.wrong || 0),
          streak: Number(p.streak || 0),
          lastQi: typeof p.lastQi === 'number' ? p.lastQi : undefined,
          lastAnswer: p.lastAnswer,
          lastCorrect: Boolean(p.lastCorrect),
          lastDelta: Number(p.lastDelta || 0),
          online: p.online !== false,
        }));
        list.sort((a, b) => b.score - a.score || b.correct - a.correct);
        setPlayers(list);
      });
    } catch {
      return;
    }
  }, [pin]);

  const answeredThisQ = useMemo(() => players.filter((p) => p.lastQi === qi), [players, qi]);

  const mcDistribution = useMemo(() => {
    const counts = [0, 0, 0, 0];
    answeredThisQ.forEach((p) => {
      const idx = Number(p.lastAnswer);
      if (Number.isInteger(idx) && idx >= 0 && idx < 4) counts[idx]++;
    });
    return counts;
  }, [answeredThisQ]);

  const broadcastQuestion = async (nextIdx: number) => {
    const startAt = Date.now();
    setQi(nextIdx);
    setTimeLeft(questionDuration);
    setPhase('question');
    audioEngine.play('go');
    try {
      await TBSDAL.updateLiveRoomState(pin, 'meta', { status: 'playing' });
      await TBSDAL.updateLiveRoomState(pin, 'state', {
        phase: 'question',
        qi: nextIdx,
        startAt,
        dur: questionDuration,
      });
    } catch {}
  };

  const revealCurrentAnswer = async () => {
    setPhase('reveal');
    audioEngine.play('bell');
    try {
      await TBSDAL.updateLiveRoomState(pin, 'state', {
        phase: 'reveal',
        qi,
      });
    } catch {}
  };

  const finishMatch = async () => {
    setPhase('ended');
    audioEngine.play('win');
    confetti({ particleCount: 110, spread: 80, origin: { y: 0.55 } });
    try {
      await TBSDAL.updateLiveRoomState(pin, 'state', { phase: 'ended', qi });
      await TBSDAL.updateLiveRoomState(pin, 'meta', { status: 'ended', endedAt: Date.now() });
    } catch {}

    if (!savedResultRef.current && players.length > 0) {
      savedResultRef.current = true;
      idb.gameResults
        .add({
          gameId: game.id,
          gameName: `${game.name} (LIVE PIN ${pin})`,
          mode: 'online',
          at: new Date().toISOString(),
          winner: players[0]?.name || '—',
          players: players.slice(0, 12).map((p, idx) => ({
            name: p.name,
            score: p.score,
            correct: p.correct,
            wrong: p.wrong,
            rank: idx + 1,
          })),
        })
        .catch(() => {});
    }
  };

  // Pure countdown timer during question phase (no side effects inside state updater!)
  useEffect(() => {
    if (phase !== 'question') return;
    const id = window.setInterval(() => {
      setTimeLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, qi]);

  useEffect(() => {
    if (phase === 'question' && timeLeft === 0) {
      revealCurrentAnswer();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, timeLeft]);

  const handleCloseRoom = () => {
    TBSDAL.closeLiveRoom(pin).catch(() => {});
    onClose();
  };

  // ---------------- LOBBY PHASE ----------------
  if (phase === 'lobby') {
    return (
      <div className="tbs-glass rounded-3xl p-6 max-w-4xl mx-auto space-y-5 text-center shadow-xl tbs-fade-up">
        <div className="flex flex-wrap justify-between items-center gap-2">
          <span className="text-xs font-extrabold px-3 py-1 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-200">
            <Radio className="w-3.5 h-3.5 inline mr-1 animate-pulse" /> Phòng Đấu Trực Tuyến RTDB — {game.name} ({questions.length} câu)
          </span>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800">
              {config.allowGuests ? '🛡️ Cho phép khách tự do' : `🔒 Chỉ lớp ${config.targetClass || 'chính quy'}`}
            </span>
            <button
              type="button"
              onClick={handleCloseRoom}
              className="px-3 py-1 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-700 hover:bg-rose-50 hover:text-rose-600"
            >
              Đóng phòng
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-center py-2">
          <div className="space-y-3">
            <div className="text-xs uppercase font-extrabold tracking-wider text-slate-500">Mã PIN Tham Gia (6 chữ số)</div>
            <div className="text-5xl sm:text-6xl font-black tracking-widest text-indigo-600 dark:text-indigo-400 font-mono">
              {pin}
            </div>
            <div className="text-xs text-slate-500">
              Học sinh mở <strong>KhoGame → Nhập PIN</strong> hoặc quét mã QR bên cạnh để thi đấu trực tiếp!
            </div>
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(joinUrl);
                    toast('Đã sao chép link tham gia phòng đấu!', 'success');
                  } catch {}
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
              >
                <Copy className="w-3.5 h-3.5" /> Sao chép link
              </button>
              <a
                href={joinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
              >
                <ExternalLink className="w-3.5 h-3.5" /> Mở thử Tab Học sinh
              </a>
            </div>
          </div>
          {qrDataUrl && <img src={qrDataUrl} alt="QR Join" className="w-48 h-48 mx-auto rounded-2xl border p-2 bg-white shadow-md" />}
        </div>

        <div className="p-4 rounded-2xl bg-slate-100/80 dark:bg-slate-800/70 text-left space-y-2.5">
          <div className="flex items-center justify-between text-xs font-extrabold">
            <span className="inline-flex items-center gap-1.5">
              <Users className="w-4 h-4 text-indigo-600" /> Thí sinh đã vào phòng ({players.length})
            </span>
            <span className="text-[11px] text-slate-500">Thời gian mỗi câu: {questionDuration}s</span>
          </div>
          {players.length === 0 ? (
            <div className="text-xs text-slate-400 py-3 text-center">
              Đang chờ học sinh quét QR hoặc nhập PIN {pin}... (Giáo viên vẫn có thể bấm Bắt đầu ngay để trình chiếu!)
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {players.map((p) => (
                <span key={p.pid} className="px-3 py-1.5 rounded-full bg-white dark:bg-slate-900 text-xs font-extrabold shadow-sm border border-slate-200 dark:border-slate-700">
                  {p.avatar || '🎓'} {p.name}
                </span>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => broadcastQuestion(0)}
          className="px-8 py-3.5 rounded-2xl text-sm font-black tbs-btn-primary shadow-xl inline-flex items-center gap-2"
        >
          <Play className="w-4 h-4 fill-current" /> Bắt Đầu Trận Đấu Live ({questions.length} câu)
        </button>
      </div>
    );
  }

  // ---------------- ENDED PODIUM PHASE ----------------
  if (phase === 'ended') {
    const top3 = players.slice(0, 3);
    return (
      <div className="tbs-glass rounded-3xl p-6 sm:p-8 max-w-4xl mx-auto space-y-6 text-center shadow-2xl tbs-fade-up">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-amber-100 text-amber-800">
            <Trophy className="w-4 h-4" /> KẾT QUẢ CHUNG CUỘC — {game.name.toUpperCase()} (PIN {pin})
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
            🏆 Bảng Vàng Vinh Danh Trực Tuyến
          </h2>
        </div>

        {top3.length > 0 ? (
          <div className="grid grid-cols-3 gap-4 max-w-xl mx-auto items-end pt-4">
            {[top3[1], top3[0], top3[2]].map((p, idx) => {
              const rank = idx === 1 ? 1 : idx === 0 ? 2 : 3;
              const barH =
                rank === 1
                  ? 'h-40 bg-gradient-to-t from-amber-600 via-amber-500 to-yellow-300'
                  : rank === 2
                    ? 'h-30 bg-gradient-to-t from-slate-500 via-slate-400 to-slate-200'
                    : 'h-24 bg-gradient-to-t from-orange-700 via-orange-500 to-amber-400';
              return (
                <div key={idx} className="text-center">
                  {p ? (
                    <>
                      <div className="text-2xl">{rank === 1 ? '👑' : rank === 2 ? '🥈' : '🥉'}</div>
                      <div className="font-black text-sm truncate">{p.avatar} {p.name}</div>
                      <div className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400 mb-1.5">{p.score}đ</div>
                    </>
                  ) : (
                    <div className="text-xs text-slate-400 mb-1.5">—</div>
                  )}
                  <div className={`${barH} rounded-t-2xl flex items-center justify-center text-white font-black text-3xl shadow-xl`}>
                    #{rank}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-sm text-slate-400 py-6">Chưa có thí sinh nào ghi điểm trong phòng này.</div>
        )}

        {players.length > 0 && (
          <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 text-left">
            <table className="w-full text-xs">
              <thead className="bg-slate-100 dark:bg-slate-800">
                <tr>
                  <th className="py-2.5 px-3">#</th>
                  <th className="py-2.5 px-3">Thí sinh</th>
                  <th className="py-2.5 px-3 text-center">Đúng / Sai</th>
                  <th className="py-2.5 px-3 text-right">Tổng điểm</th>
                </tr>
              </thead>
              <tbody>
                {players.map((p, idx) => (
                  <tr key={p.pid} className="border-t border-slate-100 dark:border-slate-800">
                    <td className="py-2 px-3 font-black">{idx + 1}</td>
                    <td className="py-2 px-3 font-bold">{p.avatar} {p.name}</td>
                    <td className="py-2 px-3 text-center">
                      <span className="text-emerald-600 font-bold">{p.correct}</span> / <span className="text-rose-500">{p.wrong}</span>
                    </td>
                    <td className="py-2 px-3 text-right font-black text-indigo-600">{p.score}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex justify-center gap-3">
          <button type="button" onClick={handleCloseRoom} className="px-6 py-2.5 rounded-2xl text-xs font-extrabold tbs-btn-primary">
            Đóng phòng & Quay lại Sảnh
          </button>
        </div>
      </div>
    );
  }

  // ---------------- QUESTION & REVEAL LIVE HOST STAGE ----------------
  const correctIdx = curQ?.type === 'MC' ? resolveCorrectOptionIndex(curQ) : -1;
  const pctTime = Math.max(0, Math.round((timeLeft / questionDuration) * 100));

  return (
    <div className="max-w-6xl mx-auto space-y-4 tbs-fade-up">
      {/* Live Host Control Bar */}
      <div className="tbs-glass rounded-2xl p-3.5 sm:px-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="px-3 py-1 rounded-xl bg-slate-900 text-amber-300 font-mono font-black text-xs">
            PIN: {pin}
          </span>
          <span className="px-3 py-1 rounded-xl bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200 font-black text-xs">
            Câu {qi + 1} / {questions.length}
          </span>
          <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-xl font-mono font-black text-xs ${
            timeLeft <= 5 && phase === 'question' ? 'bg-rose-600 text-white animate-pulse' : 'bg-emerald-100 text-emerald-800'
          }`}>
            <Clock className="w-3.5 h-3.5" /> {phase === 'question' ? `${timeLeft}s` : 'Hết giờ'}
          </span>
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-sky-100 text-sky-800 font-extrabold text-xs">
            <Users className="w-3.5 h-3.5" /> Đã trả lời: {answeredThisQ.length} / {players.length}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {phase === 'question' ? (
            <button
              type="button"
              onClick={revealCurrentAnswer}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold tbs-btn-gold"
            >
              <Eye className="w-3.5 h-3.5" /> Hiện Đáp Án Ngay
            </button>
          ) : qi < questions.length - 1 ? (
            <button
              type="button"
              onClick={() => broadcastQuestion(qi + 1)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold tbs-btn-primary"
            >
              Câu tiếp theo <SkipForward className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={finishMatch}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold tbs-btn-emerald"
            >
              <Trophy className="w-3.5 h-3.5" /> Tổng kết & Trao giải
            </button>
          )}
          <button
            type="button"
            onClick={finishMatch}
            className="px-3 py-2 rounded-xl text-xs font-bold border border-rose-300 text-rose-600 hover:bg-rose-50"
          >
            Kết thúc
          </button>
        </div>
      </div>

      {/* Countdown Progress Ribbon */}
      {phase === 'question' && (
        <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-emerald-500 via-amber-400 to-rose-500 transition-all duration-1000"
            style={{ width: `${pctTime}%` }}
          />
        </div>
      )}

      {/* Distinct Archetype Live Visual Stage (Race / Tug / Olympia / Millionaire / Kahoot) */}
      {players.length > 0 && game.archetype === 'race' && (
        <ThemedRaceArena
          game={game}
          teams={players.slice(0, 4).map((p) => `${p.avatar || '🚀'} ${p.name}`)}
          progress={players.slice(0, 4).map((p) => p.correct)}
          goalSteps={Math.max(5, questions.length)}
          activeTeam={0}
        />
      )}
      {players.length >= 2 && game.archetype === 'tug' && (
        <TugOfWarArena
          team0={`${players[0].avatar || '🔵'} ${players[0].name}`}
          team1={`${players[1].avatar || '🔴'} ${players[1].name}`}
          tugDelta={Math.max(-5, Math.min(5, players[1].correct - players[0].correct))}
          tugGap={5}
          activeTeam={0}
        />
      )}
      {game.archetype === 'olympia' && (
        <OlympiaMountainStage qIndex={qi} hopeStar={false} totalQuestions={questions.length} />
      )}
      {game.archetype === 'millionaire' && (
        <MillionaireStudioStage
          qIndex={qi}
          ladder={[100, 200, 300, 500, 1000, 2000, 4000, 8000, 16000, 32000, 64000, 125000]}
        />
      )}
      {players.length > 0 && game.archetype === 'kahoot' && (
        <KahootArenaStage
          teams={players.slice(0, 5).map((p) => `${p.avatar || '⚡'} ${p.name}`)}
          scores={players.slice(0, 5).map((p) => p.score)}
          streak={players[0]?.streak || 0}
          qTimeLeft={timeLeft}
          perQuestionTime={questionDuration}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Live Question Projector Card */}
        <div className="lg:col-span-8 tbs-glass rounded-3xl p-6 space-y-5">
          {curQ && (
            <>
              <div className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white leading-relaxed">
                <MathContent content={curQ.text} />
              </div>
              {curQ.image && <QuestionImageView image={curQ.image} />}
              {curQ.plot && <InteractivePlotView config={curQ.plot} height={280} />}
              {curQ.solid && <InteractiveSolidView config={curQ.solid} height={280} />}

              {curQ.type === 'MC' && curQ.options && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {curQ.options.map((opt, oi) => {
                    const isAns = phase === 'reveal' && oi === correctIdx;
                    const votePct =
                      answeredThisQ.length > 0 ? Math.round((mcDistribution[oi] / answeredThisQ.length) * 100) : 0;
                    return (
                      <div
                        key={oi}
                        className={`tbs-opt-card tbs-opt-${oi % 4} p-4 rounded-2xl space-y-2 ${
                          isAns ? 'ring-4 ring-emerald-500 scale-[1.01]' : phase === 'reveal' ? 'opacity-65' : ''
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span className="tbs-opt-key w-10 h-10 rounded-xl flex items-center justify-center font-black text-base shrink-0">
                            {['A', 'B', 'C', 'D'][oi]}
                          </span>
                          <div className="text-base font-bold flex-1 min-w-0">
                            <MathContent content={stripOptionPrefix(opt)} inline />
                          </div>
                          {isAns && <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />}
                        </div>
                        {phase === 'reveal' && (
                          <div className="space-y-0.5 pt-1">
                            <div className="flex justify-between text-[11px] font-bold">
                              <span>{mcDistribution[oi]} thí sinh chọn</span>
                              <span>{votePct}%</span>
                            </div>
                            <div className="h-1.5 rounded-full bg-black/10 overflow-hidden">
                              <div className="h-full bg-indigo-600" style={{ width: `${votePct}%` }} />
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {curQ.type === 'SA' && phase === 'reveal' && (
                <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border-2 border-emerald-300 text-base font-black text-emerald-800 dark:text-emerald-200">
                  ✅ Đáp án chuẩn: <MathContent content={curQ.answer || ''} inline />
                </div>
              )}

              {phase === 'reveal' && curQ.explanation && (
                <div className="p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/35 border border-indigo-200 dark:border-indigo-800 text-sm">
                  <strong className="text-indigo-700 dark:text-indigo-300">Lời giải nhanh: </strong>
                  <MathContent content={curQ.explanation} />
                </div>
              )}
            </>
          )}
        </div>

        {/* Right: Realtime Live Leaderboard */}
        <div className="lg:col-span-4 tbs-glass rounded-3xl p-5 space-y-3 h-fit">
          <h3 className="font-black text-sm flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5">
              <Trophy className="w-4 h-4 text-amber-500" /> Bảng Xếp Hạng Trực Tiếp
            </span>
            <span className="text-xs text-slate-400">{players.length} HS</span>
          </h3>
          {players.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">Chưa có thí sinh kết nối...</div>
          ) : (
            <div className="space-y-2 max-h-[56vh] overflow-y-auto pr-1">
              {players.slice(0, 15).map((p, idx) => (
                <div
                  key={p.pid}
                  className="p-2.5 rounded-2xl bg-white/90 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-6 h-6 rounded-lg bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-200 font-black flex items-center justify-center shrink-0">
                      {idx === 0 ? '👑' : idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="font-extrabold truncate">{p.avatar} {p.name}</div>
                      <div className="text-[10px] text-slate-500 flex items-center gap-1.5">
                        <span>Đúng {p.correct}</span>
                        {p.streak >= 2 && (
                          <span className="text-orange-600 font-black inline-flex items-center gap-0.5">
                            <Flame className="w-3 h-3" /> x{p.streak}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-black text-sm text-indigo-600 dark:text-indigo-400">{p.score}</div>
                    {p.lastQi === qi && (
                      <div className={`text-[10px] font-bold ${phase === 'reveal' ? (p.lastCorrect ? 'text-emerald-600' : 'text-rose-500') : 'text-sky-600'}`}>
                        {phase === 'reveal' ? (p.lastCorrect ? `+${p.lastDelta || 0}` : 'Sai') : 'Đã chọn'}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// =========================================================================
// 2. STUDENT LIVE RTDB PLAYER VIEW (Phone / Tablet / Laptop)
// =========================================================================
interface LiveOnlinePlayerViewProps {
  initialPin?: string;
  onExit: () => void;
}

export const LiveOnlinePlayerView: React.FC<LiveOnlinePlayerViewProps> = ({ initialPin = '', onExit }) => {
  const { toast } = useWorkspaceStore();

  const [pin, setPin] = useState(initialPin);
  const [name, setName] = useState('');
  const { session } = useAuthStore();
  const [classCode, setClassCode] = useState(session?.student?.cls || '');
  const [avatar, setAvatar] = useState(PLAYER_AVATARS[0]);
  const [pid, setPid] = useState('');
  const [joined, setJoined] = useState(false);
  const [roomData, setRoomData] = useState<Record<string, unknown> | null>(null);
  const [saInput, setSaInput] = useState('');
  const [tfDraft, setTfDraft] = useState<Record<number, boolean>>({});
  const [answeredQi, setAnsweredQi] = useState<number>(-1);
  const [lastFeedback, setLastFeedback] = useState<{ correct: boolean; delta: number; official: string } | null>(null);

  const unsubRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      if (unsubRef.current) unsubRef.current();
    };
  }, []);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPin = pin.trim();
    const cleanName = name.trim();
    if (!cleanPin || !cleanName) return;
    const newPid = `p_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    try {
      const res = await TBSDAL.joinLiveRoom(cleanPin, newPid, {
        name: cleanName,
        avatar,
        classCode: classCode.trim() || session?.student?.cls || '',
        verifiedStudentId: session?.role === 'student' && session.verified ? session.student?.id : undefined,
      });
      if (!res.ok) {
        toast(res.reason || `Không tìm thấy phòng đấu với mã PIN ${cleanPin}!`, 'error');
        return;
      }
      setPid(newPid);
      setJoined(true);
      audioEngine.play('go');
      toast(`🎉 Đã vào phòng ${cleanPin}! Hãy chờ Giáo viên bấm Bắt đầu.`, 'success');
      if (unsubRef.current) unsubRef.current();
      unsubRef.current = TBSDAL.watchLiveRoom(cleanPin, (data) => {
        setRoomData(data);
      });
    } catch {
      toast('Không thể kết nối RTDB — kiểm tra mạng hoặc cấu hình Firebase.', 'error');
    }
  };

  const stateObj = (roomData?.state || {}) as { phase?: LivePhase; qi?: number; startAt?: number; dur?: number };
  const metaObj = (roomData?.meta || {}) as { title?: string; status?: string };
  const roomQuestions = (Array.isArray(roomData?.questions) ? roomData.questions : []) as TBSQuestion[];
  const playersObj = (roomData?.players || {}) as Record<string, Partial<LivePlayerRecord>>;
  const myRecord = (pid ? playersObj[pid] : null) as Partial<LivePlayerRecord> | null;

  const sortedPlayers = useMemo(() => {
    return Object.entries(playersObj)
      .map(([id, p]) => ({ pid: id, name: String(p.name || id), avatar: p.avatar || '🎓', score: Number(p.score || 0) }))
      .sort((a, b) => b.score - a.score);
  }, [playersObj]);

  const myRank = useMemo(() => {
    const idx = sortedPlayers.findIndex((p) => p.pid === pid);
    return idx >= 0 ? idx + 1 : 0;
  }, [sortedPlayers, pid]);

  const currentQi = Number(stateObj.qi ?? 0);
  const currentPhase: LivePhase =
    metaObj.status === 'ended' ? 'ended' : (stateObj.phase as LivePhase) || 'lobby';
  const curQ = roomQuestions[currentQi];

  // Reset local inputs when Host advances to a new question
  useEffect(() => {
    setSaInput('');
    setTfDraft({});
  }, [currentQi]);

  const submitAnswer = async (isCorrect: boolean, rawAnswer: string | number, officialLabel: string) => {
    if (!curQ || answeredQi === currentQi || !pid) return;
    setAnsweredQi(currentQi);

    const durMs = Math.max(5000, Number(stateObj.dur || 25) * 1000);
    const elapsedMs = Math.max(0, Date.now() - Number(stateObj.startAt || Date.now()));
    const remainingRatio = Math.max(0, Math.min(1, 1 - elapsedMs / durMs));
    const prevStreak = Number(myRecord?.streak || 0);
    const nextStreak = isCorrect ? prevStreak + 1 : 0;
    const delta = isCorrect ? 1000 + Math.round(remainingRatio * 500) + prevStreak * 100 : 0;
    const nextScore = Number(myRecord?.score || 0) + delta;

    setLastFeedback({ correct: isCorrect, delta, official: officialLabel });
    audioEngine.play(isCorrect ? 'correct' : 'wrong');
    if (isCorrect && nextStreak >= 2) {
      confetti({ particleCount: 40, spread: 50, origin: { y: 0.7 } });
    }

    try {
      await TBSDAL.updateLiveRoomState(pin.trim(), `players/${pid}`, {
        score: nextScore,
        correct: Number(myRecord?.correct || 0) + (isCorrect ? 1 : 0),
        wrong: Number(myRecord?.wrong || 0) + (isCorrect ? 0 : 1),
        streak: nextStreak,
        lastQi: currentQi,
        lastAnswer: rawAnswer,
        lastCorrect: isCorrect,
        lastDelta: delta,
      });
    } catch {}
  };

  // ---------------- JOIN FORM ----------------
  if (!joined) {
    return (
      <div className="max-w-md mx-auto mt-6 tbs-glass rounded-3xl p-6 space-y-5 shadow-xl tbs-fade-up">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-black flex items-center gap-2">
            <QrCode className="w-5 h-5 text-emerald-600" /> Tham Gia Phòng Đấu Online
          </h2>
          <button type="button" onClick={onExit} className="text-xs font-bold text-indigo-600 hover:underline">
            ← Sảnh Game
          </button>
        </div>

        <form onSubmit={handleJoin} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">Mã PIN 6 chữ số (từ máy chiếu GV)</label>
            <input
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              maxLength={6}
              className="w-full px-4 py-3 rounded-2xl border-2 border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-900 text-center text-3xl font-mono font-black tracking-widest outline-none focus:border-indigo-600"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">Tên thí sinh / Đội thi</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="VD: Nguyễn Minh Khôi"
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-bold"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">Lớp (dùng kiểm tra điều kiện phòng lớp)</label>
            <input
              value={classCode}
              onChange={(e) => setClassCode(e.target.value)}
              placeholder="VD: 12A1"
              className="w-full px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-bold"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1.5">Chọn biểu tượng đại diện:</label>
            <div className="grid grid-cols-8 gap-1.5">
              {PLAYER_AVATARS.map((av) => (
                <button
                  key={av}
                  type="button"
                  onClick={() => setAvatar(av)}
                  className={`h-10 rounded-xl text-xl flex items-center justify-center border-2 transition ${
                    avatar === av ? 'border-indigo-600 bg-indigo-50 scale-110 shadow' : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {av}
                </button>
              ))}
            </div>
          </div>

          <button type="submit" className="w-full py-3.5 rounded-2xl text-sm font-black tbs-btn-emerald shadow-lg">
            Vào Phòng Thi Đấu Ngay <ArrowRight className="w-4 h-4 inline ml-1" />
          </button>
        </form>
      </div>
    );
  }

  // ---------------- WAITING IN LOBBY ----------------
  if (currentPhase === 'lobby') {
    return (
      <div className="max-w-lg mx-auto mt-6 tbs-glass rounded-3xl p-8 text-center space-y-4 shadow-xl tbs-fade-up">
        <div className="text-5xl animate-bounce">{avatar}</div>
        <h2 className="text-xl font-black text-slate-900 dark:text-white">
          Chào {name}! Bạn đã vào phòng PIN {pin}
        </h2>
        <div className="text-sm font-bold text-indigo-600 dark:text-indigo-400">{metaObj.title || 'Đấu Trí Toán Học Live'}</div>
        <p className="text-xs text-slate-500">
          Hiện có <strong>{sortedPlayers.length}</strong> thí sinh trong phòng. Hãy nhìn lên màn hình Giáo viên và chờ lệnh Bắt đầu!
        </p>
        <div className="pt-2">
          <button type="button" onClick={onExit} className="text-xs font-bold text-slate-400 hover:text-rose-600">
            Rời phòng đấu
          </button>
        </div>
      </div>
    );
  }

  // ---------------- ENDED PODIUM ----------------
  if (currentPhase === 'ended') {
    return (
      <div className="max-w-lg mx-auto mt-6 tbs-glass rounded-3xl p-8 text-center space-y-5 shadow-2xl tbs-fade-up">
        <div className="text-5xl">{myRank === 1 ? '👑' : myRank <= 3 ? '🏆' : '🎉'}</div>
        <h2 className="text-2xl font-black">Trận Đấu Kết Thúc!</h2>
        <div className="p-5 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white space-y-1 shadow-lg">
          <div className="text-xs uppercase font-bold opacity-85">Thành tích của {avatar} {name}</div>
          <div className="text-4xl font-black">{Number(myRecord?.score || 0)} điểm</div>
          <div className="text-sm font-bold text-amber-200">
            Xếp hạng #{myRank || '—'} / {sortedPlayers.length} • Đúng {Number(myRecord?.correct || 0)} câu
          </div>
        </div>
        <button type="button" onClick={onExit} className="px-6 py-3 rounded-2xl text-xs font-black tbs-btn-primary">
          Quay lại Sảnh KhoGame
        </button>
      </div>
    );
  }

  // ---------------- LIVE QUESTION / REVEAL ----------------
  const alreadyAnswered = answeredQi === currentQi;

  return (
    <div className="max-w-2xl mx-auto space-y-4 tbs-fade-up">
      {/* Player Score Header */}
      <div className="tbs-glass rounded-2xl px-4 py-3 flex items-center justify-between text-xs">
        <div className="font-extrabold">
          {avatar} {name} <span className="text-slate-400 font-mono">• PIN {pin}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-1 rounded-lg bg-indigo-100 text-indigo-800 font-black">
            Câu {currentQi + 1}/{roomQuestions.length || '?'}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 font-black">
            {Number(myRecord?.score || 0)}đ (#{myRank || '—'})
          </span>
        </div>
      </div>

      {/* Reveal Feedback Card */}
      {currentPhase === 'reveal' ? (
        <div
          className={`rounded-3xl p-7 text-center space-y-3 shadow-xl border-2 ${
            lastFeedback?.correct
              ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-400'
              : 'bg-rose-50 dark:bg-rose-950/50 border-rose-400'
          }`}
        >
          {lastFeedback?.correct ? (
            <>
              <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
              <div className="text-2xl font-black text-emerald-700 dark:text-emerald-300">CHÍNH XÁC! +{lastFeedback.delta} điểm</div>
              {Number(myRecord?.streak || 0) >= 2 && (
                <div className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-orange-100 text-orange-700 text-xs font-black">
                  <Flame className="w-4 h-4" /> Chuỗi đúng x{myRecord?.streak}
                </div>
              )}
            </>
          ) : (
            <>
              <XCircle className="w-12 h-12 text-rose-600 mx-auto" />
              <div className="text-xl font-black text-rose-700 dark:text-rose-300">
                {alreadyAnswered ? 'Chưa chính xác!' : 'Hết giờ chưa kịp chọn!'}
              </div>
              {lastFeedback?.official && (
                <div className="text-sm font-bold text-slate-700 dark:text-slate-200">
                  Đáp án đúng: <MathContent content={lastFeedback.official} inline />
                </div>
              )}
            </>
          )}
          <div className="text-xs text-slate-500 pt-2">
            Hạng hiện tại: <strong>#{myRank || '—'} / {sortedPlayers.length}</strong> • Chờ Giáo viên chuyển câu tiếp...
          </div>
        </div>
      ) : alreadyAnswered ? (
        <div className="tbs-glass rounded-3xl p-8 text-center space-y-3">
          <div className="text-4xl">⚡</div>
          <div className="text-lg font-black text-indigo-700 dark:text-indigo-300">Đã khóa đáp án thành công!</div>
          <p className="text-xs text-slate-500">Chờ hết giờ hoặc Giáo viên bấm Hiện Đáp Án để xem điểm thưởng tốc độ...</p>
        </div>
      ) : curQ ? (
        <div className="tbs-glass rounded-3xl p-5 sm:p-6 space-y-5 shadow-xl">
          <div className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-relaxed">
            <MathContent content={curQ.text} />
          </div>
          {curQ.image && <QuestionImageView image={curQ.image} />}
          {curQ.plot && <InteractivePlotView config={curQ.plot} height={240} />}
          {curQ.solid && <InteractiveSolidView config={curQ.solid} height={240} />}

          {/* MC 4 Vibrant Pastel Buttons */}
          {curQ.type === 'MC' && curQ.options && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {curQ.options.map((opt, oi) => {
                const correctIdx = resolveCorrectOptionIndex(curQ);
                return (
                  <button
                    key={oi}
                    type="button"
                    onClick={() => submitAnswer(oi === correctIdx, oi, ['A', 'B', 'C', 'D'][correctIdx] || '')}
                    className={`tbs-opt-card tbs-opt-${oi % 4} p-4 rounded-2xl text-left flex items-center gap-3 active:scale-95 transition`}
                  >
                    <span className="tbs-opt-key w-10 h-10 rounded-xl flex items-center justify-center font-black text-lg shrink-0">
                      {['A', 'B', 'C', 'D'][oi]}
                    </span>
                    <div className="text-sm sm:text-base font-bold flex-1 min-w-0">
                      <MathContent content={stripOptionPrefix(opt)} inline />
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* SA CAS Input */}
          {curQ.type === 'SA' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!saInput.trim()) return;
                const ok = checkMathEquivalence(saInput, curQ.answer || '').isMatch;
                submitAnswer(ok, saInput.trim(), curQ.answer || '');
              }}
              className="space-y-3"
            >
              <input
                value={saInput}
                onChange={(e) => setSaInput(e.target.value)}
                placeholder="Nhập đáp số (VD: 3,74 hoặc 1/2)..."
                className="w-full px-4 py-3 rounded-2xl border-2 border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-900 text-lg font-mono font-black"
                required
              />
              <button type="submit" className="w-full py-3 rounded-2xl text-sm font-black tbs-btn-primary inline-flex items-center justify-center gap-2">
                <Send className="w-4 h-4" /> Gửi Đáp Số (Chấm CAS)
              </button>
            </form>
          )}

          {/* TF 4 Statements */}
          {curQ.type === 'TF' && curQ.statements && (
            <div className="space-y-3">
              {curQ.statements.map((st, si) => (
                <div key={si} className="p-3 rounded-2xl border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 text-xs">
                  <div className="flex-1">
                    <strong className="text-indigo-600 mr-1">{['a', 'b', 'c', 'd'][si]})</strong>
                    <MathContent content={st.text} inline />
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setTfDraft((p) => ({ ...p, [si]: true }))}
                      className={`px-3 py-1 rounded-lg font-extrabold border ${tfDraft[si] === true ? 'bg-emerald-600 text-white border-emerald-600' : 'border-slate-300'}`}
                    >
                      Đ
                    </button>
                    <button
                      type="button"
                      onClick={() => setTfDraft((p) => ({ ...p, [si]: false }))}
                      className={`px-3 py-1 rounded-lg font-extrabold border ${tfDraft[si] === false ? 'bg-rose-600 text-white border-rose-600' : 'border-slate-300'}`}
                    >
                      S
                    </button>
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={() => {
                  const stmts = curQ.statements || [];
                  const allOk = stmts.every((s, si) => tfDraft[si] === s.isTrue);
                  const ansStr = stmts.map((s) => (s.isTrue ? 'Đ' : 'S')).join('');
                  const userStr = stmts.map((_, si) => (tfDraft[si] === true ? 'Đ' : tfDraft[si] === false ? 'S' : '-')).join('');
                  submitAnswer(allOk, userStr, ansStr);
                }}
                className="w-full py-3 rounded-2xl text-sm font-black tbs-btn-primary"
              >
                Chốt Đáp Án Đúng / Sai
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="tbs-glass rounded-3xl p-8 text-center text-xs text-slate-400">Đang đồng bộ câu hỏi từ máy chủ...</div>
      )}
    </div>
  );
};
