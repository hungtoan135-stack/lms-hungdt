import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LMS_PACKS,
  DEFAULT_LMS_STUDENTS,
  FOUNDATIONAL_SKILLS,
  SKILL_MAP,
  analyzeBottlenecks,
  computeStudentStage,
  generateProblemsForSkill,
  generateRemediationWorksheetHtml,
  validateLmsContentPack,
  type MasteryLevel,
} from '../src/modules/lms/lms-skills-data';

describe('Phase 4: Unified LMS (S01-S16, Prerequisite Graph, 3-Tier Generator & Worksheets)', () => {
  it('defines all 16 foundational skills S01..S16 with valid prerequisite DAG', () => {
    expect(FOUNDATIONAL_SKILLS.length).toBe(16);
    for (const sk of FOUNDATIONAL_SKILLS) {
      for (const p of sk.prereqs) {
        expect(SKILL_MAP[p]).toBeDefined();
      }
    }
  });

  it('traces root-cause bottleneck S01 ahead of downstream S16', () => {
    const mastery = DEFAULT_LMS_STUDENTS[0].mastery;
    const diags = analyzeBottlenecks(mastery);
    expect(diags.length).toBeGreaterThan(5);
    // S01 is Tier 0 and blocks almost the entire graph, so it MUST rank #1!
    expect(diags[0].skill.id).toBe('S01');
    expect(diags[0].blockedSkills.length).toBeGreaterThanOrEqual(8);
  });

  it('generates valid 3-tier seeded problem sets for ALL 16 skills (S01-S16)', () => {
    for (const sk of FOUNDATIONAL_SKILLS) {
      const p1 = generateProblemsForSkill(sk.id, 1);
      const p2 = generateProblemsForSkill(sk.id, 7);
      expect(p1.skill.id).toBe(sk.id);
      expect(p1.spotError.plainAnswer.length).toBeGreaterThan(0);
      expect(p1.guided.blanks.length).toBeGreaterThanOrEqual(2);
      p1.guided.blanks.forEach((b) => {
        expect(b.answer.length).toBeGreaterThan(0);
        expect(b.errorHint.length).toBeGreaterThan(5);
      });
      expect(p1.independent.length).toBe(2);
      // Determinism check for identical seed
      expect(generateProblemsForSkill(sk.id, 7)).toEqual(p2);
    }
  });

  it('computes 4-stage VCNV funnel accurately across mastery levels', () => {
    const allZero = Object.fromEntries(FOUNDATIONAL_SKILLS.map((s) => [s.id, 0 as MasteryLevel]));
    const allTwo = Object.fromEntries(FOUNDATIONAL_SKILLS.map((s) => [s.id, 2 as MasteryLevel]));
    expect(computeStudentStage(allZero, 3.5).stage).toBe(1);
    expect(computeStudentStage({ ...allZero, S01: 2, S02: 2, S03: 2 }, 5.5).stage).toBe(2);
    expect(computeStudentStage(allTwo, 7.0).stage).toBe(3);
    expect(computeStudentStage(allTwo, 8.5).stage).toBe(4);
  });

  it('validates mystudents-tbs-pack/v1 JSON packs and generates escaped A4 worksheets', () => {
    const ok = validateLmsContentPack(DEFAULT_LMS_PACKS[0]);
    expect(ok.ok).toBe(true);
    expect(ok.pack?.supportLessons.length).toBeGreaterThan(0);

    const bad = validateLmsContentPack({ packName: 'Empty', supportLessons: [], assessments: [] });
    expect(bad.ok).toBe(false);

    const html = generateRemediationWorksheetHtml({
      studentName: '<b>An</b>',
      className: '9A1',
      skillIds: ['S01', 'S04', 'S10'],
      seed: 3,
      includeAnswers: true,
    });
    expect(html).not.toContain('<b>An</b>');
    expect(html).toContain('&lt;b&gt;An&lt;/b&gt;');
    expect(html).toContain('[S01]');
    expect(html).toContain('[S10]');
  });
});
