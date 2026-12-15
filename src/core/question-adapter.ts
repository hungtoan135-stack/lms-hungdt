/**
 * =========================================================================
 * UNIVERSAL QUESTION & EXAM ADAPTER — EDUMATH TBS UNIFIED v4.0
 * =========================================================================
 * Losslessly converts between ALL 5 ecosystem formats:
 *   1. Canonical TBSExamPackage (`round1/2/3/4`)
 *   2. Flat AI / Exam Crafter JSON (`{ meta, questions: [{ part: "I"|"II"|"III" }] }`)
 *   3. KhoGame / Offline JSON (`{ Id, Type, Options: {A..D}, CorrectAnswer: "DSDS"|"ĐSĐS" }`)
 *   4. Raw Vietnamese Word/Text paste (`Câu 1: ... A. ... B. ... Đáp án: ... Lời giải: ...`)
 *   5. LaTeX `ex_test.sty` (`\begin{ex}...\end{ex}`)
 * =========================================================================
 */

import { healCorruptedControlChars, stripOptionPrefix } from '@math/math-renderer';
import { validateSafeExpr } from '@math/expression-ast';
import { parseExTestLatex } from './ex-test-codec';
import { resolveCorrectOptionIndex } from './grading-engine';
import { normalizeCognitiveLevel, parseUnifiedMathId } from './math-id-bridge';
import type { TBSExamPackage, TBSQuestion, TFStatement } from './types';

export class AiFileReadError extends Error {
  public readonly isAiFileError = true;
  public readonly errorCode: string;
  public readonly missingFiles: string[];

  constructor(errorCode: string, message: string, missingFiles: string[] = []) {
    super(message);
    this.name = 'AiFileReadError';
    this.errorCode = errorCode;
    this.missingFiles = missingFiles;
  }
}

/**
 * Normalize True/False answer representations ("DSDS", "ĐSĐS", "TFTT", boolean[], {a:true}) -> boolean[4]
 */
export function parseTFAnswerFlags(raw: unknown): boolean[] {
  if (Array.isArray(raw)) {
    return [0, 1, 2, 3].map((i) => Boolean(raw[i]));
  }
  if (raw && typeof raw === 'object') {
    const o = raw as Record<string, unknown>;
    return ['a', 'b', 'c', 'd'].map((k, idx) => Boolean(o[k] ?? o[k.toUpperCase()] ?? o[String(idx)]));
  }
  const s = String(raw ?? '').trim().toUpperCase();
  if (!s) return [false, false, false, false];
  const tokens = s.replace(/[^ĐDTFS]/g, '').split('');
  return [0, 1, 2, 3].map((i) => {
    const ch = tokens[i] || 'S';
    return ch === 'Đ' || ch === 'D' || ch === 'T';
  });
}

/**
 * Strip markdown code fences, BOM, `window.OFFLINE_DATA =`, and surrounding AI chat text
 */
export function extractJsonString(raw: string): string {
  let s = String(raw || '').replace(/^\uFEFF/, '').trim();
  s = s.replace(/^window\.OFFLINE_DATA\s*=\s*/i, '').replace(/;\s*$/, '');
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) s = fence[1].trim();
  const firstBrace = s.indexOf('{');
  const firstBracket = s.indexOf('[');
  let start = -1;
  if (firstBrace >= 0 && firstBracket >= 0) start = Math.min(firstBrace, firstBracket);
  else start = Math.max(firstBrace, firstBracket);
  if (start > 0) s = s.slice(start);
  const lastBrace = s.lastIndexOf('}');
  const lastBracket = s.lastIndexOf(']');
  const end = Math.max(lastBrace, lastBracket);
  if (end >= 0) s = s.slice(0, end + 1);
  return healCorruptedControlChars(s);
}

/**
 * Convert a single legacy KhoGame / OFFLINE_DATA / Supabase / Flat item into Canonical TBSQuestion
 */
export function normalizeSingleQuestion(raw: Record<string, unknown>, idx = 0, fallbackGrade = '12'): TBSQuestion {
  const rawType = String(raw.type ?? raw.Type ?? '').toUpperCase();
  const part = String(raw.part ?? '').toUpperCase();
  const hasStatements =
    (Array.isArray(raw.statements) && raw.statements.length > 0) ||
    (Array.isArray(raw.items) && raw.items.length > 0);

  let type: TBSQuestion['type'] = 'MC';
  if (rawType === 'TF' || part === 'II' || hasStatements) type = 'TF';
  else if (rawType === 'SA' || part === 'III') type = 'SA';
  else if (rawType === 'LA' || part === 'IV') type = 'LA';
  else if (rawType === 'MC' || part === 'I') type = 'MC';

  const idCode = String(raw.nationalId ?? raw.idCode ?? raw.Id ?? raw.id ?? '').trim();
  const parsedId = parseUnifiedMathId(idCode);
  const grade = String(raw.grade ?? raw.Grade ?? parsedId?.grade ?? fallbackGrade);
  const level = normalizeCognitiveLevel(String(raw.level ?? raw.Level ?? parsedId?.level ?? 'Thông hiểu'));
  const text = healCorruptedControlChars(String(raw.text ?? raw.question ?? raw.Question ?? '')).trim();
  const explanation = healCorruptedControlChars(String(raw.explanation ?? raw.explain ?? raw.Explain ?? '')).trim();
  const rawImg = raw.image ?? raw.img ?? raw.fig;
  const rawReqSkill = raw.reqSkill ?? raw.yeuCauCanDat;

  const base: TBSQuestion = {
    id: String(raw.id ?? raw.Id ?? `Q_${Date.now()}_${idx + 1}`),
    type,
    grade,
    subject: String(raw.subject ?? raw.Subject ?? 'Toán'),
    chapter: String(raw.chapter ?? raw.Chapter ?? parsedId?.chapterName ?? ''),
    lesson: String(raw.lesson ?? parsedId?.lessonName ?? ''),
    topic: String(raw.topic ?? raw.Topic ?? (parsedId ? `${parsedId.standardId} ${parsedId.lessonName}` : '')),
    nationalId: parsedId?.standardId || (idCode.startsWith('[') ? idCode : undefined),
    legacyLatexId: parsedId?.legacyLatexId,
    level,
    reqSkill: rawReqSkill ? String(rawReqSkill) : undefined,
    text,
    hints: Array.isArray(raw.hints) ? raw.hints.map((h) => healCorruptedControlChars(String(h))) : undefined,
    explanation,
    image: rawImg ? String(rawImg) : undefined,
    plot: raw.plot as TBSQuestion['plot'],
    solid: raw.solid as TBSQuestion['solid'],
    source: raw.source ? String(raw.source) : undefined,
  };

  if (type === 'MC') {
    let options: string[] = [];
    if (Array.isArray(raw.options)) {
      options = raw.options.map((o) => healCorruptedControlChars(String(o)));
    } else if (Array.isArray(raw.opts)) {
      options = raw.opts.map((o) => healCorruptedControlChars(String(o)));
    } else if (raw.Options && typeof raw.Options === 'object') {
      const o = raw.Options as Record<string, string>;
      options = ['A', 'B', 'C', 'D'].map((k) => healCorruptedControlChars(String(o[k] ?? o[k.toLowerCase()] ?? '')));
    } else if (raw.opt1 !== undefined) {
      options = [raw.opt1, raw.opt2, raw.opt3, raw.opt4].map((o) => healCorruptedControlChars(String(o ?? '')));
    }
    const rawAns = raw.answer ?? raw.ans ?? raw.CorrectAnswer ?? raw.correctIndex;
    const numericCorrectIdx =
      typeof raw.correctIndex === 'number'
        ? raw.correctIndex
        : typeof raw.answer === 'number' && raw.answer >= 0 && raw.answer <= 3
          ? raw.answer
          : typeof raw.ans === 'number' && raw.ans >= 0 && raw.ans <= 3
            ? raw.ans
            : undefined;
    const correctIndex = resolveCorrectOptionIndex({
      options,
      answer: rawAns !== undefined ? String(rawAns) : undefined,
      correctIndex: numericCorrectIdx,
    });
    return {
      ...base,
      options: options.length >= 4 ? options.slice(0, 4) : [...options, '', '', '', ''].slice(0, 4),
      correctIndex,
      answer: correctIndex >= 0 ? ['A', 'B', 'C', 'D'][correctIndex] : String(rawAns ?? 'A'),
      points: Number(raw.points ?? 0.25),
    };
  }

  if (type === 'TF') {
    let statements: TFStatement[] = [];
    const rawStmts = Array.isArray(raw.statements)
      ? raw.statements
      : Array.isArray(raw.items)
        ? raw.items
        : [];
    if (rawStmts.length > 0) {
      statements = rawStmts.slice(0, 4).map((s: Record<string, unknown>, i) => ({
        id: String(s.id ?? s.label ?? ['a', 'b', 'c', 'd'][i]),
        label: String(s.label ?? s.id ?? ['a', 'b', 'c', 'd'][i]),
        text: healCorruptedControlChars(String(s.text ?? '')),
        isTrue: Boolean(s.isTrue !== undefined ? s.isTrue : s.ans),
        points: Number(s.points ?? 0.25),
      }));
    } else {
      const flags = parseTFAnswerFlags(raw.answer ?? raw.ans ?? raw.CorrectAnswer);
      const optObj = (raw.Options && typeof raw.Options === 'object' ? raw.Options : {}) as Record<string, string>;
      const optArr = Array.isArray(raw.options)
        ? raw.options.map(String)
        : raw.opt1 !== undefined
          ? [String(raw.opt1 ?? ''), String(raw.opt2 ?? ''), String(raw.opt3 ?? ''), String(raw.opt4 ?? '')]
          : ['a', 'b', 'c', 'd'].map((k) => String(optObj[k] ?? optObj[k.toUpperCase()] ?? ''));
      statements = [0, 1, 2, 3].map((i) => ({
        id: ['a', 'b', 'c', 'd'][i],
        label: ['a', 'b', 'c', 'd'][i],
        text: healCorruptedControlChars(optArr[i] || ''),
        isTrue: flags[i],
        points: 0.25,
      }));
    }
    return {
      ...base,
      statements,
      answer: statements.map((s) => (s.isTrue ? 'Đ' : 'S')).join(''),
      points: Number(raw.points ?? 1.0),
    };
  }

  // SA or LA
  return {
    ...base,
    answer: healCorruptedControlChars(
      String(raw.answer ?? raw.shortAnswer ?? raw.ans ?? raw.CorrectAnswer ?? '')
    ).trim(),
    points: Number(raw.points ?? (type === 'SA' ? 0.5 : 1.0)),
  };
}

/**
 * Group a flat canonical TBSQuestion[] list into a TBSExamPackage (round1/2/3/4)
 */
export function canonicalQuestionsToExam(
  questions: TBSQuestion[],
  metaOverrides: Partial<TBSExamPackage['meta']> = {}
): TBSExamPackage {
  const round1: TBSQuestion[] = [];
  const round2: TBSQuestion[] = [];
  const round3: TBSQuestion[] = [];
  const round4: TBSQuestion[] = [];

  for (const q of questions) {
    if (q.type === 'MC') round1.push(q);
    else if (q.type === 'TF') round2.push(q);
    else if (q.type === 'SA') round3.push(q);
    else round4.push(q);
  }

  return {
    meta: {
      title: metaOverrides.title || 'Đề kiểm tra Toán học GDPT 2018',
      grade: metaOverrides.grade || questions[0]?.grade || '12',
      subject: metaOverrides.subject || 'Toán',
      timeLimit: metaOverrides.timeLimit ?? 90,
      examMode: metaOverrides.examMode ?? 'practice',
      code: metaOverrides.code,
      folder: metaOverrides.folder || 'Chung',
      author: metaOverrides.author || 'Giáo viên',
      updatedAt: new Date().toISOString(),
    },
    round1,
    round2,
    round3,
    round4: round4.length > 0 ? round4 : undefined,
  };
}

/**
 * Flatten a TBSExamPackage into a single TBSQuestion[] (preserves plot, solid, hints!)
 */
export function examToCanonicalQuestions(exam: TBSExamPackage): TBSQuestion[] {
  return [
    ...(exam.round1 || []).map((q) => ({ ...q, type: 'MC' as const })),
    ...(exam.round2 || []).map((q) => ({ ...q, type: 'TF' as const })),
    ...(exam.round3 || []).map((q) => ({ ...q, type: 'SA' as const })),
    ...(exam.round4 || []).map((q) => ({ ...q, type: 'LA' as const })),
  ];
}

/**
 * Parse ANY input format (EduMath JSON, Flat JSON, KhoGame JSON, OFFLINE_DATA, or ex_test LaTeX)
 * into a unified TBSExamPackage!
 */
export function parseAnyInputToExam(rawInput: string): TBSExamPackage {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) throw new Error('Dữ liệu đầu vào rỗng!');

  // Auto-detect ex_test LaTeX
  if (/\\begin\{(ex|bt)\}/.test(trimmed)) {
    const qs = parseExTestLatex(trimmed);
    if (qs.length === 0) throw new Error('Không tìm thấy câu hỏi \\begin{ex} hợp lệ trong mã LaTeX.');
    return canonicalQuestionsToExam(qs, { title: 'Đề nhập từ LaTeX ex_test' });
  }

  // Try JSON parsing (with AI fence stripping & control-char healing)
  const jsonStr = extractJsonString(trimmed);
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(jsonStr);
  } catch {
    // Fallback: Raw Vietnamese Word/Text parser!
    const qs = parseRawVietnameseText(trimmed);
    if (qs.length > 0) {
      return canonicalQuestionsToExam(qs, { title: 'Đề bóc tách từ văn bản thô' });
    }
    throw new Error('Không thể phân tích cú pháp JSON, LaTeX ex_test hoặc văn bản câu hỏi.');
  }

  // Case 0: Explicit AI anti-hallucination error (`{"error": "KHONG_DOC_DUOC_FILE", ...}`)
  if (!Array.isArray(parsed) && typeof parsed.error === 'string' && parsed.error.trim().length > 0) {
    const errCode = parsed.error.trim();
    const missingFiles = Array.isArray(parsed.missingFiles) ? parsed.missingFiles.map(String) : [];
    const msg =
      typeof parsed.message === 'string' && parsed.message.trim()
        ? parsed.message.trim()
        : `AI báo không đọc được tệp tài liệu (${missingFiles.join(', ') || errCode}). Vui lòng đính kèm đủ tệp vào Web AI rồi thử lại!`;
    throw new AiFileReadError(errCode, msg, missingFiles);
  }

  // Case A: Raw array of questions
  if (Array.isArray(parsed)) {
    const qs = parsed.map((q, i) => normalizeSingleQuestion(q as Record<string, unknown>, i));
    return canonicalQuestionsToExam(qs);
  }

  // Case B: Nested { data: { round1, round2, round3 }, settings: {...} } (Firestore SharedGames shape)
  const inner = (parsed.data && typeof parsed.data === 'object' ? parsed.data : parsed) as Record<string, unknown>;
  const settings = (parsed.settings || parsed.meta || inner.meta || {}) as Record<string, unknown>;

  if (Array.isArray(inner.round1) || Array.isArray(inner.round2) || Array.isArray(inner.round3)) {
    const folderStr = String(settings.folder ?? parsed.folder ?? 'Chung');
    const inferredGradeMatch = folderStr.match(/(?:^|\D)(1[0-2]|[6-9])(?:\D|$)/);
    const grade = String(settings.grade ?? parsed.grade ?? inferredGradeMatch?.[1] ?? '12');
    const theoryObj = inner.theory as { title?: string } | undefined;
    const resolvedTitle = String(
      settings.title ||
        settings.name ||
        parsed.title ||
        parsed.name ||
        inner.title ||
        inner.name ||
        theoryObj?.title ||
        'Đề thi Toán học EDUMATH TBS'
    ).trim();
    const r1 = (Array.isArray(inner.round1) ? inner.round1 : []).map((q, i) =>
      normalizeSingleQuestion({ ...(q as Record<string, unknown>), type: 'MC' }, i, grade)
    );
    const r2 = (Array.isArray(inner.round2) ? inner.round2 : []).map((q, i) =>
      normalizeSingleQuestion({ ...(q as Record<string, unknown>), type: 'TF' }, i, grade)
    );
    const r3 = (Array.isArray(inner.round3) ? inner.round3 : []).map((q, i) =>
      normalizeSingleQuestion({ ...(q as Record<string, unknown>), type: 'SA' }, i, grade)
    );
    const r4 = (Array.isArray(inner.round4) ? inner.round4 : []).map((q, i) =>
      normalizeSingleQuestion({ ...(q as Record<string, unknown>), type: 'LA' }, i, grade)
    );

    return {
      meta: {
        code: settings.code ? String(settings.code) : undefined,
        title: resolvedTitle,
        grade,
        subject: String(settings.subject ?? 'Toán'),
        folder: folderStr,
        timeLimit: Number(settings.timeLimit ?? 90),
        examMode: settings.examMode === 'exam' ? 'exam' : 'practice',
        password: settings.password ? String(settings.password) : undefined,
        openTime: settings.openTime ? String(settings.openTime) : undefined,
        closeTime: settings.closeTime ? String(settings.closeTime) : undefined,
        author: settings.author ? String(settings.author) : undefined,
        answersStripped: Boolean(settings.answersStripped),
      },
      round1: r1,
      round2: r2,
      round3: r3,
      round4: r4.length ? r4 : undefined,
      matrixData: Array.isArray(inner.matrixData) ? (inner.matrixData as TBSExamPackage['matrixData']) : undefined,
      specData: inner.specData,
      theory: (inner.theory as TBSExamPackage['theory']) ?? null,
    };
  }

  // Case C: Flat `{ setName?, questions: [...] }` (Game Crafter / Flat Exam Crafter / OFFLINE_DATA)
  if (Array.isArray(inner.questions)) {
    const grade = String(inner.grade ?? settings.grade ?? '12');
    const qs = inner.questions.map((q, i) => normalizeSingleQuestion(q as Record<string, unknown>, i, grade));
    return canonicalQuestionsToExam(qs, {
      title: String(inner.setName ?? settings.title ?? 'Bộ đề nhập từ JSON'),
      grade,
      subject: String(inner.subject ?? settings.subject ?? 'Toán'),
    });
  }

  throw new Error('Cấu trúc JSON không nhận diện được (cần có round1/2/3 hoặc questions[]).');
}

/**
 * Parse raw Vietnamese plain-text exam (Word copy-paste) into Canonical TBSQuestion[]
 * Supports inline level tags `[Nhận biết]` / `(TH)`, national IDs `[2D1N1-1]`, horizontal or multi-line A-D,
 * 4-statement TF `a) b) c) d)`, and answer extraction from `Đáp án:` OR inside `Lời giải: ... Chọn B`.
 */
export function parseRawVietnameseText(rawText: string, defaultGrade = '12'): TBSQuestion[] {
  const normalizedSrc = String(rawText || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!normalizedSrc) return [];

  const hasNumberedHeader = /(?:^|\n)\s*(?:Câu|Bài|Question)\s*\d+\s*[.:\-–—]/i.test(normalizedSrc);
  const blocks = hasNumberedHeader
    ? normalizedSrc
        .split(/(?=(?:^|\n)\s*(?:Câu|Bài|Question)\s*\d+\s*[.:\-–—])/i)
        .map((b) => b.trim())
        .filter((b) => /^(?:Câu|Bài|Question)\s*\d+/i.test(b))
    : [normalizedSrc];

  return blocks.map((block, idx) => {
    let body = block.replace(/^(?:Câu|Bài|Question)\s*\d+\s*[.:\-–—]?\s*/i, '').trim();

    // 1. Extract National Math ID `[2D1N1-1]` if present
    const idMatch = body.match(/\[([6789012][DHX]\d[NHVC?][1-9A-C]-\d+)\]/i);
    const parsedId = idMatch ? parseUnifiedMathId(idMatch[1]) : null;
    if (idMatch) body = body.replace(idMatch[0], '').trim();

    // 2. Extract inline cognitive level tag `[Nhận biết]`, `[TH]`, `(Vận dụng cao)`...
    let inlineLevel: TBSQuestion['level'] | undefined;
    const lvlMatch = body.match(/^(?:\[([a-zA-ZÀ-ỹ\s]+)\]|\(([a-zA-ZÀ-ỹ\s]+)\))\s*/);
    if (lvlMatch) {
      const candidate = (lvlMatch[1] || lvlMatch[2] || '').trim();
      if (/^(nb|nhận\s*biết|nhan\s*biet|th|thông\s*hiểu|thong\s*hieu|vd|vận\s*dụng|van\s*dung|vdc|vận\s*dụng\s*cao|van\s*dung\s*cao)$/i.test(candidate)) {
        inlineLevel = normalizeCognitiveLevel(candidate);
        body = body.slice(lvlMatch[0].length).trim();
      }
    }

    // 3. Extract explanation (`Lời giải:`, `Hướng dẫn giải:`, `Giải thích:`, `HDG:`)
    let explanation = '';
    const expMatch = body.match(/(?:^|\n)\s*(?:Lời\s*giải|Hướng\s*dẫn\s*giải|Giải\s*thích|HDG)\s*[.:\-–—]\s*([\s\S]*)$/i);
    if (expMatch && expMatch.index !== undefined) {
      explanation = expMatch[1].trim();
      body = body.slice(0, expMatch.index).trim();
    }

    // 4. Extract explicit answer line (or infer from explanation e.g. `Chọn B`, `Đáp án: ĐSĐS`, `Kết quả: 12.5`)
    let explicitAnswer = '';
    const ansMatch = body.match(/(?:^|\n)\s*(?:Đáp\s*án|Đáp\s*số|Kết\s*quả|Chọn)\s*[.:\-–—]?\s*([^\n]+)$/i);
    if (ansMatch && ansMatch.index !== undefined) {
      explicitAnswer = ansMatch[1].trim();
      body = body.slice(0, ansMatch.index).trim();
    } else if (explanation) {
      const expAnsMatch = explanation.match(/(?:Chọn(?:\s+đáp\s+án)?|Đáp\s*án(?:\s+đúng\s+là)?|Đáp\s*số|Kết\s*quả)\s*[.:\-–—]?\s*([A-D]\b|[ĐDS]{4}\b|-?\d+(?:[.,]\d+)?)/i);
      if (expAnsMatch) {
        explicitAnswer = expAnsMatch[1].trim();
      }
    }

    const resolvedLevel = inlineLevel || parsedId?.level || 'Thông hiểu';

    // 5. Detect TF statements a) b) c) d)
    const tfRegex = /(?:^|\n)\s*([a-d])\s*[).]\s*([\s\S]*?)(?=(?:^|\n)\s*[a-d]\s*[).]|$)/g;
    const tfMatches = [...body.matchAll(tfRegex)];
    if (tfMatches.length >= 4) {
      const firstIdx = tfMatches[0].index ?? 0;
      const stem = body.slice(0, firstIdx).trim();
      const flags = parseTFAnswerFlags(explicitAnswer || explanation);
      const statements: TFStatement[] = tfMatches.slice(0, 4).map((m, i) => {
        let txt = m[2].trim().replace(/\n+/g, ' ');
        let isTrue = flags[i];
        if (/\(Đúng\)|\bĐúng$/i.test(txt)) {
          isTrue = true;
          txt = txt.replace(/\(Đúng\)|\bĐúng$/i, '').trim();
        } else if (/\(Sai\)|\bSai$/i.test(txt)) {
          isTrue = false;
          txt = txt.replace(/\(Sai\)|\bSai$/i, '').trim();
        }
        return { id: ['a', 'b', 'c', 'd'][i], label: ['a', 'b', 'c', 'd'][i], text: txt, isTrue, points: 0.25 };
      });
      return {
        id: `TXT_${Date.now()}_${idx + 1}`,
        type: 'TF',
        grade: parsedId?.grade || defaultGrade,
        level: resolvedLevel,
        nationalId: parsedId?.standardId,
        text: stem,
        statements,
        answer: statements.map((s) => (s.isTrue ? 'Đ' : 'S')).join(''),
        explanation,
        points: 1.0,
      };
    }

    // 6. Detect MC options A. B. C. D. (multi-line or 2+ space horizontal Word layout)
    const mcMatch = body.match(/([\s\S]*?)(?:^|\n|\s{2,})\*?A[.)]\s*([\s\S]*?)(?:^|\n|\s{2,})\*?B[.)]\s*([\s\S]*?)(?:^|\n|\s{2,})\*?C[.)]\s*([\s\S]*?)(?:^|\n|\s{2,})\*?D[.)]\s*([\s\S]*)$/);
    if (mcMatch) {
      // Check for `*A.` or `A. *...` starred correct option markers
      const rawSlice = body.slice(mcMatch[1].length);
      const starLetterMatch = rawSlice.match(/\*([A-D])[.)]/);
      const options = [mcMatch[2], mcMatch[3], mcMatch[4], mcMatch[5]].map((o) => o.trim().replace(/\n+/g, ' '));
      let correctIndex = resolveCorrectOptionIndex({ options, answer: explicitAnswer });
      if (starLetterMatch) {
        correctIndex = ['A', 'B', 'C', 'D'].indexOf(starLetterMatch[1]);
      }
      options.forEach((o, i) => {
        if (o.startsWith('*')) {
          correctIndex = i;
          options[i] = o.slice(1).trim();
        }
      });
      return {
        id: `TXT_${Date.now()}_${idx + 1}`,
        type: 'MC',
        grade: parsedId?.grade || defaultGrade,
        level: inlineLevel || parsedId?.level || 'Nhận biết',
        nationalId: parsedId?.standardId,
        text: mcMatch[1].trim(),
        options,
        correctIndex: correctIndex >= 0 ? correctIndex : 0,
        answer: correctIndex >= 0 ? ['A', 'B', 'C', 'D'][correctIndex] : 'A',
        explanation,
        points: 0.25,
      };
    }

    // 7. Otherwise Short Answer
    return {
      id: `TXT_${Date.now()}_${idx + 1}`,
      type: 'SA',
      grade: parsedId?.grade || defaultGrade,
      level: inlineLevel || parsedId?.level || 'Vận dụng',
      nationalId: parsedId?.standardId,
      text: body,
      answer: explicitAnswer,
      explanation,
      points: 0.5,
    };
  });
}

export interface ExamValidationIssue {
  severity: 'error' | 'warning';
  location: string;
  message: string;
}

/**
 * Comprehensive static validator for Teacher Studio Error Fixer & AI JSON import
 */
export function validateExamPackage(exam: TBSExamPackage): ExamValidationIssue[] {
  const issues: ExamValidationIssue[] = [];
  const all = [
    ...(exam.round1 || []).map((q, i) => ({ q, loc: `Phần I - Câu ${i + 1}` })),
    ...(exam.round2 || []).map((q, i) => ({ q, loc: `Phần II - Câu ${i + 1}` })),
    ...(exam.round3 || []).map((q, i) => ({ q, loc: `Phần III - Câu ${i + 1}` })),
  ];

  for (const { q, loc } of all) {
    if (!q.text?.trim()) {
      issues.push({ severity: 'error', location: loc, message: 'Thiếu nội dung đề bài.' });
    }
    // Check unbalanced $ delimiters
    const singleDollars = (q.text.replace(/\$\$/g, '').match(/(?<!\\)\$/g) || []).length;
    if (singleDollars % 2 !== 0) {
      issues.push({ severity: 'warning', location: loc, message: 'Số lượng dấu $ không chẵn (có thể thiếu đóng công thức LaTeX).' });
    }
    // Check unsafe SVG
    if (q.image && /<script|onerror=|onload=|javascript:/i.test(q.image)) {
      issues.push({ severity: 'error', location: loc, message: 'Phát hiện mã độc / sự kiện không an toàn trong hình SVG.' });
    }
    // Validate 2D plot expressions via Safe AST
    if (q.plot?.fns) {
      const argNames = ['x', q.plot.slider?.name || 'm'];
      q.plot.fns.forEach((f, fi) => {
        const v = validateSafeExpr(f.expr, argNames);
        if (!v.valid) {
          issues.push({ severity: 'error', location: loc, message: `Biểu thức đồ thị #${fi + 1} lỗi: ${v.error}` });
        }
      });
    }
    if (q.type === 'MC') {
      if ((q.options || []).filter((o) => stripOptionPrefix(o).length > 0).length < 4) {
        issues.push({ severity: 'error', location: loc, message: 'Câu trắc nghiệm cần đủ 4 phương án A, B, C, D.' });
      }
      if (resolveCorrectOptionIndex(q) < 0) {
        issues.push({ severity: 'error', location: loc, message: 'Chưa xác định đáp án đúng (A/B/C/D).' });
      }
    }
    if (q.type === 'TF') {
      if ((q.statements || []).length < 4) {
        issues.push({ severity: 'error', location: loc, message: 'Câu Đúng/Sai cần đủ 4 mệnh đề a, b, c, d.' });
      }
    }
    if (q.type === 'SA' && !q.answer?.trim()) {
      issues.push({ severity: 'error', location: loc, message: 'Câu Trả lời ngắn chưa có đáp án.' });
    }
  }

  return issues;
}
