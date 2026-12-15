/**
 * =========================================================================
 * CLOSED-LOOP EXAM ↔ LMS (S01–S16) ↔ BANKQ AUDIT BRIDGE
 * =========================================================================
 * 1. When a student submits an exam, any wrong question is logged into the
 *    shared Error Notebook (`idb.lmsBlobs` key `tbs_lms_error_notebook_v5`)
 *    and any question tagged with `skillId` (S01..S16) updates the student's
 *    mastery telemetry (`tbs_lms_skill_telemetry_v5`) so `lms.html` immediately
 *    recommends targeted "Vá gốc" remediation!
 * 2. When a teacher analyzes Exam Psychometrics (`p` difficulty / `D` discrim),
 *    items with `wrongRate >= 0.65` or `D < 0` can be flagged straight into
 *    `idb.auditFlags` so `/duyet-BankQ` highlights them automatically.
 * =========================================================================
 */

import { idb } from './idb-store';
import { resolveCorrectOptionIndex } from './grading-engine';
import type { BankQAuditFlag, GradingResult, PsychometricItemStats, TBSExamPackage, TBSQuestion } from './types';

export const LMS_ERROR_NOTEBOOK_KEY = 'tbs_lms_error_notebook_v5';
export const LMS_SKILL_TELEMETRY_KEY = 'tbs_lms_skill_telemetry_v5';

export interface ClosedLoopErrorEntry {
  id: string;
  studentId: string;
  examTitle: string;
  questionId: string;
  skillId?: string;
  grade: string;
  topic: string;
  questionText: string;
  userAnswer: string;
  expectedAnswer: string;
  explanation?: string;
  createdAt: string;
  mastered?: boolean;
}

export interface ClosedLoopSkillStat {
  studentId: string;
  skillId: string;
  attempts: number;
  correct: number;
  lastScorePct: number;
  updatedAt: string;
}

function inferFallbackSkillId(q: TBSQuestion): string | undefined {
  if (q.skillId && /^S\d{2}$/i.test(q.skillId)) return q.skillId.toUpperCase();
  const txt = `${q.text || ''} ${q.topic || ''} ${q.chapter || ''}`.toLowerCase();
  if (txt.includes('dấu ngoặc') || txt.includes('số nguyên')) return 'S01';
  if (txt.includes('phân số') || txt.includes('quy đồng')) return 'S02';
  if (txt.includes('lũy thừa') || txt.includes('thứ tự phép tính')) return 'S03';
  if (txt.includes('bậc nhất') || txt.includes('chuyển vế')) return 'S04';
  if (txt.includes('đơn thức') || txt.includes('đa thức')) return 'S05';
  if (txt.includes('hằng đẳng thức')) return 'S06';
  if (txt.includes('nhân tử')) return 'S07';
  if (txt.includes('căn bậc hai') || txt.includes('\\sqrt')) return 'S08';
  if (txt.includes('hệ phương trình')) return 'S09';
  if (txt.includes('bậc hai') || txt.includes('delta') || txt.includes('vi-ét')) return 'S10';
  if (txt.includes('hàm số bậc nhất') || txt.includes('đường thẳng')) return 'S11';
  if (txt.includes('song song') || txt.includes('tổng góc') || txt.includes('góc')) return 'S12';
  if (txt.includes('pytago') || txt.includes('đồng dạng')) return 'S13';
  if (txt.includes('lượng giác') || txt.includes('sin') || txt.includes('cos') || txt.includes('tan')) return 'S14';
  if (txt.includes('bất phương trình') || txt.includes('xét dấu')) return 'S15';
  if (txt.includes('parabol') || txt.includes('đỉnh') || txt.includes('đạo hàm') || txt.includes('cực trị')) return 'S16';
  return undefined;
}

/**
 * Records a completed exam attempt into the unified LMS Error Notebook & Skill Mastery Telemetry.
 */
export async function recordExamAttemptToLmsBridge(params: {
  studentId: string;
  exam: TBSExamPackage;
  userChoices: Record<string, unknown>;
  graded: GradingResult;
}): Promise<{ wrongLogged: number; skillsUpdated: string[] }> {
  const sid = (params.studentId || 'GUEST').trim().toUpperCase();
  const now = new Date().toISOString();
  const newErrors: ClosedLoopErrorEntry[] = [];
  const skillTallies = new Map<string, { attempts: number; correct: number }>();

  const bumpSkill = (skillId: string | undefined, isCorrect: boolean) => {
    if (!skillId) return;
    const prev = skillTallies.get(skillId) || { attempts: 0, correct: 0 };
    prev.attempts += 1;
    if (isCorrect) prev.correct += 1;
    skillTallies.set(skillId, prev);
  };

  // Part I MC
  (params.exam.round1 || []).forEach((q, idx) => {
    const det = params.graded.breakdown.round1[idx];
    const ok = Boolean(det?.isCorrect);
    const cIdx = resolveCorrectOptionIndex(q);
    const sk = inferFallbackSkillId(q);
    bumpSkill(sk, ok);
    if (!ok) {
      const uVal = det?.userChoice;
      const uLabel =
        typeof uVal === 'number' && uVal >= 0 && uVal <= 3
          ? ['A', 'B', 'C', 'D'][uVal]
          : uVal !== null && uVal !== undefined && uVal !== ''
            ? String(uVal)
            : '(Bỏ trống)';
      newErrors.push({
        id: `err_${Date.now().toString(36)}_r1_${idx}`,
        studentId: sid,
        examTitle: params.exam.meta.title,
        questionId: q.id,
        skillId: sk,
        grade: q.grade || params.exam.meta.grade || '12',
        topic: q.chapter || q.topic || 'Trắc nghiệm Phần I',
        questionText: q.text,
        userAnswer: uLabel,
        expectedAnswer: cIdx >= 0 ? ['A', 'B', 'C', 'D'][cIdx] : String(q.answer || ''),
        explanation: q.explanation,
        createdAt: now,
      });
    }
  });

  // Part II TF
  (params.exam.round2 || []).forEach((q, idx) => {
    const det = params.graded.breakdown.round2[idx];
    const ok = Boolean(det?.isCorrect);
    const stmts = q.statements || [];
    const sk = inferFallbackSkillId(q);
    bumpSkill(sk, ok);
    if (!ok) {
      newErrors.push({
        id: `err_${Date.now().toString(36)}_r2_${idx}`,
        studentId: sid,
        examTitle: params.exam.meta.title,
        questionId: q.id,
        skillId: sk,
        grade: q.grade || params.exam.meta.grade || '12',
        topic: q.chapter || q.topic || 'Đúng/Sai Phần II',
        questionText: q.text,
        userAnswer: (det?.statements || []).map((s) => (s.userChoice === true ? 'Đ' : s.userChoice === false ? 'S' : '-')).join(''),
        expectedAnswer: stmts.map((s) => (s.isTrue ? 'Đ' : 'S')).join(''),
        explanation: q.explanation,
        createdAt: now,
      });
    }
  });

  // Part III SA
  (params.exam.round3 || []).forEach((q, idx) => {
    const det = params.graded.breakdown.round3[idx];
    const ok = Boolean(det?.isCorrect);
    const sk = inferFallbackSkillId(q);
    bumpSkill(sk, ok);
    if (!ok) {
      newErrors.push({
        id: `err_${Date.now().toString(36)}_r3_${idx}`,
        studentId: sid,
        examTitle: params.exam.meta.title,
        questionId: q.id,
        skillId: sk,
        grade: q.grade || params.exam.meta.grade || '12',
        topic: q.chapter || q.topic || 'Trả lời ngắn Phần III',
        questionText: q.text,
        userAnswer: String(det?.userChoice ?? '(Bỏ trống)'),
        expectedAnswer: String(q.answer ?? ''),
        explanation: q.explanation,
        createdAt: now,
      });
    }
  });

  try {
    // Persist Error Notebook
    if (newErrors.length > 0) {
      const existingRow = await idb.lmsBlobs.get(LMS_ERROR_NOTEBOOK_KEY);
      const prev: ClosedLoopErrorEntry[] = existingRow ? JSON.parse(existingRow.dataJson) : [];
      const merged = [...newErrors, ...prev].slice(0, 400);
      await idb.lmsBlobs.put({
        key: LMS_ERROR_NOTEBOOK_KEY,
        dataJson: JSON.stringify(merged),
        updatedAt: now,
      });
    }

    // Persist Skill Telemetry
    if (skillTallies.size > 0) {
      const existingSkillRow = await idb.lmsBlobs.get(LMS_SKILL_TELEMETRY_KEY);
      const prevStats: ClosedLoopSkillStat[] = existingSkillRow ? JSON.parse(existingSkillRow.dataJson) : [];
      const map = new Map<string, ClosedLoopSkillStat>();
      prevStats.forEach((st) => map.set(`${st.studentId}::${st.skillId}`, st));

      for (const [skillId, tally] of skillTallies.entries()) {
        const k = `${sid}::${skillId}`;
        const cur = map.get(k) || {
          studentId: sid,
          skillId,
          attempts: 0,
          correct: 0,
          lastScorePct: 0,
          updatedAt: now,
        };
        cur.attempts += tally.attempts;
        cur.correct += tally.correct;
        cur.lastScorePct = Math.round((tally.correct / Math.max(1, tally.attempts)) * 100);
        cur.updatedAt = now;
        map.set(k, cur);
      }

      await idb.lmsBlobs.put({
        key: LMS_SKILL_TELEMETRY_KEY,
        dataJson: JSON.stringify(Array.from(map.values())),
        updatedAt: now,
      });
    }
  } catch {
    // non-fatal if IDB is unavailable in headless environments
  }

  return {
    wrongLogged: newErrors.length,
    skillsUpdated: Array.from(skillTallies.keys()),
  };
}

export async function readLmsErrorNotebook(studentId?: string): Promise<ClosedLoopErrorEntry[]> {
  try {
    const row = await idb.lmsBlobs.get(LMS_ERROR_NOTEBOOK_KEY);
    if (!row) return [];
    const list = JSON.parse(row.dataJson) as ClosedLoopErrorEntry[];
    if (!studentId) return list;
    const norm = studentId.trim().toUpperCase();
    return list.filter((x) => x.studentId === norm);
  } catch {
    return [];
  }
}

export async function readLmsSkillTelemetry(studentId?: string): Promise<ClosedLoopSkillStat[]> {
  try {
    const row = await idb.lmsBlobs.get(LMS_SKILL_TELEMETRY_KEY);
    if (!row) return [];
    const list = JSON.parse(row.dataJson) as ClosedLoopSkillStat[];
    if (!studentId) return list;
    const norm = studentId.trim().toUpperCase();
    return list.filter((x) => x.studentId === norm);
  } catch {
    return [];
  }
}

/**
 * Push a flagged psychometric question (wrongRate >= 65% or negative discrimination D < 0)
 * straight into `idb.auditFlags` so `/duyet-BankQ` surfaces it immediately.
 */
export async function flagPsychometricItemToBankQ(
  stat: PsychometricItemStats,
  examTitle: string,
  reportedBy: string,
  questionPreview = ''
): Promise<BankQAuditFlag> {
  const wrongRate = Math.max(0, Math.min(1, 1 - stat.difficultyP));
  const flag: BankQAuditFlag = {
    id: `psy_${stat.questionId}_${Date.now().toString(36)}`,
    questionId: stat.questionId,
    status: 'pending',
    severity: wrongRate >= 0.75 || stat.discriminationD < 0 ? 'high' : 'medium',
    topic: examTitle,
    errorType:
      stat.discriminationD < 0
        ? `Độ phân biệt âm (D = ${stat.discriminationD.toFixed(2)}) — nghi sai đáp án`
        : `Tỉ lệ sai cao (${Math.round(wrongRate * 100)}%, p = ${stat.difficultyP.toFixed(2)})`,
    issueDetail: `${stat.part} Câu ${stat.index}: ${questionPreview || stat.flagReason || 'Câu hỏi có chỉ số trắc nghiệm bất thường cần rà soát.'}`,
    wrongRate,
    reportedBy,
    checkedAt: new Date().toISOString(),
  };
  await idb.auditFlags.put(flag);
  return flag;
}
