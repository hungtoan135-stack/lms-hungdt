import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import confetti from 'canvas-confetti';
import {
  X,
  Clock,
  CheckCircle2,
  XCircle,
  Lightbulb,
  Trophy,
  ArrowRight,
  Scale,
} from 'lucide-react';
import { MathContent, QuestionImageView } from '@/components/MathContent';
import { sanitizeHtmlSafe } from '@math/math-renderer';
import { audioEngine } from '@core/audio-engine';
import { renderBBTSVG, renderPlotSVG } from './core/svg-renderers';
import { computeMaterialTier, prepareAntiCheatQuestions, scoreQuestion } from './core/scoring';
import { TIER_META, type MaterialTier, type Stage } from './core/schema';

interface MathForgeStageBattleProps {
  stage: Stage;
  partLabel: string;
  onComplete: (result: {
    stageId: string;
    scorePct: number;
    tier: MaterialTier | null;
    points: number;
    maxPoints: number;
  }) => void;
  onClose: () => void;
}

export const MathForgeStageBattle: React.FC<MathForgeStageBattleProps> = ({
  stage,
  partLabel,
  onComplete,
  onClose,
}) => {
  const questions = useMemo(() => prepareAntiCheatQuestions(stage.questions, true), [stage]);
  const [idx, setIdx] = useState(0);
  const [bgdWeighted, setBgdWeighted] = useState(false);

  // Per-question user draft
  const [mcqChoice, setMcqChoice] = useState<number | null>(null);
  const [tfChoice, setTfChoice] = useState<Array<boolean | undefined>>([undefined, undefined, undefined, undefined]);
  const [shortVal, setShortVal] = useState('');
  const [matchMap, setMatchMap] = useState<Record<number, number>>({});
  const [showHint, setShowHint] = useState(false);

  const [gradedCurrent, setGradedCurrent] = useState<{ points: number; maxPoints: number; isPass: boolean } | null>(null);
  const [totals, setTotals] = useState({ points: 0, maxPoints: 0 });
  const [finished, setFinished] = useState(false);

  // Real countdown timer for Boss & BankQ timed stages!
  const initialSec = stage.timeLimitSec && stage.timeLimitSec > 0 ? stage.timeLimitSec : 0;
  const [secLeft, setSecLeft] = useState(initialSec);
  const totalsRef = useRef(totals);
  totalsRef.current = totals;

  useEffect(() => {
    if (finished || initialSec <= 0) return;
    const id = window.setInterval(() => {
      setSecLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [finished, initialSec]);

  useEffect(() => {
    if (!finished && initialSec > 0 && secLeft === 0) {
      setFinished(true);
      audioEngine.play('bell');
    }
  }, [secLeft, finished, initialSec]);

  const curQ = questions[idx];

  const resetInputs = () => {
    setMcqChoice(null);
    setTfChoice([undefined, undefined, undefined, undefined]);
    setShortVal('');
    setMatchMap({});
    setShowHint(false);
    setGradedCurrent(null);
  };

  const handleSubmitCurrent = () => {
    if (!curQ || gradedCurrent) return;
    let ans: number | boolean[] | string | Record<number, number> = '';
    if (curQ.type === 'mcq') ans = mcqChoice ?? -1;
    else if (curQ.type === 'tf4') ans = tfChoice.map((x) => Boolean(x));
    else if (curQ.type === 'match') ans = matchMap;
    else ans = shortVal;

    const res = scoreQuestion(curQ, ans, { bgdWeighted });
    setGradedCurrent(res);
    setTotals((prev) => ({
      points: Math.round((prev.points + res.points) * 100) / 100,
      maxPoints: Math.round((prev.maxPoints + res.maxPoints) * 100) / 100,
    }));
    audioEngine.play(res.isPass ? 'correct' : 'wrong');
  };

  const handleNext = () => {
    if (idx + 1 < questions.length) {
      setIdx((i) => i + 1);
      resetInputs();
    } else {
      setFinished(true);
      const pct = totalsRef.current.maxPoints > 0 ? Math.round((totalsRef.current.points / totalsRef.current.maxPoints) * 100) : 0;
      const tier = computeMaterialTier(pct);
      if (tier) {
        audioEngine.play('win');
        confetti({ particleCount: 110, spread: 80, origin: { y: 0.6 } });
      }
      onComplete({
        stageId: stage.id,
        scorePct: pct,
        tier,
        points: totalsRef.current.points,
        maxPoints: totalsRef.current.maxPoints,
      });
    }
  };

  const plotSvg = useMemo(() => (curQ?.plot ? renderPlotSVG(curQ.plot) : ''), [curQ]);
  const bbtSvg = useMemo(() => (curQ?.bbt ? renderBBTSVG(curQ.bbt) : ''), [curQ]);

  const finalPct = totals.maxPoints > 0 ? Math.round((totals.points / totals.maxPoints) * 100) : 0;
  const finalTier = computeMaterialTier(finalPct);

  return createPortal(
    <div className="fixed inset-0 z-[9999] bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-5">
      <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-3xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-700">
        {/* Top Bar */}
        <div className="px-5 py-3.5 bg-gradient-to-r from-slate-900 via-indigo-950 to-cyan-950 text-white flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-bold text-cyan-300 uppercase tracking-wider">
              {stage.isBoss ? '🔥 BOSS TẦNG 3D' : '⚙️ RÈN LINH KIỆN 3D'} • {partLabel}
            </div>
            <div className="font-black text-sm sm:text-base">{stage.title}</div>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 cursor-pointer font-bold" title="Bật thang điểm trọng số BGD 2025 (TN 0,25 · Đ/S 1,0 · TLN 0,5)">
              <Scale className="w-3.5 h-3.5 text-amber-300" />
              <input
                type="checkbox"
                checked={bgdWeighted}
                disabled={idx > 0 || Boolean(gradedCurrent)}
                onChange={(e) => setBgdWeighted(e.target.checked)}
              />
              Trọng số BGD 2025
            </label>
            {initialSec > 0 && (
              <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-mono font-black ${secLeft <= 20 ? 'bg-rose-600 animate-pulse' : 'bg-white/15'}`}>
                <Clock className="w-3.5 h-3.5" /> {Math.floor(secLeft / 60)}:{String(secLeft % 60).padStart(2, '0')}
              </span>
            )}
            <button type="button" onClick={onClose} className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {finished ? (
            <div className="py-8 text-center space-y-4">
              <div className="text-5xl">{finalTier === 'gold' ? '👑' : finalTier === 'carbon' ? '⚡' : finalTier === 'steel' ? '🛡️' : '🔧'}</div>
              <h3 className="text-2xl font-black">
                {finalTier ? `CHẾ TẠO THÀNH CÔNG: ${TIER_META[finalTier].label.toUpperCase()}!` : 'Chưa đủ 70% để lắp linh kiện!'}
              </h3>
              <div className="text-4xl font-black text-indigo-600 dark:text-indigo-400">
                {finalPct}% <span className="text-base text-slate-500">({totals.points} / {totals.maxPoints} điểm)</span>
              </div>
              <p className="text-xs text-slate-500">
                Chuẩn phân hạng MathForge 3D: ≥70% Thép • ≥85% Carbon • ≥95% Hoàng Kim Titanium!
              </p>
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2.5 rounded-xl tbs-btn-primary text-xs font-extrabold inline-flex items-center gap-1.5"
              >
                <Trophy className="w-4 h-4" /> Quay về Xưởng 3D Chiêm Ngưỡng Xe
              </button>
            </div>
          ) : curQ ? (
            <>
              <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                <span>Câu {idx + 1} / {questions.length} ({curQ.type.toUpperCase()})</span>
                <span>Điểm tích lũy: <b className="text-indigo-600">{totals.points}</b> / {totals.maxPoints}</span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border dark:border-slate-800 space-y-3">
                <div className="text-sm sm:text-base font-bold leading-relaxed">
                  <MathContent content={curQ.stem} />
                </div>
                {curQ.imageUrl && <QuestionImageView image={curQ.imageUrl} />}
                {plotSvg && <div className="flex justify-center" dangerouslySetInnerHTML={{ __html: sanitizeHtmlSafe(plotSvg) }} />}
                {bbtSvg && <div className="flex justify-center overflow-x-auto" dangerouslySetInnerHTML={{ __html: sanitizeHtmlSafe(bbtSvg) }} />}
                {curQ.svg && <div className="flex justify-center" dangerouslySetInnerHTML={{ __html: sanitizeHtmlSafe(curQ.svg) }} />}
              </div>

              {/* MCQ */}
              {curQ.type === 'mcq' && curQ.options && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-sm">
                  {curQ.options.map((opt, oi) => {
                    const picked = mcqChoice === oi;
                    const revealCorrect = gradedCurrent && oi === curQ.correct;
                    const revealWrong = gradedCurrent && picked && oi !== curQ.correct;
                    return (
                      <button
                        key={oi}
                        type="button"
                        disabled={Boolean(gradedCurrent)}
                        onClick={() => setMcqChoice(oi)}
                        className={`p-3.5 rounded-2xl border-2 text-left flex items-center gap-2.5 font-bold transition ${
                          revealCorrect
                            ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50'
                            : revealWrong
                              ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/50'
                              : picked
                                ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50'
                                : 'border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                        }`}
                      >
                        <span className="w-7 h-7 rounded-lg bg-slate-200 dark:bg-slate-800 flex items-center justify-center font-black text-xs shrink-0">
                          {['A', 'B', 'C', 'D'][oi]}
                        </span>
                        <MathContent content={opt} inline />
                      </button>
                    );
                  })}
                </div>
              )}

              {/* TF4 */}
              {curQ.type === 'tf4' && curQ.statements && (
                <div className="space-y-2 text-xs sm:text-sm">
                  {curQ.statements.map((st, si) => (
                    <div key={si} className="p-3 rounded-2xl border dark:border-slate-800 flex items-center justify-between gap-2">
                      <div>
                        <strong className="text-indigo-600 mr-1.5">{['a)', 'b)', 'c)', 'd)'][si]}</strong>
                        <MathContent content={st.text} inline />
                      </div>
                      <div className="flex gap-1.5 shrink-0">
                        {[true, false].map((val) => (
                          <button
                            key={String(val)}
                            type="button"
                            disabled={Boolean(gradedCurrent)}
                            onClick={() =>
                              setTfChoice((prev) => prev.map((x, i) => (i === si ? val : x)))
                            }
                            className={`px-3 py-1.5 rounded-xl font-black border text-xs ${
                              tfChoice[si] === val
                                ? val
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : 'bg-rose-600 text-white border-rose-600'
                                : 'border-slate-300 dark:border-slate-700'
                            }`}
                          >
                            {val ? 'ĐÚNG' : 'SAI'}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* MATCH */}
              {curQ.type === 'match' && curQ.pairs && (
                <div className="space-y-2 text-xs sm:text-sm">
                  {curQ.pairs.map((pair, pi) => (
                    <div key={pi} className="p-3 rounded-2xl border dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-2 items-center">
                      <div className="font-bold"><MathContent content={pair.left} inline /></div>
                      <select
                        disabled={Boolean(gradedCurrent)}
                        value={matchMap[pi] ?? ''}
                        onChange={(e) => setMatchMap((m) => ({ ...m, [pi]: Number(e.target.value) }))}
                        className="px-3 py-2 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-950 font-bold"
                      >
                        <option value="">-- Chọn vế ghép tương ứng --</option>
                        {curQ.pairs!.map((optPair, oi) => (
                          <option key={oi} value={oi}>{optPair.right}</option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              )}

              {/* SHORT */}
              {curQ.type === 'short' && (
                <input
                  disabled={Boolean(gradedCurrent)}
                  value={shortVal}
                  onChange={(e) => setShortVal(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && !gradedCurrent && handleSubmitCurrent()}
                  placeholder="Nhập đáp số (hỗ trợ CAS, phân số, dấu phẩy/chấm)..."
                  className="w-full px-4 py-3 rounded-2xl border-2 border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-950 font-mono text-base font-black"
                />
              )}

              {/* Hint & Feedback */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowHint((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 dark:text-amber-300"
                >
                  <Lightbulb className="w-4 h-4" /> {showHint ? 'Ẩn gợi ý' : 'Xem gợi ý giải'}
                </button>
                {!gradedCurrent ? (
                  <button
                    type="button"
                    onClick={handleSubmitCurrent}
                    className="px-5 py-2.5 rounded-xl tbs-btn-primary text-xs font-extrabold"
                  >
                    Chốt Đáp Án &amp; Chấm Điểm
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleNext}
                    className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1"
                  >
                    {idx + 1 < questions.length ? 'Câu tiếp theo' : 'Hoàn tất & Nhận linh kiện'} <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>

              {(showHint || gradedCurrent) && (
                <div className={`p-3.5 rounded-2xl text-xs space-y-1 border ${
                  gradedCurrent
                    ? gradedCurrent.isPass
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200'
                      : 'bg-rose-50 border-rose-300 text-rose-900 dark:bg-rose-950/40 dark:text-rose-200'
                    : 'bg-amber-50 border-amber-300 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200'
                }`}>
                  {gradedCurrent && (
                    <div className="font-black flex items-center gap-1.5">
                      {gradedCurrent.isPass ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                      {gradedCurrent.isPass ? `Chính xác! +${gradedCurrent.points}/${gradedCurrent.maxPoints}đ` : `Chưa đạt (+${gradedCurrent.points}/${gradedCurrent.maxPoints}đ)`}
                    </div>
                  )}
                  <div><b>Gợi ý / Lời giải:</b> <MathContent content={curQ.hint} inline /></div>
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>
    </div>,
    document.body
  );
};
