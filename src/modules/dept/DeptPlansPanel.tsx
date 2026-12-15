/**
 * =========================================================================
 * DEPT PROFESSIONAL PLANS PANEL (App 6 — PPCT KNTT, Giáo Án CV 5512 & Lịch KT CV 7991)
 * =========================================================================
 * Backed by Unified IndexedDB (`idb.deptPlans`):
 *  1. PPCT KNTT Toán 6–12 Tracker (pre-seeded, progress bars, teacher assignment)
 *  2. Giáo Án Số chuẩn Công văn 5512 (4 Hoạt động + Xuất Word .doc / In A4)
 *  3. Lịch Kiểm Tra Định Kỳ chuẩn Công văn 7991 (1-click sang BankQ / Exam)
 * =========================================================================
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  BookMarked,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Download,
  FileText,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react';
import { idb } from '@core/idb-store';
import { navigateToSubApp } from '@core/sync-bus';
import type { DeptPlanRecord } from '@core/types';
import { useAuthStore } from '@/stores/auth-store';
import { useWorkspaceStore } from '@/stores/workspace-store';

type PlanSubTab = 'ppct' | 'cv5512' | 'cv7991_schedule';

export interface Cv5512LessonContent {
  objectives: string;
  equipment: string;
  act1Warmup: string;
  act2Knowledge: string;
  act3Practice: string;
  act4Application: string;
}

export interface Cv7991ScheduleContent {
  examTerm: string;
  examDate: string;
  durationMin: number;
  structure: string;
  matrixNote: string;
}

export function buildDefaultDeptPlans(): DeptPlanRecord[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'ppct_12_c1',
      kind: 'ppct',
      grade: '12',
      title: 'Chương I: Ứng dụng đạo hàm để khảo sát và vẽ đồ thị hàm số',
      chapter: 'Chương I',
      lesson: 'Bài 1–5 (Đơn điệu, Cực trị, GTLN-GTNN, Tiệm cận, Khảo sát)',
      week: 1,
      periods: 14,
      teacherName: 'Thầy Đỗ Tiến Hùng',
      status: 'completed',
      contentJson: JSON.stringify({ note: 'Đã hoàn tất kiểm tra 15 phút & bộ đồ thị 2D tương tác.' }),
      updatedAt: now,
    },
    {
      id: 'ppct_12_c2',
      kind: 'ppct',
      grade: '12',
      title: 'Chương II: Vectơ và hệ trục tọa độ trong không gian Oxyz',
      chapter: 'Chương II',
      lesson: 'Bài 6–8 (Vectơ không gian, Tọa độ, Biểu thức tọa độ)',
      week: 6,
      periods: 10,
      teacherName: 'Thầy Đỗ Tiến Hùng',
      status: 'in_progress',
      contentJson: JSON.stringify({ note: 'Kết hợp mô hình 3D MathForge tầng 2.' }),
      updatedAt: now,
    },
    {
      id: 'ppct_11_c1',
      kind: 'ppct',
      grade: '11',
      title: 'Chương I: Hàm số lượng giác và phương trình lượng giác',
      chapter: 'Chương I',
      lesson: 'Bài 1–4 (Góc lượng giác, Công thức, Hàm số & PT lượng giác)',
      week: 1,
      periods: 12,
      teacherName: 'Tổ Toán – Tin',
      status: 'completed',
      contentJson: JSON.stringify({ note: 'Đủ học liệu Infographic & LMS.' }),
      updatedAt: now,
    },
    {
      id: 'ppct_10_c1',
      kind: 'ppct',
      grade: '10',
      title: 'Chương I: Mệnh đề và Tập hợp',
      chapter: 'Chương I',
      lesson: 'Bài 1–2 (Mệnh đề, Tập hợp và các phép toán)',
      week: 1,
      periods: 7,
      teacherName: 'Tổ Toán – Tin',
      status: 'completed',
      contentJson: JSON.stringify({ note: '' }),
      updatedAt: now,
    },
    {
      id: 'ppct_9_c1',
      kind: 'ppct',
      grade: '9',
      title: 'Chương I: Phương trình và hệ hai phương trình bậc nhất hai ẩn',
      chapter: 'Chương I',
      lesson: 'Bài 1–3 (Khái niệm, Giải hệ PT & Giải bài toán bằng lập hệ)',
      week: 1,
      periods: 10,
      teacherName: 'Tổ Toán – Tin',
      status: 'in_progress',
      contentJson: JSON.stringify({ note: 'Trọng tâm ôn tuyển sinh vào 10.' }),
      updatedAt: now,
    },
    {
      id: 'cv5512_demo_12',
      kind: 'cv5512',
      grade: '12',
      title: 'KHBD CV 5512 — Bài 1: Tính đơn điệu và cực trị của hàm số (KNTT 12)',
      chapter: 'Chương I',
      lesson: 'Tiết 1–3',
      periods: 3,
      teacherName: 'Thầy Đỗ Tiến Hùng',
      status: 'completed',
      contentJson: JSON.stringify({
        objectives:
          'Nhận biết tính đồng biến, nghịch biến và điểm cực trị qua bảng biến thiên/đồ thị; vận dụng đạo hàm tìm khoảng đơn điệu & bài toán tối ưu thực tiễn.',
        equipment: 'Máy chiếu, Bảng Trắng Vô Cực TBS, Đồ thị 2D tham số m (Math Visual Studio), Phiếu học tập A4.',
        act1Warmup: 'Hoạt động 1 (Khởi động - 7 phút): Trò chơi nhanh 4 câu Đấu trường Kahoot đọc đồ thị nhiệt độ theo thời gian.',
        act2Knowledge: 'Hoạt động 2 (Hình thành kiến thức - 20 phút): Khám phá định lí dấu f\'(x) và quy tắc lập bảng biến thiên chuẩn tkz-tab.',
        act3Practice: 'Hoạt động 3 (Luyện tập - 12 phút): Giải bài tập 3 bậc (NB → TH → VD), nhận diện bẫy cực trị tại điểm đạo hàm không đổi dấu.',
        act4Application: 'Hoạt động 4 (Vận dụng - 6 phút): Bài toán tối ưu thể tích hộp không nắp & giao nhiệm vụ MathForge 3D Tầng 1 về nhà.',
      } satisfies Cv5512LessonContent),
      updatedAt: now,
    },
    {
      id: 'cv7991_ghk1_12',
      kind: 'cv7991_schedule',
      grade: '12',
      title: 'Kiểm tra Giữa Học Kỳ I — Toán 12 (Chuẩn CV 7991 · 4 Phần)',
      chapter: 'Chương I & II',
      week: 9,
      periods: 2,
      teacherName: 'Tổ Toán – Tin TBS',
      status: 'planned',
      contentJson: JSON.stringify({
        examTerm: 'Giữa Học Kỳ I',
        examDate: '2026-11-05',
        durationMin: 90,
        structure: '12 TN (3,0đ) + 4 Đ/S (4,0đ) + 6 TLN (3,0đ) — hoặc tích hợp Tự luận CV 7991',
        matrixNote: 'Tỷ lệ 40% NB – 30% TH – 20% VD – 10% VDC; trộn 4 mã đề + chấm OMR 3×3.',
      } satisfies Cv7991ScheduleContent),
      updatedAt: now,
    },
  ];
}

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\n/g, '<br/>');
}

export function buildCv5512DocumentHtml(plan: DeptPlanRecord, content: Cv5512LessonContent): string {
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>${escapeHtml(plan.title)}</title>
<style>
  body { font-family: "Times New Roman", serif; font-size: 13pt; line-height: 1.5; margin: 18mm; color: #111827; }
  h1 { text-align: center; font-size: 15pt; text-transform: uppercase; margin-bottom: 4px; }
  h2 { font-size: 13pt; margin-top: 14px; color: #1e3a8a; border-bottom: 1px solid #cbd5e1; padding-bottom: 3px; }
  .meta { text-align: center; font-style: italic; margin-bottom: 14px; }
  .box { border: 1px solid #94a3b8; padding: 10px 12px; border-radius: 4px; margin-top: 6px; }
</style></head><body>
  <div><b>TRƯỜNG TH - THCS - THPT THANH BÌNH</b> — TỔ TOÁN – TIN</div>
  <h1>KẾ HOẠCH BÀI DẠY (CHUẨN CÔNG VĂN 5512/BGDĐT)</h1>
  <div class="meta">${escapeHtml(plan.title)} • Khối ${escapeHtml(plan.grade)} • Số tiết: ${plan.periods || 2} • GV: ${escapeHtml(plan.teacherName || 'Tổ Toán – Tin')}</div>
  <h2>I. MỤC TIÊU BÀI HỌC (KIẾN THỨC, NĂNG LỰC, PHẨM CHẤT)</h2>
  <div class="box">${escapeHtml(content.objectives)}</div>
  <h2>II. THIẾT BỊ DẠY HỌC VÀ HỌC LIỆU SỐ</h2>
  <div class="box">${escapeHtml(content.equipment)}</div>
  <h2>III. TIẾN TRÌNH DẠY HỌC (4 HOẠT ĐỘNG)</h2>
  <div class="box"><b>1. Hoạt động Khởi động:</b><br/>${escapeHtml(content.act1Warmup)}</div>
  <div class="box"><b>2. Hoạt động Hình thành kiến thức mới:</b><br/>${escapeHtml(content.act2Knowledge)}</div>
  <div class="box"><b>3. Hoạt động Luyện tập:</b><br/>${escapeHtml(content.act3Practice)}</div>
  <div class="box"><b>4. Hoạt động Vận dụng:</b><br/>${escapeHtml(content.act4Application)}</div>
</body></html>`;
}

export const DeptPlansPanel: React.FC = () => {
  const { session } = useAuthStore();
  const { toast } = useWorkspaceStore();

  const [subTab, setSubTab] = useState<PlanSubTab>('ppct');
  const [plans, setPlans] = useState<DeptPlanRecord[]>([]);
  const [gradeFilter, setGradeFilter] = useState<string>('ALL');

  // Quick Add PPCT state
  const [ppctGrade, setPpctGrade] = useState('12');
  const [ppctTitle, setPpctTitle] = useState('');
  const [ppctLesson, setPpctLesson] = useState('');
  const [ppctPeriods, setPpctPeriods] = useState(6);

  // CV 5512 Editor state
  const [edit5512Id, setEdit5512Id] = useState<string | null>(null);
  const [f5512Title, setF5512Title] = useState('');
  const [f5512Grade, setF5512Grade] = useState('12');
  const [f5512Periods, setF5512Periods] = useState(2);
  const [f5512Body, setF5512Body] = useState<Cv5512LessonContent>({
    objectives: '',
    equipment: 'Bảng Trắng Vô Cực TBS, máy chiếu, bộ câu hỏi tương tác.',
    act1Warmup: '',
    act2Knowledge: '',
    act3Practice: '',
    act4Application: '',
  });

  // CV 7991 Schedule Add state
  const [schGrade, setSchGrade] = useState('12');
  const [schTitle, setSchTitle] = useState('');
  const [schDate, setSchDate] = useState('2026-12-20');
  const [schDur, setSchDur] = useState(90);
  const [schStructure, setSchStructure] = useState('12 TN + 4 Đ/S + 6 TLN (Chuẩn CV 7991)');

  const loadPlans = async () => {
    let rows = await idb.deptPlans.toArray();
    if (rows.length === 0) {
      const defaults = buildDefaultDeptPlans();
      await idb.deptPlans.bulkPut(defaults);
      rows = defaults;
    }
    setPlans(rows.sort((a, b) => Number(b.grade) - Number(a.grade) || (a.week || 0) - (b.week || 0)));
  };

  useEffect(() => {
    loadPlans().catch(() => {});
  }, []);

  const visiblePlans = useMemo(
    () =>
      plans.filter(
        (p) => p.kind === subTab && (gradeFilter === 'ALL' || p.grade === gradeFilter)
      ),
    [plans, subTab, gradeFilter]
  );

  const ppctProgress = useMemo(() => {
    const ppctAll = plans.filter((p) => p.kind === 'ppct');
    const done = ppctAll.filter((p) => p.status === 'completed').length;
    return ppctAll.length ? Math.round((done / ppctAll.length) * 100) : 0;
  }, [plans]);

  const cycleStatus = async (plan: DeptPlanRecord) => {
    const order: DeptPlanRecord['status'][] = ['planned', 'in_progress', 'completed'];
    const nextStatus = order[(order.indexOf(plan.status) + 1) % order.length];
    await idb.deptPlans.put({ ...plan, status: nextStatus, updatedAt: new Date().toISOString() });
    await loadPlans();
  };

  const handleAddPpct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ppctTitle.trim()) return;
    await idb.deptPlans.put({
      id: `ppct_${Date.now().toString(36)}`,
      kind: 'ppct',
      grade: ppctGrade,
      title: ppctTitle.trim(),
      lesson: ppctLesson.trim() || 'Chuẩn SGK KNTT',
      periods: ppctPeriods,
      teacherName: session?.displayName || 'Tổ Toán – Tin',
      status: 'planned',
      contentJson: '{}',
      updatedAt: new Date().toISOString(),
    });
    setPpctTitle('');
    setPpctLesson('');
    await loadPlans();
    toast('✅ Đã thêm mục PPCT mới!', 'success');
  };

  const handleSave5512 = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f5512Title.trim()) {
      toast('Vui lòng nhập tên Kế hoạch bài dạy CV 5512.', 'warning');
      return;
    }
    const id = edit5512Id || `cv5512_${Date.now().toString(36)}`;
    await idb.deptPlans.put({
      id,
      kind: 'cv5512',
      grade: f5512Grade,
      title: f5512Title.trim(),
      periods: f5512Periods,
      teacherName: session?.displayName || 'Tổ Toán – Tin',
      status: 'completed',
      contentJson: JSON.stringify(f5512Body),
      updatedAt: new Date().toISOString(),
    });
    setEdit5512Id(null);
    setF5512Title('');
    await loadPlans();
    toast('💾 Đã lưu Giáo án số CV 5512 vào kho Tổ chuyên môn!', 'success');
  };

  const handleExport5512 = (plan: DeptPlanRecord, mode: 'doc' | 'print') => {
    let body: Cv5512LessonContent;
    try {
      body = JSON.parse(plan.contentJson) as Cv5512LessonContent;
    } catch {
      body = { objectives: '', equipment: '', act1Warmup: '', act2Knowledge: '', act3Practice: '', act4Application: '' };
    }
    const html = buildCv5512DocumentHtml(plan, body);
    if (mode === 'print') {
      const win = window.open('', '_blank', 'width=900,height=740');
      if (win) {
        win.document.write(html);
        win.document.close();
        win.focus();
        setTimeout(() => win.print(), 300);
      }
      return;
    }
    const blob = new Blob(['\uFEFF' + html], { type: 'application/msword;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `KHBD_CV5512_Khoi${plan.grade}_${plan.id}.doc`;
    a.click();
    URL.revokeObjectURL(a.href);
    toast('📄 Đã xuất Giáo án CV 5512 ra tệp Word (.doc)!', 'success');
  };

  const handleAddSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schTitle.trim()) return;
    await idb.deptPlans.put({
      id: `cv7991_${Date.now().toString(36)}`,
      kind: 'cv7991_schedule',
      grade: schGrade,
      title: schTitle.trim(),
      teacherName: session?.displayName || 'Tổ Toán – Tin',
      status: 'planned',
      contentJson: JSON.stringify({
        examTerm: 'Định kỳ',
        examDate: schDate,
        durationMin: schDur,
        structure: schStructure,
        matrixNote: 'Chuẩn ma trận & đặc tả CV 7991/BGDĐT.',
      } satisfies Cv7991ScheduleContent),
      updatedAt: new Date().toISOString(),
    });
    setSchTitle('');
    await loadPlans();
    toast('📅 Đã thêm lịch kiểm tra CV 7991!', 'success');
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Sub-navigation */}
      <div className="tbs-glass rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['ppct', `1. PPCT KNTT Toán 6–12 (Hoàn thành ${ppctProgress}%)`, ClipboardList],
              ['cv5512', '2. Giáo Án Số CV 5512 (4 Hoạt động)', BookMarked],
              ['cv7991_schedule', '3. Lịch Kiểm Tra Định Kỳ CV 7991', CalendarDays],
            ] as Array<[PlanSubTab, string, React.ElementType]>
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-extrabold ${
                subTab === id ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {label}
            </button>
          ))}
        </div>
        <select
          value={gradeFilter}
          onChange={(e) => setGradeFilter(e.target.value)}
          className="px-2.5 py-1.5 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
        >
          <option value="ALL">Tất cả khối 6–12</option>
          {['12', '11', '10', '9', '8', '7', '6'].map((g) => (
            <option key={g} value={g}>Khối {g}</option>
          ))}
        </select>
      </div>

      {/* SUBTAB 1: PPCT KNTT */}
      {subTab === 'ppct' && (
        <div className="space-y-3">
          <form onSubmit={handleAddPpct} className="tbs-glass rounded-2xl p-4 flex flex-wrap items-center gap-2">
            <select value={ppctGrade} onChange={(e) => setPpctGrade(e.target.value)} className="px-2.5 py-1.5 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 font-bold">
              {['12', '11', '10', '9', '8', '7', '6'].map((g) => <option key={g} value={g}>Khối {g}</option>)}
            </select>
            <input value={ppctTitle} onChange={(e) => setPpctTitle(e.target.value)} placeholder="Tên chương / chuyên đề PPCT..." className="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900" />
            <input value={ppctLesson} onChange={(e) => setPpctLesson(e.target.value)} placeholder="Bài học / tiết chi tiết..." className="flex-1 min-w-[160px] px-3 py-1.5 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900" />
            <input type="number" min={1} max={40} value={ppctPeriods} onChange={(e) => setPpctPeriods(Number(e.target.value))} className="w-20 px-2.5 py-1.5 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 font-bold" title="Số tiết" />
            <button type="submit" className="px-3.5 py-1.5 rounded-xl tbs-btn-primary font-extrabold inline-flex items-center gap-1">
              <Plus className="w-3.5 h-3.5" /> Thêm PPCT
            </button>
          </form>

          <div className="space-y-2">
            {visiblePlans.map((p) => (
              <div key={p.id} className="tbs-glass rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-lg bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200 font-black">Toán {p.grade}</span>
                    <span className="font-black text-sm">{p.title}</span>
                  </div>
                  <div className="text-slate-500">{p.lesson} • {p.periods || 0} tiết • GV: {p.teacherName}</div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => cycleStatus(p)}
                    className={`px-3 py-1.5 rounded-xl font-extrabold inline-flex items-center gap-1 ${
                      p.status === 'completed'
                        ? 'bg-emerald-600 text-white'
                        : p.status === 'in_progress'
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-200 dark:bg-slate-800'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {p.status === 'completed' ? 'Đã hoàn thành' : p.status === 'in_progress' ? 'Đang giảng dạy' : 'Kế hoạch'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await idb.deptPlans.delete(p.id);
                      await loadPlans();
                    }}
                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUBTAB 2: CV 5512 LESSON PLANS */}
      {subTab === 'cv5512' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <form onSubmit={handleSave5512} className="lg:col-span-6 tbs-glass rounded-2xl p-4 space-y-2.5">
            <h3 className="font-black text-sm flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-indigo-600" /> Soạn Kế Hoạch Bài Dạy Chuẩn CV 5512 (4 Hoạt Động)
            </h3>
            <div className="flex gap-2">
              <select value={f5512Grade} onChange={(e) => setF5512Grade(e.target.value)} className="px-2.5 py-1.5 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 font-bold">
                {['12', '11', '10', '9', '8', '7', '6'].map((g) => <option key={g} value={g}>Lớp {g}</option>)}
              </select>
              <input value={f5512Title} onChange={(e) => setF5512Title(e.target.value)} placeholder="Tên bài dạy (VD: Bài 2. GTLN & GTNN hàm số)..." className="flex-1 px-3 py-1.5 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900" />
              <input type="number" min={1} max={10} value={f5512Periods} onChange={(e) => setF5512Periods(Number(e.target.value))} className="w-16 px-2 py-1.5 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 text-center font-bold" title="Số tiết" />
            </div>
            {(
              [
                ['objectives', 'I. Mục tiêu (Kiến thức, Năng lực, Phẩm chất)'],
                ['equipment', 'II. Thiết bị dạy học & Học liệu số'],
                ['act1Warmup', 'HĐ 1: Khởi động (Mở đầu)'],
                ['act2Knowledge', 'HĐ 2: Hình thành kiến thức mới'],
                ['act3Practice', 'HĐ 3: Luyện tập'],
                ['act4Application', 'HĐ 4: Vận dụng thực tiễn'],
              ] as Array<[keyof Cv5512LessonContent, string]>
            ).map(([k, label]) => (
              <div key={k}>
                <label className="font-bold text-[11px] text-slate-500">{label}</label>
                <textarea
                  rows={2}
                  value={f5512Body[k]}
                  onChange={(e) => setF5512Body((prev) => ({ ...prev, [k]: e.target.value }))}
                  className="w-full mt-0.5 p-2 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
            ))}
            <button type="submit" className="w-full py-2.5 rounded-xl tbs-btn-primary font-extrabold">
              💾 Lưu Giáo Án Số CV 5512
            </button>
          </form>

          <div className="lg:col-span-6 space-y-2.5">
            {visiblePlans.map((p) => (
              <div key={p.id} className="tbs-glass rounded-2xl p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 font-black">Lớp {p.grade} • {p.periods || 2} tiết</span>
                    <h4 className="font-black text-sm mt-1">{p.title}</h4>
                    <div className="text-[11px] text-slate-500">GV: {p.teacherName}</div>
                  </div>
                  <div className="flex gap-1.5">
                    <button type="button" onClick={() => handleExport5512(p, 'doc')} className="px-2.5 py-1.5 rounded-lg bg-indigo-600 text-white font-bold inline-flex items-center gap-1">
                      <Download className="w-3.5 h-3.5" /> Word
                    </button>
                    <button type="button" onClick={() => handleExport5512(p, 'print')} className="px-2.5 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 font-bold inline-flex items-center gap-1">
                      <Printer className="w-3.5 h-3.5" /> In A4
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUBTAB 3: CV 7991 EXAM SCHEDULE */}
      {subTab === 'cv7991_schedule' && (
        <div className="space-y-3">
          <form onSubmit={handleAddSchedule} className="tbs-glass rounded-2xl p-4 flex flex-wrap items-center gap-2">
            <select value={schGrade} onChange={(e) => setSchGrade(e.target.value)} className="px-2.5 py-1.5 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 font-bold">
              {['12', '11', '10', '9', '8', '7', '6'].map((g) => <option key={g} value={g}>Khối {g}</option>)}
            </select>
            <input value={schTitle} onChange={(e) => setSchTitle(e.target.value)} placeholder="Tên kỳ kiểm tra (VD: Cuối HK1 Toán 11)..." className="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900" />
            <input type="date" value={schDate} onChange={(e) => setSchDate(e.target.value)} className="px-2.5 py-1.5 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 font-bold" />
            <input type="number" min={15} max={180} value={schDur} onChange={(e) => setSchDur(Number(e.target.value))} className="w-20 px-2.5 py-1.5 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 font-bold" title="Thời gian (phút)" />
            <input value={schStructure} onChange={(e) => setSchStructure(e.target.value)} placeholder="Cấu trúc đề..." className="flex-1 min-w-[180px] px-3 py-1.5 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900" />
            <button type="submit" className="px-3.5 py-1.5 rounded-xl tbs-btn-primary font-extrabold inline-flex items-center gap-1">
              <Plus className="w-3.5 h-3.5" /> Lập Lịch
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {visiblePlans.map((p) => {
              let det: Partial<Cv7991ScheduleContent> = {};
              try { det = JSON.parse(p.contentJson); } catch {}
              return (
                <div key={p.id} className="tbs-glass rounded-2xl p-4 space-y-2 border-l-4 border-indigo-600">
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded-lg bg-indigo-100 text-indigo-800 font-black">Khối {p.grade} • {det.examDate || 'Chưa ấn định'}</span>
                    <span className="font-bold text-slate-500">{det.durationMin || 90} phút</span>
                  </div>
                  <div className="font-black text-sm">{p.title}</div>
                  <div className="text-slate-600 dark:text-slate-300">{det.structure}</div>
                  <div className="flex flex-wrap gap-1.5 pt-2">
                    <button type="button" onClick={() => navigateToSubApp('bankq', { tab: 'studio' })} className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white font-bold">
                      Soạn Ma Trận CV 7991 →
                    </button>
                    <button type="button" onClick={() => navigateToSubApp('exam', { tab: 'hub' })} className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold">
                      Mở ExamHub &amp; OMR →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
