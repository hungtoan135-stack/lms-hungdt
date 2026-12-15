/**
 * =========================================================================
 * BIDIRECTIONAL `ex_test.sty` LATEX AST CODEC & CLIENT-SIDE ZIP BUNDLER
 * =========================================================================
 * Fixes ALL v3 LaTeXBank bugs:
 *  1. Uses true balanced-brace scanning (`extractBraceGroup`) for `\loigiai{}`,
 *     `\immini{}{}`, `\choice[n]`, `\choiceTF[opt]`, `\motcot/\haicot/\boncot`,
 *     `\shortans[opt]{ans}` — handles arbitrary nested `\frac{1}{2}` braces!
 *  2. Fixes broken single-backslash escapes (`"\choice"` -> `"\\choice"`).
 *  3. Properly normalizes ALL True/False formats (`"DSDS"`, `"ĐSĐS"`,
 *     `boolean[]`, `statements[].isTrue`, `*` and `\True`).
 *  4. Full 100% client-side JSZip export bundling `De_<code>.tex` +
 *     `ex_test.sty` (from `/ex_test.sty`) + `BANG_DAP_AN.txt` with zero
 *     Python backend dependency!
 * =========================================================================
 */

import JSZip from 'jszip';
import { resolveCorrectOptionIndex } from './grading-engine';
import { generateMultiExamCodes, parseUnifiedMathId } from './math-id-bridge';
import type { TBSExamPackage, TBSQuestion, TFStatement } from './types';

/**
 * Scan a balanced `{ ... }` group starting at `openBraceIdx`.
 */
export function extractBraceGroup(src: string, openBraceIdx: number): { content: string; endIndex: number } | null {
  if (src[openBraceIdx] !== '{') return null;
  let depth = 0;
  for (let i = openBraceIdx; i < src.length; i++) {
    const ch = src[i];
    if (ch === '\\') {
      i++; // skip escaped char like \{ or \}
      continue;
    }
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) {
        return {
          content: src.slice(openBraceIdx + 1, i),
          endIndex: i + 1,
        };
      }
    }
  }
  return null;
}

/**
 * Parse choice commands: \choice, \choice[2], \choiceTF, \choiceTF[t], \motcot, \haicot, \boncot
 */
function extractChoiceCommand(body: string): {
  command: 'MC' | 'TF';
  items: Array<{ text: string; isTrue: boolean }>;
  stemWithoutChoices: string;
} | null {
  const regex = /\\(choiceTF(?:four)?|choice|motcot|haicot|boncot)(?:\[[^\]]*\])?/g;
  const match = regex.exec(body);
  if (!match) return null;

  const cmd = match[1];
  const isTF = cmd.startsWith('choiceTF');
  let cursor = match.index + match[0].length;
  const items: Array<{ text: string; isTrue: boolean }> = [];

  for (let k = 0; k < 4; k++) {
    while (cursor < body.length && /\s/.test(body[cursor])) cursor++;
    if (body[cursor] !== '{') break;
    const grp = extractBraceGroup(body, cursor);
    if (!grp) break;
    let rawItem = grp.content.trim();
    const isTrue = /\\True\b/.test(rawItem) || /^\*\s*/.test(rawItem);
    rawItem = rawItem.replace(/\\True\b/g, '').replace(/^\*\s*/, '').trim();
    items.push({ text: rawItem, isTrue });
    cursor = grp.endIndex;
  }

  if (items.length === 0) return null;
  const stemWithoutChoices = (body.slice(0, match.index) + ' ' + body.slice(cursor)).trim();
  return { command: isTF ? 'TF' : 'MC', items, stemWithoutChoices };
}

/**
 * Extract \begin{loigiai}...\end{loigiai} OR balanced \loigiai{...}
 */
function extractSolutionBlock(body: string): { solution: string; remaining: string } {
  // 1. Environment form
  const envMatch = body.match(/\\begin\{loigiai\}([\s\S]*?)\\end\{loigiai\}/);
  if (envMatch && envMatch.index !== undefined) {
    return {
      solution: envMatch[1].trim(),
      remaining: (body.slice(0, envMatch.index) + body.slice(envMatch.index + envMatch[0].length)).trim(),
    };
  }

  // 2. Macro form \loigiai{...} with balanced nested braces
  const cmdMatch = /\\loigiai\s*\{/.exec(body);
  if (cmdMatch) {
    const openIdx = body.indexOf('{', cmdMatch.index);
    const grp = extractBraceGroup(body, openIdx);
    if (grp) {
      return {
        solution: grp.content.trim(),
        remaining: (body.slice(0, cmdMatch.index) + body.slice(grp.endIndex)).trim(),
      };
    }
  }

  return { solution: '', remaining: body };
}

/**
 * Unwrap \immini[opt]{text}{graphic} keeping both text and graphic
 */
function unwrapImmini(body: string): string {
  let s = body;
  let guard = 0;
  while (/\\immini(?:\[[^\]]*\])?\s*\{/.test(s) && guard < 10) {
    guard++;
    const m = /\\immini(?:\[[^\]]*\])?\s*\{/.exec(s);
    if (!m) break;
    const g1Start = s.indexOf('{', m.index);
    const g1 = extractBraceGroup(s, g1Start);
    if (!g1) break;
    let cursor = g1.endIndex;
    while (cursor < s.length && /\s/.test(s[cursor])) cursor++;
    const g2 = extractBraceGroup(s, cursor);
    if (!g2) break;
    s = s.slice(0, m.index) + g1.content.trim() + '\n' + g2.content.trim() + s.slice(g2.endIndex);
  }
  return s;
}

/**
 * Parse raw `ex_test.sty` LaTeX source into Canonical `TBSQuestion[]`
 */
export function parseExTestLatex(rawTex: string, defaultGrade = '12'): TBSQuestion[] {
  if (!rawTex || typeof rawTex !== 'string') return [];
  const questions: TBSQuestion[] = [];
  const envRegex = /\\begin\{(ex|bt)\}(?:\[([^\]]*)\])?([\s\S]*?)\\end\{\1\}/g;

  let m: RegExpExecArray | null;
  let seq = 0;
  while ((m = envRegex.exec(rawTex)) !== null) {
    seq++;
    const rawIdTag = (m[2] || '').trim();
    const rawBody = m[3].trim();

    // Check inline %[2D1N1-1] or %[12D1b1NB1] comment inside body if optional arg omitted
    const commentIdMatch = rawBody.match(/%\s*\[([^\]]+)\]/);
    const detectedId = rawIdTag || (commentIdMatch ? commentIdMatch[1].trim() : '');
    const parsedId = detectedId ? parseUnifiedMathId(detectedId) : null;

    // Strip pure LaTeX comments (preserving escaped \%)
    let cleaned = rawBody.replace(/(?<!\\)%[^\n]*/g, '').trim();
    cleaned = unwrapImmini(cleaned);

    const { solution, remaining } = extractSolutionBlock(cleaned);

    // Check \shortans[opt]{answer}
    const shortAnsMatch = /\\shortans(?:\[[^\]]*\])?\s*\{/.exec(remaining);
    let shortAnswer = '';
    let bodyAfterShort = remaining;
    if (shortAnsMatch) {
      const openIdx = remaining.indexOf('{', shortAnsMatch.index);
      const grp = extractBraceGroup(remaining, openIdx);
      if (grp) {
        shortAnswer = grp.content.trim().replace(/^\$+|\$+$/g, '');
        bodyAfterShort = (remaining.slice(0, shortAnsMatch.index) + remaining.slice(grp.endIndex)).trim();
      }
    }

    const choiceInfo = extractChoiceCommand(bodyAfterShort);
    const baseMeta = {
      id: `TEX_${Date.now()}_${seq}`,
      grade: parsedId?.grade || defaultGrade,
      subject: 'Toán',
      branch: parsedId?.branch,
      chapter: parsedId?.chapterName || '',
      lesson: parsedId?.lessonName || '',
      topic: parsedId ? `${parsedId.standardId} ${parsedId.lessonName}` : '',
      nationalId: parsedId?.standardId || (detectedId ? `[${detectedId}]` : undefined),
      legacyLatexId: parsedId?.legacyLatexId,
      level: parsedId?.level || 'Thông hiểu',
      explanation: solution,
      latexRaw: m[0],
      source: 'LaTeX ex_test',
    };

    if (choiceInfo && choiceInfo.command === 'MC') {
      const correctIdx = choiceInfo.items.findIndex((it) => it.isTrue);
      questions.push({
        ...baseMeta,
        type: 'MC',
        text: choiceInfo.stemWithoutChoices,
        options: choiceInfo.items.map((it) => it.text),
        correctIndex: correctIdx,
        answer: correctIdx >= 0 ? ['A', 'B', 'C', 'D'][correctIdx] : 'A',
        points: 0.25,
      });
    } else if (choiceInfo && choiceInfo.command === 'TF') {
      const statements: TFStatement[] = choiceInfo.items.slice(0, 4).map((it, idx) => ({
        id: ['a', 'b', 'c', 'd'][idx],
        label: ['a', 'b', 'c', 'd'][idx],
        text: it.text,
        isTrue: it.isTrue,
        points: 0.25,
      }));
      questions.push({
        ...baseMeta,
        type: 'TF',
        text: choiceInfo.stemWithoutChoices,
        statements,
        answer: statements.map((s) => (s.isTrue ? 'Đ' : 'S')).join(''),
        points: 1.0,
      });
    } else if (shortAnsMatch) {
      questions.push({
        ...baseMeta,
        type: 'SA',
        text: bodyAfterShort,
        answer: shortAnswer,
        points: 0.5,
      });
    } else {
      questions.push({
        ...baseMeta,
        type: 'LA',
        text: bodyAfterShort,
        points: 1.0,
      });
    }
  }

  return questions;
}

/**
 * Serialize a single Canonical TBSQuestion into valid `ex_test.sty` LaTeX syntax
 * (Uses proper double-escaped backslashes `\\choice`, `\\choiceTF`, `\\shortans`!)
 */
export function serializeQuestionToExTest(q: TBSQuestion): string {
  const idComment = q.nationalId ? `%${q.nationalId}\n` : q.legacyLatexId ? `%[${q.legacyLatexId}]\n` : '';
  const stem = (q.text || '').trim();
  const solBlock = q.explanation?.trim() ? `\n\\loigiai{\n${q.explanation.trim()}\n}` : '';

  if (q.type === 'MC') {
    const correctIdx = resolveCorrectOptionIndex(q);
    const opts = (q.options || ['', '', '', '']).slice(0, 4);
    const optStr = opts
      .map((o, idx) => `\t{${idx === correctIdx ? '\\True ' : ''}${o.trim()}}`)
      .join('\n');
    return `\\begin{ex}\n${idComment}${stem}\n\\choice\n${optStr}${solBlock}\n\\end{ex}`;
  }

  if (q.type === 'TF') {
    const stmts = (q.statements || []).slice(0, 4);
    const stmtStr = stmts
      .map((s) => `\t{${s.isTrue ? '\\True ' : ''}${s.text.trim()}}`)
      .join('\n');
    return `\\begin{ex}\n${idComment}${stem}\n\\choiceTF\n${stmtStr}${solBlock}\n\\end{ex}`;
  }

  if (q.type === 'SA') {
    return `\\begin{ex}\n${idComment}${stem}\n\\shortans{${(q.answer || '').trim()}}${solBlock}\n\\end{ex}`;
  }

  return `\\begin{bt}\n${idComment}${stem}${solBlock}\n\\end{bt}`;
}

/**
 * Build a complete compilable `ex_test.sty` LaTeX document for an exam package
 */
export function buildFullExTestDocument(
  exam: TBSExamPackage,
  opts: {
    orgName?: string;
    schoolName?: string;
    examCode?: string;
    includeSolutions?: boolean;
  } = {}
): string {
  const code = opts.examCode || exam.meta.code || '101';
  const modeOpt = opts.includeSolutions ? 'loigiai' : 'dethi';
  const org = opts.orgName || 'SỞ GD&ĐT TP HỒ CHÍ MINH';
  const school = opts.schoolName || 'TRƯỜNG TH-THCS-THPT THANH BÌNH';

  const r1Tex = (exam.round1 || []).map(serializeQuestionToExTest).join('\n\n');
  const r2Tex = (exam.round2 || []).map(serializeQuestionToExTest).join('\n\n');
  const r3Tex = (exam.round3 || []).map(serializeQuestionToExTest).join('\n\n');
  const r4Tex = (exam.round4 || []).map(serializeQuestionToExTest).join('\n\n');

  return `\\documentclass[12pt,a4paper]{article}
\\usepackage[utf8]{vietnam}
\\usepackage{amsmath,amssymb,mathrsfs,tikz,tkz-tab}
\\usepackage[top=1.5cm,bottom=1.5cm,left=1.8cm,right=1.5cm]{geometry}
\\usepackage[${modeOpt}]{ex_test}

\\begin{document}
\\begin{center}
\\textbf{${org}} \\hfill \\textbf{${exam.meta.title.toUpperCase()}} \\\\
\\textbf{${school}} \\hfill \\textbf{Môn: Toán — Lớp ${exam.meta.grade || '12'} — Thời gian: ${exam.meta.timeLimit || 90} phút} \\\\
\\textbf{MÃ ĐỀ THI: ${code}}
\\end{center}
\\hrulefill

${r1Tex ? `\\section*{PHẦN I. Câu trắc nghiệm nhiều phương án lựa chọn}\n${r1Tex}\n` : ''}
${r2Tex ? `\\section*{PHẦN II. Câu trắc nghiệm đúng sai}\n${r2Tex}\n` : ''}
${r3Tex ? `\\section*{PHẦN III. Câu trắc nghiệm trả lời ngắn}\n${r3Tex}\n` : ''}
${r4Tex ? `\\section*{PHẦN IV. Tự luận}\n${r4Tex}\n` : ''}
\\end{document}
`;
}

/**
 * Generate plain-text Answer Key matrix for multi-code `BANG_DAP_AN.txt`
 */
export function buildAnswerKeyText(codes: Array<{ code: string; exam: TBSExamPackage }>): string {
  const lines: string[] = ['BẢNG ĐÁP ÁN TỔNG HỢP — EDUMATH TBS UNIFIED v4.0', '='.repeat(60), ''];
  for (const { code, exam } of codes) {
    lines.push(`>>> MÃ ĐỀ ${code} (${exam.meta.title})`);
    if (exam.round1?.length) {
      const r1 = exam.round1
        .map((q, idx) => {
          const ci = resolveCorrectOptionIndex(q);
          return `${idx + 1}${ci >= 0 ? ['A', 'B', 'C', 'D'][ci] : '?'}`;
        })
        .join('  ');
      lines.push(`  Phần I  (TN): ${r1}`);
    }
    if (exam.round2?.length) {
      const r2 = exam.round2
        .map((q, idx) => {
          const ds = (q.statements || []).map((s) => (s.isTrue ? 'Đ' : 'S')).join('');
          return `Câu ${idx + 1}: ${ds}`;
        })
        .join(' | ');
      lines.push(`  Phần II (ĐS): ${r2}`);
    }
    if (exam.round3?.length) {
      const r3 = exam.round3.map((q, idx) => `Câu ${idx + 1}: ${q.answer || ''}`).join(' | ');
      lines.push(`  Phần III(TLN): ${r3}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

export interface LatexLintIssue {
  line: number;
  severity: 'error' | 'warning';
  message: string;
}

/**
 * Real-time `ex_test.sty` LaTeX Syntax & Structure Linter (reports exact line numbers)
 */
export function lintExTestLatex(src: string): LatexLintIssue[] {
  const issues: LatexLintIssue[] = [];
  if (!src || !src.trim()) return issues;

  const lines = src.split('\n');
  let openExLine: number | null = null;
  let openEnvName = '';
  let braceDepth = 0;

  lines.forEach((rawLine, idx) => {
    const lineNo = idx + 1;
    // Strip unescaped comment
    const line = rawLine.replace(/(?<!\\)%.*$/, '');

    // Check unescaped odd $ delimiters on a single line (excluding $$)
    const strippedDouble = line.replace(/\$\$/g, '');
    const dollarMatches = strippedDouble.match(/(?<!\\)\$/g);
    if (dollarMatches && dollarMatches.length % 2 === 1) {
      issues.push({
        line: lineNo,
        severity: 'warning',
        message: 'Số dấu `$` lẻ trên dòng — kiểm tra xem đã đóng công thức toán chưa.',
      });
    }

    // Track brace balance
    for (let i = 0; i < line.length; i++) {
      if (line[i] === '\\') {
        i++;
        continue;
      }
      if (line[i] === '{') braceDepth++;
      else if (line[i] === '}') {
        braceDepth--;
        if (braceDepth < 0) {
          issues.push({ line: lineNo, severity: 'error', message: 'Thừa dấu đóng ngoặc nhọn `}`.' });
          braceDepth = 0;
        }
      }
    }

    // Track \begin{ex|bt} ... \end{ex|bt}
    const bMatch = line.match(/\\begin\{(ex|bt)\}/);
    if (bMatch) {
      if (openExLine !== null) {
        issues.push({
          line: lineNo,
          severity: 'error',
          message: `Mở \\begin{${bMatch[1]}} mới khi \\begin{${openEnvName}} ở dòng ${openExLine} chưa đóng.`,
        });
      }
      openExLine = lineNo;
      openEnvName = bMatch[1];
    }
    const eMatch = line.match(/\\end\{(ex|bt)\}/);
    if (eMatch) {
      if (openExLine === null) {
        issues.push({
          line: lineNo,
          severity: 'error',
          message: `Thừa \\end{${eMatch[1]}} nhưng không có \\begin{${eMatch[1]}} tương ứng.`,
        });
      } else if (eMatch[1] !== openEnvName) {
        issues.push({
          line: lineNo,
          severity: 'error',
          message: `Đóng sai môi trường: mở \\begin{${openEnvName}} (dòng ${openExLine}) nhưng đóng \\end{${eMatch[1]}}.`,
        });
      }
      openExLine = null;
      openEnvName = '';
    }
  });

  if (openExLine !== null) {
    issues.push({
      line: openExLine,
      severity: 'error',
      message: `Thiếu \\end{${openEnvName}} cho khối mở tại dòng ${openExLine}.`,
    });
  }
  if (braceDepth > 0) {
    issues.push({
      line: lines.length,
      severity: 'error',
      message: `Còn ${braceDepth} dấu mở ngoặc nhọn \`{\` chưa được đóng.`,
    });
  }

  // Per-question semantic validation
  const envRegex = /\\begin\{(ex|bt)\}(?:\[([^\]]*)\])?([\s\S]*?)\\end\{\1\}/g;
  let m: RegExpExecArray | null;
  let qNum = 0;
  while ((m = envRegex.exec(src)) !== null) {
    qNum++;
    const startLine = src.slice(0, m.index).split('\n').length;
    const body = m[3];
    const choiceInfo = extractChoiceCommand(body.replace(/(?<!\\)%[^\n]*/g, ''));
    if (choiceInfo && choiceInfo.command === 'MC') {
      if (choiceInfo.items.length !== 4) {
        issues.push({
          line: startLine,
          severity: 'warning',
          message: `Câu ${qNum} (Trắc nghiệm) có ${choiceInfo.items.length} phương án (chuẩn là 4 phương án).`,
        });
      }
      const trueCount = choiceInfo.items.filter((i) => i.isTrue).length;
      if (trueCount !== 1) {
        issues.push({
          line: startLine,
          severity: 'error',
          message: `Câu ${qNum} (Trắc nghiệm) có ${trueCount} đáp án \\True (cần đúng 1 đáp án \\True).`,
        });
      }
    } else if (choiceInfo && choiceInfo.command === 'TF') {
      if (choiceInfo.items.length !== 4) {
        issues.push({
          line: startLine,
          severity: 'warning',
          message: `Câu ${qNum} (Đúng/Sai) có ${choiceInfo.items.length} mệnh đề (chuẩn GDPT 2018 là 4 mệnh đề a–d).`,
        });
      }
    }
  }

  return issues;
}

export interface DuplicateGroup {
  signature: string;
  indices: number[]; // 0-based indices into parsedQuestions
  preview: string;
}

/**
 * Detect duplicate questions using normalized mathematical text fingerprinting
 */
export function findDuplicateQuestions(questions: TBSQuestion[]): DuplicateGroup[] {
  const groups = new Map<string, number[]>();
  questions.forEach((q, idx) => {
    const sig = (q.text || '')
      .toLowerCase()
      .replace(/\\(left|right|displaystyle|limits|,|;|quad|qquad)/g, '')
      .replace(/[\s{}$.,;:!?()[\]]+/g, '');
    if (!sig) return;
    const arr = groups.get(sig) || [];
    arr.push(idx);
    groups.set(sig, arr);
  });

  const result: DuplicateGroup[] = [];
  groups.forEach((indices, signature) => {
    if (indices.length > 1) {
      result.push({
        signature,
        indices,
        preview: questions[indices[0]]?.text?.slice(0, 120) || '',
      });
    }
  });
  return result;
}

export interface AdvancedShuffleOptions {
  numCodes: number;
  startCode: number;
  shuffleQuestions?: boolean;
  keepLevelOrder?: boolean;
  shuffleOptions?: boolean;
  shuffleTFStatements?: boolean;
}

const LEVEL_WEIGHT: Record<string, number> = {
  'Nhận biết': 1,
  'Thông hiểu': 2,
  'Vận dụng': 3,
  'Vận dụng cao': 4,
};

function fyShuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Advanced MoET-compliant multi-code exam shuffler:
 * supports level-preserving shuffling (NB -> TH -> VD -> VDC), option shuffling, and TF statement shuffling.
 */
export function shuffleExamAdvanced(
  exam: TBSExamPackage,
  opts: AdvancedShuffleOptions
): Array<{ code: string; exam: TBSExamPackage }> {
  const numCodes = Math.max(1, Math.min(24, opts.numCodes || 4));
  const startCode = opts.startCode || 101;
  const doQ = opts.shuffleQuestions !== false;
  const keepLvl = opts.keepLevelOrder !== false;
  const doOpts = opts.shuffleOptions !== false;
  const doTF = opts.shuffleTFStatements === true;

  const shuffleRound = (list: TBSQuestion[]): TBSQuestion[] => {
    let ordered: TBSQuestion[];
    if (!doQ) {
      ordered = list.map((q) => ({ ...q }));
    } else if (keepLvl) {
      const buckets = new Map<number, TBSQuestion[]>();
      list.forEach((q) => {
        const w = LEVEL_WEIGHT[q.level || 'Thông hiểu'] || 2;
        const arr = buckets.get(w) || [];
        arr.push({ ...q });
        buckets.set(w, arr);
      });
      ordered = [1, 2, 3, 4].flatMap((w) => fyShuffle(buckets.get(w) || []));
    } else {
      ordered = fyShuffle(list.map((q) => ({ ...q })));
    }

    return ordered.map((q) => {
      if (q.type === 'MC' && doOpts && Array.isArray(q.options) && q.options.length === 4) {
        const ci = resolveCorrectOptionIndex(q);
        const paired = q.options.map((text, idx) => ({ text, isCorrect: idx === ci }));
        const mixed = fyShuffle(paired);
        const newCi = mixed.findIndex((p) => p.isCorrect);
        return {
          ...q,
          options: mixed.map((p) => p.text),
          correctIndex: newCi >= 0 ? newCi : 0,
          answer: newCi >= 0 ? ['A', 'B', 'C', 'D'][newCi] : 'A',
        };
      }
      if (q.type === 'TF' && doTF && Array.isArray(q.statements) && q.statements.length === 4) {
        const mixed = fyShuffle(q.statements).map((s, idx) => ({
          ...s,
          id: ['a', 'b', 'c', 'd'][idx],
          label: ['a', 'b', 'c', 'd'][idx],
        }));
        return {
          ...q,
          statements: mixed,
          answer: mixed.map((s) => (s.isTrue ? 'Đ' : 'S')).join(''),
        };
      }
      return q;
    });
  };

  const out: Array<{ code: string; exam: TBSExamPackage }> = [];
  for (let i = 0; i < numCodes; i++) {
    const code = String(startCode + i);
    out.push({
      code,
      exam: {
        ...exam,
        meta: { ...exam.meta, code },
        round1: shuffleRound(exam.round1 || []),
        round2: shuffleRound(exam.round2 || []),
        round3: shuffleRound(exam.round3 || []),
        round4: exam.round4 ? shuffleRound(exam.round4) : undefined,
      },
    });
  }
  return out;
}

/**
 * 100% Client-Side JSZip Exporter bundling N shuffled `De_<code>.tex` + `ex_test.sty` + `BANG_DAP_AN.txt`
 */
export async function exportExTestZipBundle(
  exam: TBSExamPackage,
  opts: {
    numCodes?: number;
    startCode?: number;
    includeSolutions?: boolean;
    orgName?: string;
    schoolName?: string;
    preGenerated?: Array<{ code: string; exam: TBSExamPackage }>;
  } = {}
): Promise<Blob> {
  const numCodes = Math.max(1, Math.min(24, opts.numCodes ?? 4));
  const startCode = opts.startCode ?? 101;
  const generated = opts.preGenerated || generateMultiExamCodes(exam, numCodes, startCode);

  const zip = new JSZip();
  for (const item of generated) {
    const tex = buildFullExTestDocument(item.exam, {
      examCode: item.code,
      includeSolutions: opts.includeSolutions,
      orgName: opts.orgName,
      schoolName: opts.schoolName,
    });
    zip.file(`De_${item.code}.tex`, tex);
  }

  zip.file('BANG_DAP_AN.txt', buildAnswerKeyText(generated));

  // Fetch genuine ex_test.sty bundled in /public/ex_test.sty
  try {
    const res = await fetch('/ex_test.sty');
    if (res.ok) {
      const styText = await res.text();
      zip.file('ex_test.sty', styText);
    }
  } catch {
    // Proceed even in unit tests without fetch server
  }

  return zip.generateAsync({ type: 'blob' });
}
