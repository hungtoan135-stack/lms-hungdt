import { checkMathEquivalence } from '@math/cas-engine';
import type { MaterialTier, Question } from './schema';

/**
 * Thang điểm lũy tiến Chuẩn BGD 2025 cho câu hỏi Đúng/Sai 4 ý:
 * 0 đúng -> 0 | 1 đúng -> 0.1 | 2 đúng -> 0.25 | 3 đúng -> 0.5 | 4 đúng -> 1.0
 */
export const TF4_PROGRESSIVE_SCORE = [0, 0.1, 0.25, 0.5, 1.0] as const;

export interface QuestionScoreResult {
  points: number;
  maxPoints: number;
  isPass: boolean;
  correctCount?: number;
  totalSubItems?: number;
}

export function normalizeNumericAnswer(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, '')
    .replace(/,/g, '.')
    .replace(/−/g, '-');
}

export function scoreQuestion(
  question: Question,
  answer: number | boolean[] | string | Record<number, number>,
  opts: { bgdWeighted?: boolean } = {}
): QuestionScoreResult {
  const bgd = Boolean(opts.bgdWeighted);
  if (question.type === 'mcq') {
    const ok = typeof answer === 'number' && answer === question.correct;
    const maxPts = bgd ? 0.25 : 1;
    return { points: ok ? maxPts : 0, maxPoints: maxPts, isPass: ok };
  }

  if (question.type === 'tf4') {
    const stmts = question.statements ?? [];
    const chosen = Array.isArray(answer) ? answer : [];
    let correctCount = 0;
    stmts.forEach((st, idx) => {
      if (chosen[idx] === st.answer) correctCount += 1;
    });
    const points = TF4_PROGRESSIVE_SCORE[Math.min(4, correctCount)] ?? 0;
    return {
      points,
      maxPoints: 1,
      isPass: correctCount >= 3,
      correctCount,
      totalSubItems: stmts.length,
    };
  }

  if (question.type === 'match') {
    const pairs = question.pairs ?? [];
    const mapping = (typeof answer === 'object' && !Array.isArray(answer) ? answer : {}) as Record<
      number,
      number
    >;
    let correctCount = 0;
    pairs.forEach((_, idx) => {
      if (mapping[idx] === idx) correctCount += 1;
    });
    const points = pairs.length > 0 ? Number((correctCount / pairs.length).toFixed(2)) : 0;
    return {
      points,
      maxPoints: 1,
      isPass: correctCount === pairs.length,
      correctCount,
      totalSubItems: pairs.length,
    };
  }

  // Short answer (CAS symbolic + numeric tolerance + exact string fallback)
  const expected = normalizeNumericAnswer(question.answer ?? '');
  const actualRaw = typeof answer === 'string' ? answer : '';
  const actual = normalizeNumericAnswer(actualRaw);
  const maxPts = bgd ? 0.5 : 1;
  if (!actual) return { points: 0, maxPoints: maxPts, isPass: false };

  let ok = actual.toLowerCase() === expected.toLowerCase();
  if (!ok) {
    const nExp = Number(expected);
    const nAct = Number(actual);
    const tol = question.tolerance ?? 1e-3;
    if (Number.isFinite(nExp) && Number.isFinite(nAct) && Math.abs(nExp - nAct) <= tol) {
      ok = true;
    }
  }
  if (!ok) {
    ok = checkMathEquivalence(actualRaw, question.answer ?? '', { tolerance: question.tolerance ?? 1e-3 }).isMatch;
  }
  return { points: ok ? maxPts : 0, maxPoints: maxPts, isPass: ok };
}

/**
 * Chuẩn phân hạng linh kiện theo kế hoạch:
 * - 95–100%: Hoàng kim (Titanium)
 * - 85–94%: Carbon (Hiếm)
 * - 70–84%: Thép (Tiêu chuẩn)
 * - < 70%: Chưa đạt (cần rèn lại linh kiện)
 */
export function computeMaterialTier(scorePct: number): MaterialTier | null {
  if (scorePct >= 95) return 'gold';
  if (scorePct >= 85) return 'carbon';
  if (scorePct >= 70) return 'steel';
  return null;
}

/**
 * Anti-cheat helper: shuffle MCQ options while preserving correct index
 */
export function shuffleMcqQuestion(question: Question): Question {
  if (question.type !== 'mcq' || !question.options || question.correct === undefined) {
    return question;
  }
  const indexed = question.options.map((text, idx) => ({
    text,
    isCorrect: idx === question.correct,
  }));
  for (let i = indexed.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [indexed[i], indexed[j]] = [indexed[j], indexed[i]];
  }
  return {
    ...question,
    options: indexed.map((item) => item.text),
    correct: indexed.findIndex((item) => item.isCorrect),
  };
}

/**
 * Prepare a shuffled session of questions (preserves phase progression warmup -> skill -> finish)
 */
export function prepareAntiCheatQuestions(questions: Question[], shuffle = true): Question[] {
  if (!shuffle) return questions.map((q) => ({ ...q }));
  return questions.map((q) => shuffleMcqQuestion(q));
}
