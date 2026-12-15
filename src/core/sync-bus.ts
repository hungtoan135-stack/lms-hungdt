/**
 * =========================================================================
 * UNIFIED CROSS-APP SYNC BUS & PORTAL STATE BRIDGE (v5.0)
 * =========================================================================
 * Connects index.html and ALL 6 Sub-Apps seamlessly on the same origin:
 *  - Real-time BroadcastChannel('tbs-unified-bus-v5') + localStorage events
 *  - Syncs SSO Session, Theme/Display, Portal Config (Cards/Utilities/Teachers)
 *  - Handles 1-Click Cross-App Handoff (BankQ -> Exam, BankQ -> Arena/3D,
 *    Exam -> LMS Error Notebook & Mastery, Exam -> BankQ Audit)
 * =========================================================================
 */

import type {
  PortalCoreCard,
  PortalStateConfig,
  PortalTeacherAccount,
  PortalUtilityLink,
  SubAppId,
  TBSExamPackage,
  TBSQuestion,
} from './types';

export const PORTAL_STATE_KEY = 'tbs_math_portal_state_v5';
export const LEGACY_PORTAL_STATE_KEY = 'tbs_math_portal_state_v1';
export const HANDOFF_EXAM_KEY = 'tbs_handoff_exam_v5';
export const HANDOFF_GAME_DECK_KEY = 'tbs_handoff_game_deck_v5';
export const HANDOFF_3D_STAGE_KEY = 'tbs_handoff_3d_stage_v5';
export const HANDOFF_LATEX_KEY = 'tbs_handoff_latex_v5';
export const HANDOFF_LMS_SYNC_KEY = 'tbs_handoff_lms_sync_v5';

const CHANNEL_NAME = 'tbs-unified-bus-v5';

export type SyncBusEvent =
  | { type: 'SESSION_CHANGED'; at: number }
  | { type: 'THEME_CHANGED'; at: number }
  | { type: 'PORTAL_CONFIG_CHANGED'; at: number }
  | { type: 'EXAM_HANDOFF'; title: string; at: number }
  | { type: 'GAME_DECK_HANDOFF'; title: string; count: number; at: number }
  | { type: 'LMS_SYNCED'; count: number; at: number }
  | { type: 'BANK_UPDATED'; count: number; at: number };

let channel: BroadcastChannel | null = null;
function getChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return null;
  if (!channel) {
    try {
      channel = new BroadcastChannel(CHANNEL_NAME);
    } catch {
      return null;
    }
  }
  return channel;
}

export function publishBusEvent(evt: SyncBusEvent): void {
  try {
    getChannel()?.postMessage(evt);
  } catch {}
}

export function subscribeBusEvents(handler: (evt: SyncBusEvent) => void): () => void {
  const ch = getChannel();
  const onMsg = (e: MessageEvent<SyncBusEvent>) => {
    if (e.data && typeof e.data.type === 'string') handler(e.data);
  };
  ch?.addEventListener('message', onMsg);
  return () => ch?.removeEventListener('message', onMsg);
}

// ==================== DEFAULT PORTAL CONFIG (6 SUB-APPS PRE-WIRED) ====================
export const SUB_APP_REGISTRY: Record<
  SubAppId,
  { id: SubAppId; label: string; shortLabel: string; href: string; color: string; access: 'all' | 'teacher' }
> = {
  portal: { id: 'portal', label: 'Cổng chính TBS', shortLabel: 'Trang chủ', href: './index.html', color: 'sky', access: 'all' },
  lms: { id: 'lms', label: 'Hệ thống Học tập (LMS & Toán Gốc)', shortLabel: 'Học tập LMS', href: './lms.html', color: 'blue', access: 'all' },
  exam: { id: 'exam', label: 'Phòng Thi & Kiểm Tra (OMR)', shortLabel: 'Phòng Thi', href: './exam.html', color: 'rose', access: 'all' },
  library: { id: 'library', label: 'Kho Học Liệu & Chuyên Đề', shortLabel: 'Học Liệu', href: './library.html', color: 'emerald', access: 'all' },
  arena: { id: 'arena', label: 'Sân Chơi 14 Game & MathForge 3D', shortLabel: 'Sân Chơi 3D', href: './arena.html', color: 'amber', access: 'all' },
  bankq: { id: 'bankq', label: 'BankQ, LaTeX Pro & Studio GV', shortLabel: 'BankQ & LaTeX', href: './bankq.html', color: 'indigo', access: 'teacher' },
  dept: { id: 'dept', label: 'Quản Trị Tổ Toán–Tin & Cloud', shortLabel: 'Tổ Chuyên Môn', href: './dept.html', color: 'cyan', access: 'teacher' },
};

export const DEFAULT_CORE_CARDS: PortalCoreCard[] = [
  {
    id: 'core-lms',
    subAppId: 'lms',
    title: 'Hệ Thống Học Tập Toán (LMS)',
    subtitle: 'Học tập theo chuyên đề GDPT 2018 & Vá gốc 16 kỹ năng',
    description:
      'Lộ trình học tập Toán 6–12 bài bản kèm bài giảng Vá gốc 3 cột, sinh bài tập bậc thang 3 tầng, truy vết lỗ hổng kiến thức, sổ tay lý thuyết & slide tương tác.',
    url: './lms.html',
    icon: 'graduation-cap',
    color: 'blue',
    access: 'all',
    badge: 'Học tập chính',
    visible: true,
  },
  {
    id: 'core-exam',
    subAppId: 'exam',
    title: 'Phòng Thi & Kiểm Tra Trực Tuyến',
    subtitle: 'Cấu trúc đề thi 2025 (4 phần) • Offline HTML • Quét OMR',
    description:
      'Thi thử TN THPT & kiểm tra định kỳ tự chấm CAS tức thì, hỗ trợ chụp ảnh Tự luận, chống gian lận khóa đơn phiên, 4 mẫu phiếu điểm A4, xuất đề Offline và quét phiếu OMR 3×3.',
    url: './exam.html',
    icon: 'file-check-2',
    color: 'rose',
    access: 'all',
    badge: 'Thi & OMR 2025',
    visible: true,
  },
  {
    id: 'core-library',
    subAppId: 'library',
    title: 'Kho Học Liệu & Chuyên Đề Toán',
    subtitle: 'Kho đề, Infographic 6–12, Sổ tay & Trung tâm AI Skills',
    description:
      'Tổng hợp Kho đề Cloud, Thư viện Infographic Toán 6–12 & Studio AI tạo Infographic A4, Kho tài liệu/ảnh, Lý thuyết KNTT, Hướng dẫn trực quan và trọn bộ gói AI Skills.',
    url: './library.html',
    icon: 'book-open',
    color: 'emerald',
    access: 'all',
    badge: 'Tài nguyên mở',
    visible: true,
  },
  {
    id: 'core-arena',
    subAppId: 'arena',
    title: 'Sân Chơi Tri Thức — 14 Gameshow & Live PIN',
    subtitle: '14 Trò Chơi Lớp Học • 98 Bộ Đề 6–12 • Đua Vịt • Live PIN/QR',
    description:
      '14 trò chơi lớp học sôi nổi (Olympia 4 vòng, Kahoot, Kéo Co, Triệu Phú, Vòng Quay, Đua Vịt gọi tên...) hỗ trợ thi đấu trực tuyến qua Mã PIN 6 số & QR Code.',
    url: './arena.html',
    icon: 'trophy',
    color: 'amber',
    access: 'all',
    badge: '14 Gameshow',
    visible: true,
  },
  {
    id: 'core-mathforge3d',
    subAppId: 'arena',
    title: 'Game 3D — Trò Chơi Hóa Học Tập (Thu Thập Mảnh Ghép)',
    subtitle: 'MathForge 3D • Tháp 42 Tầng (Khối 6–12) • Lắp Ráp 7 Siêu Xe 3D',
    description:
      'Giải bài toán chuẩn GDPT 2018 & hạ Boss Tầng để thu thập mảnh ghép Thép – Carbon – Hoàng Kim lắp ráp 7 siêu phẩm 3D, Lò rèn 8 kỹ năng, Bảo tàng 3D & quay Trailer .WebM.',
    url: './arena.html?mode=3d',
    icon: 'box',
    color: 'cyan',
    access: 'all',
    badge: 'Game 3D Mảnh Ghép',
    visible: true,
  },
  {
    id: 'core-bankq',
    subAppId: 'bankq',
    title: 'Ngân Hàng Câu Hỏi (BankQ) & LaTeX Pro',
    subtitle: 'Studio GV • ExTest LaTeX • Typst • CV 7991 • Bảng Trắng',
    description:
      'Ngân hàng hợp nhất (IndexedDB/Cloud/Google Sheets), Xưởng LaTeX CodeMirror 6 + Linter Auto-Fix + Lọc gần trùng + Trộn đa mã Mulberry32, Xuất Word MathML gốc, Math Visual Studio & Bảng trắng vô cực.',
    url: './bankq.html',
    icon: 'database',
    color: 'indigo',
    access: 'teacher',
    badge: 'Chuyên môn GV',
    visible: true,
  },
  {
    id: 'core-dept',
    subAppId: 'dept',
    title: 'Quản Trị Tổ Chuyên Môn Toán – Tin',
    subtitle: 'Tháp Tổ trưởng • PPCT & Giáo án 5512 • TT22 • Cloud Admin',
    description:
      'Cổng điều hành tổ chuyên môn: phân phối chương trình KNTT 6–12, giáo án số CV 5512, lịch kiểm tra CV 7991, quản lý HS/GV & phân quyền, báo cáo phụ huynh Zalo, Bảng Vàng và Quản trị Cloud.',
    url: './dept.html',
    icon: 'briefcase',
    color: 'cyan',
    access: 'teacher',
    badge: 'Nội bộ Tổ',
    visible: true,
  },
];

export const DEFAULT_UTILITIES: PortalUtilityLink[] = [
  {
    id: 'util-geogebra',
    name: 'GeoGebra Graphing & 3D',
    description: 'Vẽ đồ thị hàm số 2D, hình học không gian 3D Oxyz trực quan.',
    url: 'https://www.geogebra.org/calculator',
    category: 'Vẽ đồ thị & Hình học',
    icon: 'compass',
    pinned: true,
    visible: true,
  },
  {
    id: 'util-desmos',
    name: 'Desmos Graphing Calculator',
    description: 'Khảo sát hàm số, thanh trượt tham số m và mô phỏng đồ thị mượt mà.',
    url: 'https://www.desmos.com/calculator',
    category: 'Vẽ đồ thị & Hình học',
    icon: 'bar-chart-3',
    pinned: true,
    visible: true,
  },
  {
    id: 'util-wolfram',
    name: 'WolframAlpha Math',
    description: 'Kiểm chứng đạo hàm, tích phân, phương trình và xác suất thống kê.',
    url: 'https://www.wolframalpha.com/',
    category: 'Tính toán & CAS',
    icon: 'calculator',
    pinned: false,
    visible: true,
  },
  {
    id: 'util-symbolab',
    name: 'Symbolab Giải Toán Từng Bước',
    description: 'Hỗ trợ tra cứu các bước biến đổi đại số, giải tích và ma trận.',
    url: 'https://www.symbolab.com/',
    category: 'Tính toán & CAS',
    icon: 'layers',
    pinned: false,
    visible: true,
  },
  {
    id: 'util-overleaf',
    name: 'Overleaf LaTeX Online',
    description: 'Soạn thảo tài liệu, đề thi Toán chuẩn LaTeX trực tuyến.',
    url: 'https://www.overleaf.com/',
    category: 'Công cụ giảng dạy',
    icon: 'pen-tool',
    pinned: false,
    visible: true,
  },
  {
    id: 'util-katex',
    name: 'Bảng Ký Hiệu KaTeX / LaTeX',
    description: 'Tra cứu nhanh mã công thức Toán học dùng cho web và ngân hàng đề.',
    url: 'https://katex.org/docs/supported.html',
    category: 'Tài liệu & Tra cứu',
    icon: 'book-open',
    pinned: false,
    visible: true,
  },
  {
    id: 'util-typst',
    name: 'Typst Web Compiler',
    description: 'Biên dịch mã đề thi .typ xuất từ Xưởng LaTeX Pro sang PDF tốc độ siêu nhanh.',
    url: 'https://typst.app/',
    category: 'Công cụ giảng dạy',
    icon: 'sparkles',
    pinned: false,
    visible: true,
  },
  {
    id: 'util-gemini',
    name: 'Google AI Studio / Gemini',
    description: 'Chạy bộ Skill AI TBS Exam/Game/Infographic Crafter & MathForge 3D miễn phí.',
    url: 'https://aistudio.google.com/',
    category: 'Công cụ giảng dạy',
    icon: 'globe',
    pinned: true,
    visible: true,
  },
];

export const DEFAULT_TEACHERS: PortalTeacherAccount[] = [
  {
    id: 'tea-1',
    name: 'Cô Nguyễn Minh Anh',
    email: 'gv.toan1@tbs.edu.vn',
    accessCode: 'TBS2026',
    department: 'Tổ Toán – Tin (Khối 12)',
    role: 'lead',
    assignedClasses: ['12A1', '12A2'],
    active: true,
  },
  {
    id: 'tea-2',
    name: 'Thầy Trần Quốc Bảo',
    email: 'gv.toan2@tbs.edu.vn',
    accessCode: 'TBS2026',
    department: 'Tổ Toán – Tin (Khối 10–11)',
    role: 'teacher',
    assignedClasses: ['10A1', '11A1'],
    active: true,
  },
];

export const DEFAULT_PORTAL_STATE: PortalStateConfig = {
  theme: 'sky-light',
  customColor: '#0284c7',
  announcement:
    'Chào mừng các em học sinh và quý thầy cô đến với Hệ sinh thái Giáo dục Toán học TBS v5.0! Tất cả 6 phân hệ học tập, thi trực tuyến, kho học liệu, Game 3D, BankQ–LaTeX và Quản trị tổ chuyên môn đã sẵn sàng liên thông.',
  coreCards: DEFAULT_CORE_CARDS,
  utilities: DEFAULT_UTILITIES,
  teachers: DEFAULT_TEACHERS,
};

export function loadPortalState(): PortalStateConfig {
  try {
    const raw = localStorage.getItem(PORTAL_STATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PortalStateConfig>;
      // Ensure default sub-app URLs are preserved if a card still had an empty URL
      const defaultMap = new Map(DEFAULT_CORE_CARDS.map((c) => [c.id, c]));
      const mergedCards = Array.isArray(parsed.coreCards)
        ? parsed.coreCards.map((c) => {
            const def = defaultMap.get(c.id);
            return {
              ...c,
              url: (c.url || '').trim() || def?.url || '',
              subAppId: c.subAppId || def?.subAppId,
            };
          })
        : structuredClone(DEFAULT_CORE_CARDS);

      // Auto-include dedicated Game 3D (MathForge 3D) card if saved state predates it
      if (!mergedCards.some((c) => c.id === 'core-mathforge3d')) {
        const g3dCard = defaultMap.get('core-mathforge3d');
        if (g3dCard) {
          const arenaIdx = mergedCards.findIndex((c) => c.id === 'core-arena');
          if (arenaIdx >= 0) mergedCards.splice(arenaIdx + 1, 0, structuredClone(g3dCard));
          else mergedCards.push(structuredClone(g3dCard));
        }
      }

      return {
        theme: parsed.theme || DEFAULT_PORTAL_STATE.theme,
        customColor: parsed.customColor || DEFAULT_PORTAL_STATE.customColor,
        announcement: typeof parsed.announcement === 'string' ? parsed.announcement : DEFAULT_PORTAL_STATE.announcement,
        coreCards: mergedCards,
        utilities: Array.isArray(parsed.utilities) ? parsed.utilities : structuredClone(DEFAULT_UTILITIES),
        teachers: Array.isArray(parsed.teachers) ? parsed.teachers : structuredClone(DEFAULT_TEACHERS),
        updatedAt: parsed.updatedAt,
      };
    }

    // One-time migration from legacy index.html state (preserving user customizations while wiring sub-app links)
    const legacy = localStorage.getItem(LEGACY_PORTAL_STATE_KEY);
    if (legacy) {
      const parsed = JSON.parse(legacy) as Partial<PortalStateConfig>;
      const defaultMap = new Map(DEFAULT_CORE_CARDS.map((c) => [c.id, c]));
      const migratedCards = Array.isArray(parsed.coreCards)
        ? parsed.coreCards.map((c) => ({
            ...c,
            url: (c.url || '').trim() || defaultMap.get(c.id)?.url || '',
            subAppId: defaultMap.get(c.id)?.subAppId,
          }))
        : structuredClone(DEFAULT_CORE_CARDS);
      if (!migratedCards.some((c) => c.id === 'core-mathforge3d')) {
        const g3dCard = defaultMap.get('core-mathforge3d');
        if (g3dCard) {
          const arenaIdx = migratedCards.findIndex((c) => c.id === 'core-arena');
          if (arenaIdx >= 0) migratedCards.splice(arenaIdx + 1, 0, structuredClone(g3dCard));
          else migratedCards.push(structuredClone(g3dCard));
        }
      }
      const migrated: PortalStateConfig = {
        theme: parsed.theme || DEFAULT_PORTAL_STATE.theme,
        customColor: parsed.customColor || DEFAULT_PORTAL_STATE.customColor,
        announcement: parsed.announcement || DEFAULT_PORTAL_STATE.announcement,
        coreCards: migratedCards,
        utilities: Array.isArray(parsed.utilities) && parsed.utilities.length > 0 ? parsed.utilities : structuredClone(DEFAULT_UTILITIES),
        teachers: Array.isArray(parsed.teachers) && parsed.teachers.length > 0 ? parsed.teachers : structuredClone(DEFAULT_TEACHERS),
        updatedAt: new Date().toISOString(),
      };
      savePortalState(migrated);
      return migrated;
    }
  } catch {}
  return structuredClone(DEFAULT_PORTAL_STATE);
}

export function savePortalState(next: PortalStateConfig): void {
  try {
    const clean = { ...next, updatedAt: new Date().toISOString() };
    localStorage.setItem(PORTAL_STATE_KEY, JSON.stringify(clean));
    publishBusEvent({ type: 'PORTAL_CONFIG_CHANGED', at: Date.now() });
  } catch {}
}

// ==================== CROSS-APP HANDOFF HELPERS ====================
export function stageExamHandoff(exam: TBSExamPackage): void {
  try {
    localStorage.setItem(HANDOFF_EXAM_KEY, JSON.stringify({ exam, at: Date.now() }));
    publishBusEvent({ type: 'EXAM_HANDOFF', title: exam.meta.title, at: Date.now() });
  } catch {}
}

export function readExamHandoff(): { exam: TBSExamPackage; at: number } | null {
  try {
    const raw = localStorage.getItem(HANDOFF_EXAM_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function stageGameDeckHandoff(questions: TBSQuestion[], title: string): void {
  try {
    localStorage.setItem(HANDOFF_GAME_DECK_KEY, JSON.stringify({ questions, title, at: Date.now() }));
    publishBusEvent({ type: 'GAME_DECK_HANDOFF', title, count: questions.length, at: Date.now() });
  } catch {}
}

export function readGameDeckHandoff(): { questions: TBSQuestion[]; title: string; at: number } | null {
  try {
    const raw = localStorage.getItem(HANDOFF_GAME_DECK_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function stageLatexHandoff(latexSource: string, title?: string): void {
  try {
    localStorage.setItem(HANDOFF_LATEX_KEY, JSON.stringify({ source: latexSource, title: title || '', at: Date.now() }));
  } catch {}
}

export function readLatexHandoff(): { source: string; title: string; at: number } | null {
  try {
    const raw = localStorage.getItem(HANDOFF_LATEX_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function stage3DStageHandoff(payload: { title: string; grade: string; partKey?: string; questions: TBSQuestion[] }): void {
  try {
    localStorage.setItem(HANDOFF_3D_STAGE_KEY, JSON.stringify({ ...payload, at: Date.now() }));
    publishBusEvent({ type: 'GAME_DECK_HANDOFF', title: payload.title, count: payload.questions.length, at: Date.now() });
  } catch {}
}

export function read3DStageHandoff(): { title: string; grade: string; partKey?: string; questions: TBSQuestion[]; at: number } | null {
  try {
    const raw = localStorage.getItem(HANDOFF_3D_STAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function navigateToSubApp(subApp: SubAppId, queryParams?: Record<string, string>, newTab = false): void {
  const entry = SUB_APP_REGISTRY[subApp];
  if (!entry) return;
  const qs = queryParams ? new URLSearchParams(queryParams).toString() : '';
  const url = qs ? `${entry.href}?${qs}` : entry.href;
  if (newTab) {
    window.open(url, '_blank', 'noopener,noreferrer');
  } else {
    window.location.href = url;
  }
}
