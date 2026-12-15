/**
 * =========================================================================
 * MY STUDENTS TBS — 16 FOUNDATIONAL SKILLS (S01–S16), PREREQUISITE GRAPH,
 * 3-COLUMN MICRO-LESSONS, 3-TIER PROCEDURAL GENERATOR & A4 WORKSHEETS
 * =========================================================================
 * Clean strict-TypeScript port & upgrade of `BANKQ-HUNGDT/hotroEngine.ts`,
 * unified with TBS Unified v5 (CAS checking, IndexedDB storage & Closed-Loop
 * Exam error ingestion).
 * =========================================================================
 */

export type MasteryLevel = 0 | 1 | 2 | 3;

export interface FoundationalSkill {
  id: string; // 'S01'..'S16'
  tier: 0 | 1 | 2 | 3;
  tierName: string;
  domain: string;
  name: string;
  prereqs: string[];
  coreRule: string;
  trap: string;
  tip: string;
  workedExample: string;
  quickCheckPrompt: string;
  quickCheckAnswer: string;
}

export interface GuidedBlank {
  before: string;
  answer: string;
  after: string;
  errorHint: string;
}

export interface SkillProblemSet {
  skill: FoundationalSkill;
  seed: number;
  spotError: {
    prompt: string;
    wrongWork: string;
    trapExplain: string;
    correctAnswer: string;
    plainAnswer: string;
  };
  guided: {
    prompt: string;
    stepsSummary: string;
    blanks: GuidedBlank[];
    hint: string;
    answer: string;
  };
  independent: Array<{
    prompt: string;
    hint: string;
    answer: string;
    exactOnly?: boolean;
  }>;
}

export interface LmsErrorItem {
  id: string;
  skillId: string;
  prompt: string;
  wrongAnswer: string;
  expected: string;
  hint: string;
  streak: number;
  targetStreak: number;
  mastered: boolean;
  source: 'lms' | 'exam-closed-loop';
  lastReviewed: string;
}

export interface LmsStudentProfile {
  id: string;
  name: string;
  grade: string;
  className: string;
  teacherName: string;
  parentName?: string;
  parentPhone?: string;
  goal: string;
  risk: 'high' | 'medium' | 'low';
  lastActivityDate: string;
  directive?: { text: string; date: string; by: string };
  mastery: Record<string, MasteryLevel>;
  weeklyScores: Array<{ week: string; month: string; score: number }>;
  errorNotebook: LmsErrorItem[];
  microWins: number;
}

export interface LmsContentPack {
  id: string;
  packType: 'mystudents-tbs-pack/v1' | 'toangoc-content-pack';
  packName: string;
  grade: string;
  targetMonth: string;
  author: string;
  savedAt: string;
  supportLessons: Array<{
    id: string;
    skillId: string;
    type: string;
    title: string;
    body: string;
    quickCheck: string;
    quickCheckAnswer: string;
  }>;
  assessments: Array<{
    id: string;
    title: string;
    skillId: string;
    grade: string;
    questions: Array<{
      q: string;
      type: 'mcq' | 'short';
      options?: string[];
      answer: string;
    }>;
  }>;
}

export const MASTERY_META: Record<
  MasteryLevel,
  { level: MasteryLevel; label: string; short: string; pct: number; badgeClass: string; dotClass: string }
> = {
  0: {
    level: 0,
    label: 'Mất gốc',
    short: 'Mất gốc',
    pct: 20,
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-800',
    dotClass: 'bg-rose-500',
  },
  1: {
    level: 1,
    label: 'Chập chờn',
    short: 'Chập chờn',
    pct: 55,
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-800',
    dotClass: 'bg-amber-500',
  },
  2: {
    level: 2,
    label: 'Vững cơ bản',
    short: 'Vững',
    pct: 80,
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800',
    dotClass: 'bg-emerald-500',
  },
  3: {
    level: 3,
    label: 'Thành thạo',
    short: 'Thạo',
    pct: 95,
    badgeClass: 'bg-blue-100 text-blue-800 border-blue-300 dark:bg-blue-950/60 dark:text-blue-200 dark:border-blue-800',
    dotClass: 'bg-blue-600',
  },
};

export const FOUNDATIONAL_SKILLS: FoundationalSkill[] = [
  {
    id: 'S01',
    tier: 0,
    tierName: 'Tầng 0: Nền tảng Số học & Dấu (Lớp 6)',
    domain: 'Số học & Dấu',
    name: 'Cộng trừ số nguyên & Quy tắc dấu ngoặc',
    prereqs: [],
    coreRule: 'Trước ngoặc dấu (+) giữ nguyên dấu; trước ngoặc dấu (−) đổi dấu TẤT CẢ hạng tử bên trong.',
    trap: 'Nhầm $-5 - 3 = -2$; phá ngoặc dấu trừ quên đổi dấu hạng tử thứ hai: $-(x - 4) = -x - 4$.',
    tip: 'Nợ 5 thêm nợ 3 là nợ 8 ($-8$). Soi dấu ngay trước ngoặc trong 3 giây trước khi bỏ ngoặc.',
    workedExample: 'Tính $9 - (9 - 3x) = 9 - 9 + 3x = 3x$.',
    quickCheckPrompt: 'Phá ngoặc và rút gọn: $10 - (10 - 4x) = ?$',
    quickCheckAnswer: '4x',
  },
  {
    id: 'S02',
    tier: 0,
    tierName: 'Tầng 0: Nền tảng Số học & Dấu (Lớp 6)',
    domain: 'Số học & Dấu',
    name: 'Phân số: Quy đồng, rút gọn & Cộng trừ',
    prereqs: ['S01'],
    coreRule: 'Cộng trừ phân số phải quy đồng cùng mẫu chung: $\\frac{a}{m} + \\frac{b}{m} = \\frac{a+b}{m}$. Chỉ rút gọn thừa số chung ở dạng TÍCH.',
    trap: 'Cộng tử với tử, mẫu với mẫu ($\\frac{1}{2} + \\frac{1}{3} = \\frac{2}{5}$); rút gọn sai tổng $\\frac{2x+4}{2} = x+4$.',
    tip: 'Giữ nguyên mẫu chung, chỉ cộng/trừ tử số; tách nhân tử chung trước khi rút gọn.',
    workedExample: '$\\frac{1}{2} + \\frac{1}{3} = \\frac{3}{6} + \\frac{2}{6} = \\frac{5}{6}$.',
    quickCheckPrompt: 'Tính $\\frac{1}{2} + \\frac{1}{4}$ (nhập dạng a/b):',
    quickCheckAnswer: '3/4',
  },
  {
    id: 'S03',
    tier: 0,
    tierName: 'Tầng 0: Nền tảng Số học & Dấu (Lớp 6)',
    domain: 'Số học & Dấu',
    name: 'Lũy thừa & Thứ tự thực hiện phép tính',
    prereqs: ['S01'],
    coreRule: 'Thứ tự ưu tiên: Ngoặc () → Lũy thừa → Nhân/Chia → Cộng/Trừ. $(-a)^{2n} > 0$, $-a^{2n} < 0$.',
    trap: 'Tính $(-3)^2 = -9$; cộng trước nhân sau: $3 + 2 \\times 5 = 25$.',
    tip: 'Số âm có ngoặc nâng mũ chẵn luôn DƯƠNG; nhân/chia làm xong mới cộng/trừ.',
    workedExample: '$(-3)^2 - 2 \\times 4 = 9 - 8 = 1$.',
    quickCheckPrompt: 'Tính $(-4)^2 + 2 \\times 3 = ?$',
    quickCheckAnswer: '22',
  },
  {
    id: 'S04',
    tier: 1,
    tierName: 'Tầng 1: Biến đổi Đại số cốt lõi (Lớp 7–8)',
    domain: 'Phương trình',
    name: 'Chuyển vế đổi dấu & Giải PT bậc nhất ax + b = c',
    prereqs: ['S01', 'S02'],
    coreRule: 'Chuyển hạng tử qua dấu "=" phải ĐỔI DẤU. Bước cuối chia hai vế cho hệ số đứng trước $x$.',
    trap: 'Chuyển vế quên đổi dấu; từ $-2x = 6$ suy ra $x = 6 + 2 = 8$ thay vì chia cho $-2$.',
    tip: 'Gom $x$ về trái, số về phải; bước cuối luôn là PHÉP CHIA cho hệ số của $x$.',
    workedExample: '$-3x + 12 = 3 \\Rightarrow -3x = -9 \\Rightarrow x = 3$.',
    quickCheckPrompt: 'Giải phương trình $-2x + 10 = 0$, tìm $x$:',
    quickCheckAnswer: '5',
  },
  {
    id: 'S05',
    tier: 1,
    tierName: 'Tầng 1: Biến đổi Đại số cốt lõi (Lớp 7–8)',
    domain: 'Đại số',
    name: 'Nhân đơn thức, đa thức & Thu gọn đồng dạng',
    prereqs: ['S01', 'S03'],
    coreRule: 'Phân phối $A(B + C) = AB + AC$; gom các hạng tử cùng phần biến để cộng/trừ hệ số.',
    trap: 'Nhân phân phối thiếu hạng tử sau: $2(x - 3) = 2x - 3$.',
    tip: 'Kẻ mũi tên từ thừa số ngoài ngoặc tới TỪNG hạng tử bên trong ngoặc kèm dấu.',
    workedExample: '$3(x - 2) - 3x = 3x - 6 - 3x = -6$.',
    quickCheckPrompt: 'Rút gọn $4(x - 3) - 4x = ?$',
    quickCheckAnswer: '-12',
  },
  {
    id: 'S06',
    tier: 1,
    tierName: 'Tầng 1: Biến đổi Đại số cốt lõi (Lớp 7–8)',
    domain: 'Đại số',
    name: '3 Hằng đẳng thức cốt lõi (a±b)², a² - b²',
    prereqs: ['S05'],
    coreRule: '$(A \\pm B)^2 = A^2 \\pm 2AB + B^2$; $A^2 - B^2 = (A - B)(A + B)$.',
    trap: 'Khai triển thiếu $2AB$: $(x + 3)^2 = x^2 + 9$.',
    tip: 'Bình phương tổng/hiệu LUÔN có 3 hạng tử, đừng bao giờ bỏ quên $\\pm 2AB$ ở giữa!',
    workedExample: '$(x - 5)^2 = x^2 - 10x + 25$.',
    quickCheckPrompt: 'Hệ số của $x$ (kèm dấu) trong khai triển $(x - 6)^2$ là:',
    quickCheckAnswer: '-12',
  },
  {
    id: 'S07',
    tier: 1,
    tierName: 'Tầng 1: Biến đổi Đại số cốt lõi (Lớp 7–8)',
    domain: 'Đại số',
    name: 'Phân tích đa thức thành nhân tử (NTC & HĐT)',
    prereqs: ['S05', 'S06'],
    coreRule: 'Ưu tiên 1: Đặt nhân tử chung. Ưu tiên 2: Dùng hằng đẳng thức $A^2 - B^2$. Ưu tiên 3: Nhóm hạng tử.',
    trap: 'Đặt nhân tử chung $x^2 + x = x(x + 0)$ thay vì $x(x + 1)$.',
    tip: 'Khi rút hết cả hạng tử ra ngoài thì trong ngoặc luôn còn lại số 1!',
    workedExample: '$x^2 - 9 = (x - 3)(x + 3)$; $3x^2 + 3x = 3x(x + 1)$.',
    quickCheckPrompt: 'Tìm nghiệm dương của $x^2 - 16 = 0$:',
    quickCheckAnswer: '4',
  },
  {
    id: 'S08',
    tier: 2,
    tierName: 'Tầng 2: Trọng tâm Lớp 9 & Thi vào 10',
    domain: 'Đại số',
    name: 'Căn bậc hai & Đưa thừa số ra ngoài dấu căn',
    prereqs: ['S03', 'S01'],
    coreRule: '$\\sqrt{A^2 \\cdot B} = |A|\\sqrt{B}$ ($B \\ge 0$). Tuyệt đối KHÔNG tách căn của tổng/hiệu.',
    trap: 'Tách căn của tổng: $\\sqrt{9 + 16} = 3 + 4 = 7$ (đúng phải là $\\sqrt{25} = 5$).',
    tip: 'Chỉ tách căn của TÍCH hoặc THƯƠNG; phép cộng trong căn phải tính trước.',
    workedExample: '$\\sqrt{18} = \\sqrt{9 \\cdot 2} = 3\\sqrt{2}$.',
    quickCheckPrompt: 'Tính $\\sqrt{9 + 16} = ?$',
    quickCheckAnswer: '5',
  },
  {
    id: 'S09',
    tier: 2,
    tierName: 'Tầng 2: Trọng tâm Lớp 9 & Thi vào 10',
    domain: 'Phương trình',
    name: 'Giải Hệ PT bậc nhất 2 ẩn (Thế / Cộng đại số)',
    prereqs: ['S04', 'S01'],
    coreRule: 'Nhân cả hai vế để cân bằng hệ số 1 ẩn; cùng dấu thì TRỪ, trái dấu thì CỘNG để khử ẩn.',
    trap: 'Nhân PT với một số nhưng quên nhân vế phải.',
    tip: 'Sau khi tìm được $x$, thay vào PT đơn giản nhất tìm $y$ rồi thử lại cả 2 PT.',
    workedExample: '$\\begin{cases} x+y=7 \\\\ x-y=3 \\end{cases} \\Rightarrow 2x=10 \\Rightarrow x=5, y=2$.',
    quickCheckPrompt: 'Hệ $x + y = 8$ và $x - y = 2$ có nghiệm $x = ?$',
    quickCheckAnswer: '5',
  },
  {
    id: 'S10',
    tier: 2,
    tierName: 'Tầng 2: Trọng tâm Lớp 9 & Thi vào 10',
    domain: 'Phương trình',
    name: 'Giải Phương trình bậc hai & Công thức Δ',
    prereqs: ['S01', 'S03', 'S08'],
    coreRule: '$\\Delta = b^2 - 4ac$. Nếu $\\Delta > 0$: $x_{1,2} = \\frac{-b \\pm \\sqrt{\\Delta}}{2a}$.',
    trap: 'Tính $b^2$ khi $b = -5$ ra $-25$ thay vì $+25$.',
    tip: 'Luôn đóng ngoặc khi bình phương số âm: $(-5)^2 = 25$.',
    workedExample: '$x^2 - 5x + 6 = 0 \\Rightarrow \\Delta = (-5)^2 - 24 = 1 \\Rightarrow x = 2; x = 3$.',
    quickCheckPrompt: 'Tính $\\Delta$ của $x^2 - 6x + 5 = 0$:',
    quickCheckAnswer: '16',
  },
  {
    id: 'S11',
    tier: 2,
    tierName: 'Tầng 2: Trọng tâm Lớp 9 & Thi vào 10',
    domain: 'Hàm số',
    name: 'Hàm số bậc nhất y = ax + b & Vẽ đồ thị',
    prereqs: ['S04'],
    coreRule: 'Cắt trục tung $Oy$ cho $x = 0 \\Rightarrow (0; b)$. Cắt trục hoành $Ox$ cho $y = 0 \\Rightarrow (-b/a; 0)$.',
    trap: 'Nhầm giao trục $Ox$ ($y=0$) với $Oy$ ($x=0$), viết ngược tọa độ $(b; 0)$.',
    tip: 'Tọa độ điểm LUÔN viết $(x \\text{ trước} ; y \\text{ sau})$.',
    workedExample: '$y = 2x - 6$ cắt $Oy$ tại $(0; -6)$ và cắt $Ox$ tại $(3; 0)$.',
    quickCheckPrompt: 'Hoành độ giao điểm với trục $Ox$ của $y = 3x - 9$ là:',
    quickCheckAnswer: '3',
  },
  {
    id: 'S12',
    tier: 3,
    tierName: 'Tầng 3: Hình học, Bất phương trình & Chuyển cấp THPT',
    domain: 'Hình học',
    name: 'Góc, Đường thẳng song song & Tổng góc tam giác',
    prereqs: ['S01'],
    coreRule: 'Tổng 3 góc trong tam giác bằng $180^\\circ$. Hai góc kề bù tổng $180^\\circ$. So le trong / đồng vị bằng nhau khi song song.',
    trap: 'Nhầm tổng 3 góc tam giác thành $360^\\circ$.',
    tip: 'Nhận dạng chữ Z (so le trong) và chữ F (đồng vị) khi có hai đường thẳng song song.',
    workedExample: '$\\Delta ABC$ có $\\widehat{A}=50^\\circ, \\widehat{B}=60^\\circ \\Rightarrow \\widehat{C} = 180^\\circ - 110^\\circ = 70^\\circ$.',
    quickCheckPrompt: 'Tam giác vuông có một góc nhọn $35^\\circ$, góc nhọn còn lại bao nhiêu độ?',
    quickCheckAnswer: '55',
  },
  {
    id: 'S13',
    tier: 3,
    tierName: 'Tầng 3: Hình học, Bất phương trình & Chuyển cấp THPT',
    domain: 'Hình học',
    name: 'Định lý Pytago & Tam giác đồng dạng (g.g)',
    prereqs: ['S02', 'S08', 'S12'],
    coreRule: 'Tam giác vuông: $\\text{huyền}^2 = \\text{vuông}_1^2 + \\text{vuông}_2^2$. Đồng dạng: tỉ số cạnh tương ứng bằng $k$.',
    trap: 'Tính cạnh góc vuông lại đi cộng hai bình phương thay vì lấy $\\text{huyền}^2 - \\text{vuông}^2$.',
    tip: 'Luôn xác định cạnh HUYỀN (đối diện góc vuông $90^\\circ$) trước khi bấm máy.',
    workedExample: 'Tam giác vuông có 2 cạnh góc vuông $6, 8 \\Rightarrow \\text{huyền} = \\sqrt{36+64} = 10$.',
    quickCheckPrompt: 'Tam giác vuông có cạnh huyền $13$, một cạnh góc vuông $5$. Cạnh góc vuông kia bằng:',
    quickCheckAnswer: '12',
  },
  {
    id: 'S14',
    tier: 3,
    tierName: 'Tầng 3: Hình học, Bất phương trình & Chuyển cấp THPT',
    domain: 'Hình học',
    name: 'Tỉ số lượng giác (sin, cos, tan) tam giác vuông',
    prereqs: ['S13'],
    coreRule: '$\\sin = \\frac{\\text{Đối}}{\\text{Huyền}}$, $\\cos = \\frac{\\text{Kề}}{\\text{Huyền}}$, $\\tan = \\frac{\\text{Đối}}{\\text{Kề}}$.',
    trap: 'Nhầm cạnh đối và cạnh kề khi đổi từ góc $B$ sang góc $C$.',
    tip: '"Sin đi học (Đối/Huyền), Cos không hư (Kề/Huyền), Tan đoàn kết (Đối/Kề)".',
    workedExample: '$\\Delta ABC$ vuông tại $A$ ($AB=3, AC=4, BC=5$): $\\sin B = AC/BC = 4/5$.',
    quickCheckPrompt: 'Cho $\\Delta ABC$ vuông tại $A$ ($AB=3, AC=4, BC=5$). Tính $\\tan B$ (dạng a/b):',
    quickCheckAnswer: '4/3',
  },
  {
    id: 'S15',
    tier: 3,
    tierName: 'Tầng 3: Hình học, Bất phương trình & Chuyển cấp THPT',
    domain: 'Phương trình',
    name: 'Bất phương trình bậc nhất & Xét dấu nhị thức',
    prereqs: ['S04'],
    coreRule: 'Cộng/trừ giữ chiều; nhân/chia với SỐ ÂM bắt buộc ĐỔI CHIỀU bất phương trình.',
    trap: 'Chia hai vế cho số âm nhưng quên quay ngược dấu bất đẳng thức.',
    tip: 'Khoanh tròn dấu trừ trước $x$ làm chuông báo động đổi chiều ngay lập tức!',
    workedExample: '$-3x > 12 \\Rightarrow x < -4$.',
    quickCheckPrompt: 'Tìm số nguyên lớn nhất thỏa mãn $-2x > -10$:',
    quickCheckAnswer: '4',
  },
  {
    id: 'S16',
    tier: 3,
    tierName: 'Tầng 3: Hình học, Bất phương trình & Chuyển cấp THPT',
    domain: 'Hàm số',
    name: 'Hàm số bậc hai y = ax² + bx + c & Đỉnh Parabol',
    prereqs: ['S10', 'S11'],
    coreRule: 'Tọa độ đỉnh $I\\left(-\\frac{b}{2a}; y_I\\right)$ với $y_I = f(x_I)$. Trục đối xứng $x = -\\frac{b}{2a}$.',
    trap: 'Quên dấu trừ trong $x_I = -\\frac{b}{2a}$ khi $b$ âm.',
    tip: 'Tính $x_I = -b/(2a)$ trước, sau đó thay số $x_I$ trực tiếp vào hàm số tìm $y_I$.',
    workedExample: '$y = x^2 - 4x + 5$ có $x_I = -(-4)/2 = 2, y_I = 4 - 8 + 5 = 1 \\Rightarrow I(2; 1)$.',
    quickCheckPrompt: 'Hoành độ đỉnh $x_I$ của Parabol $y = x^2 - 6x + 2$ là:',
    quickCheckAnswer: '3',
  },
];

export const SKILL_MAP: Record<string, FoundationalSkill> = Object.fromEntries(
  FOUNDATIONAL_SKILLS.map((s) => [s.id, s])
);

// ==================== PREREQUISITE GRAPH BOTTLENECK ANALYZER ====================
export interface BottleneckDiagnostic {
  skill: FoundationalSkill;
  level: MasteryLevel;
  blockedSkills: string[]; // Downstream skills whose prereqs depend on this skill
  priorityScore: number;
}

/**
 * Traces the prerequisite DAG to find root-cause missing skills (`level <= 1`)
 * that block the highest number of downstream skills.
 */
export function analyzeBottlenecks(mastery: Record<string, MasteryLevel>): BottleneckDiagnostic[] {
  const getLvl = (id: string): MasteryLevel => mastery[id] ?? 0;

  // Compute transitive downstream dependents for every skill
  const dependents = new Map<string, Set<string>>();
  FOUNDATIONAL_SKILLS.forEach((s) => dependents.set(s.id, new Set()));

  const collectAncestors = (skillId: string, visited = new Set<string>()): Set<string> => {
    const sk = SKILL_MAP[skillId];
    if (!sk) return visited;
    for (const p of sk.prereqs) {
      if (!visited.has(p)) {
        visited.add(p);
        collectAncestors(p, visited);
      }
    }
    return visited;
  };

  for (const sk of FOUNDATIONAL_SKILLS) {
    const ancs = collectAncestors(sk.id);
    ancs.forEach((a) => dependents.get(a)?.add(sk.id));
  }

  const weak = FOUNDATIONAL_SKILLS.filter((s) => getLvl(s.id) <= 1);
  return weak
    .map((skill) => {
      const level = getLvl(skill.id);
      const blocked = Array.from(dependents.get(skill.id) || []).filter((id) => getLvl(id) <= 1);
      // Higher priority for Tier 0/1 root skills with level 0 and many blocked downstream skills
      const priorityScore = (2 - level) * 10 + blocked.length * 4 + (3 - skill.tier) * 3;
      return { skill, level, blockedSkills: blocked, priorityScore };
    })
    .sort((a, b) => b.priorityScore - a.priorityScore);
}

// ==================== 4-STAGE VƯỢT CHƯỚNG NGẠI VẬT FUNNEL ====================
export interface StageMeta {
  stage: 1 | 2 | 3 | 4;
  name: string;
  shortName: string;
  desc: string;
  colorClass: string;
}

export function computeStudentStage(
  mastery: Record<string, MasteryLevel>,
  latestScore: number
): StageMeta {
  const greenCount = FOUNDATIONAL_SKILLS.filter((s) => (mastery[s.id] ?? 0) >= 2).length;
  const tier0Ok = ['S01', 'S02', 'S03'].every((id) => (mastery[id] ?? 0) >= 2);
  if (greenCount >= 13 && latestScore >= 8.0) {
    return {
      stage: 4,
      name: 'Chặng 4: Tự Lập & Chinh Phục 8.0+',
      shortName: 'Chặng 4 (8.0+)',
      desc: 'Đã vững nền tảng cốt lõi, sẵn sàng luyện đề tổng hợp & nâng cao.',
      colorClass: 'bg-blue-600 text-white',
    };
  }
  if (greenCount >= 8 && latestScore >= 6.5) {
    return {
      stage: 3,
      name: 'Chặng 3: Vững Chuẩn 6.5+',
      shortName: 'Chặng 3 (6.5+)',
      desc: 'Làm chủ đại số cơ bản, tăng tốc giải hệ/PT bậc 2 & hình học.',
      colorClass: 'bg-emerald-600 text-white',
    };
  }
  if ((tier0Ok || greenCount >= 4) && latestScore >= 5.0) {
    return {
      stage: 2,
      name: 'Chặng 2: Ổn Định Vượt Ngưỡng 5.0',
      shortName: 'Chặng 2 (5.0+)',
      desc: 'Đã thoát vùng mất gốc số học, đang gia cố PT & Hằng đẳng thức.',
      colorClass: 'bg-amber-500 text-slate-950',
    };
  }
  return {
    stage: 1,
    name: 'Chặng 1: Khơi Thông & Vá Gốc Khẩn Cấp',
    shortName: 'Chặng 1 (Vá gốc)',
    desc: 'Tập trung 100% vào quy tắc dấu, phân số, chuyển vế & bài điền khuyết.',
    colorClass: 'bg-rose-600 text-white',
  };
}

// ==================== SEEDED 3-TIER PROCEDURAL GENERATOR (ALL 16 SKILLS S01–S16) ====================
function createSeededRng(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rng: () => number, min: number, max: number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

export function generateProblemsForSkill(skillId: string, seed = 1): SkillProblemSet {
  const sk = SKILL_MAP[skillId] || FOUNDATIONAL_SKILLS[0];
  const rng = createSeededRng(seed * 97 + sk.id.charCodeAt(2) * 31 + sk.id.charCodeAt(1) * 13);

  switch (sk.id) {
    case 'S01': {
      const a = randInt(rng, 4, 9), b = randInt(rng, 2, 7), c = randInt(rng, 3, 8), d = randInt(rng, 2, 6), k = randInt(rng, 2, 5);
      return {
        skill: sk, seed,
        spotError: {
          prompt: `Tính $A = -${a} - ${b}$ và phá ngoặc $B = -(${c} - ${d})$. Tìm kết quả đúng của $A$:`,
          wrongWork: `Bạn viết $A = -${Math.abs(a - b)}$ và $B = -${c} - ${d}$`,
          trapExplain: `$-${a} - ${b} = -${a + b}$; trước ngoặc có dấu trừ nên $-(${c} - ${d}) = -${c} + ${d} = ${-c + d}$.`,
          correctAnswer: `A = -${a + b}; B = ${-c + d}`,
          plainAnswer: String(-a - b),
        },
        guided: {
          prompt: `Tính nhanh: $P = -${a} - (${b} - ${a})$`,
          stepsSummary: `Phá ngoặc: $-${a} - ${b} + [\\dots] = [\\dots]$`,
          blanks: [
            { before: `P = -${a} - ${b} + `, answer: String(a), after: '', errorHint: `Trước ngoặc là dấu trừ nên -${a} đổi thành +${a}.` },
            { before: ' = ', answer: String(-b), after: '', errorHint: `-${a} + ${a} = 0, còn lại -${b}.` },
          ],
          hint: `Đổi dấu $-${a}$ thành $+${a}$ rồi triệt tiêu.`,
          answer: `${a} và ${-b}`,
        },
        independent: [
          { prompt: `Tính: $-${b} - ${c} + ${b + k}$`, hint: `Nhóm $-${b} + ${b + k} = ${k}$, rồi lấy ${k} - ${c}.`, answer: String(-c + k) },
          { prompt: `Tính: $${c} - (${c} + ${d})$`, hint: `Phá ngoặc đổi dấu thành $${c} - ${c} - ${d}$.`, answer: String(-d) },
        ],
      };
    }

    case 'S02': {
      const pairs = [[2, 3], [2, 5], [3, 4], [3, 5], [4, 5]];
      const [p, q] = pairs[randInt(rng, 0, pairs.length - 1)];
      const k = randInt(rng, 2, 4);
      const den = p * q, num = p + q;
      return {
        skill: sk, seed,
        spotError: {
          prompt: `Bạn An cộng phân số $\\frac{1}{${p}} + \\frac{1}{${q}}$. Tìm kết quả đúng (dạng a/b):`,
          wrongWork: `$\\frac{1+1}{${p}+${q}} = \\frac{2}{${p + q}}$`,
          trapExplain: `Không cộng tử với tử, mẫu với mẫu! Quy đồng mẫu chung ${den}: $\\frac{${q}}{${den}} + \\frac{${p}}{${den}} = \\frac{${num}}{${den}}$.`,
          correctAnswer: `${num}/${den}`,
          plainAnswer: `${num}/${den}`,
        },
        guided: {
          prompt: `Quy đồng và tính: $\\frac{1}{${p}} + \\frac{1}{${q}}$`,
          stepsSummary: `Mẫu chung ${den}: $\\frac{[\\dots]}{${den}} + \\frac{[\\dots]}{${den}} = \\frac{[\\dots]}{${den}}$`,
          blanks: [
            { before: 'Tử mới 1: ', answer: String(q), after: `/${den}`, errorHint: `Nhân cả tử & mẫu của 1/${p} với ${q}.` },
            { before: '+ Tử mới 2: ', answer: String(p), after: `/${den}`, errorHint: `Nhân cả tử & mẫu của 1/${q} với ${p}.` },
            { before: '⇒ Tổng tử = ', answer: String(num), after: `/${den}`, errorHint: `Cộng hai tử: ${q} + ${p} = ${num}.` },
          ],
          hint: `Mẫu chung là ${den}.`,
          answer: `${num}/${den}`,
        },
        independent: [
          { prompt: `Rút gọn tối giản phân số $\\frac{${k * p}}{${k * q}}$ (dạng a/b):`, hint: `Chia cả tử và mẫu cho ${k}.`, answer: `${p}/${q}`, exactOnly: true },
          { prompt: `Tính hiệu $\\frac{1}{${p}} - \\frac{1}{${2 * p}}$ (dạng a/b):`, hint: `Quy đồng mẫu chung ${2 * p}.`, answer: `1/${2 * p}` },
        ],
      };
    }

    case 'S03': {
      const a = randInt(rng, 2, 5), b = randInt(rng, 2, 4), c = randInt(rng, 3, 6), n = randInt(rng, 2, 3);
      const sq = a * a, prod = b * c;
      return {
        skill: sk, seed,
        spotError: {
          prompt: `Bạn Hùng tính $(- ${a})^2 + ${b} \\times ${c}$. Tìm kết quả đúng:`,
          wrongWork: `$-${sq} + ${prod} = ${-sq + prod}$`,
          trapExplain: `$(-${a})^2$ có ngoặc mũ chẵn nên bằng $+${sq}$, không phải $-${sq}$.`,
          correctAnswer: String(sq + prod),
          plainAnswer: String(sq + prod),
        },
        guided: {
          prompt: `Tính đúng thứ tự: $A = (-${a})^2 - ${b} \\times ${c}$`,
          stepsSummary: `$A = [\\dots] - [\\dots] = [\\dots]$`,
          blanks: [
            { before: 'A = ', answer: String(sq), after: ' - ', errorHint: `(-${a})² = +${sq}.` },
            { before: '', answer: String(prod), after: '', errorHint: `Nhân trước: ${b} × ${c} = ${prod}.` },
            { before: ' = ', answer: String(sq - prod), after: '', errorHint: `${sq} - ${prod} = ${sq - prod}.` },
          ],
          hint: `Lũy thừa → Nhân → Trừ.`,
          answer: String(sq - prod),
        },
        independent: [
          { prompt: `Tính: $(-${a})^2 + (-${n})^3$`, hint: `${sq} - ${n ** 3}.`, answer: String(sq - n ** 3) },
          { prompt: `Tính: $${c} + ${b} \\times ${n}^2$`, hint: `Tính ${n}² rồi nhân ${b}, sau cùng cộng ${c}.`, answer: String(c + b * n * n) },
        ],
      };
    }

    case 'S04': {
      const a = randInt(rng, 2, 5), xSol = randInt(rng, 2, 6), b = randInt(rng, 3, 9), c = a * xSol - b;
      const ga = randInt(rng, 2, 4), gx = randInt(rng, 2, 5), gb = randInt(rng, 4, 10), gc = -ga * gx + gb;
      const ia = randInt(rng, 2, 5), ix = randInt(rng, 2, 7), ib = randInt(rng, 3, 9), ic = ia * ix + ib;
      const ja = randInt(rng, 2, 4), jx = randInt(rng, 1, 6), jb = randInt(rng, 5, 11), jc = ja * jx - jb;
      return {
        skill: sk, seed,
        spotError: {
          prompt: `Bạn Minh giải $${a}x - ${b} = ${c}$. Tìm nghiệm $x$ đúng:`,
          wrongWork: `$${a}x = ${c} - ${b}$`,
          trapExplain: `Chuyển $-${b}$ sang vế phải phải đổi thành $+${b}$, được $${a}x = ${c + b} \\Rightarrow x = ${xSol}$.`,
          correctAnswer: `x = ${xSol}`,
          plainAnswer: String(xSol),
        },
        guided: {
          prompt: `Giải PT: $-${ga}x + ${gb} = ${gc}$`,
          stepsSummary: `$-${ga}x = ${gc} - [\\dots] = [\\dots] \\Rightarrow x = [\\dots]$`,
          blanks: [
            { before: `-${ga}x = ${gc} - `, answer: String(gb), after: '', errorHint: `Chuyển +${gb} thành -${gb}.` },
            { before: ' = ', answer: String(-ga * gx), after: '', errorHint: `${gc} - ${gb} = ${-ga * gx}.` },
            { before: ' ⇒ x = ', answer: String(gx), after: '', errorHint: `(${-ga * gx}) : (-${ga}) = ${gx}.` },
          ],
          hint: `Chuyển $+${gb}$ rồi chia cho $-${ga}$.`,
          answer: `x = ${gx}`,
        },
        independent: [
          { prompt: `Tìm $x$: $${ia}x + ${ib} = ${ic}$`, hint: `${ia}x = ${ic} - ${ib}.`, answer: String(ix) },
          { prompt: `Tìm $x$: $${ja}x - ${jb} = ${jc}$`, hint: `${ja}x = ${jc} + ${jb}.`, answer: String(jx) },
        ],
      };
    }

    case 'S05': {
      const k = randInt(rng, 2, 5), m = randInt(rng, 2, 6), p = randInt(rng, 2, 7);
      return {
        skill: sk, seed,
        spotError: {
          prompt: `Bạn Lan khai triển $${k}(x - ${m})$. Nhập hệ số tự do đúng:`,
          wrongWork: `$${k}x - ${m}$`,
          trapExplain: `Phải nhân ${k} với cả $(-${m})$: $${k}x - ${k * m}$.`,
          correctAnswer: `${k}x - ${k * m}`,
          plainAnswer: String(-k * m),
        },
        guided: {
          prompt: `Rút gọn: $A = ${k}(x - ${m}) - ${k}x$`,
          stepsSummary: `$A = [\\dots]x - [\\dots] - ${k}x = [\\dots]$`,
          blanks: [
            { before: 'A = ', answer: String(k), after: 'x - ', errorHint: `Nhân ${k} với x được ${k}x.` },
            { before: '', answer: String(k * m), after: ` - ${k}x`, errorHint: `${k} × ${m} = ${k * m}.` },
            { before: ' = ', answer: String(-k * m), after: '', errorHint: `${k}x - ${k}x = 0, còn -${k * m}.` },
          ],
          hint: `Nhân phân phối rồi triệt tiêu $${k}x - ${k}x$.`,
          answer: String(-k * m),
        },
        independent: [
          { prompt: `Hệ số của $x$ sau khi thu gọn $${k + 2}(x + ${m}) - ${k}(x - 1)$:`, hint: `$(${k + 2} - ${k})x = 2x$.`, answer: '2' },
          { prompt: `Tính giá trị $B = ${k}(x - ${m}) + ${k * m}$ tại $x = ${p}$:`, hint: `Rút gọn $B = ${k}x$.`, answer: String(k * p) },
        ],
      };
    }

    case 'S06': {
      const a = randInt(rng, 2, 7), b = randInt(rng, 2, 6);
      return {
        skill: sk, seed,
        spotError: {
          prompt: `Bạn Tuấn khai triển $(x + ${a})^2$. Hệ số của $x$ bị thiếu là bao nhiêu?`,
          wrongWork: `$x^2 + ${a * a}$`,
          trapExplain: `Thiếu hạng tử giữa $2 \\cdot x \\cdot ${a} = ${2 * a}x$.`,
          correctAnswer: `${2 * a}`,
          plainAnswer: String(2 * a),
        },
        guided: {
          prompt: `Khai triển hằng đẳng thức $(x + ${a})^2$:`,
          stepsSummary: `$x^2 + [\\dots]x + [\\dots]$`,
          blanks: [
            { before: 'x² + ', answer: String(2 * a), after: 'x + ', errorHint: `2 × ${a} = ${2 * a}.` },
            { before: '', answer: String(a * a), after: '', errorHint: `${a}² = ${a * a}.` },
          ],
          hint: `$(A + B)^2 = A^2 + 2AB + B^2$.`,
          answer: `${2 * a} và ${a * a}`,
        },
        independent: [
          { prompt: `Hệ số của $x$ (kèm dấu) trong $(x - ${b})^2$:`, hint: `$-2 \\times ${b}$.`, answer: String(-2 * b) },
          { prompt: `Tính nhanh $${20 + b}^2 - ${b}^2$:`, hint: `$(${20 + b} - ${b})(${20 + b} + ${b}) = 20 \\times ${20 + 2 * b}$.`, answer: String(20 * (20 + 2 * b)) },
        ],
      };
    }

    case 'S07': {
      const a = randInt(rng, 2, 6), k = randInt(rng, 2, 5);
      return {
        skill: sk, seed,
        spotError: {
          prompt: `Bạn Mai đặt nhân tử chung $${a}x^2 + ${a}x = ${a}x(x + ?)$. Số đúng trong dấu ? là:`,
          wrongWork: `$${a}x(x + 0)$`,
          trapExplain: `Rút hết ${a}x ra ngoài thì trong ngoặc còn số 1: $${a}x(x + 1)$.`,
          correctAnswer: '1',
          plainAnswer: '1',
        },
        guided: {
          prompt: `Phân tích nhân tử: $x^2 - ${a * a}$`,
          stepsSummary: `$(x - [\\dots])(x + [\\dots])$`,
          blanks: [
            { before: '(x - ', answer: String(a), after: ')', errorHint: `${a * a} = ${a}².` },
            { before: '(x + ', answer: String(a), after: ')', errorHint: `HĐT A² - B² với B = ${a}.` },
          ],
          hint: `$A^2 - B^2 = (A - B)(A + B)$.`,
          answer: `${a} và ${a}`,
        },
        independent: [
          { prompt: `Nghiệm dương của $x^2 - ${a * a} = 0$:`, hint: `$(x-${a})(x+${a})=0$.`, answer: String(a) },
          { prompt: `Điền số ?: $${k}x + ${k * a} = ${k}(x + ?)$`, hint: `Chia ${k * a} cho ${k}.`, answer: String(a) },
        ],
      };
    }

    case 'S08': {
      const p = [2, 3, 5][randInt(rng, 0, 2)];
      const k = randInt(rng, 3, 6), m = randInt(rng, 1, k - 1);
      const [sa, sb, sc] = [[3, 4, 5], [6, 8, 10], [5, 12, 13]][randInt(rng, 0, 2)];
      return {
        skill: sk, seed,
        spotError: {
          prompt: `Bạn Nam tính $\\sqrt{${sa * sa} + ${sb * sb}}$. Tìm kết quả đúng:`,
          wrongWork: `$\\sqrt{${sa * sa}} + \\sqrt{${sb * sb}} = ${sa + sb}$`,
          trapExplain: `Không tách căn của phép cộng! Cộng trước: $\\sqrt{${sc * sc}} = ${sc}$.`,
          correctAnswer: String(sc),
          plainAnswer: String(sc),
        },
        guided: {
          prompt: `Đưa thừa số ra ngoài dấu căn: $\\sqrt{${k * k * p}}$`,
          stepsSummary: `$\\sqrt{${k}^2 \\cdot ${p}} = [\\dots]\\sqrt{[\\dots]}$`,
          blanks: [
            { before: '', answer: String(k), after: '√', errorHint: `Đưa ${k}² ra ngoài được ${k}.` },
            { before: '', answer: String(p), after: '', errorHint: `Trong căn còn ${p}.` },
          ],
          hint: `Tách ${k * k * p} = ${k}² × ${p}.`,
          answer: `${k}√${p}`,
        },
        independent: [
          { prompt: `Tính $\\sqrt{${k * k}} + \\sqrt{${(k + 2) ** 2}}$:`, hint: `${k} + ${k + 2}.`, answer: String(2 * k + 2) },
          { prompt: `Rút gọn $\\sqrt{${k * k * p}} - ${m}\\sqrt{${p}} = ?\\sqrt{${p}}$. Nhập ?:`, hint: `${k} - ${m}.`, answer: String(k - m) },
        ],
      };
    }

    case 'S09': {
      const x0 = randInt(rng, 2, 6), y0 = randInt(rng, 1, 5);
      const S = x0 + y0, D = x0 - y0;
      return {
        skill: sk, seed,
        spotError: {
          prompt: `Nhân 2 vào phương trình $x - y = ${D}$. Vế phải đúng là:`,
          wrongWork: `$2x - 2y = ${D}$`,
          trapExplain: `Phải nhân cả vế phải với 2: $2x - 2y = ${2 * D}$.`,
          correctAnswer: String(2 * D),
          plainAnswer: String(2 * D),
        },
        guided: {
          prompt: `Giải hệ: $\\begin{cases} x + y = ${S} \\\\ x - y = ${D} \\end{cases}$`,
          stepsSummary: `Cộng 2 PT: $2x = [\\dots] \\Rightarrow x = [\\dots] \\Rightarrow y = [\\dots]$`,
          blanks: [
            { before: '2x = ', answer: String(2 * x0), after: '', errorHint: `${S} + (${D}) = ${2 * x0}.` },
            { before: ' ⇒ x = ', answer: String(x0), after: '', errorHint: `${2 * x0} : 2 = ${x0}.` },
            { before: ' ⇒ y = ', answer: String(y0), after: '', errorHint: `${S} - ${x0} = ${y0}.` },
          ],
          hint: `Cộng hai PT để khử $y$.`,
          answer: `x = ${x0}, y = ${y0}`,
        },
        independent: [
          { prompt: `Tìm $x$ của hệ $x + y = ${S + 2}$ và $x - y = ${D}$:`, hint: `$2x = ${2 * x0 + 2}$.`, answer: String(x0 + 1) },
          { prompt: `Tìm $x$ của hệ $2x + y = ${2 * x0 + y0}$ và $x + y = ${S}$:`, hint: `Trừ hai PT để khử $y$.`, answer: String(x0) },
        ],
      };
    }

    case 'S10': {
      const x1 = randInt(rng, 1, 3), d = randInt(rng, 1, 4), x2 = x1 + d;
      const S = x1 + x2, P = x1 * x2, delta = d * d;
      const d2 = randInt(rng, 2, 4), S2 = 2 * x1 + d2, P2 = x1 * (x1 + d2);
      return {
        skill: sk, seed,
        spotError: {
          prompt: `Tính $\\Delta$ của $x^2 - ${S}x + ${P} = 0$. Tìm giá trị $\\Delta$ đúng:`,
          wrongWork: `$\\Delta = -${S}^2 - 4\\cdot ${P} = -${S * S + 4 * P}$`,
          trapExplain: `$(-${S})^2 = +${S * S}$, nên $\\Delta = ${S * S} - ${4 * P} = ${delta}$.`,
          correctAnswer: String(delta),
          plainAnswer: String(delta),
        },
        guided: {
          prompt: `Tính $\\Delta$ của $x^2 - ${S}x + ${P} = 0$:`,
          stepsSummary: `$\\Delta = (-${S})^2 - 4\\cdot 1 \\cdot ${P} = [\\dots] - [\\dots] = [\\dots]$`,
          blanks: [
            { before: 'Δ = ', answer: String(S * S), after: ' - ', errorHint: `(-${S})² = +${S * S}.` },
            { before: '', answer: String(4 * P), after: '', errorHint: `4 × ${P} = ${4 * P}.` },
            { before: ' = ', answer: String(delta), after: '', errorHint: `${S * S} - ${4 * P} = ${delta}.` },
          ],
          hint: `$\\Delta = b^2 - 4ac$.`,
          answer: `Δ = ${delta}`,
        },
        independent: [
          { prompt: `Nghiệm lớn của $x^2 - ${S}x + ${P} = 0$:`, hint: `$(${S} + \\sqrt{${delta}})/2$.`, answer: String(x2) },
          { prompt: `Tính $\\Delta$ của $x^2 - ${S2}x + ${P2} = 0$:`, hint: `${S2 * S2} - ${4 * P2}.`, answer: String(d2 * d2) },
        ],
      };
    }

    case 'S11': {
      const a = randInt(rng, 2, 5), x0 = randInt(rng, 1, 5), bMag = a * x0;
      return {
        skill: sk, seed,
        spotError: {
          prompt: `Giao điểm đồ thị $y = ${a}x + ${bMag}$ với trục tung $Oy$ có tung độ $y$ bằng:`,
          wrongWork: `Bạn viết $(${bMag}; 0)$`,
          trapExplain: `Trên $Oy$ có $x = 0$, tọa độ đúng là $(0; ${bMag})$.`,
          correctAnswer: String(bMag),
          plainAnswer: String(bMag),
        },
        guided: {
          prompt: `Tìm giao điểm của $y = ${a}x - ${bMag}$ với 2 trục tọa độ:`,
          stepsSummary: `Cắt $Oy$ tại $y = [\\dots]$; cắt $Ox$ tại $x = [\\dots]$`,
          blanks: [
            { before: 'Cắt Oy (x=0) ⇒ y = ', answer: String(-bMag), after: '', errorHint: `Thay x = 0 được -${bMag}.` },
            { before: 'Cắt Ox (y=0) ⇒ x = ', answer: String(x0), after: '', errorHint: `${a}x = ${bMag} ⇒ x = ${x0}.` },
          ],
          hint: `Cắt $Oy$ cho $x=0$; cắt $Ox$ cho $y=0$.`,
          answer: `y = -${bMag}, x = ${x0}`,
        },
        independent: [
          { prompt: `Tính giá trị $y = ${a}x + ${x0}$ tại $x = 2$:`, hint: `${a}×2 + ${x0}.`, answer: String(2 * a + x0) },
          { prompt: `Hoành độ giao điểm với $Ox$ của $y = ${a}x - ${a * (x0 + 1)}$:`, hint: `Cho $y=0$.`, answer: String(x0 + 1) },
        ],
      };
    }

    case 'S12': {
      const A = randInt(rng, 35, 65), B = randInt(rng, 45, 75), C = 180 - A - B;
      return {
        skill: sk, seed,
        spotError: {
          prompt: `Tính góc $C$ của $\\Delta ABC$ biết $\\widehat{A}=${A}^\\circ, \\widehat{B}=${B}^\\circ$. Nhập số đo độ:`,
          wrongWork: `$360^\\circ - (${A}^\\circ + ${B}^\\circ) = ${360 - A - B}^\\circ$`,
          trapExplain: `Tổng 3 góc tam giác là $180^\\circ$, nên $\\widehat{C} = 180^\\circ - ${A + B}^\\circ = ${C}^\\circ$.`,
          correctAnswer: `${C}°`,
          plainAnswer: String(C),
        },
        guided: {
          prompt: `Tính góc $C$ biết $\\widehat{A}=${A}^\\circ, \\widehat{B}=${B}^\\circ$:`,
          stepsSummary: `$\\widehat{C} = 180^\\circ - ([\\dots]^\\circ + [\\dots]^\\circ) = [\\dots]^\\circ$`,
          blanks: [
            { before: '180° - (', answer: String(A), after: '° + ', errorHint: `Góc A = ${A}°.` },
            { before: '', answer: String(B), after: '°)', errorHint: `Góc B = ${B}°.` },
            { before: ' = ', answer: String(C), after: '°', errorHint: `180 - ${A + B} = ${C}°.` },
          ],
          hint: `Tổng 3 góc tam giác bằng $180^\\circ$.`,
          answer: `${C}°`,
        },
        independent: [
          { prompt: `Tam giác vuông có một góc nhọn $${A}^\\circ$. Góc nhọn còn lại bằng bao nhiêu độ?`, hint: `90 - ${A}.`, answer: String(90 - A) },
          { prompt: `Hai góc kề bù, một góc bằng $${A + 40}^\\circ$. Góc kia bằng bao nhiêu độ?`, hint: `180 - ${A + 40}.`, answer: String(140 - A) },
        ],
      };
    }

    case 'S13': {
      const [a, b, c] = [[3, 4, 5], [6, 8, 10], [5, 12, 13], [9, 12, 15]][randInt(rng, 0, 3)];
      const scale = randInt(rng, 2, 3);
      return {
        skill: sk, seed,
        spotError: {
          prompt: `$\\Delta ABC$ vuông tại $A$, huyền $BC=${c}, AB=${a}$. Tính đúng độ dài $AC$:`,
          wrongWork: `$AC^2 = ${c}^2 + ${a}^2 = ${c * c + a * a}$`,
          trapExplain: `$AC$ là cạnh góc vuông: $AC^2 = ${c}^2 - ${a}^2 = ${b * b} \\Rightarrow AC = ${b}$.`,
          correctAnswer: String(b),
          plainAnswer: String(b),
        },
        guided: {
          prompt: `$\\Delta ABC$ vuông tại $A$ có $AB=${a}, AC=${b}$. Tính cạnh huyền $BC$:`,
          stepsSummary: `$BC^2 = [\\dots]^2 + [\\dots]^2 = [\\dots] \\Rightarrow BC = [\\dots]$`,
          blanks: [
            { before: 'BC² = ', answer: String(a), after: '² + ', errorHint: `AB = ${a}.` },
            { before: '', answer: String(b), after: '²', errorHint: `AC = ${b}.` },
            { before: ' = ', answer: String(c * c), after: '', errorHint: `${a * a} + ${b * b} = ${c * c}.` },
            { before: ' ⇒ BC = ', answer: String(c), after: '', errorHint: `√${c * c} = ${c}.` },
          ],
          hint: `$\\text{huyền}^2 = \\text{vuông}_1^2 + \\text{vuông}_2^2$.`,
          answer: String(c),
        },
        independent: [
          { prompt: `$\\Delta MNP$ vuông tại $M$, huyền $NP=${c}, MN=${a}$. Tính $MP$:`, hint: `$\\sqrt{${c * c}-${a * a}}$.`, answer: String(b) },
          { prompt: `$\\Delta DEF \\sim \\Delta ABC$ tỉ số $k=${scale}$, biết $AB=${a}$. Tính $DE$:`, hint: `$DE = k \\times AB$.`, answer: String(scale * a) },
        ],
      };
    }

    case 'S14': {
      const [a, b, c] = [[3, 4, 5], [5, 12, 13]][randInt(rng, 0, 1)];
      return {
        skill: sk, seed,
        spotError: {
          prompt: `$\\Delta ABC$ vuông tại $A$ ($AB=${a}, AC=${b}, BC=${c}$). Tính đúng $\\sin B$ (dạng a/b):`,
          wrongWork: `$\\sin B = AB/BC = ${a}/${c}$`,
          trapExplain: `Cạnh đối của góc $B$ là $AC = ${b}$, nên $\\sin B = ${b}/${c}$.`,
          correctAnswer: `${b}/${c}`,
          plainAnswer: `${b}/${c}`,
        },
        guided: {
          prompt: `$\\Delta ABC$ vuông tại $A$ ($AB=${a}, AC=${b}, BC=${c}$). Tính $\\sin B$:`,
          stepsSummary: `$\\sin B = \\frac{[\\dots]}{[\\dots]}$`,
          blanks: [
            { before: 'Đối (AC) = ', answer: String(b), after: ' / ', errorHint: `Đối góc B là AC = ${b}.` },
            { before: 'Huyền (BC) = ', answer: String(c), after: '', errorHint: `Huyền là BC = ${c}.` },
          ],
          hint: `Sin = Đối / Huyền.`,
          answer: `${b}/${c}`,
        },
        independent: [
          { prompt: `Với $\\Delta ABC$ trên, tính $\\tan B$ (dạng a/b):`, hint: `Đối / Kề = AC / AB.`, answer: `${b}/${a}` },
          { prompt: `Với $\\Delta ABC$ trên, tính $\\cos C$ (dạng a/b):`, hint: `Kề góc C là AC.`, answer: `${b}/${c}` },
        ],
      };
    }

    case 'S15': {
      const a = randInt(rng, 2, 5), k = randInt(rng, 1, 5), c = randInt(rng, 3, 9), d = c - a * k;
      return {
        skill: sk, seed,
        spotError: {
          prompt: `Giải BPT $-${a}x > ${a * k}$. Bạn An ghi $x > -${k}$. Nhập kết quả đúng (VD: x<-${k}):`,
          wrongWork: `$x > -${k}$`,
          trapExplain: `Chia 2 vế cho số âm $-${a}$ phải ĐỔI CHIỀU thành $x < -${k}$.`,
          correctAnswer: `x < -${k}`,
          plainAnswer: `x<-${k}`,
        },
        guided: {
          prompt: `Giải BPT $-${a}x + ${c} \\le ${d}$:`,
          stepsSummary: `$-${a}x \\le [\\dots] \\Rightarrow x \\ge [\\dots]$`,
          blanks: [
            { before: `-${a}x ≤ `, answer: String(d - c), after: '', errorHint: `${d} - ${c} = ${d - c}.` },
            { before: ' ⇒ x ≥ ', answer: String(k), after: '', errorHint: `(${d - c}) : (-${a}) = ${k} (đổi chiều!).` },
          ],
          hint: `Chia cho $-${a}$ nhớ đổi chiều $\\le$ thành $\\ge$.`,
          answer: `x ≥ ${k}`,
        },
        independent: [
          { prompt: `Số nguyên nhỏ nhất thỏa mãn $x > ${k}$:`, hint: `Số nguyên liền sau ${k}.`, answer: String(k + 1) },
          { prompt: `Nghiệm của nhị thức $f(x) = ${a}x - ${a * k} = 0$:`, hint: `${a}x = ${a * k}.`, answer: String(k) },
        ],
      };
    }

    default: {
      // S16: Parabol
      const a = randInt(rng, 1, 2), xI = randInt(rng, 1, 3), b = -2 * a * xI, c = randInt(rng, 1, 6);
      const yI = a * xI * xI + b * xI + c;
      return {
        skill: sk, seed,
        spotError: {
          prompt: `Tìm hoành độ đỉnh $x_I$ của Parabol $y = ${a}x^2 - ${Math.abs(b)}x + ${c}$:`,
          wrongWork: `$x_I = \\frac{${b}}{2\\cdot ${a}} = ${-xI}$`,
          trapExplain: `Công thức đúng có dấu trừ: $x_I = -\\frac{b}{2a} = -\\frac{${b}}{${2 * a}} = ${xI}$.`,
          correctAnswer: String(xI),
          plainAnswer: String(xI),
        },
        guided: {
          prompt: `Tìm tọa độ đỉnh $I$ của $y = ${a}x^2 - ${Math.abs(b)}x + ${c}$:`,
          stepsSummary: `$x_I = -(${b})/(2\\cdot[\\dots]) = [\\dots] \\Rightarrow y_I = [\\dots]$`,
          blanks: [
            { before: `x_I = -(${b}) / (2 · `, answer: String(a), after: ')', errorHint: `Hệ số a = ${a}.` },
            { before: ' = ', answer: String(xI), after: '', errorHint: `${Math.abs(b)} : ${2 * a} = ${xI}.` },
            { before: ' ⇒ y_I = ', answer: String(yI), after: '', errorHint: `Thay x = ${xI} vào hàm số.` },
          ],
          hint: `Tính $x_I = -b/(2a)$ trước, rồi thay vào hàm số tìm $y_I$.`,
          answer: `I(${xI}; ${yI})`,
        },
        independent: [
          { prompt: `Tính tung độ đỉnh $y_I$ của $y = ${a}x^2 - ${Math.abs(b)}x + ${c + 2}$:`, hint: `Thay $x = ${xI}$ vào hàm số.`, answer: String(yI + 2) },
          { prompt: `Trục đối xứng của $y = x^2 - ${2 * (xI + 1)}x + 3$ là đường thẳng $x = ?$`, hint: `$-b/(2a)$.`, answer: String(xI + 1) },
        ],
      };
    }
  }
}

// ==================== CONTENT PACK VALIDATOR (mystudents-tbs-pack/v1) ====================
export function validateLmsContentPack(raw: unknown): { ok: boolean; pack?: LmsContentPack; error?: string } {
  if (!raw || typeof raw !== 'object') return { ok: false, error: 'Dữ liệu JSON không phải đối tượng hợp lệ.' };
  const obj = raw as Record<string, unknown>;
  const packName = String(obj.packName || obj.title || '').trim();
  if (!packName) return { ok: false, error: 'Thiếu trường packName / title.' };

  const supportLessons = Array.isArray(obj.supportLessons) ? obj.supportLessons : [];
  const assessments = Array.isArray(obj.assessments) ? obj.assessments : [];
  if (supportLessons.length === 0 && assessments.length === 0) {
    return { ok: false, error: 'Gói học liệu phải có ít nhất 1 bài Vá gốc (supportLessons) hoặc 1 đề kiểm tra (assessments).' };
  }

  return {
    ok: true,
    pack: {
      id: String(obj.id || `pack_${Date.now().toString(36)}`),
      packType: obj.packType === 'toangoc-content-pack' ? 'toangoc-content-pack' : 'mystudents-tbs-pack/v1',
      packName,
      grade: String(obj.grade || '9'),
      targetMonth: String(obj.targetMonth || new Date().toLocaleDateString('vi-VN').slice(3)),
      author: String(obj.author || 'Giáo viên Toán TBS'),
      savedAt: String(obj.savedAt || new Date().toLocaleDateString('vi-VN')),
      supportLessons: supportLessons as LmsContentPack['supportLessons'],
      assessments: assessments as LmsContentPack['assessments'],
    },
  };
}

// ==================== PERSONALIZED A4 REMEDIATION WORKSHEET GENERATOR ====================
export function generateRemediationWorksheetHtml(params: {
  studentName: string;
  className: string;
  skillIds: string[];
  seed: number;
  includeAnswers: boolean;
}): string {
  const esc = (s: string) =>
    String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  const sets = params.skillIds.map((id) => generateProblemsForSkill(id, params.seed));

  const body = sets
    .map(
      (set, idx) => `
      <div class="block">
        <h3>PHẦN ${idx + 1}. [${esc(set.skill.id)}] ${esc(set.skill.name)}</h3>
        <div class="tip"><b>Quy tắc vàng:</b> ${esc(set.skill.coreRule)} • <b>Tránh bẫy:</b> ${esc(set.skill.trap)}</div>
        <p><b>Bài 1 (Bắt lỗi sai):</b> ${esc(set.spotError.prompt)}<br/><i>Lời giải sai:</i> ${esc(set.spotError.wrongWork)}</p>
        <p><b>Bài 2 (Điền khuyết từng bước):</b> ${esc(set.guided.prompt)}<br/>Khung giải: ${esc(set.guided.stepsSummary)}</p>
        <p><b>Bài 3 (Tự luyện 1):</b> ${esc(set.independent[0].prompt)}</p>
        <p><b>Bài 4 (Tự luyện 2):</b> ${esc(set.independent[1].prompt)}</p>
        ${
          params.includeAnswers
            ? `<div class="ans"><b>Đáp án GV:</b> B1: ${esc(set.spotError.correctAnswer)} | B2: ${esc(set.guided.answer)} | B3: ${esc(set.independent[0].answer)} | B4: ${esc(set.independent[1].answer)}</div>`
            : `<div class="lines"></div>`
        }
      </div>`
    )
    .join('');

  return `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8"/>
<title>Phiếu Vá Gốc Toán — ${esc(params.studentName)}</title>
<style>
  @page { size: A4 portrait; margin: 14mm 15mm; }
  body { font-family: "Times New Roman", serif; font-size: 12.5pt; line-height: 1.5; color: #000; }
  .head { display: flex; justify-content: space-between; border-bottom: 1.5px solid #000; padding-bottom: 6px; margin-bottom: 12px; }
  .block { border: 1px solid #94a3b8; border-radius: 8px; padding: 10px 14px; margin-bottom: 12px; page-break-inside: avoid; }
  h3 { margin: 0 0 6px; font-size: 13pt; color: #1e3a8a; }
  .tip { background: #f8fafc; border-left: 3px solid #2563eb; padding: 5px 8px; font-size: 11pt; margin-bottom: 8px; }
  .ans { background: #ecfdf5; border: 1px dashed #059669; padding: 6px 8px; font-size: 11pt; margin-top: 6px; }
  .lines { height: 54px; border-bottom: 1px dotted #94a3b8; }
</style>
</head>
<body>
  <div class="head">
    <div><b>TRƯỜNG TH-THCS-THPT THANH BÌNH</b><br/>Tổ Toán – Tin • Phiếu Luyện Tập Vá Gốc (Mã Seed #${params.seed})</div>
    <div style="text-align:right"><b>Học sinh:</b> ${esc(params.studentName)}<br/><b>Lớp:</b> ${esc(params.className)} • Ngày: ${new Date().toLocaleDateString('vi-VN')}</div>
  </div>
  ${body}
</body>
</html>`;
}

// ==================== DEFAULT SEED STUDENTS & PACK ====================
export const DEFAULT_LMS_STUDENTS: LmsStudentProfile[] = [
  {
    id: 'st-1',
    name: 'Trần Minh Khôi',
    grade: '9',
    className: '9A2',
    teacherName: 'Cô Lê Minh Phương',
    parentName: 'Chị Hương (Mẹ)',
    parentPhone: '0908 441 219',
    goal: 'Vá xong dấu ngoặc (S01), chuyển vế (S04) & PT bậc 2 đạt 6.5 điểm giữa kỳ',
    risk: 'high',
    lastActivityDate: new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10),
    directive: {
      text: 'Ưu tiên chốt quy tắc dấu ngoặc S01 trước thứ 6 và kiểm tra lại S04.',
      date: new Date().toLocaleDateString('vi-VN'),
      by: 'tailieutoantbs@gmail.com',
    },
    mastery: { S01: 0, S02: 0, S03: 1, S04: 0, S05: 1, S06: 0, S07: 0, S08: 0, S09: 0, S10: 0, S11: 1, S12: 2, S13: 1, S14: 0, S15: 0, S16: 0 },
    weeklyScores: [
      { week: 'Đầu vào', month: '10/2026', score: 3.0 },
      { week: 'Cuối T10', month: '10/2026', score: 4.5 },
      { week: 'Tuần 1', month: '11/2026', score: 5.0 },
      { week: 'Tuần 2', month: '11/2026', score: 5.5 },
      { week: 'Tuần 3', month: '11/2026', score: 6.5 },
    ],
    errorNotebook: [
      {
        id: 'err-seed-1',
        skillId: 'S01',
        prompt: 'Phá ngoặc và rút gọn: $8 - (8 + 5)$',
        wrongAnswer: '5',
        expected: '-5',
        hint: 'Trước ngoặc dấu trừ phải đổi $+5$ thành $-5$.',
        streak: 0,
        targetStreak: 2,
        mastered: false,
        source: 'lms',
        lastReviewed: '28/11/2026',
      },
      {
        id: 'err-seed-2',
        skillId: 'S04',
        prompt: 'Tìm $x$: $-2x = 6$',
        wrongAnswer: '8',
        expected: '-3',
        hint: 'Chia hai vế cho $-2$: $6 : (-2) = -3$.',
        streak: 1,
        targetStreak: 2,
        mastered: false,
        source: 'lms',
        lastReviewed: '29/11/2026',
      },
    ],
    microWins: 2,
  },
  {
    id: 'st-2',
    name: 'Nguyễn Ngọc Bảo Trân',
    grade: '9',
    className: '9A1',
    teacherName: 'Cô Lê Minh Phương',
    parentName: 'Anh Tuấn (Ba)',
    parentPhone: '0913 772 805',
    goal: 'Hết sai hằng đẳng thức và làm chắc câu Hệ PT + Hình cơ bản đạt 8.0+',
    risk: 'medium',
    lastActivityDate: new Date(Date.now() - 86400000).toISOString().slice(0, 10),
    mastery: { S01: 2, S02: 2, S03: 2, S04: 2, S05: 1, S06: 2, S07: 1, S08: 1, S09: 1, S10: 1, S11: 2, S12: 2, S13: 0, S14: 0, S15: 1, S16: 1 },
    weeklyScores: [
      { week: 'Đầu vào', month: '10/2026', score: 4.5 },
      { week: 'Cuối T10', month: '10/2026', score: 5.5 },
      { week: 'Tuần 1', month: '11/2026', score: 6.5 },
      { week: 'Tuần 2', month: '11/2026', score: 7.5 },
    ],
    errorNotebook: [],
    microWins: 6,
  },
  {
    id: 'st-3',
    name: 'Lê Hoàng Gia Bảo',
    grade: '10',
    className: '10B3',
    teacherName: 'Thầy Phạm Quốc Hùng',
    parentName: 'Chị Mai (Mẹ)',
    parentPhone: '0938 221 904',
    goal: 'Lấy lại gốc Bất phương trình, Xét dấu (S15) & Parabol Toán 10 (S16)',
    risk: 'high',
    lastActivityDate: new Date(Date.now() - 10 * 86400000).toISOString().slice(0, 10),
    directive: {
      text: '10 ngày chưa cập nhật tiến độ — nhắc phụ huynh cho con luyện Chặng 2.',
      date: new Date().toLocaleDateString('vi-VN'),
      by: 'tailieutoantbs@gmail.com',
    },
    mastery: { S01: 1, S02: 0, S03: 1, S04: 1, S05: 1, S06: 1, S07: 0, S08: 1, S09: 1, S10: 0, S11: 1, S12: 1, S13: 1, S14: 1, S15: 0, S16: 0 },
    weeklyScores: [
      { week: 'Đầu vào', month: '10/2026', score: 3.5 },
      { week: 'Cuối T10', month: '10/2026', score: 4.5 },
      { week: 'Tuần 1', month: '11/2026', score: 5.5 },
    ],
    errorNotebook: [],
    microWins: 3,
  },
];

export const DEFAULT_LMS_PACKS: LmsContentPack[] = [
  {
    id: 'pack-tbs-default-v1',
    packType: 'mystudents-tbs-pack/v1',
    packName: 'Gói Vá Gốc Nền Tảng Toán THCS → THPT (TBS v5)',
    grade: '9',
    targetMonth: '12/2026',
    author: 'Tổ Toán – Tin Trường Thanh Bình',
    savedAt: '12/2026',
    supportLessons: [
      {
        id: 'ls-s01',
        skillId: 'S01',
        type: 'Cảnh báo lỗi sai',
        title: '3 giây soi dấu trước khi phá ngoặc -(a - b)',
        body: 'Trước ngoặc dấu (+): giữ nguyên dấu. Trước ngoặc dấu (−): ĐỔI DẤU TẤT CẢ các hạng tử bên trong.',
        quickCheck: 'Phá ngoặc và rút gọn: $10 - (10 - 4x) = ?$',
        quickCheckAnswer: '4x',
      },
      {
        id: 'ls-s06',
        skillId: 'S06',
        type: 'Mẹo nhớ nhanh',
        title: '3 bước chống quên 2ab khi bình phương (x ± a)²',
        body: 'Bước 1: Bình phương số đầu ($x^2$). Bước 2: Giữ dấu giữa, tính gấp đôi tích ($\\pm 2ax$). Bước 3: Cộng bình phương số sau ($+a^2$).',
        quickCheck: 'Hệ số của $x$ (kèm dấu) trong khai triển $(x - 6)^2$ là bao nhiêu?',
        quickCheckAnswer: '-12',
      },
    ],
    assessments: [
      {
        id: 'as-tbs-01',
        title: 'Khảo sát nhanh 4 câu: Dấu ngoặc, Chuyển vế & Hằng đẳng thức',
        skillId: 'S04',
        grade: '9',
        questions: [
          { q: 'Kết quả của phép tính $-8 - 5$ là:', type: 'mcq', options: ['-13', '-3', '3', '13'], answer: '-13' },
          { q: 'Phá ngoặc biểu thức $-(x - 7)$ ta được:', type: 'mcq', options: ['-x - 7', '-x + 7', 'x - 7', 'x + 7'], answer: '-x + 7' },
          { q: 'Nghiệm của phương trình $-2x + 10 = 0$ là:', type: 'short', answer: '5' },
          { q: 'Khai triển đúng của $(x - 4)^2$ là:', type: 'mcq', options: ['x² - 16', 'x² + 16', 'x² - 4x + 16', 'x² - 8x + 16'], answer: 'x² - 8x + 16' },
        ],
      },
    ],
  },
];
