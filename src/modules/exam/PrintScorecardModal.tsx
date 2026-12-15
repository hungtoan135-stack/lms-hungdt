import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Printer, X, Check, RotateCcw } from 'lucide-react';
import { computeExamMaxScore, numberToVietnameseScore } from '@core/grading-engine';
import type { SubmissionRecord, TBSExamPackage } from '@core/types';

interface PrintScorecardModalProps {
  submission: SubmissionRecord;
  exam: TBSExamPackage;
  onClose: () => void;
}

type TemplateId = 'truong' | 'so' | 'bo' | 'tuluyen';

const DEFAULT_ORG_NAME = 'SỞ GD&ĐT TP HỒ CHÍ MINH';
const DEFAULT_SCHOOL_NAME = 'TRƯỜNG TH-THCS-THPT THANH BÌNH';
const HEADER_PREF_KEY = 'tbs_scorecard_header_v5';

const TEMPLATES: Array<{ id: TemplateId; label: string; org: string; sub: string; title: string }> = [
  { id: 'truong', label: 'Mẫu 1: Trường Thanh Bình (Mặc định)', org: DEFAULT_ORG_NAME, sub: DEFAULT_SCHOOL_NAME, title: 'PHIẾU KẾT QUẢ KHẢO THÍ MÔN TOÁN' },
  { id: 'so', label: 'Mẫu 2: Kiểm tra Định kì', org: DEFAULT_ORG_NAME, sub: DEFAULT_SCHOOL_NAME, title: 'PHIẾU KẾT QUẢ KIỂM TRA ĐỊNH KÌ' },
  { id: 'bo', label: 'Mẫu 3: Thi thử TN THPT', org: 'BỘ GIÁO DỤC VÀ ĐÀO TẠO', sub: DEFAULT_SCHOOL_NAME, title: 'PHIẾU BÁO ĐIỂM THI THỬ TN THPT' },
  { id: 'tuluyen', label: 'Mẫu 4: Phiếu Tự Luyện', org: DEFAULT_ORG_NAME, sub: DEFAULT_SCHOOL_NAME, title: 'BÁO CÁO KẾT QUẢ TỰ LUYỆN TOÁN' },
];

export const PrintScorecardModal: React.FC<PrintScorecardModalProps> = ({ submission, exam, onClose }) => {
  const [tpl, setTpl] = useState<TemplateId>('truong');
  const [orgName, setOrgName] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(HEADER_PREF_KEY) || 'null') as { org?: string } | null;
      if (saved?.org) return saved.org;
    } catch {}
    return DEFAULT_ORG_NAME;
  });
  const [subName, setSubName] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(HEADER_PREF_KEY) || 'null') as { sub?: string } | null;
      if (saved?.sub) return saved.sub;
    } catch {}
    return DEFAULT_SCHOOL_NAME;
  });
  const [title, setTitle] = useState(TEMPLATES[0].title);
  const [showTextScore, setShowTextScore] = useState(true);
  const [showSignatures, setShowSignatures] = useState(true);
  const [showViolations, setShowViolations] = useState(true);

  const updateOrgName = (val: string) => {
    setOrgName(val);
    try {
      localStorage.setItem(HEADER_PREF_KEY, JSON.stringify({ org: val, sub: subName }));
    } catch {}
  };

  const updateSubName = (val: string) => {
    setSubName(val);
    try {
      localStorage.setItem(HEADER_PREF_KEY, JSON.stringify({ org: orgName, sub: val }));
    } catch {}
  };

  const resetDefaultHeader = () => {
    setTpl('truong');
    setOrgName(DEFAULT_ORG_NAME);
    setSubName(DEFAULT_SCHOOL_NAME);
    setTitle(TEMPLATES[0].title);
    try {
      localStorage.removeItem(HEADER_PREF_KEY);
    } catch {}
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const selectTemplate = (id: TemplateId) => {
    const t = TEMPLATES.find((x) => x.id === id)!;
    setTpl(id);
    setOrgName(t.org);
    setSubName(t.sub);
    setTitle(t.title);
  };

  const maxScore = computeExamMaxScore(exam);
  const maxScoreLabel = maxScore.toFixed(2).replace('.', ',');
  const scoreWords = numberToVietnameseScore(submission.score);

  const handlePrint = () => {
    const win = window.open('', '_blank', 'width=900,height=700');
    if (!win) {
      window.print();
      return;
    }
    const r1Rows = (submission.breakdown?.round1 || [])
      .map((b) => `<td><b>${b.index}</b><br/>${b.isCorrect ? '✔' : '✘'} ${b.officialAnswer || ''}</td>`)
      .join('');
    const r2Rows = (submission.breakdown?.round2 || [])
      .map((b) => `<td>Câu ${b.index}: <b>${b.points}đ</b> (${b.correctCount}/4 ý)</td>`)
      .join('');
    const r3Rows = (submission.breakdown?.round3 || [])
      .map((b) => `<td>Câu ${b.index}: <b>${b.points}đ</b> (${b.userChoice || '—'} / ${b.officialAnswer || ''})</td>`)
      .join('');

    win.document.write(`<!doctype html>
<html lang="vi"><head><meta charset="utf-8"><title>Phiếu Điểm - ${submission.studentName}</title>
<style>
  body { font-family: "Times New Roman", serif; margin: 20mm; color: #000; font-size: 13pt; line-height: 1.45; }
  .hdr { display: flex; justify-content: space-between; text-align: center; margin-bottom: 14px; }
  .hdr .l { width: 46%; } .hdr .r { width: 52%; }
  .title { text-align: center; font-size: 15pt; font-weight: bold; margin: 14px 0 8px; }
  .box { border: 1.5px solid #000; padding: 12px 16px; margin: 12px 0; }
  table { width: 100%; border-collapse: collapse; margin: 8px 0; font-size: 11pt; }
  td, th { border: 1px solid #333; padding: 5px 6px; text-align: center; }
  .sigs { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; text-align: center; margin-top: 28px; font-size: 11pt; }
  .sig-sp { height: 54px; }
</style></head><body>
  <div class="hdr">
    <div class="l">${orgName}<br/><b>${subName}</b><br/>——————</div>
    <div class="r"><b>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</b><br/><b>Độc lập - Tự do - Hạnh phúc</b><br/>——————</div>
  </div>
  <div class="title">${title}</div>
  <div style="text-align:center;font-style:italic;margin-bottom:12px;">Đề thi: ${exam.meta.title} (Mã đề: ${submission.examCode})</div>
  <div class="box">
    <div>Họ và tên thí sinh: <b>${submission.studentName}</b> &nbsp;&nbsp;|&nbsp;&nbsp; SBD: <b>${submission.studentId}</b> &nbsp;&nbsp;|&nbsp;&nbsp; Lớp: <b>${submission.studentClass}</b> (Khối ${submission.grade})</div>
    <div>Thời gian nộp bài: ${new Date(submission.submittedAt).toLocaleString('vi-VN')} ${showViolations ? ` &nbsp;|&nbsp; Vi phạm quy chế: <b>${submission.violations}</b>` : ''}</div>
    <div style="margin-top:8px;font-size:14pt;">TỔNG ĐIỂM: <b style="font-size:17pt;">${submission.score.toFixed(2)} / ${maxScoreLabel}</b> (P.I: ${submission.scoreR1}đ • P.II: ${submission.scoreR2}đ • P.III: ${submission.scoreR3}đ${submission.scoreR4 ? ` • P.IV: ${submission.scoreR4}đ` : ''})</div>
    ${showTextScore ? `<div>Điểm bằng chữ: <i><b>${scoreWords}</b></i></div>` : ''}
  </div>
  ${r1Rows ? `<div><b>Chi tiết Phần I (Trắc nghiệm):</b></div><table><tr>${r1Rows}</tr></table>` : ''}
  ${r2Rows ? `<div><b>Chi tiết Phần II (Đúng/Sai lũy tiến):</b></div><table><tr>${r2Rows}</tr></table>` : ''}
  ${r3Rows ? `<div><b>Chi tiết Phần III (Trả lời ngắn):</b></div><table><tr>${r3Rows}</tr></table>` : ''}
  ${
    showSignatures
      ? `<div class="sigs">
          <div><b>Cán bộ coi thi</b><div class="sig-sp"></div><i>(Ký, ghi rõ họ tên)</i></div>
          <div><b>Cán bộ chấm thi</b><div class="sig-sp"></div><i>(Ký, ghi rõ họ tên)</i></div>
          <div><b>Thí sinh</b><div class="sig-sp"></div><i>(${submission.studentName})</i></div>
          <div><b>Phụ huynh HS</b><div class="sig-sp"></div><i>(Ký, ghi rõ họ tên)</i></div>
        </div>`
      : ''
  }
</body></html>`);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 300);
  };

  return createPortal(
    <div className="fixed inset-0 z-[9999] bg-slate-950/60 backdrop-blur-sm flex items-start justify-center p-3 sm:pt-8 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
        {/* Top Action Bar — pinned at the very top for instant access */}
        <div className="sticky top-0 z-10 bg-white/95 dark:bg-slate-900/95 backdrop-blur px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm sm:text-base font-extrabold flex items-center gap-2">
            <Printer className="w-5 h-5 text-indigo-600 shrink-0" /> Tùy Chỉnh In Phiếu Điểm A4 (4 Mẫu)
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-extrabold tbs-btn-primary shadow-sm"
            >
              <Check className="w-4 h-4" /> Xuất &amp; In Phiếu A4
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Đóng
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-4 max-h-[82vh] overflow-y-auto">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {TEMPLATES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => selectTemplate(t.id)}
                className={`p-2 rounded-xl text-xs font-bold border text-left transition ${
                  tpl === t.id ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-200' : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="font-semibold block mb-1">Dòng 1 — Cơ quan chủ quản (có thể sửa)</label>
              <input value={orgName} onChange={(e) => updateOrgName(e.target.value)} className="w-full px-3 py-2 rounded-lg border dark:border-slate-700 bg-transparent font-semibold" />
            </div>
            <div>
              <label className="font-semibold block mb-1">Dòng 2 — Tên Trường / Đơn vị (có thể sửa)</label>
              <input value={subName} onChange={(e) => updateSubName(e.target.value)} className="w-full px-3 py-2 rounded-lg border dark:border-slate-700 bg-transparent font-bold" />
            </div>
            <div className="sm:col-span-2 flex flex-col sm:flex-row sm:items-end gap-2">
              <div className="flex-1">
                <label className="font-semibold block mb-1">Tiêu đề phiếu điểm</label>
                <input value={title} onChange={(e) => setTitle(e.target.value)} className="w-full px-3 py-2 rounded-lg border dark:border-slate-700 bg-transparent" />
              </div>
              <button
                type="button"
                onClick={resetDefaultHeader}
                className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-bold shrink-0"
                title="Khôi phục mặc định: SỞ GD&ĐT TP HỒ CHÍ MINH / TRƯỜNG TH-THCS-THPT THANH BÌNH"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Mặc định TBS
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-4 text-xs font-semibold">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={showTextScore} onChange={(e) => setShowTextScore(e.target.checked)} />
              Ghi điểm bằng chữ ({scoreWords})
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={showSignatures} onChange={(e) => setShowSignatures(e.target.checked)} />
              Khung 4 chữ ký xác nhận
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={showViolations} onChange={(e) => setShowViolations(e.target.checked)} />
              Hiển thị số lần vi phạm
            </label>
          </div>

          {/* Live Mini Preview */}
          <div
            className="p-4 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs space-y-2"
            style={{ fontFamily: '"Times New Roman", Times, Georgia, serif' }}
          >
            <div className="flex justify-between text-center">
              <div>
                <div>{orgName.normalize('NFC')}</div>
                <div className="font-bold">{subName.normalize('NFC')}</div>
              </div>
              <div className="font-bold">
                <div>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
                <div>Độc lập - Tự do - Hạnh phúc</div>
              </div>
            </div>
            <div className="text-center font-bold text-sm pt-2">{title.normalize('NFC')}</div>
            <div className="p-2.5 border border-slate-800">
              <div>
                Thí sinh: <strong>{submission.studentName}</strong> ({submission.studentId}) — Lớp: <strong>{submission.studentClass}</strong>
              </div>
              <div className="mt-1 text-sm">
                Tổng điểm: <strong>{submission.score.toFixed(2)} / {maxScoreLabel}</strong>
                {showTextScore && <span className="italic ml-2">({scoreWords})</span>}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
