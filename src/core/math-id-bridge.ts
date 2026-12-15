/**
 * =========================================================================
 * UNIFIED NATIONAL MATH ID (6-12) + KNTT CURRICULUM + LATEX ID BRIDGE
 * =========================================================================
 * Bridges:
 *  - National standard ID: [2D1N1-1] (Grades 6..9, 0=10, 1=11, 2=12)
 *  - Legacy LaTeXBank ID: 12D1b1NB1 / 12D1NB1
 *  - KNTT Curriculum 6-12 outcomes & keyword classifier for CV 7991
 *  - Fisher-Yates multi-code exam shuffler (2-12 exam codes)
 * =========================================================================
 */

import taxonomyRaw from '@data/datasets/math-id-taxonomy.json';
import curriculumRaw from '@data/datasets/math-curriculum-kntt.json';
import type { CognitiveCode, CognitiveLevel, TBSExamPackage, TBSQuestion } from './types';
import { resolveCorrectOptionIndex } from './grading-engine';

export interface ParsedMathId {
  raw: string;
  standardId: string;
  legacyLatexId: string;
  grade: string; // '6'..'12'
  gradeCode: string; // '6'|'7'|'8'|'9'|'0'|'1'|'2'
  branch: 'D' | 'H' | 'X';
  branchName: string;
  chapter: string;
  chapterName: string;
  lesson: string;
  lessonName: string;
  typeCode: string;
  typeName: string;
  levelCode: CognitiveCode;
  level: CognitiveLevel;
}

export interface KNTTChapter {
  id: string;
  name: string;
  volume?: string;
  lessons: string[];
  keywords?: string[];
  outcomes?: Record<string, string>;
}

export interface KNTTGrade {
  gradeName: string;
  chapters: KNTTChapter[];
}

export const MATH_ID_TAXONOMY = taxonomyRaw as Record<string, {
  gradeName: string;
  code: string;
  branches: Record<string, {
    name: string;
    chapters: Record<string, {
      name: string;
      lessons: Record<string, {
        name: string;
        types: Record<string, string>;
      }>;
    }>;
  }>;
}>;

export const MATH_CURRICULUM_KNTT = curriculumRaw as Record<string, KNTTGrade>;

const LEVEL_CODE_TO_NAME: Record<string, CognitiveLevel> = {
  N: 'Nhận biết',
  NB: 'Nhận biết',
  H: 'Thông hiểu',
  TH: 'Thông hiểu',
  V: 'Vận dụng',
  VD: 'Vận dụng',
  C: 'Vận dụng cao',
  VDC: 'Vận dụng cao',
};

const LEVEL_NAME_TO_SINGLE: Record<CognitiveLevel, string> = {
  'Nhận biết': 'N',
  'Thông hiểu': 'H',
  'Vận dụng': 'V',
  'Vận dụng cao': 'C',
};

const LEVEL_NAME_TO_CODE: Record<CognitiveLevel, CognitiveCode> = {
  'Nhận biết': 'NB',
  'Thông hiểu': 'TH',
  'Vận dụng': 'VD',
  'Vận dụng cao': 'VDC',
};

export function removeVietnameseTones(str: string): string {
  if (!str) return '';
  return String(str)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

export function gradeToCode(grade: string): string {
  const g = String(grade).trim();
  if (g === '10') return '0';
  if (g === '11') return '1';
  if (g === '12') return '2';
  return g;
}

export function codeToGrade(code: string): string {
  const c = String(code).trim();
  if (c === '0') return '10';
  if (c === '1') return '11';
  if (c === '2') return '12';
  return c;
}

export function normalizeCognitiveLevel(raw?: string): CognitiveLevel {
  if (!raw) return 'Thông hiểu';
  const norm = removeVietnameseTones(raw).toUpperCase();
  if (norm === 'N' || norm === 'NB' || norm.includes('NHAN BIET')) return 'Nhận biết';
  if (norm === 'H' || norm === 'TH' || norm.includes('THONG HIEU')) return 'Thông hiểu';
  if (norm === 'C' || norm === 'VDC' || norm.includes('VAN DUNG CAO')) return 'Vận dụng cao';
  if (norm === 'V' || norm === 'VD' || norm.includes('VAN DUNG')) return 'Vận dụng';
  return 'Thông hiểu';
}

/**
 * Parse EITHER National Standard ID `[2D1N1-1]` OR Legacy LaTeXBank ID `12D1b1NB1` / `12D1NB1`
 */
export function parseUnifiedMathId(rawId: string): ParsedMathId | null {
  if (!rawId) return null;
  const clean = rawId.trim().replace(/^\[|\]$/g, '');

  let gradeCode = '';
  let branch: 'D' | 'H' | 'X' = 'D';
  let chapter = '1';
  let lesson = '1';
  let levelSingle = 'H';
  let typeCode = '1';

  // Pattern 1: National Standard e.g. 2D1N1-1 or 0H3V2-3
  const mStd = clean.match(/^([6789012])([DHX])(\d)([NHVC?])([1-9A-C])-(\d+)$/i);
  if (mStd) {
    gradeCode = mStd[1];
    branch = mStd[2].toUpperCase() as 'D' | 'H' | 'X';
    chapter = mStd[3];
    levelSingle = mStd[4].toUpperCase() === '?' ? 'H' : mStd[4].toUpperCase();
    lesson = mStd[5].toUpperCase();
    typeCode = mStd[6];
  } else {
    // Pattern 2: LaTeXBank Legacy e.g. 12D1b1NB1 or 10H2VD3
    const mLeg = clean.match(/^(\d{1,2})([DHX])(\d+)(?:b([1-9A-C]))?(NB|TH|VD|VDC)(\d+)$/i);
    if (!mLeg) return null;
    gradeCode = gradeToCode(mLeg[1]);
    branch = mLeg[2].toUpperCase() as 'D' | 'H' | 'X';
    chapter = mLeg[3];
    lesson = (mLeg[4] || '1').toUpperCase();
    const lv = mLeg[5].toUpperCase();
    levelSingle = LEVEL_NAME_TO_SINGLE[LEVEL_CODE_TO_NAME[lv] || 'Thông hiểu'];
    typeCode = mLeg[6];
  }

  const grade = codeToGrade(gradeCode);
  const level = LEVEL_CODE_TO_NAME[levelSingle] || 'Thông hiểu';
  const levelCode = LEVEL_NAME_TO_CODE[level];

  const taxGrade = MATH_ID_TAXONOMY[gradeCode];
  const taxBranch = taxGrade?.branches?.[branch];
  const taxChap = taxBranch?.chapters?.[chapter];
  const taxLesson = taxChap?.lessons?.[lesson];
  const typeName = taxLesson?.types?.[typeCode] || `Dạng ${typeCode}`;

  return {
    raw: rawId,
    standardId: `[${gradeCode}${branch}${chapter}${levelSingle}${lesson}-${typeCode}]`,
    legacyLatexId: `${grade}${branch}${chapter}b${lesson}${levelCode}${typeCode}`,
    grade,
    gradeCode,
    branch,
    branchName: taxBranch?.name || (branch === 'H' ? 'Hình học & Đo lường' : 'Đại số & Giải tích'),
    chapter,
    chapterName: taxChap?.name || `Chương ${chapter}`,
    lesson,
    lessonName: taxLesson?.name || `Bài ${lesson}`,
    typeCode,
    typeName,
    levelCode,
    level,
  };
}

/**
 * Search National Math ID Taxonomy across Grades 6-12 (accent-insensitive)
 */
export function searchMathIdTaxonomy(query: string, gradeFilter?: string, limit = 40): ParsedMathId[] {
  const qNorm = removeVietnameseTones(query);
  const results: ParsedMathId[] = [];
  const gradeKeys = gradeFilter ? [gradeToCode(gradeFilter)] : Object.keys(MATH_ID_TAXONOMY);

  for (const gk of gradeKeys) {
    const gObj = MATH_ID_TAXONOMY[gk];
    if (!gObj?.branches) continue;
    for (const [bk, bObj] of Object.entries(gObj.branches)) {
      for (const [ck, cObj] of Object.entries(bObj.chapters || {})) {
        for (const [lk, lObj] of Object.entries(cObj.lessons || {})) {
          for (const [tk, tName] of Object.entries(lObj.types || {})) {
            const hay = removeVietnameseTones(`${gk}${bk}${ck} ${cObj.name} ${lObj.name} ${tName}`);
            if (!qNorm || hay.includes(qNorm)) {
              const parsed = parseUnifiedMathId(`[${gk}${bk}${ck}H${lk}-${tk}]`);
              if (parsed) results.push(parsed);
              if (results.length >= limit) return results;
            }
          }
        }
      }
    }
  }
  return results;
}

/**
 * Infer best matching KNTT chapter & learning outcome for a question (for CV 7991 Matrix)
 */
export function classifyQuestionKNTT(q: TBSQuestion): { grade: string; chapter: string; lesson: string; outcome: string } {
  if (q.nationalId) {
    const parsed = parseUnifiedMathId(q.nationalId);
    if (parsed) {
      return {
        grade: parsed.grade,
        chapter: parsed.chapterName,
        lesson: parsed.lessonName,
        outcome: q.reqSkill || parsed.typeName,
      };
    }
  }

  const grade = q.grade || '12';
  const gradeData = MATH_CURRICULUM_KNTT[grade];
  const hay = removeVietnameseTones(`${q.topic || ''} ${q.chapter || ''} ${q.text || ''}`);
  let bestChap: KNTTChapter | null = null;
  let bestScore = -1;

  for (const ch of gradeData?.chapters || []) {
    let score = 0;
    const chNorm = removeVietnameseTones(ch.name);
    if (hay.includes(chNorm)) score += 10;
    for (const kw of ch.keywords || []) {
      if (hay.includes(removeVietnameseTones(kw))) score += 3;
    }
    if (score > bestScore) {
      bestScore = score;
      bestChap = ch;
    }
  }

  const chosen = bestChap || gradeData?.chapters?.[0];
  return {
    grade,
    chapter: q.chapter || chosen?.name || 'Chuyên đề Toán học',
    lesson: q.lesson || chosen?.lessons?.[0] || 'Bài tổng hợp',
    outcome: q.reqSkill || chosen?.outcomes?.[q.level] || 'Vận dụng kiến thức giải bài toán.',
  };
}

/**
 * Deterministic-capable Fisher-Yates shuffle
 */
export function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Generate N shuffled exam codes for CV 7991 / LaTeX multi-code printing
 */
export function generateMultiExamCodes(
  exam: TBSExamPackage,
  count: number,
  startCode = 101
): Array<{ code: string; exam: TBSExamPackage }> {
  const results: Array<{ code: string; exam: TBSExamPackage }> = [];

  for (let i = 0; i < count; i++) {
    const code = String(startCode + i);
    // Shuffle Round 1 questions AND their 4 options while tracking correctIndex!
    const r1 = shuffleArray(exam.round1 || []).map((q) => {
      const opts = q.options || [];
      const origCorrect = resolveCorrectOptionIndex(q);
      const indexed = opts.map((text, idx) => ({ text, isCorrect: idx === origCorrect }));
      const shuffled = shuffleArray(indexed);
      const newCorrectIdx = shuffled.findIndex((o) => o.isCorrect);
      return {
        ...q,
        options: shuffled.map((o) => o.text),
        correctIndex: newCorrectIdx,
        answer: newCorrectIdx >= 0 ? ['A', 'B', 'C', 'D'][newCorrectIdx] : q.answer,
      };
    });

    // Shuffle Round 2 questions & statements
    const r2 = shuffleArray(exam.round2 || []).map((q) => {
      const shuffledStmts = shuffleArray(q.statements || []).map((s, idx) => ({
        ...s,
        id: ['a', 'b', 'c', 'd'][idx],
        label: ['a', 'b', 'c', 'd'][idx],
      }));
      return {
        ...q,
        statements: shuffledStmts,
        answer: shuffledStmts.map((s) => (s.isTrue ? 'Đ' : 'S')).join(''),
      };
    });

    const r3 = shuffleArray(exam.round3 || []);
    const r4 = exam.round4 ? shuffleArray(exam.round4) : undefined;

    results.push({
      code,
      exam: {
        ...exam,
        meta: { ...exam.meta, code },
        round1: r1,
        round2: r2,
        round3: r3,
        round4: r4,
      },
    });
  }

  return results;
}
