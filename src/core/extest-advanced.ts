/**
 * =========================================================================
 * EXTEST ADVANCED ENGINES — UNIFIED INTO TBS v5.0
 * =========================================================================
 * Merges the strongest engines from BANKQ-HUNGDT/extest-studio directly
 * (no iframe, 100% strict TypeScript, all known bugs fixed):
 *  1. 4-Shingle Jaccard + Cosine Token + Math Fingerprint Near-Duplicate Detector
 *  2. Mulberry32 Deterministic Seeded Exam Mixer + Exam Releases usedCount tracking
 *  3. FIXED Typst (.typ) Transpiler + Remote PDF Compiler API
 *  4. Canonical ex_test Formatter & Auto-Fixer
 *  5. FIXED TikZ Function Plot & Variation Table Generator (balanced deg() parens)
 *  6. Multi-Provider BYOK AI Client (Gemini + OpenAI/OpenRouter/Ollama + Vision OCR)
 *  7. Hardened Team Shared Bank (hashed invite codes + non-destructive republish)
 * =========================================================================
 */

import { collection, doc, getDoc, getDocs, setDoc, writeBatch } from 'firebase/firestore';
import { getFirebaseClients } from './firebase-dal';
import { idb } from './idb-store';
import { sha256Hex } from './storage-config';
import { resolveCorrectOptionIndex } from './grading-engine';
import type { ExamReleaseRecord, TBSExamPackage, TBSQuestion } from './types';

// ==================== 1. SHINGLE JACCARD NEAR-DUPLICATE DETECTOR ====================
export interface NearDuplicatePair {
  id: string;
  questionA: TBSQuestion;
  questionB: TBSQuestion;
  indexA: number;
  indexB: number;
  score: number;
  stemScore: number;
  optionsScore: number;
  mathScore: number;
  matchType: 'exact' | 'reordered' | 'high' | 'similar';
  reason: string;
  sharedTokens: string[];
}

export function canonicalizeMathText(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .replace(/\\true\b/g, ' ')
    .replace(/\\(?:dfrac|tfrac)\b/g, '\\frac')
    .replace(/\\(?:left|right|big|bigg|limits|displaystyle|noindent)\b/g, ' ')
    .replace(/\\(?:textbf|textit|emph|underline|text|mathrm)\{([^}]*)\}/g, '$1')
    .replace(/\\(?:quad|qquad)\b|\\[,;:!]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractMathFingerprints(raw: string): string[] {
  const formulas: string[] = [];
  const regex = /\$\$([\s\S]*?)\$\$|\\\[([\s\S]*?)\\\]|\$([^$]+)\$/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(raw)) !== null) {
    const body = (m[1] || m[2] || m[3] || '')
      .replace(/\\(?:dfrac|tfrac)/g, '\\frac')
      .replace(/\\(?:left|right|limits|displaystyle)/g, '')
      .replace(/\s+/g, '')
      .toLowerCase();
    if (body.length >= 2) formulas.push(body);
  }
  return formulas;
}

function buildShingles(text: string, k = 4): Set<string> {
  const compact = text.replace(/\s+/g, ' ').trim();
  const set = new Set<string>();
  if (compact.length <= k) {
    if (compact) set.add(compact);
    return set;
  }
  for (let i = 0; i <= compact.length - k; i++) set.add(compact.slice(i, i + k));
  return set;
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 && b.size === 0) return 1;
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  const [small, large] = a.size <= b.size ? [a, b] : [b, a];
  for (const item of small) if (large.has(item)) inter++;
  return inter / (a.size + b.size - inter);
}

function tokenCosine(aTokens: string[], bTokens: string[]): { score: number; shared: string[] } {
  if (!aTokens.length && !bTokens.length) return { score: 1, shared: [] };
  if (!aTokens.length || !bTokens.length) return { score: 0, shared: [] };
  const freqA = new Map<string, number>();
  const freqB = new Map<string, number>();
  aTokens.forEach((t) => freqA.set(t, (freqA.get(t) ?? 0) + 1));
  bTokens.forEach((t) => freqB.set(t, (freqB.get(t) ?? 0) + 1));
  let dot = 0;
  let normA = 0;
  let normB = 0;
  const shared: string[] = [];
  for (const [k, va] of freqA) {
    normA += va * va;
    const vb = freqB.get(k);
    if (vb) {
      dot += va * vb;
      if (k.length >= 3) shared.push(k);
    }
  }
  for (const vb of freqB.values()) normB += vb * vb;
  return { score: normA > 0 && normB > 0 ? dot / (Math.sqrt(normA) * Math.sqrt(normB)) : 0, shared: shared.slice(0, 8) };
}

export function computeQuestionHash64(q: Pick<TBSQuestion, 'type' | 'text' | 'options' | 'statements' | 'answer'>): string {
  const stem = canonicalizeMathText(q.text);
  const opts =
    q.type === 'MC'
      ? (q.options || []).map(canonicalizeMathText).sort().join('|')
      : q.type === 'TF'
        ? (q.statements || []).map((s) => canonicalizeMathText(s.text)).sort().join('|')
        : canonicalizeMathText(q.answer || '');
  const src = `${q.type}::${stem}::${opts}`;
  let h1 = 0xdeadbeef ^ src.length;
  let h2 = 0x41c6ce57 ^ src.length;
  for (let i = 0; i < src.length; i++) {
    const ch = src.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

export function findNearDuplicateQuestions(
  questions: TBSQuestion[],
  options: { threshold?: number; ignoreChoiceOrder?: boolean } = {}
): NearDuplicatePair[] {
  const threshold = options.threshold ?? 0.72;
  const ignoreChoiceOrder = options.ignoreChoiceOrder ?? true;
  if (questions.length < 2) return [];

  const sigs = questions.map((q, idx) => {
    const stemCanon = canonicalizeMathText(q.text);
    const optsRaw =
      q.type === 'MC'
        ? (q.options || []).map(canonicalizeMathText)
        : q.type === 'TF'
          ? (q.statements || []).map((s) => canonicalizeMathText(s.text))
          : [];
    const optsSorted = [...optsRaw].sort();
    const tokens = stemCanon.replace(/[{}()[\],.;:?!'"`~]/g, ' ').split(/\s+/).filter(Boolean);
    const mathSrc = [q.text, ...(q.options || []), ...(q.statements || []).map((s) => s.text), q.answer || ''].join(' ');
    const ansCanon = canonicalizeMathText(q.answer || '');
    return {
      q,
      idx,
      stemCanon,
      stemShingles: buildShingles(stemCanon, 4),
      tokens,
      optsRaw,
      optsSorted,
      optsShingles: buildShingles(optsSorted.join(' | '), 3),
      mathSet: new Set(extractMathFingerprints(mathSrc)),
      fullHash: `${q.type}::${stemCanon}::${optsRaw.join('|')}::${ansCanon}`,
      reorderedHash: `${q.type}::${stemCanon}::${optsSorted.join('|')}::${ansCanon}`,
    };
  });

  const pairs: NearDuplicatePair[] = [];
  for (let i = 0; i < sigs.length; i++) {
    const a = sigs[i];
    if (!a.stemCanon) continue;
    for (let j = i + 1; j < sigs.length; j++) {
      const b = sigs[j];
      if (!b.stemCanon) continue;

      const stemJacc = jaccard(a.stemShingles, b.stemShingles);
      const { score: stemCos, shared } = tokenCosine(a.tokens, b.tokens);
      const stemScore = 0.55 * stemJacc + 0.45 * stemCos;

      const hasOpts = a.optsSorted.length > 0 && b.optsSorted.length > 0;
      let optionsScore = 0;
      if (hasOpts) {
        if (ignoreChoiceOrder) {
          optionsScore = Math.max(jaccard(new Set(a.optsSorted), new Set(b.optsSorted)), jaccard(a.optsShingles, b.optsShingles));
        } else {
          let same = 0;
          const len = Math.max(a.optsRaw.length, b.optsRaw.length);
          for (let k = 0; k < Math.min(a.optsRaw.length, b.optsRaw.length); k++) if (a.optsRaw[k] === b.optsRaw[k]) same++;
          optionsScore = len > 0 ? same / len : 0;
        }
      }

      const mathScore = a.mathSet.size > 0 && b.mathSet.size > 0 ? jaccard(a.mathSet, b.mathSet) : stemScore;

      let matchType: NearDuplicatePair['matchType'] = 'similar';
      let finalScore: number;
      let reason: string;

      if (a.fullHash === b.fullHash) {
        finalScore = 1;
        matchType = 'exact';
        reason = 'Trùng lặp hoàn toàn (đề bài & đáp án giống hệt nhau)';
      } else if (ignoreChoiceOrder && a.reorderedHash === b.reorderedHash) {
        finalScore = 0.99;
        matchType = 'reordered';
        reason = 'Trùng hoàn toàn đề bài, chỉ đảo thứ tự phương án';
      } else {
        finalScore = hasOpts ? 0.6 * stemScore + 0.25 * optionsScore + 0.15 * mathScore : 0.78 * stemScore + 0.22 * mathScore;
        if (stemScore >= 0.92) finalScore = Math.max(finalScore, 0.9);
        matchType = finalScore >= 0.9 ? 'high' : 'similar';
        reason =
          matchType === 'high'
            ? 'Nội dung và biểu thức toán học tương đồng rất cao'
            : mathScore >= 0.75
              ? 'Trùng công thức toán học cốt lõi, diễn đạt khác nhau'
              : 'Cấu trúc đề bài và từ khóa có độ tương đồng đáng kể';
      }

      if (finalScore >= threshold) {
        pairs.push({
          id: `dup_${a.q.id}_${b.q.id}`,
          questionA: a.q,
          questionB: b.q,
          indexA: a.idx + 1,
          indexB: b.idx + 1,
          score: Math.min(1, Math.round(finalScore * 1000) / 1000),
          stemScore: Math.round(stemScore * 1000) / 1000,
          optionsScore: Math.round(optionsScore * 1000) / 1000,
          mathScore: Math.round(mathScore * 1000) / 1000,
          matchType,
          reason,
          sharedTokens: shared,
        });
      }
    }
  }
  return pairs.sort((x, y) => y.score - x.score);
}

// ==================== 2. MULBERRY32 DETERMINISTIC SEEDED MIXER ====================
export function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fnv1aHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function deterministicShuffle<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const LEVEL_RANK: Record<string, number> = {
  'Nhận biết': 1,
  'Thông hiểu': 2,
  'Vận dụng': 3,
  'Vận dụng cao': 4,
};

function shuffleByLevel(items: TBSQuestion[], rng: () => number, keepLevelOrder: boolean): TBSQuestion[] {
  if (!keepLevelOrder) return deterministicShuffle(items, rng);
  const buckets = new Map<number, TBSQuestion[]>();
  items.forEach((q) => {
    const r = LEVEL_RANK[q.level] || 2;
    if (!buckets.has(r)) buckets.set(r, []);
    buckets.get(r)!.push(q);
  });
  const out: TBSQuestion[] = [];
  Array.from(buckets.keys())
    .sort((a, b) => a - b)
    .forEach((k) => out.push(...deterministicShuffle(buckets.get(k)!, rng)));
  return out;
}

export function generateDeterministicExamVariants(
  exam: TBSExamPackage,
  opts: {
    seed: number;
    examCodes: string[];
    shuffleQuestions?: boolean;
    keepLevelOrder?: boolean;
    shuffleMcqOptions?: boolean;
    shuffleTfStatements?: boolean;
  }
): Array<{ code: string; exam: TBSExamPackage }> {
  const codes = opts.examCodes.map((c) => c.trim()).filter(Boolean);
  const effective = codes.length ? codes : ['101'];

  return effective.map((code, idx) => {
    const rng = createMulberry32((opts.seed ^ fnv1aHash(code) ^ ((idx + 1) * 2654435761)) >>> 0);
    const shuffleQ = opts.shuffleQuestions ?? true;
    const keepLevel = opts.keepLevelOrder ?? true;

    const r1Base = shuffleQ ? shuffleByLevel(exam.round1 || [], rng, keepLevel) : [...(exam.round1 || [])];
    const r1 = r1Base.map((q) => {
      if (!opts.shuffleMcqOptions || !q.options || q.options.length < 2) return { ...q };
      const origCorrect = resolveCorrectOptionIndex(q);
      const indexed = q.options.map((text, i) => ({ text, isCorrect: i === origCorrect }));
      const shuffled = deterministicShuffle(indexed, rng);
      const nextCorrect = shuffled.findIndex((x) => x.isCorrect);
      return {
        ...q,
        options: shuffled.map((x) => x.text),
        correctIndex: nextCorrect,
        answer: nextCorrect >= 0 ? ['A', 'B', 'C', 'D'][nextCorrect] : q.answer,
      };
    });

    const r2Base = shuffleQ ? shuffleByLevel(exam.round2 || [], rng, keepLevel) : [...(exam.round2 || [])];
    const r2 = r2Base.map((q) => {
      if (!opts.shuffleTfStatements || !q.statements || q.statements.length < 2) return { ...q };
      const shuffled = deterministicShuffle(q.statements, rng).map((st, i) => ({
        ...st,
        id: ['a', 'b', 'c', 'd'][i] || st.id,
        label: ['a', 'b', 'c', 'd'][i] || st.label,
      }));
      return {
        ...q,
        statements: shuffled,
        answer: shuffled.map((s) => (s.isTrue ? 'Đ' : 'S')).join(''),
      };
    });

    const r3 = shuffleQ ? shuffleByLevel(exam.round3 || [], rng, keepLevel) : [...(exam.round3 || [])];
    const r4 = shuffleQ ? shuffleByLevel(exam.round4 || [], rng, keepLevel) : [...(exam.round4 || [])];

    return {
      code,
      exam: {
        ...exam,
        meta: { ...exam.meta, variantCode: code },
        round1: r1,
        round2: r2,
        round3: r3,
        round4: r4.length ? r4 : undefined,
      },
    };
  });
}

/** Record an exam release and bump `usedCount` for every included question in IndexedDB. */
export async function recordExamRelease(
  exam: TBSExamPackage,
  examCodes: string[],
  seed: number,
  roomCode?: string
): Promise<ExamReleaseRecord> {
  const allQs = [...(exam.round1 || []), ...(exam.round2 || []), ...(exam.round3 || []), ...(exam.round4 || [])];
  const hashes = allQs.map((q) => q.hash || computeQuestionHash64(q));
  const release: ExamReleaseRecord = {
    id: `rel_${Date.now().toString(36)}`,
    title: exam.meta.title,
    seed,
    examCodes,
    questionHashes: hashes,
    roomCode,
    createdAt: new Date().toISOString(),
  };
  await idb.examReleases.put(release);
  // Increment usedCount in local question vault
  for (const q of allQs) {
    const existing = await idb.questions.get(q.id);
    if (existing) {
      await idb.questions.update(q.id, { usedCount: (existing.usedCount || 0) + 1 });
    }
  }
  return release;
}

// ==================== 3. FIXED TYPST TRANSPILER (Fixes \displaystyle bug!) ====================
function escapeTypstText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/#/g, '\\#')
    .replace(/\*/g, '\\*')
    .replace(/_/g, '\\_')
    .replace(/@/g, '\\@')
    .replace(/</g, '\\<')
    .replace(/>/g, '\\>');
}

/**
 * FIXED LaTeX -> Typst Math Converter:
 * Eliminates the BANKQ bug where `\displaystyle` became unclosed `display(` with a single trailing `)`.
 */
export function latexMathToTypst(latex: string): string {
  let s = String(latex || '').trim();

  // Safely strip \displaystyle (or wrap scoped {\displaystyle ...} into display(...))
  s = s.replace(/\{\s*\\displaystyle(?![a-zA-Z])\s*([^{}]+)\}/g, 'display($1)');
  s = s.replace(/\\displaystyle(?![a-zA-Z])\s*/g, '');

  // Systems \heva{a \\ b} and \hoac{a \\ b}
  s = s.replace(/\\heva\{([\s\S]*?)\}/g, (_, inner: string) => {
    const rows = inner.split(/\\\\/).map((r) => r.replace(/&/g, '').trim()).filter(Boolean).map((r) => latexMathToTypst(r));
    return `cases(${rows.join(', ')})`;
  });
  s = s.replace(/\\hoac\{([\s\S]*?)\}/g, (_, inner: string) => {
    const rows = inner.split(/\\\\/).map((r) => r.replace(/&/g, '').trim()).filter(Boolean).map((r) => latexMathToTypst(r));
    return `lr([#stack(spacing: 0.45em, ${rows.map((r) => `$${r}$`).join(', ')})])`;
  });

  // Fractions & Roots
  for (let pass = 0; pass < 4; pass++) {
    const next = s.replace(/\\(?:d|t)?frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)');
    if (next === s) break;
    s = next;
  }
  s = s.replace(/\\sqrt\[([^\]]+)\]\{([^{}]+)\}/g, 'root($1, $2)');
  for (let pass = 0; pass < 3; pass++) {
    const next = s.replace(/\\sqrt\{([^{}]+)\}/g, 'sqrt($1)');
    if (next === s) break;
    s = next;
  }

  s = s
    .replace(/\\text\{([^{}]*)\}/g, '"$1"')
    .replace(/\\mathrm\{([^{}]*)\}/g, 'upright($1)')
    .replace(/\\(?:mathscr|mathcal)\{([^{}]*)\}/g, 'cal($1)')
    .replace(/\\mathbb\{([A-Z])\}/g, '$1$1')
    .replace(/\\(?:overrightarrow|vec|vv)\{([^{}]+)\}/g, 'arrow($1)')
    .replace(/\\widehat\{([^{}]+)\}/g, 'hat($1)')
    .replace(/\\overline\{([^{}]+)\}/g, 'overline($1)');

  const replacements: Array<[RegExp, string]> = [
    [/\\limits(?![a-zA-Z])/g, ''],
    [/\\allowdisplaybreaks(?![a-zA-Z])/g, ''],
    [/\\left\(/g, '('],
    [/\\right\)/g, ')'],
    [/\\left\[/g, '['],
    [/\\right\]/g, ']'],
    [/\\left\\\{/g, '{'],
    [/\\right\\\}/g, '}'],
    [/\\left\|/g, 'abs('],
    [/\\right\|/g, ')'],
    [/\\left\.|\\right\./g, ''],
    [/\\\{/g, '{'],
    [/\\\}/g, '}'],
    [/\\dx(?![a-zA-Z])/g, ' dif x'],
    [/\\dt(?![a-zA-Z])/g, ' dif t'],
    [/\\du(?![a-zA-Z])/g, ' dif u'],
    [/\\dy(?![a-zA-Z])/g, ' dif y'],
    [/\\dd(?![a-zA-Z])/g, ' dif '],
    [/\\infty(?![a-zA-Z])/g, 'infinity'],
    [/\\Leftrightarrow(?![a-zA-Z])|\\tuongduong(?![a-zA-Z])/g, '<=>'],
    [/\\Rightarrow(?![a-zA-Z])|\\suyra(?![a-zA-Z])/g, '=>'],
    [/\\to(?![a-zA-Z])|\\rightarrow(?![a-zA-Z])/g, '->'],
    [/\\le(?![a-zA-Z])|\\leq(?![a-zA-Z])|\\leqslant(?![a-zA-Z])/g, '<='],
    [/\\ge(?![a-zA-Z])|\\geq(?![a-zA-Z])|\\geqslant(?![a-zA-Z])/g, '>='],
    [/\\ne(?![a-zA-Z])|\\neq(?![a-zA-Z])/g, '!='],
    [/\\pm(?![a-zA-Z])/g, 'plus.minus'],
    [/\\mp(?![a-zA-Z])/g, 'minus.plus'],
    [/\\cdot(?![a-zA-Z])/g, 'dot'],
    [/\\times(?![a-zA-Z])/g, 'times'],
    [/\\setminus(?![a-zA-Z])/g, 'without'],
    [/\\in(?![a-zA-Z])/g, 'in'],
    [/\\notin(?![a-zA-Z])/g, 'in.not'],
    [/\\subset(?![a-zA-Z])/g, 'subset'],
    [/\\cup(?![a-zA-Z])/g, 'union'],
    [/\\cap(?![a-zA-Z])/g, 'sect'],
    [/\\emptyset(?![a-zA-Z])|\\varnothing(?![a-zA-Z])/g, 'emptyset'],
    [/\\forall(?![a-zA-Z])/g, 'forall'],
    [/\\exists(?![a-zA-Z])/g, 'exists'],
    [/\\perp(?![a-zA-Z])|\\vuonggoc(?![a-zA-Z])/g, 'perp'],
    [/\\parallel(?![a-zA-Z])|\\songsong(?![a-zA-Z])/g, 'parallel'],
    [/\\int(?![a-zA-Z])/g, 'integral'],
    [/\\sum(?![a-zA-Z])/g, 'sum'],
    [/\\lim(?![a-zA-Z])/g, 'lim'],
    [/\\sin(?![a-zA-Z])/g, 'sin'],
    [/\\cos(?![a-zA-Z])/g, 'cos'],
    [/\\tan(?![a-zA-Z])|\\tg(?![a-zA-Z])/g, 'tan'],
    [/\\cot(?![a-zA-Z])|\\cotg(?![a-zA-Z])/g, 'cot'],
    [/\\log(?![a-zA-Z])/g, 'log'],
    [/\\ln(?![a-zA-Z])/g, 'ln'],
    [/\\pi(?![a-zA-Z])/g, 'pi'],
    [/\\alpha(?![a-zA-Z])/g, 'alpha'],
    [/\\beta(?![a-zA-Z])/g, 'beta'],
    [/\\gamma(?![a-zA-Z])/g, 'gamma'],
    [/\\Delta(?![a-zA-Z])/g, 'Delta'],
    [/\\delta(?![a-zA-Z])/g, 'delta'],
    [/\\theta(?![a-zA-Z])/g, 'theta'],
    [/\\lambda(?![a-zA-Z])/g, 'lambda'],
    [/\\omega(?![a-zA-Z])/g, 'omega'],
    [/\\colon(?![a-zA-Z])/g, ':'],
    [/\\quad(?![a-zA-Z])|\\qquad(?![a-zA-Z])/g, ' quad '],
    [/\\[,;:]/g, ' '],
  ];
  for (const [rx, rep] of replacements) s = s.replace(rx, rep);

  s = s.replace(/\^\{([^{}]+)\}/g, '^($1)').replace(/_\{([^{}]+)\}/g, '_($1)');
  return s.replace(/\s+/g, ' ').trim();
}

export function latexFragmentToTypst(fragment: string): string {
  let src = String(fragment || '')
    .replace(/\\begin\{tikzpicture\}[\s\S]*?\\end\{tikzpicture\}/g, '\n#rect(stroke: (dash: "dashed", paint: gray), inset: 8pt)[_Hình vẽ TikZ_]\n')
    .replace(/\\immini(?:\[[^\]]*\])?\{([\s\S]*?)\}\{([\s\S]*?)\}/g, (_, l: string, r: string) => `${l.trim()}\n\n${r.trim()}`)
    .replace(/\\newline\b|\\\\/g, ' \\\n')
    .replace(/\\noindent\b/g, '');

  const tokens: string[] = [];
  const hold = (typst: string) => {
    const id = tokens.length;
    tokens.push(typst);
    return `\u0000TYPT${id}\u0000`;
  };

  src = src.replace(/\\\[([\s\S]*?)\\\]|\$\$([\s\S]*?)\$\$/g, (_, a: string, b: string) =>
    hold(`\n$ ${latexMathToTypst(a || b || '')} $\n`)
  );
  src = src.replace(/(?<!\\)\$([^$\n]+?)(?<!\\)\$/g, (_, m: string) => hold(`$${latexMathToTypst(m)}$`));
  src = src
    .replace(/\\textbf\{([^{}]*)\}/g, (_, t: string) => hold(`*${escapeTypstText(t)}*`))
    .replace(/\\textit\{([^{}]*)\}|\\emph\{([^{}]*)\}/g, (_, a: string, b: string) => hold(`_${escapeTypstText(a || b || '')}_`));

  src = escapeTypstText(src);
  return src.replace(/\u0000TYPT(\d+)\u0000/g, (_, idx: string) => tokens[Number(idx)] ?? '').trim();
}

export function exportExamToTypst(
  exam: TBSExamPackage,
  opts: {
    department?: string;
    school?: string;
    examCode?: string;
    includeSolutions?: boolean;
    highlightCorrect?: boolean;
    twoColumns?: boolean;
    fontSizePt?: number;
  } = {}
): string {
  const dept = opts.department || 'SỞ GD&ĐT TP HỒ CHÍ MINH';
  const school = opts.school || 'TRƯỜNG TH-THCS-THPT THANH BÌNH';
  const examCode = opts.examCode || exam.meta.variantCode || exam.meta.code || '101';
  const fontSizePt = opts.fontSizePt ?? 12;

  const out: string[] = [
    `// Sinh tự động bởi Hệ Sinh Thái Toán Học TBS v5.0 — Chuẩn Typst 0.12+`,
    `#set page(paper: "a4", margin: (top: 1.8cm, bottom: 1.8cm, left: 1.8cm, right: 1.5cm), numbering: "Trang 1 / 1")`,
    `#set text(font: ("Times New Roman", "Linux Libertine", "DejaVu Serif"), size: ${fontSizePt}pt, lang: "vi")`,
    `#set par(justify: true, leading: 0.65em)`,
    ``,
    `#grid(columns: (1fr, 1.25fr), align: center,`,
    `  [#text(size: 10.5pt)[${escapeTypstText(dept)}] \\ #text(weight: "bold")[${escapeTypstText(school)}] \\ #emph[Thời gian: ${exam.meta.timeLimit || 90} phút]],`,
    `  [#text(weight: "bold")[${escapeTypstText(exam.meta.title)}] \\ #text(weight: "bold")[Môn: TOÁN ${escapeTypstText(exam.meta.grade || '12')}] \\ #v(2pt) #box(stroke: 1pt, inset: (x: 8pt, y: 3pt), radius: 2pt)[*Mã đề: ${escapeTypstText(examCode)}*]]`,
    `)`,
    `#v(4pt) #line(length: 100%, stroke: 0.6pt)`,
    `*Họ và tên:* #box(width: 5.5cm, line(length: 100%, stroke: (dash: "dotted"))) #h(1fr) *SBD:* #box(width: 3.5cm, line(length: 100%, stroke: (dash: "dotted")))`,
    `#v(8pt)`,
  ];

  if (opts.twoColumns) out.push(`#show: columns.with(2, gutter: 14pt)`);

  const emitSection = (heading: string, list: TBSQuestion[], kind: 'MC' | 'TF' | 'SA' | 'LA') => {
    if (!list.length) return;
    out.push(`\n#v(6pt)\n#text(weight: "bold", fill: rgb("#1e1b4b"))[${heading}]\n#v(3pt)`);
    list.forEach((q, idx) => {
      out.push(`*Câu ${idx + 1}.* ${latexFragmentToTypst(q.text)}`);
      if (kind === 'MC' && q.options?.length) {
        const cIdx = resolveCorrectOptionIndex(q);
        out.push(`#grid(columns: (1fr, 1fr), row-gutter: 6pt, column-gutter: 12pt,`);
        q.options.forEach((o, i) => {
          const lbl = ['A', 'B', 'C', 'D'][i] || String(i + 1);
          const mark = opts.highlightCorrect && i === cIdx ? `#text(fill: rgb("#059669"), weight: "bold")[${lbl}.]` : `*${lbl}.*`;
          out.push(`  [${mark} ${latexFragmentToTypst(o)}],`);
        });
        out.push(`)`);
      } else if (kind === 'TF' && q.statements?.length) {
        q.statements.forEach((s, i) => {
          const lbl = ['a)', 'b)', 'c)', 'd)'][i] || `${i + 1})`;
          const tag = opts.highlightCorrect ? (s.isTrue ? ' _[Đúng]_' : ' _[Sai]_') : '';
          out.push(`- *${lbl}* ${latexFragmentToTypst(s.text)}${tag}`);
        });
      } else if (kind === 'SA') {
        out.push(
          opts.highlightCorrect
            ? `#v(2pt) *Đáp số:* \`${String(q.answer || '').replace(/\$/g, '').trim()}\``
            : `#v(2pt) *Đáp số:* #box(width: 2.5cm, stroke: 0.6pt, inset: 3pt)[#h(1fr)]`
        );
      }
      if (opts.includeSolutions && q.explanation?.trim()) {
        out.push(`#block(fill: rgb("#f8fafc"), stroke: (left: 2pt + rgb("#059669")), inset: 7pt, radius: 2pt)[*Lời giải.* ${latexFragmentToTypst(q.explanation)}]`);
      }
      out.push(`#v(5pt)`);
    });
  };

  emitSection('PHẦN I. Câu trắc nghiệm nhiều phương án lựa chọn', exam.round1 || [], 'MC');
  emitSection('PHẦN II. Câu trắc nghiệm đúng sai', exam.round2 || [], 'TF');
  emitSection('PHẦN III. Câu trắc nghiệm trả lời ngắn', exam.round3 || [], 'SA');
  emitSection('PHẦN IV. Tự luận', exam.round4 || [], 'LA');

  out.push(`\n#align(center)[*--- HẾT ---*]`);
  return out.join('\n');
}

// ==================== 4. CANONICAL EX_TEST FORMATTER & AUTO-FIXER ====================
export function formatExTestSource(source: string): { formatted: string; changesCount: number } {
  let changes = 0;
  let result = String(source || '').replace(/\r\n/g, '\n');

  const lines = result.split('\n').map((ln) => {
    const trimmed = ln.replace(/[ \t]+$/, '');
    if (trimmed !== ln) changes++;
    return trimmed;
  });
  result = lines.join('\n');

  result = result.replace(/\{\s*\\True\s+/g, (m) => {
    if (m !== '{\\True ') changes++;
    return '{\\True ';
  });

  result = result.replace(/\n{3,}/g, () => {
    changes++;
    return '\n\n';
  });

  if (result.length > 0 && !result.endsWith('\n')) {
    result += '\n';
    changes++;
  }
  return { formatted: result, changesCount: changes };
}

export function autoFixExTestSource(source: string): { fixed: string; fixesApplied: string[] } {
  const fixesApplied: string[] = [];
  let s = formatExTestSource(source).formatted;

  // Fix common raw unicode math symbols & casing typos inside ex_test
  const unicodeMap: Array<[RegExp, string, string]> = [
    [/\\(?:true|TRUE)\b/g, '\\True', 'Chuẩn hóa \\true/\\TRUE thành \\True'],
    [/\\(?:choiceTf|choicetf|CHOICETF)\b/g, '\\choiceTF', 'Chuẩn hóa \\choiceTF'],
    [/≤/g, '\\le ', 'Đổi ≤ thành \\le'],
    [/≥/g, '\\ge ', 'Đổi ≥ thành \\ge'],
    [/≠/g, '\\ne ', 'Đổi ≠ thành \\ne'],
    [/∞/g, '\\infty ', 'Đổi ∞ thành \\infty'],
    [/±/g, '\\pm ', 'Đổi ± thành \\pm'],
  ];
  for (const [rx, rep, desc] of unicodeMap) {
    if (rx.test(s)) {
      s = s.replace(rx, rep);
      fixesApplied.push(desc);
    }
  }

  // Ensure every \begin{ex} block has an ID tag and \loigiai{}
  let addedIds = 0;
  let addedSol = 0;
  s = s.replace(/\\begin\{(ex|bt|vd)\}([\s\S]*?)\\end\{\1\}/g, (full, env: string, body: string) => {
    let nextBody = body;
    if (!/%[ \t]*\[[^\]]+\]/.test(nextBody)) {
      nextBody = `\n\t%[2D1N1-1]` + nextBody;
      addedIds++;
    }
    if (!/\\loigiai\s*\{/.test(nextBody)) {
      nextBody = nextBody.replace(/\s*$/, '') + `\n\t\\loigiai{\n\t\t\n\t}\n`;
      addedSol++;
    }
    return `\\begin{${env}}${nextBody}\\end{${env}}`;
  });
  if (addedIds > 0) fixesApplied.push(`Chèn ${addedIds} khung mã ID %[2D1N1-1]`);
  if (addedSol > 0) fixesApplied.push(`Chèn ${addedSol} khung \\loigiai{}`);

  return { fixed: s, fixesApplied };
}

// ==================== 5. FIXED TIKZ GENERATOR (Balanced deg() parens!) ====================
/**
 * Converts trig calls like `sin(2*\x + 1)` to TikZ-valid `sin(deg(2*\x + 1))`
 * using a real balanced-parenthesis scanner (fixes the BANKQ missing `)` bug!).
 */
export function convertTrigToTikzDeg(expr: string): string {
  const fns = ['sin', 'cos', 'tan'];
  let out = expr;
  for (const fn of fns) {
    const rx = new RegExp(`\\b${fn}\\s*\\(`, 'g');
    let result = '';
    let last = 0;
    let m: RegExpExecArray | null;
    while ((m = rx.exec(out)) !== null) {
      const startArg = m.index + m[0].length;
      // Skip if already wrapped in deg(
      if (out.slice(startArg).trimStart().startsWith('deg(')) continue;
      let depth = 1;
      let i = startArg;
      while (i < out.length && depth > 0) {
        if (out[i] === '(') depth++;
        else if (out[i] === ')') depth--;
        i++;
      }
      if (depth === 0) {
        const inner = out.slice(startArg, i - 1);
        result += out.slice(last, m.index) + `${fn}(deg(${inner}))`;
        last = i;
        rx.lastIndex = i;
      }
    }
    out = result + out.slice(last);
  }
  return out;
}

export function generateTikzFunctionPlot(opts: {
  expr: string;
  xmin?: number;
  xmax?: number;
  ymin?: number;
  ymax?: number;
  label?: string;
}): string {
  const xmin = opts.xmin ?? -3;
  const xmax = opts.xmax ?? 3;
  const ymin = opts.ymin ?? -3;
  const ymax = opts.ymax ?? 3;
  const tikzExpr = convertTrigToTikzDeg(opts.expr.replace(/\bx\b/g, '(\\x)'));
  return `\\begin{tikzpicture}[scale=0.85,>=stealth]
  \\draw[->,line width=0.8pt] (${xmin - 0.5},0)--(${xmax + 0.6},0) node[below]{$x$};
  \\draw[->,line width=0.8pt] (0,${ymin - 0.5})--(0,${ymax + 0.6}) node[left]{$y$};
  \\draw (0,0) node[below left]{$O$};
  \\clip (${xmin},${ymin}) rectangle (${xmax},${ymax});
  \\draw[smooth,samples=160,domain=${xmin}:${xmax},line width=1.2pt,blue] plot(\\x,{${tikzExpr}});
  ${opts.label ? `\\node[blue] at (${xmax - 0.8},${ymax - 0.5}) {$${opts.label}$};` : ''}
\\end{tikzpicture}`;
}

// ==================== 6. MULTI-PROVIDER BYOK AI CLIENT (+ VISION OCR) ====================
export type AiProvider = 'gemini' | 'openai-compatible';

export interface UnifiedAiConfig {
  provider: AiProvider;
  apiKey: string;
  model: string;
  baseUrl: string;
}

const UNIFIED_AI_KEY = 'tbs_unified_ai_config_v5';

export const DEFAULT_UNIFIED_AI_CONFIG: UnifiedAiConfig = {
  provider: 'gemini',
  apiKey: '',
  model: 'gemini-2.5-flash',
  baseUrl: 'https://api.openai.com/v1',
};

export function loadUnifiedAiConfig(): UnifiedAiConfig {
  try {
    const raw = localStorage.getItem(UNIFIED_AI_KEY);
    if (raw) return { ...DEFAULT_UNIFIED_AI_CONFIG, ...(JSON.parse(raw) as Partial<UnifiedAiConfig>) };
    const legacyKey = localStorage.getItem('gemini_api_key') || '';
    if (legacyKey) return { ...DEFAULT_UNIFIED_AI_CONFIG, apiKey: legacyKey };
  } catch {}
  return { ...DEFAULT_UNIFIED_AI_CONFIG };
}

export function saveUnifiedAiConfig(cfg: UnifiedAiConfig): void {
  try {
    localStorage.setItem(UNIFIED_AI_KEY, JSON.stringify(cfg));
    if (cfg.provider === 'gemini' && cfg.apiKey) {
      localStorage.setItem('gemini_api_key', cfg.apiKey);
    }
  } catch {}
}

export async function callUnifiedAiAssistant(
  config: UnifiedAiConfig,
  userPrompt: string,
  opts: { systemPrompt?: string; inlineMedia?: Array<{ mimeType: string; dataBase64: string }> } = {}
): Promise<string> {
  const key = config.apiKey.trim();
  const isLocal = config.baseUrl.includes('localhost') || config.baseUrl.includes('127.0.0.1');
  if (!key && !isLocal) {
    throw new Error('Chưa nhập API Key. Nhập Gemini/OpenAI API Key hoặc dùng chế độ Copy Prompt miễn phí.');
  }
  const sys =
    opts.systemPrompt ||
    'Bạn là chuyên gia soạn đề Toán THPT Việt Nam chuẩn GDPT 2018, Công văn 7991 và gói LaTeX ex_test.';

  if (config.provider === 'gemini') {
    const model = config.model.trim() || 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;
    const parts: Array<Record<string, unknown>> = [{ text: userPrompt }];
    (opts.inlineMedia || []).forEach((m) => {
      parts.push({ inline_data: { mime_type: m.mimeType, data: m.dataBase64 } });
    });
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: sys }] },
        contents: [{ role: 'user', parts }],
        generationConfig: { temperature: 0.3 },
      }),
    });
    if (!resp.ok) throw new Error(`Gemini API lỗi (${resp.status}): ${(await resp.text()).slice(0, 200)}`);
    const data = (await resp.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
    const txt = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') || '';
    if (!txt) throw new Error('Gemini không trả về nội dung.');
    return txt;
  }

  // OpenAI / OpenRouter / DeepSeek / Ollama
  const base = (config.baseUrl.trim() || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (key) headers.Authorization = `Bearer ${key}`;

  const content: unknown =
    opts.inlineMedia && opts.inlineMedia.length > 0
      ? [
          { type: 'text', text: userPrompt },
          ...opts.inlineMedia.map((m) => ({
            type: 'image_url',
            image_url: { url: `data:${m.mimeType};base64,${m.dataBase64}` },
          })),
        ]
      : userPrompt;

  const resp = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: config.model.trim() || 'gpt-4o-mini',
      temperature: 0.3,
      messages: [
        { role: 'system', content: sys },
        { role: 'user', content },
      ],
    }),
  });
  if (!resp.ok) throw new Error(`AI API lỗi (${resp.status}): ${(await resp.text()).slice(0, 200)}`);
  const data = (await resp.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const txt = data.choices?.[0]?.message?.content || '';
  if (!txt) throw new Error('Mô hình AI không trả về nội dung.');
  return txt;
}

// ==================== 7. HARDENED TEAM SHARED BANK (No Invite Leak, Safe Republish) ====================
export interface SharedTeamInfo {
  id: string;
  name: string;
  school: string;
  inviteCodeHash: string; // Stored hashed — never leaks plaintext invite code!
  ownerUid: string;
  ownerName: string;
  createdAt: number;
}

export async function createSharedTeamBank(params: {
  teamId: string;
  name: string;
  inviteCode: string;
  ownerUid: string;
  ownerName: string;
  ownerEmail: string;
}): Promise<SharedTeamInfo> {
  const { db, auth } = getFirebaseClients();
  const effectiveUid = auth.currentUser?.uid || params.ownerUid;
  const id = params.teamId.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-') || 'to-toan-tbs';
  if (params.inviteCode.trim().length < 4) throw new Error('Mã mời cần ít nhất 4 ký tự.');
  const inviteCodeHash = await sha256Hex(`TBS_SHARED_TEAM::${id}::${params.inviteCode.trim()}`);
  const team: SharedTeamInfo = {
    id,
    name: params.name.trim() || 'Kho chung Tổ Toán – Tin TBS',
    school: 'TRƯỜNG TH-THCS-THPT THANH BÌNH',
    inviteCodeHash,
    ownerUid: effectiveUid,
    ownerName: params.ownerName,
    createdAt: Date.now(),
  };
  await setDoc(doc(db, 'shared_banks', id), team);
  await setDoc(doc(db, 'shared_banks', id, 'members', effectiveUid), {
    uid: effectiveUid,
    displayName: params.ownerName,
    email: params.ownerEmail,
    role: 'owner',
    inviteCodeHashUsed: inviteCodeHash,
    joinedAt: Date.now(),
  });
  return team;
}

export async function joinSharedTeamBank(params: {
  teamId: string;
  inviteCode: string;
  uid: string;
  displayName: string;
  email: string;
}): Promise<SharedTeamInfo> {
  const { db, auth } = getFirebaseClients();
  const effectiveUid = auth.currentUser?.uid || params.uid;
  const id = params.teamId.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-') || 'to-toan-tbs';
  const snap = await getDoc(doc(db, 'shared_banks', id));
  if (!snap.exists()) throw new Error(`Không tìm thấy kho chung "${id}".`);
  const team = snap.data() as SharedTeamInfo & { inviteCode?: string };
  const candHash = await sha256Hex(`TBS_SHARED_TEAM::${id}::${params.inviteCode.trim()}`);
  const ok = team.inviteCodeHash ? candHash === team.inviteCodeHash : team.inviteCode === params.inviteCode.trim();
  if (!ok) throw new Error('Mã mời chưa chính xác.');
  await setDoc(
    doc(db, 'shared_banks', id, 'members', effectiveUid),
    {
      uid: effectiveUid,
      displayName: params.displayName,
      email: params.email,
      role: team.ownerUid === effectiveUid ? 'owner' : 'editor',
      inviteCodeHashUsed: candHash,
      joinedAt: Date.now(),
    },
    { merge: true }
  );
  return team;
}

/**
 * FIXED Republish Bug: checks existing question authorUid before writing so we NEVER
 * fail Firestore immutable-author rules when another teacher already published the same hash!
 */
export async function publishQuestionsToSharedTeam(
  teamId: string,
  questions: TBSQuestion[],
  authorUid: string,
  authorName: string
): Promise<{ published: number; skippedExisting: number }> {
  const { db, auth } = getFirebaseClients();
  const effectiveAuthorUid = auth.currentUser?.uid || authorUid;
  const id = teamId.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-') || 'to-toan-tbs';
  const existingSnap = await getDocs(collection(db, 'shared_banks', id, 'questions'));
  const existingOwners = new Map<string, string>();
  existingSnap.docs.forEach((d) => {
    const data = d.data() as { authorUid?: string };
    if (data.authorUid) existingOwners.set(d.id, data.authorUid);
  });

  let published = 0;
  let skippedExisting = 0;
  const batch = writeBatch(db);
  for (const q of questions.slice(0, 200)) {
    const hash = q.hash || computeQuestionHash64(q);
    const owner = existingOwners.get(hash);
    if (owner && owner !== effectiveAuthorUid) {
      skippedExisting++;
      continue;
    }
    const ref = doc(db, 'shared_banks', id, 'questions', hash);
    batch.set(
      ref,
      {
        ...q,
        hash,
        authorUid: owner || effectiveAuthorUid,
        authorName,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
    published++;
  }
  if (published > 0) await batch.commit();
  return { published, skippedExisting };
}

export async function listSharedTeamQuestions(teamId: string): Promise<TBSQuestion[]> {
  const { db } = getFirebaseClients();
  const id = teamId.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-') || 'to-toan-tbs';
  const snap = await getDocs(collection(db, 'shared_banks', id, 'questions'));
  return snap.docs.map((d) => d.data() as TBSQuestion);
}
