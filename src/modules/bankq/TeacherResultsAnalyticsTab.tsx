import React, { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  BarChart3,
  Download,
  RefreshCw,
  Search,
  Trash2,
  Trophy,
  Users,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';
import { TBSDAL } from '@core/firebase-dal';
import { useWorkspaceStore } from '@/stores/workspace-store';
import type { SubmissionRecord } from '@core/types';

export const TeacherResultsAnalyticsTab: React.FC = () => {
  const { toast } = useWorkspaceStore();
  const [submissions, setSubmissions] = useState<SubmissionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [examFilter, setExamFilter] = useState('ALL');
  const [gradeFilter, setGradeFilter] = useState('ALL');
  const [classFilter, setClassFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const loadResults = async () => {
    setLoading(true);
    try {
      const list = await TBSDAL.listSubmissions(400);
      setSubmissions(list);
    } catch {
      toast('Không tải được dữ liệu điểm từ Cloud.', 'warning');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadResults();
  }, []);

  const uniqueExams = useMemo(() => {
    const m = new Map<string, string>();
    submissions.forEach((s) => {
      if (!m.has(s.examCode)) m.set(s.examCode, s.examTitle || s.examCode);
    });
    return Array.from(m.entries());
  }, [submissions]);

  const uniqueClasses = useMemo(() => {
    return Array.from(new Set(submissions.map((s) => s.studentClass).filter(Boolean))).sort();
  }, [submissions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return submissions.filter((s) => {
      if (examFilter !== 'ALL' && s.examCode !== examFilter) return false;
      if (gradeFilter !== 'ALL' && String(s.grade) !== gradeFilter) return false;
      if (classFilter !== 'ALL' && s.studentClass !== classFilter) return false;
      if (q) {
        const hay = `${s.studentId} ${s.studentName} ${s.studentClass} ${s.examCode} ${s.examTitle}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [submissions, examFilter, gradeFilter, classFilter, search]);

  const stats = useMemo(() => {
    if (filtered.length === 0) {
      return { count: 0, avg: 0, max: 0, min: 0, passRate: 0, buckets: [0, 0, 0, 0, 0] };
    }
    const scores = filtered.map((s) => s.score);
    const sum = scores.reduce((a, b) => a + b, 0);
    const pass = scores.filter((sc) => sc >= 5).length;
    const buckets = [0, 0, 0, 0, 0]; // <5, 5-6.49, 6.5-7.99, 8-8.99, 9-10
    scores.forEach((sc) => {
      if (sc < 5) buckets[0]++;
      else if (sc < 6.5) buckets[1]++;
      else if (sc < 8) buckets[2]++;
      else if (sc < 9) buckets[3]++;
      else buckets[4]++;
    });
    return {
      count: filtered.length,
      avg: sum / filtered.length,
      max: Math.max(...scores),
      min: Math.min(...scores),
      passRate: (pass / filtered.length) * 100,
      buckets,
    };
  }, [filtered]);

  // Question-level miss-rate analysis (when breakdown data exists)
  const hardQuestions = useMemo(() => {
    const tracker = new Map<string, { label: string; total: number; correct: number }>();
    filtered.forEach((s) => {
      if (!s.breakdown) return;
      (['round1', 'round2', 'round3'] as const).forEach((rk, pIdx) => {
        const partLabel = pIdx === 0 ? 'P.I' : pIdx === 1 ? 'P.II' : 'P.III';
        (s.breakdown?.[rk] || []).forEach((b, qi) => {
          const key = `${rk}_${qi}`;
          const cur = tracker.get(key) || { label: `${partLabel} - Câu ${qi + 1}`, total: 0, correct: 0 };
          cur.total += 1;
          if (b.isCorrect) cur.correct += 1;
          tracker.set(key, cur);
        });
      });
    });
    return Array.from(tracker.values())
      .map((x) => ({ ...x, rate: x.total > 0 ? Math.round((x.correct / x.total) * 100) : 0 }))
      .sort((a, b) => a.rate - b.rate)
      .slice(0, 8);
  }, [filtered]);

  const exportExcel = () => {
    const rows = filtered.map((s, idx) => ({
      STT: idx + 1,
      MaHS: s.studentId,
      HoTen: s.studentName,
      Lop: s.studentClass,
      Khoi: s.grade,
      MaDe: s.examCode,
      TenDe: s.examTitle,
      PhanI: s.scoreR1,
      PhanII: s.scoreR2,
      PhanIII: s.scoreR3,
      TongDiem: Number(s.score.toFixed(2)),
      XacThuc: s.verifiedAccount ? 'Tài khoản GV cấp' : 'Tự nhập',
      ViPham: s.violations,
      ThoiGianNop: new Date(s.submittedAt).toLocaleString('vi-VN'),
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'BangDiem');
    XLSX.writeFile(wb, `BangDiem_EduMathTBS_${examFilter}_${Date.now()}.xlsx`);
    toast(`Đã xuất ${rows.length} dòng điểm ra tệp Excel (.xlsx)!`, 'success');
  };

  const handleDeleteSub = async (s: SubmissionRecord) => {
    if (!window.confirm(`Xóa bài nộp của ${s.studentName} (${s.examCode} - ${s.score.toFixed(2)}đ)?`)) return;
    await TBSDAL.deleteSubmission(s.id);
    setSubmissions((prev) => prev.filter((x) => x.id !== s.id));
    toast('Đã xóa bài nộp!', 'info');
  };

  const bucketLabels = [
    { name: 'Chưa đạt (< 5.0)', color: 'bg-rose-500' },
    { name: 'Trung bình (5.0 – 6.4)', color: 'bg-amber-500' },
    { name: 'Khá (6.5 – 7.9)', color: 'bg-sky-500' },
    { name: 'Giỏi (8.0 – 8.9)', color: 'bg-indigo-600' },
    { name: 'Xuất sắc (9.0 – 10)', color: 'bg-emerald-500' },
  ];

  return (
    <div className="space-y-5">
      {/* Filter Toolbar */}
      <div className="tbs-glass rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={examFilter}
            onChange={(e) => setExamFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold max-w-[230px]"
          >
            <option value="ALL">Tất cả mã đề ({uniqueExams.length})</option>
            {uniqueExams.map(([code, title]) => (
              <option key={code} value={code}>
                [{code}] {title}
              </option>
            ))}
          </select>
          <select
            value={gradeFilter}
            onChange={(e) => setGradeFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
          >
            <option value="ALL">Mọi khối</option>
            {['12', '11', '10', '9', '8', '7', '6'].map((g) => (
              <option key={g} value={g}>
                Khối {g}
              </option>
            ))}
          </select>
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
          >
            <option value="ALL">Mọi lớp</option>
            {uniqueClasses.map((c) => (
              <option key={c} value={c}>
                Lớp {c}
              </option>
            ))}
          </select>
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm SBD, họ tên..."
              className="pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 w-44"
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadResults}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Tải lại
          </button>
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={exportExcel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold tbs-btn-emerald disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" /> Xuất Excel (.xlsx)
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="tbs-glass rounded-2xl p-4 flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-slate-500">Tổng bài nộp</div>
            <div className="text-2xl font-black text-slate-900 dark:text-white">{stats.count}</div>
          </div>
        </div>
        <div className="tbs-glass rounded-2xl p-4 flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-sky-100 dark:bg-sky-950 text-sky-600 flex items-center justify-center">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-slate-500">Điểm trung bình</div>
            <div className="text-2xl font-black text-sky-600 dark:text-sky-400">{stats.avg.toFixed(2)}</div>
          </div>
        </div>
        <div className="tbs-glass rounded-2xl p-4 flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-amber-100 dark:bg-amber-950 text-amber-600 flex items-center justify-center">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-slate-500">Cao nhất / Thấp nhất</div>
            <div className="text-xl font-black text-slate-900 dark:text-white">
              {stats.max.toFixed(2)} <span className="text-xs text-slate-400">/ {stats.min.toFixed(2)}</span>
            </div>
          </div>
        </div>
        <div className="tbs-glass rounded-2xl p-4 flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-slate-500">Tỷ lệ đạt (≥ 5.0đ)</div>
            <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400">{stats.passRate.toFixed(0)}%</div>
          </div>
        </div>
      </div>

      {/* Score Distribution Chart + Hardest Questions Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="tbs-glass rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-extrabold flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-indigo-600" /> Phổ Điểm Chi Tiết (5 Mức Đánh Giá)
          </h3>
          <div className="space-y-2.5 text-xs">
            {bucketLabels.map((b, i) => {
              const cnt = stats.buckets[i];
              const pct = stats.count > 0 ? Math.round((cnt / stats.count) * 100) : 0;
              return (
                <div key={b.name} className="space-y-1">
                  <div className="flex justify-between font-bold">
                    <span className="text-slate-600 dark:text-slate-300">{b.name}</span>
                    <span>
                      {cnt} bài ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className={`h-full rounded-full ${b.color} transition-all duration-500`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="tbs-glass rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-extrabold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-500" /> Thống Kê Câu Học Sinh Hay Sai Nhất
          </h3>
          {hardQuestions.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              Chưa có dữ liệu phân tích chi tiết từng câu (hệ thống tự tổng hợp từ các bài nộp mới chuẩn V4).
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              {hardQuestions.map((hq) => (
                <div
                  key={hq.label}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/60 space-y-1.5"
                >
                  <div className="flex justify-between font-bold">
                    <span>{hq.label}</span>
                    <span className={hq.rate < 50 ? 'text-rose-600' : 'text-emerald-600'}>{hq.rate}% đúng</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${hq.rate < 50 ? 'bg-rose-500' : hq.rate < 75 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                      style={{ width: `${hq.rate}%` }}
                    />
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {hq.correct}/{hq.total} lượt đúng
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Detailed Submissions Table */}
      <div className="tbs-glass rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-slate-100/90 dark:bg-slate-800/90">
              <tr className="text-slate-600 dark:text-slate-300">
                <th className="py-3 px-3">#</th>
                <th className="py-3 px-3">Học sinh</th>
                <th className="py-3 px-3">Xác thực</th>
                <th className="py-3 px-3">Lớp / Khối</th>
                <th className="py-3 px-3">Mã đề</th>
                <th className="py-3 px-3 text-right">P.I / P.II / P.III</th>
                <th className="py-3 px-3 text-right">Tổng điểm</th>
                <th className="py-3 px-3 text-center">Vi phạm</th>
                <th className="py-3 px-3">Thời gian nộp</th>
                <th className="py-3 px-3 text-center">Xóa</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={10} className="py-10 text-center text-slate-400 animate-pulse">
                    Đang tải bảng điểm từ Firestore...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-10 text-center text-slate-400">
                    Chưa có bài nộp nào khớp với bộ lọc hiện tại.
                  </td>
                </tr>
              ) : (
                filtered.map((s, idx) => (
                  <tr key={s.id} className="border-t border-slate-100 dark:border-slate-800 hover:bg-indigo-50/40 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 font-bold">{idx + 1}</td>
                    <td className="py-2.5 px-3 font-bold">
                      {s.studentName} <span className="font-mono text-slate-400 font-normal">({s.studentId})</span>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {s.verifiedAccount ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                          <ShieldCheck className="w-3 h-3" /> Tài khoản
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          Tự nhập
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      {s.studentClass} <span className="text-slate-400">(K{s.grade})</span>
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold text-indigo-600">{s.examCode}</td>
                    <td className="py-2.5 px-3 text-right text-slate-500">
                      {s.scoreR1} / {s.scoreR2} / {s.scoreR3}
                    </td>
                    <td className="py-2.5 px-3 text-right font-black text-emerald-600 dark:text-emerald-400">
                      {s.score.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-full font-bold ${
                          s.violations > 0 ? 'bg-rose-100 text-rose-700' : 'text-slate-400'
                        }`}
                      >
                        {s.violations}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-500 whitespace-nowrap">
                      {isNaN(Date.parse(s.submittedAt))
                        ? s.submittedAt
                        : new Date(s.submittedAt).toLocaleString('vi-VN')}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <button
                        type="button"
                        onClick={() => handleDeleteSub(s)}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950"
                        title="Xóa bài nộp"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
