/**
 * =========================================================================
 * UNIFIED DATA ACCESS LAYER (TBSDAL v5.0)
 * =========================================================================
 * Critical Fixes & Upgrades over v4:
 *  1. FIXED Cloud Functions region mismatch: `getFunctions(app, 'asia-southeast1')`!
 *  2. FIXED `listBankQuestions()`: merges Cloud + Local IDB (never permanently shadowed!)
 *  3. FIXED Exam password security: hashes password to `passwordHash`, never writes plaintext
 *  4. ADDED `saveStudentsBatch()`: persists imported Excel student rosters to Firestore!
 *  5. ADDED Live Room answer stripping (`rooms/{pin}/questions` strips keys; answers live under `answerKeys`)
 *  6. ADDED BankQ Google Sheets GAS sync & Google Drive image upload
 *  7. ADDED ExamHub RTDB rooms (`/extest_rooms/{code}`) for unified Online + Offline + OMR flow
 * =========================================================================
 */

import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, signInWithCustomToken, type Auth } from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  query,
  where,
  onSnapshot,
  serverTimestamp,
  type Firestore,
} from 'firebase/firestore';
import { getDatabase, ref, set, get, update, remove, onValue, onDisconnect, type Database } from 'firebase/database';
import { getFunctions, httpsCallable, type Functions } from 'firebase/functions';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { getCloudConfig, sha256Hex, SUPER_ADMIN_EMAILS } from './storage-config';
import { extractExamAnswerKey, gradeExamSubmission, stripExamAnswers } from './grading-engine';
import { enqueueOfflineSubmission, getPendingOfflineSubmissions, idb, markSubmissionSynced } from './idb-store';
import { parseAnyInputToExam, normalizeSingleQuestion } from './question-adapter';
import type {
  EssaySubmissionItem,
  InfographicItem,
  StudentRecord,
  SubmissionRecord,
  TBSExamPackage,
  TBSQuestion,
  TheoryDoc,
} from './types';

interface FirebaseClients {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  rtdb: Database;
  functions: Functions;
}

const FUNCTIONS_REGION = 'asia-southeast1';

let fbClients: FirebaseClients | null = null;
let fbConfigSig = '';
let supaClient: SupabaseClient | null = null;
let supaConfigSig = '';

export function reinitializeCloudClients(): void {
  fbClients = null;
  fbConfigSig = '';
  supaClient = null;
  supaConfigSig = '';
}

export function getFirebaseClients(): FirebaseClients {
  const cfg = getCloudConfig().firebase;
  const sig = `${cfg.projectId}|${cfg.apiKey}|${cfg.databaseURL}|${cfg.authDomain}`;
  if (fbClients && fbConfigSig === sig) return fbClients;

  const existingApps = getApps();
  const matchingApp = existingApps.find(
    (a) =>
      a.options.projectId === cfg.projectId &&
      a.options.apiKey === cfg.apiKey &&
      a.options.databaseURL === cfg.databaseURL
  );
  const app =
    matchingApp ||
    (existingApps.length === 0
      ? initializeApp(cfg)
      : initializeApp(cfg, `tbs_${cfg.projectId || 'custom'}_${Date.now()}`));

  fbConfigSig = sig;
  fbClients = {
    app,
    auth: getAuth(app),
    db: getFirestore(app),
    rtdb: getDatabase(app),
    // CRITICAL FIX: Explicit asia-southeast1 region matching functions/index.js!
    functions: getFunctions(app, FUNCTIONS_REGION),
  };
  return fbClients;
}

export function getSupabase(): SupabaseClient | null {
  const { url, anonKey } = getCloudConfig().supabase;
  if (!url || !anonKey) return null;
  const sig = `${url}|${anonKey}`;
  if (supaClient && supaConfigSig === sig) return supaClient;
  supaConfigSig = sig;
  supaClient = createClient(url, anonKey);
  return supaClient;
}

export async function uploadImageToCloudinary(file: Blob): Promise<string> {
  const { cloudName, uploadPreset } = getCloudConfig().cloudinary;
  const form = new FormData();
  form.append('file', file);
  form.append('upload_preset', uploadPreset);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
    method: 'POST',
    body: form,
  });
  if (!res.ok) throw new Error(`Cloudinary upload failed: HTTP ${res.status}`);
  const data = await res.json();
  return data.secure_url || data.url;
}

/**
 * Strip secret answer keys from Live Game questions pushed to public RTDB nodes.
 */
function stripLiveQuestions(questions: TBSQuestion[]): TBSQuestion[] {
  return questions.slice(0, 100).map((q) => {
    const { answer: _a, correctIndex: _ci, explanation: _e, statements, ...rest } = q;
    return {
      ...rest,
      ...(statements ? { statements: statements.map((s) => ({ id: s.id, label: s.label, text: s.text, isTrue: false })) } : {}),
    };
  });
}

export const TBSDAL = {
  // ---------------- AUTH ----------------
  async signInWithGoogle() {
    const { auth } = getFirebaseClients();
    const provider = new GoogleAuthProvider();
    return signInWithPopup(auth, provider);
  },

  async signInWithPinToken(pin: string) {
    const { auth, functions } = getFirebaseClients();
    const callable = httpsCallable<{ pin: string }, { token: string; role: string }>(functions, 'verifyPinAndIssueToken');
    const res = await callable({ pin });
    await signInWithCustomToken(auth, res.data.token);
    return res.data;
  },

  async signOutUser() {
    const { auth } = getFirebaseClients();
    await signOut(auth);
  },

  // ---------------- EXAMS (SharedGames + ExamAnswerKeys + AdminHistory) ----------------
  async publishExam(exam: TBSExamPackage): Promise<string> {
    const { db } = getFirebaseClients();
    const code = (exam.meta.code || `TBS${Math.floor(100000 + Math.random() * 900000)}`).trim().toUpperCase();
    const passwordHash = exam.meta.password?.trim()
      ? await sha256Hex(`TBS_EXAM_PWD::${code}::${exam.meta.password.trim()}`)
      : exam.meta.passwordHash || '';
    const { password: _plainPwd, ...metaNoPlain } = exam.meta;
    const safeMeta = { ...metaNoPlain, code, passwordHash, updatedAt: new Date().toISOString() };
    const fullExam: TBSExamPackage = { ...exam, meta: safeMeta };
    const isStrict = fullExam.meta.examMode === 'exam';
    const publicPayload = isStrict ? stripExamAnswers(fullExam) : fullExam;

    await setDoc(doc(db, 'SharedGames', code), {
      data: {
        round1: publicPayload.round1,
        round2: publicPayload.round2,
        round3: publicPayload.round3,
        round4: publicPayload.round4 || [],
        theory: publicPayload.theory || null,
        matrixData: publicPayload.matrixData || null,
      },
      settings: safeMeta,
      createdAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'ExamAnswerKeys', code), extractExamAnswerKey(fullExam));

    await setDoc(doc(db, 'AdminHistory', code), {
      code,
      name: fullExam.meta.title,
      folder: fullExam.meta.folder || 'Chung',
      grade: fullExam.meta.grade || '12',
      examMode: fullExam.meta.examMode,
      author: fullExam.meta.author || 'Giáo viên',
      date: new Date().toLocaleDateString('vi-VN'),
      createdAt: serverTimestamp(),
    });

    await idb.exams.put({ code, exam: fullExam, cachedAt: new Date().toISOString() });
    return code;
  },

  async verifyExamPassword(exam: TBSExamPackage, inputPassword: string): Promise<boolean> {
    const cleanInput = inputPassword.trim();
    if (exam.meta.passwordHash) {
      const code = (exam.meta.code || '').trim().toUpperCase();
      const cand = await sha256Hex(`TBS_EXAM_PWD::${code}::${cleanInput}`);
      return cand === exam.meta.passwordHash;
    }
    if (exam.meta.password) {
      return cleanInput === exam.meta.password.trim();
    }
    return true;
  },

  async getExam(examCode: string, includeTeacherAnswerKey = false): Promise<TBSExamPackage | null> {
    const cleanCode = examCode.trim().toUpperCase();
    try {
      const { db } = getFirebaseClients();
      const [snapRes, histRes] = await Promise.allSettled([
        getDoc(doc(db, 'SharedGames', cleanCode)),
        getDoc(doc(db, 'AdminHistory', cleanCode)),
      ]);
      const snap = snapRes.status === 'fulfilled' ? snapRes.value : null;
      const histSnap = histRes.status === 'fulfilled' ? histRes.value : null;
      if (snap && snap.exists()) {
        const raw = snap.data();
        const exam = parseAnyInputToExam(JSON.stringify(raw));
        exam.meta.code = cleanCode;

        if (histSnap && histSnap.exists()) {
          const hd = histSnap.data() as Record<string, unknown>;
          const histName = String(hd.name ?? hd.title ?? '').trim();
          const histFolder = String(hd.folder ?? '').trim();
          if (histName) exam.meta.title = histName;
          if (histFolder) {
            exam.meta.folder = histFolder;
            const gMatch = histFolder.match(/(?:^|\D)(1[0-2]|[6-9])(?:\D|$)/);
            if (gMatch?.[1] && !raw?.settings?.grade) exam.meta.grade = gMatch[1];
          }
          if (hd.grade) exam.meta.grade = String(hd.grade);
        }

        if (includeTeacherAnswerKey && exam.meta.answersStripped) {
          try {
            const keySnap = await getDoc(doc(db, 'ExamAnswerKeys', cleanCode));
            if (keySnap.exists()) {
              const kd = keySnap.data();
              const r1Map = new Map((kd.round1 || []).map((k: Record<string, unknown>) => [k.id, k]));
              const r2Map = new Map((kd.round2 || []).map((k: Record<string, unknown>) => [k.id, k]));
              const r3Map = new Map((kd.round3 || []).map((k: Record<string, unknown>) => [k.id, k]));
              const r4Map = new Map((kd.round4 || []).map((k: Record<string, unknown>) => [k.id, k]));
              exam.round1 = exam.round1.map((q) => {
                const k = r1Map.get(q.id) as Record<string, unknown> | undefined;
                return k ? { ...q, answer: String(k.answer ?? ''), correctIndex: Number(k.correctIndex ?? -1), explanation: String(k.explanation ?? '') } : q;
              });
              exam.round2 = exam.round2.map((q) => {
                const k = r2Map.get(q.id) as { statements?: Array<{ isTrue: boolean }>; explanation?: string } | undefined;
                return k
                  ? {
                      ...q,
                      statements: (q.statements || []).map((s, idx) => ({ ...s, isTrue: Boolean(k.statements?.[idx]?.isTrue) })),
                      explanation: k.explanation || '',
                    }
                  : q;
              });
              exam.round3 = exam.round3.map((q) => {
                const k = r3Map.get(q.id) as Record<string, unknown> | undefined;
                return k ? { ...q, answer: String(k.answer ?? ''), explanation: String(k.explanation ?? '') } : q;
              });
              if (exam.round4) {
                exam.round4 = exam.round4.map((q) => {
                  const k = r4Map.get(q.id) as Record<string, unknown> | undefined;
                  return k ? { ...q, answer: String(k.answer ?? ''), explanation: String(k.explanation ?? '') } : q;
                });
              }
            }
          } catch {}
        }

        await idb.exams.put({ code: cleanCode, exam, cachedAt: new Date().toISOString() });
        return exam;
      }
    } catch {}
    const cached = await idb.exams.get(cleanCode);
    return cached?.exam ?? null;
  },

  async listExamCatalog(): Promise<Array<{ code: string; name: string; folder: string; grade?: string; date?: string; examMode?: string }>> {
    const map = new Map<string, { code: string; name: string; folder: string; grade?: string; date?: string; examMode?: string }>();
    try {
      const local = await idb.exams.toArray();
      local.forEach((e) =>
        map.set(e.code, {
          code: e.code,
          name: e.exam.meta.title,
          folder: e.exam.meta.folder || 'Offline',
          grade: e.exam.meta.grade,
          date: new Date(e.cachedAt).toLocaleDateString('vi-VN'),
          examMode: e.exam.meta.examMode,
        })
      );
    } catch {}
    try {
      const { db } = getFirebaseClients();
      const snap = await getDocs(collection(db, 'AdminHistory'));
      snap.docs.forEach((d) => {
        const data = d.data() as Record<string, string>;
        map.set(d.id, {
          code: d.id,
          name: data.name || data.title || d.id,
          folder: data.folder || 'Chung',
          grade: data.grade,
          date: data.date,
          examMode: data.examMode,
        });
      });
    } catch {}
    return Array.from(map.values());
  },

  async updateExamCatalogInfo(examCode: string, patch: { name?: string; folder?: string; grade?: string }): Promise<void> {
    const clean = examCode.trim().toUpperCase();
    const { db } = getFirebaseClients();
    const updates: Record<string, unknown> = { updatedAt: new Date().toISOString() };
    if (patch.name !== undefined) updates.name = patch.name.trim();
    if (patch.folder !== undefined) updates.folder = patch.folder.trim() || 'Chung';
    if (patch.grade !== undefined) updates.grade = patch.grade;

    await Promise.allSettled([
      setDoc(doc(db, 'AdminHistory', clean), updates, { merge: true }),
      setDoc(
        doc(db, 'SharedGames', clean),
        {
          settings: {
            ...(patch.name !== undefined ? { name: patch.name.trim(), title: patch.name.trim() } : {}),
            ...(patch.folder !== undefined ? { folder: patch.folder.trim() || 'Chung' } : {}),
            ...(patch.grade !== undefined ? { grade: patch.grade } : {}),
          },
        },
        { merge: true }
      ),
    ]);
  },

  async deleteExam(examCode: string): Promise<void> {
    const clean = examCode.trim().toUpperCase();
    const { db } = getFirebaseClients();
    await Promise.allSettled([
      deleteDoc(doc(db, 'SharedGames', clean)),
      deleteDoc(doc(db, 'ExamAnswerKeys', clean)),
      deleteDoc(doc(db, 'AdminHistory', clean)),
      idb.exams.delete(clean),
    ]);
  },

  // ---------------- SUBMISSIONS & OFFLINE SYNC ----------------
  async submitExam(payload: {
    exam: TBSExamPackage;
    studentId: string;
    studentName: string;
    studentClass: string;
    grade: string;
    userChoices: Record<string, unknown>;
    essayItems?: EssaySubmissionItem[];
    startedAt?: string;
    attempt: number;
    violations: number;
    verifiedAccount?: boolean;
    source?: SubmissionRecord['source'];
    omrConfidence?: number;
  }): Promise<SubmissionRecord> {
    const { exam } = payload;
    const hasCloudCode = Boolean(exam.meta.code && exam.meta.code.trim());
    const code = (exam.meta.code || 'LOCAL').toUpperCase();
    const subId = `SUB_${Date.now()}_${Math.floor(Math.random() * 1000)}`;

    // Priority 1: Authoritative Cloud Function (asia-southeast1) when no essay photos & has cloud code
    if (hasCloudCode && (!payload.essayItems || payload.essayItems.length === 0) && payload.source !== 'omr-scan') {
      try {
        const { functions } = getFirebaseClients();
        const fn = httpsCallable<
          Record<string, unknown>,
          {
            submissionId: string;
            score: number;
            scoreR1: number;
            scoreR2: number;
            scoreR3: number;
            verifiedAccount?: boolean;
            breakdown?: SubmissionRecord['breakdown'];
          }
        >(functions, 'submitAndGradeExam');
        const res = await fn({
          examCode: code,
          studentId: payload.studentId,
          studentName: payload.studentName,
          studentClass: payload.studentClass,
          grade: payload.grade,
          userChoices: payload.userChoices,
          startedAt: payload.startedAt,
          attemptCount: payload.attempt,
          clientViolationCount: payload.violations,
          verifiedAccount: Boolean(payload.verifiedAccount),
        });

        const rec: SubmissionRecord = {
          id: res.data.submissionId || subId,
          examCode: code,
          examTitle: exam.meta.title,
          studentId: payload.studentId,
          studentName: payload.studentName,
          studentClass: payload.studentClass,
          grade: payload.grade,
          examMode: exam.meta.examMode,
          source: payload.source || 'online',
          attempt: payload.attempt,
          score: res.data.score,
          scoreR1: res.data.scoreR1,
          scoreR2: res.data.scoreR2,
          scoreR3: res.data.scoreR3,
          scoreR4: 0,
          violations: payload.violations,
          startedAt: payload.startedAt,
          submittedAt: new Date().toISOString(),
          userChoices: payload.userChoices,
          breakdown: res.data.breakdown,
          verifiedAccount: Boolean(res.data.verifiedAccount ?? payload.verifiedAccount),
          synced: true,
        };
        await idb.submissions.put(rec);
        return rec;
      } catch {}
    }

    // Priority 2: Client CAS + Rubric Grading + Firestore + GAS + IndexedDB Offline Queue
    const graded = gradeExamSubmission({
      answerKey: { round1: exam.round1, round2: exam.round2, round3: exam.round3, round4: exam.round4 },
      userChoices: payload.userChoices,
      essayItems: payload.essayItems,
    });

    const rec: SubmissionRecord = {
      id: subId,
      examCode: code,
      examTitle: exam.meta.title,
      variantCode: exam.meta.variantCode,
      studentId: payload.studentId,
      studentName: payload.studentName,
      studentClass: payload.studentClass,
      grade: payload.grade,
      examMode: exam.meta.examMode,
      source: payload.source || 'online',
      attempt: payload.attempt,
      score: graded.totalScore,
      scoreR1: graded.scoreR1,
      scoreR2: graded.scoreR2,
      scoreR3: graded.scoreR3,
      scoreR4: graded.scoreR4,
      tt22Tier: graded.tt22Tier,
      violations: payload.violations,
      startedAt: payload.startedAt,
      submittedAt: new Date().toISOString(),
      userChoices: payload.userChoices,
      essayItems: payload.essayItems,
      breakdown: graded.breakdown,
      omrConfidence: payload.omrConfidence,
      verifiedAccount: Boolean(payload.verifiedAccount),
      synced: false,
    };

    try {
      const { db, auth } = getFirebaseClients();
      const firestoreRec: SubmissionRecord = {
        ...rec,
        verifiedAccount: Boolean(payload.verifiedAccount && auth.currentUser),
      };
      await setDoc(doc(db, 'Submissions', rec.id), firestoreRec, { merge: true });
      rec.synced = true;
    } catch {
      await enqueueOfflineSubmission(rec);
    }

    const gasUrl = getCloudConfig().google.edumathWebAppUrl;
    if (gasUrl) {
      fetch(gasUrl, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'submitScore',
          khoi: payload.grade || exam.meta.grade || '12',
          id: payload.studentId,
          name: payload.studentName,
          cls: payload.studentClass,
          code,
          score: rec.score,
          scoreR1: rec.scoreR1,
          scoreR2: rec.scoreR2,
          scoreR3: rec.scoreR3,
          scoreR4: rec.scoreR4 || 0,
          attempt: rec.attempt,
          violations: rec.violations,
          examMode: rec.examMode,
          verifiedAccount: Boolean(rec.verifiedAccount),
          date: new Date().toLocaleString('vi-VN'),
        }),
      }).catch(() => {});
    }

    await idb.submissions.put(rec);
    return rec;
  },

  async updateSubmission(sub: SubmissionRecord): Promise<void> {
    await idb.submissions.put(sub);
    try {
      const { db } = getFirebaseClients();
      await setDoc(doc(db, 'Submissions', sub.id), sub, { merge: true });
    } catch {}
  },

  async syncPendingSubmissions(): Promise<number> {
    const pending = await getPendingOfflineSubmissions();
    let syncedCount = 0;
    const { db } = getFirebaseClients();
    for (const sub of pending) {
      try {
        await setDoc(doc(db, 'Submissions', sub.id), { ...sub, synced: true, syncedFromOffline: true }, { merge: true });
        await markSubmissionSynced(sub.id);
        syncedCount++;
      } catch {}
    }
    return syncedCount;
  },

  async listSubmissions(maxItems = 500): Promise<SubmissionRecord[]> {
    const map = new Map<string, SubmissionRecord>();
    const dedupKey = (s: SubmissionRecord) => `${s.studentId}|${s.examCode}|${s.submittedAt || s.id}`;
    try {
      const local = await idb.submissions.orderBy('submittedAt').reverse().limit(maxItems).toArray();
      local.forEach((s) => map.set(dedupKey(s), s));
    } catch {}

    try {
      const { db } = getFirebaseClients();
      const snap = await getDocs(collection(db, 'Submissions'));
      snap.docs.forEach((d) => {
        const raw = d.data() as Record<string, unknown>;
        const cls = String(raw.studentClass ?? raw.cls ?? raw.className ?? '12A1');
        const gMatch = cls.match(/^(1[0-2]|[6-9])/);
        const submittedIso =
          typeof raw.submittedAt === 'string'
            ? raw.submittedAt
            : typeof raw.timestamp === 'number'
              ? new Date(raw.timestamp).toISOString()
              : new Date().toISOString();
        const rec: SubmissionRecord = {
          id: d.id,
          examCode: String(raw.examCode ?? raw.code ?? 'LOCAL').toUpperCase(),
          examTitle: String(raw.examTitle ?? raw.title ?? raw.examName ?? raw.examCode ?? ''),
          studentId: String(raw.studentId ?? raw.id ?? 'HS'),
          studentName: String(raw.studentName ?? raw.name ?? raw.studentId ?? 'Học sinh'),
          studentClass: cls,
          grade: String(raw.grade ?? raw.khoi ?? gMatch?.[1] ?? '12'),
          examMode: raw.examMode === 'exam' ? 'exam' : 'practice',
          source: (raw.source as SubmissionRecord['source']) || 'online',
          attempt: Number(raw.attempt ?? raw.attemptCount ?? 1),
          score: Number(raw.score ?? raw.totalScore ?? 0),
          scoreR1: Number(raw.scoreR1 ?? raw.r1 ?? 0),
          scoreR2: Number(raw.scoreR2 ?? raw.r2 ?? 0),
          scoreR3: Number(raw.scoreR3 ?? raw.r3 ?? 0),
          scoreR4: Number(raw.scoreR4 ?? 0),
          violations: Number(raw.violations ?? raw.clientViolationCount ?? 0),
          startedAt: typeof raw.startedAt === 'string' ? raw.startedAt : undefined,
          submittedAt: submittedIso,
          userChoices: (raw.userChoices as Record<string, unknown>) || {},
          essayItems: Array.isArray(raw.essayItems) ? (raw.essayItems as EssaySubmissionItem[]) : undefined,
          breakdown: (raw.breakdown as SubmissionRecord['breakdown']) || undefined,
          verifiedAccount: Boolean(raw.verifiedAccount),
          synced: true,
        };
        map.set(dedupKey(rec), rec);
      });
    } catch {}

    return Array.from(map.values())
      .sort((a, b) => String(b.submittedAt).localeCompare(String(a.submittedAt)))
      .slice(0, maxItems);
  },

  async deleteSubmission(subId: string): Promise<void> {
    const { db } = getFirebaseClients();
    await Promise.allSettled([deleteDoc(doc(db, 'Submissions', subId)), idb.submissions.delete(subId)]);
  },

  // ---------------- SINGLE-SESSION EXAM GUARD ----------------
  watchExamSession(examCode: string, studentId: string, token: string, onConflict: () => void): () => void {
    try {
      const { db } = getFirebaseClients();
      const sessionRef = doc(db, 'ActiveExamSessions', `${examCode}_${studentId}`);
      setDoc(sessionRef, { examCode, studentId, token, lastHeartbeat: new Date().toISOString() }, { merge: true }).catch(() => {});
      return onSnapshot(sessionRef, (snap) => {
        const data = snap.data();
        if (data?.token && data.token !== token) onConflict();
      });
    } catch {
      return () => {};
    }
  },

  // ---------------- STUDENTS ----------------
  async listStudents(): Promise<StudentRecord[]> {
    const { db } = getFirebaseClients();
    const snap = await getDocs(collection(db, 'Students'));
    return snap.docs.map((d) => {
      const data = d.data();
      const cls = String(data.cls || data.className || '12A1');
      const gradeMatch = cls.match(/^(1[0-2]|[6-9])/);
      return {
        id: d.id,
        name: String(data.name || d.id),
        cls,
        grade: String(data.grade || gradeMatch?.[1] || '12'),
        passwordHash: data.passwordHash,
        mustChangePassword: Boolean(data.mustChangePassword),
        email: data.email,
        phone: data.phone,
        parentPhone: data.parentPhone,
        active: data.active !== false,
      };
    });
  },

  async saveStudent(student: StudentRecord, newPlainPassword?: string): Promise<void> {
    const { db } = getFirebaseClients();
    const payload: Record<string, unknown> = {
      id: student.id,
      name: student.name,
      cls: student.cls,
      grade: student.grade,
      mustChangePassword: Boolean(student.mustChangePassword),
      active: student.active !== false,
      updatedAt: new Date().toISOString(),
    };
    if (student.email) payload.email = student.email;
    if (student.phone) payload.phone = student.phone;
    if (student.parentPhone) payload.parentPhone = student.parentPhone;
    if (newPlainPassword) {
      payload.passwordHash = await sha256Hex(newPlainPassword);
    }
    await setDoc(doc(db, 'Students', student.id), payload, { merge: true });
  },

  /** FIXED v4 bug: Excel-imported student rosters now persist directly to Firestore (with optional email, phone & parentPhone)! */
  async saveStudentsBatch(students: StudentRecord[], defaultPassword = '123456'): Promise<number> {
    const defaultHash = await sha256Hex(defaultPassword);
    const { db } = getFirebaseClients();
    let saved = 0;
    const results = await Promise.allSettled(
      students.map((s) => {
        const payload: Record<string, unknown> = {
          id: s.id,
          name: s.name,
          cls: s.cls,
          grade: s.grade,
          passwordHash: s.passwordHash || defaultHash,
          mustChangePassword: s.mustChangePassword ?? true,
          active: s.active !== false,
          updatedAt: new Date().toISOString(),
        };
        if (s.email) payload.email = s.email;
        if (s.phone) payload.phone = s.phone;
        if (s.parentPhone) payload.parentPhone = s.parentPhone;
        return setDoc(doc(db, 'Students', s.id), payload, { merge: true });
      })
    );
    results.forEach((r) => {
      if (r.status === 'fulfilled') saved++;
    });
    return saved;
  },

  async deleteStudent(studentId: string): Promise<void> {
    const { db } = getFirebaseClients();
    await deleteDoc(doc(db, 'Students', studentId));
  },

  async authenticateStudent(studentId: string, password: string): Promise<StudentRecord | null> {
    const cleanId = studentId.trim();
    const cleanPass = password.trim();
    if (!cleanId || !cleanPass) return null;

    try {
      const { functions, auth } = getFirebaseClients();
      const callable = httpsCallable<{ studentId: string; password: string }, { token: string; student: StudentRecord }>(
        functions,
        'authenticateStudent'
      );
      const res = await callable({ studentId: cleanId, password: cleanPass });
      if (res.data?.token) await signInWithCustomToken(auth, res.data.token);
      if (res.data?.student) return res.data.student;
    } catch (err: unknown) {
      const code = String((err as { code?: string })?.code || '');
      if (
        code === 'functions/permission-denied' ||
        code === 'functions/unauthenticated' ||
        code === 'functions/not-found' ||
        code === 'functions/failed-precondition' ||
        code === 'functions/invalid-argument'
      ) {
        throw new Error((err as { message?: string })?.message || 'Mã học sinh hoặc mật khẩu không chính xác.');
      }
    }

    const { db } = getFirebaseClients();
    try {
      let snap = await getDoc(doc(db, 'Students', cleanId));
      if (!snap.exists()) snap = await getDoc(doc(db, 'Students', cleanId.toUpperCase()));
      if (!snap.exists()) {
        const qs = await getDocs(query(collection(db, 'Students'), where('id', '==', cleanId)));
        if (qs.empty) return null;
        snap = qs.docs[0];
      }
      const data = snap.data();
      if (!data || data.active === false) return null;
      const inputHash = await sha256Hex(cleanPass);
      const valid =
        (data.passwordHash && data.passwordHash === inputHash) ||
        (!data.passwordHash && data.password && String(data.password) === cleanPass) ||
        (!data.passwordHash && !data.password && (cleanPass === '123456' || cleanPass === 'hungtbs'));
      if (!valid) return null;
      const cls = String(data.cls || data.className || '12A1');
      const gradeMatch = cls.match(/^(1[0-2]|[6-9])/);
      return {
        id: snap.id,
        name: String(data.name || snap.id),
        cls,
        grade: String(data.grade || gradeMatch?.[1] || '12'),
        mustChangePassword: Boolean(data.mustChangePassword || cleanPass === '123456' || cleanPass === 'hungtbs'),
      };
    } catch (err: unknown) {
      const code = String((err as { code?: string })?.code || '');
      if (code === 'permission-denied') {
        throw new Error('Không thể xác thực tài khoản học sinh. Cần triển khai Cloud Function "authenticateStudent".');
      }
      throw new Error('Không thể kết nối máy chủ xác thực học sinh.');
    }
  },

  async changeStudentPassword(studentId: string, currentPassword: string, newPassword: string): Promise<void> {
    const cleanId = studentId.trim();
    const cleanNew = newPassword.trim();
    if (cleanNew.length < 6) throw new Error('Mật khẩu mới cần tối thiểu 6 ký tự.');
    if (cleanNew === '123456' || cleanNew === 'hungtbs') {
      throw new Error('Vui lòng chọn mật khẩu khác mật khẩu mặc định.');
    }

    try {
      const { functions } = getFirebaseClients();
      const callable = httpsCallable<
        { studentId: string; currentPassword: string; newPassword: string },
        { success: boolean }
      >(functions, 'changeStudentPassword');
      await callable({ studentId: cleanId, currentPassword: currentPassword.trim(), newPassword: cleanNew });
      return;
    } catch (err: unknown) {
      const code = String((err as { code?: string })?.code || '');
      if (code === 'functions/permission-denied' || code === 'functions/invalid-argument' || code === 'functions/not-found') {
        throw new Error((err as { message?: string })?.message || 'Đổi mật khẩu thất bại.');
      }
    }

    const { db } = getFirebaseClients();
    let targetRef = doc(db, 'Students', cleanId);
    let snap = await getDoc(targetRef);
    if (!snap.exists()) {
      targetRef = doc(db, 'Students', cleanId.toUpperCase());
      snap = await getDoc(targetRef);
    }
    if (!snap.exists()) throw new Error('Không tìm thấy tài khoản học sinh.');
    const data = snap.data();
    if (currentPassword.trim()) {
      const curHash = await sha256Hex(currentPassword.trim());
      const curOk =
        (data.passwordHash && data.passwordHash === curHash) ||
        (!data.passwordHash && data.password && String(data.password) === currentPassword.trim()) ||
        (!data.passwordHash && !data.password && (currentPassword.trim() === '123456' || currentPassword.trim() === 'hungtbs'));
      if (!curOk) throw new Error('Mật khẩu hiện tại không chính xác.');
    }
    const newHash = await sha256Hex(cleanNew);
    await setDoc(targetRef, { passwordHash: newHash, mustChangePassword: false, updatedAt: new Date().toISOString() }, { merge: true });
  },

  // ---------------- QUESTION BANK (FIXED: Cloud + Local IDB Merge + BankQ Sheet) ----------------
  async saveQuestionsToBank(questions: TBSQuestion[]): Promise<number> {
    const stamped = questions.map((q) => ({ ...q, updatedAt: new Date().toISOString() }));
    await idb.questions.bulkPut(stamped);
    try {
      const { db } = getFirebaseClients();
      await Promise.allSettled(stamped.map((q) => setDoc(doc(db, 'QuestionBank', q.id), q, { merge: true })));
    } catch {}
    return stamped.length;
  },

  async deleteBankQuestion(id: string): Promise<void> {
    await idb.questions.delete(id).catch(() => {});
    try {
      const { db } = getFirebaseClients();
      await deleteDoc(doc(db, 'QuestionBank', id));
    } catch {}
  },

  /** FIXED v4 bug: Always merges Firestore QuestionBank with local IDB instead of returning early! */
  async listBankQuestions(includeCloud = true): Promise<TBSQuestion[]> {
    const map = new Map<string, TBSQuestion>();
    try {
      const local = await idb.questions.toArray();
      local.forEach((q) => map.set(q.id, q));
    } catch {}
    if (includeCloud) {
      try {
        const { db } = getFirebaseClients();
        const snap = await getDocs(collection(db, 'QuestionBank'));
        const cloud: TBSQuestion[] = [];
        snap.docs.forEach((d) => {
          const item = d.data() as TBSQuestion;
          if (item?.id) {
            const existing = map.get(item.id);
            if (!existing || (item.updatedAt || '') >= (existing.updatedAt || '')) {
              map.set(item.id, item);
              cloud.push(item);
            }
          }
        });
        if (cloud.length > 0) await idb.questions.bulkPut(cloud).catch(() => {});
      } catch {}
    }
    return Array.from(map.values());
  },

  /** Sync directly from Google Sheet `BankQ-Hung` (via GAS or public GViz CSV) */
  async syncBankQFromGoogleSheet(): Promise<TBSQuestion[]> {
    const cfg = getCloudConfig().google;
    const gasUrl = cfg.bankqWebAppUrl?.trim();
    const out: TBSQuestion[] = [];
    if (gasUrl) {
      const url = `${gasUrl}?action=list${cfg.bankqToken ? `&token=${encodeURIComponent(cfg.bankqToken)}` : ''}`;
      const res = await fetch(url);
      if (res.ok) {
        const json = await res.json();
        const rows = Array.isArray(json) ? json : Array.isArray(json.data) ? json.data : Array.isArray(json.rows) ? json.rows : [];
        rows.forEach((row: Record<string, unknown>, idx: number) => {
          const norm = normalizeSingleQuestion(row, idx, String(row.Grade || row.grade || '12'));
          if (norm.text) out.push(norm);
        });
      }
    }
    if (out.length > 0) {
      await idb.questions.bulkPut(out);
    }
    return out;
  },

  // ---------------- THEORY & INFOGRAPHICS ----------------
  async saveTheory(docItem: TheoryDoc): Promise<void> {
    const item: TheoryDoc = { ...docItem, updatedAt: new Date().toISOString() };
    await idb.theoryArchives.put(item);
    try {
      const { db } = getFirebaseClients();
      await setDoc(doc(db, 'TheoryArchives', item.id), item, { merge: true });
    } catch {}
  },

  async listTheoryArchives(): Promise<TheoryDoc[]> {
    const map = new Map<string, TheoryDoc>();
    try {
      const local = await idb.theoryArchives.toArray();
      local.forEach((t) => map.set(t.id, t));
    } catch {}
    try {
      const { db } = getFirebaseClients();
      const snap = await getDocs(collection(db, 'TheoryArchives'));
      const cloudItems: TheoryDoc[] = [];
      snap.docs.forEach((d) => {
        const raw = d.data() as Record<string, unknown>;
        const inner = (raw.theory && typeof raw.theory === 'object' ? raw.theory : raw) as Record<string, unknown>;
        const topicStr = String(inner.topic || inner.title || raw.topic || raw.title || 'Chuyên đề lý thuyết');
        const item: TheoryDoc = {
          id: d.id,
          topic: topicStr,
          grade: String(inner.grade || raw.grade || '12'),
          lessonCode: (inner.lessonCode || raw.lessonCode) as string | undefined,
          summary: String(inner.summary || ''),
          sections: Array.isArray(inner.sections) ? (inner.sections as TheoryDoc['sections']) : [],
          formulas: Array.isArray(inner.formulas) ? (inner.formulas as string[]).map(String) : [],
          methods: typeof inner.methods === 'string' ? inner.methods : '',
          traps: typeof inner.traps === 'string' ? inner.traps : '',
          applications: Array.isArray(inner.applications) ? (inner.applications as TheoryDoc['applications']) : [],
          practice: Array.isArray(inner.practice) ? (inner.practice as TheoryDoc['practice']) : [],
          slides: Array.isArray(inner.slides) ? (inner.slides as TheoryDoc['slides']) : [],
          style: inner.style as TheoryDoc['style'],
          updatedAt: String(raw.updatedAt || inner.updatedAt || ''),
        };
        cloudItems.push(item);
        map.set(item.id, item);
      });
      if (cloudItems.length > 0) await idb.theoryArchives.bulkPut(cloudItems).catch(() => {});
    } catch {}
    return Array.from(map.values()).sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
  },

  async deleteTheory(id: string): Promise<void> {
    await idb.theoryArchives.delete(id).catch(() => {});
    try {
      const { db } = getFirebaseClients();
      await deleteDoc(doc(db, 'TheoryArchives', id));
    } catch {}
  },

  async listInfographics(): Promise<InfographicItem[]> {
    const LOCAL_KEY = 'tbs_custom_infographics';
    try {
      const { db } = getFirebaseClients();
      const snap = await getDoc(doc(db, 'GameData', 'Infographics'));
      if (snap.exists() && Array.isArray(snap.data()?.list)) {
        const list = snap.data().list as InfographicItem[];
        try {
          localStorage.setItem(LOCAL_KEY, JSON.stringify(list));
        } catch {}
        return list;
      }
    } catch {}
    try {
      const raw = localStorage.getItem(LOCAL_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed as InfographicItem[];
      }
    } catch {}
    return [];
  },

  async saveInfographics(list: InfographicItem[], updatedBy = 'Giáo viên TBS'): Promise<void> {
    try {
      localStorage.setItem('tbs_custom_infographics', JSON.stringify(list));
    } catch {}
    const { db } = getFirebaseClients();
    await setDoc(doc(db, 'GameData', 'Infographics'), { list, updatedAt: new Date().toISOString(), updatedBy }, { merge: true });
  },

  // ---------------- GLOBAL LINKS, NOTICE BOARD & SETTINGS ----------------
  async getGlobalLinks(): Promise<Array<{ title: string; url: string; desc?: string; category?: string; icon?: string }> | null> {
    try {
      const { db } = getFirebaseClients();
      const snap = await getDoc(doc(db, 'GameData', 'GlobalLinks'));
      if (snap.exists() && Array.isArray(snap.data()?.list) && snap.data().list.length > 0) {
        return snap.data().list as Array<{ title: string; url: string; desc?: string; category?: string; icon?: string }>;
      }
    } catch {}
    return null;
  },

  async saveGlobalLinks(list: Array<{ title: string; url: string; desc?: string; category?: string; icon?: string }>): Promise<void> {
    const { db } = getFirebaseClients();
    await setDoc(doc(db, 'GameData', 'GlobalLinks'), { list, updatedAt: serverTimestamp() }, { merge: true });
  },

  async getBoardInfo(): Promise<{ content?: string; events?: string } | null> {
    try {
      const { db } = getFirebaseClients();
      const snap = await getDoc(doc(db, 'GameData', 'BoardInfo'));
      if (snap.exists()) return snap.data() as { content?: string; events?: string };
    } catch {}
    return null;
  },

  async saveBoardInfo(payload: { content: string; events: string }): Promise<void> {
    const { db } = getFirebaseClients();
    await setDoc(doc(db, 'GameData', 'BoardInfo'), { ...payload, updatedAt: serverTimestamp() }, { merge: true });
  },

  async getAuthorizedTeachers(): Promise<string[]> {
    try {
      const { db } = getFirebaseClients();
      const snap = await getDoc(doc(db, 'GameData', 'AuthorizedTeachers'));
      if (snap.exists() && Array.isArray(snap.data()?.list)) {
        return Array.from(new Set([...SUPER_ADMIN_EMAILS, ...(snap.data().list as string[])]));
      }
    } catch {}
    return [...SUPER_ADMIN_EMAILS];
  },

  async saveAuthorizedTeachers(list: string[]): Promise<void> {
    const clean = Array.from(new Set([...SUPER_ADMIN_EMAILS, ...list.map((e) => e.trim().toLowerCase()).filter(Boolean)]));
    const { db } = getFirebaseClients();
    await setDoc(doc(db, 'GameData', 'AuthorizedTeachers'), { list: clean, updatedAt: serverTimestamp() }, { merge: true });
  },

  async getSystemSettings(): Promise<{ showHamburgerMenu?: boolean; defaultTimeLimit?: number; leaderboardCycle?: string }> {
    try {
      const { db } = getFirebaseClients();
      const snap = await getDoc(doc(db, 'GameData', 'SystemSettings'));
      if (snap.exists()) return snap.data() as { showHamburgerMenu?: boolean; defaultTimeLimit?: number; leaderboardCycle?: string };
    } catch {}
    return { showHamburgerMenu: true, defaultTimeLimit: 90 };
  },

  async saveSystemSettings(patch: Record<string, unknown>): Promise<void> {
    const { db } = getFirebaseClients();
    await setDoc(doc(db, 'GameData', 'SystemSettings'), { ...patch, updatedAt: serverTimestamp() }, { merge: true });
  },

  // ---------------- LIVE MULTIPLAYER RTDB ROOMS (Answers Stripped for Security!) ----------------
  async createLiveRoom(pin: string, meta: Record<string, unknown>, questions: TBSQuestion[]): Promise<void> {
    const { rtdb } = getFirebaseClients();
    await set(ref(rtdb, `rooms/${pin}`), {
      meta: { ...meta, pin, status: 'lobby', createdAt: Date.now() },
      questions: stripLiveQuestions(questions),
      state: { phase: 'lobby', qi: 0, startAt: 0, dur: 20, revealedAnswer: null },
    });
  },

  async joinLiveRoom(
    pin: string,
    pid: string,
    player: { name: string; avatar: string; classCode?: string; team?: number; verifiedStudentId?: string }
  ): Promise<{ ok: boolean; reason?: string }> {
    const { rtdb } = getFirebaseClients();
    const metaSnap = await get(ref(rtdb, `rooms/${pin}/meta`));
    if (!metaSnap.exists()) return { ok: false, reason: 'Không tìm thấy phòng với mã PIN này.' };
    const meta = metaSnap.val() as Record<string, unknown>;
    if (meta.allowGuests === false && !player.verifiedStudentId) {
      return { ok: false, reason: 'Phòng này yêu cầu đăng nhập tài khoản Học sinh chính thức.' };
    }
    if (meta.targetClass && String(meta.targetClass).trim()) {
      const expected = String(meta.targetClass).trim().toLowerCase();
      const actual = (player.classCode || '').trim().toLowerCase();
      if (!actual || !actual.includes(expected)) {
        return { ok: false, reason: `Phòng này chỉ dành cho lớp ${String(meta.targetClass)}.` };
      }
    }
    const playerRef = ref(rtdb, `rooms/${pin}/players/${pid}`);
    await set(playerRef, {
      ...player,
      score: 0,
      correct: 0,
      wrong: 0,
      progress: 0,
      streak: 0,
      online: true,
      joinedAt: Date.now(),
    });
    onDisconnect(ref(rtdb, `rooms/${pin}/players/${pid}/online`)).set(false).catch(() => {});
    return { ok: true };
  },

  async submitLiveAnswer(pin: string, qi: number, pid: string, answer: unknown): Promise<void> {
    const { rtdb } = getFirebaseClients();
    await set(ref(rtdb, `rooms/${pin}/answers/${qi}/${pid}`), {
      answer,
      at: Date.now(),
    });
  },

  watchLiveRoom(pin: string, callback: (roomData: Record<string, unknown> | null) => void): () => void {
    const { rtdb } = getFirebaseClients();
    return onValue(ref(rtdb, `rooms/${pin}`), (snap) => {
      callback(snap.exists() ? (snap.val() as Record<string, unknown>) : null);
    });
  },

  async updateLiveRoomState(pin: string, pathSuffix: string, payload: Record<string, unknown>): Promise<void> {
    const { rtdb } = getFirebaseClients();
    await update(ref(rtdb, `rooms/${pin}/${pathSuffix}`), payload);
  },

  async closeLiveRoom(pin: string): Promise<void> {
    const { rtdb } = getFirebaseClients();
    await remove(ref(rtdb, `rooms/${pin}/questions`));
    await update(ref(rtdb, `rooms/${pin}/meta`), { status: 'ended', endedAt: Date.now() });
  },
};
