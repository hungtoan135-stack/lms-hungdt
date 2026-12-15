import type { Floor, GradeCurriculum, GradeId, PartKey, Question } from '../schema';
import { GRADE_12_FLOORS_1_3 } from './grade12-floors-1-3';
import { GRADE_12_FLOORS_4_6 } from './grade12-floors-4-6';

export const GRADE_12_CURRICULUM: GradeCurriculum = {
  grade: 12,
  label: 'Khối 12 (Chinh phục TN THPT)',
  modelName: 'Hyperion Quantum Hypercar',
  modelType: 'hypercar',
  accent: '#2563eb',
  targetFloors: 6,
  targetStages: 30,
  description:
    'Trọn bộ 6 Tầng · 30 Cửa ải chuẩn GDPT 2018 & 6 Boss Tầng (114 câu hỏi chuẩn cấu trúc TN THPT 2025).',
  floors: [...GRADE_12_FLOORS_1_3, ...GRADE_12_FLOORS_4_6],
};

function makeFloor(
  grade: GradeId,
  floorNumber: number,
  partKey: PartKey,
  chapterCode: string,
  name: string,
  assemblyName: string,
  stageTitle: string,
  stageQuestions: Question[],
  bossTitle: string,
  bossQuestions: Question[]
): Floor {
  return {
    id: `f${grade}-${floorNumber}`,
    floorNumber,
    name,
    chapterCode,
    partKey,
    assemblyName,
    stages: [
      {
        id: `s${grade}-${floorNumber}-1`,
        idCode: `${chapterCode}N1-1`,
        title: stageTitle,
        subPartName: assemblyName,
        status: 'Published',
        questions: stageQuestions,
      },
    ],
    bossStage: {
      id: `boss${grade}-${floorNumber}`,
      idCode: `${chapterCode}V2-1`,
      title: `BOSS TẦNG ${floorNumber} (Lớp ${grade}): ${bossTitle}`,
      subPartName: `Hoàn thiện ${assemblyName}`,
      status: 'Published',
      isBoss: true,
      timeLimitSec: 180,
      questions: bossQuestions,
    },
  };
}

/**
 * FULL 7 GRADES × 6 FLOORS = 42 PLAYABLE FLOORS (KNTT 6–12 + All 6 Vehicle Parts per Grade!)
 * Upgrades MathForge 3D so EVERY grade 6–12 can fully assemble all 6 parts of its 3D vehicle.
 */
export const INITIAL_CURRICULUM: Record<GradeId, GradeCurriculum> = {
  12: GRADE_12_CURRICULUM,

  11: {
    grade: 11,
    label: 'Khối 11',
    modelName: 'Stealth Jet Chiến Cơ Phản Lực',
    modelType: 'jet',
    accent: '#0ea5e9',
    targetFloors: 6,
    targetStages: 12,
    description: 'Trọn bộ 6 Tầng Toán 11 KNTT: Lượng giác, Dãy số, Giới hạn, Mũ-Logarit, Vuông góc & Đạo hàm.',
    floors: [
      makeFloor(
        11, 1, 'chassis', '11D1',
        'Tầng 1: Hàm số & Phương trình Lượng giác', 'Khung cánh tam giác tàng hình',
        'Ải 1.1: Giá trị & Công thức Lượng giác',
        [
          { phase: 'warmup', level: 'N', type: 'mcq', stem: 'Giá trị của $\\sin\\frac{\\pi}{6} + \\cos\\frac{\\pi}{3}$ bằng:', options: ['$0$', '$1$', '$\\sqrt{3}$', '$\\frac{1}{2}$'], correct: 1, hint: '$\\sin\\frac{\\pi}{6} = \\frac{1}{2}$ và $\\cos\\frac{\\pi}{3} = \\frac{1}{2}$.' },
          { phase: 'skill', level: 'H', type: 'short', stem: 'Chu kì tuần hoàn dương nhỏ nhất $T$ của hàm số $y = \\sin(2x)$ có dạng $k\\pi$. Giá trị $k$ bằng:', answer: '1', hint: '$T = \\frac{2\\pi}{2} = \\pi \\Rightarrow k = 1$.' },
        ],
        'Phương trình Lượng giác',
        [
          { phase: 'boss', level: 'H', type: 'short', stem: 'Giá trị lớn nhất của hàm số $y = 3\\sin x + 2$ trên $\\mathbb{R}$ bằng:', answer: '5', hint: 'Vì $\\sin x \\le 1$ nên $y \\le 3 + 2 = 5$.' },
          { phase: 'boss', level: 'V', type: 'mcq', stem: 'Số nghiệm của phương trình $\\cos x = 0$ trên đoạn $[0; 2\\pi]$ là:', options: ['$1$', '$2$', '$3$', '$4$'], correct: 1, hint: '$x = \\frac{\\pi}{2}$ và $x = \\frac{3\\pi}{2}$.' },
        ]
      ),
      makeFloor(
        11, 2, 'wheels', '11D2',
        'Tầng 2: Dãy số, Cấp số cộng & Cấp số nhân', 'Càng đáp titan phản lực',
        'Ải 2.1: Cấp số cộng & Số hạng tổng quát',
        [
          { phase: 'warmup', level: 'N', type: 'short', stem: 'Cấp số cộng có $u_1 = 3$, công sai $d = 4$. Tìm $u_5$:', answer: '19', hint: '$u_5 = u_1 + 4d = 3 + 16 = 19$.' },
          { phase: 'skill', level: 'H', type: 'mcq', stem: 'Cấp số nhân có $u_1 = 2$, công bội $q = 3$. Giá trị $u_4$ là:', options: ['$18$', '$24$', '$54$', '$162$'], correct: 2, hint: '$u_4 = u_1 q^3 = 2 \\cdot 27 = 54$.' },
        ],
        'Tổng CSC & CSN',
        [
          { phase: 'boss', level: 'H', type: 'short', stem: 'Tổng $5$ số hạng đầu của cấp số cộng có $u_1 = 2, d = 3$ bằng:', answer: '40', hint: '$S_5 = \\frac{5(2\\cdot 2 + 4\\cdot 3)}{2} = 40$.' },
        ]
      ),
      makeFloor(
        11, 3, 'engine', '11D5',
        'Tầng 3: Giới hạn & Hàm số liên tục', 'Động cơ tuabin siêu thanh',
        'Ải 3.1: Giới hạn dãy số & hàm số',
        [
          { phase: 'warmup', level: 'N', type: 'short', stem: 'Tính $\\lim_{n\\to+\\infty} \\frac{6n + 1}{2n - 3}$:', answer: '3', hint: 'Chia cả tử và mẫu cho $n$, giới hạn bằng $6/2 = 3$.' },
          { phase: 'skill', level: 'H', type: 'short', stem: 'Tính $\\lim_{x\\to 2} \\frac{x^2 - 4}{x - 2}$:', answer: '4', hint: 'Rút gọn $x + 2$ rồi thay $x = 2$.' },
        ],
        'Hàm số liên tục',
        [
          { phase: 'boss', level: 'V', type: 'short', stem: 'Để $f(x) = \\frac{x^2 - 9}{x - 3}$ ($x \\ne 3$) liên tục tại $x = 3$ thì $f(3)$ phải bằng:', answer: '6', hint: '$\\lim_{x\\to 3}(x + 3) = 6$.' },
        ]
      ),
      makeFloor(
        11, 4, 'body', '11D6',
        'Tầng 4: Hàm số Mũ & Lôgarit', 'Vỏ hấp thụ sóng radar',
        'Ải 4.1: Phép tính Lũy thừa & Lôgarit',
        [
          { phase: 'warmup', level: 'N', type: 'short', stem: 'Tính giá trị của $\\log_2(32)$:', answer: '5', hint: 'Vì $2^5 = 32$ nên $\\log_2 32 = 5$.' },
          { phase: 'skill', level: 'H', type: 'short', stem: 'Nghiệm của phương trình $3^{x-1} = 27$ là:', answer: '4', hint: '$x - 1 = 3 \\Rightarrow x = 4$.' },
        ],
        'Phương trình Mũ – Logarit',
        [
          { phase: 'boss', level: 'V', type: 'short', stem: 'Giải phương trình $\\log_2(x - 1) = 3$. Tìm $x$:', answer: '9', hint: '$x - 1 = 2^3 = 8 \\Rightarrow x = 9$.' },
        ]
      ),
      makeFloor(
        11, 5, 'cockpit', '11H7',
        'Tầng 5: Quan hệ Vuông góc trong không gian', 'Buồng lái HUD chiến đấu cơ',
        'Ải 5.1: Góc giữa hai đường thẳng & Đường vuông góc mặt',
        [
          { phase: 'warmup', level: 'H', type: 'mcq', stem: 'Hình lập phương $ABCD.A\'B\'C\'D\'$ có cạnh $a$. Góc giữa $AC$ và $B\'D\'$ bằng:', options: ['$30^\\circ$', '$45^\\circ$', '$60^\\circ$', '$90^\\circ$'], correct: 3, hint: '$B\'D\' \\parallel BD$ và $AC \\perp BD$.' },
        ],
        'Khoảng cách & Góc không gian',
        [
          { phase: 'boss', level: 'V', type: 'short', stem: 'Hình chóp $S.ABCD$ có $SA \\perp (ABCD)$, $SA = 6$, đáy là hình vuông cạnh $4$. Thể tích khối chóp bằng:', answer: '32', hint: '$V = \\frac{1}{3} \\cdot 4^2 \\cdot 6 = 32$.' },
        ]
      ),
      makeFloor(
        11, 6, 'wing', '11D9',
        'Tầng 6 (Boss Khối 11): Đạo hàm & Tiếp tuyến', 'Cánh đuôi ổn định siêu âm',
        'Ải 6.1: Quy tắc tính Đạo hàm',
        [
          { phase: 'warmup', level: 'N', type: 'short', stem: 'Hệ số góc tiếp tuyến của đồ thị $y = x^3$ tại $x_0 = 2$ là:', answer: '12', hint: '$y\' = 3x^2 \\Rightarrow y\'(2) = 12$.' },
          { phase: 'skill', level: 'H', type: 'short', stem: 'Đạo hàm cấp hai $y\'\'$ của $y = x^4$ tại $x = 1$ bằng:', answer: '12', hint: '$y\' = 4x^3, y\'\' = 12x^2 \\Rightarrow y\'\'(1) = 12$.' },
        ],
        'Đạo hàm & Ứng dụng Vận tốc',
        [
          { phase: 'boss', level: 'V', type: 'short', stem: 'Một chất điểm chuyển động theo $s(t) = t^3 - 3t^2 + 5t$ (m). Vận tốc tức thời tại $t = 3$s là (m/s):', answer: '14', hint: '$v(t) = 3t^2 - 6t + 5 \\Rightarrow v(3) = 27 - 18 + 5 = 14$.' },
        ]
      ),
    ],
  },

  10: {
    grade: 10,
    label: 'Khối 10',
    modelName: 'Apex GT Supercar',
    modelType: 'gt',
    accent: '#ef4444',
    targetFloors: 6,
    targetStages: 12,
    description: 'Trọn bộ 6 Tầng Toán 10 KNTT: Tập hợp, Hệ thức lượng, Vectơ, Parabol, Oxy & Tổ hợp Xác suất.',
    floors: [
      makeFloor(
        10, 1, 'chassis', '10D1',
        'Tầng 1: Mệnh đề & Tập hợp', 'Khung gầm liền khối Carbon',
        'Ải 1.1: Phép toán trên Tập hợp',
        [
          { phase: 'warmup', level: 'N', type: 'mcq', stem: 'Cho $A = \\{1; 2; 3; 4\\}$ và $B = \\{3; 4; 5\\}$. Tập $A \\cap B$ là:', options: ['$\\{1; 2\\}$', '$\\{3; 4\\}$', '$\\{1; 2; 3; 4; 5\\}$', '$\\{5\\}$'], correct: 1, hint: 'Giao lấy phần tử chung: $3$ và $4$.' },
        ],
        'Tập con & Mệnh đề',
        [
          { phase: 'boss', level: 'H', type: 'short', stem: 'Tập hợp $A = \\{1; 2; 3\\}$ có bao nhiêu tập con?', answer: '8', hint: 'Công thức $2^3 = 8$ tập con.' },
        ]
      ),
      makeFloor(
        10, 2, 'wheels', '10H3',
        'Tầng 2: Hệ thức lượng trong tam giác', 'Bộ mâm đúc & Phanh Carbon-Gốm',
        'Ải 2.1: Định lí Côsin, Sin & Diện tích',
        [
          { phase: 'warmup', level: 'H', type: 'short', stem: 'Tam giác $ABC$ có $AB = 4, AC = 6, \\widehat{A} = 30^\\circ$. Diện tích $S$ bằng:', answer: '6', hint: '$S = \\frac{1}{2}\\cdot 4 \\cdot 6 \\cdot \\sin 30^\\circ = 6$.' },
        ],
        'Định lí Côsin',
        [
          { phase: 'boss', level: 'V', type: 'short', stem: 'Tam giác $ABC$ có $b = 3, c = 5, \\widehat{A} = 60^\\circ$. Tính $a^2 = BC^2$:', answer: '19', hint: '$a^2 = 9 + 25 - 2\\cdot 3\\cdot 5\\cdot 0{,}5 = 19$.' },
        ]
      ),
      makeFloor(
        10, 3, 'engine', '10H4',
        'Tầng 3: Vectơ trong mặt phẳng', 'Động cơ V10 Hút khí tự nhiên',
        'Ải 3.1: Tổng hiệu & Tích vô hướng Vectơ',
        [
          { phase: 'warmup', level: 'N', type: 'mcq', stem: 'Với ba điểm bất kỳ $A, B, C$ ta luôn có $\\overrightarrow{AB} + \\overrightarrow{BC}$ bằng:', options: ['$\\overrightarrow{CA}$', '$\\overrightarrow{AC}$', '$\\overrightarrow{BA}$', '$\\vec{0}$'], correct: 1, hint: 'Quy tắc 3 điểm: $\\overrightarrow{AB} + \\overrightarrow{BC} = \\overrightarrow{AC}$.' },
        ],
        'Tích vô hướng Vectơ',
        [
          { phase: 'boss', level: 'H', type: 'short', stem: 'Cho $\\vec{u} = (2; -3)$ và $\\vec{v} = (5; 2)$. Tích vô hướng $\\vec{u}\\cdot\\vec{v}$ bằng:', answer: '4', hint: '$2\\cdot 5 + (-3)\\cdot 2 = 4$.' },
        ]
      ),
      makeFloor(
        10, 4, 'body', '10D6',
        'Tầng 4: Hàm số Bậc hai & Tam thức', 'Thân vỏ khí động học GT',
        'Ải 4.1: Đỉnh Parabol & Dấu tam thức',
        [
          { phase: 'warmup', level: 'H', type: 'short', stem: 'Hoành độ đỉnh của parabol $y = x^2 - 6x + 5$ là:', answer: '3', hint: '$x_I = -b/(2a) = 6/2 = 3$.' },
        ],
        'Bất phương trình Bậc hai',
        [
          { phase: 'boss', level: 'V', type: 'short', stem: 'Có bao nhiêu số nguyên $x$ thỏa mãn $x^2 - 5x + 4 \\le 0$?', answer: '4', hint: '$1 \\le x \\le 4 \\Rightarrow x \\in \\{1, 2, 3, 4\\}$.' },
        ]
      ),
      makeFloor(
        10, 5, 'cockpit', '10H7',
        'Tầng 5: Phương pháp tọa độ Oxy', 'Khoang lái Đua Carbon Alcantara',
        'Ải 5.1: Đường thẳng & Khoảng cách Oxy',
        [
          { phase: 'warmup', level: 'H', type: 'short', stem: 'Khoảng cách từ gốc $O(0;0)$ đến đường thẳng $3x + 4y - 10 = 0$ là:', answer: '2', hint: '$d = \\frac{|-10|}{\\sqrt{3^2+4^2}} = 2$.' },
        ],
        'Phương trình Đường tròn',
        [
          { phase: 'boss', level: 'V', type: 'short', stem: 'Đường tròn $(x - 2)^2 + (y + 3)^2 = 25$ có bán kính $R$ bằng:', answer: '5', hint: '$R = \\sqrt{25} = 5$.' },
        ]
      ),
      makeFloor(
        10, 6, 'wing', '10D8',
        'Tầng 6 (Boss Khối 10): Đại số Tổ hợp & Xác suất', 'Cánh gió đuôi GT Aero Wing',
        'Ải 6.1: Hoán vị, Chỉnh hợp & Tổ hợp',
        [
          { phase: 'warmup', level: 'H', type: 'short', stem: 'Số cách chọn $2$ học sinh từ nhóm $5$ học sinh để trực nhật là:', answer: '10', hint: '$C_5^2 = \\frac{5\\cdot 4}{2} = 10$.' },
        ],
        'Nhị thức Newton & Xác suất',
        [
          { phase: 'boss', level: 'V', type: 'short', stem: 'Gieo một con xúc xắc cân đối. Xác suất xuất hiện mặt có số chấm chẵn (dạng số thập phân) là:', answer: '0.5', hint: 'Có $3$ mặt chẵn $\\{2,4,6\\}$ trên $6$ mặt $\\Rightarrow 3/6 = 0{,}5$.' },
        ]
      ),
    ],
  },

  9: {
    grade: 9,
    label: 'Khối 9',
    modelName: 'Aero-Hydro Yacht Du Thuyền',
    modelType: 'yacht',
    accent: '#06b6d4',
    targetFloors: 6,
    targetStages: 12,
    description: 'Trọn bộ 6 Tầng Toán 9 KNTT ôn thi vào 10: Hệ PT, Căn thức, Lượng giác, Đường tròn, Vi-ét & Trụ-Nón-Cầu.',
    floors: [
      makeFloor(
        9, 1, 'chassis', '9D1',
        'Tầng 1: Hệ phương trình bậc nhất 2 ẩn', 'Thân vỏ Composite thủy động lực',
        'Ải 1.1: Giải Hệ phương trình',
        [
          { phase: 'warmup', level: 'N', type: 'short', stem: 'Giải hệ $x + y = 7$ và $x - y = 3$. Tìm giá trị của $x$:', answer: '5', hint: 'Cộng 2 PT: $2x = 10 \\Rightarrow x = 5$.' },
        ],
        'Giải bài toán bằng Hệ PT',
        [
          { phase: 'boss', level: 'H', type: 'short', stem: 'Hệ $2x + y = 11$ và $x + y = 7$ có nghiệm $y$ bằng:', answer: '3', hint: 'Trừ 2 PT được $x = 4 \\Rightarrow y = 3$.' },
        ]
      ),
      makeFloor(
        9, 2, 'wheels', '9D3',
        'Tầng 2: Căn bậc hai & Căn bậc ba', 'Hệ chân vịt phản lực nước',
        'Ải 2.1: Rút gọn Biểu thức Căn thức',
        [
          { phase: 'warmup', level: 'N', type: 'short', stem: 'Tính $\\sqrt{25} + \\sqrt{16} - \\sqrt[3]{8}$:', answer: '7', hint: '$5 + 4 - 2 = 7$.' },
        ],
        'Biến đổi Căn thức',
        [
          { phase: 'boss', level: 'H', type: 'short', stem: 'Giá trị của $\\sqrt{12} \\cdot \\sqrt{3}$ bằng:', answer: '6', hint: '$\\sqrt{36} = 6$.' },
        ]
      ),
      makeFloor(
        9, 3, 'engine', '9H4',
        'Tầng 3: Hệ thức lượng Tam giác vuông', 'Động cơ Hydro-Turbine kép',
        'Ải 3.1: Tỉ số lượng giác góc nhọn',
        [
          { phase: 'warmup', level: 'H', type: 'mcq', stem: 'Tam giác vuông có hai cạnh góc vuông $3$ và $4$. $\\sin$ góc đối diện cạnh $3$ bằng:', options: ['$3/4$', '$3/5$', '$4/5$', '$4/3$'], correct: 1, hint: 'Cạnh huyền $5 \\Rightarrow \\sin = 3/5$.' },
        ],
        'Ứng dụng Lượng giác thực tế',
        [
          { phase: 'boss', level: 'V', type: 'short', stem: 'Cho $\\alpha$ là góc nhọn thỏa $\\tan\\alpha = 1$. Số đo góc $\\alpha$ (độ) bằng:', answer: '45', hint: '$\\tan 45^\\circ = 1$.' },
        ]
      ),
      makeFloor(
        9, 4, 'body', '9H5',
        'Tầng 4: Đường tròn & Góc nội tiếp', 'Boong kính Panorama chống sóng',
        'Ải 4.1: Góc ở tâm & Góc nội tiếp',
        [
          { phase: 'warmup', level: 'N', type: 'short', stem: 'Góc ở tâm chắn cung $AB$ bằng $100^\\circ$. Góc nội tiếp chắn cung $AB$ bằng (độ):', answer: '50', hint: 'Góc nội tiếp bằng nửa góc ở tâm: $100^\\circ / 2 = 50^\\circ$.' },
        ],
        'Tứ giác nội tiếp',
        [
          { phase: 'boss', level: 'H', type: 'short', stem: 'Tứ giác $ABCD$ nội tiếp đường tròn có $\\widehat{A} = 72^\\circ$. Số đo góc đối $\\widehat{C}$ (độ) là:', answer: '108', hint: 'Tổng hai góc đối bằng $180^\\circ \\Rightarrow 180 - 72 = 108$.' },
        ]
      ),
      makeFloor(
        9, 5, 'cockpit', '9D6',
        'Tầng 5: Phương trình Bậc hai & Vi-ét', 'Buồng lái Sonar & Định vị AI',
        'Ải 5.1: Hệ thức Vi-ét',
        [
          { phase: 'warmup', level: 'H', type: 'short', stem: 'Tổng hai nghiệm $x_1 + x_2$ của phương trình $x^2 - 9x + 14 = 0$ bằng:', answer: '9', hint: 'Theo Vi-ét: $x_1 + x_2 = -b/a = 9$.' },
        ],
        'Ứng dụng Vi-ét',
        [
          { phase: 'boss', level: 'V', type: 'short', stem: 'Phương trình $x^2 - 5x + 6 = 0$ có 2 nghiệm $x_1, x_2$. Giá trị $x_1^2 + x_2^2$ bằng:', answer: '13', hint: '$(x_1+x_2)^2 - 2x_1 x_2 = 25 - 12 = 13$.' },
        ]
      ),
      makeFloor(
        9, 6, 'wing', '9H10',
        'Tầng 6 (Boss Khối 9): Hình Trụ – Nón – Cầu', 'Cánh lướt thủy động học Hydrofoil',
        'Ải 6.1: Thể tích Hình Trụ & Nón',
        [
          { phase: 'warmup', level: 'H', type: 'mcq', stem: 'Hình trụ có bán kính đáy $R = 3$, chiều cao $h = 5$. Thể tích $V$ bằng:', options: ['$15\\pi$', '$30\\pi$', '$45\\pi$', '$75\\pi$'], correct: 2, hint: '$V = \\pi R^2 h = 45\\pi$.' },
        ],
        'Diện tích & Thể tích Hình Cầu',
        [
          { phase: 'boss', level: 'V', type: 'short', stem: 'Hình nón có $R = 3, h = 4$. Độ dài đường sinh $l$ bằng:', answer: '5', hint: '$l = \\sqrt{R^2 + h^2} = \\sqrt{9 + 16} = 5$.' },
        ]
      ),
    ],
  },

  8: {
    grade: 8,
    label: 'Khối 8',
    modelName: 'STEM Explorer Mech 3D',
    modelType: 'mech',
    accent: '#8b5cf6',
    targetFloors: 6,
    targetStages: 12,
    description: 'Trọn bộ 6 Tầng Toán 8 KNTT: Hằng đẳng thức, Tứ giác, Thalès, Phân thức, Hàm bậc nhất & Đồng dạng.',
    floors: [
      makeFloor(
        8, 1, 'chassis', '8D2',
        'Tầng 1: Đa thức & Hằng đẳng thức', 'Khung xương hợp kim Mech',
        'Ải 1.1: 7 Hằng đẳng thức đáng nhớ',
        [
          { phase: 'warmup', level: 'N', type: 'short', stem: 'Tính nhanh $101^2 - 99^2$ bằng hằng đẳng thức:', answer: '400', hint: '$(101 - 99)(101 + 99) = 2 \\cdot 200 = 400$.' },
        ],
        'Phân tích đa thức thành nhân tử',
        [
          { phase: 'boss', level: 'H', type: 'short', stem: 'Giá trị của $x^2 + 6x + 9$ tại $x = 7$ là:', answer: '100', hint: '$(x + 3)^2 = 10^2 = 100$.' },
        ]
      ),
      makeFloor(
        8, 2, 'wheels', '8H3',
        'Tầng 2: Tứ giác & Hình bình hành', 'Chân thủy lực cơ giới',
        'Ải 2.1: Tổng các góc tứ giác',
        [
          { phase: 'warmup', level: 'N', type: 'short', stem: 'Tứ giác có 3 góc lần lượt $80^\\circ, 90^\\circ, 100^\\circ$. Góc thứ tư bằng (độ):', answer: '90', hint: '$360^\\circ - 270^\\circ = 90^\\circ$.' },
        ],
        'Hình chữ nhật & Hình thoi',
        [
          { phase: 'boss', level: 'H', type: 'short', stem: 'Hình chữ nhật có hai cạnh $6$ cm và $8$ cm. Độ dài đường chéo bằng (cm):', answer: '10', hint: '$\\sqrt{6^2 + 8^2} = 10$.' },
        ]
      ),
      makeFloor(
        8, 3, 'engine', '8H4',
        'Tầng 3: Định lí Thalès & Đường trung bình', 'Lò phản ứng Plasma lõi',
        'Ải 3.1: Đường trung bình tam giác',
        [
          { phase: 'warmup', level: 'H', type: 'short', stem: 'Tam giác $ABC$ có đáy $BC = 14$ cm. Đường trung bình song song $BC$ dài (cm):', answer: '7', hint: 'Bằng nửa cạnh đáy: $14/2 = 7$.' },
        ],
        'Định lí Thalès',
        [
          { phase: 'boss', level: 'H', type: 'short', stem: 'Đoạn $DE \\parallel BC$ cắt $AB$ tại trung điểm $D$ với $DE = 5$ cm. Độ dài $BC$ bằng (cm):', answer: '10', hint: '$BC = 2\\cdot DE = 10$.' },
        ]
      ),
      makeFloor(
        8, 4, 'body', '8D6',
        'Tầng 4: Phân thức đại số', 'Giáp thân bảo vệ Titan',
        'Ải 4.1: Rút gọn Phân thức đại số',
        [
          { phase: 'warmup', level: 'N', type: 'mcq', stem: 'Rút gọn $\\frac{x^2 - 9}{x - 3}$ với $x \\ne 3$ ta được:', options: ['$x - 3$', '$x + 3$', '$x + 9$', '$3x$'], correct: 1, hint: '$\\frac{(x-3)(x+3)}{x-3} = x + 3$.' },
        ],
        'Cộng trừ Phân thức',
        [
          { phase: 'boss', level: 'H', type: 'short', stem: 'Giá trị phân thức $\\frac{x^2 - 4}{x - 2}$ tại $x = 5$ là:', answer: '7', hint: 'Rút gọn thành $x + 2 = 5 + 2 = 7$.' },
        ]
      ),
      makeFloor(
        8, 5, 'cockpit', '8D7',
        'Tầng 5: Hàm số bậc nhất y = ax + b', 'Buồng lái Robot 360°',
        'Ải 5.1: Đồ thị hàm số bậc nhất',
        [
          { phase: 'warmup', level: 'H', type: 'short', stem: 'Đồ thị $y = 2x + 5$ cắt trục tung tại điểm có tung độ bằng:', answer: '5', hint: 'Cho $x = 0 \\Rightarrow y = 5$.' },
        ],
        'Đường thẳng song song & Cắt nhau',
        [
          { phase: 'boss', level: 'H', type: 'short', stem: 'Để $y = mx + 1$ song song với $y = 4x - 3$ thì $m$ bằng:', answer: '4', hint: 'Hai đường thẳng song song khi $a = a\'$ và $b \\ne b\'$.' },
        ]
      ),
      makeFloor(
        8, 6, 'wing', '8H9',
        'Tầng 6 (Boss Khối 8): Tam giác đồng dạng & Hình chóp đều', 'Bộ đẩy Jet-Pack sau lưng',
        'Ải 6.1: Tỉ số đồng dạng',
        [
          { phase: 'warmup', level: 'H', type: 'short', stem: 'Hai tam giác đồng dạng tỉ số $k = 3$. Chu vi tam giác nhỏ là $12$ cm thì chu vi tam giác lớn là:', answer: '36', hint: '$12 \\times 3 = 36$.' },
        ],
        'Thể tích Hình chóp tứ giác đều',
        [
          { phase: 'boss', level: 'V', type: 'short', stem: 'Hình chóp tứ giác đều có cạnh đáy $6$ cm, chiều cao $5$ cm. Thể tích bằng ($\\text{cm}^3$):', answer: '60', hint: '$V = \\frac{1}{3} \\cdot 6^2 \\cdot 5 = 60$.' },
        ]
      ),
    ],
  },

  7: {
    grade: 7,
    label: 'Khối 7',
    modelName: 'Cyber E-Bike 3D',
    modelType: 'bike',
    accent: '#10b981',
    targetFloors: 6,
    targetStages: 12,
    description: 'Trọn bộ 6 Tầng Toán 7 KNTT: Số hữu tỉ, Đường song song, Tam giác, Tỉ lệ thức, Đa thức & Lăng trụ.',
    floors: [
      makeFloor(
        7, 1, 'chassis', '7D1',
        'Tầng 1: Số hữu tỉ & Số thực', 'Khung sườn Mô-tô Carbon',
        'Ải 1.1: Lũy thừa số hữu tỉ',
        [
          { phase: 'warmup', level: 'N', type: 'short', stem: 'Tính giá trị của $2^3 \\cdot 2^2$:', answer: '32', hint: '$2^3 \\cdot 2^2 = 2^5 = 32$.' },
        ],
        'Giá trị tuyệt đối & Số thực',
        [
          { phase: 'boss', level: 'H', type: 'short', stem: 'Tính $|-7| + \\sqrt{9}$:', answer: '10', hint: '$7 + 3 = 10$.' },
        ]
      ),
      makeFloor(
        7, 2, 'wheels', '7H3',
        'Tầng 2: Góc & Đường thẳng song song', 'Bánh không trục Neon LED',
        'Ải 2.1: Hai góc kề bù & So le trong',
        [
          { phase: 'warmup', level: 'N', type: 'short', stem: 'Hai góc kề bù, một góc bằng $65^\\circ$. Góc còn lại bằng (độ):', answer: '115', hint: '$180^\\circ - 65^\\circ = 115^\\circ$.' },
        ],
        'Đường thẳng song song',
        [
          { phase: 'boss', level: 'H', type: 'short', stem: 'Hai góc đối đỉnh, một góc bằng $48^\\circ$. Góc kia bằng (độ):', answer: '48', hint: 'Hai góc đối đỉnh thì bằng nhau.' },
        ]
      ),
      makeFloor(
        7, 3, 'engine', '7H4',
        'Tầng 3: Tam giác bằng nhau', 'Động cơ điện không chổi than',
        'Ải 3.1: Tổng ba góc tam giác & Tam giác cân',
        [
          { phase: 'warmup', level: 'N', type: 'short', stem: 'Tam giác cân có góc ở đỉnh $40^\\circ$. Mỗi góc ở đáy bằng (độ):', answer: '70', hint: '$(180^\\circ - 40^\\circ)/2 = 70^\\circ$.' },
        ],
        'Tam giác vuông cân',
        [
          { phase: 'boss', level: 'H', type: 'short', stem: 'Tam giác vuông có một góc nhọn $32^\\circ$. Góc nhọn còn lại bằng (độ):', answer: '58', hint: '$90 - 32 = 58$.' },
        ]
      ),
      makeFloor(
        7, 4, 'body', '7D6',
        'Tầng 4: Tỉ lệ thức & Đại lượng tỉ lệ', 'Yếm gió khí động học Cyber',
        'Ải 4.1: Tìm x trong Tỉ lệ thức',
        [
          { phase: 'warmup', level: 'H', type: 'short', stem: 'Tìm $x$ biết $\\frac{x}{6} = \\frac{4}{3}$:', answer: '8', hint: '$x = (6 \\cdot 4)/3 = 8$.' },
        ],
        'Dãy tỉ số bằng nhau',
        [
          { phase: 'boss', level: 'H', type: 'short', stem: 'Tìm $x$ biết $\\frac{x}{2} = \\frac{y}{3}$ và $x + y = 25$:', answer: '10', hint: '$\\frac{x}{2} = \\frac{25}{5} = 5 \\Rightarrow x = 10$.' },
        ]
      ),
      makeFloor(
        7, 5, 'cockpit', '7D7',
        'Tầng 5: Đa thức một biến', 'Màn hình lái Hologram',
        'Ải 5.1: Nghiệm của Đa thức',
        [
          { phase: 'warmup', level: 'N', type: 'short', stem: 'Nghiệm của đa thức $P(x) = 3x - 12$ là:', answer: '4', hint: '$3x = 12 \\Rightarrow x = 4$.' },
        ],
        'Giá trị Đa thức',
        [
          { phase: 'boss', level: 'H', type: 'short', stem: 'Giá trị của $P(x) = 2x^2 - 3x + 1$ tại $x = 3$ là:', answer: '10', hint: '$2\\cdot 9 - 9 + 1 = 10$.' },
        ]
      ),
      makeFloor(
        7, 6, 'wing', '7H10',
        'Tầng 6 (Boss Khối 7): Hình hộp & Lăng trụ đứng', 'Đuôi gió phản lực E-Bike',
        'Ải 6.1: Thể tích Hình hộp chữ nhật',
        [
          { phase: 'warmup', level: 'H', type: 'short', stem: 'Hình hộp chữ nhật kích thước $3, 4, 5$ cm. Thể tích bằng ($\\text{cm}^3$):', answer: '60', hint: '$V = 3 \\cdot 4 \\cdot 5 = 60$.' },
        ],
        'Hình lập phương',
        [
          { phase: 'boss', level: 'H', type: 'short', stem: 'Diện tích toàn phần của hình lập phương cạnh $4$ cm là ($\\text{cm}^2$):', answer: '96', hint: '$S_{tp} = 6 \\cdot 4^2 = 96$.' },
        ]
      ),
    ],
  },

  6: {
    grade: 6,
    label: 'Khối 6',
    modelName: 'Off-Road Rover 3D',
    modelType: 'rover',
    accent: '#f59e0b',
    targetFloors: 6,
    targetStages: 12,
    description: 'Trọn bộ 6 Tầng Toán 6 KNTT: Số tự nhiên, Số nguyên, Hình trực quan, Phân số, Thập phân & Trung điểm.',
    floors: [
      makeFloor(
        6, 1, 'chassis', '6D1',
        'Tầng 1: Số tự nhiên & Tính chia hết', 'Khung gầm việt dã Titan',
        'Ải 1.1: Ước chung lớn nhất',
        [
          { phase: 'warmup', level: 'N', type: 'short', stem: 'Tìm $\\text{ƯCLN}(18, 24)$:', answer: '6', hint: '$18 = 2\\cdot 3^2, 24 = 2^3\\cdot 3 \\Rightarrow \\text{ƯCLN} = 6$.' },
        ],
        'Bội chung nhỏ nhất',
        [
          { phase: 'boss', level: 'H', type: 'short', stem: 'Tìm $\\text{BCNN}(6, 8)$:', answer: '24', hint: '$6 = 2\\cdot 3, 8 = 2^3 \\Rightarrow \\text{BCNN} = 24$.' },
        ]
      ),
      makeFloor(
        6, 2, 'wheels', '6D3',
        'Tầng 2: Số nguyên & Quy tắc dấu', 'Bộ lốp địa hình 6 bánh',
        'Ải 2.1: Cộng trừ số nguyên',
        [
          { phase: 'warmup', level: 'N', type: 'short', stem: 'Tính $(-15) + 27$:', answer: '12', hint: '$27 - 15 = 12$.' },
        ],
        'Phá ngoặc số nguyên',
        [
          { phase: 'boss', level: 'H', type: 'short', stem: 'Tính $12 - (12 + 9)$:', answer: '-9', hint: '$12 - 12 - 9 = -9$.' },
        ]
      ),
      makeFloor(
        6, 3, 'engine', '6H4',
        'Tầng 3: Hình học trực quan & Đối xứng', 'Pin năng lượng Mặt trời lõi',
        'Ải 3.1: Chu vi & Diện tích hình thoi',
        [
          { phase: 'warmup', level: 'N', type: 'short', stem: 'Hình thoi có hai đường chéo $6$ cm và $8$ cm. Diện tích bằng ($\\text{cm}^2$):', answer: '24', hint: '$S = (6\\cdot 8)/2 = 24$.' },
        ],
        'Diện tích hình thang cân',
        [
          { phase: 'boss', level: 'H', type: 'short', stem: 'Hình thang có hai đáy $5$ cm, $9$ cm và chiều cao $4$ cm. Diện tích ($\\text{cm}^2$) là:', answer: '28', hint: '$S = \\frac{(5+9)\\cdot 4}{2} = 28$.' },
        ]
      ),
      makeFloor(
        6, 4, 'body', '6D6',
        'Tầng 4: Phân số & Hỗn số', 'Thân xe thám hiểm chống sốc',
        'Ải 4.1: Phép tính Phân số',
        [
          { phase: 'warmup', level: 'N', type: 'mcq', stem: 'Kết quả phép tính $\\frac{2}{3} + \\frac{1}{6}$ bằng:', options: ['$3/9$', '$5/6$', '$1/2$', '$3/6$'], correct: 1, hint: '$\\frac{4}{6} + \\frac{1}{6} = \\frac{5}{6}$.' },
        ],
        'Tìm giá trị phân số của một số',
        [
          { phase: 'boss', level: 'H', type: 'short', stem: 'Tính $\\frac{3}{4}$ của $24$:', answer: '18', hint: '$24 \\cdot 3 / 4 = 18$.' },
        ]
      ),
      makeFloor(
        6, 5, 'cockpit', '6D7',
        'Tầng 5: Số thập phân & Tỉ số phần trăm', 'Khoang điều khiển Radar',
        'Ải 5.1: Tính tỉ số phần trăm',
        [
          { phase: 'warmup', level: 'H', type: 'short', stem: '$25\\%$ của $80$ bằng bao nhiêu?', answer: '20', hint: '$80 \\cdot 25 / 100 = 20$.' },
        ],
        'Làm tròn & Phép tính thập phân',
        [
          { phase: 'boss', level: 'H', type: 'short', stem: 'Tính $2{,}5 \\times 4 + 1{,}5 \\times 2$:', answer: '13', hint: '$10 + 3 = 13$.' },
        ]
      ),
      makeFloor(
        6, 6, 'wing', '6H8',
        'Tầng 6 (Boss Khối 6): Đoạn thẳng, Trung điểm & Góc', 'Ăng-ten vệ tinh & Cánh gió Rover',
        'Ải 6.1: Trung điểm đoạn thẳng',
        [
          { phase: 'warmup', level: 'N', type: 'short', stem: '$M$ là trung điểm đoạn $AB$ dài $18$ cm. Độ dài đoạn $AM$ bằng (cm):', answer: '9', hint: '$AM = 18/2 = 9$ cm.' },
        ],
        'Góc nhọn, vuông, tù, bẹt',
        [
          { phase: 'boss', level: 'H', type: 'short', stem: 'Số đo của một góc bẹt bằng bao nhiêu độ?', answer: '180', hint: 'Góc bẹt có số đo đúng bằng $180^\\circ$.' },
        ]
      ),
    ],
  },
};

export function cloneInitialCurriculum(): Record<GradeId, GradeCurriculum> {
  return structuredClone(INITIAL_CURRICULUM);
}
