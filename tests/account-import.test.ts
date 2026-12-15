import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import {
  STUDENT_TEMPLATE_CSV_NAME,
  STUDENT_TEMPLATE_XLSX_NAME,
  TEACHER_TEMPLATE_CSV_NAME,
  TEACHER_TEMPLATE_XLSX_NAME,
  mergeTeachersList,
  parseStudentsFromWorkbook,
  parseTeachersFromWorkbook,
} from '../src/core/account-excel-io';
import { sha256Hex } from '../src/core/storage-config';
import {
  buildClassZaloAnnouncement,
  buildEmailHtmlBody,
  buildExamDirectUrl,
  buildIndividualZaloMessage,
  buildMailtoBccUrl,
  buildZaloChatUrl,
  normalizeZaloPhone,
} from '../src/core/exam-dispatch';

const TEMPLATES_DIR = path.resolve(__dirname, '../public/templates');

describe('Account Upload Templates & Excel/CSV Parsers (Students & Teachers)', () => {
  it('ships all 4 ready-to-use .xlsx and .csv templates in public/templates/', () => {
    const expectedFiles = [
      STUDENT_TEMPLATE_XLSX_NAME,
      STUDENT_TEMPLATE_CSV_NAME,
      TEACHER_TEMPLATE_XLSX_NAME,
      TEACHER_TEMPLATE_CSV_NAME,
    ];
    for (const name of expectedFiles) {
      const fullPath = path.join(TEMPLATES_DIR, name);
      expect(fs.existsSync(fullPath), `Missing template: ${name}`).toBe(true);
      expect(fs.statSync(fullPath).size).toBeGreaterThan(200);
    }
  });

  it('round-trips the physical Student .xlsx and .csv templates with SHA-256 hashing and zero plaintext passwords', async () => {
    const hash123456 = await sha256Hex('123456');
    const hashTbs = await sha256Hex('TBS2026');

    for (const fileName of [STUDENT_TEMPLATE_XLSX_NAME, STUDENT_TEMPLATE_CSV_NAME]) {
      const bytes = fs.readFileSync(path.join(TEMPLATES_DIR, fileName));
      const res = await parseStudentsFromWorkbook(bytes);

      expect(res.students.length).toBe(6);
      expect(res.skipped).toBe(0);
      expect(res.classesFound).toEqual(['12A1', '11A2', '10A1', '9A1', '6A1']);

      const first = res.students[0];
      expect(first.id).toBe('HS12A101');
      expect(first.name).toBe('Nguyễn Minh Khang');
      expect(first.cls).toBe('12A1');
      expect(first.grade).toBe('12');
      expect(first.passwordHash).toBe(hash123456);
      expect(first.mustChangePassword).toBe(true);
      expect(first.email).toBe('khang.12a1.tbs@gmail.com');
      expect(first.phone).toBe('0901234501');
      expect(first.parentPhone).toBe('0918111201');
      expect(first.active).toBe(true);
      expect('password' in first).toBe(false);

      const third = res.students[2];
      expect(third.id).toBe('HS11A201');
      expect(third.passwordHash).toBe(hashTbs);
      expect('password' in third).toBe(false);
    }
  });

  it('round-trips the physical Teacher .xlsx and .csv templates with roles and assigned classes', () => {
    for (const fileName of [TEACHER_TEMPLATE_XLSX_NAME, TEACHER_TEMPLATE_CSV_NAME]) {
      const bytes = fs.readFileSync(path.join(TEMPLATES_DIR, fileName));
      const res = parseTeachersFromWorkbook(bytes);

      expect(res.teachers.length).toBe(5);
      expect(res.skipped).toBe(0);

      const lead = res.teachers[0];
      expect(lead.name).toBe('Đoàn Thế Hùng');
      expect(lead.email).toBe('hungtoan135@gmail.com');
      expect(lead.phone).toBe('0908123401');
      expect(lead.role).toBe('lead');
      expect(lead.accessCode).toBe('TBSLEAD01');
      expect(lead.assignedClasses).toEqual(['12A1', '12A2']);
      expect(lead.active).toBe(true);

      const teacher = res.teachers[2];
      expect(teacher.role).toBe('teacher');
      expect(teacher.assignedClasses).toEqual(['10A1', '10A2', '10A3']);
    }
  });

  it('handles accented Vietnamese headers, numeric phones missing leading 0, locked statuses, and teacher merging', async () => {
    const ws = XLSX.utils.json_to_sheet([
      {
        'Số báo danh': 'sbd 09a2 01',
        'Họ và tên': 'Phạm Văn Toàn',
        'Lớp': '9A2',
        'Mật khẩu': 'custom99',
        'SĐT Học sinh': 912345678, // Excel numeric cell without leading 0
        'Trạng thái': 'Tạm khóa',
      },
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'DS');
    const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;

    const res = await parseStudentsFromWorkbook(out);
    expect(res.students.length).toBe(1);
    expect(res.students[0].id).toBe('SBD09A201');
    expect(res.students[0].grade).toBe('9');
    expect(res.students[0].phone).toBe('0912345678');
    expect(res.students[0].active).toBe(false);
    expect(res.students[0].passwordHash).toBe(await sha256Hex('custom99'));

    const existing = [
      {
        id: 'orig_1',
        name: 'GV Cũ',
        email: 'gv.lanphuong.tbs@gmail.com',
        accessCode: 'OLD',
        department: 'Tổ Toán – Tin',
        role: 'teacher' as const,
        active: true,
      },
    ];
    const teaBytes = fs.readFileSync(path.join(TEMPLATES_DIR, TEACHER_TEMPLATE_XLSX_NAME));
    const parsedTeachers = parseTeachersFromWorkbook(teaBytes).teachers;
    const mergedRes = mergeTeachersList(existing, parsedTeachers);
    expect(mergedRes.updatedCount).toBe(1);
    expect(mergedRes.addedCount).toBe(4);
    expect(mergedRes.merged.find((t) => t.email === 'gv.lanphuong.tbs@gmail.com')?.id).toBe('orig_1');
  });

  it('builds valid Zalo chat URLs, personalized exam links, HTML email bodies, and mailto BCC links', () => {
    expect(normalizeZaloPhone('+84 901.234.501')).toBe('0901234501');
    expect(normalizeZaloPhone('918111201')).toBe('0918111201');
    expect(buildZaloChatUrl('0901 234 501')).toBe('https://zalo.me/0901234501');
    expect(buildZaloChatUrl('123')).toBeNull();

    const ctx = {
      meta: {
        code: 'CROZHE',
        title: 'Đề kiểm tra Tích phân 12',
        grade: '12',
        timeLimit: 45,
        examMode: 'exam' as const,
        requireAccount: true,
      },
      baseExamUrl: 'https://edumath-tbs.web.app/exam.html',
      roomPasswordPlain: 'TBS2026',
      customNote: 'Hoàn thành trước 21h00.',
    };

    const personalUrl = buildExamDirectUrl(ctx, { id: 'HS12A101', cls: '12A1' });
    expect(personalUrl).toBe('https://edumath-tbs.web.app/exam.html?code=CROZHE&sbd=HS12A101&cls=12A1');

    const groupMsg = buildClassZaloAnnouncement(ctx, '12A1');
    expect(groupMsg).toContain('TRƯỜNG TH-THCS-THPT THANH BÌNH');
    expect(groupMsg).toContain('CROZHE');
    expect(groupMsg).toContain('TBS2026');

    const parentMsg = buildIndividualZaloMessage(ctx, {
      id: 'HS12A101',
      name: 'Nguyễn Minh Khang',
      role: 'parent',
      cls: '12A1',
    });
    expect(parentMsg).toContain('Quý Phụ huynh');
    expect(parentMsg).toContain('sbd=HS12A101');

    const html = buildEmailHtmlBody(ctx, {
      id: 'HS12A101',
      name: '<script>alert(1)</script>',
      role: 'student',
      cls: '12A1',
    });
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('VÀO PHÒNG THI NGAY');

    const mailto = buildMailtoBccUrl(ctx, ['a@gmail.com', 'B@gmail.com', 'invalid'], '12A1');
    expect(mailto.startsWith('mailto:?')).toBe(true);
    expect(mailto).toContain('bcc=a%40gmail.com%2Cb%40gmail.com');
  });
});
