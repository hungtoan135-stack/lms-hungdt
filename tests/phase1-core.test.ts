import { describe, it, expect, beforeEach } from 'vitest';
import { compileSafeExpr, evalSafeNumber, validateSafeExpr } from '@math/expression-ast';
import { checkMathEquivalence } from '@math/cas-engine';
import {
  classifyTT22,
  computeExamPsychometrics,
  gradeExamSubmission,
  stripExamAnswers,
} from '@core/grading-engine';
import {
  DEFAULT_CLOUD_CONFIG,
  EXTEST_CLOUD_PRESET,
  isSuperAdminEmail,
  verifyStorageAdminLogin,
} from '@core/storage-config';
import { DEFAULT_CORE_CARDS, loadPortalState } from '@core/sync-bus';
import { useAuthStore } from '@stores/auth-store';
import offlineBankRaw from '@data/datasets/offline-bank.json';
import type { SubmissionRecord, TBSExamPackage } from '@core/types';

describe('Phase 1 — Unified Core Engines, Security & MPA Config', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('evaluates safe math AST and blocks code injection', () => {
    expect(compileSafeExpr('2x^2 + 3x - 1', ['x'])(2)).toBeCloseTo(13, 6);
    expect(evalSafeNumber('sin(pi/6) + sqrt(9)')).toBeCloseTo(3.5, 6);
    expect(validateSafeExpr('window.alert(1)').valid).toBe(false);
    expect(validateSafeExpr('constructor.constructor("return 1")()').valid).toBe(false);
  });

  it('checks CAS mathematical equivalence across VN decimals, fractions, and radicals', () => {
    expect(checkMathEquivalence('0,5', '\\frac{1}{2}').isMatch).toBe(true);
    expect(checkMathEquivalence('2\\sqrt{2}', '\\sqrt{8}').isMatch).toBe(true);
    expect(checkMathEquivalence('x = 3', '3').isMatch).toBe(true);
    expect(checkMathEquivalence('1,25', '5/4').isMatch).toBe(true);
  });

  it('grades 4-part exam (MC + TF + SA + Essay), classifies TT22, and computes p & D psychometrics', () => {
    const exam: TBSExamPackage = {
      meta: { title: 'Test 4P', grade: '12', timeLimit: 45, examMode: 'exam', password: 'secret' },
      round1: [{ id: 'q1', type: 'MC', grade: '12', level: 'Nhận biết', text: '1+1=?', options: ['A. 1', 'B. 2', 'C. 3', 'D. 4'], answer: 'B', correctIndex: 1 }],
      round2: [
        {
          id: 'q2',
          type: 'TF',
          grade: '12',
          level: 'Thông hiểu',
          text: 'Xét Đ/S',
          statements: [
            { id: 'a', text: '1', isTrue: true },
            { id: 'b', text: '2', isTrue: false },
            { id: 'c', text: '3', isTrue: true },
            { id: 'd', text: '4', isTrue: false },
          ],
        },
      ],
      round3: [{ id: 'q3', type: 'SA', grade: '12', level: 'Vận dụng', text: 'sqrt(8)=?', answer: '2\\sqrt{2}' }],
      round4: [{ id: 'q4', type: 'LA', grade: '12', level: 'Vận dụng cao', text: 'Chứng minh...', points: 2 }],
    };

    // Strip answers must ALSO strip plaintext password
    const stripped = stripExamAnswers(exam);
    expect(stripped.meta.password).toBeUndefined();
    expect(stripped.round1[0].answer).toBeUndefined();
    expect(stripped.round3[0].answer).toBeUndefined();

    const graded = gradeExamSubmission({
      answerKey: exam,
      userChoices: {
        round1_q1: 1,
        round2_q2_0: true,
        round2_q2_1: false,
        round2_q2_2: true,
        round2_q2_3: false,
        round3_q3: '\\sqrt{8}',
      },
      essayItems: [{ questionId: 'q4', text: 'Bài làm', photos: [], awardedScore: 1.75, maxScore: 2 }],
    });

    expect(graded.scoreR1).toBe(0.25);
    expect(graded.scoreR2).toBe(1.0);
    expect(graded.scoreR3).toBe(0.5);
    expect(graded.scoreR4).toBe(1.75);
    expect(graded.totalScore).toBe(3.5);
    expect(classifyTT22(8.2)).toBe('Tốt');
    expect(classifyTT22(7.0)).toBe('Khá');
    expect(classifyTT22(5.2)).toBe('Đạt');
    expect(classifyTT22(4.2)).toBe('Chưa đạt');

    // Psychometrics (4 students: top 2 correct on q1, bottom 2 wrong -> p = 0.5, D = 1.0)
    const subs: SubmissionRecord[] = [9, 8.5, 4, 3].map((sc, i) => ({
      id: `s${i}`,
      examCode: 'TEST',
      examTitle: 'Test',
      studentId: `HS${i}`,
      studentName: `HS ${i}`,
      studentClass: '12A1',
      grade: '12',
      examMode: 'exam',
      attempt: 1,
      score: sc,
      scoreR1: i < 2 ? 0.25 : 0,
      scoreR2: 0,
      scoreR3: 0,
      violations: 0,
      submittedAt: new Date().toISOString(),
      userChoices: {},
      breakdown: {
        round1: [{ index: 1, id: 'q1', isCorrect: i < 2, points: i < 2 ? 0.25 : 0, maxPoints: 0.25, userChoice: 1 }],
        round2: [],
        round3: [],
      },
    }));
    const psy = computeExamPsychometrics(subs);
    expect(psy).toHaveLength(1);
    expect(psy[0].difficultyP).toBeCloseTo(0.5, 2);
    expect(psy[0].discriminationD).toBeCloseTo(1.0, 2);
  });

  it('supports BOTH SuperAdmin emails and removes hardcoded phone backdoor PIN', async () => {
    expect(isSuperAdminEmail('hungtoan135@gmail.com')).toBe(true);
    expect(isSuperAdminEmail('tailieutoantbs@gmail.com')).toBe(true);
    expect(isSuperAdminEmail('random@gmail.com')).toBe(false);

    expect(await verifyStorageAdminLogin('hungtoan135@gmail.com', 'TBS@Admin2026')).toBe(true);
    expect(await verifyStorageAdminLogin('tailieutoantbs@gmail.com', 'Tbs@gv2026')).toBe(true);
    expect(await verifyStorageAdminLogin('hungtoan135@gmail.com', 'wrongpass')).toBe(false);

    // Backdoor phone number must NOT grant teacher access
    expect(await useAuthStore.getState().loginAsTeacherPin('0919022202')).toBe(false);
  });

  it('pre-wires all sub-apps including dedicated Game 3D card and preserves both Firebase presets', () => {
    const portal = loadPortalState();
    expect(portal.coreCards).toHaveLength(7);
    expect(DEFAULT_CORE_CARDS.map((c) => c.url)).toEqual([
      './lms.html',
      './exam.html',
      './library.html',
      './arena.html',
      './arena.html?mode=3d',
      './bankq.html',
      './dept.html',
    ]);
    expect(DEFAULT_CLOUD_CONFIG.firebase.projectId).toBe('cosodulieutbs');
    expect(EXTEST_CLOUD_PRESET.firebase.projectId).toBe('tpn123-cb59c');
    expect(DEFAULT_CLOUD_CONFIG.google.bankqSheetId).toBe('1NH6kjk06qdVdYmoXRHhUB-X1HKxyKD7KvztmlFFqxr4');
  });

  it('verifies fixed mathematical answers in offline-bank.json', () => {
    const qs = (offlineBankRaw as { questions: Array<{ Id: string; CorrectAnswer: string }> }).questions;
    const byId = new Map(qs.map((q) => [q.Id, q]));
    expect(byId.get('HT1211')?.CorrectAnswer).toBe('DSDD');
    expect(byId.get('HT1212')?.CorrectAnswer).toBe('DSDD');
    expect(byId.get('1775653521231_9')?.CorrectAnswer).toBe('A');
    expect(byId.get('HT122011')?.CorrectAnswer).toBe('DDSD');
  });
});
