import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  RotateCcw,
  Star,
  Heart,
  Dices,
  Shield,
  Users,
  Phone,
  RefreshCw,
  KeyRound,
  ArrowRight,
  Clock,
  Snowflake,
  BookOpen,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { MathContent, QuestionImageView } from '@/components/MathContent';
import { InteractivePlotView, InteractiveSolidView } from '@/components/InteractiveFigure';
import { resolveCorrectOptionIndex } from '@core/grading-engine';
import { checkMathEquivalence } from '@math/cas-engine';
import { stripOptionPrefix } from '@math/math-renderer';
import { audioEngine } from '@core/audio-engine';
import { idb } from '@core/idb-store';
import type { TBSQuestion } from '@core/types';
import { TEAM_COLORS, type GameConfig, type GameDefinition } from './game-registry';
import {
  DiceFace3D,
  GameArtworkBadge,
  KahootArenaStage,
  MillionaireStudioStage,
  OlympiaMountainStage,
  ShooterBattleStage,
  ThemedRaceArena,
  TilesHiddenArtBackdrop,
  TugOfWarArena,
  drawStudioWheel,
} from './GameGraphics';

interface GameStageProps {
  game: GameDefinition;
  questions: TBSQuestion[];
  teamNames: string[];
  config?: GameConfig;
  onExit: () => void;
  onBackToSetup?: () => void;
}

const WHEEL_SEGMENTS = [
  { label: '+100đ', pts: 100, color: '#3b82f6' },
  { label: '+200đ', pts: 200, color: '#10b981' },
  { label: 'x2 Điểm', pts: 0, special: 'x2', color: '#f59e0b' },
  { label: '+150đ', pts: 150, color: '#8b5cf6' },
  { label: '🎁 Quà +300', pts: 300, color: '#ec4899' },
  { label: '😴 Mất lượt', pts: 0, special: 'skip', color: '#64748b' },
  { label: '+250đ', pts: 250, color: '#06b6d4' },
  { label: '🦹 Cướp 100', pts: 100, special: 'steal', color: '#dc2626' },
];

const MILLIONAIRE_LADDER = [
  100, 200, 300, 500, 1000, 2000, 4000, 8000, 16000, 32000, 64000, 125000, 250000, 500000, 1000000,
];

function buildDiceSpecials(cells: number): Record<number, { icon: string; delta: number; label: string }> {
  const map: Record<number, { icon: string; delta: number; label: string }> = {};
  const templates = [
    { icon: '⭐', delta: 2, label: 'Ngôi sao: tiến thêm 2 ô!' },
    { icon: '🕳️', delta: -2, label: 'Rơi xuống hố: lùi 2 ô!' },
    { icon: '🚀', delta: 4, label: 'Tên lửa: tiến vọt 4 ô!' },
    { icon: '🎁', delta: 0, label: 'Hộp quà: +50 điểm thưởng!' },
    { icon: '🕳️', delta: -2, label: 'Cạm bẫy: tụt lùi 2 ô!' },
  ];
  let k = 0;
  for (let c = 4; c < cells - 1; c += 4) {
    map[c] = templates[k++ % templates.length];
  }
  return map;
}

function prepareQuestions(raw: TBSQuestion[], cfg?: GameConfig): TBSQuestion[] {
  let list = raw.map((q) => structuredClone(q));
  if (cfg?.shuffleQ) {
    list = list.sort(() => Math.random() - 0.5);
  }
  if (cfg?.shuffleA) {
    list = list.map((q) => {
      if (q.type !== 'MC' || !q.options || q.options.length < 2) return q;
      const correctIdx = resolveCorrectOptionIndex(q);
      const tagged = q.options.map((text, idx) => ({ text: stripOptionPrefix(text), isCorrect: idx === correctIdx }));
      const shuffled = tagged.sort(() => Math.random() - 0.5);
      const newCorrectIdx = shuffled.findIndex((x) => x.isCorrect);
      const letters = ['A', 'B', 'C', 'D'];
      return {
        ...q,
        options: shuffled.map((x, i) => `${letters[i] || ''}. ${x.text}`),
        correctIndex: newCorrectIdx >= 0 ? newCorrectIdx : 0,
        answer: letters[newCorrectIdx >= 0 ? newCorrectIdx : 0],
      };
    });
  }
  const countCap = Number(cfg?.params?.count || 0);
  if (countCap > 0 && list.length > countCap) {
    list = list.slice(0, countCap);
  }
  return list;
}

function fmtMMSS(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export const GameStageEngine: React.FC<GameStageProps> = ({
  game,
  questions,
  teamNames,
  config,
  onExit,
  onBackToSetup,
}) => {
  const safeTeams = teamNames.length > 0 ? teamNames : ['Đội Xanh', 'Đội Đỏ'];
  const [sessionSeed, setSessionSeed] = useState(0);
  const playableQs = useMemo(() => prepareQuestions(questions, config), [questions, config, sessionSeed]);

  // Extract dynamic config values with sensible fallbacks
  const goalSteps = Math.max(3, Number(config?.params?.goal ?? 8));
  const tugGap = Math.max(2, Number(config?.params?.gap ?? 5));
  const matchTimeSec = Number(config?.params?.time ?? 0) * 60;
  const freezeSeconds = Math.max(0, Number(config?.params?.freeze ?? 0));
  const diceCells = Math.max(16, Number(config?.params?.cells ?? 24));
  const diceSpecials = useMemo(() => buildDiceSpecials(diceCells), [diceCells]);
  const initialLives = Math.max(1, Number(config?.params?.lives ?? 5));
  const speedOpt = String(config?.params?.speed ?? 'normal');
  const perQuestionTime = useMemo(() => {
    if (game.archetype === 'shooter') {
      return speedOpt === 'easy' ? 30 : speedOpt === 'hard' ? 12 : 20;
    }
    const qtimeParam = config?.params?.qtime;
    if (qtimeParam !== undefined) return Number(qtimeParam);
    if (game.archetype === 'kahoot') return 20;
    return 0;
  }, [game.archetype, speedOpt, config?.params?.qtime]);

  const tileGridSize = Math.max(3, Math.min(4, Number(config?.params?.grid ?? 3)));
  const tileTotal = tileGridSize * tileGridSize;
  const secretKeyword = String(config?.params?.keyword ?? (game.archetype === 'crossword' ? 'DAISO' : '')).trim();
  const cleanKeywordLetters = secretKeyword.toUpperCase().replace(/\s+/g, '');
  const pickTurnEnabled = Boolean(config?.params?.pickTurn);
  const showExplanationAfter = Boolean(config?.explain);
  const endMode = String(config?.params?.endMode ?? 'first');

  const [scores, setScores] = useState<number[]>(() => safeTeams.map(() => 0));
  const [progress, setProgress] = useState<number[]>(() => safeTeams.map(() => 0));
  const [corrects, setCorrects] = useState<number[]>(() => safeTeams.map(() => 0));
  const [wrongs, setWrongs] = useState<number[]>(() => safeTeams.map(() => 0));
  const [finishedTeams, setFinishedTeams] = useState<number[]>([]);
  const [turnIdx, setTurnIdx] = useState(0);
  const [qIndex, setQIndex] = useState(0);
  const [saInput, setSaInput] = useState('');
  const [tfDraft, setTfDraft] = useState<Record<number, boolean>>({});
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string; waitNext?: boolean; endAfter?: boolean } | null>(null);
  const [finished, setFinished] = useState(false);

  // Timers & Freeze
  const [matchClock, setMatchClock] = useState<number>(matchTimeSec);
  const [qTimeLeft, setQTimeLeft] = useState<number>(perQuestionTime);
  const [freezeLeft, setFreezeLeft] = useState<number>(0);

  // Archetype-specific states
  const [tugDelta, setTugDelta] = useState(0); // -tugGap .. +tugGap (negative = Team 0 leads, positive = Team 1 leads)
  const [hopeStar, setHopeStar] = useState(false);
  const [olympiaPts, setOlympiaPts] = useState<10 | 20 | 30 | 40>(20);
  const [vcnvGuess, setVcnvGuess] = useState('');
  const [vcnvSolved, setVcnvSolved] = useState(false);
  const [streak, setStreak] = useState(0);
  const [lives, setLives] = useState(initialLives);
  const [eliminated, setEliminated] = useState<number[]>([]);
  const [used5050, setUsed5050] = useState(false);
  const [usedAudience, setUsedAudience] = useState(false);
  const [usedPhone, setUsedPhone] = useState(false);
  const [usedSwap, setUsedSwap] = useState(false);
  const [lifelineHint, setLifelineHint] = useState<string | null>(null);
  const [openedTiles, setOpenedTiles] = useState<number[]>([]);
  const [activeTile, setActiveTile] = useState<number | null>(null);
  const [guessInput, setGuessInput] = useState('');
  const [diceVal, setDiceVal] = useState<number | null>(null);
  const [diceEventMsg, setDiceEventMsg] = useState<string | null>(null);
  const [wheelAngle, setWheelAngle] = useState(0);
  const [wheelSpinning, setWheelSpinning] = useState(false);
  const [wheelPendingBonus, setWheelPendingBonus] = useState<(typeof WHEEL_SEGMENTS)[number] | null>(null);
  const wheelCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const curQ = playableQs[qIndex % Math.max(1, playableQs.length)];
  const activeTeam = turnIdx % safeTeams.length;

  // Refs prevent stale closures & avoid restarting intervals on every score change!
  const scoresRef = useRef(scores);
  const correctsRef = useRef(corrects);
  const wrongsRef = useRef(wrongs);
  const handleAnswerRef = useRef<(ok: boolean, msg?: string, partial?: number) => void>(() => {});
  scoresRef.current = scores;
  correctsRef.current = corrects;
  wrongsRef.current = wrongs;

  // Pure match countdown clock (Race / Tug) — NEVER calls side effects inside state updater!
  useEffect(() => {
    if (finished || matchTimeSec <= 0 || (game.archetype !== 'race' && game.archetype !== 'tug')) return;
    const id = window.setInterval(() => {
      setMatchClock((t) => Math.max(0, t - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [finished, matchTimeSec, game.archetype]);

  // Trigger finish cleanly when matchClock hits 0
  useEffect(() => {
    if (!finished && matchTimeSec > 0 && (game.archetype === 'race' || game.archetype === 'tug') && matchClock === 0) {
      finishGame(scoresRef.current, correctsRef.current, wrongsRef.current);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchClock, finished, matchTimeSec, game.archetype]);

  // Freeze countdown timer
  useEffect(() => {
    if (freezeLeft <= 0) return;
    const id = window.setInterval(() => {
      setFreezeLeft((f) => Math.max(0, f - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [freezeLeft]);

  // Pure per-question countdown timer (no side effects in state updater!)
  useEffect(() => {
    if (finished || !curQ || perQuestionTime <= 0 || feedback || freezeLeft > 0) return;
    const id = window.setInterval(() => {
      setQTimeLeft((t) => Math.max(0, t - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [finished, curQ, perQuestionTime, feedback, freezeLeft]);

  // Trigger timeout cleanly when qTimeLeft hits 0
  useEffect(() => {
    if (!finished && curQ && perQuestionTime > 0 && !feedback && freezeLeft <= 0 && qTimeLeft === 0) {
      handleAnswerRef.current(false, 'Hết thời gian câu này!');
      setQTimeLeft(perQuestionTime);
    }
  }, [qTimeLeft, finished, curQ, perQuestionTime, feedback, freezeLeft]);

  // Draw Upgraded Studio Spinning Wheel Canvas
  useEffect(() => {
    if (game.archetype !== 'wheel' || !wheelCanvasRef.current) return;
    drawStudioWheel(wheelCanvasRef.current, WHEEL_SEGMENTS, wheelAngle);
  }, [game.archetype, wheelAngle]);

  const finishGame = (finalScores: number[], finalCorrects: number[], finalWrongs: number[]) => {
    setFinished(true);
    audioEngine.play('win');
    confetti({ particleCount: 140, spread: 85, origin: { y: 0.6 } });
    const ranked = safeTeams
      .map((name, i) => ({ name, score: finalScores[i], correct: finalCorrects[i], wrong: finalWrongs[i], rank: 0 }))
      .sort((a, b) => b.score - a.score)
      .map((p, idx) => ({ ...p, rank: idx + 1 }));

    idb.gameResults
      .add({
        gameId: game.id,
        gameName: game.name,
        mode: config?.mode || 'local',
        winner: ranked[0]?.name || '',
        players: ranked,
        at: new Date().toISOString(),
      })
      .catch(() => {});
  };

  const advanceToNextTurn = (shouldEnd: boolean, nextScores: number[], nextCorrects: number[], nextWrongs: number[]) => {
    setFeedback(null);
    setSaInput('');
    setTfDraft({});
    setEliminated([]);
    setLifelineHint(null);
    setQTimeLeft(perQuestionTime);
    setWheelPendingBonus(null);
    setActiveTile(null);
    if (shouldEnd) {
      finishGame(nextScores, nextCorrects, nextWrongs);
    } else {
      setQIndex((i) => i + 1);
      if (!pickTurnEnabled) {
        setTurnIdx((t) => t + 1);
      }
    }
  };

  const handleAnswer = (isCorrect: boolean, customMsg?: string, partialRatio = 1) => {
    if (feedback || finished || freezeLeft > 0) return;

    const nextScores = [...scores];
    const nextProgress = [...progress];
    const nextCorrects = [...corrects];
    const nextWrongs = [...wrongs];
    let nextTugDelta = tugDelta;
    let nextFinishedTeams = [...finishedTeams];

    if (isCorrect || partialRatio > 0) {
      const gainedFull = isCorrect && partialRatio >= 1;
      audioEngine.play(game.sfx || 'correct');
      if (gainedFull) nextCorrects[activeTeam]++;
      setStreak((s) => (gainedFull ? s + 1 : s));

      let pts = Math.round(100 * partialRatio);
      if (game.archetype === 'olympia') pts = Math.round((hopeStar ? olympiaPts * 2 : olympiaPts) * partialRatio);
      else if (game.archetype === 'kahoot') {
        const speedBonus = perQuestionTime > 0 ? (qTimeLeft / perQuestionTime) * 500 : 250;
        pts = Math.round((500 + speedBonus + streak * 100) * partialRatio);
      } else if (game.archetype === 'millionaire') {
        pts = MILLIONAIRE_LADDER[Math.min(qIndex, MILLIONAIRE_LADDER.length - 1)];
      } else if (game.archetype === 'wheel' && wheelPendingBonus) {
        if (wheelPendingBonus.special === 'x2') pts = Math.max(100, nextScores[activeTeam]);
        else if (wheelPendingBonus.special === 'steal') {
          pts = 100;
          // Steal from leader if different team
          const leaderIdx = nextScores.indexOf(Math.max(...nextScores));
          if (leaderIdx !== activeTeam && nextScores[leaderIdx] >= 100) {
            nextScores[leaderIdx] -= 100;
          }
        } else pts = wheelPendingBonus.pts || 100;
      }

      if (game.archetype === 'millionaire') nextScores[activeTeam] = pts;
      else nextScores[activeTeam] += pts;

      if (game.archetype === 'race') {
        nextProgress[activeTeam] = Math.min(goalSteps, +(nextProgress[activeTeam] + partialRatio).toFixed(2));
        if (nextProgress[activeTeam] >= goalSteps && !nextFinishedTeams.includes(activeTeam)) {
          nextFinishedTeams.push(activeTeam);
          setFinishedTeams(nextFinishedTeams);
        }
      }
      if (game.archetype === 'tug') {
        nextTugDelta = activeTeam === 0 ? Math.max(-tugGap, tugDelta - partialRatio) : Math.min(tugGap, tugDelta + partialRatio);
        setTugDelta(nextTugDelta);
      }
      if (game.archetype === 'dice') {
        const roll = Math.floor(Math.random() * 6) + 1;
        setDiceVal(roll);
        let nextCell = Math.min(diceCells, nextProgress[activeTeam] + roll);
        const sp = diceSpecials[nextCell];
        if (sp) {
          nextCell = Math.max(0, Math.min(diceCells, nextCell + sp.delta));
          if (sp.icon === '🎁') nextScores[activeTeam] += 50;
          setDiceEventMsg(`${sp.icon} ${sp.label}`);
        } else {
          setDiceEventMsg(null);
        }
        nextProgress[activeTeam] = nextCell;
      }
      if ((game.archetype === 'tiles' || game.archetype === 'crossword') && activeTile !== null) {
        setOpenedTiles((prev) => [...new Set([...prev, activeTile])]);
      }

      const okMsg = customMsg || `Chính xác! +${pts} điểm cho ${safeTeams[activeTeam]}!`;
      setScores(nextScores);
      setProgress(nextProgress);
      setCorrects(nextCorrects);
      setWrongs(nextWrongs);
      setHopeStar(false);

      const reachedGoal =
        (game.archetype === 'race' &&
          (endMode === 'all' ? nextFinishedTeams.length >= safeTeams.length : nextProgress[activeTeam] >= goalSteps)) ||
        (game.archetype === 'dice' && nextProgress[activeTeam] >= diceCells) ||
        (game.archetype === 'tug' && Math.abs(nextTugDelta) >= tugGap) ||
        qIndex + 1 >= playableQs.length;

      if (showExplanationAfter) {
        setFeedback({ ok: true, msg: okMsg, waitNext: true, endAfter: reachedGoal });
      } else {
        setFeedback({ ok: true, msg: okMsg });
        window.setTimeout(() => advanceToNextTurn(reachedGoal, nextScores, nextCorrects, nextWrongs), 1250);
      }
    } else {
      audioEngine.play('wrong');
      nextWrongs[activeTeam]++;
      setStreak(0);
      if (game.archetype === 'olympia' && hopeStar) {
        nextScores[activeTeam] = Math.max(0, nextScores[activeTeam] - Math.round(olympiaPts / 2));
      }
      let outOfLives = false;
      if (game.archetype === 'shooter') {
        const nextLives = Math.max(0, lives - 1);
        setLives(nextLives);
        if (nextLives <= 0) outOfLives = true;
      }
      if ((game.archetype === 'race' || game.archetype === 'tug') && freezeSeconds > 0) {
        setFreezeLeft(freezeSeconds);
      }

      const failMsg = customMsg || `Chưa chính xác! Đáp án đúng: ${curQ.answer || ''}`;
      setScores(nextScores);
      setProgress(nextProgress);
      setCorrects(nextCorrects);
      setWrongs(nextWrongs);
      setHopeStar(false);

      const reachedGoal =
        outOfLives || (game.archetype === 'millionaire' && !isCorrect) || qIndex + 1 >= playableQs.length;

      if (showExplanationAfter) {
        setFeedback({ ok: false, msg: failMsg, waitNext: true, endAfter: reachedGoal });
      } else {
        setFeedback({ ok: false, msg: failMsg });
        window.setTimeout(() => advanceToNextTurn(reachedGoal, nextScores, nextCorrects, nextWrongs), 1300);
      }
    }
  };
  handleAnswerRef.current = handleAnswer;

  // Keyboard hotkeys A-D for rapid arcade play
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (finished || feedback || freezeLeft > 0 || !curQ || curQ.type !== 'MC') return;
      if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') return;
      const idx = ['A', 'B', 'C', 'D'].indexOf(e.key.toUpperCase());
      if (idx >= 0 && !eliminated.includes(idx)) {
        handleAnswer(idx === resolveCorrectOptionIndex(curQ));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [finished, feedback, freezeLeft, curQ, eliminated]);

  const spinWheel = () => {
    if (wheelSpinning) return;
    setWheelSpinning(true);
    audioEngine.play('spin');
    const spins = 4 + Math.random() * 4;
    const target = wheelAngle + spins * Math.PI * 2;
    const start = performance.now();
    const dur = 1800;
    const initAngle = wheelAngle;

    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / dur);
      const ease = 1 - Math.pow(1 - p, 3);
      const cur = initAngle + (target - initAngle) * ease;
      setWheelAngle(cur);
      if (p < 1) {
        requestAnimationFrame(tick);
      } else {
        setWheelSpinning(false);
        const norm = (Math.PI * 2 - (cur % (Math.PI * 2))) % (Math.PI * 2);
        const idx = Math.floor((norm / (Math.PI * 2)) * WHEEL_SEGMENTS.length) % WHEEL_SEGMENTS.length;
        const picked = WHEEL_SEGMENTS[idx];
        setWheelPendingBonus(picked);
        if (picked.special === 'skip') {
          audioEngine.play('wrong');
          window.setTimeout(() => {
            setWheelPendingBonus(null);
            if (!pickTurnEnabled) setTurnIdx((t) => t + 1);
          }, 1200);
        }
      }
    };
    requestAnimationFrame(tick);
  };

  const handleGuessSecretKeyword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!secretKeyword || !guessInput.trim()) return;
    const norm = (s: string) =>
      s
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/\s+/g, '')
        .toUpperCase();
    const ok = norm(guessInput) === norm(secretKeyword);
    const nextScores = [...scores];
    if (ok) {
      nextScores[activeTeam] += 300;
      setScores(nextScores);
      confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
      audioEngine.play('win');
      setGuessInput('');
      finishGame(nextScores, corrects, wrongs);
    } else {
      audioEngine.play('wrong');
      setGuessInput('');
      setFeedback({ ok: false, msg: `Từ khóa "${guessInput}" chưa chính xác! Chuyển lượt.` });
      window.setTimeout(() => {
        setFeedback(null);
        if (!pickTurnEnabled) setTurnIdx((t) => t + 1);
      }, 1200);
    }
  };

  const resetMatch = () => {
    setScores(safeTeams.map(() => 0));
    setProgress(safeTeams.map(() => 0));
    setCorrects(safeTeams.map(() => 0));
    setWrongs(safeTeams.map(() => 0));
    setFinishedTeams([]);
    setQIndex(0);
    setTurnIdx(0);
    setTugDelta(0);
    setLives(initialLives);
    setOpenedTiles([]);
    setUsed5050(false);
    setUsedAudience(false);
    setUsedPhone(false);
    setUsedSwap(false);
    setLifelineHint(null);
    setMatchClock(matchTimeSec);
    setQTimeLeft(perQuestionTime);
    setFreezeLeft(0);
    setFeedback(null);
    setFinished(false);
    setSessionSeed((s) => s + 1);
  };

  if (finished) {
    const ranking = safeTeams
      .map((name, i) => ({
        name,
        color: TEAM_COLORS[i % TEAM_COLORS.length],
        score: scores[i],
        correct: corrects[i],
        wrong: wrongs[i],
      }))
      .sort((a, b) => b.score - a.score);

    return (
      <div className="tbs-glass rounded-3xl p-8 max-w-2xl mx-auto text-center space-y-5 shadow-2xl tbs-fade-up">
        <img src="/sprites/trophy.png" alt="Trophy" className="w-24 h-24 mx-auto object-contain" />
        <h2 className="text-2xl sm:text-3xl font-black text-amber-500">VINH DANH CHIẾN THẮNG — {game.name}</h2>
        <div className="space-y-2 text-left">
          {ranking.map((r, i) => (
            <div
              key={r.name}
              className={`p-3.5 rounded-2xl flex items-center justify-between border ${
                i === 0 ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-400' : 'dark:border-slate-700'
              }`}
              style={{ borderLeftWidth: 5, borderLeftColor: r.color }}
            >
              <div className="font-extrabold text-sm">
                {i === 0 ? '👑' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`} {r.name}{' '}
                <span className="text-xs font-normal text-slate-500">
                  (✔ {r.correct} / ✘ {r.wrong})
                </span>
              </div>
              <div className="text-lg font-black text-indigo-600 dark:text-indigo-400">{r.score} điểm</div>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap justify-center gap-2.5 pt-2">
          {onBackToSetup && (
            <button type="button" onClick={onBackToSetup} className="px-4 py-2.5 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-700">
              ⚙️ Chỉnh lại cấu hình
            </button>
          )}
          <button type="button" onClick={onExit} className="px-4 py-2.5 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-700">
            ← Chọn trò chơi khác
          </button>
          <button
            type="button"
            onClick={resetMatch}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-extrabold tbs-btn-primary"
          >
            <RotateCcw className="w-4 h-4" /> Chơi lại ván mới
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top HUD */}
      <div className="tbs-glass rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <GameArtworkBadge game={game} size="sm" />
          <div>
            <div className="font-black text-sm flex items-center gap-1.5">
              {game.name}
            </div>
            <div className="text-xs text-slate-500">
              Câu {Math.min(qIndex + 1, playableQs.length)}/{playableQs.length} • Lượt:{' '}
              <strong style={{ color: TEAM_COLORS[activeTeam % TEAM_COLORS.length] }}>{safeTeams[activeTeam]}</strong>
              {pickTurnEnabled && <span className="ml-1 text-[11px] text-indigo-600">(bấm chọn đội)</span>}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {safeTeams.map((t, i) => {
            const isCurrent = i === activeTeam;
            const color = TEAM_COLORS[i % TEAM_COLORS.length];
            return (
              <button
                key={t}
                type="button"
                onClick={() => {
                  if (pickTurnEnabled) {
                    setTurnIdx(i);
                    audioEngine.play('click');
                  }
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition ${
                  isCurrent ? 'text-white shadow-md scale-105' : 'bg-white/80 dark:bg-slate-900 dark:border-slate-700'
                } ${pickTurnEnabled ? 'cursor-pointer hover:ring-2 ring-indigo-400' : 'cursor-default'}`}
                style={isCurrent ? { backgroundColor: color, borderColor: color } : { borderLeftWidth: 4, borderLeftColor: color }}
              >
                {t}: {scores[i]}đ
              </button>
            );
          })}
          {matchTimeSec > 0 && (game.archetype === 'race' || game.archetype === 'tug') && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200 font-mono font-bold text-xs">
              <Clock className="w-3.5 h-3.5" /> {fmtMMSS(matchClock)}
            </span>
          )}
          {perQuestionTime > 0 && (
            <span className="px-2.5 py-1 rounded-xl bg-amber-100 text-amber-800 font-mono font-bold text-xs">
              ⏱ {qTimeLeft}s
            </span>
          )}
          {freezeLeft > 0 && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-sky-100 text-sky-800 font-mono font-extrabold text-xs animate-pulse">
              <Snowflake className="w-3.5 h-3.5" /> Đóng băng {freezeLeft}s
            </span>
          )}
          {game.archetype === 'shooter' && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-rose-100 text-rose-700 text-xs font-bold">
              <Heart className="w-3.5 h-3.5 fill-rose-600" /> {lives}
            </span>
          )}
          {onBackToSetup && (
            <button type="button" onClick={onBackToSetup} className="px-2.5 py-1 rounded-xl text-xs font-bold border hover:bg-slate-100 dark:hover:bg-slate-800">
              ⚙️ Cấu hình
            </button>
          )}
          <button type="button" onClick={onExit} className="px-3 py-1 rounded-xl text-xs font-bold border hover:bg-slate-100 dark:hover:bg-slate-800">
            Thoát
          </button>
        </div>
      </div>

      {/* ARCHETYPE VISUAL STAGE (Upgraded Studio Graphics for ALL 14 Games) */}
      {game.archetype === 'race' && (
        <ThemedRaceArena
          game={game}
          teams={safeTeams}
          progress={progress}
          goalSteps={goalSteps}
          activeTeam={activeTeam}
        />
      )}

      {game.archetype === 'tug' && (
        <TugOfWarArena
          team0={safeTeams[0]}
          team1={safeTeams[1] || 'Đội Đỏ'}
          tugDelta={tugDelta}
          tugGap={tugGap}
          activeTeam={activeTeam}
        />
      )}

      {game.archetype === 'olympia' && (
        <OlympiaMountainStage
          qIndex={qIndex}
          hopeStar={hopeStar}
          totalQuestions={playableQs.length}
        />
      )}

      {game.archetype === 'kahoot' && (
        <KahootArenaStage
          teams={safeTeams}
          scores={scores}
          streak={streak}
          qTimeLeft={qTimeLeft}
          perQuestionTime={perQuestionTime}
        />
      )}

      {game.archetype === 'millionaire' && (
        <MillionaireStudioStage qIndex={qIndex} ladder={MILLIONAIRE_LADDER} />
      )}

      {game.archetype === 'shooter' && (
        <ShooterBattleStage
          gameId={game.id}
          lives={lives}
          initialLives={initialLives}
          streak={streak}
          qTimeLeft={qTimeLeft}
          perQuestionTime={perQuestionTime}
          feedbackOk={feedback ? feedback.ok : null}
        />
      )}

      {game.archetype === 'dice' && (
        <div className="rounded-3xl p-4 sm:p-5 bg-gradient-to-br from-violet-950 via-purple-950 to-fuchsia-950 text-white shadow-xl border border-fuchsia-400/35 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-fuchsia-200">
              <Dices className="w-4 h-4 text-amber-300" /> Bàn Cờ Phiêu Lưu ({diceCells} ô)
            </div>
            <div className="flex items-center gap-3">
              {diceVal && (
                <div className="flex items-center gap-2 bg-white/10 px-3 py-1 rounded-2xl border border-white/15">
                  <DiceFace3D value={diceVal} size={34} />
                  <span className="text-xs font-black text-amber-300">Tung ra {diceVal} bước!</span>
                </div>
              )}
              {diceEventMsg && (
                <span className="px-3 py-1 rounded-xl bg-amber-400 text-slate-950 text-xs font-black shadow">
                  {diceEventMsg}
                </span>
              )}
            </div>
          </div>
          <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5">
            {Array.from({ length: diceCells }, (_, idx) => {
              const cell = idx + 1;
              const sp = diceSpecials[cell];
              const here = safeTeams.map((_, ti) => (progress[ti] === cell ? ti : -1)).filter((ti) => ti >= 0);
              const isGoal = cell === diceCells;
              return (
                <div
                  key={cell}
                  title={sp ? sp.label : isGoal ? 'Ô Đích Chiến Thắng' : `Ô ${cell}`}
                  className={`h-12 rounded-xl border flex flex-col items-center justify-center text-[11px] font-black relative transition ${
                    isGoal
                      ? 'bg-gradient-to-br from-amber-400 to-yellow-500 text-slate-950 border-white shadow-[0_0_12px_#fbbf24]'
                      : sp
                        ? sp.delta < 0
                          ? 'bg-rose-900/70 border-rose-400/60 text-rose-100'
                          : 'bg-emerald-900/65 border-emerald-400/60 text-emerald-100'
                        : 'bg-white/10 border-white/15 text-white/90'
                  }`}
                >
                  <span>{isGoal ? '🏆' : sp ? sp.icon : cell}</span>
                  {here.length > 0 && (
                    <div className="flex -space-x-1 mt-0.5">
                      {here.map((ti) => (
                        <span
                          key={ti}
                          className="w-4 h-4 rounded-full border-2 border-white shadow-md flex items-center justify-center text-[8px] font-black text-white"
                          style={{ backgroundColor: TEAM_COLORS[ti % TEAM_COLORS.length] }}
                          title={safeTeams[ti]}
                        >
                          {ti + 1}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {game.archetype === 'wheel' && (
        <div className="rounded-3xl p-5 bg-gradient-to-r from-slate-950 via-fuchsia-950 to-indigo-950 text-white shadow-xl border border-amber-400/40 flex flex-col sm:flex-row items-center justify-center gap-6">
          <canvas
            ref={wheelCanvasRef}
            width={280}
            height={280}
            onClick={spinWheel}
            className="shrink-0 cursor-pointer hover:scale-[1.02] transition"
            title="Bấm vào vòng quay để quay!"
          />
          <div className="space-y-3 text-center sm:text-left max-w-sm">
            <div className="text-xs font-black uppercase tracking-wider text-amber-300">
              Vòng Quay Kỳ Diệu — Trường Quay TBS
            </div>
            <button
              type="button"
              disabled={wheelSpinning}
              onClick={spinWheel}
              className="px-6 py-3 rounded-2xl text-sm font-black bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-500 text-slate-950 shadow-[0_0_24px_rgba(251,191,36,0.45)] hover:brightness-110 transition disabled:opacity-50"
            >
              {wheelSpinning ? 'Đang quay...' : 'QUAY VÒNG QUAY KỲ DIỆU'}
            </button>
            {wheelPendingBonus && (
              <div className="p-3 rounded-2xl bg-white/10 border border-white/20 text-xs sm:text-sm font-bold text-amber-200">
                Ô quay trúng: <strong className="text-white">{wheelPendingBonus.label}</strong>
                {wheelPendingBonus.special === 'skip'
                  ? ' — Đang chuyển lượt...'
                  : ' — Trả lời đúng câu bên dưới để nhận thưởng!'}
              </div>
            )}
          </div>
        </div>
      )}

      {(game.archetype === 'tiles' || game.archetype === 'crossword') && (
        <div className="rounded-3xl p-4 sm:p-5 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white shadow-xl border border-indigo-400/35 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-black uppercase tracking-wider text-cyan-200">
              {game.archetype === 'crossword'
                ? `Ô Chữ Bí Ẩn — Từ khóa dọc (${cleanKeywordLetters.length || 5} chữ cái)`
                : `Lật Mảnh Ghép (${tileGridSize}×${tileGridSize}) — Mở mảnh ghép khám phá bức tranh`}
            </div>
            {secretKeyword && (
              <form onSubmit={handleGuessSecretKeyword} className="flex items-center gap-1.5">
                <input
                  value={guessInput}
                  onChange={(e) => setGuessInput(e.target.value)}
                  placeholder="Đoán từ khóa bí mật..."
                  className="px-3 py-1.5 rounded-xl border border-emerald-400/50 bg-slate-950/70 text-white placeholder:text-slate-400 text-xs font-bold"
                />
                <button type="submit" className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-extrabold tbs-btn-emerald">
                  <KeyRound className="w-3.5 h-3.5" /> Đoán (+300đ)
                </button>
              </form>
            )}
          </div>

          {game.archetype === 'tiles' ? (
            <div className="relative rounded-2xl overflow-hidden border-2 border-amber-400/50 shadow-inner min-h-[190px]">
              {/* Real Hidden Illustrated Math Artwork Revealed Underneath */}
              <div className="absolute inset-0">
                <TilesHiddenArtBackdrop keyword={secretKeyword || 'TOÁN HỌC'} />
              </div>
              <div
                className="relative z-10 grid gap-1.5 p-2 min-h-[190px]"
                style={{ gridTemplateColumns: `repeat(${tileGridSize}, minmax(0, 1fr))` }}
              >
                {Array.from({ length: tileTotal }, (_, idx) => {
                  const opened = openedTiles.includes(idx);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setQIndex(idx % Math.max(1, playableQs.length));
                        setActiveTile(idx);
                      }}
                      className={`rounded-xl font-black text-base transition-all duration-500 flex items-center justify-center ${
                        opened
                          ? 'bg-transparent border border-white/20 text-transparent hover:bg-white/10'
                          : activeTile === idx
                            ? 'bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 border-2 border-white shadow-lg scale-[1.03]'
                            : 'bg-gradient-to-br from-indigo-600/95 to-blue-700/95 text-white border border-white/30 hover:brightness-115 shadow-md'
                      }`}
                    >
                      {opened ? '✓' : `#${idx + 1}`}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap justify-center gap-2 py-1">
              {Array.from({ length: Math.max(5, cleanKeywordLetters.length) }, (_, idx) => {
                const opened = openedTiles.includes(idx);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setQIndex(idx % Math.max(1, playableQs.length));
                      setActiveTile(idx);
                    }}
                    className={`w-16 h-16 rounded-2xl font-black text-lg border-2 transition-all flex flex-col items-center justify-center shadow-lg ${
                      opened
                        ? 'bg-gradient-to-b from-amber-300 to-amber-500 text-slate-950 border-white shadow-[0_0_16px_rgba(251,191,36,0.5)]'
                        : activeTile === idx
                          ? 'bg-indigo-600 text-white border-cyan-300 scale-105'
                          : 'bg-white/10 text-white border-white/25 hover:border-amber-300'
                    }`}
                  >
                    <span className="text-[10px] opacity-75 leading-none">Hàng {idx + 1}</span>
                    <span className="mt-1">{opened ? cleanKeywordLetters[idx] || '★' : '?'}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* QUESTION CARD (KaTeX + SVG + Interactive 2D/3D + MC / TF / SA) */}
      {curQ && (
        <div className="tbs-glass rounded-3xl p-5 sm:p-7 space-y-5 shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-900 dark:text-indigo-200">
              {game.archetype === 'olympia'
                ? `Vòng ${qIndex < 3 ? 'Khởi động' : qIndex < 6 ? 'Vượt CNV' : qIndex < 9 ? 'Tăng tốc' : 'Về đích'}`
                : game.archetype === 'millionaire'
                  ? `Mốc ${qIndex + 1}: ${MILLIONAIRE_LADDER[Math.min(qIndex, MILLIONAIRE_LADDER.length - 1)].toLocaleString('vi-VN')} điểm`
                  : `Câu hỏi ${curQ.type} • Lớp ${curQ.grade} • ${curQ.level}`}
            </span>

            {/* Power-ups & Lifelines */}
            <div className="flex flex-wrap items-center gap-1.5">
              {game.archetype === 'olympia' && (
                <>
                  <div className="inline-flex items-center rounded-xl border border-indigo-200 dark:border-indigo-700 overflow-hidden text-[11px] font-black">
                    {([10, 20, 30, 40] as const).map((tier) => (
                      <button
                        key={tier}
                        type="button"
                        onClick={() => setOlympiaPts(tier)}
                        className={`px-2 py-1 transition ${
                          olympiaPts === tier ? 'bg-indigo-600 text-white' : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                        }`}
                        title={`Gói câu hỏi Olympia ${tier} điểm`}
                      >
                        {tier}đ
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setHopeStar((v) => !v)}
                    className={`inline-flex items-center gap-1 px-3 py-1 rounded-xl text-xs font-bold ${
                      hopeStar ? 'bg-amber-500 text-white shadow' : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    <Star className="w-3.5 h-3.5" /> Ngôi sao hy vọng (x2 / -{olympiaPts / 2}đ)
                  </button>
                  {!vcnvSolved && qIndex >= 3 && qIndex < 7 && (
                    <div className="inline-flex items-center gap-1">
                      <input
                        value={vcnvGuess}
                        onChange={(e) => setVcnvGuess(e.target.value)}
                        placeholder="Từ khóa VCNV (+60đ)..."
                        className="px-2 py-1 rounded-lg border dark:border-slate-700 bg-white dark:bg-slate-900 text-xs w-36"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const target = (config?.params?.vcnvKeyword || curQ.topic || 'TOAN HOC').toString().trim().toLowerCase();
                          if (vcnvGuess.trim() && (vcnvGuess.trim().toLowerCase().includes(target.slice(0, 4)) || target.includes(vcnvGuess.trim().toLowerCase()))) {
                            setVcnvSolved(true);
                            setScores((prev) => prev.map((sc, i) => (i === activeTeam ? sc + 60 : sc)));
                            audioEngine.play('win');
                            confetti({ particleCount: 70, spread: 60, origin: { y: 0.6 } });
                            setLifelineHint(`🏆 ${safeTeams[activeTeam]} giải xuất sắc Từ khóa VCNV (+60 điểm)!`);
                          } else {
                            setLifelineHint('Chưa đúng từ khóa VCNV — thử lại ở lượt sau nhé!');
                          }
                          setVcnvGuess('');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-extrabold"
                      >
                        Đoán VCNV
                      </button>
                    </div>
                  )}
                </>
              )}
              {game.archetype === 'millionaire' && curQ.type === 'MC' && (
                <>
                  <button
                    type="button"
                    disabled={used5050}
                    onClick={() => {
                      const ci = resolveCorrectOptionIndex(curQ);
                      setEliminated([0, 1, 2, 3].filter((i) => i !== ci).sort(() => Math.random() - 0.5).slice(0, 2));
                      setUsed5050(true);
                      audioEngine.play('powerup');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold bg-violet-600 text-white disabled:opacity-35"
                  >
                    <Shield className="w-3.5 h-3.5" /> 50:50
                  </button>
                  <button
                    type="button"
                    disabled={usedAudience}
                    onClick={() => {
                      const ci = resolveCorrectOptionIndex(curQ);
                      const letters = ['A', 'B', 'C', 'D'];
                      const pcts = letters.map((_, i) => (i === ci ? 58 + Math.floor(Math.random() * 18) : 5 + Math.floor(Math.random() * 12)));
                      setLifelineHint(`📊 Khảo sát khán giả trường quay: ${letters.map((l, i) => `${l}: ${pcts[i]}%`).join(' · ')}`);
                      setUsedAudience(true);
                      audioEngine.play('powerup');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold bg-sky-600 text-white disabled:opacity-35"
                  >
                    <Users className="w-3.5 h-3.5" /> Khán giả
                  </button>
                  <button
                    type="button"
                    disabled={usedPhone}
                    onClick={() => {
                      const ci = resolveCorrectOptionIndex(curQ);
                      setLifelineHint(`📞 Người thân gợi ý: "Mình khá chắc chắn đáp án là ${['A', 'B', 'C', 'D'][ci]}!"`);
                      setUsedPhone(true);
                      audioEngine.play('powerup');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold bg-emerald-600 text-white disabled:opacity-35"
                  >
                    <Phone className="w-3.5 h-3.5" /> Gọi điện
                  </button>
                  <button
                    type="button"
                    disabled={usedSwap || playableQs.length <= 1}
                    onClick={() => {
                      setUsedSwap(true);
                      setQIndex((i) => (i + 1) % playableQs.length);
                      setEliminated([]);
                      setLifelineHint('🔄 Đã đổi sang câu hỏi dự phòng!');
                      audioEngine.play('powerup');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold bg-amber-600 text-white disabled:opacity-35"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Đổi câu
                  </button>
                </>
              )}
            </div>
          </div>

          {lifelineHint && (
            <div className="p-3 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-xs font-extrabold text-indigo-800 dark:text-indigo-200">
              {lifelineHint}
            </div>
          )}

          <MathContent content={curQ.text} className="text-base sm:text-lg font-medium" />
          {curQ.image && <QuestionImageView image={curQ.image} />}
          {curQ.plot && <InteractivePlotView config={curQ.plot} height={240} />}
          {curQ.solid && <InteractiveSolidView config={curQ.solid} height={240} />}

          {feedback && (
            <div className="space-y-3">
              <div
                className={`p-3.5 rounded-2xl text-sm font-extrabold text-center ${
                  feedback.ok ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                }`}
              >
                {feedback.msg}
              </div>
              {showExplanationAfter && curQ.explanation && (
                <div className="p-4 rounded-2xl bg-sky-50/90 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 text-xs space-y-1">
                  <div className="font-extrabold text-sky-700 dark:text-sky-300 flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4" /> Lời giải chi tiết
                  </div>
                  <MathContent content={curQ.explanation} />
                </div>
              )}
              {feedback.waitNext && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => advanceToNextTurn(Boolean(feedback.endAfter), scores, corrects, wrongs)}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-extrabold tbs-btn-primary"
                  >
                    {feedback.endAfter ? 'Xem kết quả chung cuộc' : 'Câu tiếp theo'} <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Answer Input Area: MC / TF / SA */}
          {curQ.type === 'MC' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {(curQ.options || []).map((opt, idx) => {
                const isElim = eliminated.includes(idx);
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={isElim || Boolean(feedback) || freezeLeft > 0}
                    onClick={() => handleAnswer(idx === resolveCorrectOptionIndex(curQ))}
                    className={`tbs-opt-card tbs-opt-${idx % 4} p-4 rounded-2xl text-left flex items-center gap-3.5 ${
                      isElim ? 'opacity-20 line-through' : ''
                    } ${freezeLeft > 0 ? 'opacity-50 cursor-not-allowed' : ''}`}
                  >
                    <span className="tbs-opt-key w-9 h-9 rounded-xl flex items-center justify-center font-black shrink-0">
                      {['A', 'B', 'C', 'D'][idx]}
                    </span>
                    <MathContent content={stripOptionPrefix(opt)} inline className="text-sm font-semibold" />
                  </button>
                );
              })}
            </div>
          ) : curQ.type === 'TF' && curQ.statements?.length ? (
            <div className="space-y-3">
              {curQ.statements.map((st, si) => (
                <div
                  key={si}
                  className="p-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/85 dark:bg-slate-900/70 flex flex-wrap items-center justify-between gap-2 text-sm"
                >
                  <div className="flex items-start gap-2 flex-1 min-w-[200px]">
                    <strong className="text-indigo-600">{['a', 'b', 'c', 'd'][si]})</strong>
                    <MathContent content={st.text} inline />
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={Boolean(feedback) || freezeLeft > 0}
                      onClick={() => setTfDraft((d) => ({ ...d, [si]: true }))}
                      className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border ${
                        tfDraft[si] === true ? 'bg-emerald-600 text-white border-emerald-600' : 'border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      Đúng
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(feedback) || freezeLeft > 0}
                      onClick={() => setTfDraft((d) => ({ ...d, [si]: false }))}
                      className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border ${
                        tfDraft[si] === false ? 'bg-rose-600 text-white border-rose-600' : 'border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      Sai
                    </button>
                  </div>
                </div>
              ))}
              <button
                type="button"
                disabled={Boolean(feedback) || freezeLeft > 0}
                onClick={() => {
                  const stmts = curQ.statements || [];
                  const rightCnt = stmts.filter((st, i) => tfDraft[i] === st.isTrue).length;
                  const ratio = stmts.length ? rightCnt / stmts.length : 0;
                  handleAnswer(
                    rightCnt === stmts.length,
                    `Đúng ${rightCnt}/${stmts.length} mệnh đề!`,
                    ratio
                  );
                }}
                className="px-6 py-2.5 rounded-xl text-xs font-extrabold tbs-btn-primary disabled:opacity-50"
              >
                Chốt đáp án Đúng/Sai
              </button>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (freezeLeft > 0) return;
                const res = checkMathEquivalence(saInput, curQ.answer);
                handleAnswer(res.isMatch);
              }}
              className="flex gap-2 max-w-md"
            >
              <input
                value={saInput}
                onChange={(e) => setSaInput(e.target.value)}
                disabled={Boolean(feedback) || freezeLeft > 0}
                placeholder="Nhập đáp án toán học (CAS kiểm tra tự động)..."
                className="flex-1 px-4 py-2.5 rounded-xl border-2 border-indigo-400 bg-white dark:bg-slate-900 font-mono font-bold text-sm"
              />
              <button
                type="submit"
                disabled={Boolean(feedback) || freezeLeft > 0}
                className="px-5 py-2.5 rounded-xl text-sm font-extrabold tbs-btn-primary disabled:opacity-50"
              >
                Trả lời
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
};
