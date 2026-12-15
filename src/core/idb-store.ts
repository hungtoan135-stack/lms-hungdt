/**
 * =========================================================================
 * UNIFIED INDEXEDDB STORE (Dexie v5 — EduMathTBS_Unified_v5)
 * =========================================================================
 * Same-Origin Offline-First persistence shared across index.html & ALL 6 sub-apps:
 *  - Eliminates 5 MB localStorage ceiling for MY STUDENTS TBS (lmsState)
 *  - Eliminates :3000/:3001 split-brain & Node fs dependency for MathForge 3D
 *  - Actually stores Game Presets in IDB (fixing v4 full-backup omission)
 *  - Stores Unified Question Bank, Exams, Submissions (offline sync queue),
 *    Theory Archives, Whiteboard Tabs, LaTeX Docs/Snapshots/Releases,
 *    Class Rosters, Dept Plans (PPCT/CV5512/CV7991), Repo Items & Audit Flags.
 * =========================================================================
 */

import Dexie, { type Table } from 'dexie';
import type {
  BankQAuditFlag,
  ClassRosterRecord,
  DeptPlanRecord,
  ExamReleaseRecord,
  LatexDocRecord,
  LatexSnapshotRecord,
  RepoItemRecord,
  SubmissionRecord,
  TBSExamPackage,
  TBSQuestion,
  TheoryDoc,
} from './types';

export interface CachedExamRow {
  code: string;
  exam: TBSExamPackage;
  cachedAt: string;
}

export interface WhiteboardSessionRow {
  id: string;
  title: string;
  objectsJson: string;
  gridMode: string;
  boardTheme: string;
  updatedAt: string;
}

export interface GamePresetRow {
  id: string;
  gameId: string;
  name: string;
  configJson: string;
  updatedAt: string;
}

export interface GameResultPlayer {
  name: string;
  score: number;
  correct?: number;
  wrong?: number;
  rank?: number;
}

export interface GameResultRow {
  id?: number;
  gameId: string;
  gameName?: string;
  mode: 'local' | 'online' | 'mathforge3d';
  winner: string;
  players?: GameResultPlayer[];
  scoresJson?: string;
  at: string;
}

export type GameResultEntry = GameResultRow;

export interface KvBlobRow {
  key: string;
  dataJson: string;
  updatedAt: string;
}

export interface MathForgeUserRow {
  userKey: string; // Namespaced per student/user ID!
  displayName?: string;
  cls?: string;
  grade?: string;
  xp?: number;
  completedParts?: number;
  dataJson: string;
  updatedAt: string;
}

class EduMathUnifiedDBv5 extends Dexie {
  questions!: Table<TBSQuestion, string>;
  exams!: Table<CachedExamRow, string>;
  submissions!: Table<SubmissionRecord, string>;
  theoryArchives!: Table<TheoryDoc, string>;
  whiteboardSessions!: Table<WhiteboardSessionRow, string>;
  gamePresets!: Table<GamePresetRow, string>;
  gameResults!: Table<GameResultRow, number>;
  latexDocs!: Table<LatexDocRecord, string>;
  latexSnapshots!: Table<LatexSnapshotRecord, string>;
  examReleases!: Table<ExamReleaseRecord, string>;
  classRosters!: Table<ClassRosterRecord, string>;
  lmsBlobs!: Table<KvBlobRow, string>;
  mathForgeUsers!: Table<MathForgeUserRow, string>;
  deptPlans!: Table<DeptPlanRecord, string>;
  repoItems!: Table<RepoItemRecord, string>;
  auditFlags!: Table<BankQAuditFlag, string>;

  constructor() {
    super('EduMathTBS_Unified_v5');
    this.version(1).stores({
      questions: 'id, nationalId, legacyLatexId, hash, type, grade, level, chapter, skillId, updatedAt',
      exams: 'code, cachedAt',
      submissions: 'id, examCode, studentId, submittedAt, synced, source',
      theoryArchives: 'id, grade, topic, updatedAt',
      whiteboardSessions: 'id, updatedAt',
      gamePresets: 'id, gameId, updatedAt',
      gameResults: '++id, gameId, mode, at',
      latexDocs: 'id, updatedAt',
      latexSnapshots: 'id, docId, createdAt',
      examReleases: 'id, createdAt',
      classRosters: 'id, grade, updatedAt',
      lmsBlobs: 'key, updatedAt',
      mathForgeUsers: 'userKey, updatedAt',
      deptPlans: 'id, kind, grade, status, updatedAt',
      repoItems: 'id, category, grade, createdAt',
      auditFlags: 'id, questionId, status, checkedAt',
    });
  }
}

export const idb = new EduMathUnifiedDBv5();

export async function enqueueOfflineSubmission(sub: SubmissionRecord): Promise<void> {
  await idb.submissions.put({ ...sub, synced: false });
}

export async function getPendingOfflineSubmissions(): Promise<SubmissionRecord[]> {
  return idb.submissions.filter((s) => s.synced === false).toArray();
}

export async function markSubmissionSynced(id: string): Promise<void> {
  await idb.submissions.update(id, { synced: true });
}

export async function saveKvBlob<T>(key: string, data: T): Promise<void> {
  await idb.lmsBlobs.put({
    key,
    dataJson: JSON.stringify(data),
    updatedAt: new Date().toISOString(),
  });
}

export async function loadKvBlob<T>(key: string): Promise<T | null> {
  const row = await idb.lmsBlobs.get(key);
  if (!row) return null;
  try {
    return JSON.parse(row.dataJson) as T;
  } catch {
    return null;
  }
}

export async function exportFullUnifiedBackup(): Promise<Record<string, unknown>> {
  const [
    questions,
    exams,
    submissions,
    theoryArchives,
    whiteboardSessions,
    gamePresets,
    gameResults,
    latexDocs,
    latexSnapshots,
    examReleases,
    classRosters,
    lmsBlobs,
    mathForgeUsers,
    deptPlans,
    repoItems,
    auditFlags,
  ] = await Promise.all([
    idb.questions.toArray(),
    idb.exams.toArray(),
    idb.submissions.toArray(),
    idb.theoryArchives.toArray(),
    idb.whiteboardSessions.toArray(),
    idb.gamePresets.toArray(),
    idb.gameResults.toArray(),
    idb.latexDocs.toArray(),
    idb.latexSnapshots.toArray(),
    idb.examReleases.toArray(),
    idb.classRosters.toArray(),
    idb.lmsBlobs.toArray(),
    idb.mathForgeUsers.toArray(),
    idb.deptPlans.toArray(),
    idb.repoItems.toArray(),
    idb.auditFlags.toArray(),
  ]);

  return {
    schema: 'EDUMATH_TBS_FULL_BACKUP_V5',
    exportedAt: new Date().toISOString(),
    tables: {
      questions,
      exams,
      submissions,
      theoryArchives,
      whiteboardSessions,
      gamePresets,
      gameResults,
      latexDocs,
      latexSnapshots,
      examReleases,
      classRosters,
      lmsBlobs,
      mathForgeUsers,
      deptPlans,
      repoItems,
      auditFlags,
    },
  };
}

export async function restoreFullUnifiedBackup(payload: Record<string, unknown>): Promise<number> {
  const tables = (payload.tables || payload) as Record<string, unknown[]>;
  let restored = 0;
  const putAll = async <T, K>(tbl: Table<T, K>, arr: unknown) => {
    if (Array.isArray(arr) && arr.length > 0) {
      await tbl.bulkPut(arr as T[]);
      restored += arr.length;
    }
  };
  await Promise.all([
    putAll(idb.questions, tables.questions),
    putAll(idb.exams, tables.exams),
    putAll(idb.submissions, tables.submissions),
    putAll(idb.theoryArchives, tables.theoryArchives),
    putAll(idb.whiteboardSessions, tables.whiteboardSessions),
    putAll(idb.gamePresets, tables.gamePresets),
    putAll(idb.gameResults, tables.gameResults),
    putAll(idb.latexDocs, tables.latexDocs),
    putAll(idb.latexSnapshots, tables.latexSnapshots),
    putAll(idb.examReleases, tables.examReleases),
    putAll(idb.classRosters, tables.classRosters),
    putAll(idb.lmsBlobs, tables.lmsBlobs),
    putAll(idb.mathForgeUsers, tables.mathForgeUsers),
    putAll(idb.deptPlans, tables.deptPlans),
    putAll(idb.repoItems, tables.repoItems),
    putAll(idb.auditFlags, tables.auditFlags),
  ]);
  return restored;
}
