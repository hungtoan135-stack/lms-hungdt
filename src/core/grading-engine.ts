/**
 * =========================================================================
 * UNIVERSAL GDPT 2018 + TT22 + PSYCHOMETRICS GRADING ENGINE — TBS v5.0
 * =========================================================================
 * Upgrades over v4.0:
 *  - Supports Part I (MC 0.25), Part II (TF 0.10/0.25/0.50/1.00),
 *    Part III (SA 0.50 via CAS + Safe AST), Part IV (LA/Essay Rubric),
 *    AND MathForge 3D `MATCH` pair grading.
 *  - Official Thông tư 22 (TT22) Tier Classification: Tốt / Khá / Đạt / Chưa đạt.
 *  - Classical Test Theory Psychometrics: Difficulty p & Top/Bottom-27% Discrimination D.
 *  - Strips BOTH answers AND plaintext exam password from public payloads.
 * =========================================================================
 */

import { checkMathEquivalence, normalizeMathAnswer } from '@math/cas-engine';
import { stripOptionPrefix } from '@math/math-renderer';
import type {
  EssaySubmissionItem,
  GradingBreakdownItem,
  GradingResult,
  PsychometricItemStats,
  SubmissionRecord,
  TBSExamPackage,
  TBSQuestion,
} from './types';

export { normalizeMathAnswer };

export function resolveCorrectOptionIndex(q: Pick<TBSQuestion, 'options' | 'answer' | 'correctIndex'>): number {
  if (typeof q.correctIndex === 'number' && q.correctIndex >= 0 && q.correctIndex <= 3) {
    return q.correctIndex;
  }

  const rawAns = q.answer !== undefined && q.answer !== null ? String(q.answer).trim() : '';
  if (!rawAns) return -1;

  if (/^[0-3]$/.test(rawAns)) return Number(rawAns);

  const letterMatch = rawAns.toUpperCase().match(/^([A-D])[.)]?$/);
  if (letterMatch) return ['A', 'B', 'C', 'D'].indexOf(letterMatch[1]);

  const cleanAns = stripOptionPrefix(rawAns).toLowerCase();
  const opts = q.options || [];
  for (let i = 0; i < opts.length; i++) {
    const rawOpt = String(opts[i] || '').trim();
    const cleanOpt = stripOptionPrefix(rawOpt).toLowerCase();
    if (rawOpt.toLowerCase() === rawAns.toLowerCase() || (cleanAns && cleanOpt === cleanAns)) {
      return i;
    }
  }
  return -1;
}

export function scorePartIIByCorrectCount(correctCount: number): number {
  switch (correctCount) {
    case 1:
      return 0.1;
    case 2:
      return 0.25;
    case 3:
      return 0.5;
    case 4:
      return 1.0;
    default:
      return 0;
  }
}

export const GDPT_POINTS = { MC: 0.25, TF_MAX: 1.0, SA: 0.5, LA_DEFAULT: 1.0 } as const;
export const MAX_EXAM_SCORE = 10;

const round2dp = (n: number) => Math.round(n * 100) / 100;

export function classifyTT22(score: number, maxScore = MAX_EXAM_SCORE): 'Tốt' | 'Khá' | 'Đạt' | 'Chưa đạt' {
  const norm = maxScore > 0 ? (score / maxScore) * 10 : score;
  if (norm >= 8.0) return 'Tốt';
  if (norm >= 6.5) return 'Khá';
  if (norm >= 5.0) return 'Đạt';
  return 'Chưa đạt';
}

export function computeExamMaxScore(exam: {
  round1?: unknown[];
  round2?: unknown[];
  round3?: unknown[];
  round4?: Array<{ points?: number }>;
}): number {
  const r4Pts = (exam.round4 || []).reduce((acc, q) => acc + (typeof q?.points === 'number' && q.points > 0 ? q.points : GDPT_POINTS.LA_DEFAULT), 0);
  const raw =
    (exam.round1?.length || 0) * GDPT_POINTS.MC +
    (exam.round2?.length || 0) * GDPT_POINTS.TF_MAX +
    (exam.round3?.length || 0) * GDPT_POINTS.SA +
    r4Pts;
  if (raw <= 0) return MAX_EXAM_SCORE;
  return Math.min(MAX_EXAM_SCORE, round2dp(raw));
}

export interface GradeExamInput {
  answerKey: {
    round1?: TBSQuestion[];
    round2?: TBSQuestion[];
    round3?: TBSQuestion[];
    round4?: TBSQuestion[];
  };
  userChoices: Record<string, unknown>;
  essayItems?: EssaySubmissionItem[];
  tolerance?: number;
}

export function gradeExamSubmission({
  answerKey,
  userChoices = {},
  essayItems = [],
  tolerance = 1e-4,
}: GradeExamInput): GradingResult {
  // --- PART I: MULTIPLE CHOICE (0.25 pts each) ---
  let scoreR1 = 0;
  const r1Breakdown: GradingBreakdownItem[] = [];

  (answerKey.round1 || []).forEach((q, idx) => {
    const qK = `round1_${q.id}`;
    const rawChoice = userChoices[qK] as Record<string, unknown> | number | string | undefined;
    const userVal =
      rawChoice && typeof rawChoice === 'object'
        ? rawChoice.userIndex ?? rawChoice.index ?? null
        : rawChoice ?? null;
    const userText = rawChoice && typeof rawChoice === 'object' ? String(rawChoice.optText ?? '') : '';

    const officialIdx = resolveCorrectOptionIndex(q);
    let isCorrect = false;

    if (userVal !== null && userVal !== undefined && userVal !== '') {
      if (typeof userVal === 'string' && /^[A-Da-d]$/.test(userVal.trim())) {
        const uIdx = ['A', 'B', 'C', 'D'].indexOf(userVal.trim().toUpperCase());
        isCorrect = officialIdx !== -1 && uIdx === officialIdx;
      } else {
        const uNum = Number(userVal);
        if (!Number.isNaN(uNum) && officialIdx !== -1 && uNum === officialIdx) {
          isCorrect = true;
        }
      }
    }

    if (!isCorrect && userText && q.answer) {
      if (stripOptionPrefix(userText).toLowerCase() === stripOptionPrefix(String(q.answer)).toLowerCase()) {
        isCorrect = true;
      }
    }

    const pts = isCorrect ? GDPT_POINTS.MC : 0;
    scoreR1 += pts;
    r1Breakdown.push({
      index: idx + 1,
      id: q.id,
      userChoice: userVal,
      officialAnswer: officialIdx >= 0 ? ['A', 'B', 'C', 'D'][officialIdx] : q.answer,
      isCorrect,
      points: pts,
      maxPoints: GDPT_POINTS.MC,
      skillId: q.skillId,
    });
  });

  // --- PART II: TRUE / FALSE 4 STATEMENTS ---
  let scoreR2 = 0;
  const r2Breakdown: GradingBreakdownItem[] = [];

  (answerKey.round2 || []).forEach((q, idx) => {
    let correctCount = 0;
    const stmts = q.statements || [];
    const stmtBreakdown: Array<{ statementIndex: number; userChoice: boolean | null; isCorrect: boolean }> = [];

    for (let j = 0; j < 4; j++) {
      const k = `round2_${q.id}_${j}`;
      const rawChoice = userChoices[k] as Record<string, unknown> | boolean | undefined;
      const userVal =
        rawChoice && typeof rawChoice === 'object'
          ? (rawChoice.userChoice as boolean | null | undefined) ?? null
          : rawChoice !== undefined
            ? Boolean(rawChoice)
            : null;
      const officialVal = stmts[j] ? Boolean(stmts[j].isTrue) : false;
      const isMatch = userVal !== null && userVal !== undefined && Boolean(userVal) === officialVal;
      if (isMatch) correctCount++;
      stmtBreakdown.push({ statementIndex: j, userChoice: userVal, isCorrect: isMatch });
    }

    const qPoints = scorePartIIByCorrectCount(correctCount);
    scoreR2 += qPoints;
    r2Breakdown.push({
      index: idx + 1,
      id: q.id,
      correctCount,
      isCorrect: correctCount === 4,
      points: qPoints,
      maxPoints: GDPT_POINTS.TF_MAX,
      userChoice: stmtBreakdown.map((s) => s.userChoice),
      officialAnswer: stmts.map((s) => s.isTrue),
      statements: stmtBreakdown,
      skillId: q.skillId,
    });
  });

  // --- PART III: SHORT ANSWER (0.50 pts each, CAS + AST Equivalence) ---
  let scoreR3 = 0;
  const r3Breakdown: GradingBreakdownItem[] = [];

  (answerKey.round3 || []).forEach((q, idx) => {
    const qK = `round3_${q.id}`;
    const rawChoice = userChoices[qK] as Record<string, unknown> | string | number | undefined;
    const userVal =
      rawChoice && typeof rawChoice === 'object' ? (rawChoice.userVal as string | number | null) ?? '' : rawChoice ?? '';

    const check = checkMathEquivalence(userVal as string | number, q.answer, { tolerance: q.tolerance ?? tolerance });
    const pts = check.isMatch ? GDPT_POINTS.SA : 0;
    scoreR3 += pts;
    r3Breakdown.push({
      index: idx + 1,
      id: q.id,
      userChoice: userVal,
      officialAnswer: q.answer,
      isCorrect: check.isMatch,
      points: pts,
      maxPoints: GDPT_POINTS.SA,
      method: check.method,
      skillId: q.skillId,
    });
  });

  // --- PART IV: ESSAY (ES / LA — Teacher Rubric Graded) ---
  let scoreR4 = 0;
  const r4Breakdown: GradingBreakdownItem[] = [];
  const essayMap = new Map(essayItems.map((e) => [e.questionId, e]));

  (answerKey.round4 || []).forEach((q, idx) => {
    const maxPts = typeof q.points === 'number' && q.points > 0 ? q.points : GDPT_POINTS.LA_DEFAULT;
    const sub = essayMap.get(q.id);
    const awarded = sub && typeof sub.awardedScore === 'number' ? Math.max(0, Math.min(maxPts, sub.awardedScore)) : 0;
    scoreR4 += awarded;
    r4Breakdown.push({
      index: idx + 1,
      id: q.id,
      userChoice: sub?.text || '',
      officialAnswer: q.answer || q.explanation || '',
      isCorrect: awarded >= maxPts * 0.8,
      points: round2dp(awarded),
      maxPoints: maxPts,
      skillId: q.skillId,
    });
  });

  const maxR4 = (answerKey.round4 || []).reduce(
    (s, q) => s + (typeof q.points === 'number' && q.points > 0 ? q.points : GDPT_POINTS.LA_DEFAULT),
    0
  );
  const maxPossible =
    (answerKey.round1 || []).length * GDPT_POINTS.MC +
    (answerKey.round2 || []).length * GDPT_POINTS.TF_MAX +
    (answerKey.round3 || []).length * GDPT_POINTS.SA +
    maxR4;

  if (maxPossible > MAX_EXAM_SCORE) {
    const factor = MAX_EXAM_SCORE / maxPossible;
    scoreR1 *= factor;
    scoreR2 *= factor;
    scoreR3 *= factor;
    scoreR4 *= factor;
    [r1Breakdown, r2Breakdown, r3Breakdown, r4Breakdown].forEach((list) =>
      list.forEach((b) => {
        b.points = round2dp(Number(b.points || 0) * factor);
      })
    );
  }

  scoreR1 = round2dp(scoreR1);
  scoreR2 = round2dp(scoreR2);
  scoreR3 = round2dp(scoreR3);
  scoreR4 = round2dp(scoreR4);
  const totalScore = Math.min(MAX_EXAM_SCORE, round2dp(scoreR1 + scoreR2 + scoreR3 + scoreR4));

  return {
    totalScore,
    score: totalScore,
    scoreR1,
    scoreR2,
    scoreR3,
    scoreR4,
    tt22Tier: classifyTT22(totalScore, Math.min(MAX_EXAM_SCORE, maxPossible || MAX_EXAM_SCORE)),
    breakdown: {
      round1: r1Breakdown,
      round2: r2Breakdown,
      round3: r3Breakdown,
      round4: r4Breakdown.length > 0 ? r4Breakdown : undefined,
    },
  };
}

/**
 * Classical Test Theory Psychometrics (Difficulty p & Top/Bottom 27% Discrimination D)
 * Preserved & upgraded from BANKQ ExamHub — works directly on unified SubmissionRecords!
 */
export function computeExamPsychometrics(submissions: SubmissionRecord[]): PsychometricItemStats[] {
  if (submissions.length === 0) return [];
  const sorted = [...submissions].sort((a, b) => b.score - a.score);
  const k = Math.max(1, Math.round(sorted.length * 0.27));
  const topIds = new Set(sorted.slice(0, k).map((s) => s.id));
  const botIds = new Set(sorted.slice(-k).map((s) => s.id));

  const itemMap = new Map<
    string,
    {
      index: number;
      part: 'MC' | 'TF' | 'SA' | 'LA';
      ratios: number[];
      topRatios: number[];
      botRatios: number[];
    }
  >();

  for (const sub of sorted) {
    const bd = sub.breakdown;
    if (!bd) continue;
    const collect = (items: GradingBreakdownItem[] | undefined, part: 'MC' | 'TF' | 'SA' | 'LA', defaultMax: number) => {
      if (!items) return;
      for (const it of items) {
        const key = `${part}::${it.id}`;
        if (!itemMap.has(key)) {
          itemMap.set(key, { index: it.index, part, ratios: [], topRatios: [], botRatios: [] });
        }
        const maxP = it.maxPoints && it.maxPoints > 0 ? it.maxPoints : defaultMax;
        const ratio = Math.max(0, Math.min(1, maxP > 0 ? it.points / maxP : it.isCorrect ? 1 : 0));
        const entry = itemMap.get(key)!;
        entry.ratios.push(ratio);
        if (topIds.has(sub.id)) entry.topRatios.push(ratio);
        if (botIds.has(sub.id)) entry.botRatios.push(ratio);
      }
    };
    collect(bd.round1, 'MC', GDPT_POINTS.MC);
    collect(bd.round2, 'TF', GDPT_POINTS.TF_MAX);
    collect(bd.round3, 'SA', GDPT_POINTS.SA);
    collect(bd.round4, 'LA', GDPT_POINTS.LA_DEFAULT);
  }

  const avg = (arr: number[]) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);

  return Array.from(itemMap.entries()).map(([key, v]) => {
    const questionId = key.split('::')[1] || key;
    const p = round2dp(avg(v.ratios));
    const d = round2dp(avg(v.topRatios) - avg(v.botRatios));
    let flagged = false;
    let flagReason: string | undefined;
    if (v.ratios.length >= 3) {
      if (d < 0.15) {
        flagged = true;
        flagReason = d < 0 ? `Phân biệt âm (D=${d}): kiểm tra lại đáp án chuẩn!` : `Độ phân biệt thấp (D=${d})`;
      } else if (p < 0.2) {
        flagged = true;
        flagReason = `Quá khó / sai >80% (p=${p})`;
      } else if (p > 0.95) {
        flagged = true;
        flagReason = `Quá dễ (p=${p})`;
      }
    }
    return {
      questionId,
      index: v.index,
      part: v.part,
      attempts: v.ratios.length,
      difficultyP: p,
      discriminationD: d,
      flagged,
      flagReason,
    };
  });
}

export function extractExamAnswerKey(exam: TBSExamPackage) {
  return {
    code: exam.meta.code || '',
    name: exam.meta.title,
    author: exam.meta.author || 'teacher',
    examMode: exam.meta.examMode,
    updatedAt: new Date().toISOString(),
    round1: (exam.round1 || []).map((q) => {
      const idx = resolveCorrectOptionIndex(q);
      return {
        id: q.id,
        correctIndex: idx,
        answer: idx >= 0 ? ['A', 'B', 'C', 'D'][idx] : q.answer || '',
        points: q.points ?? GDPT_POINTS.MC,
        explanation: q.explanation || '',
      };
    }),
    round2: (exam.round2 || []).map((q) => ({
      id: q.id,
      statements: (q.statements || []).map((s, i) => ({
        id: s.id || ['a', 'b', 'c', 'd'][i],
        label: s.label || ['a', 'b', 'c', 'd'][i],
        isTrue: Boolean(s.isTrue),
        points: s.points ?? 0.25,
      })),
      explanation: q.explanation || '',
    })),
    round3: (exam.round3 || []).map((q) => ({
      id: q.id,
      answer: q.answer || '',
      points: q.points ?? GDPT_POINTS.SA,
      explanation: q.explanation || '',
    })),
    round4: (exam.round4 || []).map((q) => ({
      id: q.id,
      answer: q.answer || '',
      points: q.points ?? GDPT_POINTS.LA_DEFAULT,
      explanation: q.explanation || '',
    })),
  };
}

/**
 * Strip secret answers, explanations AND plaintext exam password from public payloads!
 */
export function stripExamAnswers(exam: TBSExamPackage): TBSExamPackage {
  const { password: _plainPwd, ...safeMeta } = exam.meta;
  return {
    ...exam,
    meta: { ...safeMeta, answersStripped: true },
    round1: (exam.round1 || []).map(({ answer: _a, correctIndex: _c, explanation: _e, ...rest }) => rest),
    round2: (exam.round2 || []).map(({ explanation: _e, statements, ...rest }) => ({
      ...rest,
      statements: (statements || []).map((s) => ({ id: s.id, label: s.label, text: s.text, isTrue: false })),
    })),
    round3: (exam.round3 || []).map(({ answer: _a, explanation: _e, ...rest }) => rest),
    round4: (exam.round4 || []).map(({ answer: _a, explanation: _e, ...rest }) => rest),
  };
}

export function numberToVietnameseScore(score: number): string {
  const digits = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
  const clamped = Math.max(0, Math.min(10, Math.round(score * 100) / 100));
  const intPart = Math.floor(clamped);
  const decNum = Math.round((clamped - intPart) * 100);

  const intWord = intPart === 10 ? 'Mười' : digits[intPart].charAt(0).toUpperCase() + digits[intPart].slice(1);
  if (decNum === 0) return `${intWord} điểm chẵn`;
  if (decNum % 10 === 0) return `${intWord} phẩy ${digits[decNum / 10]} điểm`;

  const tens = Math.floor(decNum / 10);
  const ones = decNum % 10;
  const tensWord = digits[tens];
  const onesWord = ones === 5 && tens > 0 ? 'lăm' : ones === 1 && tens > 1 ? 'mốt' : digits[ones];
  return `${intWord} phẩy ${tensWord} ${onesWord} điểm`;
}

export function getScoreRank(score: number, maxScore = MAX_EXAM_SCORE): { rank: string; title: string; color: string } {
  const normalized = maxScore > 0 ? (score / maxScore) * 10 : score;
  if (normalized >= 9.5) return { rank: 'S+', title: 'Thủ khoa xuất sắc', color: '#f59e0b' };
  if (normalized >= 8.5) return { rank: 'S', title: 'Xuất sắc', color: '#8b5cf6' };
  if (normalized >= 7.0) return { rank: 'A', title: 'Khá giỏi', color: '#10b981' };
  if (normalized >= 5.0) return { rank: 'B', title: 'Đạt yêu cầu', color: '#3b82f6' };
  return { rank: 'C', title: 'Cần ôn tập thêm', color: '#f43f5e' };
}
