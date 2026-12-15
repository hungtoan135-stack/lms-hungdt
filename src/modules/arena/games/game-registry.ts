/**
 * =========================================================================
 * KHOGAME REGISTRY, PER-GAME SETUP SCHEMA & 140 DEFAULT MATH DECKS
 * =========================================================================
 * Combines V3's rich per-game setup system (kit.js) with V4's unified
 * Studio GV / Question Bank / CAS / 2D-3D / RTDB ecosystem.
 * =========================================================================
 */

import defaultDecksRaw from '@data/datasets/default-math-decks.json';
import { normalizeSingleQuestion } from '@core/question-adapter';
import { idb } from '@core/idb-store';
import type { QuestionType, TBSQuestion } from '@core/types';

export type GameArchetype =
  | 'olympia'
  | 'kahoot'
  | 'tug'
  | 'race'
  | 'dice'
  | 'millionaire'
  | 'tiles'
  | 'wheel'
  | 'crossword'
  | 'shooter';

export type GameMode = 'local' | 'online';

export type GameFieldDef =
  | { key: 'teams'; type: 'teams'; label?: string; min: number; max: number; def: number }
  | { key: string; type: 'range'; label: string; min: number; max: number; step?: number; def: number; unit?: string; modes?: GameMode[] }
  | { key: string; type: 'seg'; label: string; options: Array<[string, string]>; def: string; modes?: GameMode[] }
  | { key: string; type: 'toggle'; label: string; def: boolean; modes?: GameMode[] }
  | { key: string; type: 'text'; label: string; def: string; placeholder?: string; modes?: GameMode[] };

export interface GameDefinition {
  id: string;
  name: string;
  icon: string;
  subtitle: string;
  archetype: GameArchetype;
  sprite: string;
  accent: string;
  accent2: string;
  tags: string[];
  modes: GameMode[];
  types: QuestionType[];
  onlineKind?: 'quiz' | 'race' | 'tug' | 'mil';
  sfx?: 'vroom' | 'quack' | 'drum' | 'jump' | 'boom' | 'pop' | 'dice' | 'spin' | 'correct';
  howto: string[];
  fields: GameFieldDef[];
}

export type GameSourceKind = 'default' | 'edumath' | 'cloud' | 'bank' | 'local-file';

export interface GameConfig {
  mode: GameMode;
  teamCount: number;
  teamNames: string[];
  sourceKind: GameSourceKind;
  defaultGrade: string;
  bankGradeFilter: string;
  bankLevelFilter: string;
  bankKeyword: string;
  types: QuestionType[];
  shuffleQ: boolean;
  shuffleA: boolean;
  explain: boolean;
  allowGuests: boolean;
  targetClass: string;
  /** Per-game dynamic parameters (goal, time, qtime, gap, freeze, lives, speed, cells, grid, keyword, count, endMode, pickTurn, auto, etc.) */
  params: Record<string, string | number | boolean>;
}

export interface GamePreset {
  id: string;
  name: string;
  note?: string;
  gameId: string;
  gameName: string;
  cfg: GameConfig;
  savedAt: string;
}

export const TEAM_COLORS = [
  '#2563eb', // Xanh dương
  '#dc2626', // Đỏ
  '#16a34a', // Xanh lá
  '#d97706', // Vàng cam
  '#7c3aed', // Tím
  '#db2777', // Hồng
  '#0891b2', // Ngọc lam
  '#ea580c', // Cam đậm
];

export const DEFAULT_TEAM_NAMES = [
  'Đội Xanh',
  'Đội Đỏ',
  'Đội Lá',
  'Đội Vàng',
  'Đội Tím',
  'Đội Hồng',
  'Đội Ngọc',
  'Đội Cam',
];

export const GAME_CATALOG: GameDefinition[] = [
  {
    id: 'olympia',
    name: 'Đường Lên Đỉnh Olympia',
    icon: '🏔️',
    subtitle: '4 vòng thi huyền thoại (Khởi động, VCNV, Tăng tốc, Về đích) + Ngôi sao hy vọng x2',
    archetype: 'olympia',
    sprite: '/sprites/trophy.png',
    accent: '#1e3a8a',
    accent2: '#f59e0b',
    tags: ['2–4 thí sinh', '4 vòng thi', 'Trực tuyến'],
    modes: ['local', 'online'],
    types: ['MC', 'TF', 'SA'],
    onlineKind: 'quiz',
    howto: [
      'Khởi động: Trả lời nhanh, mỗi câu đúng +10 điểm.',
      'Vượt chướng ngại vật: Giải gợi ý hàng ngang, đoán từ khóa bí ẩn ghi điểm lớn.',
      'Tăng tốc: Các câu khó dần, giá trị tăng dần 10 · 20 · 30 · 40 điểm.',
      'Về đích: Có Ngôi sao hy vọng nhân đôi điểm (sai trừ nửa giá trị câu).',
    ],
    fields: [
      { key: 'teams', type: 'teams', label: 'Số thí sinh thi đấu', min: 2, max: 4, def: 4 },
      { key: 'count', type: 'range', label: 'Tổng số câu hỏi', min: 4, max: 24, def: 12, unit: ' câu' },
      { key: 'qtime', type: 'range', label: 'Thời gian mỗi câu', min: 10, max: 60, step: 5, def: 20, unit: ' giây' },
      { key: 'keyword', type: 'text', label: 'Từ khóa Chướng ngại vật (tùy chọn)', def: '', placeholder: 'VD: TOAN HOC' },
      { key: 'pickTurn', type: 'toggle', label: 'Giáo viên tự chọn thí sinh mỗi lượt', def: false, modes: ['local'] },
    ],
  },
  {
    id: 'dau-truong',
    name: 'Đấu Trường Trực Tuyến',
    icon: '⚡',
    subtitle: 'Tốc độ & Chuỗi streak kiểu Kahoot — trả lời càng nhanh điểm càng cao!',
    archetype: 'kahoot',
    sprite: '/sprites/trophy.png',
    accent: '#4f46e5',
    accent2: '#0284c7',
    tags: ['Tốc độ', 'Trực tuyến'],
    modes: ['local', 'online'],
    types: ['MC', 'TF', 'SA'],
    onlineKind: 'quiz',
    howto: [
      'Một màn hình (Lớp học): Chơi theo đội hoặc cá nhân theo phong cách Kahoot sôi động.',
      'Trực tuyến (PIN 6 số): Cả lớp cùng vào phòng bằng điện thoại, đua tốc độ thời gian thực.',
      'Điểm số cộng thưởng theo tốc độ trả lời và chuỗi Streak trả lời đúng liên tiếp.',
    ],
    fields: [
      { key: 'teams', type: 'teams', label: 'Số đội (Chế độ lớp học)', min: 1, max: 6, def: 2 },
      { key: 'count', type: 'range', label: 'Số câu hỏi', min: 3, max: 40, def: 10, unit: ' câu' },
      { key: 'qtime', type: 'range', label: 'Thời gian mỗi câu', min: 5, max: 90, step: 5, def: 20, unit: ' giây' },
      { key: 'auto', type: 'toggle', label: 'Tự động chuyển sang câu tiếp theo', def: true },
    ],
  },
  {
    id: 'keo-co',
    name: 'Kéo Co Tri Thức',
    icon: '🪢',
    subtitle: '2 đội đối kháng kịch tính — mỗi câu đúng là một cú kéo dây về phía đội mình!',
    archetype: 'tug',
    sprite: '/sprites/tug-blue.png',
    accent: '#dc2626',
    accent2: '#2563eb',
    tags: ['2 đội', 'Thi đấu đội', 'Trực tuyến'],
    modes: ['local', 'online'],
    types: ['MC', 'TF', 'SA'],
    onlineKind: 'tug',
    howto: [
      'Hai đội thi đấu đối kháng trực tiếp kéo sợi dây về phía vạch chiến thắng.',
      'Trả lời đúng → kéo dây về phía đội mình; trả lời sai → bị đóng băng vài giây.',
      'Kéo vượt chênh lệch thắng tuyệt đối hoặc dẫn trước khi hết giờ là vô địch!',
    ],
    fields: [
      { key: 'teams', type: 'teams', label: 'Hai đội thi đấu', min: 2, max: 2, def: 2 },
      { key: 'gap', type: 'range', label: 'Chênh lệch để thắng tuyệt đối', min: 2, max: 15, def: 5, unit: ' câu' },
      { key: 'time', type: 'range', label: 'Thời gian thi đấu', min: 1, max: 15, def: 3, unit: ' phút' },
      { key: 'freeze', type: 'range', label: 'Đóng băng khi sai', min: 0, max: 10, def: 3, unit: ' giây' },
    ],
  },
  {
    id: 'dua-xe',
    name: 'Đua Xe Tốc Độ',
    icon: '🏎️',
    subtitle: 'Trả lời đúng để nhấn ga F1 — về đích trước hoặc đi xa nhất khi hết giờ!',
    archetype: 'race',
    sprite: '/sprites/car.png',
    accent: '#ef4444',
    accent2: '#f97316',
    tags: ['2–8 đội', 'Thi đấu đội', 'Trực tuyến'],
    modes: ['local', 'online'],
    types: ['MC', 'TF', 'SA'],
    onlineKind: 'race',
    sfx: 'vroom',
    howto: [
      'Mỗi đội điều khiển một siêu xe trên đường đua riêng (tối đa 8 đội).',
      'Trả lời đúng → tăng tốc tiến 1 bước; câu Đúng/Sai tiến tỷ lệ theo số ý đúng.',
      'Trả lời sai → xe bị khựng (đóng băng vài giây) và hiện đáp án chuẩn.',
      'Về đích đủ số câu trước hoặc dẫn đầu khi hết thời gian là chiến thắng!',
    ],
    fields: [
      { key: 'teams', type: 'teams', label: 'Số đội đua', min: 2, max: 8, def: 3 },
      { key: 'goal', type: 'range', label: 'Quãng đường (số câu đúng để về đích)', min: 3, max: 25, def: 8, unit: ' câu' },
      { key: 'time', type: 'range', label: 'Thời gian tối đa', min: 1, max: 20, def: 5, unit: ' phút' },
      { key: 'freeze', type: 'range', label: 'Đóng băng khi sai', min: 0, max: 10, def: 3, unit: ' giây' },
      { key: 'endMode', type: 'seg', label: 'Kết thúc khi', options: [['first', '🥇 Có đội về đích'], ['all', '🏁 Tất cả về đích']], def: 'first' },
    ],
  },
  {
    id: 'dua-vit',
    name: 'Đua Vịt Sông Xanh',
    icon: '🦆',
    subtitle: 'Những chú vịt mũ màu bơi về đích nhờ câu trả lời chính xác của bạn!',
    archetype: 'race',
    sprite: '/sprites/duck.png',
    accent: '#0284c7',
    accent2: '#22c55e',
    tags: ['2–8 đội', 'Thi đấu đội', 'Trực tuyến'],
    modes: ['local', 'online'],
    types: ['MC', 'TF', 'SA'],
    onlineKind: 'race',
    sfx: 'quack',
    howto: [
      'Các đội hóa thân thành chú vịt đáng yêu bơi thi trên dòng sông xanh.',
      'Mỗi câu trả lời đúng giúp chú vịt bơi vọt lên phía trước.',
      'Sai sẽ bị đóng băng tạm thời. Chú vịt chạm vạch đích trước sẽ thắng!',
    ],
    fields: [
      { key: 'teams', type: 'teams', label: 'Số đội vịt', min: 2, max: 8, def: 3 },
      { key: 'goal', type: 'range', label: 'Quãng đường về đích', min: 3, max: 25, def: 8, unit: ' câu' },
      { key: 'time', type: 'range', label: 'Thời gian tối đa', min: 1, max: 20, def: 5, unit: ' phút' },
      { key: 'freeze', type: 'range', label: 'Đóng băng khi sai', min: 0, max: 10, def: 3, unit: ' giây' },
      { key: 'endMode', type: 'seg', label: 'Kết thúc khi', options: [['first', '🥇 Có đội về đích'], ['all', '🏁 Tất cả về đích']], def: 'first' },
    ],
  },
  {
    id: 'dua-thuyen',
    name: 'Đua Thuyền Rồng',
    icon: '🐉',
    subtitle: 'Trống giục vang trời — cả đội cùng hợp sức chèo thuyền rồng về đích!',
    archetype: 'race',
    sprite: '/sprites/boat.png',
    accent: '#059669',
    accent2: '#f59e0b',
    tags: ['2–8 đội', 'Thi đấu đội', 'Trực tuyến'],
    modes: ['local', 'online'],
    types: ['MC', 'TF', 'SA'],
    onlineKind: 'race',
    sfx: 'drum',
    howto: [
      'Lễ hội đua thuyền rồng với âm thanh trống hội rộn ràng mỗi khi ghi điểm.',
      'Trả lời đúng để chèo mạnh tiến lên; sai bị chậm nhịp theo thời gian đóng băng.',
    ],
    fields: [
      { key: 'teams', type: 'teams', label: 'Số thuyền rồng', min: 2, max: 8, def: 3 },
      { key: 'goal', type: 'range', label: 'Quãng đường về đích', min: 3, max: 25, def: 8, unit: ' câu' },
      { key: 'time', type: 'range', label: 'Thời gian tối đa', min: 1, max: 20, def: 5, unit: ' phút' },
      { key: 'freeze', type: 'range', label: 'Đóng băng khi sai', min: 0, max: 10, def: 3, unit: ' giây' },
      { key: 'endMode', type: 'seg', label: 'Kết thúc khi', options: [['first', '🥇 Có đội về đích'], ['all', '🏁 Tất cả về đích']], def: 'first' },
    ],
  },
  {
    id: 'nhay-bao',
    name: 'Nhảy Bao Bố',
    icon: '🛍️',
    subtitle: 'Trò chơi dân gian vui nhộn — mỗi câu trả lời đúng là một cú bật nhảy!',
    archetype: 'race',
    sprite: '/sprites/sacker.png',
    accent: '#65a30d',
    accent2: '#f59e0b',
    tags: ['2–8 đội', 'Thi đấu đội', 'Trực tuyến'],
    modes: ['local', 'online'],
    types: ['MC', 'TF', 'SA'],
    onlineKind: 'race',
    sfx: 'jump',
    howto: [
      'Mỗi câu đúng giúp vận động viên bật nhảy tiến về đích.',
      'Trả lời sai bị khựng lại theo thời gian đóng băng. Về đích trước là vô địch!',
    ],
    fields: [
      { key: 'teams', type: 'teams', label: 'Số đội thi', min: 2, max: 8, def: 3 },
      { key: 'goal', type: 'range', label: 'Quãng đường về đích', min: 3, max: 25, def: 8, unit: ' câu' },
      { key: 'time', type: 'range', label: 'Thời gian tối đa', min: 1, max: 20, def: 5, unit: ' phút' },
      { key: 'freeze', type: 'range', label: 'Đóng băng khi sai', min: 0, max: 10, def: 3, unit: ' giây' },
      { key: 'endMode', type: 'seg', label: 'Kết thúc khi', options: [['first', '🥇 Có đội về đích'], ['all', '🏁 Tất cả về đích']], def: 'first' },
    ],
  },
  {
    id: 'xuc-xac',
    name: 'Tung Xúc Xắc 3D',
    icon: '🎲',
    subtitle: 'Cờ tri thức theo lượt: trả lời đúng → tung xúc xắc vượt ô thưởng, tên lửa, cạm bẫy!',
    archetype: 'dice',
    sprite: '/sprites/pawn.png',
    accent: '#9333ea',
    accent2: '#ec4899',
    tags: ['2–4 đội', 'Theo lượt'],
    modes: ['local'],
    types: ['MC', 'TF', 'SA'],
    sfx: 'dice',
    howto: [
      'Các đội lần lượt trả lời 1 câu hỏi; trả lời đúng được tung xúc xắc 1–6 để tiến quân cờ.',
      'Ô đặc biệt: ⭐ tiến +2 ô · 🚀 tên lửa +4 ô · 🕳️ tụt lùi -2 ô · 🎁 quà +50 điểm.',
      'Quân cờ chạm ô đích 🏆 trước sẽ giành chiến thắng!',
    ],
    fields: [
      { key: 'teams', type: 'teams', label: 'Số đội chơi', min: 2, max: 4, def: 2 },
      { key: 'cells', type: 'range', label: 'Số ô trên bàn cờ', min: 16, max: 40, step: 4, def: 24, unit: ' ô' },
      { key: 'qtime', type: 'range', label: 'Thời gian mỗi câu (0 = không giới hạn)', min: 0, max: 120, step: 5, def: 45, unit: ' giây' },
      { key: 'pickTurn', type: 'toggle', label: 'Giáo viên tự chọn đội mỗi lượt', def: false },
    ],
  },
  {
    id: 'trieu-phu',
    name: 'Ai Là Triệu Phú',
    icon: '💰',
    subtitle: 'Leo thang 15 mốc điểm 1.000.000đ cùng 4 quyền trợ giúp kinh điển!',
    archetype: 'millionaire',
    sprite: '/sprites/trophy.png',
    accent: '#1e3a8a',
    accent2: '#f59e0b',
    tags: ['Cá nhân', 'Trực tuyến'],
    modes: ['local', 'online'],
    types: ['MC'],
    onlineKind: 'mil',
    howto: [
      'Thí sinh chinh phục từng bậc thang điểm thưởng lên đến 1.000.000 điểm.',
      'Có đủ 4 quyền trợ giúp: 50:50, Hỏi ý kiến khán giả, Gọi điện người thân, Đổi câu hỏi.',
      'Chế độ Trực tuyến cho phép cả lớp thi song song trên điện thoại qua mã PIN.',
    ],
    fields: [
      { key: 'count', type: 'range', label: 'Số bậc thang câu hỏi', min: 5, max: 15, def: 13, unit: ' câu' },
      { key: 'qtime', type: 'range', label: 'Thời gian mỗi câu (0 = không giới hạn)', min: 0, max: 90, step: 5, def: 30, unit: ' giây' },
    ],
  },
  {
    id: 'lat-manh',
    name: 'Lật Mảnh Ghép',
    icon: '🧩',
    subtitle: 'Trả lời đúng để lật mở từng mảnh tranh bí ẩn & đoán từ khóa thưởng lớn!',
    archetype: 'tiles',
    sprite: '/sprites/trophy.png',
    accent: '#ea580c',
    accent2: '#ec4899',
    tags: ['1–8 đội', 'Theo lượt'],
    modes: ['local'],
    types: ['MC', 'TF', 'SA'],
    howto: [
      'Các đội lần lượt chọn số mảnh ghép và trả lời câu hỏi ẩn phía sau.',
      'Trả lời đúng → mảnh ghép lật mở để lộ một phần bức tranh + thưởng điểm.',
      'Đội nào đoán đúng Từ khóa bí mật bất kỳ lúc nào sẽ được thưởng điểm lớn!',
    ],
    fields: [
      { key: 'teams', type: 'teams', label: 'Số đội chơi', min: 1, max: 8, def: 2 },
      { key: 'grid', type: 'seg', label: 'Kích thước lưới mảnh ghép', options: [['3', '3×3 (9 ô)'], ['4', '4×4 (16 ô)']], def: '3' },
      { key: 'keyword', type: 'text', label: 'Từ khóa bí mật (có thể để trống)', def: 'TOAN HOC', placeholder: 'VD: HÌNH HỌC OXYZ' },
      { key: 'pickTurn', type: 'toggle', label: 'Giáo viên tự chọn đội mỗi lượt', def: false },
    ],
  },
  {
    id: 'vong-quay',
    name: 'Vòng Quay Kỳ Diệu',
    icon: '🎡',
    subtitle: 'Vòng quay Canvas 8–12 ô thưởng, x2 điểm, cướp điểm, quà tặng cực vui!',
    archetype: 'wheel',
    sprite: '/sprites/trophy.png',
    accent: '#db2777',
    accent2: '#f59e0b',
    tags: ['2–6 đội', 'Theo lượt'],
    modes: ['local'],
    types: ['MC', 'TF', 'SA'],
    sfx: 'spin',
    howto: [
      'Mỗi lượt, đội chơi bấm quay Vòng Quay Kỳ Diệu để nhận mức điểm hoặc ô đặc biệt.',
      'Trả lời đúng câu hỏi sẽ nhận trọn phần thưởng vừa quay trúng (kể cả x2 / Cướp điểm!).',
      'Quay trúng ô Mất lượt hoặc trả lời sai sẽ nhường lượt cho đội tiếp theo.',
    ],
    fields: [
      { key: 'teams', type: 'teams', label: 'Số đội thi đấu', min: 2, max: 6, def: 3 },
      { key: 'count', type: 'range', label: 'Tổng số lượt câu hỏi', min: 5, max: 30, def: 12, unit: ' câu' },
      { key: 'pickTurn', type: 'toggle', label: 'Giáo viên tự chọn đội mỗi lượt', def: false },
    ],
  },
  {
    id: 'o-chu',
    name: 'Ô Chữ Bí Ẩn',
    icon: '🔤',
    subtitle: 'Giải từng hàng ngang để mở khóa chữ cái cột dọc tạo thành Từ khóa bí ẩn!',
    archetype: 'crossword',
    sprite: '/sprites/pawn.png',
    accent: '#0284c7',
    accent2: '#6366f1',
    tags: ['1–6 đội', 'Theo lượt'],
    modes: ['local'],
    types: ['MC', 'SA'],
    howto: [
      'Chọn từng hàng ngang để trả lời câu hỏi gợi ý.',
      'Mỗi hàng giải đúng sẽ mở khóa chữ cái tương ứng trên cột Từ khóa dọc.',
      'Đội nào giải mã chính xác Từ khóa dọc sớm nhất sẽ ghi điểm thưởng lớn!',
    ],
    fields: [
      { key: 'teams', type: 'teams', label: 'Số đội chơi', min: 1, max: 6, def: 2 },
      { key: 'keyword', type: 'text', label: 'Từ khóa cột dọc', def: 'DAISO', placeholder: 'VD: DAISO, HAMSO, OXYZ...' },
      { key: 'pickTurn', type: 'toggle', label: 'Giáo viên tự chọn đội mỗi lượt', def: false },
    ],
  },
  {
    id: 'zombie',
    name: 'Chặn Zombie Toán Học',
    icon: '🧟',
    subtitle: 'Bắn hạ đàn Zombie tiến công bằng đáp án đúng — hỗ trợ phím tắt A · B · C · D!',
    archetype: 'shooter',
    sprite: '/sprites/zombie.png',
    accent: '#16a34a',
    accent2: '#065f46',
    tags: ['Cả lớp', 'Phản xạ nhanh'],
    modes: ['local'],
    types: ['MC', 'SA'],
    sfx: 'boom',
    howto: [
      'Trả lời nhanh câu hỏi (bấm chuột hoặc gõ phím A / B / C / D) để bắn hạ Zombie.',
      'Trả lời sai hoặc hết thời gian sẽ mất 1 mạng ❤️.',
      'Chinh phục chuỗi streak cao để lập kỷ lục Bảng vàng!',
    ],
    fields: [
      { key: 'lives', type: 'range', label: 'Số mạng bảo vệ hàng rào', min: 1, max: 9, def: 5, unit: ' ❤️' },
      { key: 'speed', type: 'seg', label: 'Tốc độ Zombie', options: [['easy', '🐢 Dễ (30s)'], ['normal', '🏃 Vừa (20s)'], ['hard', '⚡ Khó (12s)']], def: 'normal' },
      { key: 'count', type: 'range', label: 'Số câu hỏi (0 = chơi tới hết đề)', min: 0, max: 40, def: 0, unit: ' câu' },
    ],
  },
  {
    id: 'bong-bay',
    name: 'Bắn Bóng Bay',
    icon: '🎈',
    subtitle: 'Bắn trúng quả bóng mang đáp án đúng trước khi bay mất — hỗ trợ phím A–D!',
    archetype: 'shooter',
    sprite: '/sprites/balloon.png',
    accent: '#f43f5e',
    accent2: '#0ea5e9',
    tags: ['Cả lớp', 'Phản xạ nhanh'],
    modes: ['local'],
    types: ['MC', 'SA'],
    sfx: 'pop',
    howto: [
      'Bấm chọn nhanh đáp án đúng (hoặc nhấn phím A / B / C / D) trước khi hết giờ.',
      'Bắn trúng liên tiếp để tăng chuỗi Streak thưởng điểm; bắn trượt mất 1 mạng ❤️.',
    ],
    fields: [
      { key: 'lives', type: 'range', label: 'Số mạng', min: 1, max: 9, def: 5, unit: ' ❤️' },
      { key: 'speed', type: 'seg', label: 'Tốc độ bóng bay', options: [['easy', '🐢 Chậm (30s)'], ['normal', '🏃 Vừa (20s)'], ['hard', '⚡ Nhanh (12s)']], def: 'normal' },
      { key: 'count', type: 'range', label: 'Số câu hỏi (0 = chơi tới hết đề)', min: 0, max: 40, def: 0, unit: ' câu' },
    ],
  },
];

const CFG_PREFIX = 'tbs_v4_game_cfg_';
const PRESETS_KEY = 'tbs_v4_game_presets_v1';

export function buildDefaultGameConfig(game: GameDefinition, defaultGrade = '12'): GameConfig {
  const params: Record<string, string | number | boolean> = {};
  let teamCount = 2;
  game.fields.forEach((f) => {
    if (f.type === 'teams') {
      teamCount = f.def;
    } else {
      params[f.key] = f.def;
    }
  });
  return {
    mode: game.modes[0] || 'local',
    teamCount,
    teamNames: [...DEFAULT_TEAM_NAMES],
    sourceKind: 'default',
    defaultGrade,
    bankGradeFilter: 'ALL',
    bankLevelFilter: 'ALL',
    bankKeyword: '',
    types: [...game.types],
    shuffleQ: true,
    shuffleA: true,
    explain: false,
    allowGuests: true,
    targetClass: '',
    params,
  };
}

export function loadSavedGameConfig(game: GameDefinition): GameConfig {
  const def = buildDefaultGameConfig(game);
  try {
    const raw = localStorage.getItem(CFG_PREFIX + game.id);
    if (!raw) return def;
    const parsed = JSON.parse(raw) as Partial<GameConfig>;
    const teamField = game.fields.find((f) => f.type === 'teams');
    const clampedTeams = teamField && teamField.type === 'teams'
      ? Math.max(teamField.min, Math.min(teamField.max, Number(parsed.teamCount) || teamField.def))
      : def.teamCount;
    const mergedTypes = (parsed.types || def.types).filter((t) => game.types.includes(t));
    return {
      ...def,
      ...parsed,
      mode: parsed.mode && game.modes.includes(parsed.mode) ? parsed.mode : def.mode,
      teamCount: clampedTeams,
      teamNames: DEFAULT_TEAM_NAMES.map((name, i) => parsed.teamNames?.[i] || name),
      types: mergedTypes.length ? mergedTypes : def.types,
      params: { ...def.params, ...(parsed.params || {}) },
    };
  } catch {
    return def;
  }
}

export function saveGameConfig(gameId: string, cfg: GameConfig): void {
  try {
    localStorage.setItem(CFG_PREFIX + gameId, JSON.stringify(cfg));
  } catch {}
}

export function listGamePresets(gameId?: string): GamePreset[] {
  try {
    const all = JSON.parse(localStorage.getItem(PRESETS_KEY) || '[]') as GamePreset[];
    return gameId ? all.filter((p) => p.gameId === gameId) : all;
  } catch {
    return [];
  }
}

export function saveGamePreset(preset: Omit<GamePreset, 'id' | 'savedAt'> & { id?: string }): GamePreset[] {
  const all = listGamePresets();
  const id = preset.id || `pre_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const entry: GamePreset = {
    ...preset,
    id,
    savedAt: new Date().toISOString(),
  };
  const next = [entry, ...all.filter((p) => p.id !== id)].slice(0, 40);
  try {
    localStorage.setItem(PRESETS_KEY, JSON.stringify(next));
  } catch {}
  idb.gamePresets
    .put({
      id: entry.id,
      gameId: entry.gameId,
      name: entry.name,
      configJson: JSON.stringify(entry),
      updatedAt: entry.savedAt,
    })
    .catch(() => {});
  return next;
}

export function deleteGamePreset(id: string): GamePreset[] {
  const next = listGamePresets().filter((p) => p.id !== id);
  try {
    localStorage.setItem(PRESETS_KEY, JSON.stringify(next));
  } catch {}
  idb.gamePresets.delete(id).catch(() => {});
  return next;
}

const typedDecks = defaultDecksRaw as {
  grades: Record<string, Record<string, Array<Record<string, unknown>>>>;
};

/**
 * Retrieve curated default Math deck for any of the 14 games x 7 grades (6..12)
 */
export function getDefaultMathDeck(gameId: string, grade: string): TBSQuestion[] {
  const g = typedDecks.grades?.[grade] ? grade : '12';
  const rawList = typedDecks.grades?.[g]?.[gameId] || typedDecks.grades?.['12']?.['dau-truong'] || [];
  return rawList.map((item, idx) => normalizeSingleQuestion(item, idx, g));
}
