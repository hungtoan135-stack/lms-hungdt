import React, { useMemo, useState } from 'react';
import {
  Shuffle,
  Printer,
  FileArchive,
  FileSpreadsheet,
  Copy,
  Columns2,
  AlignJustify,
  RefreshCw,
  FileCode,
  BookmarkCheck,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { MathContent } from '@/components/MathContent';
import {
  buildFullExTestDocument,
  exportExTestZipBundle,
} from '@core/ex-test-codec';
import {
  exportExamToTypst,
  generateDeterministicExamVariants,
  recordExamRelease,
} from '@core/extest-advanced';
import { resolveCorrectOptionIndex } from '@core/grading-engine';
import { stripOptionPrefix } from '@math/math-renderer';
import { useWorkspaceStore } from '@/stores/workspace-store';
import type { TBSExamPackage } from '@core/types';

interface LaTeXMixerPrintTabProps {
  exam: TBSExamPackage;
}

export const LaTeXMixerPrintTab: React.FC<LaTeXMixerPrintTabProps> = ({ exam }) => {
  const { toast } = useWorkspaceStore();

  // MoET Header Config
  const [orgName, setOrgName] = useState('SỞ GD&ĐT TP HỒ CHÍ MINH');
  const [schoolName, setSchoolName] = useState('TRƯỜNG TH-THCS-THPT THANH BÌNH');
  const [examTitle, setExamTitle] = useState(exam.meta.title || 'ĐỀ KIỂM TRA ĐỊNH KỲ MÔN TOÁN');
  const [timeLimit, setTimeLimit] = useState(exam.meta.timeLimit || 90);

  // Shuffler Options
  const [numCodes, setNumCodes] = useState(4);
  const [startCode, setStartCode] = useState(101);
  const [shuffleQuestions, setShuffleQuestions] = useState(true);
  const [keepLevelOrder, setKeepLevelOrder] = useState(true);
  const [shuffleOptions, setShuffleOptions] = useState(true);
  const [shuffleTFStatements, setShuffleTFStatements] = useState(false);
  const [includeSolutions, setIncludeSolutions] = useState(false);
  const [twoColumns, setTwoColumns] = useState(false);
  const [monochrome, setMonochrome] = useState(true);
  const [seedNum, setSeedNum] = useState<number>(2026);
  const [activeCodeIdx, setActiveCodeIdx] = useState(0);
  const [recordingRelease, setRecordingRelease] = useState(false);

  const examWithMeta: TBSExamPackage = useMemo(
    () => ({
      ...exam,
      meta: { ...exam.meta, title: examTitle, timeLimit },
    }),
    [exam, examTitle, timeLimit]
  );

  const generatedCodes = useMemo(() => {
    const codes = Array.from({ length: Math.max(1, numCodes) }, (_, i) => String(startCode + i));
    return generateDeterministicExamVariants(examWithMeta, {
      seed: seedNum,
      examCodes: codes,
      shuffleQuestions,
      keepLevelOrder,
      shuffleMcqOptions: shuffleOptions,
      shuffleTfStatements: shuffleTFStatements,
    });
  }, [examWithMeta, numCodes, startCode, shuffleQuestions, keepLevelOrder, shuffleOptions, shuffleTFStatements, seedNum]);

  const activeEntry = generatedCodes[Math.min(activeCodeIdx, Math.max(0, generatedCodes.length - 1))];
  const previewExam = activeEntry?.exam || examWithMeta;
  const previewCode = activeEntry?.code || String(startCode);

  const handleExportZip = async () => {
    const blob = await exportExTestZipBundle(examWithMeta, {
      numCodes,
      startCode,
      includeSolutions,
      orgName,
      schoolName,
      preGenerated: generatedCodes,
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `LaTeX_ex_test_${numCodes}MaDe_${startCode}.zip`;
    a.click();
    URL.revokeObjectURL(url);
    toast(`📦 Đã xuất gói ZIP gồm ${numCodes} mã đề .tex + ex_test.sty + BANG_DAP_AN.txt!`, 'success');
  };

  const handleExportAnswerExcel = () => {
    const wb = XLSX.utils.book_new();
    const r1Len = previewExam.round1.length;
    const r2Len = previewExam.round2.length;
    const r3Len = previewExam.round3.length;

    const rows: Array<Record<string, string | number>> = [];
    for (let i = 0; i < r1Len; i++) {
      const row: Record<string, string | number> = { Phan: 'Phần I (TN)', Cau: `Câu ${i + 1}` };
      generatedCodes.forEach((g) => {
        const ci = resolveCorrectOptionIndex(g.exam.round1[i]);
        row[`Mã ${g.code}`] = ci >= 0 ? ['A', 'B', 'C', 'D'][ci] : '?';
      });
      rows.push(row);
    }
    for (let i = 0; i < r2Len; i++) {
      const row: Record<string, string | number> = { Phan: 'Phần II (Đ/S)', Cau: `Câu ${i + 1}` };
      generatedCodes.forEach((g) => {
        row[`Mã ${g.code}`] = (g.exam.round2[i]?.statements || []).map((s) => (s.isTrue ? 'Đ' : 'S')).join('');
      });
      rows.push(row);
    }
    for (let i = 0; i < r3Len; i++) {
      const row: Record<string, string | number> = { Phan: 'Phần III (TLN)', Cau: `Câu ${i + 1}` };
      generatedCodes.forEach((g) => {
        row[`Mã ${g.code}`] = g.exam.round3[i]?.answer || '';
      });
      rows.push(row);
    }
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, 'BangDapAn');
    XLSX.writeFile(wb, `BangDapAn_${numCodes}MaDe_${startCode}.xlsx`);
    toast(`📊 Đã xuất Bảng đáp án Excel cho ${numCodes} mã đề!`, 'success');
  };

  const handlePrintA4 = () => {
    const paperEl = document.getElementById('tbs-latex-a4-paper');
    if (!paperEl) {
      window.print();
      return;
    }
    const w = window.open('', '_blank', 'width=980,height=850');
    if (!w) {
      window.print();
      return;
    }
    const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
      .map((el) => el.outerHTML)
      .join('\n');
    w.document.write(`<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Mã đề ${previewCode} — ${examTitle}</title>${styles}<style>@page{size:A4 portrait;margin:14mm 14mm 14mm 18mm;}body{background:#fff!important;color:#000!important;font-family:"Times New Roman",serif;}${monochrome ? '*{color:#000!important;border-color:#000!important;}' : ''}</style></head><body><div style="max-width:800px;margin:0 auto;">${paperEl.innerHTML}</div><script>setTimeout(()=>window.print(),450);</script></body></html>`);
    w.document.close();
  };

  return (
    <div className="space-y-4">
      {/* Mixer & MoET Header Configuration */}
      <div className="tbs-glass rounded-2xl p-4 sm:p-5 space-y-4 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div>
            <label className="font-bold block mb-1">Cơ quan chủ quản (Sở / Phòng GD)</label>
            <input
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
            />
          </div>
          <div>
            <label className="font-bold block mb-1">Tên Trường</label>
            <input
              value={schoolName}
              onChange={(e) => setSchoolName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
            />
          </div>
          <div>
            <label className="font-bold block mb-1">Tên Kỳ thi / Bài kiểm tra</label>
            <input
              value={examTitle}
              onChange={(e) => setExamTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
            />
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            <div>
              <label className="font-bold block mb-1">Phút</label>
              <input
                type="number"
                min={10}
                max={180}
                value={timeLimit}
                onChange={(e) => setTimeLimit(Number(e.target.value))}
                className="w-full px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-center font-mono font-bold"
              />
            </div>
            <div>
              <label className="font-bold block mb-1">Số mã</label>
              <input
                type="number"
                min={1}
                max={12}
                value={numCodes}
                onChange={(e) => {
                  setNumCodes(Math.max(1, Math.min(12, Number(e.target.value))));
                  setActiveCodeIdx(0);
                }}
                className="w-full px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-center font-mono font-bold"
              />
            </div>
            <div>
              <label className="font-bold block mb-1">Mã đầu</label>
              <input
                type="number"
                value={startCode}
                onChange={(e) => setStartCode(Number(e.target.value))}
                className="w-full px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-center font-mono font-bold"
              />
            </div>
          </div>
        </div>

        {/* Toggle switches */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200/80 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer">
              <input type="checkbox" checked={shuffleQuestions} onChange={(e) => setShuffleQuestions(e.target.checked)} />
              Đảo câu hỏi
            </label>
            <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer text-indigo-700 dark:text-indigo-300">
              <input type="checkbox" checked={keepLevelOrder} onChange={(e) => setKeepLevelOrder(e.target.checked)} />
              Giữ tầng mức độ (NB→TH→VD→VDC)
            </label>
            <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer">
              <input type="checkbox" checked={shuffleOptions} onChange={(e) => setShuffleOptions(e.target.checked)} />
              Đảo A/B/C/D
            </label>
            <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer">
              <input type="checkbox" checked={shuffleTFStatements} onChange={(e) => setShuffleTFStatements(e.target.checked)} />
              Đảo ý Đ/S
            </label>
            <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer">
              <input type="checkbox" checked={includeSolutions} onChange={(e) => setIncludeSolutions(e.target.checked)} />
              Kèm lời giải
            </label>
            <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer">
              <input type="checkbox" checked={monochrome} onChange={(e) => setMonochrome(e.target.checked)} />
              In đen trắng
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold" title="Seed Mulberry32 — cùng Seed luôn tạo lại y hệt bộ mã đề">
              <span className="text-[11px] text-slate-500">Seed:</span>
              <input
                type="number"
                value={seedNum}
                onChange={(e) => setSeedNum(Number(e.target.value) || 1)}
                className="w-16 bg-transparent font-mono font-black outline-none text-indigo-600 dark:text-indigo-300"
              />
            </label>
            <button
              type="button"
              onClick={() => setTwoColumns((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
            >
              {twoColumns ? <Columns2 className="w-3.5 h-3.5 text-indigo-600" /> : <AlignJustify className="w-3.5 h-3.5" />}
              {twoColumns ? 'Bố cục 2 cột A4' : 'Bố cục 1 cột'}
            </button>
            <button
              type="button"
              onClick={() => {
                const nextSeed = Math.floor(1000 + Math.random() * 90000);
                setSeedNum(nextSeed);
                toast(`🔀 Đã trộn lại bộ mã đề mới với Seed Mulberry32 #${nextSeed}!`, 'info');
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200 font-extrabold"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Đổi Seed trộn
            </button>
          </div>
        </div>

        {/* Code Selector Pills + 4 Export Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/80 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-extrabold text-slate-500 flex items-center gap-1 mr-1">
              <Shuffle className="w-3.5 h-3.5 text-indigo-600" /> Xem mã đề:
            </span>
            {generatedCodes.map((g, idx) => (
              <button
                key={g.code}
                type="button"
                onClick={() => setActiveCodeIdx(idx)}
                className={`px-3 py-1 rounded-xl font-mono font-black transition ${
                  idx === activeCodeIdx
                    ? 'bg-indigo-600 text-white shadow'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-indigo-100'
                }`}
              >
                {g.code}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                const typ = exportExamToTypst(previewExam, {
                  department: orgName,
                  school: schoolName,
                  examCode: previewCode,
                  includeSolutions,
                  highlightCorrect: includeSolutions,
                  twoColumns,
                });
                const blob = new Blob([typ], { type: 'text/plain;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `DeThi_Ma${previewCode}_Seed${seedNum}.typ`;
                a.click();
                URL.revokeObjectURL(url);
                toast(`📄 Đã xuất tệp Typst (.typ) Mã đề ${previewCode} (đã sửa lỗi \\displaystyle)!`, 'success');
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-bold"
            >
              <FileCode className="w-3.5 h-3.5" /> Xuất Typst (.typ)
            </button>
            <button
              type="button"
              disabled={recordingRelease}
              onClick={async () => {
                setRecordingRelease(true);
                try {
                  await recordExamRelease(
                    examWithMeta,
                    generatedCodes.map((g) => g.code),
                    seedNum
                  );
                  toast(`📌 Đã ghi nhận đợt phát hành (Seed #${seedNum}, ${generatedCodes.length} mã đề) & tăng usedCount câu hỏi!`, 'success');
                } catch {
                  toast('Lỗi lưu lịch sử phát hành đề.', 'error');
                } finally {
                  setRecordingRelease(false);
                }
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold disabled:opacity-50"
            >
              <BookmarkCheck className="w-3.5 h-3.5" /> Chốt phát hành (usedCount)
            </button>
            <button
              type="button"
              onClick={() => {
                const tex = buildFullExTestDocument(previewExam, { examCode: previewCode, includeSolutions, orgName, schoolName });
                navigator.clipboard.writeText(tex).then(() => toast(`📋 Đã copy mã nguồn .tex của Mã đề ${previewCode}!`, 'success'));
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
            >
              <Copy className="w-3.5 h-3.5" /> Copy .tex ({previewCode})
            </button>
            <button
              type="button"
              onClick={handleExportAnswerExcel}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 font-extrabold"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" /> Đáp án Excel
            </button>
            <button
              type="button"
              onClick={handlePrintA4}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold"
            >
              <Printer className="w-3.5 h-3.5" /> In Web / PDF A4
            </button>
            <button
              type="button"
              onClick={handleExportZip}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl tbs-btn-emerald font-extrabold"
            >
              <FileArchive className="w-3.5 h-3.5" /> Xuất ZIP ({numCodes} mã .tex)
            </button>
          </div>
        </div>
      </div>

      {/* Live A4 Exam Paper Preview */}
      <div
        id="tbs-latex-a4-paper"
        className={`rounded-2xl bg-white text-slate-900 border-2 border-slate-200 shadow-xl p-6 sm:p-10 max-w-4xl mx-auto space-y-6 ${
          monochrome ? 'print-monochrome' : ''
        }`}
        style={{ fontFamily: '"Times New Roman", Georgia, serif' }}
      >
        {/* Standard Vietnamese MoET Header */}
        <div className="grid grid-cols-12 gap-4 items-start border-b-2 border-slate-900 pb-4 text-center">
          <div className="col-span-5 space-y-0.5">
            <div className="text-xs font-bold uppercase">{orgName}</div>
            <div className="text-xs font-black uppercase">{schoolName}</div>
            <div className="text-[11px] italic pt-1">(Đề thi có {previewExam.round1.length + previewExam.round2.length + previewExam.round3.length} câu hỏi)</div>
          </div>
          <div className="col-span-7 space-y-1">
            <div className="text-sm font-black uppercase">{examTitle}</div>
            <div className="text-xs font-bold">Môn: TOÁN — Lớp {previewExam.meta.grade || '12'}</div>
            <div className="text-xs italic">Thời gian làm bài: {timeLimit} phút, không kể thời gian phát đề</div>
            <div className="pt-1">
              <span className="inline-block px-3 py-0.5 border-2 border-slate-900 font-black text-xs">
                MÃ ĐỀ THI: {previewCode}
              </span>
            </div>
          </div>
        </div>

        {/* Questions Body (1-column or 2-column A4) */}
        <div className={twoColumns ? 'md:columns-2 md:gap-8 space-y-4 text-[13px]' : 'space-y-4 text-sm'}>
          {previewExam.round1.length > 0 && (
            <div className="space-y-3">
              <div className="font-black uppercase text-xs sm:text-sm">
                PHẦN I. Câu trắc nghiệm nhiều phương án lựa chọn ({previewExam.round1.length} câu).
              </div>
              {previewExam.round1.map((q, idx) => {
                const ci = resolveCorrectOptionIndex(q);
                return (
                  <div key={q.id} className="break-inside-avoid space-y-1.5">
                    <div>
                      <strong>Câu {idx + 1}. </strong>
                      <MathContent content={q.text} inline />
                    </div>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1 pl-3">
                      {(q.options || []).map((opt, oi) => (
                        <div key={oi} className={includeSolutions && oi === ci ? 'font-bold underline' : ''}>
                          <strong>{['A', 'B', 'C', 'D'][oi]}. </strong>
                          <MathContent content={stripOptionPrefix(opt)} inline />
                        </div>
                      ))}
                    </div>
                    {includeSolutions && q.explanation && (
                      <div className="pl-3 pt-1 text-xs italic text-slate-700 border-l-2 border-slate-400">
                        <strong>Lời giải: </strong>
                        <MathContent content={q.explanation} inline />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {previewExam.round2.length > 0 && (
            <div className="space-y-3 pt-3">
              <div className="font-black uppercase text-xs sm:text-sm">
                PHẦN II. Câu trắc nghiệm đúng sai ({previewExam.round2.length} câu).
              </div>
              {previewExam.round2.map((q, idx) => (
                <div key={q.id} className="break-inside-avoid space-y-1.5">
                  <div>
                    <strong>Câu {idx + 1}. </strong>
                    <MathContent content={q.text} inline />
                  </div>
                  <div className="space-y-1 pl-4">
                    {(q.statements || []).map((st, si) => (
                      <div key={si}>
                        <strong>{['a', 'b', 'c', 'd'][si]}) </strong>
                        <MathContent content={st.text} inline />
                        {includeSolutions && (
                          <strong className="ml-2">[{st.isTrue ? 'ĐÚNG' : 'SAI'}]</strong>
                        )}
                      </div>
                    ))}
                  </div>
                  {includeSolutions && q.explanation && (
                    <div className="pl-3 pt-1 text-xs italic text-slate-700 border-l-2 border-slate-400">
                      <strong>Lời giải: </strong>
                      <MathContent content={q.explanation} inline />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {previewExam.round3.length > 0 && (
            <div className="space-y-3 pt-3">
              <div className="font-black uppercase text-xs sm:text-sm">
                PHẦN III. Câu trắc nghiệm trả lời ngắn ({previewExam.round3.length} câu).
              </div>
              {previewExam.round3.map((q, idx) => (
                <div key={q.id} className="break-inside-avoid space-y-1">
                  <div>
                    <strong>Câu {idx + 1}. </strong>
                    <MathContent content={q.text} inline />
                  </div>
                  {includeSolutions && (
                    <div className="pl-3 text-xs italic text-slate-700 border-l-2 border-slate-400">
                      <strong>Đáp số: {q.answer}</strong>
                      {q.explanation && (
                        <>
                          {' — '}
                          <MathContent content={q.explanation} inline />
                        </>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Multi-Code Answer Key Matrix Summary */}
        <div className="pt-4 border-t-2 border-slate-900 space-y-2 break-before-page">
          <div className="text-center font-black uppercase text-xs">
            BẢNG ĐÁP ÁN TỔNG HỢP ({numCodes} MÃ ĐỀ)
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse border border-slate-800 text-center">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-800 py-1 px-2">Mã đề</th>
                  <th className="border border-slate-800 py-1 px-2">Phần I (TN)</th>
                  <th className="border border-slate-800 py-1 px-2">Phần II (Đ/S)</th>
                  <th className="border border-slate-800 py-1 px-2">Phần III (TLN)</th>
                </tr>
              </thead>
              <tbody>
                {generatedCodes.map((g) => (
                  <tr key={g.code}>
                    <td className="border border-slate-800 py-1 px-2 font-black font-mono">{g.code}</td>
                    <td className="border border-slate-800 py-1 px-2 font-mono text-left">
                      {g.exam.round1
                        .map((q, i) => `${i + 1}${['A', 'B', 'C', 'D'][resolveCorrectOptionIndex(q)] || '?'}`)
                        .join(' ') || '—'}
                    </td>
                    <td className="border border-slate-800 py-1 px-2 font-mono">
                      {g.exam.round2
                        .map((q, i) => `C${i + 1}:${(q.statements || []).map((s) => (s.isTrue ? 'Đ' : 'S')).join('')}`)
                        .join(' | ') || '—'}
                    </td>
                    <td className="border border-slate-800 py-1 px-2 font-mono">
                      {g.exam.round3.map((q, i) => `C${i + 1}:${q.answer || ''}`).join(' | ') || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
