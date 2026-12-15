import type { GradeId, MaterialTier, PartKey, RbacRole } from './schema';

export const SCHOOL_INFO = {
  shortName: 'TBS',
  fullName: 'TRƯỜNG TH - THCS - THPT THANH BÌNH',
  foundedYear: 1991,
  coreValues: [
    'Trung Thực',
    'Trách nhiệm',
    'Tôn trọng',
    'Kỷ luật',
    'Tiến bộ mỗi ngày',
  ] as const,
  googleDriveFolderId: '14DXmc_GwgXtBDWeqVdPfNC8L0hHFfK7v',
  googleDriveFolderUrl: 'https://drive.google.com/drive/folders/14DXmc_GwgXtBDWeqVdPfNC8L0hHFfK7v',
  googleSheetId: '1C3XdhL7RGO8JMfF4CVsNret_ZGkvOra6QuAPIDTvfHs',
  googleSheetUrl:
    'https://docs.google.com/spreadsheets/d/1C3XdhL7RGO8JMfF4CVsNret_ZGkvOra6QuAPIDTvfHs/edit?gid=0#gid=0',
  studentListSheetId: '14q_kd8X1zNzNrtuPiZh_2gAv3ItaMGaGceqRYIF3wTA',
  studentListSheetUrl:
    'https://docs.google.com/spreadsheets/d/14q_kd8X1zNzNrtuPiZh_2gAv3ItaMGaGceqRYIF3wTA/edit?gid=0#gid=0',
  questionBankSheetId: '1NH6kjk06qdVdYmoXRHhUB-X1HKxyKD7KvztmlFFqxr4',
  questionBankSheetUrl:
    'https://docs.google.com/spreadsheets/d/1NH6kjk06qdVdYmoXRHhUB-X1HKxyKD7KvztmlFFqxr4/edit?gid=0#gid=0',
};

export interface BankQuestionItem {
  id: string;
  type: 'MC' | 'TF' | 'SA';
  level: 'NB' | 'TH' | 'VD' | 'VDC';
  grade: number;
  subject: string;
  chapter: string;
  topic: string;
  question: string;
  options: [string, string, string, string];
  correctAnswer: string;
  explain: string;
  imageUrl?: string;
}

export interface StudentRosterEntry {
  stt: string;
  id: string;
  fullName: string;
  className: string;
  defaultPassword: string;
  status: string;
  note: string;
  grade: GradeId;
}

export interface SchoolUser {
  id: string;
  username: string;
  passwordHash: string;
  fullName: string;
  role: RbacRole;
  className: string;
  grade?: GradeId;
  studentType?: 'roster' | 'guest';
  studentStatus?: string;
  note?: string;
  createdAt: string;
  lastLoginAt?: string;
}

export type PublicUser = Omit<SchoolUser, 'passwordHash'>;

export interface StudentAchievementRecord {
  id: string;
  userId: string;
  username: string;
  fullName: string;
  className: string;
  grade: GradeId;
  stageId: string;
  idCode: string;
  stageTitle: string;
  partKey: PartKey;
  isBoss: boolean;
  scorePct: number;
  tier: MaterialTier | 'fail';
  xpEarned: number;
  maxCombo: number;
  timestamp: string;
}

export interface StudentProgressSummary {
  userId: string;
  username: string;
  fullName: string;
  className: string;
  grade: GradeId;
  xp: number;
  completedStageIds: string[];
  defeatedBossIds: string[];
  unlockedAssemblies: Partial<Record<GradeId, Partial<Record<PartKey, MaterialTier>>>>;
  totalAttempts: number;
  totalPassed: number;
  avgScorePct: number;
  bestTier: MaterialTier | null;
  lastActiveAt: string;
}

export interface RepositoryItem {
  id: string;
  category: 'exams' | 'images';
  filename: string;
  originalName: string;
  url: string;
  sizeKB: number;
  mimeType: string;
  uploadedBy: string;
  grade?: GradeId;
  note?: string;
  uploadedAt: string;
  driveSynced?: boolean;
  driveFileUrl?: string;
}

export interface CloudSyncConfig {
  googleDriveFolderId: string;
  googleSheetId: string;
  studentListSheetId?: string;
  appsScriptWebAppUrl: string;
  autoSyncOnSubmit: boolean;
  lastSyncedAt?: string;
}

export interface HonorBoardArchiveEntry {
  id: string;
  seasonName: string;
  archivedAt: string;
  archivedBy: string;
  totalStudents: number;
  top3: {
    rank: number;
    fullName: string;
    username: string;
    className: string;
    grade: GradeId;
    xp: number;
    avgScorePct: number;
    bestTier: MaterialTier | null;
  }[];
}

export interface HonorBoardSeason {
  seasonName: string;
  startedAt: string;
  resetHistory: HonorBoardArchiveEntry[];
}

export interface SchoolDatabase {
  version: 1;
  users: SchoolUser[];
  achievements: StudentAchievementRecord[];
  progressByUser: Record<string, StudentProgressSummary>;
  repository: RepositoryItem[];
  syncConfig: CloudSyncConfig;
  honorBoard?: HonorBoardSeason;
}
