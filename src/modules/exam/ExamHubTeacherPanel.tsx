import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import * as XLSX from 'xlsx';
import {
  QrCode,
  ScanLine,
  FileCheck,
  BarChart3,
  Copy,
  Download,
  Upload,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Flag,
  Printer,
  RefreshCw,
  Save,
  Crosshair,
  Send,
} from 'lucide-react';
import { MathContent } from '@/components/MathContent';
import { ExamDispatchModal } from '@/components/ExamDispatchModal';
import {
  drawSyntheticFilledOmr,
  generateOmrSheetSvg,
  scanOmrWithHomography,
  type OmrCorners,
  type OmrScanResult,
} from '@core/omr-homography';
import {
  encodeExamToHashLink,
  generateOfflineExamHtml,
  parseReceiptJsonText,
} from '@core/exam-offline-codec';
import { flagPsychometricItemToBankQ } from '@core/exam-lms-bridge';
import { classifyTT22, computeExamMaxScore, computeExamPsychometrics, gradeExamSubmission } from '@core/grading-engine';
import { idb } from '@core/idb-store';
import { TBSDAL } from '@core/firebase-dal';
import { navigateToSubApp } from '@core/sync-bus';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { useAuthStore } from '@/stores/auth-store';
import type { EssaySubmissionItem, SubmissionRecord } from '@core/types';

type HubTab = 'deliver' | 'omr' | 'essay' | 'analytics';
type CornerKey = keyof OmrCorners;

export const ExamHubTeacherPanel: React.FC = () => {
  const { activeExam, toast } = useWorkspaceStore();
  const { session } = useAuthStore();

  const [tab, setTab] = useState<HubTab>('deliver');
  const [submissions, setSubmissions] = useState<SubmissionRecord[]>([]);
  const [loadingSubs, setLoadingSubs] = useState(false);

  // Delivery Channels & QR state
  const [gzipUrl, setGzipUrl] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [omrSvgPreview, setOmrSvgPreview] = useState('');
  const [dispatchOpen, setDispatchOpen] = useState(false);

  // OMR 3x3 Homography Scanner state
  const omrCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const omrSourceCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [fillThreshold, setFillThreshold] = useState(0.4);
  const [omrResult, setOmrResult] = useState<OmrScanResult | null>(null);
  const [omrCorners, setOmrCorners] = useState<OmrCorners | null>(null);
  const [draggingCorner, setDraggingCorner] = useState<CornerKey | null>(null);
  const [omrStudentName, setOmrStudentName] = useState('');
  const [omrStudentClass, setOmrStudentClass] = useState('12A1');

  // Essay Grading state
  const [selectedSubId, setSelectedSubId] = useState<string>('');
  const [essayDraftScores, setEssayDraftScores] = useState<Record<string, { score: number; comment: string }>>({});

  const loadSubmissions = async () => {
    setLoadingSubs(true);
    try {
      const [localSubs, cloudSubs] = await Promise.all([
        idb.submissions.orderBy('submittedAt').reverse().toArray().catch(() => [] as SubmissionRecord[]),
        TBSDAL.listSubmissions(500).catch(() => [] as SubmissionRecord[]),
      ]);
      const map = new Map<string, SubmissionRecord>();
      [...cloudSubs, ...localSubs].forEach((s) => map.set(s.id, s));
      const merged = Array.from(map.values()).sort((a, b) => (b.submittedAt > a.submittedAt ? 1 : -1));
      setSubmissions(merged);
    } finally {
      setLoadingSubs(false);
    }
  };

  useEffect(() => {
    loadSubmissions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeExam.meta.code]);

  // Build #examz= Gzip URL + QR + OMR SVG whenever activeExam changes
  useEffect(() => {
    let alive = true;
    const baseExamUrl = new URL('./exam.html', window.location.href).href;

    encodeExamToHashLink(activeExam, activeExam.meta.code || 'ROOM_TBS').then(({ prefix, token }) => {
      if (!alive) return;
      const link = `${baseExamUrl}${prefix}${token}`;
      setGzipUrl(link);
      const qrTarget = activeExam.meta.code
        ? `${baseExamUrl}?code=${encodeURIComponent(activeExam.meta.code)}`
        : link.length <= 2400
          ? link
          : baseExamUrl;
      QRCode.toDataURL(qrTarget, { width: 220, margin: 1 })
        .then((d) => alive && setQrDataUrl(d))
        .catch(() => {});
    });

    setOmrSvgPreview(
      generateOmrSheetSvg({
        examTitle: activeExam.meta.title,
        mcqCount: Math.max(4, activeExam.round1.length),
        tfCount: activeExam.round2.length,
        shortCount: activeExam.round3.length,
      })
    );

    return () => {
      alive = false;
    };
  }, [activeExam]);

  // Run OMR Homography 3x3 scan on source canvas & repaint overlay canvas
  const runOmrScan = (override?: OmrCorners, thr = fillThreshold) => {
    const src = omrSourceCanvasRef.current;
    const dst = omrCanvasRef.current;
    if (!src || !dst) return;
    const sctx = src.getContext('2d', { willReadFrequently: true });
    const dctx = dst.getContext('2d');
    if (!sctx || !dctx) return;

    const imgData = sctx.getImageData(0, 0, src.width, src.height);
    const res = scanOmrWithHomography(imgData.data, src.width, src.height, activeExam, {
      fillThreshold: thr,
      overrideCorners: override,
    });
    setOmrResult(res);
    setOmrCorners(res.corners);

    dst.width = src.width;
    dst.height = src.height;
    dctx.drawImage(src, 0, 0);

    // Draw projective quadrilateral frame linking the 4 fiducials
    const c = res.corners;
    dctx.strokeStyle = '#2563eb';
    dctx.lineWidth = 2.5;
    dctx.beginPath();
    dctx.moveTo(c.tl.x, c.tl.y);
    dctx.lineTo(c.tr.x, c.tr.y);
    dctx.lineTo(c.br.x, c.br.y);
    dctx.lineTo(c.bl.x, c.bl.y);
    dctx.closePath();
    dctx.stroke();

    // Draw detected bubbles
    for (const ov of res.overlays) {
      dctx.beginPath();
      dctx.arc(ov.point.x, ov.point.y, Math.max(4, ov.radius), 0, Math.PI * 2);
      dctx.strokeStyle = ov.status === 'filled' ? '#10b981' : '#f59e0b';
      dctx.lineWidth = 2.5;
      dctx.stroke();
    }

    // Draw draggable corner handles
    const handleLabels: Array<[CornerKey, string]> = [
      ['tl', 'TL'],
      ['tr', 'TR'],
      ['bl', 'BL'],
      ['br', 'BR'],
    ];
    for (const [key, lbl] of handleLabels) {
      const pt = c[key];
      dctx.beginPath();
      dctx.arc(pt.x, pt.y, 12, 0, Math.PI * 2);
      dctx.fillStyle = 'rgba(239, 68, 68, 0.85)';
      dctx.fill();
      dctx.strokeStyle = '#ffffff';
      dctx.lineWidth = 2;
      dctx.stroke();
      dctx.fillStyle = '#ffffff';
      dctx.font = 'bold 9px sans-serif';
      dctx.textAlign = 'center';
      dctx.textBaseline = 'middle';
      dctx.fillText(lbl, pt.x, pt.y);
    }
  };

  const handleGenerateSyntheticOmr = () => {
    const src = omrSourceCanvasRef.current || document.createElement('canvas');
    omrSourceCanvasRef.current = src;
    src.width = 794;
    src.height = 1040;
    const ctx = src.getContext('2d');
    if (!ctx) return;
    drawSyntheticFilledOmr(ctx, activeExam, '120456', '101');
    runOmrScan(undefined, fillThreshold);
    toast('🧪 Đã sinh phiếu OMR mẫu và quét thành công bằng Homography 3×3!', 'success');
  };

  const handleUploadOmrPhoto = (file: File) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const maxDim = 1200;
      const ratio = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight, 1));
      const src = omrSourceCanvasRef.current || document.createElement('canvas');
      omrSourceCanvasRef.current = src;
      src.width = Math.round(img.naturalWidth * ratio);
      src.height = Math.round(img.naturalHeight * ratio);
      const ctx = src.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, src.width, src.height);
        runOmrScan(undefined, fillThreshold);
        toast('📷 Đã quét phiếu OMR! Bạn có thể kéo 4 chấm đỏ góc nếu ảnh nghiêng mạnh.', 'success');
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const getCanvasPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = omrCanvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handleOmrPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!omrCorners) return;
    const pt = getCanvasPointer(e);
    if (!pt) return;
    const keys: CornerKey[] = ['tl', 'tr', 'bl', 'br'];
    for (const k of keys) {
      if (Math.hypot(omrCorners[k].x - pt.x, omrCorners[k].y - pt.y) <= 28) {
        setDraggingCorner(k);
        e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }
    }
  };

  const handleOmrPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingCorner || !omrCorners) return;
    const pt = getCanvasPointer(e);
    if (!pt) return;
    const next: OmrCorners = { ...omrCorners, [draggingCorner]: pt };
    runOmrScan(next, fillThreshold);
  };

  const handleSaveOmrSubmission = async () => {
    if (!omrResult) return;
    const rec: SubmissionRecord = {
      id: `OMR_${Date.now()}_${omrResult.sbd}`,
      examCode: (activeExam.meta.code || omrResult.examCode || 'OMR').toUpperCase(),
      examTitle: activeExam.meta.title,
      variantCode: omrResult.examCode,
      studentId: omrResult.sbd || '000000',
      studentName: omrStudentName.trim() || `Thí sinh SBD ${omrResult.sbd}`,
      studentClass: omrStudentClass.trim() || '12A1',
      grade: activeExam.meta.grade || '12',
      examMode: 'exam',
      source: 'omr-scan',
      attempt: 1,
      score: omrResult.graded.totalScore,
      scoreR1: omrResult.graded.scoreR1,
      scoreR2: omrResult.graded.scoreR2,
      scoreR3: omrResult.graded.scoreR3,
      scoreR4: 0,
      tt22Tier: omrResult.graded.tt22Tier,
      violations: 0,
      submittedAt: new Date().toISOString(),
      userChoices: omrResult.userChoices,
      breakdown: omrResult.graded.breakdown,
      omrConfidence: omrResult.warnings.length === 0 ? 0.98 : 0.82,
    };
    await idb.submissions.put(rec);
    await loadSubmissions();
    toast(`✅ Đã lưu kết quả OMR SBD ${rec.studentId} (${rec.score.toFixed(2)}đ — ${rec.tt22Tier}) vào Bảng điểm!`, 'success');
  };

  const handleImportReceipts = async (files: FileList) => {
    let count = 0;
    for (const f of Array.from(files)) {
      try {
        const text = await f.text();
        const recs = parseReceiptJsonText(text, activeExam.meta.code || 'OFFLINE');
        for (const r of recs) {
          // Re-grade with activeExam if choices match for breakdown & psychometrics
          if (Object.keys(r.userChoices || {}).length > 0 && !r.breakdown) {
            const g = gradeExamSubmission({
              answerKey: activeExam,
              userChoices: r.userChoices,
              essayItems: r.essayItems,
            });
            if (g.totalScore > 0 || r.score === 0) {
              r.breakdown = g.breakdown;
            }
          }
          await idb.submissions.put(r);
          count++;
        }
      } catch {
        // skip invalid file
      }
    }
    await loadSubmissions();
    toast(`📥 Đã nhập thành công ${count} biên lai .tbsres.json vào Bảng điểm lớp!`, 'success');
  };

  // Essay Submissions list
  const essaySubmissions = useMemo(
    () => submissions.filter((s) => (s.essayItems?.length || 0) > 0),
    [submissions]
  );
  const activeEssaySub = useMemo(
    () => essaySubmissions.find((s) => s.id === selectedSubId) || essaySubmissions[0] || null,
    [essaySubmissions, selectedSubId]
  );

  const handleSaveEssayGrading = async () => {
    if (!activeEssaySub || !activeEssaySub.essayItems) return;
    const updatedItems: EssaySubmissionItem[] = activeEssaySub.essayItems.map((item) => {
      const d = essayDraftScores[item.questionId];
      const awarded = d ? Number(d.score) : Number(item.awardedScore ?? 0);
      return {
        ...item,
        awardedScore: Math.max(0, Math.min(item.maxScore ?? 1, awarded)),
        comment: d ? d.comment : item.comment,
        gradedBy: session?.displayName || 'Giáo viên TBS',
        gradedAt: new Date().toISOString(),
      };
    });
    const scoreR4 = Math.round(updatedItems.reduce((acc, it) => acc + (it.awardedScore || 0), 0) * 100) / 100;
    const maxScore = computeExamMaxScore(activeExam);
    const total = Math.min(10, Math.round((activeEssaySub.scoreR1 + activeEssaySub.scoreR2 + activeEssaySub.scoreR3 + scoreR4) * 100) / 100);
    const nextSub: SubmissionRecord = {
      ...activeEssaySub,
      essayItems: updatedItems,
      scoreR4,
      score: total,
      tt22Tier: classifyTT22(total, maxScore),
    };
    await idb.submissions.put(nextSub);
    await loadSubmissions();
    toast(`✅ Đã lưu điểm Tự luận (${scoreR4.toFixed(2)}đ) → Tổng mới: ${total.toFixed(2)}đ (${nextSub.tt22Tier})!`, 'success');
  };

  // Analytics: TT22 & Psychometrics
  const analytics = useMemo(() => {
    const total = submissions.length;
    const tiers = { 'Tốt': 0, 'Khá': 0, 'Đạt': 0, 'Chưa đạt': 0 };
    let sum = 0;
    let max = 0;
    let min = total ? 10 : 0;
    for (const s of submissions) {
      sum += s.score;
      if (s.score > max) max = s.score;
      if (s.score < min) min = s.score;
      const t = s.tt22Tier || classifyTT22(s.score);
      tiers[t] += 1;
    }
    const psychometrics = computeExamPsychometrics(submissions);
    return {
      total,
      avg: total ? Math.round((sum / total) * 100) / 100 : 0,
      max,
      min,
      tiers,
      psychometrics,
    };
  }, [submissions]);

  const handleExportGradebookExcel = () => {
    const rows = submissions.map((s, idx) => ({
      STT: idx + 1,
      'SBD / Mã HS': s.studentId,
      'Họ và tên': s.studentName,
      Lớp: s.studentClass,
      'Mã đề': s.examCode,
      Nguồn: s.source || 'online',
      'Điểm P.I': s.scoreR1,
      'Điểm P.II': s.scoreR2,
      'Điểm P.III': s.scoreR3,
      'Điểm P.IV (TL)': s.scoreR4 ?? 0,
      'Tổng điểm': s.score,
      'Xếp loại TT22': s.tt22Tier || classifyTT22(s.score),
      'Vi phạm': s.violations,
      'Thời gian nộp': s.submittedAt,
    }));
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, 'BangDiem_TT22');
    XLSX.writeFile(wb, `BangDiem_${activeExam.meta.code || 'TBS'}_${submissions.length}HS.xlsx`);
    toast(`📊 Đã xuất Bảng điểm Excel chuẩn TT22 (${submissions.length} bài nộp)!`, 'success');
  };

  return (
    <div className="space-y-4">
      {/* Core Visual 3-Step ExamHub Guide Strip */}
      <div className="tbs-glass rounded-3xl p-3.5 border-t-4 border-rose-600 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        {[
          {
            step: 'BƯỚC 1',
            title: 'Soạn Đề & Rút Ma Trận (BankQ)',
            desc: `Đề hiện tại: "${activeExam.meta.title || 'Chưa chọn'}" — bấm để soạn mới hoặc rút ma trận 4 phần.`,
            img: './guide/05_studio_gv.png',
            cta: 'Mở Studio Soạn Đề →',
            onClick: () => navigateToSubApp('bankq', { tab: 'studio' }),
          },
          {
            step: 'BƯỚC 2',
            title: 'Phát Đề 5 Kênh & Quét OMR 3×3',
            desc: 'Tạo link nén #examz=, mã QR, tệp Offline .html không cần mạng hoặc in & chấm phiếu OMR.',
            img: './guide/03_phong_thi_hs.png',
            cta: tab === 'omr' ? 'Đang ở Quét OMR' : 'Vào Quét OMR 3×3 →',
            onClick: () => setTab('omr'),
          },
          {
            step: 'BƯỚC 3',
            title: 'Chấm Tự Luận, TT22 & Vá Gốc LMS',
            desc: 'Chấm bài chụp Phần IV theo Rubric, phân tích độ khó p/D và xuất Excel TT22.',
            img: './guide/04_bang_vang.png',
            cta: tab === 'analytics' ? 'Đang ở Bảng Điểm' : 'Xem Bảng Điểm & p,D →',
            onClick: () => setTab('analytics'),
          },
        ].map((c) => (
          <div key={c.step} className="rounded-2xl border dark:border-slate-800 bg-white/90 dark:bg-slate-900/80 p-2.5 flex items-center gap-3">
            <img
              src={c.img}
              alt={c.title}
              className="w-20 h-16 rounded-xl object-cover object-top border dark:border-slate-700 shrink-0"
            />
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center gap-1.5">
                <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[9px] font-black">{c.step}</span>
                <span className="font-black text-slate-900 dark:text-white truncate">{c.title}</span>
              </div>
              <p className="text-[11px] text-slate-500 line-clamp-2 leading-snug">{c.desc}</p>
              <button type="button" onClick={c.onClick} className="text-[11px] font-extrabold text-indigo-600 dark:text-indigo-400 hover:underline">
                {c.cta}
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* ExamHub Teacher Tabs */}
      <div className="tbs-glass rounded-2xl p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['deliver', '1. Phát Đề 5 Kênh & QR', QrCode],
              ['omr', '2. Quét Phiếu OMR (Homography 3×3)', ScanLine],
              ['essay', `3. Chấm Tự Luận Phần IV (${essaySubmissions.length})`, FileCheck],
              ['analytics', `4. Bảng Điểm TT22 & Phân Tích p, D (${submissions.length})`, BarChart3],
            ] as Array<[HubTab, string, React.ElementType]>
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl font-extrabold transition ${
                tab === id ? 'tbs-btn-primary shadow' : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={loadSubmissions}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 font-bold"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingSubs ? 'animate-spin' : ''}`} /> Làm mới
        </button>
      </div>

      {/* TAB 1: 5 DELIVERY CHANNELS + QR + OFFLINE HTML + OMR SHEET */}
      {tab === 'deliver' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
          <div className="lg:col-span-7 space-y-3">
            <div className="tbs-glass rounded-2xl p-4 space-y-3">
              <h3 className="font-black text-sm flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-600" /> 5 Kênh Giao Đề Thi Linh Hoạt (Online · Không Server · Ngoại Tuyến · Giấy OMR)
              </h3>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border dark:border-slate-800 space-y-1">
                <div className="font-bold text-slate-600 dark:text-slate-300">Đề đang chọn phát hành:</div>
                <div className="font-black text-sm text-indigo-700 dark:text-indigo-300">
                  {activeExam.meta.title} ({activeExam.round1.length} TN · {activeExam.round2.length} Đ/S · {activeExam.round3.length} TLN · {activeExam.round4?.length || 0} Tự luận)
                </div>
              </div>

              {/* Channel 1 & 2: Cloud Link & #examz= Gzip Zero-Server Link */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    const url = activeExam.meta.code
                      ? new URL(`./exam.html?code=${encodeURIComponent(activeExam.meta.code)}`, window.location.href).href
                      : gzipUrl;
                    navigator.clipboard.writeText(url).then(() =>
                      toast('📋 Đã sao chép Link Phòng thi Online!', 'success')
                    );
                  }}
                  className="p-3 rounded-xl border border-indigo-300 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/40 text-left space-y-1 hover:border-indigo-500"
                >
                  <div className="font-black text-indigo-800 dark:text-indigo-200 flex items-center gap-1.5">
                    <Copy className="w-4 h-4" /> Kênh 1: Link Mã Đề Cloud
                  </div>
                  <div className="text-slate-600 dark:text-slate-400">
                    {activeExam.meta.code ? `Mã ${activeExam.meta.code} — nhẹ, gọn, quét QR tức thì.` : 'Chưa xuất bản Cloud — dùng tự động Kênh 2 (#examz=).'}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(gzipUrl).then(() =>
                      toast(`📦 Đã sao chép Link nén Gzip #examz= (${gzipUrl.length} ký tự — chạy không cần server)!`, 'success')
                    );
                  }}
                  className="p-3 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40 text-left space-y-1 hover:border-emerald-500"
                >
                  <div className="font-black text-emerald-800 dark:text-emerald-200 flex items-center gap-1.5">
                    <Copy className="w-4 h-4" /> Kênh 2: Link Nén Gzip (#examz=)
                  </div>
                  <div className="text-slate-600 dark:text-slate-400">
                    Đóng gói trọn đề vào URL ({gzipUrl.length} ký tự) — gửi qua Zalo không cần Cloud!
                  </div>
                </button>

                {/* Channel 3: Offline Single-File HTML */}
                <button
                  type="button"
                  onClick={() => {
                    const html = generateOfflineExamHtml(activeExam);
                    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
                    const a = document.createElement('a');
                    a.href = URL.createObjectURL(blob);
                    a.download = `DeThi_Offline_${activeExam.meta.code || 'TBS'}.html`;
                    a.click();
                    URL.revokeObjectURL(a.href);
                    toast('💾 Đã xuất Đề thi Offline đơn tệp (.html — hỗ trợ cả 4 phần & ảnh Tự luận)!', 'success');
                  }}
                  className="p-3 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/40 text-left space-y-1 hover:border-amber-500"
                >
                  <div className="font-black text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                    <Download className="w-4 h-4" /> Kênh 3: Đề Offline Đơn Tệp (.html)
                  </div>
                  <div className="text-slate-600 dark:text-slate-400">
                    Gửi qua USB/Zalo — HS mở không cần mạng, nộp lại tệp <code>.tbsres.json</code>!
                  </div>
                </button>

                {/* Channel 4: Bulk .tbsres.json Importer */}
                <label className="p-3 rounded-xl border border-cyan-300 dark:border-cyan-800 bg-cyan-50/70 dark:bg-cyan-950/40 text-left space-y-1 hover:border-cyan-500 cursor-pointer block">
                  <div className="font-black text-cyan-900 dark:text-cyan-200 flex items-center gap-1.5">
                    <Upload className="w-4 h-4" /> Kênh 4: Nạp Biên Lai (.tbsres.json)
                  </div>
                  <div className="text-slate-600 dark:text-slate-400">
                    Chọn cùng lúc nhiều tệp bài nộp Offline để gộp thẳng vào Bảng điểm TT22!
                  </div>
                  <input
                    type="file"
                    accept=".json,.tbsres.json"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files?.length) handleImportReceipts(e.target.files);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>

              {/* Channel 6: Direct Dispatch via Zalo & Email */}
              <div className="p-3.5 rounded-2xl border-2 border-blue-400/70 dark:border-blue-700 bg-gradient-to-r from-blue-50 via-indigo-50 to-sky-50 dark:from-blue-950/40 dark:via-indigo-950/40 dark:to-sky-950/40 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0 flex-1">
                  <div className="font-black text-blue-900 dark:text-blue-200 flex items-center gap-1.5">
                    <Send className="w-4 h-4 text-blue-600" /> Kênh 6: Phát Đề Trực Tiếp qua Zalo &amp; Email (HS · Phụ huynh · GV)
                  </div>
                  <div className="text-slate-600 dark:text-slate-400">
                    Copy thông báo + QR gửi Nhóm Zalo lớp, mở chat <code>zalo.me/&lt;SĐT&gt;</code> 1-click kèm link điền sẵn SBD, hoặc gửi Email tự động hàng loạt!
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDispatchOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold shadow shrink-0"
                >
                  <Send className="w-3.5 h-3.5" /> Mở Gửi Zalo / Email
                </button>
              </div>

              {/* Channel 5: Print OMR Sheet */}
              <div className="pt-2 border-t dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-black">Kênh 5: Phiếu Trả Lời OMR Giấy Chuẩn THPT 2025 (4 mốc định vị góc)</div>
                  <div className="text-slate-500">Khớp tuyệt đối tọa độ với máy quét Homography 3×3 ở Tab 2.</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const w = window.open('', '_blank', 'width=850,height=1080');
                    if (!w) return;
                    w.document.write(`<!doctype html><html><head><title>Phiếu OMR THPT 2025</title><style>@page{size:A4 portrait;margin:8mm;}body{margin:0;background:#fff;}</style></head><body>${omrSvgPreview}<script>setTimeout(()=>window.print(),300);</script></body></html>`);
                    w.document.close();
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl tbs-btn-primary font-extrabold"
                >
                  <Printer className="w-4 h-4" /> In Phiếu OMR A4
                </button>
              </div>
            </div>
          </div>

          {/* QR Code & Mini OMR Preview */}
          <div className="lg:col-span-5 tbs-glass rounded-2xl p-4 flex flex-col items-center justify-center gap-3 text-center">
            <div className="font-black text-sm">Mã QR Vào Phòng Thi Nhanh</div>
            {qrDataUrl ? (
              <img src={qrDataUrl} alt="QR Phòng thi" className="w-52 h-52 rounded-2xl border-4 border-white shadow-lg" />
            ) : (
              <div className="w-52 h-52 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
                Đang tạo QR...
              </div>
            )}
            <p className="text-[11px] text-slate-500 max-w-xs">
              Học sinh quét mã QR bằng camera điện thoại để vào thẳng phòng thi <b>{activeExam.meta.title}</b>.
            </p>
            <button
              type="button"
              onClick={() => setDispatchOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:brightness-110 text-white font-extrabold shadow"
            >
              <Send className="w-3.5 h-3.5" /> Gửi Mã Đề &amp; QR qua Zalo / Email
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: OMR SCANNER WITH TRUE 3x3 PROJECTIVE HOMOGRAPHY & 4-CORNER DRAG */}
      {tab === 'omr' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
          <div className="lg:col-span-7 tbs-glass rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl tbs-btn-primary font-extrabold cursor-pointer">
                  <Upload className="w-4 h-4" /> Tải ảnh phiếu OMR
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadOmrPhoto(f);
                      e.target.value = '';
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={handleGenerateSyntheticOmr}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold"
                >
                  <Sparkles className="w-4 h-4" /> Sinh phiếu mẫu để test ngay
                </button>
              </div>
              <label className="inline-flex items-center gap-2 font-bold">
                Ngưỡng tô: {Math.round(fillThreshold * 100)}%
                <input
                  type="range"
                  min={0.22}
                  max={0.65}
                  step={0.02}
                  value={fillThreshold}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setFillThreshold(v);
                    if (omrCorners) runOmrScan(omrCorners, v);
                  }}
                />
              </label>
            </div>

            <div className="p-2 rounded-xl bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-200 flex items-center gap-2">
              <Crosshair className="w-4 h-4 shrink-0" />
              <span>
                <b>Động cơ Homography 3×3 (DLT):</b> Khử hoàn toàn biến dạng phối cảnh khi chụp điện thoại bị nghiêng. Kéo 4 chấm đỏ (TL/TR/BL/BR) để tinh chỉnh tức thì!
              </span>
            </div>

            <div className="border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-2xl overflow-hidden bg-slate-50 dark:bg-slate-950 flex items-center justify-center min-h-[380px]">
              <canvas
                ref={omrCanvasRef}
                onPointerDown={handleOmrPointerDown}
                onPointerMove={handleOmrPointerMove}
                onPointerUp={() => setDraggingCorner(null)}
                className="max-w-full max-h-[68vh] w-auto h-auto cursor-crosshair touch-none"
              />
            </div>
          </div>

          <div className="lg:col-span-5 tbs-glass rounded-2xl p-4 space-y-3">
            <h3 className="font-black text-sm flex items-center gap-2">
              <ScanLine className="w-4 h-4 text-emerald-600" /> Kết Quả Quét &amp; Chấm Tự Động
            </h3>
            {!omrResult ? (
              <div className="py-12 text-center text-slate-400">
                Tải ảnh phiếu OMR hoặc bấm <b>"Sinh phiếu mẫu để test ngay"</b> để xem chấm điểm tức thì.
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <div className="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/40">
                    <div className="text-slate-500">Số Báo Danh</div>
                    <div className="text-lg font-mono font-black text-indigo-700 dark:text-indigo-300">{omrResult.sbd}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40">
                    <div className="text-slate-500">Mã Đề Thi</div>
                    <div className="text-lg font-mono font-black text-amber-800 dark:text-amber-300">{omrResult.examCode}</div>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-600 text-white space-y-1">
                  <div className="text-xs opacity-85">Tổng điểm GDPT 2018 • Xếp loại TT22: <b>{omrResult.graded.tt22Tier}</b></div>
                  <div className="text-3xl font-black">{omrResult.graded.totalScore.toFixed(2)} / 10</div>
                  <div className="flex gap-3 text-[11px] font-bold pt-1">
                    <span>P.I: {omrResult.graded.scoreR1}đ</span>
                    <span>P.II: {omrResult.graded.scoreR2}đ</span>
                    <span>P.III: {omrResult.graded.scoreR3}đ</span>
                  </div>
                </div>

                {omrResult.warnings.length > 0 && (
                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 text-amber-900 dark:text-amber-200 space-y-1">
                    <div className="font-black flex items-center gap-1">
                      <AlertTriangle className="w-4 h-4" /> Cảnh báo tô phiếu ({omrResult.warnings.length}):
                    </div>
                    {omrResult.warnings.map((w, i) => (
                      <div key={i}>• {w}</div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={omrStudentName}
                    onChange={(e) => setOmrStudentName(e.target.value)}
                    placeholder="Họ tên HS (tùy chọn)..."
                    className="px-3 py-2 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                  <input
                    value={omrStudentClass}
                    onChange={(e) => setOmrStudentClass(e.target.value)}
                    placeholder="Lớp (VD: 12A1)"
                    className="px-3 py-2 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleSaveOmrSubmission}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold flex items-center justify-center gap-1.5"
                >
                  <Save className="w-4 h-4" /> Lưu Phiếu Này vào Bảng Điểm Lớp
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: PART IV ESSAY RUBRIC GRADING DESK */}
      {tab === 'essay' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
          <div className="lg:col-span-4 tbs-glass rounded-2xl p-4 space-y-2 max-h-[68vh] overflow-y-auto">
            <h3 className="font-black text-sm">Bài Nộp Có Phần IV Tự Luận ({essaySubmissions.length})</h3>
            {essaySubmissions.length === 0 ? (
              <div className="py-10 text-center text-slate-400">
                Chưa có bài nộp nào kèm Phần IV Tự luận. Thêm câu Phần IV trong Studio BankQ để HS làm &amp; chụp ảnh nộp!
              </div>
            ) : (
              essaySubmissions.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setSelectedSubId(s.id);
                    const init: Record<string, { score: number; comment: string }> = {};
                    (s.essayItems || []).forEach((it) => {
                      init[it.questionId] = { score: it.awardedScore ?? 0, comment: it.comment || '' };
                    });
                    setEssayDraftScores(init);
                  }}
                  className={`w-full text-left p-3 rounded-xl border transition ${
                    activeEssaySub?.id === s.id
                      ? 'border-indigo-600 bg-indigo-50/80 dark:bg-indigo-950/50'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="font-black">{s.studentName} ({s.studentId})</div>
                  <div className="text-slate-500">
                    Lớp {s.studentClass} • Tổng hiện tại: <b>{s.score.toFixed(2)}đ</b> (P.IV: {s.scoreR4 ?? 0}đ)
                  </div>
                </button>
              ))
            )}
          </div>

          <div className="lg:col-span-8 tbs-glass rounded-2xl p-4 space-y-4">
            {!activeEssaySub ? (
              <div className="py-16 text-center text-slate-400">Chọn một học sinh bên trái để chấm Tự luận theo Rubric.</div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b dark:border-slate-800">
                  <div>
                    <div className="font-black text-sm">{activeEssaySub.studentName} — SBD {activeEssaySub.studentId} ({activeEssaySub.studentClass})</div>
                    <div className="text-slate-500">Điểm trắc nghiệm: P.I {activeEssaySub.scoreR1} + P.II {activeEssaySub.scoreR2} + P.III {activeEssaySub.scoreR3}</div>
                  </div>
                  <button
                    type="button"
                    onClick={handleSaveEssayGrading}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" /> Lưu Điểm Tự Luận &amp; Chốt Tổng
                  </button>
                </div>

                {(activeEssaySub.essayItems || []).map((item, idx) => {
                  const q = (activeExam.round4 || []).find((x) => x.id === item.questionId);
                  const draft = essayDraftScores[item.questionId] || {
                    score: item.awardedScore ?? 0,
                    comment: item.comment || '',
                  };
                  return (
                    <div key={item.questionId} className="p-4 rounded-2xl border dark:border-slate-800 space-y-3">
                      <div className="font-black text-indigo-700 dark:text-indigo-300">
                        Câu Tự luận {idx + 1} (Tối đa: {item.maxScore ?? q?.maxScore ?? 1}đ)
                      </div>
                      {q && <MathContent content={q.text} />}
                      {q?.rubric && (
                        <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 whitespace-pre-wrap">
                          <b>Biểu điểm Rubric:</b> {q.rubric}
                        </div>
                      )}
                      {item.text && (
                        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border dark:border-slate-800 whitespace-pre-wrap">
                          <b>Bài gõ của HS:</b> <MathContent content={item.text} />
                        </div>
                      )}
                      {item.photos.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {item.photos.map((src, pi) => (
                            <a key={pi} href={src} target="_blank" rel="noreferrer" className="block rounded-xl overflow-hidden border">
                              <img src={src} alt={`Ảnh bài làm ${pi + 1}`} className="w-full max-h-72 object-contain bg-white" />
                            </a>
                          ))}
                        </div>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2">
                        <label className="font-bold">
                          Điểm chấm (0 – {item.maxScore ?? 1})
                          <input
                            type="number"
                            step="0.25"
                            min={0}
                            max={item.maxScore ?? 1}
                            value={draft.score}
                            onChange={(e) =>
                              setEssayDraftScores((p) => ({
                                ...p,
                                [item.questionId]: { ...draft, score: Number(e.target.value) },
                              }))
                            }
                            className="w-full mt-1 px-3 py-1.5 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-black"
                          />
                        </label>
                        <label className="sm:col-span-2 font-bold">
                          Nhận xét của Giáo viên
                          <input
                            value={draft.comment}
                            onChange={(e) =>
                              setEssayDraftScores((p) => ({
                                ...p,
                                [item.questionId]: { ...draft, comment: e.target.value },
                              }))
                            }
                            placeholder="VD: Trình bày rõ ràng, thiếu điều kiện xác định (-0,25đ)..."
                            className="w-full mt-1 px-3 py-1.5 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900"
                          />
                        </label>
                      </div>
                    </div>
                  );
                })}
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: GRADEBOOK + TT22 + PSYCHOMETRICS (p, D) + BANKQ AUDIT FLAG */}
      {tab === 'analytics' && (
        <div className="space-y-4 text-xs">
          {/* Summary KPI & TT22 Distribution */}
          <div className="grid grid-cols-2 md:grid-cols-6 gap-2.5">
            <div className="tbs-glass rounded-2xl p-3.5">
              <div className="text-slate-500 font-semibold">Tổng bài nộp</div>
              <div className="text-2xl font-black text-indigo-600">{analytics.total}</div>
            </div>
            <div className="tbs-glass rounded-2xl p-3.5">
              <div className="text-slate-500 font-semibold">Điểm TB / Max</div>
              <div className="text-2xl font-black text-slate-900 dark:text-white">
                {analytics.avg} <span className="text-sm text-slate-400">/ {analytics.max}</span>
              </div>
            </div>
            <div className="tbs-glass rounded-2xl p-3.5 border-l-4 border-emerald-500">
              <div className="text-emerald-700 dark:text-emerald-300 font-bold">TT22: Tốt (≥8)</div>
              <div className="text-2xl font-black">{analytics.tiers['Tốt']}</div>
            </div>
            <div className="tbs-glass rounded-2xl p-3.5 border-l-4 border-sky-500">
              <div className="text-sky-700 dark:text-sky-300 font-bold">TT22: Khá (6,5–8)</div>
              <div className="text-2xl font-black">{analytics.tiers['Khá']}</div>
            </div>
            <div className="tbs-glass rounded-2xl p-3.5 border-l-4 border-amber-500">
              <div className="text-amber-700 dark:text-amber-300 font-bold">TT22: Đạt (5–6,5)</div>
              <div className="text-2xl font-black">{analytics.tiers['Đạt']}</div>
            </div>
            <div className="tbs-glass rounded-2xl p-3.5 border-l-4 border-rose-500">
              <div className="text-rose-700 dark:text-rose-300 font-bold">Chưa đạt (&lt;5)</div>
              <div className="text-2xl font-black">{analytics.tiers['Chưa đạt']}</div>
            </div>
          </div>

          {/* Psychometrics (p, D) Table with 1-Click BankQ Audit Flag */}
          <div className="tbs-glass rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-black text-sm">
                Phân Tích Trắc Nghiệm Cổ Điển (Độ khó p · Độ phân biệt D 27% trên/dưới) — Tự động phát hiện câu nghi vấn
              </h3>
              <button
                type="button"
                disabled={submissions.length === 0}
                onClick={handleExportGradebookExcel}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white font-extrabold disabled:opacity-40"
              >
                <Download className="w-3.5 h-3.5" /> Xuất Excel Bảng Điểm TT22
              </button>
            </div>

            {analytics.psychometrics.length === 0 ? (
              <div className="py-6 text-center text-slate-400">
                Cần ít nhất 1 bài nộp có chi tiết chấm (breakdown) để tính chỉ số p &amp; D.
              </div>
            ) : (
              <div className="overflow-x-auto max-h-64 overflow-y-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b dark:border-slate-800 text-slate-500">
                      <th className="py-2 px-2">Phần / Câu</th>
                      <th className="py-2 px-2">Mã câu</th>
                      <th className="py-2 px-2">Lượt làm</th>
                      <th className="py-2 px-2">Độ khó p (tỉ lệ đúng)</th>
                      <th className="py-2 px-2">Độ phân biệt D</th>
                      <th className="py-2 px-2">Trạng thái</th>
                      <th className="py-2 px-2 text-right">Kiểm duyệt BankQ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.psychometrics.map((st) => {
                      const wrongPct = Math.round((1 - st.difficultyP) * 100);
                      return (
                        <tr key={st.questionId} className="border-b border-slate-100 dark:border-slate-800/70">
                          <td className="py-2 px-2 font-bold">{st.part} — Câu {st.index}</td>
                          <td className="py-2 px-2 font-mono text-[11px]">{st.questionId}</td>
                          <td className="py-2 px-2">{st.attempts}</td>
                          <td className="py-2 px-2 font-mono font-bold">
                            {st.difficultyP.toFixed(2)} (sai {wrongPct}%)
                          </td>
                          <td className={`py-2 px-2 font-mono font-black ${st.discriminationD < 0 ? 'text-rose-600' : st.discriminationD >= 0.3 ? 'text-emerald-600' : 'text-amber-600'}`}>
                            {st.discriminationD.toFixed(2)}
                          </td>
                          <td className="py-2 px-2">
                            {st.flagged ? (
                              <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 font-bold">
                                ⚠ {st.flagReason || 'Cần rà soát'}
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-bold">Chuẩn</span>
                            )}
                          </td>
                          <td className="py-2 px-2 text-right">
                            <button
                              type="button"
                              onClick={async () => {
                                await flagPsychometricItemToBankQ(
                                  st,
                                  activeExam.meta.title,
                                  session?.displayName || 'Giáo viên'
                                );
                                toast(`🚩 Đã đẩy câu ${st.questionId} sang hàng đợi /duyet-BankQ!`, 'warning');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold"
                            >
                              <Flag className="w-3 h-3" /> Đẩy /duyet-BankQ
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Student Gradebook Table */}
          <div className="tbs-glass rounded-2xl p-4 space-y-2">
            <h3 className="font-black text-sm">Danh Sách Bài Nộp ({submissions.length})</h3>
            <div className="overflow-x-auto max-h-72 overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b dark:border-slate-800 text-slate-500">
                    <th className="py-2 px-2">SBD</th>
                    <th className="py-2 px-2">Họ tên</th>
                    <th className="py-2 px-2">Lớp</th>
                    <th className="py-2 px-2">Nguồn</th>
                    <th className="py-2 px-2">P.I / P.II / P.III / P.IV</th>
                    <th className="py-2 px-2">Tổng điểm</th>
                    <th className="py-2 px-2">TT22</th>
                    <th className="py-2 px-2">Vi phạm</th>
                  </tr>
                </thead>
                <tbody>
                  {submissions.map((s) => (
                    <tr key={s.id} className="border-b border-slate-100 dark:border-slate-800/70">
                      <td className="py-2 px-2 font-mono font-bold">{s.studentId}</td>
                      <td className="py-2 px-2 font-bold">{s.studentName}</td>
                      <td className="py-2 px-2">{s.studentClass}</td>
                      <td className="py-2 px-2">
                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[10px]">
                          {s.source || 'online'}
                        </span>
                      </td>
                      <td className="py-2 px-2 font-mono">
                        {s.scoreR1} / {s.scoreR2} / {s.scoreR3} / {s.scoreR4 ?? 0}
                      </td>
                      <td className="py-2 px-2 font-black text-indigo-700 dark:text-indigo-300">{s.score.toFixed(2)}</td>
                      <td className="py-2 px-2 font-bold">{s.tt22Tier || classifyTT22(s.score)}</td>
                      <td className="py-2 px-2">{s.violations}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      <ExamDispatchModal
        open={dispatchOpen}
        onClose={() => setDispatchOpen(false)}
        exam={activeExam}
        gzipUrl={gzipUrl}
      />
    </div>
  );
};
