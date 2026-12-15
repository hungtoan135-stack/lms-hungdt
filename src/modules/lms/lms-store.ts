/**
 * =========================================================================
 * UNIFIED LMS STORE — INDEXEDDB (idb.lmsBlobs) + CLOSED-LOOP EXAM SYNC
 * =========================================================================
 * Replaces legacy 5 MB localStorage in MY STUDENTS TBS with Dexie IndexedDB
 * (`idb.lmsBlobs`), and automatically ingests wrong exam answers & skill
 * mastery telemetry written by `exam.html` via `exam-lms-bridge.ts`.
 * =========================================================================
 */

import { create } from 'zustand';
import { idb } from '@core/idb-store';
import { readLmsErrorNotebook, readLmsSkillTelemetry } from '@core/exam-lms-bridge';
import {
  DEFAULT_LMS_PACKS,
  DEFAULT_LMS_STUDENTS,
  type LmsContentPack,
  type LmsErrorItem,
  type LmsStudentProfile,
  type MasteryLevel,
} from './lms-skills-data';

const LMS_STATE_BLOB_KEY = 'tbs_lms_unified_state_v5';

interface PersistedLmsState {
  students: LmsStudentProfile[];
  selectedStudentId: string;
  packs: LmsContentPack[];
  studentLockEnabled: boolean;
  lockPin: string;
}

interface LmsStoreState extends PersistedLmsState {
  hydrated: boolean;
  hydrate: () => Promise<void>;
  persist: () => Promise<void>;
  selectStudent: (id: string) => void;
  setMastery: (studentId: string, skillId: string, level: MasteryLevel) => void;
  addStudent: (profile: Omit<LmsStudentProfile, 'id' | 'mastery' | 'weeklyScores' | 'errorNotebook' | 'microWins' | 'lastActivityDate'>) => void;
  setDirective: (studentId: string, text: string, by: string) => void;
  recordMicroWin: (studentId: string, skillId: string, passed: boolean) => void;
  logErrorItem: (studentId: string, item: Omit<LmsErrorItem, 'id' | 'streak' | 'targetStreak' | 'mastered' | 'lastReviewed'>) => void;
  attemptRevengeError: (studentId: string, errorId: string, isCorrect: boolean) => void;
  addContentPack: (pack: LmsContentPack) => void;
  deleteContentPack: (packId: string) => void;
  setStudentLock: (enabled: boolean, pin?: string) => void;
  syncFromExamBridge: (activeStudentId?: string) => Promise<number>;
}

const initialMastery = (): Record<string, MasteryLevel> => ({
  S01: 1, S02: 1, S03: 1, S04: 1, S05: 1, S06: 1, S07: 1, S08: 1,
  S09: 1, S10: 1, S11: 1, S12: 1, S13: 1, S14: 1, S15: 1, S16: 1,
});

export const useLmsStore = create<LmsStoreState>((set, get) => ({
  students: DEFAULT_LMS_STUDENTS,
  selectedStudentId: DEFAULT_LMS_STUDENTS[0].id,
  packs: DEFAULT_LMS_PACKS,
  studentLockEnabled: false,
  lockPin: '1234',
  hydrated: false,

  hydrate: async () => {
    try {
      const row = await idb.lmsBlobs.get(LMS_STATE_BLOB_KEY);
      if (row) {
        const parsed = JSON.parse(row.dataJson) as Partial<PersistedLmsState>;
        set({
          students: parsed.students?.length ? parsed.students : DEFAULT_LMS_STUDENTS,
          selectedStudentId: parsed.selectedStudentId || DEFAULT_LMS_STUDENTS[0].id,
          packs: parsed.packs?.length ? parsed.packs : DEFAULT_LMS_PACKS,
          studentLockEnabled: Boolean(parsed.studentLockEnabled),
          lockPin: parsed.lockPin || '1234',
          hydrated: true,
        });
      } else {
        set({ hydrated: true });
      }
      await get().syncFromExamBridge();
    } catch {
      set({ hydrated: true });
    }
  },

  persist: async () => {
    try {
      const s = get();
      const payload: PersistedLmsState = {
        students: s.students,
        selectedStudentId: s.selectedStudentId,
        packs: s.packs,
        studentLockEnabled: s.studentLockEnabled,
        lockPin: s.lockPin,
      };
      await idb.lmsBlobs.put({
        key: LMS_STATE_BLOB_KEY,
        dataJson: JSON.stringify(payload),
        updatedAt: new Date().toISOString(),
      });
    } catch {
      // non-fatal
    }
  },

  selectStudent: (id) => {
    set({ selectedStudentId: id });
    get().persist();
  },

  setMastery: (studentId, skillId, level) => {
    const today = new Date().toISOString().slice(0, 10);
    set((s) => ({
      students: s.students.map((st) =>
        st.id === studentId
          ? { ...st, lastActivityDate: today, mastery: { ...st.mastery, [skillId]: level } }
          : st
      ),
    }));
    get().persist();
  },

  addStudent: (profile) => {
    const today = new Date().toISOString().slice(0, 10);
    const id = `st_${Date.now().toString(36)}`;
    const next: LmsStudentProfile = {
      ...profile,
      id,
      lastActivityDate: today,
      mastery: initialMastery(),
      weeklyScores: [{ week: 'Đầu vào', month: today.slice(5, 7) + '/' + today.slice(0, 4), score: 5.0 }],
      errorNotebook: [],
      microWins: 0,
    };
    set((s) => ({ students: [next, ...s.students], selectedStudentId: id }));
    get().persist();
  },

  setDirective: (studentId, text, by) => {
    const date = new Date().toLocaleDateString('vi-VN');
    set((s) => ({
      students: s.students.map((st) =>
        st.id === studentId ? { ...st, directive: text.trim() ? { text: text.trim(), date, by } : undefined } : st
      ),
    }));
    get().persist();
  },

  recordMicroWin: (studentId, skillId, passed) => {
    const today = new Date().toISOString().slice(0, 10);
    set((s) => ({
      students: s.students.map((st) => {
        if (st.id !== studentId) return st;
        const cur = st.mastery[skillId] ?? 0;
        const nextLvl = passed ? (Math.min(3, cur + 1) as MasteryLevel) : cur;
        return {
          ...st,
          lastActivityDate: today,
          microWins: passed ? st.microWins + 1 : st.microWins,
          mastery: { ...st.mastery, [skillId]: nextLvl },
        };
      }),
    }));
    get().persist();
  },

  logErrorItem: (studentId, item) => {
    const entry: LmsErrorItem = {
      ...item,
      id: `err_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      streak: 0,
      targetStreak: 2,
      mastered: false,
      lastReviewed: new Date().toLocaleDateString('vi-VN'),
    };
    set((s) => ({
      students: s.students.map((st) =>
        st.id === studentId ? { ...st, errorNotebook: [entry, ...st.errorNotebook].slice(0, 120) } : st
      ),
    }));
    get().persist();
  },

  attemptRevengeError: (studentId, errorId, isCorrect) => {
    const todayStr = new Date().toLocaleDateString('vi-VN');
    set((s) => ({
      students: s.students.map((st) => {
        if (st.id !== studentId) return st;
        const nextList = st.errorNotebook.map((e) => {
          if (e.id !== errorId) return e;
          const nextStreak = isCorrect ? e.streak + 1 : 0;
          return {
            ...e,
            streak: nextStreak,
            mastered: nextStreak >= e.targetStreak,
            lastReviewed: todayStr,
          };
        });
        return {
          ...st,
          microWins: isCorrect ? st.microWins + 1 : st.microWins,
          errorNotebook: nextList,
        };
      }),
    }));
    get().persist();
  },

  addContentPack: (pack) => {
    set((s) => ({ packs: [pack, ...s.packs.filter((p) => p.id !== pack.id)] }));
    get().persist();
  },

  deleteContentPack: (packId) => {
    set((s) => ({ packs: s.packs.filter((p) => p.id !== packId) }));
    get().persist();
  },

  setStudentLock: (enabled, pin) => {
    set((s) => ({ studentLockEnabled: enabled, lockPin: pin ? pin.trim() : s.lockPin }));
    get().persist();
  },

  syncFromExamBridge: async (activeStudentId?: string) => {
    const [examErrors, skillStats] = await Promise.all([
      readLmsErrorNotebook(),
      readLmsSkillTelemetry(),
    ]);
    if (examErrors.length === 0 && skillStats.length === 0) return 0;

    let added = 0;
    const state = get();
    const targetId = activeStudentId || state.selectedStudentId || state.students[0]?.id;
    if (!targetId) return 0;

    set((s) => ({
      students: s.students.map((st) => {
        if (st.id !== targetId) return st;
        const existingIds = new Set(st.errorNotebook.map((e) => e.id));
        const incoming: LmsErrorItem[] = [];
        for (const ex of examErrors) {
          if (existingIds.has(ex.id)) continue;
          added++;
          incoming.push({
            id: ex.id,
            skillId: ex.skillId || 'S01',
            prompt: ex.questionText,
            wrongAnswer: ex.userAnswer,
            expected: ex.expectedAnswer,
            hint: ex.explanation || `Ôn lại kiến thức [${ex.topic}] từ đề ${ex.examTitle}.`,
            streak: 0,
            targetStreak: 2,
            mastered: false,
            source: 'exam-closed-loop',
            lastReviewed: new Date(ex.createdAt).toLocaleDateString('vi-VN'),
          });
        }

        const nextMastery = { ...st.mastery };
        for (const stat of skillStats) {
          if (stat.skillId in nextMastery) {
            if (stat.lastScorePct < 50) nextMastery[stat.skillId] = 0;
            else if (stat.lastScorePct < 75 && nextMastery[stat.skillId] < 1) nextMastery[stat.skillId] = 1;
            else if (stat.lastScorePct >= 85 && nextMastery[stat.skillId] < 2) nextMastery[stat.skillId] = 2;
          }
        }

        return {
          ...st,
          mastery: nextMastery,
          errorNotebook: [...incoming, ...st.errorNotebook].slice(0, 150),
        };
      }),
    }));

    if (added > 0) await get().persist();
    return added;
  },
}));
