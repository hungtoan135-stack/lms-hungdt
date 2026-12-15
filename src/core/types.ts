/**
 * =========================================================================
 * UNIFIED CANONICAL DOMAIN TYPES — EDUMATH TBS UNIFIED v5.0
 * =========================================================================
 * Single canonical schema bridging ALL 6 Sub-Apps of index.html:
 *   1. lms.html     — LMS & Toán Gốc (MY STUDENTS TBS S01–S16 + Theory Studio)
 *   2. exam.html    — Phòng Thi 4 Phần, ExamHub, Offline HTML & OMR Homography 3x3
 *   3. library.html — Kho Học Liệu, Infographic 6–12, Role Guide & AI Skills
 *   4. arena.html   — 14 Classroom Games + Live PIN Arena + MathForge 3D (K6–K12)
 *   5. bankq.html   — BankQ + ExTest LaTeX Pro + Typst + CV 7991 + Whiteboard
 *   6. dept.html    — Quản Trị Tổ Toán–Tin (PPCT, CV 5512, Control Tower, Cloud)
 * =========================================================================
 */

import type { PlotConfig, SolidConfig } from '@math/types';

export type SubAppId = 'portal' | 'lms' | 'exam' | 'library' | 'arena' | 'bankq' | 'dept';

export type QuestionType = 'MC' | 'TF' | 'SA' | 'LA' | 'MATCH';
export type CognitiveLevel = 'Nhận biết' | 'Thông hiểu' | 'Vận dụng' | 'Vận dụng cao';
export type CognitiveCode = 'NB' | 'TH' | 'VD' | 'VDC';
export type ExamMode = 'practice' | 'exam';
export type UserRole = 'guest' | 'student' | 'creator' | 'teacher' | 'lead' | 'superadmin';

export interface TFStatement {
  id: string; // 'a' | 'b' | 'c' | 'd'
  label?: string;
  text: string;
  isTrue: boolean;
  points?: number;
}

export interface MatchPair {
  left: string;
  right: string;
}

export interface TBSQuestion {
  id: string;
  type: QuestionType;
  grade: string; // '6'..'12'
  subject?: string; // 'Toán'
  branch?: 'D' | 'H' | 'X' | 'C' | 'G';
  chapter?: string;
  lesson?: string;
  topic?: string;
  nationalId?: string; // e.g., '[2D1N1-1]' or '12D1N1-1'
  legacyLatexId?: string; // e.g., 'T12C01B01-NB-MC-001'
  skillId?: string; // Optional link to LMS S01..S16 foundational skill
  level: CognitiveLevel;
  reqSkill?: string;
  text: string;
  options?: string[]; // MC: 4 items
  statements?: TFStatement[]; // TF: 4 items
  pairs?: MatchPair[]; // MATCH: 2..4 pairs (MathForge 3D)
  answer?: string; // MC: 'A'..'D' | TF: 'ĐSĐS' | SA: numeric/LaTeX | LA: rubric summary
  correctIndex?: number; // MC: 0..3
  tolerance?: number; // SA numeric tolerance
  points?: number;
  maxScore?: number; // LA/Essay max score
  rubric?: string; // LA/Essay grading rubric
  hints?: string[];
  explanation?: string;
  image?: string;
  plot?: PlotConfig;
  solid?: SolidConfig;
  latexRaw?: string;
  hash?: string; // 64-bit normalized fingerprint for dedupe & vault
  usedCount?: number; // Tracks how many exam releases used this item
  tags?: string[];
  note?: string;
  authorUid?: string;
  authorName?: string;
  source?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ExamMeta {
  code?: string;
  title: string;
  subtitle?: string;
  grade: string;
  subject?: string;
  folder?: string;
  timeLimit: number; // minutes
  examMode: ExamMode;
  password?: string;
  passwordHash?: string; // Stored instead of plaintext in public docs
  requireAccount?: boolean;
  openTime?: string;
  closeTime?: string;
  author?: string;
  answersStripped?: boolean;
  showScoreAfterSubmit?: boolean;
  allowEssayPhoto?: boolean;
  variantCode?: string;
  updatedAt?: string;
}

export interface MatrixRow {
  id: string;
  grade: string;
  chapter: string;
  lesson: string;
  topic: string;
  nb: number;
  th: number;
  vd: number;
  vdc: number;
  p1: number;
  p2: number;
  p3: number;
  p4?: number;
}

export interface TheorySectionExample {
  title?: string;
  question?: string;
  problem?: string;
  solution: string;
}

export interface TheorySection {
  id?: string | number;
  title: string;
  content: string;
  example?: TheorySectionExample | null;
  formulas?: string[];
  methods?: string[];
  traps?: string[];
  examples?: Array<{ title: string; problem: string; solution: string }>;
}

export interface TheoryApplicationItem {
  title: string;
  problem: string;
  solution: string;
}

export interface TheoryPracticeItem {
  id?: string | number;
  level?: CognitiveLevel | string;
  question: string;
  hint?: string;
  answer?: string;
}

export interface TheorySlideItem {
  id?: string | number;
  title: string;
  content: string;
  note?: string;
  steps?: string[];
}

export interface TheoryStyleConfig {
  theme?: 'teal' | 'indigo' | 'emerald' | 'violet' | 'amber';
  fontSize?: 'sm' | 'base' | 'lg' | 'xl';
  align?: 'left' | 'justify' | 'center';
}

export interface TheoryDoc {
  id: string;
  topic: string;
  grade: string;
  lessonCode?: string;
  summary: string;
  sections: TheorySection[];
  formulas?: string[];
  methods?: string;
  traps?: string;
  applications?: TheoryApplicationItem[];
  practice?: TheoryPracticeItem[];
  slides?: TheorySlideItem[];
  style?: TheoryStyleConfig;
  updatedAt?: string;
}

export interface InfographicItem {
  id: string;
  grade: string;
  lessonCode?: string;
  title: string;
  summary?: string;
  imageUrl: string;
  driveUrl?: string;
  updatedAt?: string;
}

export interface TBSExamPackage {
  meta: ExamMeta;
  round1: TBSQuestion[];
  round2: TBSQuestion[];
  round3: TBSQuestion[];
  round4?: TBSQuestion[]; // Part IV Essay (ES / LA)
  matrixData?: MatrixRow[];
  specData?: unknown;
  theory?: TheoryDoc | null;
}

export interface StudentRecord {
  id: string;
  name: string;
  cls: string;
  grade: string;
  passwordHash?: string;
  mustChangePassword?: boolean;
  email?: string;
  phone?: string;
  parentPhone?: string;
  pin?: string;
  active?: boolean;
  updatedAt?: string;
}

export interface GradingBreakdownItem {
  index: number;
  id: string;
  isCorrect: boolean;
  points: number;
  maxPoints?: number;
  userChoice: unknown;
  officialAnswer?: unknown;
  correctCount?: number;
  statements?: Array<{ statementIndex: number; userChoice: boolean | null; isCorrect: boolean }>;
  method?: string;
  skillId?: string;
}

export interface GradingResult {
  totalScore: number;
  score: number;
  scoreR1: number;
  scoreR2: number;
  scoreR3: number;
  scoreR4: number;
  tt22Tier: 'Tốt' | 'Khá' | 'Đạt' | 'Chưa đạt';
  breakdown: {
    round1: GradingBreakdownItem[];
    round2: GradingBreakdownItem[];
    round3: GradingBreakdownItem[];
    round4?: GradingBreakdownItem[];
  };
}

export interface EssaySubmissionItem {
  questionId: string;
  text: string;
  photos: string[]; // Base64 JPEG (resized <=1100px) or Cloudinary URLs
  awardedScore?: number;
  maxScore?: number;
  comment?: string;
  gradedBy?: string;
  gradedAt?: string;
}

export interface SubmissionRecord {
  id: string;
  examCode: string;
  examTitle: string;
  variantCode?: string;
  studentId: string;
  studentName: string;
  studentClass: string;
  grade: string;
  examMode: ExamMode;
  source?: 'online' | 'offline-import' | 'omr-scan' | 'lms';
  attempt: number;
  score: number;
  scoreR1: number;
  scoreR2: number;
  scoreR3: number;
  scoreR4?: number;
  tt22Tier?: 'Tốt' | 'Khá' | 'Đạt' | 'Chưa đạt';
  violations: number;
  startedAt?: string;
  submittedAt: string;
  userChoices: Record<string, unknown>;
  essayItems?: EssaySubmissionItem[];
  breakdown?: GradingResult['breakdown'];
  omrConfidence?: number;
  verifiedAccount?: boolean;
  synced?: boolean;
  syncedToLms?: boolean;
}

export interface PsychometricItemStats {
  questionId: string;
  index: number;
  part: 'MC' | 'TF' | 'SA' | 'LA';
  attempts: number;
  difficultyP: number; // 0..1 (higher = easier)
  discriminationD: number; // -1..1 (Top 27% - Bottom 27%)
  flagged: boolean;
  flagReason?: string;
}

// ==================== PORTAL CONFIG (Synced with index.html) ====================
export interface PortalCoreCard {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  url: string;
  icon: string;
  color: 'blue' | 'indigo' | 'emerald' | 'amber' | 'rose' | 'cyan';
  access: 'all' | 'student' | 'teacher' | 'admin';
  badge: string;
  visible: boolean;
  subAppId?: SubAppId;
}

export interface PortalUtilityLink {
  id: string;
  name: string;
  description: string;
  url: string;
  category: string;
  icon: string;
  pinned: boolean;
  visible: boolean;
}

export interface PortalTeacherAccount {
  id: string;
  name: string;
  email: string;
  phone?: string;
  accessCode: string;
  department: string;
  role?: 'teacher' | 'lead';
  assignedClasses?: string[];
  active: boolean;
}

export interface PortalStateConfig {
  theme: string;
  customColor: string;
  adminPasswordHash?: string;
  announcement: string;
  coreCards: PortalCoreCard[];
  utilities: PortalUtilityLink[];
  teachers: PortalTeacherAccount[];
  updatedAt?: string;
}

// ==================== LATEX IDE, CLASSES & REPO RECORDS ====================
export interface LatexDocRecord {
  id: string;
  name: string;
  source: string;
  createdAt: string;
  updatedAt: string;
}

export interface LatexSnapshotRecord {
  id: string;
  docId: string;
  label: string;
  source: string;
  createdAt: string;
}

export interface ExamReleaseRecord {
  id: string;
  title: string;
  seed: number;
  examCodes: string[];
  questionHashes: string[];
  roomCode?: string;
  createdAt: string;
  notes?: string;
}

export interface ClassRosterRecord {
  id: string;
  name: string;
  grade: string;
  schoolYear: string;
  students: Array<{ sbd: string; name: string; note?: string }>;
  updatedAt: string;
}

export interface RepoItemRecord {
  id: string;
  category: 'exam' | 'image' | 'document';
  name: string;
  grade: string;
  mimeType: string;
  sizeBytes: number;
  dataUrl?: string;
  externalUrl?: string;
  uploader: string;
  note?: string;
  createdAt: string;
}

export interface DeptPlanRecord {
  id: string;
  kind: 'ppct' | 'cv5512' | 'cv7991_schedule';
  grade: string;
  title: string;
  chapter?: string;
  lesson?: string;
  week?: number;
  periods?: number;
  teacherName?: string;
  status: 'planned' | 'in_progress' | 'completed';
  contentJson: string;
  updatedAt: string;
}

export interface BankQAuditFlag {
  id: string;
  questionId: string;
  status: 'pending' | 'applied' | 'dismissed';
  severity: 'high' | 'medium' | 'low';
  topic: string;
  errorType: string;
  issueDetail: string;
  currentAnswer?: string;
  suggestedFix?: string;
  wrongRate?: number;
  reportedBy?: string;
  checkedAt: string;
  resolvedAt?: string;
}

// ==================== CLOUD ENDPOINTS CONFIG ====================
export interface CloudEndpointsConfig {
  version: number;
  activeProfileName: string;
  updatedAt?: string;
  firebase: {
    apiKey: string;
    authDomain: string;
    databaseURL: string;
    projectId: string;
    storageBucket: string;
    messagingSenderId: string;
    appId: string;
  };
  supabase: {
    url: string;
    anonKey: string;
  };
  google: {
    edumathWebAppUrl: string;
    edumathSheetId: string;
    theoryDriveFolderId: string;
    infographicDriveFolderId: string;
    gameSheetId: string;
    gameDriveFolderId: string;
    latexDriveFolderId: string;
    bankqSheetId?: string;
    bankqWebAppUrl?: string;
    bankqToken?: string;
    bankqDriveImagesFolderId?: string;
    lmsSheetId?: string;
    lmsDriveFolderId?: string;
  };
  cloudinary: {
    cloudName: string;
    uploadPreset: string;
  };
  latexApi: {
    baseUrl: string;
    typstCompilerUrl?: string;
    rtdbNode: string;
  };
  sync: {
    primaryDatabase: 'firebase' | 'hybrid' | 'supabase';
    cloudTimeoutMs: number;
  };
}
