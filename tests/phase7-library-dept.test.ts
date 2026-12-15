import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildParentProgressReport,
  daysSinceDate,
} from '@modules/dept/DeptControlTowerPanel';
import {
  buildCv5512DocumentHtml,
  buildDefaultDeptPlans,
} from '@modules/dept/DeptPlansPanel';
import { reconcileClassSbdList } from '@modules/dept/DeptRosterHonorPanel';
import { DEFAULT_LMS_STUDENTS } from '@modules/lms/lms-skills-data';
import {
  DEFAULT_CLOUD_CONFIG,
  EXTEST_CLOUD_PRESET,
  isSuperAdminEmail,
} from '@core/storage-config';
import type { ClassRosterRecord, SubmissionRecord } from '@core/types';

describe('Phase 7 — Library (library.html) & Department Admin (dept.html)', () => {
  it('generates Zalo and Formal parent progress reports and flags stalled students (>7 days)', () => {
    const stu = {
      ...DEFAULT_LMS_STUDENTS[0],
      directive: { text: 'Ôn kỹ S01 trước thứ 6', date: '2026-12-10', by: 'Tổ trưởng' },
    };
    const zalo = buildParentProgressReport(stu, 'zalo');
    const formal = buildParentProgressReport(stu, 'formal');

    expect(zalo).toContain(stu.name);
    expect(zalo).toContain('Ôn kỹ S01 trước thứ 6');
    expect(formal).toContain('TRƯỜNG TH - THCS - THPT THANH BÌNH');
    expect(formal).toContain(stu.className);

    const now = Date.parse('2026-12-15T00:00:00Z');
    expect(daysSinceDate('2026-12-01', now)).toBe(14);
    expect(daysSinceDate('2026-12-14', now)).toBe(1);
  });

  it('seeds PPCT/CV5512/CV7991 plans and exports XSS-safe CV 5512 lesson HTML', () => {
    const defaults = buildDefaultDeptPlans();
    expect(defaults.some((p) => p.kind === 'ppct')).toBe(true);
    expect(defaults.some((p) => p.kind === 'cv5512')).toBe(true);
    expect(defaults.some((p) => p.kind === 'cv7991_schedule')).toBe(true);

    const cv = defaults.find((p) => p.kind === 'cv5512')!;
    const html = buildCv5512DocumentHtml(cv, {
      objectives: 'Hiểu <script>alert(1)</script> cực trị',
      equipment: 'Bảng Trắng Vô Cực',
      act1Warmup: 'Khởi động',
      act2Knowledge: 'Hình thành kiến thức',
      act3Practice: 'Luyện tập',
      act4Application: 'Vận dụng',
    });
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('Hoạt động Khởi động');
    expect(html).toContain('Hoạt động Vận dụng');
  });

  it('reconciles class SBD rosters against exam submissions accurately', () => {
    const rosters: ClassRosterRecord[] = [
      {
        id: 'cls_12A1',
        name: '12A1',
        grade: '12',
        schoolYear: '2026-2027',
        students: [
          { sbd: 'TBS001', name: 'Nguyễn Văn A' },
          { sbd: 'TBS002', name: 'Trần Thị B' },
          { sbd: 'TBS003', name: 'Lê Văn C' },
        ],
        updatedAt: '2026-12-01T00:00:00Z',
      },
    ];
    const subs: SubmissionRecord[] = [
      {
        id: 'sub1',
        examCode: 'TOAN12_GK1',
        examTitle: 'Giữa kỳ 1 Toán 12',
        studentId: 'tbs001',
        studentName: 'Nguyễn Văn A',
        studentClass: '12A1',
        grade: '12',
        examMode: 'exam',
        attempt: 1,
        score: 8.5,
        scoreR1: 2.5,
        scoreR2: 3.5,
        scoreR3: 2.5,
        violations: 0,
        userChoices: {},
        submittedAt: '2026-12-10T00:00:00Z',
      },
      {
        id: 'sub2',
        examCode: 'TOAN12_GK1',
        examTitle: 'Giữa kỳ 1 Toán 12',
        studentId: 'TBS003',
        studentName: 'Lê Văn C',
        studentClass: '12A1',
        grade: '12',
        examMode: 'exam',
        attempt: 1,
        score: 9.25,
        scoreR1: 3.0,
        scoreR2: 3.75,
        scoreR3: 2.5,
        violations: 0,
        userChoices: {},
        submittedAt: '2026-12-10T00:00:00Z',
      },
    ];

    const res = reconcileClassSbdList(rosters, subs);
    expect(res[0].totalRoster).toBe(3);
    expect(res[0].submittedCount).toBe(2);
    expect(res[0].missingSbds).toEqual([{ sbd: 'TBS002', name: 'Trần Thị B' }]);
  });

  it('enforces dual SuperAdmin, cloud presets, zero plaintext password leaks, and strict iframe sandboxing', () => {
    expect(DEFAULT_CLOUD_CONFIG.firebase.projectId).toBe('cosodulieutbs');
    expect(EXTEST_CLOUD_PRESET.firebase.projectId).toBe('tpn123-cb59c');
    expect(isSuperAdminEmail('hungtoan135@gmail.com')).toBe(true);
    expect(isSuperAdminEmail('tailieutoantbs@gmail.com')).toBe(true);
    expect(isSuperAdminEmail('random@gmail.com')).toBe(false);

    const storagePanelSrc = fs.readFileSync(
      path.resolve('src/modules/dept/StorageAdminPanel.tsx'),
      'utf8'
    );
    expect(storagePanelSrc).not.toContain('Tbs@gv2026');
    expect(storagePanelSrc).not.toContain('TBS@Admin2026');

    const infoModalSrc = fs.readFileSync(
      path.resolve('src/modules/library/InfographicSkillModal.tsx'),
      'utf8'
    );
    expect(infoModalSrc).toContain('sandbox="allow-scripts allow-modals"');
    expect(infoModalSrc).not.toContain('allow-same-origin');
  });
});
