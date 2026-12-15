import { cloneInitialCurriculum } from './curriculum';
import type { GradeCurriculum, GradeId, MaterialTier, PartKey, RbacRole } from './schema';

export const STORAGE_KEY = 'mathforge_3d_monorepo_v2';

export interface StageCompletion {
  stageId: string;
  scorePct: number;
  tier: MaterialTier;
  completedAt: string;
}

export interface StageTelemetryStat {
  stageId: string;
  idCode: string;
  title: string;
  grade: GradeId;
  floorId: string;
  attempts: number;
  wrongCount: number;
  correctCount: number;
}

export interface AuditLogEntry {
  id: string;
  time: string;
  system: 'Đầu vào' | 'Biên soạn' | 'Đầu ra' | 'Quản trị' | 'Telemetry';
  actor: RbacRole;
  message: string;
}

export interface GarageCustomization {
  paintColor: string;
  licensePlate: string;
}

export interface MathForgeState {
  version: 2;
  rbacRole: RbacRole;
  studentName: string;
  xp: number;
  energy: number;
  maxEnergy: number;
  curriculum: Record<GradeId, GradeCurriculum>;
  /** stageId -> best completion (Cấp 1: Mảnh ghép lẻ của bài học) */
  completedStages: Record<string, StageCompletion>;
  /** grade -> { partKey: MaterialTier } (Cấp 2: Cụm lớn được hàn sau khi hạ Boss Tầng) */
  unlockedAssemblies: Record<GradeId, Partial<Record<PartKey, MaterialTier>>>;
  /** Unique non-duplicating rewards / skill artifacts unlocked across the school year */
  unlockedArtifacts: string[];
  /** Completed Core & Advanced Skill IDs */
  masteredSkills: string[];
  /** grade -> customization (paint color & student license plate) */
  customization: Record<GradeId, GarageCustomization>;
  telemetry: {
    totalAnswered: number;
    totalCorrect: number;
    byStage: Record<string, StageTelemetryStat>;
  };
  auditLog: AuditLogEntry[];
}

export function createDefaultState(): MathForgeState {
  const defaultCustom: GarageCustomization = {
    paintColor: '#2563eb',
    licensePlate: 'MF-12A1',
  };
  return {
    version: 2,
    rbacRole: 'admin',
    studentName: 'Học sinh 12A1',
    xp: 0,
    energy: 5,
    maxEnergy: 5,
    curriculum: cloneInitialCurriculum(),
    completedStages: {},
    unlockedAssemblies: {
      6: {},
      7: {},
      8: {},
      9: {},
      10: {},
      11: {},
      12: {},
    },
    unlockedArtifacts: [],
    masteredSkills: [],
    customization: {
      6: { paintColor: '#f59e0b', licensePlate: 'MF-06A1' },
      7: { paintColor: '#10b981', licensePlate: 'MF-07A1' },
      8: { paintColor: '#8b5cf6', licensePlate: 'MF-08A1' },
      9: { paintColor: '#06b6d4', licensePlate: 'MF-09A1' },
      10: { paintColor: '#ef4444', licensePlate: 'MF-10A1' },
      11: { paintColor: '#0ea5e9', licensePlate: 'MF-11A1' },
      12: { ...defaultCustom },
    },
    telemetry: {
      totalAnswered: 0,
      totalCorrect: 0,
      byStage: {},
    },
    auditLog: [
      {
        id: 'init-1',
        time: 'Khởi tạo',
        system: 'Đầu vào',
        actor: 'admin',
        message: 'Nạp trọn bộ MVP Khối 12 (6 Tầng · 30 Cửa ải · 6 Boss Tầng) & 7 siêu phẩm 3D chuẩn GDPT 2018.',
      },
      {
        id: 'init-2',
        time: 'Khởi tạo',
        system: 'Quản trị',
        actor: 'admin',
        message: 'Kích hoạt kiểm chuẩn idCode CV 7991, thang điểm BGD 2025, RBAC 5 vai trò & Telemetry > 65%.',
      },
    ],
  };
}

export function loadPersistedState(): MathForgeState {
  const fallback = createDefaultState();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<MathForgeState>;
    if (parsed.version !== 2) return fallback;
    return {
      ...fallback,
      ...parsed,
      curriculum: parsed.curriculum ?? fallback.curriculum,
      unlockedAssemblies: {
        ...fallback.unlockedAssemblies,
        ...(parsed.unlockedAssemblies ?? {}),
      },
      unlockedArtifacts: Array.isArray(parsed.unlockedArtifacts)
        ? Array.from(new Set(parsed.unlockedArtifacts))
        : [],
      masteredSkills: Array.isArray(parsed.masteredSkills)
        ? Array.from(new Set(parsed.masteredSkills))
        : [],
      customization: {
        ...fallback.customization,
        ...(parsed.customization ?? {}),
      },
      telemetry: {
        ...fallback.telemetry,
        ...(parsed.telemetry ?? {}),
      },
      auditLog: Array.isArray(parsed.auditLog) ? parsed.auditLog : fallback.auditLog,
    };
  } catch {
    return fallback;
  }
}

export function persistState(state: MathForgeState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota/sandbox errors
  }
}

export function createAuditEntry(
  system: AuditLogEntry['system'],
  actor: RbacRole,
  message: string
): AuditLogEntry {
  const now = new Date();
  return {
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    time: now.toTimeString().slice(0, 8),
    system,
    actor,
    message,
  };
}

/**
 * Compute telemetry alerts where error rate > 65% (per plan specification)
 */
export interface TelemetryAlert {
  stat: StageTelemetryStat;
  errorRatePct: number;
  flagged: boolean;
}

export function computeTelemetryAlerts(byStage: Record<string, StageTelemetryStat>): TelemetryAlert[] {
  return Object.values(byStage)
    .filter((s) => s.attempts > 0)
    .map((stat) => {
      const total = stat.wrongCount + stat.correctCount;
      const errorRatePct = total > 0 ? Math.round((stat.wrongCount / total) * 100) : 0;
      return {
        stat,
        errorRatePct,
        flagged: errorRatePct >= 65,
      };
    })
    .sort((a, b) => b.errorRatePct - a.errorRatePct);
}
