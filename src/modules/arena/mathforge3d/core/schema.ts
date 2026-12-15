import { z } from 'zod';

export const GRADE_IDS = [6, 7, 8, 9, 10, 11, 12] as const;
export type GradeId = (typeof GRADE_IDS)[number];

export const PART_KEYS = ['chassis', 'wheels', 'engine', 'body', 'cockpit', 'wing'] as const;
export type PartKey = (typeof PART_KEYS)[number];

export const PART_LABELS: Record<PartKey, string> = {
  chassis: 'Khung gầm Titan',
  wheels: 'Hệ truyền động & Phanh gốm',
  engine: 'Lõi phản ứng Plasma',
  body: 'Thân vỏ Khí động học',
  cockpit: 'Buồng lái AI & Cửa cánh chim',
  wing: 'Cánh gió chủ động & Bộ tăng tốc',
};

export type MaterialTier = 'steel' | 'carbon' | 'gold';

export const TIER_RANK: Record<MaterialTier, number> = {
  steel: 1,
  carbon: 2,
  gold: 3,
};

export const TIER_META: Record<
  MaterialTier,
  { label: string; badge: string; minPct: number; colorClass: string }
> = {
  steel: {
    label: 'Thép (Tiêu chuẩn)',
    badge: 'Thép',
    minPct: 70,
    colorClass: 'text-emerald-300 border-emerald-500/40 bg-emerald-500/15',
  },
  carbon: {
    label: 'Carbon (Hiếm)',
    badge: 'Carbon',
    minPct: 85,
    colorClass: 'text-cyan-300 border-cyan-500/40 bg-cyan-500/15',
  },
  gold: {
    label: 'Hoàng kim Titanium',
    badge: 'Hoàng kim',
    minPct: 95,
    colorClass: 'text-amber-300 border-amber-500/40 bg-amber-500/15',
  },
};

export type ApprovalStatus = 'Draft' | 'In Review' | 'Published';

export type RbacRole = 'admin' | 'lead' | 'teacher' | 'student' | 'parent';

export const RBAC_ROLES: Record<
  RbacRole,
  {
    label: string;
    shortLabel: string;
    description: string;
    canAuthor: boolean;
    canApprove: boolean;
    canManageSystem: boolean;
    canPlayStudent: boolean;
    canViewParentReport: boolean;
  }
> = {
  admin: {
    label: 'Quản trị hệ thống',
    shortLabel: 'Admin',
    description:
      'Toàn quyền cấu hình hạ tầng, kiểm duyệt ngân sách tài sản 3D (.glb ≤ 2,5 MB / ≤ 45k tris), quản trị phân quyền và Audit Log.',
    canAuthor: true,
    canApprove: true,
    canManageSystem: true,
    canPlayStudent: true,
    canViewParentReport: true,
  },
  lead: {
    label: 'Tổ trưởng chuyên môn',
    shortLabel: 'Tổ trưởng',
    description:
      'Duyệt đề 3 cấp (Draft → In Review → Published), ghi chú phản biện, kiểm soát ma trận Công văn 7991 và bản đồ nhiệt toàn tổ Toán.',
    canAuthor: true,
    canApprove: true,
    canManageSystem: false,
    canPlayStudent: true,
    canViewParentReport: true,
  },
  teacher: {
    label: 'Giáo viên bộ môn',
    shortLabel: 'Giáo viên',
    description:
      'Biên soạn ải mới trên Studio CMS (gửi duyệt In Review), xem Staging Preview, giao ải về nhà và theo dõi lỗ hổng kiến thức lớp.',
    canAuthor: true,
    canApprove: false,
    canManageSystem: false,
    canPlayStudent: true,
    canViewParentReport: true,
  },
  student: {
    label: 'Học sinh',
    shortLabel: 'Học sinh',
    description:
      'Chinh phục Cửa ải & Boss Tầng, mở khóa linh kiện 3D theo năng lực thật (70%/85%/95%), tùy biến Xưởng 3D và lưu Bảo tàng 7 khối.',
    canAuthor: false,
    canApprove: false,
    canManageSystem: false,
    canPlayStudent: true,
    canViewParentReport: false,
  },
  parent: {
    label: 'Phụ huynh',
    shortLabel: 'Phụ huynh',
    description:
      'Theo dõi báo cáo tiến độ tuần của con: số ải hoàn thành, tỷ lệ chính xác theo từng chương, cảnh báo kiến thức cần phụ đạo.',
    canAuthor: false,
    canApprove: false,
    canManageSystem: false,
    canPlayStudent: false,
    canViewParentReport: true,
  },
};

export type VehicleModelType =
  | 'rover'
  | 'bike'
  | 'mech'
  | 'yacht'
  | 'gt'
  | 'jet'
  | 'hypercar';

export const PlotPointSchema = z.object({
  x: z.number(),
  y: z.number(),
  label: z.string().optional(),
});

export const PlotSpecSchema = z.object({
  expr: z.string().min(1),
  xMin: z.number().optional(),
  xMax: z.number().optional(),
  yMin: z.number().optional(),
  yMax: z.number().optional(),
  label: z.string().optional(),
  shade: z.tuple([z.number(), z.number()]).optional(),
  asymptotesX: z.array(z.number()).optional(),
  asymptotesY: z.array(z.number()).optional(),
  points: z.array(PlotPointSchema).optional(),
});
export type PlotSpec = z.infer<typeof PlotSpecSchema>;

export const BBTNodeSchema = z.object({
  x: z.string(),
  yp: z.enum(['0', '|', '||']).optional(),
  y: z.string().optional(),
  pos: z.enum(['top', 'mid', 'bot']).optional(),
  yLeft: z.string().optional(),
  posLeft: z.enum(['top', 'mid', 'bot']).optional(),
  yRight: z.string().optional(),
  posRight: z.enum(['top', 'mid', 'bot']).optional(),
});
export type BBTNode = z.infer<typeof BBTNodeSchema>;

export const BBTSpecSchema = z.object({
  title: z.string().optional(),
  nodes: z.array(BBTNodeSchema).min(2),
  intervals: z.array(z.enum(['+', '-'])),
});
export type BBTSpec = z.infer<typeof BBTSpecSchema>;

export const TFStatementSchema = z.object({
  text: z.string().min(1),
  answer: z.boolean(),
});

export const MatchPairSchema = z.object({
  left: z.string().min(1),
  right: z.string().min(1),
});

export const QuestionPhaseSchema = z.enum(['warmup', 'skill', 'finish', 'boss']);
export type QuestionPhase = z.infer<typeof QuestionPhaseSchema>;

export const QuestionSchema = z.object({
  id: z.string().optional(),
  phase: QuestionPhaseSchema.optional(),
  level: z.enum(['N', 'H', 'V', 'C']).optional(),
  type: z.enum(['mcq', 'tf4', 'short', 'match']),
  stem: z.string().min(3),
  plot: PlotSpecSchema.optional(),
  bbt: BBTSpecSchema.optional(),
  svg: z.string().optional(),
  imageUrl: z.string().optional(),
  options: z.array(z.string()).length(4).optional(),
  correct: z.number().int().min(0).max(3).optional(),
  statements: z.array(TFStatementSchema).length(4).optional(),
  pairs: z.array(MatchPairSchema).min(2).max(4).optional(),
  answer: z.string().optional(),
  tolerance: z.number().optional(),
  hint: z.string().min(1),
});
export type Question = z.infer<typeof QuestionSchema>;

export const StageSchema = z.object({
  id: z.string().min(1),
  idCode: z.string().min(4),
  title: z.string().min(3),
  subPartName: z.string().min(2),
  status: z.enum(['Draft', 'In Review', 'Published']).default('Published'),
  reviewNote: z.string().optional(),
  isBoss: z.boolean().optional(),
  timeLimitSec: z.number().int().positive().optional(),
  /** Optional custom music track ID: "auto" | "synth:battle" | "synth:boss" | "file:<filename>" */
  bgmTrack: z.string().optional(),
  questions: z.array(QuestionSchema).min(1),
});
export type Stage = z.infer<typeof StageSchema>;

export interface Floor {
  id: string;
  floorNumber: number;
  name: string;
  chapterCode: string;
  partKey: PartKey;
  assemblyName: string;
  stages: Stage[];
  bossStage: Stage;
}

export interface GradeCurriculum {
  grade: GradeId;
  label: string;
  modelName: string;
  modelType: VehicleModelType;
  accent: string;
  targetFloors: number;
  targetStages: number;
  description: string;
  floors: Floor[];
}

export const TbsStageImportSchema = z.object({
  grade: z.number().int().min(6).max(12),
  partKey: z.enum(PART_KEYS),
  idCode: z.string().min(4),
  title: z.string().min(3),
  subPartName: z.string().min(2).optional(),
  status: z.enum(['Draft', 'In Review', 'Published']).optional(),
  bgmTrack: z.string().optional(),
  questions: z.array(QuestionSchema).min(1),
});
export type TbsStageImport = z.infer<typeof TbsStageImportSchema>;

/**
 * Validate & parse CV 7991 idCode: [Khối 6-12][D/H][Chương 1-12][N/H/V/C][Bài]-[Dạng]
 * Example: 12D1N1-1, 12H5V2-3
 */
export interface ParsedIdCode {
  valid: boolean;
  grade?: number;
  strand?: 'D' | 'H';
  strandLabel?: string;
  chapter?: number;
  level?: 'N' | 'H' | 'V' | 'C';
  levelLabel?: string;
  lesson?: number;
  variant?: number;
}

const LEVEL_LABELS: Record<'N' | 'H' | 'V' | 'C', string> = {
  N: 'Nhận biết',
  H: 'Thông hiểu',
  V: 'Vận dụng',
  C: 'Vận dụng cao',
};

export function parseIdCode(code: string): ParsedIdCode {
  const m = /^(\d{1,2})([DH])(\d{1,2})([NHVC])(\d{1,2})-(\d{1,2})$/.exec(code.trim());
  if (!m) return { valid: false };
  const grade = Number(m[1]);
  if (grade < 6 || grade > 12) return { valid: false };
  const strand = m[2] as 'D' | 'H';
  const level = m[4] as 'N' | 'H' | 'V' | 'C';
  return {
    valid: true,
    grade,
    strand,
    strandLabel: strand === 'D' ? 'Đại số / Giải tích & XS-TK' : 'Hình học & Đo lường',
    chapter: Number(m[3]),
    level,
    levelLabel: LEVEL_LABELS[level],
    lesson: Number(m[5]),
    variant: Number(m[6]),
  };
}

/**
 * Deterministic normalized LaTeX content hash (FNV-1a 32-bit) for duplicate detection
 */
export function hashLatexContent(stem: string): string {
  const normalized = stem
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/[.,;:!?]/g, '');
  let hash = 0x811c9dc5;
  for (let i = 0; i < normalized.length; i++) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `HX-${(hash >>> 0).toString(16).padStart(8, '0').toUpperCase()}`;
}

/** 3D Asset Governance budget per plan */
export const ASSET_3D_BUDGET = {
  maxTriangles: 45_000,
  maxBytes: 2.5 * 1024 * 1024, // 2.5 MB
};

export function evaluate3DAssetBudget(triangles: number, fileBytes: number) {
  const warnings: string[] = [];
  if (triangles > ASSET_3D_BUDGET.maxTriangles) {
    warnings.push(
      `Vượt ngân sách đa giác: ${triangles.toLocaleString('vi-VN')} tris > ${ASSET_3D_BUDGET.maxTriangles.toLocaleString('vi-VN')} tris.`
    );
  }
  if (fileBytes > ASSET_3D_BUDGET.maxBytes) {
    const mb = (fileBytes / (1024 * 1024)).toFixed(2);
    warnings.push(`Vượt dung lượng tải: ${mb} MB > 2.50 MB (cần nén Draco trước khi xuất bản).`);
  }
  return {
    passed: warnings.length === 0,
    warnings,
  };
}
