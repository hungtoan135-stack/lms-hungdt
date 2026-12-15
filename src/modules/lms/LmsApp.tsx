import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Flame,
  Target,
  Printer,
  CheckCircle2,
  XCircle,
  Sparkles,
  Lock,
  Unlock,
  RefreshCw,
  Upload,
  Download,
  Lightbulb,
  AlertTriangle,
  Presentation,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Layers,
  Package,
} from 'lucide-react';
import { MathContent } from '@/components/MathContent';
import { checkMathEquivalence } from '@math/cas-engine';
import { TBSDAL } from '@core/firebase-dal';
import { useAuthStore, isTeacherOrAbove } from '@/stores/auth-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import {
  FOUNDATIONAL_SKILLS,
  MASTERY_META,
  SKILL_MAP,
  analyzeBottlenecks,
  computeStudentStage,
  generateProblemsForSkill,
  generateRemediationWorksheetHtml,
  validateLmsContentPack,
  type MasteryLevel,
} from './lms-skills-data';
import { useLmsStore } from './lms-store';
import type { TheoryDoc } from '@core/types';

type LmsTab = 'study' | 'errors' | 'matrix' | 'theory' | 'packs';

const BUILTIN_THEORY_DOCS: TheoryDoc[] = [
  {
    id: 'th-12-c1',
    grade: '12',
    topic: 'Ứng dụng Đạo hàm để Khảo sát & Vẽ Đồ thị Hàm số',
    lessonCode: 'KNTT 12 — Chương I',
    summary: 'Toàn cảnh tính đơn điệu, cực trị, GTLN–GTNN và đường tiệm cận hàm số theo chuẩn GDPT 2018.',
    sections: [
      {
        title: '1. Tính đơn điệu của hàm số',
        content: 'Cho hàm số $y = f(x)$ có đạo hàm trên $K$: Nếu $f\'(x) \\ge 0$ (dấu "=" xảy ra tại hữu hạn điểm) thì hàm số đồng biến trên $K$; nếu $f\'(x) \\le 0$ thì hàm số nghịch biến trên $K$.',
      },
      {
        title: '2. Cực trị hàm số',
        content: 'Nếu $f\'(x)$ đổi dấu từ $+$ sang $-$ qua $x_0$ thì $x_0$ là điểm cực đại. Nếu $f\'(x)$ đổi dấu từ $-$ sang $+$ qua $x_0$ thì $x_0$ là điểm cực tiểu.',
      },
      {
        title: '3. Đường tiệm cận (Đứng · Ngang · Xiên)',
        content: 'Hàm phân thức $y = \\frac{ax^2+bx+c}{mx+n}$ có tiệm cận xiên $y = px + q$ khi thực hiện phép chia đa thức.',
      },
    ],
    formulas: [
      '$y = ax^3 + bx^2 + cx + d$ có 2 cực trị $\\Leftrightarrow b^2 - 3ac > 0$',
      '$y = \\frac{ax+b}{cx+d}$ có TCN $y = \\frac{a}{c}$ và TCĐ $x = -\\frac{d}{c}$',
      'Tiếp tuyến tại $M(x_0; y_0)$: $y = f\'(x_0)(x - x_0) + y_0$',
    ],
    methods: 'Bước 1: Tìm TXĐ $D$. Bước 2: Tính $y\'$ và giải $y\'=0$. Bước 3: Lập Bảng Biến Thiên (dấu $y\'$, chiều mũi tên, giới hạn). Bước 4: Kết luận cực trị, tiệm cận & đồ thị.',
    traps: 'Hay nhầm giữa "điểm cực trị của hàm số" ($x_0$), "giá trị cực trị" ($y_0$), và "điểm cực trị của đồ thị" $M(x_0; y_0)$!',
    applications: [
      {
        title: 'Tối ưu lợi nhuận kinh tế',
        problem: 'Một xưởng sản xuất $x$ sản phẩm với doanh thu $R(x) = 120x$ và chi phí $C(x) = x^2 + 20x + 400$. Tìm $x$ để lợi nhuận $L(x) = R(x) - C(x)$ lớn nhất.',
        solution: '$L(x) = -x^2 + 100x - 400 \\Rightarrow L\'(x) = -2x + 100 = 0 \\Rightarrow x = 50$ sản phẩm.',
      },
    ],
    practice: [
      { level: 'Nhận biết', question: 'Tìm số điểm cực trị của hàm số $y = x^3 - 3x + 2$.', hint: 'Giải $y\' = 3x^2 - 3 = 0$.', answer: '2' },
      { level: 'Thông hiểu', question: 'Tìm GTLN của $y = x^3 - 3x$ trên đoạn $[0; 2]$.', hint: 'So sánh $y(0), y(1), y(2)$.', answer: '2' },
    ],
    slides: [
      { title: 'Slide 1: Bản đồ tư duy Chương I Toán 12', content: 'Mọi bài toán khảo sát hàm số đều xoay quanh 1 trục trung tâm: **Dấu của đạo hàm $y\'$**.', steps: ['Xác định TXĐ', 'Tính đạo hàm $y\'$', 'Xét dấu $y\'$ lập BBT'] },
      { title: 'Slide 2: Phân biệt 3 khái niệm Cực trị', content: '• Điểm cực trị của hàm số: $x_0$\n• Giá trị cực trị (Cực đại/Cực tiểu): $y_0 = f(x_0)$\n• Điểm cực trị của ĐỒ THỊ: $M(x_0; y_0)$', note: 'Đây là bẫy phổ biến nhất trong đề TN THPT 2025!' },
      { title: 'Slide 3: Quy tắc tìm GTLN–GTNN trên đoạn [a; b]', content: 'Chỉ cần tính giá trị $f(a)$, $f(b)$ và các điểm $x_i \\in (a; b)$ làm $f\'(x_i) = 0$, sau đó so sánh chọn lớn nhất / nhỏ nhất!' },
    ],
  },
  {
    id: 'th-10-c3',
    grade: '10',
    topic: 'Hàm số Bậc Hai & Dấu của Tam thức Bậc Hai',
    lessonCode: 'KNTT 10 — Chương VI',
    summary: 'Nắm trọn Parabol $y = ax^2 + bx + c$ và quy tắc xét dấu "Trong trái – Ngoài cùng".',
    sections: [
      {
        title: '1. Đỉnh và Trục đối xứng Parabol',
        content: 'Đỉnh $I\\left(-\\frac{b}{2a}; -\\frac{\\Delta}{4a}\\right)$, trục đối xứng $x = -\\frac{b}{2a}$. Nếu $a > 0$ bề lõm hướng lên; $a < 0$ hướng xuống.',
      },
      {
        title: '2. Định lí dấu Tam thức bậc hai',
        content: 'Khi $\\Delta > 0$ có 2 nghiệm $x_1 < x_2$: Trong khoảng $(x_1; x_2)$ trái dấu $a$, ngoài khoảng cùng dấu $a$. Khi $\\Delta \\le 0$: luôn cùng dấu $a$.',
      },
    ],
    formulas: [
      '$f(x) > 0 \\, \\forall x \\in \\mathbb{R} \\Leftrightarrow a > 0 \\text{ và } \\Delta < 0$',
      '$f(x) \\ge 0 \\, \\forall x \\in \\mathbb{R} \\Leftrightarrow a > 0 \\text{ và } \\Delta \\le 0$',
    ],
    methods: 'Bước 1: Xét trường hợp $a = 0$ (nếu hệ số chứa tham số $m$). Bước 2: Với $a \\ne 0$, áp dụng điều kiện dấu của $a$ và $\\Delta$.',
    traps: 'Quên xét trường hợp $a = 0$ khi hệ số của $x^2$ chứa tham số $m$!',
    slides: [
      { title: 'Slide 1: Quy tắc 4 chữ "Trong Trái – Ngoài Cùng"', content: 'Khi tam thức có 2 nghiệm $x_1 < x_2$: khoảng giữa $(x_1; x_2)$ mang dấu ngược với $a$, hai khoảng ngoài mang dấu cùng với $a$.' },
      { title: 'Slide 2: Điều kiện luôn dương với mọi x', content: '$ax^2 + bx + c > 0 \\, \\forall x \\in \\mathbb{R} \\Leftrightarrow a > 0$ và $\\Delta < 0$ (Parabol nằm hoàn toàn phía trên trục $Ox$).' },
    ],
  },
];

function getInitialLmsTab(): LmsTab {
  try {
    const t = new URLSearchParams(window.location.search).get('tab');
    if (t === 'study' || t === 'errors' || t === 'matrix' || t === 'theory' || t === 'packs') return t;
  } catch {
    // ignore
  }
  return 'study';
}

export const LmsApp: React.FC = () => {
  const { session } = useAuthStore();
  const { toast } = useWorkspaceStore();
  const canTeach = isTeacherOrAbove(session?.role);

  const {
    students,
    selectedStudentId,
    packs,
    studentLockEnabled,
    lockPin,
    hydrate,
    selectStudent,
    setMastery,
    recordMicroWin,
    logErrorItem,
    attemptRevengeError,
    addContentPack,
    deleteContentPack,
    setStudentLock,
    syncFromExamBridge,
  } = useLmsStore();

  const [tab, setTab] = useState<LmsTab>(getInitialLmsTab);
  const [selectedSkillId, setSelectedSkillId] = useState<string>('S01');
  const [seed, setSeed] = useState<number>(1);

  // Interactive Study Room states
  const [quickAns, setQuickAns] = useState('');
  const [quickMsg, setQuickMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [spotAns, setSpotAns] = useState('');
  const [spotMsg, setSpotMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [blankVals, setBlankVals] = useState<string[]>([]);
  const [blankStatus, setBlankStatus] = useState<Array<'idle' | 'ok' | 'err'>>([]);
  const [indepAns, setIndepAns] = useState<string[]>(['', '']);
  const [indepMsg, setIndepMsg] = useState<Array<{ ok: boolean; text: string } | null>>([null, null]);

  // Error Notebook Revenge inputs
  const [revengeInputs, setRevengeInputs] = useState<Record<string, string>>({});

  // Worksheet builder
  const [wsSkills, setWsSkills] = useState<string[]>(['S01', 'S04']);
  const [wsSeed, setWsSeed] = useState(1);
  const [wsWithAnswers, setWsWithAnswers] = useState(false);

  // Theory Handbook & Slide Viewer
  const [theoryDocs, setTheoryDocs] = useState<TheoryDoc[]>(BUILTIN_THEORY_DOCS);
  const [activeTheoryId, setActiveTheoryId] = useState<string>(BUILTIN_THEORY_DOCS[0].id);
  const [theorySlideIdx, setTheorySlideIdx] = useState(0);
  const [theoryViewMode, setTheoryViewMode] = useState<'handbook' | 'slides'>('handbook');

  // Content Pack JSON import & Student Lock unlock
  const [packJsonInput, setPackJsonInput] = useState('');
  const [unlockPinInput, setUnlockPinInput] = useState('');

  useEffect(() => {
    hydrate().then(() => {
      TBSDAL.listTheoryArchives()
        .then((cloudDocs) => {
          if (cloudDocs.length > 0) {
            const ids = new Set(cloudDocs.map((d) => d.id));
            setTheoryDocs([...cloudDocs, ...BUILTIN_THEORY_DOCS.filter((b) => !ids.has(b.id))]);
          }
        })
        .catch(() => {});
    });
  }, [hydrate]);

  const student = useMemo(
    () => students.find((s) => s.id === selectedStudentId) || students[0],
    [students, selectedStudentId]
  );

  const bottlenecks = useMemo(() => analyzeBottlenecks(student.mastery), [student.mastery]);
  const latestScore = student.weeklyScores[student.weeklyScores.length - 1]?.score ?? 5.0;
  const stageMeta = useMemo(() => computeStudentStage(student.mastery, latestScore), [student.mastery, latestScore]);
  const problemSet = useMemo(() => generateProblemsForSkill(selectedSkillId, seed), [selectedSkillId, seed]);
  const activeSkill = SKILL_MAP[selectedSkillId] || FOUNDATIONAL_SKILLS[0];

  // Reset interactive inputs when skill or seed changes
  useEffect(() => {
    setQuickAns('');
    setQuickMsg(null);
    setSpotAns('');
    setSpotMsg(null);
    setBlankVals(problemSet.guided.blanks.map(() => ''));
    setBlankStatus(problemSet.guided.blanks.map(() => 'idle'));
    setIndepAns(['', '']);
    setIndepMsg([null, null]);
  }, [selectedSkillId, seed, problemSet.guided.blanks]);

  const checkAnswer = (userVal: string, expected: string, exactOnly = false): boolean => {
    const cleanU = userVal.trim().replace(/\s+/g, '').replace(/,/g, '.').toLowerCase();
    const cleanE = expected.trim().replace(/\s+/g, '').replace(/,/g, '.').toLowerCase();
    if (!cleanU) return false;
    if (cleanU === cleanE) return true;
    if (exactOnly) return false;
    return checkMathEquivalence(userVal, expected).isMatch;
  };

  const handleCheckGuided = () => {
    const statuses = problemSet.guided.blanks.map((b, i) =>
      checkAnswer(blankVals[i] || '', b.answer) ? 'ok' : 'err'
    );
    setBlankStatus(statuses);
    if (statuses.every((x) => x === 'ok')) {
      recordMicroWin(student.id, activeSkill.id, true);
      toast(`🎉 Hoàn hảo! Đã qua trọn vẹn Tầng B (${activeSkill.id}) — tăng bậc thành thạo!`, 'success');
    } else {
      toast('Có ô điền chưa đúng — xem gợi ý màu cam ngay bên dưới từng ô sai nhé!', 'warning');
    }
  };

  const handleCheckIndependent = (idx: number) => {
    const item = problemSet.independent[idx];
    const ok = checkAnswer(indepAns[idx] || '', item.answer, item.exactOnly);
    setIndepMsg((prev) => {
      const next = [...prev];
      next[idx] = {
        ok,
        text: ok ? `✓ Chính xác! Đáp số là ${item.answer}.` : `✗ Chưa đúng. Gợi ý: ${item.hint}`,
      };
      return next;
    });
    if (ok) {
      recordMicroWin(student.id, activeSkill.id, true);
    } else {
      logErrorItem(student.id, {
        skillId: activeSkill.id,
        prompt: item.prompt,
        wrongAnswer: indepAns[idx] || '(Trống)',
        expected: item.answer,
        hint: item.hint,
        source: 'lms',
      });
    }
  };

  const handleRevengeSubmit = (errId: string, expected: string) => {
    const val = revengeInputs[errId] || '';
    const ok = checkAnswer(val, expected);
    attemptRevengeError(student.id, errId, ok);
    if (ok) {
      setRevengeInputs((p) => ({ ...p, [errId]: '' }));
      toast('🔥 Phục thù thành công +1 chuỗi đúng! Đạt 2/2 sẽ xóa khỏi danh sách cần ôn.', 'success');
    } else {
      toast('Chưa chính xác — chuỗi phục thù về 0, đọc kỹ gợi ý rồi thử lại nhé!', 'warning');
    }
  };

  const activeTheory = theoryDocs.find((d) => d.id === activeTheoryId) || theoryDocs[0];
  const pendingErrors = student.errorNotebook.filter((e) => !e.mastered);
  const masteredErrors = student.errorNotebook.filter((e) => e.mastered);

  return (
    <div className="max-w-[1440px] mx-auto px-3 sm:px-5 py-4 space-y-4">
      {/* Top Student Context & 4-Stage VCNV Header */}
      <div className="tbs-glass rounded-3xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`px-3 py-1 rounded-full text-xs font-black ${stageMeta.colorClass}`}>
              {stageMeta.name}
            </span>
            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200">
              🏆 {student.microWins} điểm tiến bộ
            </span>
            {studentLockEnabled && (
              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900 flex items-center gap-1">
                <Lock className="w-3 h-3" /> Đang khóa Chế độ Học Sinh
              </span>
            )}
          </div>
          <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <GraduationCap className="w-6 h-6 text-blue-600" />
            Hệ Thống Học Tập LMS &amp; Vá Gốc 16 Kỹ Năng — {student.name} ({student.className})
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Mục tiêu: <b>{student.goal}</b> {student.directive && `• 📌 Chỉ đạo Tổ trưởng: "${student.directive.text}"`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {!studentLockEnabled && (
            <select
              value={student.id}
              onChange={(e) => selectStudent(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
            >
              {students.map((st) => (
                <option key={st.id} value={st.id}>
                  HS: {st.name} ({st.className})
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={async () => {
              const n = await syncFromExamBridge(student.id);
              toast(
                n > 0
                  ? `🔗 Đã kéo ${n} câu sai mới từ Phòng Thi (exam.html) vào Sổ Lỗi Sai & cập nhật kỹ năng!`
                  : 'Đã đồng bộ dữ liệu Phòng Thi — chưa có câu sai mới.',
                n > 0 ? 'success' : 'info'
              );
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-extrabold"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Đồng bộ từ Phòng Thi
          </button>
          {studentLockEnabled ? (
            <div className="flex items-center gap-1">
              <input
                type="password"
                value={unlockPinInput}
                onChange={(e) => setUnlockPinInput(e.target.value)}
                placeholder="PIN mở khóa..."
                className="w-24 px-2 py-1.5 rounded-lg border dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <button
                type="button"
                onClick={() => {
                  if (unlockPinInput === lockPin) {
                    setStudentLock(false);
                    setUnlockPinInput('');
                    toast('🔓 Đã mở khóa chế độ Giáo viên!', 'success');
                  } else {
                    toast('Sai mã PIN mở khóa!', 'error');
                  }
                }}
                className="px-2.5 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-extrabold inline-flex items-center gap-1"
              >
                <Unlock className="w-3.5 h-3.5" /> Mở
              </button>
            </div>
          ) : (
            canTeach && (
              <button
                type="button"
                onClick={() => {
                  setStudentLock(true);
                  toast(`🔒 Đã bật Khóa Học Sinh (PIN mở khóa mặc định: ${lockPin})`, 'info');
                }}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-amber-400 text-amber-800 dark:text-amber-300 font-bold"
              >
                <Lock className="w-3.5 h-3.5" /> Khóa máy cho HS
              </button>
            )
          )}
        </div>
      </div>

      {/* Main Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 text-xs">
        {(
          [
            ['study', '1. Phòng Học 3 Chặng (Vá gốc & 3 Tầng)', Target],
            ['errors', `2. Sổ Lỗi Sai & Phục Thù (${pendingErrors.length})`, Flame],
            ['matrix', '3. Ma Trận 16 Kỹ Năng & In Phiếu A4', Layers],
            ['theory', `4. Sổ Tay Lý Thuyết 4P & Slide (${theoryDocs.length})`, BookOpen],
            ...(!studentLockEnabled ? ([['packs', `5. Kho Gói Học Liệu JSON (${packs.length})`, Package]] as Array<[LmsTab, string, React.ElementType]>) : []),
          ] as Array<[LmsTab, string, React.ElementType]>
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-extrabold transition ${
              tab === id ? 'tbs-btn-primary shadow' : 'tbs-glass hover:border-indigo-400'
            }`}
          >
            <Icon className="w-4 h-4" /> {label}
          </button>
        ))}
      </div>

      {/* ================================================================= */}
      {/* TAB 1: 3-STAGE STUDENT STUDY ROOM (BOTTLENECKS + 3-COL + 3-TIER)  */}
      {/* ================================================================= */}
      {tab === 'study' && (
        <div className="space-y-4">
          {/* Bottleneck Radar Strip */}
          {bottlenecks.length > 0 && (
            <div className="tbs-glass rounded-2xl p-4 space-y-2 border-l-4 border-rose-500">
              <div className="text-xs font-black text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" /> Radar Truy Vết Lỗ Hổng Gốc (Đồ Thị Tiên Quyết S01→S16): Nên vá trước các kỹ năng sau
              </div>
              <div className="flex flex-wrap gap-2">
                {bottlenecks.slice(0, 4).map((b) => (
                  <button
                    key={b.skill.id}
                    type="button"
                    onClick={() => setSelectedSkillId(b.skill.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition text-left ${
                      selectedSkillId === b.skill.id
                        ? 'bg-rose-600 text-white border-rose-600 shadow'
                        : 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 border-rose-200 dark:border-rose-800'
                    }`}
                  >
                    <b>[{b.skill.id}] {b.skill.name}</b>
                    {b.blockedSkills.length > 0 && (
                      <span className="ml-1.5 opacity-80">(đang chặn {b.blockedSkills.length} kỹ năng sau)</span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Skill Picker + Seed Shuffler */}
          <div className="tbs-glass rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-black text-slate-500">Chọn kỹ năng đang luyện:</span>
              <select
                value={selectedSkillId}
                onChange={(e) => setSelectedSkillId(e.target.value)}
                className="px-3 py-2 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 font-bold max-w-md"
              >
                {FOUNDATIONAL_SKILLS.map((sk) => (
                  <option key={sk.id} value={sk.id}>
                    [{sk.id}] {sk.name} — ({MASTERY_META[student.mastery[sk.id] ?? 0].short})
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => setSeed((s) => s + 1)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-extrabold"
            >
              <Sparkles className="w-3.5 h-3.5" /> Sinh bộ đề mới vô hạn (Seed #{seed})
            </button>
          </div>

          {/* CHẶNG 1: 3-COLUMN "VÁ GỐC" MICRO-LESSON */}
          <div className="tbs-glass rounded-3xl p-5 space-y-4">
            <h2 className="font-black text-base text-indigo-800 dark:text-indigo-200 flex items-center gap-2">
              <Lightbulb className="w-5 h-5 text-amber-500" /> Chặng 1: Thẻ Vá Gốc 3 Cột — [{activeSkill.id}] {activeSkill.name}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="p-4 rounded-2xl bg-blue-50/80 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 space-y-1.5">
                <div className="font-black text-blue-800 dark:text-blue-200">CỘT 1 • QUY TẮC CỐT LÕI</div>
                <MathContent content={activeSkill.coreRule} />
                <div className="pt-1 text-blue-700 dark:text-blue-300 font-semibold">💡 Mẹo nhớ: {activeSkill.tip}</div>
              </div>
              <div className="p-4 rounded-2xl bg-rose-50/80 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 space-y-1.5">
                <div className="font-black text-rose-800 dark:text-rose-200">CỘT 2 • BẪY HAY SAI NHẤT</div>
                <MathContent content={activeSkill.trap} />
              </div>
              <div className="p-4 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-2">
                <div className="font-black text-emerald-800 dark:text-emerald-200">CỘT 3 • VÍ DỤ MẪU &amp; KIỂM NHANH 5 GIÂY</div>
                <MathContent content={activeSkill.workedExample} />
                <div className="pt-2 border-t border-emerald-200 dark:border-emerald-800 space-y-1.5">
                  <div className="font-bold"><MathContent content={activeSkill.quickCheckPrompt} inline /></div>
                  <div className="flex gap-1.5">
                    <input
                      value={quickAns}
                      onChange={(e) => setQuickAns(e.target.value)}
                      placeholder="Nhập nhanh..."
                      className="flex-1 px-2.5 py-1.5 rounded-lg border dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const ok = checkAnswer(quickAns, activeSkill.quickCheckAnswer);
                        setQuickMsg({
                          ok,
                          text: ok ? '✓ Chuẩn 100%!' : `✗ Đáp án đúng: ${activeSkill.quickCheckAnswer}`,
                        });
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold"
                    >
                      Kiểm
                    </button>
                  </div>
                  {quickMsg && (
                    <div className={`font-bold ${quickMsg.ok ? 'text-emerald-700' : 'text-rose-600'}`}>
                      {quickMsg.text}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* CHẶNG 2: 3-TIER PROCEDURAL PRACTICE (SPOT ERROR -> GUIDED BLANKS -> INDEPENDENT) */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
            {/* Tier A: Spot Error */}
            <div className="tbs-glass rounded-2xl p-4 space-y-3 border-t-4 border-amber-500">
              <div className="font-black text-sm text-amber-800 dark:text-amber-300">Tầng A — Bắt Lỗi Sai Kinh Điển</div>
              <div className="leading-relaxed"><MathContent content={problemSet.spotError.prompt} /></div>
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800">
                <b>Bài làm bị sai:</b> <MathContent content={problemSet.spotError.wrongWork} inline />
              </div>
              <div className="flex gap-2">
                <input
                  value={spotAns}
                  onChange={(e) => setSpotAns(e.target.value)}
                  placeholder="Nhập kết quả đúng..."
                  className="flex-1 px-3 py-2 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold"
                />
                <button
                  type="button"
                  onClick={() => {
                    const ok = checkAnswer(spotAns, problemSet.spotError.plainAnswer);
                    setSpotMsg({
                      ok,
                      text: ok
                        ? `✓ Tuyệt vời! ${problemSet.spotError.trapExplain}`
                        : `✗ Chưa đúng. Giải thích: ${problemSet.spotError.trapExplain}`,
                    });
                    if (ok) recordMicroWin(student.id, activeSkill.id, true);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-amber-500 text-slate-950 font-extrabold"
                >
                  Chấm
                </button>
              </div>
              {spotMsg && (
                <div className={`p-2.5 rounded-xl font-semibold ${spotMsg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'}`}>
                  <MathContent content={spotMsg.text} />
                </div>
              )}
            </div>

            {/* Tier B: Guided Multi-Step Blanks with Per-Blank Error Hints */}
            <div className="tbs-glass rounded-2xl p-4 space-y-3 border-t-4 border-indigo-500">
              <div className="font-black text-sm text-indigo-800 dark:text-indigo-300">Tầng B — Điền Khuyết Từng Bước</div>
              <div className="leading-relaxed"><MathContent content={problemSet.guided.prompt} /></div>
              <div className="space-y-2.5">
                {problemSet.guided.blanks.map((b, bi) => (
                  <div key={bi} className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5 font-mono">
                      <span>{b.before}</span>
                      <input
                        value={blankVals[bi] || ''}
                        onChange={(e) => {
                          const v = e.target.value;
                          setBlankVals((prev) => prev.map((x, i) => (i === bi ? v : x)));
                        }}
                        className={`w-20 px-2 py-1 rounded-lg border-2 text-center font-black bg-white dark:bg-slate-900 ${
                          blankStatus[bi] === 'ok'
                            ? 'border-emerald-500 text-emerald-700'
                            : blankStatus[bi] === 'err'
                              ? 'border-rose-500 text-rose-700'
                              : 'border-indigo-300 dark:border-indigo-700'
                        }`}
                      />
                      <span>{b.after}</span>
                    </div>
                    {blankStatus[bi] === 'err' && (
                      <div className="text-[11px] text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-2 py-1 rounded-lg">
                        💡 Gợi ý bước {bi + 1}: {b.errorHint}
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={handleCheckGuided}
                className="w-full py-2 rounded-xl tbs-btn-primary font-extrabold"
              >
                Kiểm tra từng bước (Tầng B)
              </button>
            </div>

            {/* Tier C: Independent Practice (Auto logs errors to Sổ Lỗi Sai!) */}
            <div className="tbs-glass rounded-2xl p-4 space-y-3 border-t-4 border-emerald-500">
              <div className="font-black text-sm text-emerald-800 dark:text-emerald-300">Tầng C — Tự Luyện Chuẩn Hóa (CAS)</div>
              {problemSet.independent.map((item, idx) => (
                <div key={idx} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border dark:border-slate-800 space-y-2">
                  <div><b>Câu {idx + 1}:</b> <MathContent content={item.prompt} inline /></div>
                  <div className="flex gap-1.5">
                    <input
                      value={indepAns[idx] || ''}
                      onChange={(e) =>
                        setIndepAns((prev) => prev.map((x, i) => (i === idx ? e.target.value : x)))
                      }
                      placeholder="Nhập đáp số..."
                      className="flex-1 px-2.5 py-1.5 rounded-lg border dark:border-slate-700 bg-white dark:bg-slate-950 font-mono font-bold"
                    />
                    <button
                      type="button"
                      onClick={() => handleCheckIndependent(idx)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold"
                    >
                      Nộp
                    </button>
                  </div>
                  {indepMsg[idx] && (
                    <div className={`font-bold ${indepMsg[idx]?.ok ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {indepMsg[idx]?.text}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: ERROR NOTEBOOK & REVENGE STREAK (INCLUDES EXAM CLOSED-LOOP)*/}
      {/* ================================================================= */}
      {tab === 'errors' && (
        <div className="space-y-4 text-xs">
          <div className="tbs-glass rounded-2xl p-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-black text-sm flex items-center gap-2">
                <Flame className="w-5 h-5 text-rose-500" /> Sổ Lỗi Sai &amp; Chuỗi Phục Thù (Đúng 2 lần liên tiếp → Đã làm chủ)
              </h2>
              <p className="text-slate-500">
                Tự động gom câu sai từ cả Phòng Luyện Vá Gốc lẫn bài thi thật bên Phòng Thi (<code>exam.html</code>).
              </p>
            </div>
            <div className="flex gap-2 font-bold">
              <span className="px-3 py-1 rounded-full bg-rose-100 text-rose-800">Đang cần phục thù: {pendingErrors.length}</span>
              <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800">Đã làm chủ: {masteredErrors.length}</span>
            </div>
          </div>

          {pendingErrors.length === 0 ? (
            <div className="tbs-glass rounded-2xl p-10 text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
              <div className="font-black text-sm text-emerald-700 dark:text-emerald-300">
                Sổ lỗi sai trống sạch! Bạn đã phục thù thành công mọi câu từng sai.
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {pendingErrors.map((err) => (
                <div key={err.id} className="tbs-glass rounded-2xl p-4 space-y-2.5 border-l-4 border-rose-500">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 font-mono font-bold">{err.skillId}</span>
                      <span className={`px-2 py-0.5 rounded font-bold ${err.source === 'exam-closed-loop' ? 'bg-cyan-100 text-cyan-800' : 'bg-slate-100 dark:bg-slate-800'}`}>
                        {err.source === 'exam-closed-loop' ? 'Từ Phòng Thi' : 'Luyện LMS'}
                      </span>
                    </div>
                    <span className="font-black text-amber-600">
                      Chuỗi đúng: {err.streak} / {err.targetStreak}
                    </span>
                  </div>
                  <div className="leading-relaxed"><MathContent content={err.prompt} /></div>
                  <div className="text-slate-500">
                    Lần trước bạn chọn: <b className="text-rose-600">{err.wrongAnswer}</b> • 💡 {err.hint}
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={revengeInputs[err.id] || ''}
                      onChange={(e) => setRevengeInputs((p) => ({ ...p, [err.id]: e.target.value }))}
                      placeholder="Làm lại câu này để phục thù..."
                      className="flex-1 px-3 py-2 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold"
                    />
                    <button
                      type="button"
                      onClick={() => handleRevengeSubmit(err.id, err.expected)}
                      className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold"
                    >
                      Phục thù!
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: 16-SKILL MASTERY MATRIX & PERSONALIZED A4 WORKSHEET PRINTER*/}
      {/* ================================================================= */}
      {tab === 'matrix' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
          <div className="lg:col-span-8 tbs-glass rounded-2xl p-4 space-y-3">
            <h2 className="font-black text-sm">Ma Trận 16 Kỹ Năng Nền Tảng (S01–S16) — Bấm để đổi bậc thành thạo</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {FOUNDATIONAL_SKILLS.map((sk) => {
                const lvl: MasteryLevel = student.mastery[sk.id] ?? 0;
                const meta = MASTERY_META[lvl];
                const checkedWs = wsSkills.includes(sk.id);
                return (
                  <div key={sk.id} className="p-3 rounded-xl border dark:border-slate-800 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <label className="flex items-start gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checkedWs}
                          onChange={() =>
                            setWsSkills((prev) =>
                              prev.includes(sk.id) ? prev.filter((x) => x !== sk.id) : [...prev, sk.id]
                            )
                          }
                          className="mt-0.5"
                          title="Chọn đưa vào Phiếu Bài Tập A4"
                        />
                        <div>
                          <div className="font-black text-slate-900 dark:text-white">
                            [{sk.id}] {sk.name}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {sk.domain} {sk.prereqs.length > 0 && `• Cần trước: ${sk.prereqs.join(', ')}`}
                          </div>
                        </div>
                      </label>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border shrink-0 ${meta.badgeClass}`}>
                        {meta.short}
                      </span>
                    </div>
                    {!studentLockEnabled && (
                      <div className="flex gap-1">
                        {([0, 1, 2, 3] as MasteryLevel[]).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setMastery(student.id, sk.id, m)}
                            className={`flex-1 py-1 rounded-lg text-[10px] font-bold border transition ${
                              lvl === m ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {MASTERY_META[m].short}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Personalized A4 Worksheet Generator */}
          <div className="lg:col-span-4 tbs-glass rounded-2xl p-4 space-y-3 h-fit">
            <h3 className="font-black text-sm flex items-center gap-2">
              <Printer className="w-4 h-4 text-indigo-600" /> Xuất Phiếu Bài Tập Vá Gốc A4 Cá Nhân Hóa
            </h3>
            <p className="text-slate-500">
              Tick các kỹ năng bên trái (đã chọn: <b>{wsSkills.length}</b> kỹ năng). Mỗi mã Seed sinh bộ số liệu hoàn toàn khác nhau cho từng học sinh!
            </p>
            <div className="flex flex-wrap gap-1.5">
              {wsSkills.map((id) => (
                <span key={id} className="px-2 py-0.5 rounded-lg bg-indigo-100 text-indigo-800 font-mono font-bold">
                  {id}
                </span>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="font-bold">
                Mã đề (Seed)
                <input
                  type="number"
                  min={1}
                  value={wsSeed}
                  onChange={(e) => setWsSeed(Number(e.target.value) || 1)}
                  className="w-full mt-1 px-3 py-1.5 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-black"
                />
              </label>
              <button
                type="button"
                onClick={() => setWsSkills(bottlenecks.slice(0, 3).map((b) => b.skill.id))}
                className="self-end py-2 px-2 rounded-xl bg-rose-100 text-rose-800 font-bold"
              >
                Chọn 3 gốc yếu nhất
              </button>
            </div>
            <label className="flex items-center gap-2 font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={wsWithAnswers}
                onChange={(e) => setWsWithAnswers(e.target.checked)}
              />
              In kèm Đáp án chấm cho Giáo viên
            </label>
            <button
              type="button"
              disabled={wsSkills.length === 0}
              onClick={() => {
                const html = generateRemediationWorksheetHtml({
                  studentName: student.name,
                  className: student.className,
                  skillIds: wsSkills,
                  seed: wsSeed,
                  includeAnswers: wsWithAnswers,
                });
                const w = window.open('', '_blank', 'width=860,height=1000');
                if (!w) return;
                w.document.write(html);
                w.document.close();
                w.setTimeout(() => w.print(), 350);
              }}
              className="w-full py-2.5 rounded-xl tbs-btn-primary font-extrabold disabled:opacity-40 flex items-center justify-center gap-1.5"
            >
              <Printer className="w-4 h-4" /> Mở &amp; In Phiếu A4 ({wsSkills.length} kỹ năng)
            </button>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 4: 4-PART THEORY HANDBOOK & INTERACTIVE MICRO-SLIDES (V4)     */}
      {/* ================================================================= */}
      {tab === 'theory' && activeTheory && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
          <div className="lg:col-span-3 tbs-glass rounded-2xl p-3 space-y-2 max-h-[72vh] overflow-y-auto">
            <div className="font-black text-slate-500 px-1 uppercase">Danh mục Chuyên đề Lý thuyết</div>
            {theoryDocs.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => {
                  setActiveTheoryId(d.id);
                  setTheorySlideIdx(0);
                }}
                className={`w-full text-left p-3 rounded-xl border transition ${
                  d.id === activeTheory.id
                    ? 'border-indigo-600 bg-indigo-50/90 dark:bg-indigo-950/60'
                    : 'border-slate-200 dark:border-slate-800 hover:border-indigo-300'
                }`}
              >
                <div className="text-[10px] font-bold text-indigo-600 dark:text-indigo-300">
                  Toán {d.grade} • {d.lessonCode || 'KNTT'}
                </div>
                <div className="font-black text-slate-900 dark:text-white mt-0.5">{d.topic}</div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-9 tbs-glass rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b dark:border-slate-800">
              <div>
                <h2 className="text-base font-black text-slate-900 dark:text-white">{activeTheory.topic}</h2>
                <p className="text-slate-500">{activeTheory.summary}</p>
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setTheoryViewMode('handbook')}
                  className={`px-3 py-1.5 rounded-xl font-bold inline-flex items-center gap-1 ${theoryViewMode === 'handbook' ? 'tbs-btn-primary' : 'bg-slate-100 dark:bg-slate-800'}`}
                >
                  <BookOpen className="w-3.5 h-3.5" /> Sổ tay 4 Phần
                </button>
                <button
                  type="button"
                  onClick={() => setTheoryViewMode('slides')}
                  className={`px-3 py-1.5 rounded-xl font-bold inline-flex items-center gap-1 ${theoryViewMode === 'slides' ? 'tbs-btn-primary' : 'bg-slate-100 dark:bg-slate-800'}`}
                >
                  <Presentation className="w-3.5 h-3.5" /> Trình chiếu Slide ({activeTheory.slides?.length || 0})
                </button>
              </div>
            </div>

            {theoryViewMode === 'handbook' ? (
              <div className="space-y-4">
                <div className="space-y-2.5">
                  <div className="font-black text-indigo-700 dark:text-indigo-300 uppercase">Phần 1. Kiến Thức Trọng Tâm &amp; Công Thức</div>
                  {activeTheory.sections.map((sec, i) => (
                    <div key={i} className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border dark:border-slate-800 space-y-1">
                      <div className="font-black text-sm">{sec.title}</div>
                      <MathContent content={sec.content} />
                    </div>
                  ))}
                  {activeTheory.formulas && activeTheory.formulas.length > 0 && (
                    <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 space-y-1">
                      <div className="font-black text-blue-800 dark:text-blue-200">Công thức nhớ nhanh:</div>
                      {activeTheory.formulas.map((f, i) => (
                        <div key={i}>• <MathContent content={f} inline /></div>
                      ))}
                    </div>
                  )}
                </div>

                {(activeTheory.methods || activeTheory.traps) && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {activeTheory.methods && (
                      <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-1">
                        <div className="font-black text-emerald-800 dark:text-emerald-200">Phần 2. Phương Pháp Giải Chuẩn</div>
                        <MathContent content={activeTheory.methods} />
                      </div>
                    )}
                    {activeTheory.traps && (
                      <div className="p-3.5 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 space-y-1">
                        <div className="font-black text-rose-800 dark:text-rose-200">Bẫy Thường Gặp Cần Tránh</div>
                        <MathContent content={activeTheory.traps} />
                      </div>
                    )}
                  </div>
                )}

                {activeTheory.applications && activeTheory.applications.length > 0 && (
                  <div className="space-y-2">
                    <div className="font-black text-amber-800 dark:text-amber-300 uppercase">Phần 3. Ứng Dụng Thực Tế</div>
                    {activeTheory.applications.map((app, i) => (
                      <div key={i} className="p-3.5 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 space-y-1">
                        <div className="font-black">{app.title}</div>
                        <MathContent content={app.problem} />
                        {app.solution && (
                          <div className="pt-1 text-emerald-700 dark:text-emerald-300 font-semibold">
                            Lời giải: <MathContent content={app.solution} inline />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {activeTheory.practice && activeTheory.practice.length > 0 && (
                  <div className="space-y-2">
                    <div className="font-black text-violet-800 dark:text-violet-300 uppercase">Phần 4. Bài Tập Vận Dụng Nhanh</div>
                    {activeTheory.practice.map((pr, i) => (
                      <div key={i} className="p-3 rounded-xl border dark:border-slate-800 space-y-1">
                        <div><b>Bài {i + 1} ({pr.level || 'Luyện tập'}):</b> <MathContent content={pr.question} inline /></div>
                        {pr.hint && <div className="text-slate-500">💡 Gợi ý: <MathContent content={pr.hint} inline /></div>}
                        {pr.answer && <div className="text-emerald-700 dark:text-emerald-300 font-bold">Đáp số: <MathContent content={pr.answer} inline /></div>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {(!activeTheory.slides || activeTheory.slides.length === 0) ? (
                  <div className="py-12 text-center text-slate-400">Chuyên đề này chưa có Slide trình chiếu.</div>
                ) : (
                  <>
                    <div className="p-8 rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-blue-950 text-white min-h-[280px] flex flex-col justify-between space-y-4 shadow-xl">
                      <div className="space-y-3">
                        <span className="px-2.5 py-1 rounded-full bg-white/15 text-[11px] font-bold">
                          Slide {theorySlideIdx + 1} / {activeTheory.slides.length}
                        </span>
                        <h3 className="text-xl font-black text-amber-300">{activeTheory.slides[theorySlideIdx].title}</h3>
                        <div className="text-base leading-relaxed whitespace-pre-line">
                          <MathContent content={activeTheory.slides[theorySlideIdx].content} />
                        </div>
                        {activeTheory.slides[theorySlideIdx].steps && (
                          <ol className="list-decimal list-inside space-y-1 text-sky-200">
                            {activeTheory.slides[theorySlideIdx].steps!.map((st, si) => (
                              <li key={si}><MathContent content={st} inline /></li>
                            ))}
                          </ol>
                        )}
                      </div>
                      {activeTheory.slides[theorySlideIdx].note && (
                        <div className="p-3 rounded-xl bg-amber-400/20 border border-amber-300/40 text-amber-100 text-xs">
                          📌 Ghi chú GV: {activeTheory.slides[theorySlideIdx].note}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        disabled={theorySlideIdx === 0}
                        onClick={() => setTheorySlideIdx((i) => Math.max(0, i - 1))}
                        className="px-4 py-2 rounded-xl border dark:border-slate-700 font-bold disabled:opacity-40 inline-flex items-center gap-1"
                      >
                        <ChevronLeft className="w-4 h-4" /> Slide trước
                      </button>
                      <button
                        type="button"
                        disabled={theorySlideIdx >= activeTheory.slides.length - 1}
                        onClick={() => setTheorySlideIdx((i) => Math.min(activeTheory.slides!.length - 1, i + 1))}
                        className="px-4 py-2 rounded-xl tbs-btn-primary font-bold disabled:opacity-40 inline-flex items-center gap-1"
                      >
                        Slide tiếp <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 5: JSON CONTENT PACK STUDIO (mystudents-tbs-pack/v1)          */}
      {/* ================================================================= */}
      {tab === 'packs' && !studentLockEnabled && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
          <div className="lg:col-span-5 tbs-glass rounded-2xl p-4 space-y-3">
            <h3 className="font-black text-sm flex items-center gap-2">
              <Upload className="w-4 h-4 text-indigo-600" /> Nạp Gói Học Liệu JSON (<code>mystudents-tbs-pack/v1</code>)
            </h3>
            <p className="text-slate-500">
              Dán tệp JSON được sinh bởi AI Skill <code>mystudents-tbs</code> để bổ sung bài Vá gốc &amp; đề khảo sát vào kho IndexedDB không giới hạn 5 MB.
            </p>
            <textarea
              rows={9}
              value={packJsonInput}
              onChange={(e) => setPackJsonInput(e.target.value)}
              placeholder='{"packType": "mystudents-tbs-pack/v1", "packName": "Goi_Thang_12", "supportLessons": [...]}'
              className="w-full p-3 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
            />
            <button
              type="button"
              onClick={() => {
                try {
                  const res = validateLmsContentPack(JSON.parse(packJsonInput));
                  if (!res.ok || !res.pack) {
                    toast(res.error || 'Gói JSON không hợp lệ.', 'error');
                    return;
                  }
                  addContentPack(res.pack);
                  setPackJsonInput('');
                  toast(`📦 Đã nhập gói học liệu "${res.pack.packName}" vào Kho IndexedDB!`, 'success');
                } catch {
                  toast('Cú pháp JSON chưa hợp lệ — hãy kiểm tra ngoặc & dấu phẩy.', 'error');
                }
              }}
              className="w-full py-2.5 rounded-xl tbs-btn-primary font-extrabold"
            >
              Kiểm định &amp; Lưu Gói Học Liệu
            </button>
          </div>

          <div className="lg:col-span-7 tbs-glass rounded-2xl p-4 space-y-3">
            <h3 className="font-black text-sm">Kho Gói Học Liệu Đã Lưu ({packs.length})</h3>
            <div className="space-y-2.5">
              {packs.map((p) => (
                <div key={p.id} className="p-3.5 rounded-2xl border dark:border-slate-800 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-black text-sm text-indigo-700 dark:text-indigo-300">{p.packName}</div>
                      <div className="text-slate-500">
                        Khối {p.grade} • Tháng {p.targetMonth} • {p.supportLessons.length} thẻ Vá gốc · {p.assessments.length} đề khảo sát
                      </div>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const blob = new Blob([JSON.stringify(p, null, 2)], { type: 'application/json' });
                          const a = document.createElement('a');
                          a.href = URL.createObjectURL(blob);
                          a.download = `${p.packName.replace(/\s+/g, '_')}.json`;
                          a.click();
                          URL.revokeObjectURL(a.href);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 font-bold inline-flex items-center gap-1"
                      >
                        <Download className="w-3.5 h-3.5" /> Xuất JSON
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteContentPack(p.id)}
                        className="px-2.5 py-1 rounded-lg text-rose-600 hover:bg-rose-50 font-bold inline-flex items-center gap-1"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Xóa
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
