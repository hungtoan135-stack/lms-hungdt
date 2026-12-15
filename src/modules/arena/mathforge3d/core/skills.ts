import type { GradeId, PartKey, Question, Stage } from './schema';

export type SkillZone = 'core' | 'advanced';

export type SkillId =
  | 'skill-calc'
  | 'skill-func'
  | 'skill-geo2d'
  | 'skill-geo3d'
  | 'skill-prob'
  | 'skill-adv-opt'
  | 'skill-adv-3d'
  | 'skill-adv-logic';

export type ExamWaveId =
  | 'wave-khoidong'
  | 'wave-ghk1'
  | 'wave-chk1'
  | 'wave-ghk2'
  | 'wave-chk2'
  | 'wave-hsg';

export interface MathSkillDefinition {
  id: SkillId;
  zone: SkillZone;
  code: string;
  name: string;
  shortName: string;
  gradeRange: string;
  description: string;
  topicsSummary: string;
  /** Unique 3D mechanical module unlocked by mastering this skill (no duplicates!) */
  artifactId: string;
  artifactName: string;
  artifactSlotLabel: string;
  partKey: PartKey;
  /** Bonus visual upgrade on 3D model for advanced skills */
  advancedModule?: 'thrusters' | 'halo' | 'wing-overdrive';
  defaultStage: Stage;
}

export interface SeasonalTrophyDefinition {
  id: string;
  waveId: ExamWaveId;
  name: string;
  waveLabel: string;
  description: string;
  unlockHint: string;
  accent: 'blue' | 'cyan' | 'emerald' | 'amber' | 'indigo' | 'rose';
}

export const EXAM_WAVES: { id: ExamWaveId; label: string; badge: string }[] = [
  { id: 'wave-khoidong', label: 'Đợt 1 · Khởi động Đầu năm', badge: 'Đầu năm' },
  { id: 'wave-ghk1', label: 'Đợt 2 · Ôn tập & Thi Giữa HK I', badge: 'Giữa HK I' },
  { id: 'wave-chk1', label: 'Đợt 3 · Tổng ôn Cuối HK I', badge: 'Cuối HK I' },
  { id: 'wave-ghk2', label: 'Đợt 4 · Bứt phá Giữa HK II', badge: 'Giữa HK II' },
  { id: 'wave-chk2', label: 'Đợt 5 · Về đích Cuối HK II', badge: 'Cuối HK II' },
  { id: 'wave-hsg', label: 'Đợt 6 · Đấu trường HSG & TN THPT (9–10 điểm)', badge: 'Nâng cao HSG' },
];

/**
 * 6 Unique Seasonal Exam Trophies across the school year — strictly non-duplicating
 */
export const SEASONAL_TROPHIES: SeasonalTrophyDefinition[] = [
  {
    id: 'trophy-khoidong',
    waveId: 'wave-khoidong',
    name: 'Huy hiệu Khai Xuân Trí Tuệ',
    waveLabel: 'Đợt Khởi động',
    description: 'Ghi nhận bước khởi đầu đầy kỷ luật và trung thực trong năm học mới.',
    unlockHint: 'Hoàn thành ít nhất 2 Cửa ải bất kỳ (≥ 70%)',
    accent: 'blue',
  },
  {
    id: 'trophy-ghk1',
    waveId: 'wave-ghk1',
    name: 'Huy chương Chinh phục Giữa HK I',
    waveLabel: 'Giữa Học kỳ I',
    description: 'Khẳng định tốc độ tiếp thu vững vàng ở nửa đầu học kỳ I.',
    unlockHint: 'Hoàn thành ≥ 5 ải hoặc hạ 1 Boss Tầng',
    accent: 'cyan',
  },
  {
    id: 'trophy-chk1',
    waveId: 'wave-chk1',
    name: 'Cúp Tinh Hoa Cuối Học kỳ I',
    waveLabel: 'Cuối Học kỳ I',
    description: 'Vinh danh thành tích xuất sắc tổng kết Học kỳ I với tinh thần trách nhiệm cao.',
    unlockHint: 'Hàn hoàn chỉnh ≥ 3 Cụm 3D hoặc đạt ≥ 1.000 XP',
    accent: 'emerald',
  },
  {
    id: 'trophy-ghk2',
    waveId: 'wave-ghk2',
    name: 'Huân chương Bứt Phá Giữa HK II',
    waveLabel: 'Giữa Học kỳ II',
    description: 'Trao cho học sinh duy trì nhịp độ tiến bộ mỗi ngày và đạt chuẩn vật liệu Carbon/Hoàng kim.',
    unlockHint: 'Đạt ít nhất 1 ải hạng Carbon (≥ 85%) hoặc Hoàng kim (≥ 95%)',
    accent: 'indigo',
  },
  {
    id: 'trophy-chk2',
    waveId: 'wave-chk2',
    name: 'Cúp Vàng Hoàn Thiện Siêu Phẩm Năm Học',
    waveLabel: 'Cuối Năm học',
    description: 'Dấu ấn danh giá khi lắp ghép trọn vẹn toàn bộ 6/6 Cụm cấu trúc 3D.',
    unlockHint: 'Hàn đủ 6/6 Cụm 3D của một khối',
    accent: 'amber',
  },
  {
    id: 'trophy-hsg',
    waveId: 'wave-hsg',
    name: 'Vương miện Đỉnh Cao Học Sinh Giỏi',
    waveLabel: 'Phân khu Nâng cao',
    description: 'Tặng phẩm độc bản tối thượng dành riêng cho học sinh khá giỏi chinh phục kỹ năng Vận dụng cao.',
    unlockHint: 'Vượt trọn bộ 3 Kỹ năng Nâng cao (Khá – Giỏi)',
    accent: 'rose',
  },
];

/**
 * 8 Default Math Skills researched across Secondary & High-School GDPT 2018 (Grades 6–12):
 * - 5 Core Skills (Phân khu Cốt lõi) -> 5 Structural 3D Parts
 * - 3 Advanced Skills (Phân khu Nâng cao cho HS Khá – Giỏi) -> 3 Overdrive 3D Upgrades
 * Every skill unlocks a 100% UNIQUE 3D component; combining all 8 builds the Ultimate Super-Machine!
 */
export const MATH_SKILLS: MathSkillDefinition[] = [
  // ===================== PHÂN KHU 1: 5 KỸ NĂNG CỐT LÕI =====================
  {
    id: 'skill-func',
    zone: 'core',
    code: 'KN-CL01',
    name: 'Đọc Đồ thị & Bảng biến thiên',
    shortName: 'Đồ thị & BBT',
    gradeRange: 'Lớp 8 – 12',
    description:
      'Nhận diện tính đơn điệu, cực trị, GTLN–GTNN và đường tiệm cận trực quan qua đồ thị hàm số và bảng biến thiên.',
    topicsSummary: 'Hàm bậc nhất, Parabol, Bậc 3, Phân thức, Đạo hàm & Khảo sát hàm số',
    artifactId: 'art-skill-func',
    artifactName: 'Khung gầm Khí động Hợp kim Titan',
    artifactSlotLabel: 'Cụm 1 · Khung nền (Core)',
    partKey: 'chassis',
    defaultStage: {
      id: 'skill-stage-func',
      idCode: '12D1H2-9',
      title: 'Kỹ năng Cốt lõi 1: Đọc Đồ thị & Bảng biến thiên',
      subPartName: 'Khung gầm Khí động Hợp kim Titan',
      status: 'Published',
      questions: [
        {
          phase: 'warmup',
          level: 'N',
          type: 'mcq',
          stem: 'Quan sát bảng biến thiên dưới đây. Hàm số nghịch biến trên khoảng nào?',
          bbt: {
            title: 'BBT · y = x³ − 3x + 2',
            nodes: [
              { x: '-∞', y: '-∞', pos: 'bot' },
              { x: '-1', yp: '0', y: '4', pos: 'top' },
              { x: '1', yp: '0', y: '0', pos: 'bot' },
              { x: '+∞', y: '+∞', pos: 'top' },
            ],
            intervals: ['+', '-', '+'],
          },
          options: ['$(-1; 1)$', '$(-\\infty; -1)$', '$(1; +\\infty)$', '$(0; 4)$'],
          correct: 0,
          hint: 'Trên khoảng $(-1; 1)$, đạo hàm $y\' < 0$ và mũi tên đi xuống từ $4$ về $0$.',
        },
        {
          phase: 'skill',
          level: 'H',
          type: 'tf4',
          stem: 'Cho hàm số $y = x^3 - 3x + 2$ có đồ thị $(C)$ như hình vẽ. Xét tính đúng sai:',
          plot: {
            expr: 'x^3 - 3*x + 2',
            xMin: -3,
            xMax: 3,
            yMin: -2,
            yMax: 6,
            label: 'y = x³ − 3x + 2',
            points: [
              { x: -1, y: 4, label: 'CĐ(-1;4)' },
              { x: 1, y: 0, label: 'CT(1;0)' },
            ],
          },
          statements: [
            { text: 'Giá trị cực đại của hàm số bằng $4$.', answer: true },
            { text: 'Điểm cực tiểu của hàm số là $x = 1$.', answer: true },
            { text: 'Đồ thị cắt trục tung tại điểm $(0; 1)$.', answer: false },
            { text: 'Đường thẳng $y = 2$ cắt đồ thị tại $3$ điểm phân biệt.', answer: true },
          ],
          hint: 'Thay $x = 0 \\Rightarrow y = 2$, nên đồ thị cắt trục tung tại $(0; 2)$.',
        },
        {
          phase: 'finish',
          level: 'V',
          type: 'short',
          stem: 'Đồ thị hàm số $y = \\frac{3x - 2}{x - 1}$ có tổng hoành độ tiệm cận đứng và tung độ tiệm cận ngang bằng bao nhiêu?',
          answer: '4',
          hint: 'TCĐ $x = 1$, TCN $y = 3 \\Rightarrow 1 + 3 = 4$.',
        },
      ],
    },
  },
  {
    id: 'skill-geo2d',
    zone: 'core',
    code: 'KN-CL02',
    name: 'Hình học Phẳng & Tọa độ Oxy',
    shortName: 'Hình phẳng & Oxy',
    gradeRange: 'Lớp 6 – 10',
    description:
      'Rèn luyện tư duy định lượng về tam giác, đường tròn, hệ thức lượng, vectơ và phương trình đường thẳng – đường tròn.',
    topicsSummary: 'Pythagore, Thalès, Đồng dạng, Hệ thức lượng, Đường tròn & Tọa độ Oxy',
    artifactId: 'art-skill-geo2d',
    artifactName: 'Hệ Truyền động 4 Bánh & Phanh Gốm',
    artifactSlotLabel: 'Cụm 2 · Truyền động (Core)',
    partKey: 'wheels',
    defaultStage: {
      id: 'skill-stage-geo2d',
      idCode: '10H7H1-9',
      title: 'Kỹ năng Cốt lõi 2: Hình học Phẳng & Tọa độ Oxy',
      subPartName: 'Hệ Truyền động 4 Bánh & Phanh Gốm',
      status: 'Published',
      questions: [
        {
          phase: 'warmup',
          level: 'N',
          type: 'mcq',
          stem: 'Trong mặt phẳng $Oxy$, đường thẳng $d: 3x - 4y + 5 = 0$ có một vectơ pháp tuyến là:',
          options: ['$\\vec{n} = (3; -4)$', '$\\vec{n} = (3; 4)$', '$\\vec{n} = (4; 3)$', '$\\vec{n} = (-4; 5)$'],
          correct: 0,
          hint: 'Hệ số của $x, y$ trong $Ax + By + C = 0$ là tọa độ VTPT $(3; -4)$.',
        },
        {
          phase: 'skill',
          level: 'H',
          type: 'tf4',
          stem: 'Trong mặt phẳng $Oxy$, cho đường tròn $(C): (x - 2)^2 + (y + 1)^2 = 25$. Xét tính đúng sai:',
          statements: [
            { text: 'Tâm đường tròn là $I(2; -1)$.', answer: true },
            { text: 'Bán kính đường tròn là $R = 5$.', answer: true },
            { text: 'Điểm $M(5; 3)$ nằm trên đường tròn $(C)$.', answer: true },
            { text: 'Chu vi đường tròn bằng $25\\pi$.', answer: false },
          ],
          hint: '$(5-2)^2 + (3+1)^2 = 9 + 16 = 25$; chu vi là $2\\pi R = 10\\pi$.',
        },
        {
          phase: 'finish',
          level: 'V',
          type: 'short',
          stem: 'Tính khoảng cách từ điểm $A(1; 1)$ đến đường thẳng $\\Delta: 3x + 4y + 3 = 0$.',
          answer: '2',
          hint: '$d(A, \\Delta) = \\frac{|3(1) + 4(1) + 3|}{\\sqrt{3^2 + 4^2}} = \\frac{10}{5} = 2$.',
        },
      ],
    },
  },
  {
    id: 'skill-calc',
    zone: 'core',
    code: 'KN-CL03',
    name: 'Tính toán, Đại số & Tích phân',
    shortName: 'Đại số & Tích phân',
    gradeRange: 'Lớp 6 – 12',
    description:
      'Làm chủ biến đổi đại số chuẩn xác: hằng đẳng thức, phương trình, mũ–lôgarit, nguyên hàm và tích phân xác định.',
    topicsSummary: 'Biểu thức, Hằng đẳng thức, Phương trình, Lũy thừa – Logarit, Nguyên hàm – Tích phân',
    artifactId: 'art-skill-calc',
    artifactName: 'Lõi Phản ứng Plasma Xanh Cobalt',
    artifactSlotLabel: 'Cụm 3 · Lõi Năng lượng (Core)',
    partKey: 'engine',
    defaultStage: {
      id: 'skill-stage-calc',
      idCode: '12D4H2-9',
      title: 'Kỹ năng Cốt lõi 3: Tính toán, Đại số & Tích phân',
      subPartName: 'Lõi Phản ứng Plasma Xanh Cobalt',
      status: 'Published',
      questions: [
        {
          phase: 'warmup',
          level: 'N',
          type: 'mcq',
          stem: 'Giá trị của $\\log_2(16) + 3^2$ bằng:',
          options: ['$13$', '$11$', '$15$', '$17$'],
          correct: 0,
          hint: '$\\log_2(16) = 4$ và $3^2 = 9 \\Rightarrow 4 + 9 = 13$.',
        },
        {
          phase: 'skill',
          level: 'H',
          type: 'match',
          stem: 'Ghép mỗi tích phân ở cột trái với giá trị đúng của nó ở cột phải:',
          pairs: [
            { left: '$\\int_0^2 2x\\,dx$', right: '$4$' },
            { left: '$\\int_0^1 3x^2\\,dx$', right: '$1$' },
            { left: '$\\int_1^4 2\\,dx$', right: '$6$' },
          ],
          hint: '$\\left.x^2\\right|_0^2 = 4$, $\\left.x^3\\right|_0^1 = 1$, $2(4-1) = 6$.',
        },
        {
          phase: 'finish',
          level: 'V',
          type: 'short',
          stem: 'Tính diện tích hình phẳng tô gạch chéo giới hạn bởi $y = x^2 + 1$, $Ox$, $x = 0$ và $x = 3$.',
          plot: {
            expr: 'x^2 + 1',
            xMin: -1,
            xMax: 4,
            yMin: -1,
            yMax: 11,
            label: 'y = x² + 1',
            shade: [0, 3],
            points: [
              { x: 0, y: 1, label: '(0;1)' },
              { x: 3, y: 10, label: '(3;10)' },
            ],
          },
          answer: '12',
          hint: '$S = \\int_0^3 (x^2 + 1)\\,dx = \\left.\\left(\\frac{x^3}{3} + x\\right)\\right|_0^3 = 9 + 3 = 12$.',
        },
      ],
    },
  },
  {
    id: 'skill-prob',
    zone: 'core',
    code: 'KN-CL04',
    name: 'Thống kê Dữ liệu & Xác suất',
    shortName: 'Thống kê & Xác suất',
    gradeRange: 'Lớp 6 – 12',
    description:
      'Đọc biểu đồ, tính tứ phân vị – phương sai – độ lệch chuẩn mẫu ghép nhóm và tính xác suất cổ điển, xác suất có điều kiện.',
    topicsSummary: 'Tứ phân vị, Phương sai, Độ lệch chuẩn, Tổ hợp & Xác suất có điều kiện',
    artifactId: 'art-skill-prob',
    artifactName: 'Thân vỏ Cảm biến Khí động Đa tầng',
    artifactSlotLabel: 'Cụm 4 · Thân vỏ (Core)',
    partKey: 'body',
    defaultStage: {
      id: 'skill-stage-prob',
      idCode: '12D6H1-9',
      title: 'Kỹ năng Cốt lõi 4: Thống kê Dữ liệu & Xác suất',
      subPartName: 'Thân vỏ Cảm biến Khí động Đa tầng',
      status: 'Published',
      questions: [
        {
          phase: 'warmup',
          level: 'N',
          type: 'mcq',
          stem: 'Cho $P(B) = 0{,}5$ và $P(A \\cap B) = 0{,}25$. Xác suất có điều kiện $P(A|B)$ bằng:',
          options: ['$0{,}5$', '$0{,}125$', '$0{,}75$', '$0{,}25$'],
          correct: 0,
          hint: '$P(A|B) = \\frac{P(A \\cap B)}{P(B)} = \\frac{0{,}25}{0{,}5} = 0{,}5$.',
        },
        {
          phase: 'skill',
          level: 'H',
          type: 'tf4',
          stem: 'Một mẫu số liệu ghép nhóm có $Q_1 = 15$, $Q_3 = 27$ và phương sai $s^2 = 9$. Xét tính đúng sai:',
          statements: [
            { text: 'Khoảng tứ phân vị $\\Delta_Q = 12$.', answer: true },
            { text: 'Độ lệch chuẩn của mẫu là $s = 3$.', answer: true },
            { text: 'Ngưỡng trên phát hiện giá trị ngoại lệ là $Q_3 + 1{,}5\\Delta_Q = 45$.', answer: true },
            { text: 'Giá trị $x = 30$ là một giá trị ngoại lệ.', answer: false },
          ],
          hint: '$30 < 45$ và $30 > Q_1 - 1{,}5\\Delta_Q = -3$ nên không phải giá trị ngoại lệ.',
        },
        {
          phase: 'finish',
          level: 'V',
          type: 'short',
          stem: 'Gieo một con xúc xắc cân đối $1$ lần. Biết số chấm xuất hiện lớn hơn $2$, tính xác suất để số chấm đó là số chẵn (nhập số thập phân).',
          answer: '0.5',
          hint: 'Không gian điều kiện là $\\{3, 4, 5, 6\\}$ ($4$ kết quả), số chẵn có $\\{4, 6\\}$ ($2$ kết quả) $\\Rightarrow P = \\frac{2}{4} = 0{,}5$.',
        },
      ],
    },
  },
  {
    id: 'skill-geo3d',
    zone: 'core',
    code: 'KN-CL05',
    name: 'Tư duy Không gian 3D & Oxyz',
    shortName: 'Không gian Oxyz',
    gradeRange: 'Lớp 7 – 12',
    description:
      'Hình dung hình khối 3D, quan hệ vuông góc – song song và viết phương trình mặt phẳng, đường thẳng, mặt cầu trong Oxyz.',
    topicsSummary: 'Hình khối 3D, Vectơ không gian, Mặt phẳng, Đường thẳng & Mặt cầu Oxyz',
    artifactId: 'art-skill-geo3d',
    artifactName: 'Buồng lái AI Hologram & Cửa Cánh chim',
    artifactSlotLabel: 'Cụm 5 · Buồng lái (Core)',
    partKey: 'cockpit',
    defaultStage: {
      id: 'skill-stage-geo3d',
      idCode: '12H5H1-9',
      title: 'Kỹ năng Cốt lõi 5: Tư duy Không gian 3D & Oxyz',
      subPartName: 'Buồng lái AI Hologram & Cửa Cánh chim',
      status: 'Published',
      questions: [
        {
          phase: 'warmup',
          level: 'N',
          type: 'mcq',
          stem: 'Trong $Oxyz$, mặt cầu $(S): (x - 2)^2 + y^2 + (z + 3)^2 = 25$ có tâm $I$ và bán kính $R$ là:',
          options: ['$I(2; 0; -3),\\; R = 5$', '$I(-2; 0; 3),\\; R = 5$', '$I(2; 0; -3),\\; R = 25$', '$I(2; 1; -3),\\; R = 5$'],
          correct: 0,
          hint: 'Đổi dấu hệ số trong bình phương và lấy căn bậc hai vế phải: $R = \\sqrt{25} = 5$.',
        },
        {
          phase: 'skill',
          level: 'H',
          type: 'tf4',
          stem: 'Trong $Oxyz$, cho mặt phẳng $(P): 2x - 2y + z - 6 = 0$. Xét tính đúng sai:',
          statements: [
            { text: '$\\vec{n} = (2; -2; 1)$ là một vectơ pháp tuyến của $(P)$.', answer: true },
            { text: 'Khoảng cách từ gốc $O(0; 0; 0)$ đến $(P)$ bằng $2$.', answer: true },
            { text: 'Điểm $A(3; 0; 0)$ thuộc mặt phẳng $(P)$.', answer: true },
            { text: 'Mặt phẳng $(P)$ song song với trục $Oz$.', answer: false },
          ],
          hint: '$d(O, (P)) = \\frac{6}{\\sqrt{4+4+1}} = 2$. Vì hệ số của $z$ bằng $1 \\neq 0$ nên $(P)$ cắt $Oz$.',
        },
        {
          phase: 'finish',
          level: 'V',
          type: 'short',
          stem: 'Cho $A(1; 2; -1)$ và $B(3; -2; 3)$. Tính độ dài đường kính $AB$ (nhập giá trị $AB^2$).',
          answer: '36',
          hint: '$\\vec{AB} = (2; -4; 4) \\Rightarrow AB^2 = 4 + 16 + 16 = 36$.',
        },
      ],
    },
  },

  // ========= PHÂN KHU 2: 3 KỸ NĂNG NÂNG CAO (HỌC SINH KHÁ – GIỎI) =========
  {
    id: 'skill-adv-opt',
    zone: 'advanced',
    code: 'KN-NC01',
    name: 'Tối ưu hóa Thực tiễn & Biện luận Tham số m',
    shortName: 'Tối ưu & Tham số m',
    gradeRange: 'Khá – Giỏi (Lớp 10 – 12)',
    description:
      'Giải bài toán tối ưu chi phí – thể tích – lợi nhuận thực tế, biện luận tham số m cho đơn điệu/cực trị và tích phân vận dụng cao.',
    topicsSummary: 'Cực trị chứa tham số m, Tối ưu thực tế, Ứng dụng Tích phân Vận dụng cao',
    artifactId: 'art-skill-adv-opt',
    artifactName: 'Cánh gió Chủ động Biến thiên Carbon',
    artifactSlotLabel: 'Nâng cao 1 · Cánh gió Chủ động',
    partKey: 'wing',
    advancedModule: 'wing-overdrive',
    defaultStage: {
      id: 'skill-stage-adv-opt',
      idCode: '12D1C5-9',
      title: 'Kỹ năng Nâng cao 1: Tối ưu Thực tiễn & Tham số m',
      subPartName: 'Cánh gió Chủ động Biến thiên Carbon',
      status: 'Published',
      questions: [
        {
          phase: 'warmup',
          level: 'V',
          type: 'mcq',
          stem: 'Có bao nhiêu giá trị nguyên của tham số $m \\in [-10; 10]$ để hàm số $y = \\frac{1}{3}x^3 - 2x^2 + mx + 5$ đồng biến trên $\\mathbb{R}$?',
          options: ['$7$', '$6$', '$8$', '$5$'],
          correct: 0,
          hint: '$y\' = x^2 - 4x + m \\ge 0\\; \\forall x \\Leftrightarrow \\Delta\' = 4 - m \\le 0 \\Leftrightarrow m \\ge 4$. Nguyên trong $[-10; 10]$ có $m \\in \\{4, 5, 6, 7, 8, 9, 10\\}$ ($7$ giá trị).',
        },
        {
          phase: 'skill',
          level: 'C',
          type: 'tf4',
          stem: 'Một xưởng muốn chế tạo thùng hình trụ không nắp có đáy hình tròn bán kính $R$ và diện tích toàn phần vật liệu cố định $S = 27\\pi\\text{ dm}^2$. Xét tính đúng sai:',
          statements: [
            { text: 'Liên hệ giữa chiều cao $h$ và bán kính $R$ là $\\pi R^2 + 2\\pi Rh = 27\\pi$.', answer: true },
            { text: 'Thể tích thùng theo $R$ là $V(R) = \\frac{\\pi}{2}(27R - R^3)$.', answer: true },
            { text: 'Thể tích đạt cực đại khi bán kính đáy $R = 3\\text{ dm}$.', answer: true },
            { text: 'Khi thể tích lớn nhất thì chiều cao $h = 6\\text{ dm}$.', answer: false },
          ],
          hint: '$V\'(R) = 0 \\Leftrightarrow 27 - 3R^2 = 0 \\Rightarrow R = 3\\text{ dm}$, khi đó $h = \\frac{27 - 9}{6} = 3\\text{ dm}$.',
        },
        {
          phase: 'finish',
          level: 'C',
          type: 'short',
          stem: 'Một tên lửa mô hình rời bệ phóng với vận tốc $v(t) = 3t^2 + 2t$ (m/s). Tính độ cao (mét) đạt được sau $t = 4$ giây đầu tiên.',
          answer: '80',
          hint: '$H = \\int_0^4 (3t^2 + 2t)\\,dt = \\left.(t^3 + t^2)\\right|_0^4 = 64 + 16 = 80\\text{ m}$.',
        },
      ],
    },
  },
  {
    id: 'skill-adv-3d',
    zone: 'advanced',
    code: 'KN-NC02',
    name: 'Oxyz Nâng cao & Cực trị Không gian',
    shortName: 'Oxyz Vận dụng cao',
    gradeRange: 'Khá – Giỏi (Lớp 11 – 12)',
    description:
      'Chinh phục bài toán tiếp xúc mặt cầu – mặt phẳng, giao tuyến đường tròn không gian, khoảng cách và tối ưu tọa độ 3D.',
    topicsSummary: 'Tương giao Mặt cầu – Mặt phẳng, Khoảng cách chéo nhau, Cực trị tọa độ Oxyz',
    artifactId: 'art-skill-adv-3d',
    artifactName: 'Bộ Tăng tốc Lượng tử Kép (Twin Thrusters)',
    artifactSlotLabel: 'Nâng cao 2 · Động cơ Lượng tử Kép',
    partKey: 'engine',
    advancedModule: 'thrusters',
    defaultStage: {
      id: 'skill-stage-adv-3d',
      idCode: '12H5C5-9',
      title: 'Kỹ năng Nâng cao 2: Oxyz & Cực trị Không gian',
      subPartName: 'Bộ Tăng tốc Lượng tử Kép (Twin Thrusters)',
      status: 'Published',
      questions: [
        {
          phase: 'warmup',
          level: 'V',
          type: 'mcq',
          stem: 'Mặt phẳng $(P): 2x - y + 2z + m = 0$ ($m > 0$) cắt mặt cầu $(S): x^2 + y^2 + z^2 = 25$ theo đường tròn giao tuyến bán kính $r = 4$. Tìm $m$.',
          options: ['$9$', '$12$', '$15$', '$6$'],
          correct: 0,
          hint: '$d = \\sqrt{R^2 - r^2} = \\sqrt{25 - 16} = 3 \\Rightarrow \\frac{|m|}{3} = 3 \\Rightarrow m = 9$.',
        },
        {
          phase: 'skill',
          level: 'C',
          type: 'tf4',
          stem: 'Trong $Oxyz$, cho điểm $A(1; 2; 2)$ và mặt cầu $(S): x^2 + y^2 + z^2 = 4$. Xét tính đúng sai:',
          statements: [
            { text: 'Khoảng cách từ gốc $O$ đến $A$ là $OA = 3$.', answer: true },
            { text: 'Điểm $A$ nằm ngoài mặt cầu $(S)$.', answer: true },
            { text: 'Khoảng cách nhỏ nhất từ $A$ đến một điểm $M \\in (S)$ bằng $1$.', answer: true },
            { text: 'Khoảng cách lớn nhất từ $A$ đến một điểm $M \\in (S)$ bằng $6$.', answer: false },
          ],
          hint: '$AM_{\\min} = OA - R = 3 - 2 = 1$; $AM_{\\max} = OA + R = 3 + 2 = 5$.',
        },
        {
          phase: 'finish',
          level: 'C',
          type: 'short',
          stem: 'Trong $Oxyz$, tìm giá trị nhỏ nhất của $T = MA^2 + MB^2$ với $A(1; 0; 2)$, $B(3; 4; 2)$ và $M$ thuộc mặt phẳng $(Oxy)$.',
          answer: '18',
          hint: 'Gọi $I(2; 2; 2)$ là trung điểm $AB$, $AB^2 = 20$. $MA^2 + MB^2 = 2MI^2 + \\frac{AB^2}{2} = 2MI^2 + 10$. Nhỏ nhất khi $MI = d(I,(Oxy)) = 2 \\Rightarrow T_{\\min} = 2\\cdot 4 + 10 = 18$.',
        },
      ],
    },
  },
  {
    id: 'skill-adv-logic',
    zone: 'advanced',
    code: 'KN-NC03',
    name: 'Suy luận Logic, Tổ hợp & Bayes Thực chiến',
    shortName: 'Logic & Bayes 9–10đ',
    gradeRange: 'Khá – Giỏi (Lớp 10 – 12)',
    description:
      'Giải quyết các bài toán xác suất Bayes đa nhánh, sơ đồ cây kiểm định kỹ thuật và tư duy tổ hợp phân trường hợp chuẩn đề HSG.',
    topicsSummary: 'Công thức Bayes đa nhánh, Xác suất toàn phần nâng cao, Tổ hợp đếm thông minh',
    artifactId: 'art-skill-adv-logic',
    artifactName: 'Vòng Hào Quang & Giáp Phủ Titanium',
    artifactSlotLabel: 'Nâng cao 3 · Hào Quang Siêu phẩm',
    partKey: 'wing',
    advancedModule: 'halo',
    defaultStage: {
      id: 'skill-stage-adv-logic',
      idCode: '12D6C5-9',
      title: 'Kỹ năng Nâng cao 3: Suy luận Logic & Bayes Thực chiến',
      subPartName: 'Vòng Hào Quang & Giáp Phủ Titanium',
      status: 'Published',
      questions: [
        {
          phase: 'warmup',
          level: 'V',
          type: 'mcq',
          stem: 'Ba dây chuyền I, II, III sản xuất lần lượt $50\\%, 30\\%, 20\\%$ tổng linh kiện với tỷ lệ lỗi tương ứng $2\\%, 4\\%, 5\\%$. Xác suất chọn ngẫu nhiên $1$ linh kiện bị lỗi là:',
          options: ['$0{,}032$', '$0{,}035$', '$0{,}040$', '$0{,}028$'],
          correct: 0,
          hint: '$P(\\text{Lỗi}) = 0{,}5\\cdot 0{,}02 + 0{,}3\\cdot 0{,}04 + 0{,}2\\cdot 0{,}05 = 0{,}01 + 0{,}012 + 0{,}01 = 0{,}032$.',
        },
        {
          phase: 'skill',
          level: 'C',
          type: 'tf4',
          stem: 'Tiếp tục dữ kiện trên ($P(\\text{Lỗi}) = 0{,}032$). Biết linh kiện lấy ra bị lỗi, xét tính đúng sai:',
          statements: [
            { text: 'Xác suất linh kiện lỗi do dây chuyền II sản xuất là $\\frac{0{,}012}{0{,}032} = 0{,}375$.', answer: true },
            { text: 'Dây chuyền I và dây chuyền III có cùng xác suất hậu nghiệm gây ra lỗi đó.', answer: true },
            { text: 'Xác suất linh kiện lỗi do dây chuyền I sản xuất lớn hơn $40\\%$.', answer: false },
            { text: 'Tổng ba xác suất hậu nghiệm $P(I|\\text{Lỗi}) + P(II|\\text{Lỗi}) + P(III|\\text{Lỗi}) = 1$.', answer: true },
          ],
          hint: '$P(I|\\text{Lỗi}) = P(III|\\text{Lỗi}) = \\frac{0{,}01}{0{,}032} = 0{,}3125 = 31{,}25\\% < 40\\%$.',
        },
        {
          phase: 'finish',
          level: 'C',
          type: 'short',
          stem: 'Một mật mã an ninh gồm $4$ chữ số đôi một khác nhau lập từ tập $\\{1, 2, 3, 4, 5\\}$ và phải là số chẵn. Có bao nhiêu mật mã thỏa mãn?',
          answer: '48',
          hint: 'Chữ số cuối chọn từ $\\{2, 4\\}$ ($2$ cách); $3$ vị trí đầu chọn chỉnh hợp $A_4^3 = 24$ cách $\\Rightarrow 2 \\cdot 24 = 48$.',
        },
      ],
    },
  },
];

export function getSkillById(id: SkillId): MathSkillDefinition {
  return MATH_SKILLS.find((s) => s.id === id) ?? MATH_SKILLS[0];
}

/**
 * Generate a ready-to-publish Stage for any Grade + Skill + Exam Wave in 1 click!
 */
export function generateQuickSkillStage(params: {
  skillId: SkillId;
  grade: GradeId;
  waveId: ExamWaveId;
  customTitle?: string;
  bgmTrack?: string;
}): Stage {
  const skill = getSkillById(params.skillId);
  const wave = EXAM_WAVES.find((w) => w.id === params.waveId) ?? EXAM_WAVES[0];
  const strand = skill.id === 'skill-geo2d' || skill.id === 'skill-geo3d' || skill.id === 'skill-adv-3d' ? 'H' : 'D';
  const level = skill.zone === 'advanced' ? 'C' : 'H';
  const chapterMap: Record<PartKey, number> = {
    chassis: 1,
    wheels: 2,
    engine: 3,
    body: 4,
    cockpit: 5,
    wing: 6,
  };
  const ch = chapterMap[skill.partKey] ?? 1;
  const variant = Math.floor(Math.random() * 8) + 1;
  const idCode = `${params.grade}${strand}${ch}${level}1-${variant}`;

  const clonedQuestions: Question[] = JSON.parse(JSON.stringify(skill.defaultStage.questions));

  return {
    id: `quick-${skill.id}-${Date.now()}`,
    idCode,
    title:
      params.customTitle?.trim() ||
      `[${wave.badge}] ${skill.zone === 'advanced' ? '★ Nâng cao · ' : ''}${skill.name} (Khối ${params.grade})`,
    subPartName: skill.artifactName,
    status: 'Published',
    bgmTrack: params.bgmTrack ?? 'auto',
    questions: clonedQuestions,
  };
}
