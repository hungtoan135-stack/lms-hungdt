import React, { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as XLSX from 'xlsx';
import {
  Printer,
  FileText,
  FileArchive,
  FileSpreadsheet,
  X,
  Shuffle,
  SlidersHorizontal,
  ListChecks,
  Scissors,
  Heading,
  AlignJustify,
  AlignLeft,
  Ruler,
  Table2,
  RefreshCw,
  CheckCircle2,
} from 'lucide-react';
import { MathContent, QuestionImageView } from '@/components/MathContent';
import { InteractivePlotView, InteractiveSolidView } from '@/components/InteractiveFigure';
import { classifyQuestionKNTT } from '@core/math-id-bridge';
import { exportExTestZipBundle, shuffleExamAdvanced } from '@core/ex-test-codec';
import { resolveCorrectOptionIndex } from '@core/grading-engine';
import { normalizeQuestionImage, stripOptionPrefix } from '@math/math-renderer';
import { questionVisualToWordHtml, textToWordMathML } from '@core/word-mathml-export';
import { useWorkspaceStore } from '@/stores/workspace-store';
import type { TBSExamPackage, TBSQuestion } from '@core/types';

interface CV7991ExportModalProps {
  exam: TBSExamPackage;
  onClose: () => void;
}

type CognitiveBucket = 'biet' | 'hieu' | 'vd';
type OptionsLayout = 'auto' | '4-col' | '2-col' | '1-col';
type DensityMode = 'compact' | 'normal' | 'relaxed';

interface QuestionOverride {
  chapter: string;
  lesson: string;
  outcome: string;
  bucket: CognitiveBucket;
}

interface MatrixRowData {
  key: string;
  chapter: string;
  lesson: string;
  outcomes: { biet: Set<string>; hieu: Set<string>; vd: Set<string> };
  r1: { biet: string[]; hieu: string[]; vd: string[] };
  r2: { biet: string[]; hieu: string[]; vd: string[] };
  r3: { biet: string[]; hieu: string[]; vd: string[] };
}

function toBucket(level?: string): CognitiveBucket {
  const s = (level || '').toLowerCase();
  if (s.includes('nhận biết') || s.includes('biết') || s === 'nb') return 'biet';
  if (s.includes('thông hiểu') || s.includes('hiểu') || s === 'th') return 'hieu';
  return 'vd';
}

function bucketLabel(b: CognitiveBucket): string {
  if (b === 'biet') return 'Nhận biết';
  if (b === 'hieu') return 'Thông hiểu';
  return 'Vận dụng';
}

function fmtPt(val: number): string {
  return val.toFixed(2).replace('.', ',');
}

function fmtPct(val: number): string {
  const rounded = Math.round(val * 10) / 10;
  return `${String(rounded).replace('.', ',')}%`;
}

function computeAutoOptionCols(options: string[], layout: OptionsLayout): string {
  if (layout === '4-col') return 'grid-cols-4';
  if (layout === '2-col') return 'grid-cols-2';
  if (layout === '1-col') return 'grid-cols-1';
  const maxLen = Math.max(0, ...options.map((o) => stripOptionPrefix(o).replace(/\$[^$]*\$/g, '12345').length));
  if (maxLen <= 14) return 'grid-cols-4';
  if (maxLen <= 38) return 'grid-cols-2';
  return 'grid-cols-1';
}

function nfc(s: string): string {
  return (s || '').normalize('NFC');
}

export const CV7991ExportModal: React.FC<CV7991ExportModalProps> = ({ exam, onClose }) => {
  const { toast } = useWorkspaceStore();
  const previewPaperRef = useRef<HTMLDivElement | null>(null);

  // Preset & 4 Official CV 7991 Sections
  const [presetMode, setPresetMode] = useState<'formal' | 'practice'>('formal');
  const [incMatrix, setIncMatrix] = useState(true);
  const [incSpec, setIncSpec] = useState(true);
  const [incExam, setIncExam] = useState(true);
  const [incAnswers, setIncAnswers] = useState(true);
  const [incAnswerMatrix, setIncAnswerMatrix] = useState(true);
  const [incSolutions, setIncSolutions] = useState(true);

  // Page breaks
  const [breakAfterMatrix, setBreakAfterMatrix] = useState(true);
  const [breakAfterSpec, setBreakAfterSpec] = useState(true);
  const [breakAfterExam, setBreakAfterExam] = useState(true);
  const [breakBeforeSolutions, setBreakBeforeSolutions] = useState(false);

  // Administrative Header (Decree 30/2020/ND-CP)
  const [orgName, setOrgName] = useState('SỞ GD&ĐT TP HỒ CHÍ MINH');
  const [schoolName, setSchoolName] = useState('TRƯỜNG TH-THCS-THPT THANH BÌNH');
  const [examHeading, setExamHeading] = useState(() => (exam.meta.title || 'ĐỀ KIỂM TRA ĐỊNH KỲ').normalize('NFC'));
  const [subjectName, setSubjectName] = useState('Toán');
  const [gradeLabel, setGradeLabel] = useState(() => String(exam.meta.grade || '12'));
  const [examDate, setExamDate] = useState(() => new Date().toLocaleDateString('vi-VN'));
  const [durationLabel, setDurationLabel] = useState(() => `${exam.meta.timeLimit || 90} phút`);

  // Multi-code Shuffling
  const [numCodes, setNumCodes] = useState(4);
  const [startCode, setStartCode] = useState(101);
  const [keepLevelOrder, setKeepLevelOrder] = useState(true);
  const [shuffleOptions, setShuffleOptions] = useState(true);
  const [shuffleTF, setShuffleTF] = useState(false);
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [activeCodeIdx, setActiveCodeIdx] = useState(0);

  // Typography & Decree 30 Margins
  const [textAlign, setTextAlign] = useState<'justify' | 'left'>('justify');
  const [fontSizePt, setFontSizePt] = useState<12 | 13 | 14>(13);
  const [lineHeight, setLineHeight] = useState<number>(1.35);
  const [density, setDensity] = useState<DensityMode>('normal');
  const [optionsLayout, setOptionsLayout] = useState<OptionsLayout>('auto');
  const [marginTop, setMarginTop] = useState(20);
  const [marginBottom, setMarginBottom] = useState(20);
  const [marginLeft, setMarginLeft] = useState(30);
  const [marginRight, setMarginRight] = useState(15);
  const [monochrome, setMonochrome] = useState(false);

  // Per-question Matrix & Spec custom overrides
  const [matrixEditorOpen, setMatrixEditorOpen] = useState(false);
  const [overrides, setOverrides] = useState<Record<string, QuestionOverride>>({});

  // Build default metadata per question
  const allBaseQuestions = useMemo(() => {
    const out: Array<{ key: string; part: 'round1' | 'round2' | 'round3'; num: number; q: TBSQuestion }> = [];
    (exam.round1 || []).forEach((q, idx) => out.push({ key: `r1_${idx}`, part: 'round1', num: idx + 1, q }));
    (exam.round2 || []).forEach((q, idx) => out.push({ key: `r2_${idx}`, part: 'round2', num: idx + 1, q }));
    (exam.round3 || []).forEach((q, idx) => out.push({ key: `r3_${idx}`, part: 'round3', num: idx + 1, q }));
    return out;
  }, [exam]);

  const getQuestionMeta = (item: { key: string; q: TBSQuestion }): QuestionOverride => {
    if (overrides[item.key]) return overrides[item.key];
    const info = classifyQuestionKNTT(item.q);
    return {
      chapter: nfc(info.chapter),
      lesson: nfc(info.lesson),
      outcome: nfc(info.outcome || `Vận dụng kiến thức ${info.lesson}`),
      bucket: toBucket(item.q.level),
    };
  };

  // Multi-code generation using Phase 3 advanced shuffler
  const generated = useMemo(() => {
    void shuffleSeed;
    return shuffleExamAdvanced(exam, {
      numCodes,
      startCode,
      shuffleQuestions: numCodes > 1,
      keepLevelOrder,
      shuffleOptions,
      shuffleTFStatements: shuffleTF,
    });
  }, [exam, numCodes, startCode, keepLevelOrder, shuffleOptions, shuffleTF, shuffleSeed]);

  const safeCodeIdx = Math.min(activeCodeIdx, Math.max(0, generated.length - 1));
  const previewExam = generated[safeCodeIdx]?.exam || exam;
  const previewCode = generated[safeCodeIdx]?.code || String(startCode);

  // Official CV 7991 3-tier Matrix & Specification Aggregation (grouped by Chapter -> Lesson)
  const matrixData = useMemo(() => {
    const rowMap = new Map<string, MatrixRowData>();
    allBaseQuestions.forEach((item) => {
      const meta = getQuestionMeta(item);
      const key = `${meta.chapter}|||${meta.lesson}`;
      let row = rowMap.get(key);
      if (!row) {
        row = {
          key,
          chapter: meta.chapter,
          lesson: meta.lesson,
          outcomes: { biet: new Set(), hieu: new Set(), vd: new Set() },
          r1: { biet: [], hieu: [], vd: [] },
          r2: { biet: [], hieu: [], vd: [] },
          r3: { biet: [], hieu: [], vd: [] },
        };
        rowMap.set(key, row);
      }
      const codeTag =
        item.part === 'round1' ? `C${item.num}` : item.part === 'round2' ? `ĐS${item.num}` : `TL${item.num}`;
      if (item.part === 'round1') row.r1[meta.bucket].push(codeTag);
      else if (item.part === 'round2') row.r2[meta.bucket].push(codeTag);
      else row.r3[meta.bucket].push(codeTag);
      if (meta.outcome) row.outcomes[meta.bucket].add(meta.outcome);
    });

    // Group rows by chapter for clean rowSpan display
    const rows = Array.from(rowMap.values()).sort((a, b) => a.chapter.localeCompare(b.chapter, 'vi'));
    const chapterGroups = new Map<string, MatrixRowData[]>();
    rows.forEach((r) => {
      const arr = chapterGroups.get(r.chapter) || [];
      arr.push(r);
      chapterGroups.set(r.chapter, arr);
    });

    // Totals
    const totals = {
      r1: { biet: 0, hieu: 0, vd: 0 },
      r2: { biet: 0, hieu: 0, vd: 0 },
      r3: { biet: 0, hieu: 0, vd: 0 },
      sum: { biet: 0, hieu: 0, vd: 0 },
      pts: { r1: 0, r2: 0, r3: 0, biet: 0, hieu: 0, vd: 0, total: 0 },
    };

    rows.forEach((r) => {
      (['biet', 'hieu', 'vd'] as CognitiveBucket[]).forEach((b) => {
        totals.r1[b] += r.r1[b].length;
        totals.r2[b] += r.r2[b].length;
        totals.r3[b] += r.r3[b].length;
        totals.sum[b] += r.r1[b].length + r.r2[b].length + r.r3[b].length;
        const p = r.r1[b].length * 0.25 + r.r2[b].length * 1.0 + r.r3[b].length * 0.5;
        totals.pts[b] += p;
      });
    });

    totals.pts.r1 = (totals.r1.biet + totals.r1.hieu + totals.r1.vd) * 0.25;
    totals.pts.r2 = (totals.r2.biet + totals.r2.hieu + totals.r2.vd) * 1.0;
    totals.pts.r3 = (totals.r3.biet + totals.r3.hieu + totals.r3.vd) * 0.5;
    totals.pts.total = totals.pts.r1 + totals.pts.r2 + totals.pts.r3;

    return { rows, chapterGroups, totals };
  }, [allBaseQuestions, overrides]);

  const applyPreset = (mode: 'formal' | 'practice') => {
    setPresetMode(mode);
    if (mode === 'formal') {
      setIncMatrix(true);
      setIncSpec(true);
      setIncExam(true);
      setIncAnswers(true);
      setIncAnswerMatrix(true);
      setIncSolutions(true);
      setBreakAfterMatrix(true);
      setBreakAfterSpec(true);
      setBreakAfterExam(true);
      setMarginTop(20);
      setMarginBottom(20);
      setMarginLeft(30);
      setMarginRight(15);
      toast('Đã áp dụng bộ hồ sơ Chuẩn CV 7991 & Nghị định 30/2020/NĐ-CP!', 'success');
    } else {
      setIncMatrix(false);
      setIncSpec(false);
      setIncExam(true);
      setIncAnswers(true);
      setIncAnswerMatrix(false);
      setIncSolutions(true);
      setBreakAfterExam(true);
      setMarginTop(15);
      setMarginBottom(15);
      setMarginLeft(20);
      setMarginRight(15);
      toast('Đã chuyển sang chế độ Đề luyện tập gọn nhẹ!', 'info');
    }
  };

  // Dedicated clean Print PDF A4 (clones live KaTeX + SVG preview without app chrome!)
  const handlePrintPdfA4 = () => {
    const paperEl = previewPaperRef.current;
    if (!paperEl) {
      window.print();
      return;
    }
    const win = window.open('', '_blank', 'width=1024,height=820');
    if (!win) {
      toast('Trình duyệt đang chặn cửa sổ bật lên — hãy cho phép để in PDF A4 chuẩn NĐ 30!', 'warning');
      window.print();
      return;
    }

    // Collect existing stylesheets (including KaTeX!)
    const styleLinks = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
      .map((el) => el.outerHTML)
      .join('\n');

    win.document.write(`<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>${nfc(examHeading)} — Mã đề ${previewCode}</title>
  ${styleLinks}
  <style>
    @page {
      size: A4 portrait;
      margin: ${marginTop}mm ${marginRight}mm ${marginBottom}mm ${marginLeft}mm;
    }
    html, body {
      margin: 0 !important;
      padding: 0 !important;
      background: #ffffff !important;
      color: #000000 !important;
      font-family: "Times New Roman", Times, serif !important;
      font-size: ${fontSizePt}pt !important;
      line-height: ${lineHeight} !important;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .cv-paper-root {
      padding: 0 !important;
      margin: 0 !important;
      box-shadow: none !important;
      max-width: none !important;
      width: 100% !important;
      font-family: "Times New Roman", Times, serif !important;
      ${monochrome ? 'filter: grayscale(100%) contrast(1.08);' : ''}
    }
    .cv-page-break {
      page-break-before: always;
      break-before: page;
    }
    .cv-avoid-break {
      page-break-inside: avoid;
      break-inside: avoid;
    }
    table { border-collapse: collapse; width: 100%; }
    tr { page-break-inside: avoid; }
  </style>
</head>
<body>
  <div class="cv-paper-root">${paperEl.innerHTML}</div>
  <script>
    window.onload = function() {
      setTimeout(function() { window.focus(); window.print(); }, 350);
    };
  </script>
</body>
</html>`);
    win.document.close();
  };

  // Complete Word (.doc) Export containing ALL selected CV 7991 sections + Decree 30 margins + Native Word MathML + 2D/3D SVG figures
  const handleExportWordDoc = () => {
    const pageBreakTag = '<br clear="all" style="page-break-before:always;" />';
    const sections: string[] = [];

    // 1. Matrix HTML
    if (incMatrix && matrixData.rows.length > 0) {
      let rowNum = 0;
      const bodyRows: string[] = [];
      matrixData.chapterGroups.forEach((groupRows, chapterName) => {
        groupRows.forEach((r, gIdx) => {
          rowNum++;
          const sumB = r.r1.biet.length + r.r2.biet.length + r.r3.biet.length;
          const sumH = r.r1.hieu.length + r.r2.hieu.length + r.r3.hieu.length;
          const sumV = r.r1.vd.length + r.r2.vd.length + r.r3.vd.length;
          const rowPts =
            (r.r1.biet.length + r.r1.hieu.length + r.r1.vd.length) * 0.25 +
            (r.r2.biet.length + r.r2.hieu.length + r.r2.vd.length) * 1.0 +
            (r.r3.biet.length + r.r3.hieu.length + r.r3.vd.length) * 0.5;
          const pct = matrixData.totals.pts.total > 0 ? (rowPts / matrixData.totals.pts.total) * 100 : 0;
          bodyRows.push(`<tr>
            <td align="center">${rowNum}</td>
            ${gIdx === 0 ? `<td rowspan="${groupRows.length}"><b>${chapterName}</b></td>` : ''}
            <td>${r.lesson}</td>
            <td align="center">${r.r1.biet.length || ''}</td><td align="center">${r.r1.hieu.length || ''}</td><td align="center">${r.r1.vd.length || ''}</td>
            <td align="center">${r.r2.biet.length || ''}</td><td align="center">${r.r2.hieu.length || ''}</td><td align="center">${r.r2.vd.length || ''}</td>
            <td align="center">${r.r3.biet.length || ''}</td><td align="center">${r.r3.hieu.length || ''}</td><td align="center">${r.r3.vd.length || ''}</td>
            <td align="center"><b>${sumB || ''}</b></td><td align="center"><b>${sumH || ''}</b></td><td align="center"><b>${sumV || ''}</b></td>
            <td align="center"><b>${fmtPct(pct)}</b></td>
          </tr>`);
        });
      });

      const t = matrixData.totals;
      const totPts = t.pts.total || 1;
      sections.push(`
        <h3 style="text-align:center;margin:0 0 4pt;">PHẦN I. MA TRẬN ĐỀ KIỂM TRA ĐỊNH KỲ (THEO CÔNG VĂN 7991/BGDĐT)</h3>
        <p style="text-align:center;margin:0 0 8pt;"><i>Môn: ${nfc(subjectName)} — Lớp ${nfc(gradeLabel)} • Thời gian làm bài: ${nfc(durationLabel)}</i></p>
        <table>
          <thead>
            <tr style="background:#f1f5f9;">
              <th rowspan="3">TT</th>
              <th rowspan="3">Chương / Chủ đề</th>
              <th rowspan="3">Nội dung / Đơn vị kiến thức</th>
              <th colspan="9">Mức độ đánh giá</th>
              <th colspan="3">Tổng</th>
              <th rowspan="3">Tỉ lệ % điểm</th>
            </tr>
            <tr style="background:#f1f5f9;">
              <th colspan="3">TN nhiều lựa chọn</th>
              <th colspan="3">TN Đúng – Sai</th>
              <th colspan="3">TN Trả lời ngắn</th>
              <th rowspan="2">Biết</th><th rowspan="2">Hiểu</th><th rowspan="2">VD</th>
            </tr>
            <tr style="background:#f8fafc;">
              <th>Biết</th><th>Hiểu</th><th>VD</th>
              <th>Biết</th><th>Hiểu</th><th>VD</th>
              <th>Biết</th><th>Hiểu</th><th>VD</th>
            </tr>
          </thead>
          <tbody>
            ${bodyRows.join('')}
            <tr style="background:#f8fafc;font-weight:bold;">
              <td colspan="3" align="center">Tổng số câu</td>
              <td align="center">${t.r1.biet}</td><td align="center">${t.r1.hieu}</td><td align="center">${t.r1.vd}</td>
              <td align="center">${t.r2.biet}</td><td align="center">${t.r2.hieu}</td><td align="center">${t.r2.vd}</td>
              <td align="center">${t.r3.biet}</td><td align="center">${t.r3.hieu}</td><td align="center">${t.r3.vd}</td>
              <td align="center">${t.sum.biet}</td><td align="center">${t.sum.hieu}</td><td align="center">${t.sum.vd}</td>
              <td align="center">${t.sum.biet + t.sum.hieu + t.sum.vd} câu</td>
            </tr>
            <tr style="font-weight:bold;">
              <td colspan="3" align="center">Tổng số điểm</td>
              <td colspan="3" align="center">${fmtPt(t.pts.r1)}</td>
              <td colspan="3" align="center">${fmtPt(t.pts.r2)}</td>
              <td colspan="3" align="center">${fmtPt(t.pts.r3)}</td>
              <td align="center">${fmtPt(t.pts.biet)}</td><td align="center">${fmtPt(t.pts.hieu)}</td><td align="center">${fmtPt(t.pts.vd)}</td>
              <td align="center">${fmtPt(t.pts.total)}</td>
            </tr>
            <tr style="background:#f1f5f9;font-weight:bold;">
              <td colspan="3" align="center">Tỉ lệ %</td>
              <td colspan="3" align="center">${fmtPct((t.pts.r1 / totPts) * 100)}</td>
              <td colspan="3" align="center">${fmtPct((t.pts.r2 / totPts) * 100)}</td>
              <td colspan="3" align="center">${fmtPct((t.pts.r3 / totPts) * 100)}</td>
              <td align="center">${fmtPct((t.pts.biet / totPts) * 100)}</td><td align="center">${fmtPct((t.pts.hieu / totPts) * 100)}</td><td align="center">${fmtPct((t.pts.vd / totPts) * 100)}</td>
              <td align="center">100%</td>
            </tr>
          </tbody>
        </table>
      `);
    }

    // 2. Spec Table HTML
    if (incSpec && matrixData.rows.length > 0) {
      let specNum = 0;
      const specRows: string[] = [];
      matrixData.chapterGroups.forEach((groupRows, chapterName) => {
        groupRows.forEach((r, gIdx) => {
          specNum++;
          const outcomeLines = [
            r.outcomes.biet.size ? `<b>* Biết:</b> ${Array.from(r.outcomes.biet).join('; ')}.` : '',
            r.outcomes.hieu.size ? `<b>* Hiểu:</b> ${Array.from(r.outcomes.hieu).join('; ')}.` : '',
            r.outcomes.vd.size ? `<b>* Vận dụng:</b> ${Array.from(r.outcomes.vd).join('; ')}.` : '',
          ]
            .filter(Boolean)
            .join('<br/>');
          specRows.push(`<tr>
            <td align="center">${specNum}</td>
            ${gIdx === 0 ? `<td rowspan="${groupRows.length}"><b>${chapterName}</b></td>` : ''}
            <td>${r.lesson}</td>
            <td>${outcomeLines || 'Đạt chuẩn yêu cầu cần đạt chương trình GDPT 2018.'}</td>
            <td align="center">${[...r.r1.biet, ...r.r1.hieu, ...r.r1.vd].join(', ')}</td>
            <td align="center">${[...r.r2.biet, ...r.r2.hieu, ...r.r2.vd].join(', ')}</td>
            <td align="center">${[...r.r3.biet, ...r.r3.hieu, ...r.r3.vd].join(', ')}</td>
          </tr>`);
        });
      });

      sections.push(`
        ${incMatrix && breakAfterMatrix ? pageBreakTag : ''}
        <h3 style="text-align:center;margin:8pt 0 6pt;">PHẦN II. BẢN ĐẶC TẢ ĐỀ KIỂM TRA ĐỊNH KỲ (CV 7991/BGDĐT)</h3>
        <table>
          <thead>
            <tr style="background:#f1f5f9;">
              <th>TT</th>
              <th>Chương / Chủ đề</th>
              <th>Nội dung / Đơn vị kiến thức</th>
              <th>Yêu cầu cần đạt</th>
              <th>TN nhiều lựa chọn</th>
              <th>TN Đúng – Sai</th>
              <th>TN Trả lời ngắn</th>
            </tr>
          </thead>
          <tbody>${specRows.join('')}</tbody>
        </table>
      `);
    }

    // 3. Official Exam Paper HTML (with Native Word MathML + embedded 2D/3D figures + Part IV Essay)
    if (incExam) {
      const r1Html = (previewExam.round1 || [])
        .map(
          (q, i) =>
            `<p style="margin:6pt 0 2pt;text-align:${textAlign};"><b>Câu ${i + 1}.</b> ${textToWordMathML(q.text)}</p>${questionVisualToWordHtml(q)}<p style="margin:2pt 0 6pt 14pt;">${(q.options || [])
              .map((o, oi) => `<b>${['A', 'B', 'C', 'D'][oi]}.</b> ${textToWordMathML(stripOptionPrefix(o))}`)
              .join('&nbsp;&nbsp;&nbsp;&nbsp;')}</p>`
        )
        .join('');
      const r2Html = (previewExam.round2 || [])
        .map(
          (q, i) =>
            `<p style="margin:6pt 0 2pt;text-align:${textAlign};"><b>Câu ${i + 1}.</b> ${textToWordMathML(q.text)}</p>${questionVisualToWordHtml(q)}${(q.statements || [])
              .map((s, si) => `<p style="margin:2pt 0 2pt 18pt;text-align:${textAlign};"><b>${['a', 'b', 'c', 'd'][si]})</b> ${textToWordMathML(s.text)}</p>`)
              .join('')}`
        )
        .join('');
      const r3Html = (previewExam.round3 || [])
        .map((q, i) => `<p style="margin:6pt 0 4pt;text-align:${textAlign};"><b>Câu ${i + 1}.</b> ${textToWordMathML(q.text)}</p>${questionVisualToWordHtml(q)}`)
        .join('');
      const r4Html = (previewExam.round4 || [])
        .map(
          (q, i) =>
            `<p style="margin:6pt 0 4pt;text-align:${textAlign};"><b>Câu ${i + 1} (${q.maxScore ?? 1} điểm).</b> ${textToWordMathML(q.text)}</p>${questionVisualToWordHtml(q)}`
        )
        .join('');

      sections.push(`
        ${(incMatrix || incSpec) && breakAfterSpec ? pageBreakTag : ''}
        <table style="border:none;margin-bottom:8pt;">
          <tr>
            <td style="border:none;width:44%;text-align:center;vertical-align:top;">
              <div>${nfc(orgName)}</div>
              <div><b>${nfc(schoolName)}</b></div>
              <div style="margin:2pt auto;width:90pt;border-bottom:1pt solid #000;"></div>
              <div style="font-size:11pt;margin-top:3pt;"><b>ĐỀ CHÍNH THỨC</b></div>
            </td>
            <td style="border:none;width:56%;text-align:center;vertical-align:top;">
              <div><b>${nfc(examHeading).toUpperCase()}</b></div>
              <div><b>Môn: ${nfc(subjectName)} — Lớp ${nfc(gradeLabel)}</b></div>
              <div style="font-size:11pt;"><i>Thời gian làm bài: ${nfc(durationLabel)}, không kể thời gian phát đề</i></div>
              <div style="font-size:10.5pt;"><i>Ngày kiểm tra: ${nfc(examDate)}</i></div>
            </td>
          </tr>
        </table>
        <table style="border:none;margin-bottom:10pt;">
          <tr>
            <td style="border:none;width:72%;font-size:12pt;">Họ và tên thí sinh: .................................................... Số báo danh: ....................</td>
            <td style="border:1.5pt solid #000;width:28%;text-align:center;font-weight:bold;padding:3pt;">Mã đề thi: ${previewCode}</td>
          </tr>
        </table>
        ${previewExam.round1.length ? `<p style="margin:8pt 0 4pt;"><b>PHẦN I. Câu trắc nghiệm nhiều phương án lựa chọn.</b> <i>Thí sinh trả lời từ câu 1 đến câu ${previewExam.round1.length}. Mỗi câu hỏi thí sinh chỉ chọn một phương án.</i></p>${r1Html}` : ''}
        ${previewExam.round2.length ? `<p style="margin:10pt 0 4pt;"><b>PHẦN II. Câu trắc nghiệm đúng sai.</b> <i>Thí sinh trả lời từ câu 1 đến câu ${previewExam.round2.length}. Trong mỗi ý a), b), c), d) ở mỗi câu, thí sinh chọn đúng hoặc sai.</i></p>${r2Html}` : ''}
        ${previewExam.round3.length ? `<p style="margin:10pt 0 4pt;"><b>PHẦN III. Câu trắc nghiệm trả lời ngắn.</b> <i>Thí sinh trả lời từ câu 1 đến câu ${previewExam.round3.length}.</i></p>${r3Html}` : ''}
        ${(previewExam.round4 || []).length ? `<p style="margin:10pt 0 4pt;"><b>PHẦN IV. Tự luận.</b> <i>Thí sinh trình bày lời giải chi tiết từ câu 1 đến câu ${(previewExam.round4 || []).length}.</i></p>${r4Html}` : ''}
        <p style="text-align:center;font-weight:bold;margin-top:14pt;">————— HẾT —————</p>
      `);
    }

    // 4. Answers & Multi-Code Answer Matrix + Solutions
    if (incAnswers) {
      const codeHeaders = generated.map((g) => `<th>Mã ${g.code}</th>`).join('');
      const ansMatrixRows: string[] = [];
      (exam.round1 || []).forEach((_, idx) => {
        ansMatrixRows.push(
          `<tr><td align="center"><b>P.I – Câu ${idx + 1}</b></td>${generated
            .map((g) => {
              const q = g.exam.round1[idx];
              const ci = q ? resolveCorrectOptionIndex(q) : -1;
              return `<td align="center"><b>${ci >= 0 ? ['A', 'B', 'C', 'D'][ci] : '—'}</b></td>`;
            })
            .join('')}</tr>`
        );
      });
      (exam.round2 || []).forEach((_, idx) => {
        ansMatrixRows.push(
          `<tr><td align="center"><b>P.II – Câu ${idx + 1}</b></td>${generated
            .map((g) => {
              const q = g.exam.round2[idx];
              const str = (q?.statements || []).map((s, si) => `${['a', 'b', 'c', 'd'][si]}:${s.isTrue ? 'Đ' : 'S'}`).join(' ');
              return `<td align="center" style="font-size:10pt;">${str}</td>`;
            })
            .join('')}</tr>`
        );
      });
      (exam.round3 || []).forEach((_, idx) => {
        ansMatrixRows.push(
          `<tr><td align="center"><b>P.III – Câu ${idx + 1}</b></td>${generated
            .map((g) => `<td align="center"><b>${nfc(String(g.exam.round3[idx]?.answer ?? ''))}</b></td>`)
            .join('')}</tr>`
        );
      });

      const solHtml = incSolutions
        ? `${breakBeforeSolutions ? pageBreakTag : ''}<h4>HƯỚNG DẪN CHẤM &amp; LỜI GIẢI CHI TIẾT (MÃ ĐỀ ${previewCode})</h4>` +
          [
            ...(previewExam.round1 || []).map(
              (q, i) =>
                `<p><b>P.I – Câu ${i + 1} (Đáp án ${['A', 'B', 'C', 'D'][resolveCorrectOptionIndex(q)] || '?'}):</b> ${textToWordMathML(q.explanation || 'Áp dụng định nghĩa và công thức chuẩn SGK KNTT.')}</p>`
            ),
            ...(previewExam.round2 || []).map(
              (q, i) =>
                `<p><b>P.II – Câu ${i + 1} (${(q.statements || []).map((s, si) => `${['a', 'b', 'c', 'd'][si]}-${s.isTrue ? 'Đ' : 'S'}`).join(', ')}):</b> ${textToWordMathML(q.explanation || 'Đối chiếu từng mệnh đề theo lý thuyết SGK.')}</p>`
            ),
            ...(previewExam.round3 || []).map(
              (q, i) => `<p><b>P.III – Câu ${i + 1} (Đáp số: ${nfc(String(q.answer ?? ''))}):</b> ${textToWordMathML(q.explanation || 'Giải và làm tròn theo yêu cầu đề bài.')}</p>`
            ),
            ...(previewExam.round4 || []).map(
              (q, i) => `<p><b>P.IV – Tự luận Câu ${i + 1} (${q.maxScore ?? 1}đ):</b> ${textToWordMathML(q.rubric || q.explanation || 'Chấm theo biểu điểm từng bước.')}</p>`
            ),
          ].join('')
        : '';

      sections.push(`
        ${incExam && breakAfterExam ? pageBreakTag : ''}
        <h3 style="text-align:center;margin:8pt 0 6pt;">PHẦN IV. ĐÁP ÁN &amp; HƯỚNG DẪN CHẤM (${generated.length} MÃ ĐỀ)</h3>
        <p style="font-size:11pt;"><i>Quy ước chấm chuẩn GDPT 2018: Phần I = 0,25đ/câu • Phần II (4 ý Đ/S): đúng 1 ý = 0,10đ; 2 ý = 0,25đ; 3 ý = 0,50đ; 4 ý = 1,00đ • Phần III = 0,50đ/câu.</i></p>
        ${incAnswerMatrix ? `<table><thead><tr style="background:#f1f5f9;"><th>Câu / Phần</th>${codeHeaders}</tr></thead><tbody>${ansMatrixRows.join('')}</tbody></table>` : ''}
        ${solHtml}
      `);
    }

    const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8" />
  <style>
    @page Section1 { size: 210mm 297mm; margin: ${marginTop}mm ${marginRight}mm ${marginBottom}mm ${marginLeft}mm; }
    div.Section1 { page: Section1; }
    body { font-family: "Times New Roman", Times, serif; font-size: ${fontSizePt}pt; line-height: ${lineHeight}; color: #000; }
    table { border-collapse: collapse; width: 100%; font-size: ${Math.max(10, fontSizePt - 2)}pt; }
    th, td { border: 1px solid #000; padding: 3pt 4pt; vertical-align: middle; }
  </style>
</head>
<body><div class="Section1">${sections.join('\n')}</div></body>
</html>`;

    const blob = new Blob(['\ufeff' + html], { type: 'application/msword;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `HoSo_CV7991_Ma${previewCode}_${numCodes}MaDe.doc`;
    a.click();
    URL.revokeObjectURL(url);
    toast(`Đã xuất bộ Hồ sơ Word (.doc) chuẩn CV 7991 & NĐ 30 (${numCodes} mã đề)!`, 'success');
  };

  // Export Multi-Code Excel Answer Key (.xlsx)
  const handleExportAnswerExcel = () => {
    const rows: Record<string, string>[] = [];
    (exam.round1 || []).forEach((_, idx) => {
      const row: Record<string, string> = { 'Phần': 'Phần I (TN)', 'Câu': `Câu ${idx + 1}` };
      generated.forEach((g) => {
        const q = g.exam.round1[idx];
        const ci = q ? resolveCorrectOptionIndex(q) : -1;
        row[`Mã ${g.code}`] = ci >= 0 ? ['A', 'B', 'C', 'D'][ci] : '';
      });
      rows.push(row);
    });
    (exam.round2 || []).forEach((_, idx) => {
      const row: Record<string, string> = { 'Phần': 'Phần II (Đ/S)', 'Câu': `Câu ${idx + 1}` };
      generated.forEach((g) => {
        const q = g.exam.round2[idx];
        row[`Mã ${g.code}`] = (q?.statements || []).map((s, si) => `${['a', 'b', 'c', 'd'][si]}:${s.isTrue ? 'Đ' : 'S'}`).join(' ');
      });
      rows.push(row);
    });
    (exam.round3 || []).forEach((_, idx) => {
      const row: Record<string, string> = { 'Phần': 'Phần III (TLN)', 'Câu': `Câu ${idx + 1}` };
      generated.forEach((g) => {
        row[`Mã ${g.code}`] = String(g.exam.round3[idx]?.answer ?? '');
      });
      rows.push(row);
    });
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, 'BangDapAn_CV7991');
    XLSX.writeFile(wb, `BangDapAn_${numCodes}MaDe_${startCode}.xlsx`);
    toast(`Đã xuất file Excel bảng đáp án cho ${numCodes} mã đề!`, 'success');
  };

  const handleExportLatexZip = async () => {
    const blob = await exportExTestZipBundle(exam, {
      numCodes,
      startCode,
      includeSolutions: incAnswers && incSolutions,
      orgName: nfc(orgName),
      schoolName: nfc(schoolName),
      preGenerated: generated,
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `BoDe_ex_test_${numCodes}MaDe_${startCode}.zip`;
    a.click();
    URL.revokeObjectURL(url);
    toast(`Đã xuất gói ZIP LaTeX ex_test.sty (${numCodes} mã đề khớp 100% xem trước + BANG_DAP_AN.txt)!`, 'success');
  };

  const qGapClass = density === 'compact' ? 'space-y-2' : density === 'relaxed' ? 'space-y-5' : 'space-y-3.5';

  return createPortal(
    <div className="fixed inset-0 z-[9999] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-1.5 sm:p-3">
      <div className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-[1440px] h-[95vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-700">
        {/* TOP HEADER BAR */}
        <div className="no-print px-4 sm:px-6 py-3.5 bg-gradient-to-r from-purple-700 via-indigo-700 to-sky-700 text-white flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
              <Shuffle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-black text-sm sm:text-base truncate">
                Xuất Hồ Sơ Đề Thi Chuẩn Công Văn 7991/BGDĐT &amp; Nghị Định 30/2020/NĐ-CP
              </h3>
              <p className="text-[11px] text-purple-100 truncate">
                4 Thành phần chuẩn (Ma trận 3 tầng • Bản đặc tả • Đề thi chính thức • Đáp án đa mã &amp; HDC) • Phông Times New Roman chuẩn dấu Tiếng Việt
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={handlePrintPdfA4}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold bg-white text-indigo-700 hover:bg-indigo-50 shadow-sm"
            >
              <Printer className="w-3.5 h-3.5" /> In / Lưu PDF A4
            </button>
            <button
              type="button"
              onClick={handleExportWordDoc}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold bg-sky-500 hover:bg-sky-400 text-white shadow-sm"
            >
              <FileText className="w-3.5 h-3.5" /> Xuất Word (.doc)
            </button>
            <button
              type="button"
              onClick={handleExportAnswerExcel}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold bg-emerald-500 hover:bg-emerald-400 text-white shadow-sm"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" /> Excel Đáp án
            </button>
            <button
              type="button"
              onClick={handleExportLatexZip}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold bg-amber-500 hover:bg-amber-400 text-white shadow-sm"
            >
              <FileArchive className="w-3.5 h-3.5" /> ZIP ex_test
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-white/15 hover:bg-white/25 transition"
              title="Đóng"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 2-COLUMN WORKSPACE: LEFT CONTROL SIDEBAR + RIGHT LIVE A4 PAPER */}
        <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
          {/* LEFT SIDEBAR CONTROLS */}
          <aside className="no-print w-full lg:w-[375px] bg-white dark:bg-slate-900 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 overflow-y-auto p-4 space-y-4 shrink-0">
            {/* 1. Quick Preset Mode */}
            <div className="p-3.5 rounded-2xl bg-indigo-50/80 dark:bg-indigo-950/35 border border-indigo-200 dark:border-indigo-800 space-y-2">
              <div className="text-[11px] font-black uppercase text-indigo-900 dark:text-indigo-200 flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-600" /> Chế độ xuất bản
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => applyPreset('formal')}
                  className={`py-2 px-2.5 rounded-xl border transition ${
                    presetMode === 'formal'
                      ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  🎓 Đề nghiêm túc (7991)
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('practice')}
                  className={`py-2 px-2.5 rounded-xl border transition ${
                    presetMode === 'practice'
                      ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  ✏️ Đề luyện tập
                </button>
              </div>
            </div>

            {/* 2. 4 Official CV 7991 Components + Matrix Editor Toggle */}
            <div className="p-3.5 rounded-2xl bg-purple-50/75 dark:bg-purple-950/25 border border-purple-200 dark:border-purple-800 space-y-2.5">
              <div className="text-[11px] font-black uppercase text-purple-900 dark:text-purple-200 flex items-center gap-1.5">
                <ListChecks className="w-3.5 h-3.5 text-purple-600" /> Thành phần xuất bản (CV 7991)
              </div>
              <div className="space-y-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={incMatrix} onChange={(e) => setIncMatrix(e.target.checked)} className="accent-purple-600" />
                  <span>Phần I: Ma trận đề kiểm tra (3 tầng)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={incSpec} onChange={(e) => setIncSpec(e.target.checked)} className="accent-purple-600" />
                  <span>Phần II: Bản đặc tả đề kiểm tra</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={incExam} onChange={(e) => setIncExam(e.target.checked)} className="accent-purple-600" />
                  <span>Phần III: Đề thi chính thức</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={incAnswers} onChange={(e) => setIncAnswers(e.target.checked)} className="accent-purple-600" />
                  <span>Phần IV: Đáp án &amp; Hướng dẫn chấm</span>
                </label>
                {incAnswers && (
                  <div className="pl-5 space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input type="checkbox" checked={incAnswerMatrix} onChange={(e) => setIncAnswerMatrix(e.target.checked)} className="accent-purple-600" />
                      <span>Kèm Bảng Đáp án tất cả {numCodes} mã đề</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input type="checkbox" checked={incSolutions} onChange={(e) => setIncSolutions(e.target.checked)} className="accent-purple-600" />
                      <span>Kèm Lời giải chi tiết từng câu</span>
                    </label>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setMatrixEditorOpen((v) => !v)}
                className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-105 text-white text-xs font-extrabold shadow-xs inline-flex items-center justify-center gap-1.5"
              >
                <Table2 className="w-3.5 h-3.5" />
                {matrixEditorOpen ? 'Đóng Tùy Chỉnh Ma Trận Từng Câu' : 'Tùy Chỉnh Ma Trận & Đặc Tả Từng Câu'}
              </button>
            </div>

            {/* 3. Page Breaks */}
            <div className="p-3.5 rounded-2xl bg-teal-50/75 dark:bg-teal-950/25 border border-teal-200 dark:border-teal-800 space-y-2">
              <div className="text-[11px] font-black uppercase text-teal-900 dark:text-teal-200 flex items-center gap-1.5">
                <Scissors className="w-3.5 h-3.5 text-teal-600" /> Ngắt Trang In A4 / Word
              </div>
              <div className="space-y-1.5 text-[11.5px] font-semibold text-slate-700 dark:text-slate-200">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={breakAfterMatrix} onChange={(e) => setBreakAfterMatrix(e.target.checked)} className="accent-teal-600" />
                  <span>Ngắt trang sau Ma trận</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={breakAfterSpec} onChange={(e) => setBreakAfterSpec(e.target.checked)} className="accent-teal-600" />
                  <span>Ngắt trang sau Bản đặc tả</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={breakAfterExam} onChange={(e) => setBreakAfterExam(e.target.checked)} className="accent-teal-600" />
                  <span>Ngắt trang sau Đề thi</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={breakBeforeSolutions} onChange={(e) => setBreakBeforeSolutions(e.target.checked)} className="accent-teal-600" />
                  <span>Ngắt trang trước Lời giải chi tiết</span>
                </label>
              </div>
            </div>

            {/* 4. Administrative Header & Multi-Code Shuffle */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2.5 text-xs">
              <div className="text-[11px] font-black uppercase text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Heading className="w-3.5 h-3.5 text-sky-600" /> Tiêu Đề Hành Chính &amp; Trộn Đa Mã
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-0.5">Sở / Phòng GD&amp;ĐT</label>
                <input value={orgName} onChange={(e) => setOrgName(e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold" />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-0.5">Trường / Tổ chuyên môn</label>
                <input value={schoolName} onChange={(e) => setSchoolName(e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold" />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-0.5">Tiêu đề kỳ kiểm tra</label>
                <input value={examHeading} onChange={(e) => setExamHeading(e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-0.5">Môn học</label>
                  <input value={subjectName} onChange={(e) => setSubjectName(e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-0.5">Khối lớp</label>
                  <input value={gradeLabel} onChange={(e) => setGradeLabel(e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-0.5">Ngày kiểm tra</label>
                  <input value={examDate} onChange={(e) => setExamDate(e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-0.5">Thời gian</label>
                  <input value={durationLabel} onChange={(e) => setDurationLabel(e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-0.5">Mã đề gốc</label>
                  <input type="number" value={startCode} onChange={(e) => setStartCode(Number(e.target.value) || 101)} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold text-indigo-700" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-0.5">Số mã đề</label>
                  <select value={numCodes} onChange={(e) => setNumCodes(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold text-indigo-700">
                    {[1, 2, 3, 4, 6, 8, 10, 12].map((n) => (
                      <option key={n} value={n}>
                        {n} mã đề
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1 pt-1 text-[11px] font-semibold">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={keepLevelOrder} onChange={(e) => setKeepLevelOrder(e.target.checked)} className="accent-indigo-600" />
                  <span>Giữ thứ tự mức độ (Biết → Hiểu → Vận dụng)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={shuffleOptions} onChange={(e) => setShuffleOptions(e.target.checked)} className="accent-indigo-600" />
                  <span>Trộn phương án A, B, C, D (Phần I)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={shuffleTF} onChange={(e) => setShuffleTF(e.target.checked)} className="accent-indigo-600" />
                  <span>Trộn 4 mệnh đề a, b, c, d (Phần II)</span>
                </label>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShuffleSeed((s) => s + 1);
                  toast(`Đã trộn ngẫu nhiên lại bộ ${numCodes} mã đề!`, 'info');
                }}
                className="w-full py-1.5 rounded-xl bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-200 font-bold text-[11px] inline-flex items-center justify-center gap-1.5 hover:bg-indigo-200"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Trộn lại ngẫu nhiên các mã đề
              </button>
            </div>

            {/* 5. Decree 30 Typography & Margins */}
            <div className="p-3.5 rounded-2xl bg-amber-50/75 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800 space-y-2.5 text-xs">
              <div className="text-[11px] font-black uppercase text-amber-900 dark:text-amber-200 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Ruler className="w-3.5 h-3.5 text-amber-600" /> Căn lề &amp; Cỡ chữ (NĐ 30/2020)
                </span>
                <span className="text-[10px]">Khổ A4</span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-0.5">Canh lề chữ</label>
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      onClick={() => setTextAlign('justify')}
                      className={`py-1.5 rounded-lg border text-[11px] font-bold inline-flex items-center justify-center gap-1 ${
                        textAlign === 'justify' ? 'bg-sky-600 text-white border-sky-600' : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      <AlignJustify className="w-3 h-3" /> Đều
                    </button>
                    <button
                      type="button"
                      onClick={() => setTextAlign('left')}
                      className={`py-1.5 rounded-lg border text-[11px] font-bold inline-flex items-center justify-center gap-1 ${
                        textAlign === 'left' ? 'bg-sky-600 text-white border-sky-600' : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      <AlignLeft className="w-3 h-3" /> Trái
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-0.5">Cỡ chữ (pt)</label>
                  <select value={fontSizePt} onChange={(e) => setFontSizePt(Number(e.target.value) as 12 | 13 | 14)} className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold">
                    <option value={12}>12pt (Gọn)</option>
                    <option value={13}>13pt (Chuẩn NĐ 30)</option>
                    <option value={14}>14pt (Lớn)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-0.5">Dãn dòng</label>
                  <select value={lineHeight} onChange={(e) => setLineHeight(Number(e.target.value))} className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold">
                    <option value={1.15}>1.15x</option>
                    <option value={1.25}>1.25x</option>
                    <option value={1.35}>1.35x (Chuẩn)</option>
                    <option value={1.5}>1.50x</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-0.5">Mật độ câu</label>
                  <select value={density} onChange={(e) => setDensity(e.target.value as DensityMode)} className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold">
                    <option value="compact">Gọn</option>
                    <option value="normal">Tiêu chuẩn</option>
                    <option value="relaxed">Thoáng</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-0.5">Bố cục 4 phương án Phần I</label>
                <select value={optionsLayout} onChange={(e) => setOptionsLayout(e.target.value as OptionsLayout)} className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold">
                  <option value="auto">Tự động (1 / 2 / 4 cột theo độ dài)</option>
                  <option value="4-col">Ép 4 cột (1 hàng A B C D)</option>
                  <option value="2-col">Ép 2 cột (2 hàng × 2 cột)</option>
                  <option value="1-col">Ép 1 cột (4 hàng dọc)</option>
                </select>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {[
                  ['Trên', marginTop, setMarginTop],
                  ['Dưới', marginBottom, setMarginBottom],
                  ['Trái', marginLeft, setMarginLeft],
                  ['Phải', marginRight, setMarginRight],
                ].map(([lbl, val, setter]) => (
                  <div key={lbl as string}>
                    <label className="block text-[9.5px] font-bold text-slate-500 text-center">{lbl as string} (mm)</label>
                    <input
                      type="number"
                      min={10}
                      max={40}
                      value={val as number}
                      onChange={(e) => (setter as React.Dispatch<React.SetStateAction<number>>)(Number(e.target.value) || 15)}
                      className="w-full px-1 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-center font-bold text-[11px]"
                    />
                  </div>
                ))}
              </div>

              <label className="flex items-center gap-2 cursor-pointer font-bold text-[11.5px] pt-1">
                <input type="checkbox" checked={monochrome} onChange={(e) => setMonochrome(e.target.checked)} className="accent-slate-800" />
                <span>Chế độ In đen trắng 100% (Photocopy sắc nét)</span>
              </label>
            </div>
          </aside>

          {/* RIGHT PANE: CODE SWITCHER + OPTIONAL MATRIX CUSTOMIZER + LIVE A4 PAPER */}
          <div className="flex-1 flex flex-col overflow-hidden bg-slate-200/90 dark:bg-slate-950">
            {/* Sub-bar: Exam Code Selector & Summary */}
            <div className="no-print px-4 py-2.5 bg-white/95 dark:bg-slate-900/95 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-extrabold text-slate-500 mr-1">Xem mã đề:</span>
                {generated.map((g, idx) => (
                  <button
                    key={g.code}
                    type="button"
                    onClick={() => setActiveCodeIdx(idx)}
                    className={`px-2.5 py-1 rounded-lg font-mono font-extrabold transition ${
                      safeCodeIdx === idx
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-indigo-100'
                    }`}
                  >
                    {g.code}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 text-[11px] font-bold text-slate-500">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                <span>
                  Tổng: {allBaseQuestions.length} câu ({fmtPt(matrixData.totals.pts.total)}đ) • Phông Times New Roman {fontSizePt}pt • Lề {marginTop}/{marginRight}/{marginBottom}/{marginLeft}mm
                </span>
              </div>
            </div>

            {/* Inline Per-Question Matrix & Specification Customizer */}
            {matrixEditorOpen && (
              <div className="no-print px-4 py-3 bg-amber-50 dark:bg-amber-950/35 border-b-2 border-amber-300 dark:border-amber-800 max-h-60 overflow-y-auto space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <strong className="text-amber-900 dark:text-amber-200">
                    ✏️ Tùy Chỉnh Ma Trận &amp; Đặc Tả Từng Câu (Cập nhật trực tiếp vào Bảng Ma trận &amp; Đặc tả phía dưới)
                  </strong>
                  <button
                    type="button"
                    onClick={() => setOverrides({})}
                    className="text-[11px] font-bold text-rose-600 hover:underline"
                  >
                    Khôi phục tự động phân loại KNTT
                  </button>
                </div>
                <div className="space-y-1.5">
                  {allBaseQuestions.map((item) => {
                    const m = getQuestionMeta(item);
                    const partTag = item.part === 'round1' ? `P.I-C${item.num}` : item.part === 'round2' ? `P.II-C${item.num}` : `P.III-C${item.num}`;
                    const updateField = (patch: Partial<QuestionOverride>) => {
                      setOverrides((prev) => ({ ...prev, [item.key]: { ...m, ...patch } }));
                    };
                    return (
                      <div key={item.key} className="grid grid-cols-12 gap-1.5 items-center text-[11px] bg-white dark:bg-slate-900 p-1.5 rounded-xl border border-amber-200 dark:border-amber-800">
                        <span className="col-span-2 font-black text-indigo-700 dark:text-indigo-300 truncate">{partTag}</span>
                        <input
                          value={m.chapter}
                          onChange={(e) => updateField({ chapter: e.target.value })}
                          placeholder="Chương / Chủ đề"
                          className="col-span-3 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                        />
                        <input
                          value={m.lesson}
                          onChange={(e) => updateField({ lesson: e.target.value })}
                          placeholder="Bài học / Nội dung"
                          className="col-span-3 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                        />
                        <select
                          value={m.bucket}
                          onChange={(e) => updateField({ bucket: e.target.value as CognitiveBucket })}
                          className="col-span-2 px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                        >
                          <option value="biet">Biết (NB)</option>
                          <option value="hieu">Hiểu (TH)</option>
                          <option value="vd">Vận dụng</option>
                        </select>
                        <input
                          value={m.outcome}
                          onChange={(e) => updateField({ outcome: e.target.value })}
                          placeholder="Yêu cầu cần đạt"
                          className="col-span-2 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* LIVE A4 PAPER PREVIEW (Uses explicit Times New Roman to guarantee 100% crisp Vietnamese diacritics!) */}
            <div className="flex-1 overflow-y-auto p-3 sm:p-6">
              <div
                ref={previewPaperRef}
                style={{
                  fontFamily: '"Times New Roman", Times, serif',
                  fontSize: `${fontSizePt}pt`,
                  lineHeight,
                  padding: `${marginTop}mm ${marginRight}mm ${marginBottom}mm ${marginLeft}mm`,
                }}
                className={`max-w-[210mm] min-h-[297mm] mx-auto bg-white text-black shadow-2xl space-y-6 ${
                  monochrome ? 'grayscale contrast-110' : ''
                }`}
              >
                {/* ================= PHẦN I: MA TRẬN ĐỀ KIỂM TRA (CHUẨN CV 7991 3 TẦNG) ================= */}
                {incMatrix && matrixData.rows.length > 0 && (
                  <section className="space-y-3">
                    <div className="text-center space-y-0.5">
                      <div className="font-bold uppercase tracking-wide">
                        PHẦN I. MA TRẬN ĐỀ KIỂM TRA ĐỊNH KỲ (THEO CÔNG VĂN 7991/BGDĐT)
                      </div>
                      <div className="italic text-[0.9em]">
                        Môn: {nfc(subjectName)} — Lớp {nfc(gradeLabel)} • Thời gian làm bài: {nfc(durationLabel)}
                      </div>
                    </div>

                    <table className="w-full border-collapse text-[0.78em] leading-snug">
                      <thead>
                        <tr className="bg-slate-100">
                          <th rowSpan={3} className="border border-black px-1 py-1 text-center w-7">TT</th>
                          <th rowSpan={3} className="border border-black px-1.5 py-1 text-center">Chương / Chủ đề</th>
                          <th rowSpan={3} className="border border-black px-1.5 py-1 text-center">Nội dung / Đơn vị kiến thức</th>
                          <th colSpan={9} className="border border-black px-1 py-1 text-center">Mức độ đánh giá</th>
                          <th colSpan={3} className="border border-black px-1 py-1 text-center">Tổng</th>
                          <th rowSpan={3} className="border border-black px-1 py-1 text-center w-14">Tỉ lệ % điểm</th>
                        </tr>
                        <tr className="bg-slate-100">
                          <th colSpan={3} className="border border-black px-1 py-1 text-center">TN nhiều lựa chọn</th>
                          <th colSpan={3} className="border border-black px-1 py-1 text-center">TN Đúng – Sai</th>
                          <th colSpan={3} className="border border-black px-1 py-1 text-center">TN Trả lời ngắn</th>
                          <th rowSpan={2} className="border border-black px-1 py-1 text-center">Biết</th>
                          <th rowSpan={2} className="border border-black px-1 py-1 text-center">Hiểu</th>
                          <th rowSpan={2} className="border border-black px-1 py-1 text-center">VD</th>
                        </tr>
                        <tr className="bg-slate-50">
                          {['Biết', 'Hiểu', 'VD', 'Biết', 'Hiểu', 'VD', 'Biết', 'Hiểu', 'VD'].map((h, i) => (
                            <th key={i} className="border border-black px-1 py-0.5 text-center font-semibold">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {(() => {
                          let rowIndex = 0;
                          const out: React.ReactNode[] = [];
                          matrixData.chapterGroups.forEach((groupRows, chapterName) => {
                            groupRows.forEach((r, gIdx) => {
                              rowIndex++;
                              const sumB = r.r1.biet.length + r.r2.biet.length + r.r3.biet.length;
                              const sumH = r.r1.hieu.length + r.r2.hieu.length + r.r3.hieu.length;
                              const sumV = r.r1.vd.length + r.r2.vd.length + r.r3.vd.length;
                              const rowPts =
                                (r.r1.biet.length + r.r1.hieu.length + r.r1.vd.length) * 0.25 +
                                (r.r2.biet.length + r.r2.hieu.length + r.r2.vd.length) * 1.0 +
                                (r.r3.biet.length + r.r3.hieu.length + r.r3.vd.length) * 0.5;
                              const pct = matrixData.totals.pts.total > 0 ? (rowPts / matrixData.totals.pts.total) * 100 : 0;
                              out.push(
                                <tr key={r.key}>
                                  <td className="border border-black px-1 py-1 text-center">{rowIndex}</td>
                                  {gIdx === 0 && (
                                    <td rowSpan={groupRows.length} className="border border-black px-1.5 py-1 font-bold align-middle">
                                      {chapterName}
                                    </td>
                                  )}
                                  <td className="border border-black px-1.5 py-1">{r.lesson}</td>
                                  <td className="border border-black px-1 py-1 text-center">{r.r1.biet.length || ''}</td>
                                  <td className="border border-black px-1 py-1 text-center">{r.r1.hieu.length || ''}</td>
                                  <td className="border border-black px-1 py-1 text-center">{r.r1.vd.length || ''}</td>
                                  <td className="border border-black px-1 py-1 text-center">{r.r2.biet.length || ''}</td>
                                  <td className="border border-black px-1 py-1 text-center">{r.r2.hieu.length || ''}</td>
                                  <td className="border border-black px-1 py-1 text-center">{r.r2.vd.length || ''}</td>
                                  <td className="border border-black px-1 py-1 text-center">{r.r3.biet.length || ''}</td>
                                  <td className="border border-black px-1 py-1 text-center">{r.r3.hieu.length || ''}</td>
                                  <td className="border border-black px-1 py-1 text-center">{r.r3.vd.length || ''}</td>
                                  <td className="border border-black px-1 py-1 text-center font-bold">{sumB || ''}</td>
                                  <td className="border border-black px-1 py-1 text-center font-bold">{sumH || ''}</td>
                                  <td className="border border-black px-1 py-1 text-center font-bold">{sumV || ''}</td>
                                  <td className="border border-black px-1 py-1 text-center font-bold">{fmtPct(pct)}</td>
                                </tr>
                              );
                            });
                          });
                          return out;
                        })()}

                        {/* 3 Official CV 7991 Footer Rows */}
                        <tr className="bg-slate-50 font-bold">
                          <td colSpan={3} className="border border-black px-2 py-1 text-center">Tổng số câu</td>
                          <td className="border border-black px-1 py-1 text-center">{matrixData.totals.r1.biet}</td>
                          <td className="border border-black px-1 py-1 text-center">{matrixData.totals.r1.hieu}</td>
                          <td className="border border-black px-1 py-1 text-center">{matrixData.totals.r1.vd}</td>
                          <td className="border border-black px-1 py-1 text-center">{matrixData.totals.r2.biet}</td>
                          <td className="border border-black px-1 py-1 text-center">{matrixData.totals.r2.hieu}</td>
                          <td className="border border-black px-1 py-1 text-center">{matrixData.totals.r2.vd}</td>
                          <td className="border border-black px-1 py-1 text-center">{matrixData.totals.r3.biet}</td>
                          <td className="border border-black px-1 py-1 text-center">{matrixData.totals.r3.hieu}</td>
                          <td className="border border-black px-1 py-1 text-center">{matrixData.totals.r3.vd}</td>
                          <td className="border border-black px-1 py-1 text-center">{matrixData.totals.sum.biet}</td>
                          <td className="border border-black px-1 py-1 text-center">{matrixData.totals.sum.hieu}</td>
                          <td className="border border-black px-1 py-1 text-center">{matrixData.totals.sum.vd}</td>
                          <td className="border border-black px-1 py-1 text-center">
                            {matrixData.totals.sum.biet + matrixData.totals.sum.hieu + matrixData.totals.sum.vd}
                          </td>
                        </tr>
                        <tr className="font-bold">
                          <td colSpan={3} className="border border-black px-2 py-1 text-center">Tổng số điểm</td>
                          <td colSpan={3} className="border border-black px-1 py-1 text-center">{fmtPt(matrixData.totals.pts.r1)}</td>
                          <td colSpan={3} className="border border-black px-1 py-1 text-center">{fmtPt(matrixData.totals.pts.r2)}</td>
                          <td colSpan={3} className="border border-black px-1 py-1 text-center">{fmtPt(matrixData.totals.pts.r3)}</td>
                          <td className="border border-black px-1 py-1 text-center">{fmtPt(matrixData.totals.pts.biet)}</td>
                          <td className="border border-black px-1 py-1 text-center">{fmtPt(matrixData.totals.pts.hieu)}</td>
                          <td className="border border-black px-1 py-1 text-center">{fmtPt(matrixData.totals.pts.vd)}</td>
                          <td className="border border-black px-1 py-1 text-center">{fmtPt(matrixData.totals.pts.total)}</td>
                        </tr>
                        <tr className="bg-slate-100 font-bold">
                          <td colSpan={3} className="border border-black px-2 py-1 text-center">Tỉ lệ %</td>
                          <td colSpan={3} className="border border-black px-1 py-1 text-center">
                            {fmtPct((matrixData.totals.pts.r1 / (matrixData.totals.pts.total || 1)) * 100)}
                          </td>
                          <td colSpan={3} className="border border-black px-1 py-1 text-center">
                            {fmtPct((matrixData.totals.pts.r2 / (matrixData.totals.pts.total || 1)) * 100)}
                          </td>
                          <td colSpan={3} className="border border-black px-1 py-1 text-center">
                            {fmtPct((matrixData.totals.pts.r3 / (matrixData.totals.pts.total || 1)) * 100)}
                          </td>
                          <td className="border border-black px-1 py-1 text-center">
                            {fmtPct((matrixData.totals.pts.biet / (matrixData.totals.pts.total || 1)) * 100)}
                          </td>
                          <td className="border border-black px-1 py-1 text-center">
                            {fmtPct((matrixData.totals.pts.hieu / (matrixData.totals.pts.total || 1)) * 100)}
                          </td>
                          <td className="border border-black px-1 py-1 text-center">
                            {fmtPct((matrixData.totals.pts.vd / (matrixData.totals.pts.total || 1)) * 100)}
                          </td>
                          <td className="border border-black px-1 py-1 text-center">100%</td>
                        </tr>
                      </tbody>
                    </table>
                  </section>
                )}

                {/* ================= PHẦN II: BẢN ĐẶC TẢ ĐỀ KIỂM TRA (PHỤ LỤC 2 CV 7991) ================= */}
                {incSpec && matrixData.rows.length > 0 && (
                  <section className={`space-y-3 ${incMatrix && breakAfterMatrix ? 'cv-page-break pt-4 border-t border-dashed border-slate-300' : ''}`}>
                    <div className="text-center font-bold uppercase tracking-wide">
                      PHẦN II. BẢN ĐẶC TẢ ĐỀ KIỂM TRA ĐỊNH KỲ (THEO CÔNG VĂN 7991/BGDĐT)
                    </div>
                    <table className="w-full border-collapse text-[0.78em] leading-snug">
                      <thead>
                        <tr className="bg-slate-100">
                          <th className="border border-black px-1 py-1 text-center w-7">TT</th>
                          <th className="border border-black px-1.5 py-1 text-center w-[18%]">Chương / Chủ đề</th>
                          <th className="border border-black px-1.5 py-1 text-center w-[18%]">Nội dung / Đơn vị kiến thức</th>
                          <th className="border border-black px-2 py-1 text-center">Yêu cầu cần đạt</th>
                          <th className="border border-black px-1.5 py-1 text-center w-[12%]">TN nhiều LC</th>
                          <th className="border border-black px-1.5 py-1 text-center w-[10%]">Đúng – Sai</th>
                          <th className="border border-black px-1.5 py-1 text-center w-[10%]">Trả lời ngắn</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(() => {
                          let rowIndex = 0;
                          const out: React.ReactNode[] = [];
                          matrixData.chapterGroups.forEach((groupRows, chapterName) => {
                            groupRows.forEach((r, gIdx) => {
                              rowIndex++;
                              out.push(
                                <tr key={r.key}>
                                  <td className="border border-black px-1 py-1 text-center">{rowIndex}</td>
                                  {gIdx === 0 && (
                                    <td rowSpan={groupRows.length} className="border border-black px-1.5 py-1 font-bold align-middle">
                                      {chapterName}
                                    </td>
                                  )}
                                  <td className="border border-black px-1.5 py-1">{r.lesson}</td>
                                  <td className="border border-black px-2 py-1 space-y-0.5">
                                    {r.outcomes.biet.size > 0 && (
                                      <div>
                                        <strong>* Biết:</strong> {Array.from(r.outcomes.biet).join('; ')}.
                                      </div>
                                    )}
                                    {r.outcomes.hieu.size > 0 && (
                                      <div>
                                        <strong>* Hiểu:</strong> {Array.from(r.outcomes.hieu).join('; ')}.
                                      </div>
                                    )}
                                    {r.outcomes.vd.size > 0 && (
                                      <div>
                                        <strong>* Vận dụng:</strong> {Array.from(r.outcomes.vd).join('; ')}.
                                      </div>
                                    )}
                                  </td>
                                  <td className="border border-black px-1 py-1 text-center font-semibold">
                                    {[...r.r1.biet, ...r.r1.hieu, ...r.r1.vd].join(', ')}
                                  </td>
                                  <td className="border border-black px-1 py-1 text-center font-semibold">
                                    {[...r.r2.biet, ...r.r2.hieu, ...r.r2.vd].join(', ')}
                                  </td>
                                  <td className="border border-black px-1 py-1 text-center font-semibold">
                                    {[...r.r3.biet, ...r.r3.hieu, ...r.r3.vd].join(', ')}
                                  </td>
                                </tr>
                              );
                            });
                          });
                          return out;
                        })()}
                      </tbody>
                    </table>
                  </section>
                )}

                {/* ================= PHẦN III: ĐỀ THI CHÍNH THỨC (CHUẨN NGHỊ ĐỊNH 30/2020/NĐ-CP) ================= */}
                {incExam && (
                  <section className={`space-y-4 ${(incMatrix || incSpec) && breakAfterSpec ? 'cv-page-break pt-4 border-t border-dashed border-slate-300' : ''}`}>
                    {/* Official 2-column MoET Header */}
                    <div className="flex justify-between items-start gap-4 text-center pb-2">
                      <div className="w-[45%] space-y-0.5">
                        <div className="text-[0.92em] uppercase">{nfc(orgName)}</div>
                        <div className="font-bold uppercase text-[0.95em]">{nfc(schoolName)}</div>
                        <div className="w-24 mx-auto border-b border-black my-1" />
                        <div className="font-bold text-[0.88em]">ĐỀ CHÍNH THỨC</div>
                      </div>
                      <div className="w-[55%] space-y-0.5">
                        <div className="font-bold uppercase text-[0.98em]">{nfc(examHeading)}</div>
                        <div className="font-bold text-[0.92em]">
                          Môn: {nfc(subjectName)} — Lớp {nfc(gradeLabel)}
                        </div>
                        <div className="italic text-[0.86em]">
                          Thời gian làm bài: {nfc(durationLabel)}, không kể thời gian phát đề
                        </div>
                        <div className="italic text-[0.82em]">Ngày kiểm tra: {nfc(examDate)}</div>
                      </div>
                    </div>

                    {/* Student Name / SBD & Code Box */}
                    <div className="flex items-center justify-between gap-3 border-y border-black py-1.5 text-[0.92em]">
                      <div className="flex-1">
                        Họ và tên thí sinh: ......................................................... Số báo danh: .......................
                      </div>
                      <div className="border-2 border-black px-3 py-0.5 font-bold whitespace-nowrap">
                        Mã đề thi: {previewCode}
                      </div>
                    </div>

                    {/* PART I */}
                    {previewExam.round1.length > 0 && (
                      <div className={qGapClass}>
                        <div className="text-[0.95em]">
                          <strong>PHẦN I. Câu trắc nghiệm nhiều phương án lựa chọn.</strong>{' '}
                          <span className="italic">
                            Thí sinh trả lời từ câu 1 đến câu {previewExam.round1.length}. Mỗi câu hỏi thí sinh chỉ chọn một phương án.
                          </span>
                        </div>
                        {previewExam.round1.map((q, i) => {
                          const ci = resolveCorrectOptionIndex(q);
                          const colCls = computeAutoOptionCols(q.options || [], optionsLayout);
                          return (
                            <div key={`${q.id}_${i}`} className="cv-avoid-break space-y-1.5" style={{ textAlign }}>
                              <div>
                                <strong>Câu {i + 1}.</strong> <MathContent content={nfc(q.text)} inline />
                              </div>
                              {q.image && <QuestionImageView image={q.image} />}
                              {q.plot && <InteractivePlotView config={q.plot} />}
                              {q.solid && <InteractiveSolidView config={q.solid} />}
                              <div className={`grid ${colCls} gap-x-4 gap-y-1 pl-3`}>
                                {(q.options || []).map((o, oi) => (
                                  <div
                                    key={oi}
                                    className={incAnswers && !breakAfterExam && oi === ci ? 'font-bold underline' : ''}
                                  >
                                    <strong>{['A', 'B', 'C', 'D'][oi]}.</strong>{' '}
                                    <MathContent content={nfc(stripOptionPrefix(o))} inline />
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* PART II */}
                    {previewExam.round2.length > 0 && (
                      <div className={qGapClass}>
                        <div className="text-[0.95em]">
                          <strong>PHẦN II. Câu trắc nghiệm đúng sai.</strong>{' '}
                          <span className="italic">
                            Thí sinh trả lời từ câu 1 đến câu {previewExam.round2.length}. Trong mỗi ý a), b), c), d) ở mỗi câu, thí sinh chọn đúng hoặc sai.
                          </span>
                        </div>
                        {previewExam.round2.map((q, i) => (
                          <div key={`${q.id}_${i}`} className="cv-avoid-break space-y-1.5" style={{ textAlign }}>
                            <div>
                              <strong>Câu {i + 1}.</strong> <MathContent content={nfc(q.text)} inline />
                            </div>
                            {q.image && <QuestionImageView image={q.image} />}
                            {q.plot && <InteractivePlotView config={q.plot} />}
                            {q.solid && <InteractiveSolidView config={q.solid} />}
                            <div className="pl-4 space-y-1">
                              {(q.statements || []).map((s, si) => (
                                <div key={si}>
                                  <strong>{['a', 'b', 'c', 'd'][si]})</strong> <MathContent content={nfc(s.text)} inline />
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* PART III */}
                    {previewExam.round3.length > 0 && (
                      <div className={qGapClass}>
                        <div className="text-[0.95em]">
                          <strong>PHẦN III. Câu trắc nghiệm trả lời ngắn.</strong>{' '}
                          <span className="italic">
                            Thí sinh trả lời từ câu 1 đến câu {previewExam.round3.length}.
                          </span>
                        </div>
                        {previewExam.round3.map((q, i) => (
                          <div key={`${q.id}_${i}`} className="cv-avoid-break space-y-1.5" style={{ textAlign }}>
                            <div>
                              <strong>Câu {i + 1}.</strong> <MathContent content={nfc(q.text)} inline />
                            </div>
                            {q.image && <QuestionImageView image={q.image} />}
                            {q.plot && <InteractivePlotView config={q.plot} />}
                            {q.solid && <InteractiveSolidView config={q.solid} />}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* PART IV (ESSAY) */}
                    {(previewExam.round4 || []).length > 0 && (
                      <div className={qGapClass}>
                        <div className="text-[0.95em]">
                          <strong>PHẦN IV. Tự luận.</strong>{' '}
                          <span className="italic">
                            Thí sinh trình bày lời giải chi tiết từ câu 1 đến câu {(previewExam.round4 || []).length}.
                          </span>
                        </div>
                        {(previewExam.round4 || []).map((q, i) => (
                          <div key={`${q.id}_${i}`} className="cv-avoid-break space-y-1.5" style={{ textAlign }}>
                            <div>
                              <strong>Câu {i + 1} ({q.maxScore ?? 1} điểm).</strong>{' '}
                              <MathContent content={nfc(q.text)} inline />
                            </div>
                            {q.image && <QuestionImageView image={q.image} />}
                            {q.plot && <InteractivePlotView config={q.plot} />}
                            {q.solid && <InteractiveSolidView config={q.solid} />}
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="text-center font-bold pt-2 tracking-wider">————— HẾT —————</div>
                    <div className="text-center italic text-[0.82em]">
                      (Thí sinh không được sử dụng tài liệu. Giám thị không giải thích gì thêm.)
                    </div>
                  </section>
                )}

                {/* ================= PHẦN IV: BẢNG MA TRẬN ĐÁP ÁN ĐA MÃ & HƯỚNG DẪN CHẤM ================= */}
                {incAnswers && (
                  <section className={`space-y-4 ${incExam && breakAfterExam ? 'cv-page-break pt-4 border-t border-dashed border-slate-300' : ''}`}>
                    <div className="text-center space-y-0.5">
                      <div className="font-bold uppercase tracking-wide">
                        PHẦN IV. ĐÁP ÁN &amp; HƯỚNG DẪN CHẤM ({generated.length} MÃ ĐỀ)
                      </div>
                      <div className="italic text-[0.84em]">
                        Thang điểm chuẩn GDPT 2018: Phần I = 0,25đ/câu • Phần II (lũy tiến): 1 ý = 0,10đ | 2 ý = 0,25đ | 3 ý = 0,50đ | 4 ý = 1,00đ • Phần III = 0,50đ/câu.
                      </div>
                    </div>

                    {/* Multi-Code Answer Matrix Table */}
                    {incAnswerMatrix && (
                      <table className="w-full border-collapse text-[0.82em]">
                        <thead>
                          <tr className="bg-slate-100">
                            <th className="border border-black px-2 py-1 text-center w-28">Phần / Câu</th>
                            {generated.map((g) => (
                              <th key={g.code} className="border border-black px-2 py-1 text-center">
                                Mã {g.code}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {(exam.round1 || []).map((_, idx) => (
                            <tr key={`ar1_${idx}`}>
                              <td className="border border-black px-2 py-0.5 text-center font-bold">P.I – Câu {idx + 1}</td>
                              {generated.map((g) => {
                                const q = g.exam.round1[idx];
                                const ci = q ? resolveCorrectOptionIndex(q) : -1;
                                return (
                                  <td key={g.code} className="border border-black px-2 py-0.5 text-center font-bold">
                                    {ci >= 0 ? ['A', 'B', 'C', 'D'][ci] : '—'}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                          {(exam.round2 || []).map((_, idx) => (
                            <tr key={`ar2_${idx}`} className="bg-slate-50/70">
                              <td className="border border-black px-2 py-0.5 text-center font-bold">P.II – Câu {idx + 1}</td>
                              {generated.map((g) => {
                                const q = g.exam.round2[idx];
                                const str = (q?.statements || [])
                                  .map((s, si) => `${['a', 'b', 'c', 'd'][si]}:${s.isTrue ? 'Đ' : 'S'}`)
                                  .join(' ');
                                return (
                                  <td key={g.code} className="border border-black px-2 py-0.5 text-center text-[0.9em]">
                                    {str}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                          {(exam.round3 || []).map((_, idx) => (
                            <tr key={`ar3_${idx}`}>
                              <td className="border border-black px-2 py-0.5 text-center font-bold">P.III – Câu {idx + 1}</td>
                              {generated.map((g) => (
                                <td key={g.code} className="border border-black px-2 py-0.5 text-center font-bold">
                                  {nfc(String(g.exam.round3[idx]?.answer ?? ''))}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}

                    {/* Detailed Solutions for Active Preview Code */}
                    {incSolutions && (
                      <div className={`space-y-2.5 ${breakBeforeSolutions ? 'cv-page-break pt-3' : ''}`}>
                        <div className="font-bold uppercase text-[0.95em] border-b border-black pb-1">
                          HƯỚNG DẪN CHẤM CHI TIẾT — MÃ ĐỀ {previewCode}
                        </div>
                        {previewExam.round1.map((q, i) => {
                          const ci = resolveCorrectOptionIndex(q);
                          return (
                            <div key={`sr1_${i}`} className="cv-avoid-break text-[0.92em]" style={{ textAlign }}>
                              <strong>
                                Phần I – Câu {i + 1} (Chọn {ci >= 0 ? ['A', 'B', 'C', 'D'][ci] : '?'} • {bucketLabel(toBucket(q.level))}):
                              </strong>{' '}
                              <MathContent content={nfc(q.explanation || 'Áp dụng công thức và tính chất chuẩn SGK KNTT.')} inline />
                            </div>
                          );
                        })}
                        {previewExam.round2.map((q, i) => (
                          <div key={`sr2_${i}`} className="cv-avoid-break text-[0.92em]" style={{ textAlign }}>
                            <strong>
                              Phần II – Câu {i + 1} (
                              {(q.statements || []).map((s, si) => `${['a', 'b', 'c', 'd'][si]}-${s.isTrue ? 'Đ' : 'S'}`).join(', ')}):
                            </strong>{' '}
                            <MathContent content={nfc(q.explanation || 'Đối chiếu từng mệnh đề theo lý thuyết SGK.')} inline />
                          </div>
                        ))}
                        {previewExam.round3.map((q, i) => (
                          <div key={`sr3_${i}`} className="cv-avoid-break text-[0.92em]" style={{ textAlign }}>
                            <strong>
                              Phần III – Câu {i + 1} (Đáp số: {nfc(String(q.answer ?? ''))}):
                            </strong>{' '}
                            <MathContent content={nfc(q.explanation || 'Tính toán và làm tròn theo yêu cầu đề bài.')} inline />
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
