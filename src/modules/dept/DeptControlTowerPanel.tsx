/**
 * =========================================================================
 * DEPT CONTROL TOWER PANEL (App 6 — Tháp Điều Hành Tổ Trưởng Toán – Tin)
 * =========================================================================
 * Preserves & upgrades MY STUDENTS TBS Control Tower:
 *  - 4-Stage VCNV Funnel metrics across all LMS students
 *  - Stalled Student Alerts (>7 days inactive)
 *  - Inline Tổ trưởng Directives (`setDirective`) synced to LMS IndexedDB
 *  - 1-Click Parent Report Generator (Zalo concise / Formal letter)
 *  - Monthly Closing Snapshot archived in `idb.lmsBlobs`
 * =========================================================================
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CalendarCheck,
  Check,
  Copy,
  MessageSquare,
  Send,
  Sparkles,
  Users,
} from 'lucide-react';
import { idb } from '@core/idb-store';
import { navigateToSubApp } from '@core/sync-bus';
import { useAuthStore } from '@/stores/auth-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { useLmsStore } from '@modules/lms/lms-store';
import {
  FOUNDATIONAL_SKILLS,
  analyzeBottlenecks,
  computeStudentStage,
  type LmsStudentProfile,
} from '@modules/lms/lms-skills-data';

const SNAPSHOT_KEY = 'tbs_dept_monthly_snapshots_v5';

export interface MonthlyDeptSnapshot {
  id: string;
  monthLabel: string;
  capturedAt: string;
  capturedBy: string;
  totalStudents: number;
  stageCounts: [number, number, number, number];
  stalledCount: number;
  avgMasteryPct: number;
  note: string;
}

export function daysSinceDate(isoDate?: string, nowMs = Date.now()): number {
  if (!isoDate) return 99;
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return 99;
  return Math.max(0, Math.floor((nowMs - ts) / 86_400_000));
}

export function buildParentProgressReport(
  student: LmsStudentProfile,
  style: 'zalo' | 'formal'
): string {
  const latestScore = student.weeklyScores.length
    ? student.weeklyScores[student.weeklyScores.length - 1].score
    : 4.5;
  const stage = computeStudentStage(student.mastery, latestScore);
  const bottlenecks = analyzeBottlenecks(student.mastery);
  const weakNames = bottlenecks
    .slice(0, 3)
    .map((b) => `${b.skill.id} (${b.skill.name})`)
    .join(', ');
  const avgM =
    FOUNDATIONAL_SKILLS.reduce((s, sk) => s + (student.mastery[sk.id] ?? 1), 0) /
    FOUNDATIONAL_SKILLS.length;
  const pct = Math.round((avgM / 3) * 100);
  const pendingErrors = student.errorNotebook.filter((e) => !e.mastered).length;

  if (style === 'zalo') {
    return [
      `📌 CẬP NHẬT HỌC TẬP TOÁN — ${student.name} (Lớp ${student.className})`,
      `• Chặng hiện tại: Tầng ${stage.stage}/4 — ${stage.shortName}`,
      `• Độ vững 16 kỹ năng gốc: ${pct}% (${student.microWins} chuỗi hoàn thành nhỏ)`,
      `• Sổ lỗi sai đang ôn phục thù: ${pendingErrors} câu`,
      weakNames ? `• Trọng tâm cần vá gốc tuần tới: ${weakNames}` : '• Đã vững đều các kỹ năng nền tảng!',
      student.directive?.text ? `• Ghi chú của GV / Tổ Toán: ${student.directive.text}` : '',
      `🙏 Kính mong Phụ huynh nhắc con dành 15 phút/ngày ôn bài trên Cổng LMS Toán TBS.`,
    ]
      .filter(Boolean)
      .join('\n');
  }

  return [
    `TRƯỜNG TH - THCS - THPT THANH BÌNH — TỔ CHUYÊN MÔN TOÁN – TIN`,
    `PHIẾU THÔNG BÁO TIẾN ĐỘ PHỤ ĐẠO TOÁN GỐC`,
    `Kính gửi: Quý Phụ huynh em ${student.name} — Lớp ${student.className}`,
    ``,
    `1. Đánh giá hiện trạng:`,
    `   - Mức độ tiến bộ (Mô hình VCNV 4 tầng): Chặng ${stage.stage}/4 (${stage.name}).`,
    `   - Chỉ số làm chủ 16 kỹ năng nền tảng: ${pct}% (Hoạt động gần nhất: ${student.lastActivityDate || 'Chưa cập nhật'}).`,
    `   - Số bài toán trong Sổ lỗi sai đang chờ chinh phục lại: ${pendingErrors} bài.`,
    ``,
    `2. Định hướng bồi dưỡng trong tuần tới:`,
    weakNames
      ? `   - Ưu tiên củng cố trực tiếp các nút thắt gốc: ${weakNames}.`
      : `   - Duy trì phong độ luyện đề tổng hợp chuẩn GDPT 2018.`,
    student.directive?.text ? `   - Chỉ đạo chuyên môn: ${student.directive.text}` : '',
    ``,
    `Trân trọng cảm ơn sự đồng hành của Quý Phụ huynh!`,
  ]
    .filter((line) => line !== undefined)
    .join('\n');
}

export const DeptControlTowerPanel: React.FC = () => {
  const { session } = useAuthStore();
  const { toast } = useWorkspaceStore();
  const { students, hydrated, hydrate, setDirective } = useLmsStore();

  const [directiveDrafts, setDirectiveDrafts] = useState<Record<string, string>>({});
  const [reportStudent, setReportStudent] = useState<LmsStudentProfile | null>(null);
  const [reportStyle, setReportStyle] = useState<'zalo' | 'formal'>('zalo');
  const [copiedReport, setCopiedReport] = useState(false);

  const [snapshots, setSnapshots] = useState<MonthlyDeptSnapshot[]>([]);
  const [snapshotNote, setSnapshotNote] = useState('');

  useEffect(() => {
    if (!hydrated) hydrate();
    idb.lmsBlobs
      .get(SNAPSHOT_KEY)
      .then((row) => {
        if (row?.dataJson) setSnapshots(JSON.parse(row.dataJson) as MonthlyDeptSnapshot[]);
      })
      .catch(() => {});
  }, [hydrated, hydrate]);

  const metrics = useMemo(() => {
    const counts: [number, number, number, number] = [0, 0, 0, 0];
    const stalled: LmsStudentProfile[] = [];
    let sumPct = 0;

    students.forEach((st) => {
      const latestScore = st.weeklyScores.length ? st.weeklyScores[st.weeklyScores.length - 1].score : 4.5;
      const stage = computeStudentStage(st.mastery, latestScore);
      counts[Math.min(3, Math.max(0, stage.stage - 1))] += 1;
      if (daysSinceDate(st.lastActivityDate) >= 7) {
        stalled.push(st);
      }
      const avg =
        FOUNDATIONAL_SKILLS.reduce((s, sk) => s + (st.mastery[sk.id] ?? 1), 0) /
        FOUNDATIONAL_SKILLS.length;
      sumPct += (avg / 3) * 100;
    });

    return {
      stageCounts: counts,
      stalled,
      avgMasteryPct: students.length ? Math.round(sumPct / students.length) : 0,
    };
  }, [students]);

  const handleSaveDirective = (studentId: string) => {
    const text = (directiveDrafts[studentId] ?? '').trim();
    if (!text) return;
    setDirective(studentId, text, session?.displayName || 'Tổ trưởng Toán – Tin');
    toast('✅ Đã lưu chỉ đạo Tổ trưởng — đồng bộ ngay sang App LMS Toán Gốc!', 'success');
  };

  const handleCloseMonth = async () => {
    const now = new Date();
    const snap: MonthlyDeptSnapshot = {
      id: `snap_${Date.now().toString(36)}`,
      monthLabel: `Tháng ${now.getMonth() + 1}/${now.getFullYear()}`,
      capturedAt: now.toISOString(),
      capturedBy: session?.displayName || 'Tổ trưởng',
      totalStudents: students.length,
      stageCounts: metrics.stageCounts,
      stalledCount: metrics.stalled.length,
      avgMasteryPct: metrics.avgMasteryPct,
      note: snapshotNote.trim() || 'Chốt sổ tiến độ định kỳ Tổ Toán – Tin.',
    };
    const next = [snap, ...snapshots].slice(0, 24);
    setSnapshots(next);
    setSnapshotNote('');
    await idb.lmsBlobs.put({
      key: SNAPSHOT_KEY,
      dataJson: JSON.stringify(next),
      updatedAt: now.toISOString(),
    });
    toast(`📅 Đã chốt sổ ${snap.monthLabel} vào kho lưu trữ Tổ chuyên môn!`, 'success');
  };

  const reportText = useMemo(
    () => (reportStudent ? buildParentProgressReport(reportStudent, reportStyle) : ''),
    [reportStudent, reportStyle]
  );

  return (
    <div className="space-y-5 text-xs">
      {/* 4-Stage VCNV Funnel KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { label: 'Chặng 1 · Nhận diện gốc', count: metrics.stageCounts[0], accent: 'border-rose-500 text-rose-700 dark:text-rose-300' },
          { label: 'Chặng 2 · Vá lỗ hổng', count: metrics.stageCounts[1], accent: 'border-amber-500 text-amber-700 dark:text-amber-300' },
          { label: 'Chặng 3 · Phục thù lỗi', count: metrics.stageCounts[2], accent: 'border-indigo-500 text-indigo-700 dark:text-indigo-300' },
          { label: 'Chặng 4 · Vững vàng', count: metrics.stageCounts[3], accent: 'border-emerald-500 text-emerald-700 dark:text-emerald-300' },
          { label: 'Độ vững TB toàn nhóm', count: `${metrics.avgMasteryPct}%`, accent: 'border-cyan-500 text-cyan-700 dark:text-cyan-300' },
        ].map((card) => (
          <div key={card.label} className={`tbs-glass rounded-2xl p-4 border-t-4 ${card.accent}`}>
            <div className="text-[11px] font-bold text-slate-500">{card.label}</div>
            <div className="text-2xl font-black mt-1">{card.count}</div>
          </div>
        ))}
      </div>

      {/* Stalled Student Alert Banner */}
      {metrics.stalled.length > 0 && (
        <div className="rounded-2xl p-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-rose-900 dark:text-rose-200">
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-black text-sm">
                Cảnh Báo Chậm Tiến Độ: {metrics.stalled.length} học sinh chưa tương tác ≥ 7 ngày
              </div>
              <div className="mt-0.5">
                {metrics.stalled.map((s) => `${s.name} (${s.className} · ${daysSinceDate(s.lastActivityDate)} ngày)`).join(' • ')}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigateToSubApp('lms')}
            className="px-3.5 py-2 rounded-xl bg-rose-600 text-white font-extrabold"
          >
            Mở Phòng Học LMS →
          </button>
        </div>
      )}

      {/* Per-Student Directive Table */}
      <div className="tbs-glass rounded-3xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-black text-sm flex items-center gap-2">
            <Users className="w-4 h-4 text-indigo-600" /> Bảng Theo Dõi Học Sinh &amp; Chỉ Đạo Tổ Trưởng ({students.length} HS)
          </h2>
          <span className="text-[11px] text-slate-500">Đồng bộ trực tiếp hai chiều với App 1 (`lms.html`)</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b dark:border-slate-800 text-slate-500">
                <th className="py-2 px-3">Học sinh</th>
                <th className="py-2 px-3">Tầng VCNV</th>
                <th className="py-2 px-3">Nút thắt gốc #1</th>
                <th className="py-2 px-3">Lỗi chưa phục thù</th>
                <th className="py-2 px-3 min-w-[260px]">Chỉ đạo Tổ trưởng</th>
                <th className="py-2 px-3 text-right">Báo cáo PH</th>
              </tr>
            </thead>
            <tbody>
              {students.map((st) => {
                const latestScore = st.weeklyScores.length ? st.weeklyScores[st.weeklyScores.length - 1].score : 4.5;
                const stage = computeStudentStage(st.mastery, latestScore);
                const topBn = analyzeBottlenecks(st.mastery)[0];
                const pendingErr = st.errorNotebook.filter((e) => !e.mastered).length;
                const staleDays = daysSinceDate(st.lastActivityDate);
                return (
                  <tr key={st.id} className="border-b border-slate-100 dark:border-slate-800/70 align-top">
                    <td className="py-2.5 px-3">
                      <div className="font-black text-slate-900 dark:text-white">{st.name}</div>
                      <div className="text-[11px] text-slate-500">
                        Lớp {st.className} • {staleDays >= 7 ? <span className="text-rose-600 font-bold">Chậm {staleDays} ngày</span> : `Hoạt động ${staleDays}d trước`}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded-lg bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200 font-extrabold">
                        Tầng {stage.stage}/4 · {stage.shortName}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      {topBn ? (
                        <span className="font-bold text-rose-700 dark:text-rose-300">
                          {topBn.skill.id}: {topBn.skill.name}
                        </span>
                      ) : (
                        <span className="text-emerald-600 font-bold">Vững đều</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold">{pendingErr} câu</td>
                    <td className="py-2.5 px-3 space-y-1">
                      <div className="flex gap-1.5">
                        <input
                          value={directiveDrafts[st.id] ?? st.directive?.text ?? ''}
                          onChange={(e) => setDirectiveDrafts((d) => ({ ...d, [st.id]: e.target.value }))}
                          placeholder="Nhập chỉ đạo kèm riêng cho GVBM..."
                          className="flex-1 px-2.5 py-1.5 rounded-lg border dark:border-slate-700 bg-white dark:bg-slate-900"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveDirective(st.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-indigo-600 text-white font-bold inline-flex items-center gap-1"
                        >
                          <Send className="w-3 h-3" /> Lưu
                        </button>
                      </div>
                      {st.directive?.by && (
                        <div className="text-[10px] text-slate-400">Bởi: {st.directive.by} ({st.directive.date})</div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => setReportStudent(st)}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-bold inline-flex items-center gap-1"
                      >
                        <MessageSquare className="w-3 h-3" /> Soạn Zalo/Thư
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Parent Report Generator Drawer/Box */}
      {reportStudent && (
        <div className="tbs-glass rounded-3xl p-5 border-2 border-emerald-400 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-black text-sm flex items-center gap-2 text-emerald-700 dark:text-emerald-300">
              <Sparkles className="w-4 h-4" /> Báo Cáo Gửi Phụ Huynh — {reportStudent.name} ({reportStudent.className})
            </h3>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setReportStyle('zalo')}
                className={`px-3 py-1 rounded-lg font-bold ${reportStyle === 'zalo' ? 'bg-emerald-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}
              >
                Tin Zalo ngắn gọn
              </button>
              <button
                type="button"
                onClick={() => setReportStyle('formal')}
                className={`px-3 py-1 rounded-lg font-bold ${reportStyle === 'formal' ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}
              >
                Thư thông báo trang trọng
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(reportText);
                    setCopiedReport(true);
                    toast('📋 Đã sao chép báo cáo gửi Phụ huynh!', 'success');
                    setTimeout(() => setCopiedReport(false), 2000);
                  } catch {
                    toast('Không thể copy tự động — hãy bôi đen và Ctrl+C.', 'warning');
                  }
                }}
                className="px-3 py-1 rounded-lg bg-amber-500 text-slate-950 font-extrabold inline-flex items-center gap-1"
              >
                {copiedReport ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} Copy gửi ngay
              </button>
            </div>
          </div>
          <textarea
            readOnly
            value={reportText}
            rows={8}
            className="w-full p-3 rounded-2xl border dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs"
          />
        </div>
      )}

      {/* Monthly Closing Snapshot */}
      <div className="tbs-glass rounded-3xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-black text-sm flex items-center gap-2">
            <CalendarCheck className="w-4 h-4 text-cyan-600" /> Chốt Sổ Tháng &amp; Lưu Lịch Sử KPI Tổ Chuyên Môn
          </h3>
          <div className="flex flex-wrap gap-2">
            <input
              value={snapshotNote}
              onChange={(e) => setSnapshotNote(e.target.value)}
              placeholder="Ghi chú tổng kết tháng..."
              className="px-3 py-1.5 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 w-60"
            />
            <button
              type="button"
              onClick={handleCloseMonth}
              className="px-4 py-1.5 rounded-xl tbs-btn-primary font-extrabold inline-flex items-center gap-1"
            >
              <Activity className="w-3.5 h-3.5" /> Chốt Sổ Tháng Này
            </button>
          </div>
        </div>

        {snapshots.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {snapshots.slice(0, 6).map((sn) => (
              <div key={sn.id} className="p-3 rounded-2xl border dark:border-slate-800 space-y-1">
                <div className="flex justify-between font-black">
                  <span className="text-indigo-600">{sn.monthLabel}</span>
                  <span>{sn.avgMasteryPct}% vững gốc</span>
                </div>
                <div className="text-[11px] text-slate-500">
                  HS: {sn.totalStudents} • Tầng 1→4: [{sn.stageCounts.join(' / ')}] • Chậm: {sn.stalledCount}
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-300">{sn.note}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
