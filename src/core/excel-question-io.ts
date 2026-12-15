/**
 * =========================================================================
 * MODULE: 15-COLUMN EXCEL / CSV & UNIVERSAL FILE IO (EDUMATH TBS UNIFIED v4.0)
 * =========================================================================
 * Ported & upgraded from legacy `assets/js/core/importer.js` (Math - IT DTH):
 * Standard 16 headers (15 data columns + STT):
 *   STT | ID question | Type | Level | Grade | Subject | Chapter | Topic |
 *   Question | Option 1 | Option 2 | Option 3 | Option 4 | Correct answer | Explain | ParentId
 * =========================================================================
 */

import * as XLSX from 'xlsx';
import {
  canonicalQuestionsToExam,
  examToCanonicalQuestions,
  normalizeSingleQuestion,
  parseAnyInputToExam,
} from './question-adapter';
import { stripOptionPrefix } from '@math/math-renderer';
import type { TBSExamPackage, TBSQuestion } from './types';

export const STANDARD_EXCEL_COLS = [
  'STT',
  'ID question',
  'Type',
  'Level',
  'Grade',
  'Subject',
  'Chapter',
  'Topic',
  'Question',
  'Option 1',
  'Option 2',
  'Option 3',
  'Option 4',
  'Correct answer',
  'Explain',
  'ParentId',
] as const;

const HEADER_ALIAS: Record<string, string> = {
  // ID
  id: 'Id',
  mã: 'Id',
  ma: 'Id',
  'mã câu': 'Id',
  'mã câu hỏi': 'Id',
  'id question': 'Id',
  id_question: 'Id',
  idquestion: 'Id',
  'question id': 'Id',
  qid: 'Id',
  // Type
  type: 'Type',
  loại: 'Type',
  loai: 'Type',
  dạng: 'Type',
  'loại câu': 'Type',
  // Level
  level: 'Level',
  'mức độ': 'Level',
  'muc do': 'Level',
  mức: 'Level',
  'độ khó': 'Level',
  // Grade
  grade: 'Grade',
  lớp: 'Grade',
  lop: 'Grade',
  khối: 'Grade',
  khoi: 'Grade',
  // Subject
  subject: 'Subject',
  môn: 'Subject',
  mon: 'Subject',
  'môn học': 'Subject',
  // Chapter
  chapter: 'Chapter',
  chương: 'Chapter',
  chuong: 'Chapter',
  'chuyên đề': 'Chapter',
  // Topic
  topic: 'Topic',
  'chủ đề': 'Topic',
  'chu de': 'Topic',
  bài: 'Topic',
  'dạng bài': 'Topic',
  // Question
  question: 'Question',
  'câu hỏi': 'Question',
  'cau hoi': 'Question',
  'nội dung': 'Question',
  'đề bài': 'Question',
  // Options
  a: 'A',
  b: 'B',
  c: 'C',
  d: 'D',
  'option 1': 'A',
  'option 2': 'B',
  'option 3': 'C',
  'option 4': 'D',
  option1: 'A',
  option2: 'B',
  option3: 'C',
  option4: 'D',
  'option a': 'A',
  'option b': 'B',
  'option c': 'C',
  'option d': 'D',
  'opt 1': 'A',
  'opt 2': 'B',
  'opt 3': 'C',
  'opt 4': 'D',
  opt1: 'A',
  opt2: 'B',
  opt3: 'C',
  opt4: 'D',
  'phương án a': 'A',
  'phương án b': 'B',
  'phương án c': 'C',
  'phương án d': 'D',
  'phương án 1': 'A',
  'phương án 2': 'B',
  'phương án 3': 'C',
  'phương án 4': 'D',
  'lựa chọn 1': 'A',
  'lựa chọn 2': 'B',
  'lựa chọn 3': 'C',
  'lựa chọn 4': 'D',
  'ý a': 'A',
  'ý b': 'B',
  'ý c': 'C',
  'ý d': 'D',
  // Correct Answer
  correctanswer: 'CorrectAnswer',
  'correct answer': 'CorrectAnswer',
  correct_answer: 'CorrectAnswer',
  answer: 'CorrectAnswer',
  'đáp án': 'CorrectAnswer',
  'dap an': 'CorrectAnswer',
  'đáp án đúng': 'CorrectAnswer',
  'câu trả lời đúng': 'CorrectAnswer',
  // Explain
  explain: 'Explain',
  'lời giải': 'Explain',
  'giải thích': 'Explain',
  'loi giai': 'Explain',
  'hướng dẫn': 'Explain',
  'hướng dẫn giải': 'Explain',
  // ParentId & STT
  parentid: 'ParentId',
  parent: 'ParentId',
  nhóm: 'ParentId',
  'thuộc nhóm': 'ParentId',
  'id cha': 'ParentId',
  stt: 'STT',
  'số thứ tự': 'STT',
};

const TYPE_ALIAS: Record<string, string> = {
  TN: 'MC',
  'TRẮC NGHIỆM': 'MC',
  GROUPMC: 'MC',
  ĐS: 'TF',
  'ĐÚNG SAI': 'TF',
  DS: 'TF',
  GROUPTF: 'TF',
  TLN: 'SA',
  'TRẢ LỜI NGẮN': 'SA',
  GROUPSA: 'SA',
  'TỰ LUẬN': 'LA',
  TL: 'LA',
  GROUPLA: 'LA',
  NHÓM: 'GROUP',
  GROUP: 'GROUP',
};

function resolveCanonicalHeader(rawHeader: string): string | null {
  const norm = String(rawHeader || '')
    .trim()
    .toLowerCase();
  if (!norm) return null;
  if (HEADER_ALIAS[norm]) return HEADER_ALIAS[norm];
  const compact = norm.replace(/[\s_-]+/g, '');
  if (HEADER_ALIAS[compact]) return HEADER_ALIAS[compact];
  return null;
}

/**
 * Parse an Excel (.xlsx / .xls) or CSV ArrayBuffer into Canonical TBSQuestion[]
 */
export function parseExcelOrCsvBufferToQuestions(
  buffer: ArrayBuffer,
  defaultGrade = '12'
): TBSQuestion[] {
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheetName = wb.SheetNames[0];
  if (!sheetName) return [];
  const ws = wb.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '', raw: false });

  const groupStems = new Map<string, { stem: string; grade?: string; chapter?: string; topic?: string; level?: string }>();
  let lastGroupId = '';
  const out: TBSQuestion[] = [];

  rows.forEach((row, idx) => {
    const mapped: Record<string, unknown> = {};
    const opts: Record<string, string> = {};

    Object.entries(row).forEach(([header, val]) => {
      const key = resolveCanonicalHeader(header);
      if (!key || key === 'STT') return;
      const strVal = String(val ?? '').trim();
      if (['A', 'B', 'C', 'D'].includes(key)) {
        if (strVal !== '') opts[key] = strVal;
      } else {
        mapped[key] = strVal;
      }
    });

    const qText = String(mapped.Question ?? '').trim();
    const qId = String(mapped.Id ?? '').trim();
    if (!qText && !qId && Object.keys(opts).length === 0) return;

    const rawTypeUpper = String(mapped.Type ?? '')
      .trim()
      .toUpperCase();
    const resolvedType = TYPE_ALIAS[rawTypeUpper] || rawTypeUpper || (Object.keys(opts).length > 0 ? 'MC' : 'SA');

    if (resolvedType === 'GROUP') {
      const gid = qId || `GRP_${idx + 1}`;
      groupStems.set(gid, {
        stem: qText,
        grade: String(mapped.Grade || ''),
        chapter: String(mapped.Chapter || ''),
        topic: String(mapped.Topic || ''),
        level: String(mapped.Level || ''),
      });
      lastGroupId = gid;
      return;
    }

    const parentId = String(mapped.ParentId ?? '').trim();
    const parent = parentId ? groupStems.get(parentId) : rawTypeUpper.startsWith('GROUP') ? groupStems.get(lastGroupId) : undefined;
    const combinedQuestion = parent?.stem ? `${parent.stem}\n\n${qText}` : qText;

    const normalizedOptions =
      resolvedType === 'TF'
        ? {
            a: opts.A ?? '',
            b: opts.B ?? '',
            c: opts.C ?? '',
            d: opts.D ?? '',
          }
        : opts;

    const q = normalizeSingleQuestion(
      {
        Id: qId || `XLS_${Date.now()}_${idx + 1}`,
        Type: ['MC', 'TF', 'SA', 'LA'].includes(resolvedType) ? resolvedType : 'MC',
        Level: mapped.Level || parent?.level || 'Thông hiểu',
        Grade: mapped.Grade || parent?.grade || defaultGrade,
        Subject: mapped.Subject || 'Toán',
        Chapter: mapped.Chapter || parent?.chapter || '',
        Topic: mapped.Topic || parent?.topic || '',
        Question: combinedQuestion,
        Options: normalizedOptions,
        CorrectAnswer: mapped.CorrectAnswer ?? '',
        Explain: mapped.Explain ?? '',
      },
      idx,
      defaultGrade
    );

    out.push(q);
  });

  return out;
}

/**
 * Universal File Reader: handles `.xlsx`, `.xls`, `.csv`, `.json`, `.js`, `.tex`, `.txt`, `.md`
 */
export async function parseUploadedQuestionFile(
  file: File,
  defaultGrade = '12'
): Promise<{ exam: TBSExamPackage; questions: TBSQuestion[]; sourceFormat: 'excel' | 'exam' }> {
  const lower = file.name.toLowerCase();
  const baseTitle = file.name.replace(/\.[^.]+$/, '');

  if (/\.(xlsx|xls|csv)$/i.test(lower)) {
    const buf = await file.arrayBuffer();
    const questions = parseExcelOrCsvBufferToQuestions(buf, defaultGrade);
    if (questions.length === 0) {
      throw new Error(`Không tìm thấy dòng câu hỏi hợp lệ nào trong tệp "${file.name}".`);
    }
    const exam = canonicalQuestionsToExam(questions, {
      title: baseTitle,
      grade: questions[0]?.grade || defaultGrade,
      author: 'Math - IT DTH',
    });
    return { exam, questions, sourceFormat: 'excel' };
  }

  const text = await file.text();
  const exam = parseAnyInputToExam(text);
  if (!exam.meta.title || exam.meta.title === 'Đề kiểm tra Toán học GDPT 2018') {
    exam.meta.title = baseTitle;
  }
  return {
    exam,
    questions: examToCanonicalQuestions(exam),
    sourceFormat: 'exam',
  };
}

/**
 * Build a 2-sheet Workbook (CauHoi + HuongDan) in exact Math - IT DTH 15-column format
 */
export function buildQuestionsExcelWorkbook(questions: TBSQuestion[]): XLSX.WorkBook {
  const LETTERS = ['A', 'B', 'C', 'D'] as const;
  const rows = questions.map((q, idx) => {
    const row: Record<string, string | number> = {};
    STANDARD_EXCEL_COLS.forEach((col) => {
      row[col] = '';
    });
    row['STT'] = idx + 1;
    row['ID question'] = q.nationalId || q.id || `Q_${idx + 1}`;
    row['Type'] = q.type;
    row['Level'] = q.level || 'Thông hiểu';
    row['Grade'] = q.grade || '12';
    row['Subject'] = q.subject || 'Toán';
    row['Chapter'] = q.chapter || '';
    row['Topic'] = q.topic || q.lesson || '';
    row['Question'] = q.image ? `${q.text}\n${q.image}` : q.text;

    if (q.type === 'MC') {
      const opts = q.options || [];
      row['Option 1'] = stripOptionPrefix(opts[0] || '');
      row['Option 2'] = stripOptionPrefix(opts[1] || '');
      row['Option 3'] = stripOptionPrefix(opts[2] || '');
      row['Option 4'] = stripOptionPrefix(opts[3] || '');
      const cIdx = typeof q.correctIndex === 'number' && q.correctIndex >= 0 ? q.correctIndex : 0;
      row['Correct answer'] = LETTERS[cIdx] || 'A';
    } else if (q.type === 'TF') {
      const stmts = q.statements || [];
      row['Option 1'] = stmts[0]?.text || '';
      row['Option 2'] = stmts[1]?.text || '';
      row['Option 3'] = stmts[2]?.text || '';
      row['Option 4'] = stmts[3]?.text || '';
      row['Correct answer'] = stmts.length === 4 ? stmts.map((s) => (s.isTrue ? 'Đ' : 'S')).join('') : q.answer || 'ĐSĐS';
    } else {
      row['Correct answer'] = q.answer || '';
    }

    row['Explain'] = q.explanation || '';
    row['ParentId'] = '';
    return row;
  });

  const ws = XLSX.utils.json_to_sheet(rows, { header: [...STANDARD_EXCEL_COLS] });
  ws['!cols'] = STANDARD_EXCEL_COLS.map((c) => ({
    wch: c === 'Question' || c === 'Explain' ? 58 : c.length < 5 ? 8 : 16,
  }));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'CauHoi');

  const guide = XLSX.utils.aoa_to_sheet([
    ['HƯỚNG DẪN NHẬP CÂU HỎI CHUẨN 15 CỘT — MATH - IT DTH (EDUMATH TBS UNIFIED v4.0)'],
    [''],
    [
      'Thứ tự cột',
      'STT | ID question | Type | Level | Grade | Subject | Chapter | Topic | Question | Option 1 | Option 2 | Option 3 | Option 4 | Correct answer | Explain | ParentId',
    ],
    ['Type', 'MC = Trắc nghiệm 4 lựa chọn · TF = Đúng/Sai 4 ý a-d · SA = Trả lời ngắn · LA = Tự luận'],
    ['MC', 'Option 1..4 là 4 phương án A, B, C, D (không cần gõ A. B. ở đầu); Correct answer ghi A, B, C hoặc D'],
    ['TF', 'Option 1..4 là 4 mệnh đề a), b), c), d); Correct answer ghi 4 ký tự Đ/S như ĐSĐS (hoặc DSDS)'],
    ['SA', 'Option 1..4 để trống; Correct answer là số nguyên/thập phân (hoặc nhiều cách viết ngăn bởi dấu | như 0.5|1/2)'],
    ['Level', 'Nhận biết · Thông hiểu · Vận dụng · Vận dụng cao'],
    ['Công thức Toán', 'Bọc LaTeX trong cặp dấu $...$, ví dụ $\\int_0^1 x^2 dx$'],
  ]);
  guide['!cols'] = [{ wch: 18 }, { wch: 112 }];
  XLSX.utils.book_append_sheet(wb, guide, 'HuongDan');

  return wb;
}

/**
 * Serialize questions to an `.xlsx` ArrayBuffer (useful for browser download & unit tests)
 */
export function questionsToExcelBuffer(questions: TBSQuestion[]): ArrayBuffer {
  const wb = buildQuestionsExcelWorkbook(questions);
  return XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
}

/**
 * Trigger browser download of `.xlsx` file in standard 15-column Math - IT DTH layout
 */
export function exportQuestionsToExcel15Cols(questions: TBSQuestion[], fileName = 'ngan-hang-cau-hoi-tbs.xlsx'): void {
  const wb = buildQuestionsExcelWorkbook(questions);
  XLSX.writeFile(wb, fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`);
}

/**
 * Download standard 3-question template (`MC`, `TF`, `SA`) matching legacy `IO.template()`
 */
export function downloadStandard15ColExcelTemplate(): void {
  const sampleQuestions: TBSQuestion[] = [
    normalizeSingleQuestion({
      Id: 'HT121',
      Type: 'MC',
      Level: 'Nhận biết',
      Grade: '12',
      Subject: 'Toán',
      Chapter: 'NGUYÊN HÀM VÀ TÍCH PHÂN',
      Topic: 'Nguyên hàm',
      Question: 'Tìm nguyên hàm của hàm số $f(x) = x^3$.',
      Options: {
        A: '$\\int f(x)dx = 3x^2 + C$',
        B: '$\\int f(x)dx = \\frac{1}{4}x^4 + C$',
        C: '$\\int f(x)dx = x^4 + C$',
        D: '$\\int f(x)dx = \\frac{1}{3}x^4 + C$',
      },
      CorrectAnswer: 'B',
      Explain: 'Áp dụng công thức $\\int x^n dx = \\frac{x^{n+1}}{n+1} + C$ với $n = 3$, ta được $\\frac{x^4}{4} + C$.',
    }),
    normalizeSingleQuestion({
      Id: 'HT1211',
      Type: 'TF',
      Level: 'Thông hiểu',
      Grade: '12',
      Subject: 'Toán',
      Chapter: 'NGUYÊN HÀM VÀ TÍCH PHÂN',
      Topic: 'Nguyên hàm',
      Question: 'Cho hàm số $f(x) = 4x^3 - 2x$. Xét tính đúng sai của các khẳng định sau:',
      Options: {
        a: 'Hàm số $F(x) = x^4 - x^2 + 5$ là một nguyên hàm của $f(x)$.',
        b: 'Nếu $G(x)$ là một nguyên hàm của $f(x)$ thì $G\'(x) = 12x^2 - 2$.',
        c: 'Họ tất cả các nguyên hàm của $f(x)$ là $x^4 - x^2 + C$.',
        d: 'Nguyên hàm $F(x)$ thỏa mãn $F(0) = 1$ là $F(x) = x^4 - x^2 + 1$.',
      },
      CorrectAnswer: 'ĐSĐĐ',
      Explain: 'a) Đúng vì $F\'(x) = 4x^3 - 2x$. b) Sai vì $G\'(x) = f(x) = 4x^3 - 2x$. c) Đúng. d) Đúng.',
    }),
    normalizeSingleQuestion({
      Id: 'HT1213',
      Type: 'SA',
      Level: 'Vận dụng',
      Grade: '12',
      Subject: 'Toán',
      Chapter: 'NGUYÊN HÀM VÀ TÍCH PHÂN',
      Topic: 'Nguyên hàm',
      Question: 'Cho hàm số $f(x) = 3x^2 + 2x$. Gọi $F(x)$ là nguyên hàm của $f(x)$ thỏa mãn $F(1) = 3$. Tính $F(2)$.',
      CorrectAnswer: '13',
      Explain: 'Ta có $F(x) = x^3 + x^2 + C$. Vì $F(1) = 3 \\Rightarrow C = 1$. Do đó $F(2) = 8 + 4 + 1 = 13$.',
    }),
  ];
  exportQuestionsToExcel15Cols(sampleQuestions, 'mau-nhap-cau-hoi-15-cot-tbs.xlsx');
}
