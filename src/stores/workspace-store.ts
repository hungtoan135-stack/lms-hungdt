/**
 * =========================================================================
 * UNIFIED WORKSPACE STORE — 1-CLICK CROSS-APP BRIDGE (v5.0)
 * =========================================================================
 * Hydrates activeExam & activeGameDeck from same-origin cross-app handoff
 * storage so clicking "Đưa sang Phòng thi" / "Đưa sang 14 Game & 3D" /
 * "Mở trong LaTeX Pro" works seamlessly across separate HTML sub-apps!
 * =========================================================================
 */

import { create } from 'zustand';
import sampleExamRaw from '@data/datasets/sample-exam.json';
import offlineBankRaw from '@data/datasets/offline-bank.json';
import { examToCanonicalQuestions, normalizeSingleQuestion, parseAnyInputToExam } from '@core/question-adapter';
import {
  navigateToSubApp,
  readExamHandoff,
  readGameDeckHandoff,
  stage3DStageHandoff,
  stageExamHandoff,
  stageGameDeckHandoff,
  stageLatexHandoff,
} from '@core/sync-bus';
import type { TBSExamPackage, TBSQuestion } from '@core/types';

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'info' | 'success' | 'warning' | 'error';
}

interface WorkspaceState {
  activeExam: TBSExamPackage;
  bankQuestions: TBSQuestion[];
  activeGameDeck: TBSQuestion[];
  activeGameDeckTitle: string;
  whiteboardOverlayOpen: boolean;
  toasts: ToastMessage[];

  setActiveExam: (exam: TBSExamPackage, broadcast?: boolean) => void;
  updateActiveExamMeta: (patch: Partial<TBSExamPackage['meta']>) => void;
  addBankQuestions: (qs: TBSQuestion[]) => void;
  updateBankQuestion: (id: string, patch: Partial<TBSQuestion>) => void;
  deleteBankQuestion: (id: string) => void;
  setBankQuestions: (qs: TBSQuestion[]) => void;
  sendActiveExamToExamRoom: (openNow?: boolean) => void;
  sendActiveExamToGame: (openNow?: boolean) => void;
  sendActiveExamTo3D: (partKey?: string, openNow?: boolean) => void;
  sendLatexToEditor: (latex: string, title?: string, openNow?: boolean) => void;
  setActiveGameDeck: (qs: TBSQuestion[], title: string) => void;
  setWhiteboardOverlayOpen: (open: boolean) => void;
  toast: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;
}

function buildInitialExam(): TBSExamPackage {
  const handoff = readExamHandoff();
  if (handoff?.exam) return handoff.exam;
  try {
    return parseAnyInputToExam(JSON.stringify(sampleExamRaw));
  } catch {
    return {
      meta: {
        title: 'Đề mẫu EDUMATH TBS v5.0',
        grade: '12',
        subject: 'Toán',
        timeLimit: 90,
        examMode: 'practice',
      },
      round1: [],
      round2: [],
      round3: [],
    };
  }
}

function buildInitialBank(): TBSQuestion[] {
  const raw = (offlineBankRaw as { questions?: Array<Record<string, unknown>> }).questions || [];
  return raw.map((q, idx) => normalizeSingleQuestion(q, idx, '12'));
}

const initialExam = buildInitialExam();
const initialBank = buildInitialBank();
const initialDeckHandoff = readGameDeckHandoff();

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  activeExam: initialExam,
  bankQuestions: initialBank,
  activeGameDeck: initialDeckHandoff?.questions || examToCanonicalQuestions(initialExam),
  activeGameDeckTitle: initialDeckHandoff?.title || initialExam.meta.title,
  whiteboardOverlayOpen: false,
  toasts: [],

  setActiveExam: (activeExam, broadcast = true) => {
    set({ activeExam });
    if (broadcast) stageExamHandoff(activeExam);
  },

  updateActiveExamMeta: (patch) =>
    set((s) => {
      const next = {
        ...s.activeExam,
        meta: { ...s.activeExam.meta, ...patch, updatedAt: new Date().toISOString() },
      };
      stageExamHandoff(next);
      return { activeExam: next };
    }),

  addBankQuestions: (qs) =>
    set((s) => {
      const map = new Map(s.bankQuestions.map((q) => [q.id, q]));
      qs.forEach((q) => map.set(q.id, q));
      return { bankQuestions: Array.from(map.values()) };
    }),

  updateBankQuestion: (id, patch) =>
    set((s) => ({
      bankQuestions: s.bankQuestions.map((q) => (q.id === id ? { ...q, ...patch } : q)),
    })),

  deleteBankQuestion: (id) =>
    set((s) => ({
      bankQuestions: s.bankQuestions.filter((q) => q.id !== id),
    })),

  setBankQuestions: (bankQuestions) => set({ bankQuestions }),

  sendActiveExamToExamRoom: (openNow = true) => {
    const exam = get().activeExam;
    stageExamHandoff(exam);
    get().toast(`Đã nạp "${exam.meta.title}" sang Phòng Thi Trực Tuyến!`, 'success');
    if (openNow) navigateToSubApp('exam', { from: 'handoff' });
  },

  sendActiveExamToGame: (openNow = false) => {
    const exam = get().activeExam;
    const deck = examToCanonicalQuestions(exam);
    const title = `Đề TBS: ${exam.meta.title}`;
    stageGameDeckHandoff(deck, title);
    set({ activeGameDeck: deck, activeGameDeckTitle: title });
    get().toast(`Đã nạp ${deck.length} câu hỏi từ "${exam.meta.title}" sang Sân Chơi 14 Game!`, 'success');
    if (openNow) navigateToSubApp('arena', { mode: 'games', source: 'handoff' });
  },

  sendActiveExamTo3D: (partKey = 'chassis', openNow = true) => {
    const exam = get().activeExam;
    const deck = examToCanonicalQuestions(exam);
    stage3DStageHandoff({
      title: exam.meta.title,
      grade: exam.meta.grade || '12',
      partKey,
      questions: deck,
    });
    get().toast(`Đã đẩy ${deck.length} câu hỏi sang Tháp Tri Thức MathForge 3D!`, 'success');
    if (openNow) navigateToSubApp('arena', { mode: '3d', import: 'handoff' });
  },

  sendLatexToEditor: (latex, title, openNow = true) => {
    stageLatexHandoff(latex, title);
    if (openNow) navigateToSubApp('bankq', { tab: 'latex' });
  },

  setActiveGameDeck: (activeGameDeck, activeGameDeckTitle) => {
    stageGameDeckHandoff(activeGameDeck, activeGameDeckTitle);
    set({ activeGameDeck, activeGameDeckTitle });
  },

  setWhiteboardOverlayOpen: (whiteboardOverlayOpen) => set({ whiteboardOverlayOpen }),

  toast: (text, tone = 'info') => {
    const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    set((s) => ({ toasts: [...s.toasts.slice(-4), { id, text, tone }] }));
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        get().dismissToast(id);
      }, 3600);
    }
  },

  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
