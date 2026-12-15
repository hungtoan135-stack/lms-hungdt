/**
 * =========================================================================
 * ACCOUNT EXCEL & CSV IMPORT / TEMPLATE ENGINE — EDUMATH TBS v5.0
 * =========================================================================
 * Provides canonical, ready-to-upload Excel (.xlsx) & UTF-8 BOM CSV (.csv)
 * templates and fault-tolerant Vietnamese parsers for BOTH:
 *   1. Student accounts (`StudentRecord` — hashed SHA-256 passwords, NEVER plaintext)
 *   2. Teacher accounts (`PortalTeacherAccount` — synced across index.html,
 *      dept.html, bankq.html & Cloud AuthorizedTeachers)
 * =========================================================================
 */

import * as XLSX from 'xlsx';
import { sha256Hex } from './storage-config';
import type { PortalTeacherAccount, StudentRecord } from './types';

export const STUDENT_TEMPLATE_XLSX_NAME = 'Mau_Cap_Tai_Khoan_Hoc_Sinh_TBS.xlsx';
export const STUDENT_TEMPLATE_CSV_NAME = 'Mau_Cap_Tai_Khoan_Hoc_Sinh_TBS.csv';
export const TEACHER_TEMPLATE_XLSX_NAME = 'Mau_Cap_Tai_Khoan_Giao_Vien_TBS.xlsx';
export const TEACHER_TEMPLATE_CSV_NAME = 'Mau_Cap_Tai_Khoan_Giao_Vien_TBS.csv';

export interface StudentTemplateRow {
  STT: number;
  MaHS: string;
  HoTen: string;
  Lop: string;
  Khoi: string;
  MatKhau: string;
  Email: string;
  SDT_HS: string;
  SDT_PH: string;
  TrangThai: string;
}

export interface TeacherTemplateRow {
  STT: number;
  HoTen: string;
  Email: string;
  SDT: string;
  MaTruyCap: string;
  ToChuyenMon: string;
  VaiTro: string;
  LopPhuTrach: string;
  TrangThai: string;
}

export interface StudentImportResult {
  students: StudentRecord[];
  skipped: number;
  warnings: string[];
  classesFound: string[];
}

export interface TeacherImportResult {
  teachers: PortalTeacherAccount[];
  skipped: number;
  warnings: string[];
}

export const STUDENT_TEMPLATE_SAMPLE_ROWS: StudentTemplateRow[] = [
  {
    STT: 1,
    MaHS: 'HS12A101',
    HoTen: 'Nguyễn Minh Khang',
    Lop: '12A1',
    Khoi: '12',
    MatKhau: '123456',
    Email: 'khang.12a1.tbs@gmail.com',
    SDT_HS: '0901234501',
    SDT_PH: '0918111201',
    TrangThai: 'Hoạt động',
  },
  {
    STT: 2,
    MaHS: 'HS12A102',
    HoTen: 'Trần Ngọc Bảo Hân',
    Lop: '12A1',
    Khoi: '12',
    MatKhau: '123456',
    Email: 'baohan.12a1.tbs@gmail.com',
    SDT_HS: '0901234502',
    SDT_PH: '0918111202',
    TrangThai: 'Hoạt động',
  },
  {
    STT: 3,
    MaHS: 'HS11A201',
    HoTen: 'Lê Hoàng Gia Bảo',
    Lop: '11A2',
    Khoi: '11',
    MatKhau: 'TBS2026',
    Email: 'giabao.11a2.tbs@gmail.com',
    SDT_HS: '0901234503',
    SDT_PH: '0918111203',
    TrangThai: 'Hoạt động',
  },
  {
    STT: 4,
    MaHS: 'HS10A101',
    HoTen: 'Phạm Quỳnh Anh',
    Lop: '10A1',
    Khoi: '10',
    MatKhau: '123456',
    Email: 'quynhanh.10a1.tbs@gmail.com',
    SDT_HS: '',
    SDT_PH: '0918111204',
    TrangThai: 'Hoạt động',
  },
  {
    STT: 5,
    MaHS: 'HS9A101',
    HoTen: 'Võ Đức Anh',
    Lop: '9A1',
    Khoi: '9',
    MatKhau: '123456',
    Email: '',
    SDT_HS: '',
    SDT_PH: '0918111205',
    TrangThai: 'Hoạt động',
  },
  {
    STT: 6,
    MaHS: 'HS6A101',
    HoTen: 'Đặng Thảo Vy',
    Lop: '6A1',
    Khoi: '6',
    MatKhau: '123456',
    Email: '',
    SDT_HS: '',
    SDT_PH: '0918111206',
    TrangThai: 'Hoạt động',
  },
];

export const TEACHER_TEMPLATE_SAMPLE_ROWS: TeacherTemplateRow[] = [
  {
    STT: 1,
    HoTen: 'Đoàn Thế Hùng',
    Email: 'hungtoan135@gmail.com',
    SDT: '0908123401',
    MaTruyCap: 'TBSLEAD01',
    ToChuyenMon: 'Tổ Toán – Tin',
    VaiTro: 'Tổ trưởng',
    LopPhuTrach: '12A1, 12A2',
    TrangThai: 'Hoạt động',
  },
  {
    STT: 2,
    HoTen: 'Nguyễn Thị Lan Phương',
    Email: 'gv.lanphuong.tbs@gmail.com',
    SDT: '0908123402',
    MaTruyCap: 'GVTOAN102',
    ToChuyenMon: 'Tổ Toán – Tin',
    VaiTro: 'Giáo viên',
    LopPhuTrach: '11A1, 11A2',
    TrangThai: 'Hoạt động',
  },
  {
    STT: 3,
    HoTen: 'Trần Quốc Bảo',
    Email: 'gv.quocbao.tbs@gmail.com',
    SDT: '0908123403',
    MaTruyCap: 'GVTOAN103',
    ToChuyenMon: 'Tổ Toán – Tin',
    VaiTro: 'Giáo viên',
    LopPhuTrach: '10A1, 10A2, 10A3',
    TrangThai: 'Hoạt động',
  },
  {
    STT: 4,
    HoTen: 'Lê Minh Tuấn',
    Email: 'gv.minhtuan.tbs@gmail.com',
    SDT: '0908123404',
    MaTruyCap: 'GVTIN104',
    ToChuyenMon: 'Tổ Toán – Tin',
    VaiTro: 'Giáo viên',
    LopPhuTrach: '8A1, 9A1',
    TrangThai: 'Hoạt động',
  },
  {
    STT: 5,
    HoTen: 'Phạm Thu Hà',
    Email: 'gv.thuha.tbs@gmail.com',
    SDT: '0908123405',
    MaTruyCap: 'GVTOAN105',
    ToChuyenMon: 'Tổ Toán – Tin',
    VaiTro: 'Giáo viên',
    LopPhuTrach: '6A1, 7A1',
    TrangThai: 'Hoạt động',
  },
];

// ==================== NORMALIZATION HELPERS ====================

export function normalizeColumnKey(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]/g, '');
}

function buildNormalizedRow(row: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(row)) {
    const nk = normalizeColumnKey(k);
    if (!nk) continue;
    const str = v === null || v === undefined ? '' : String(v).trim();
    if (str !== '' || !(nk in out)) {
      out[nk] = str;
    }
  }
  return out;
}

function pickField(normRow: Record<string, string>, aliases: string[]): string {
  for (const alias of aliases) {
    const val = normRow[alias];
    if (val !== undefined && val !== '') return val;
  }
  return '';
}

function parseActiveFlag(raw: string): boolean {
  if (!raw) return true;
  const n = normalizeColumnKey(raw);
  const inactiveTokens = new Set([
    '0',
    'false',
    'no',
    'khong',
    'khoa',
    'tamkhoa',
    'nghi',
    'nghihoc',
    'inactive',
    'locked',
    'disabled',
    'voihieu',
  ]);
  return !inactiveTokens.has(n);
}

function parseTeacherRole(raw: string): 'teacher' | 'lead' {
  const n = normalizeColumnKey(raw);
  if (
    n === 'lead' ||
    n.includes('totruong') ||
    n.includes('ttcm') ||
    n.includes('truongto') ||
    n.includes('truongnhom') ||
    n.includes('admin') ||
    n.includes('quanly')
  ) {
    return 'lead';
  }
  return 'teacher';
}

function inferGrade(cls: string, explicitGrade: string): string {
  const fromExplicit = explicitGrade.match(/\b(1[0-2]|[6-9])\b/)?.[1];
  if (fromExplicit) return fromExplicit;
  const fromCls = cls.match(/(1[0-2]|[6-9])/)?.[1];
  if (fromCls) return fromCls;
  return '12';
}

function sanitizePhone(raw: string): string | undefined {
  const cleaned = raw.replace(/[\s.\-()]/g, '').trim();
  if (!cleaned) return undefined;
  // Restore leading 0 stripped by Excel numeric formatting on 10-digit VN mobile numbers
  const restored = /^[35789]\d{8}$/.test(cleaned) ? `0${cleaned}` : cleaned;
  return restored.slice(0, 32);
}

function sanitizeStudentId(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/Đ/g, 'D')
    .replace(/[^A-Z0-9._-]/g, '')
    .slice(0, 64);
}

function selectDataSheetName(wb: XLSX.WorkBook): string | null {
  if (!wb.SheetNames.length) return null;
  const nonGuide = wb.SheetNames.find((name) => {
    const n = normalizeColumnKey(name);
    return !n.includes('huongdan') && !n.includes('guide') && !n.includes('readme');
  });
  return nonGuide || wb.SheetNames[0];
}

// ==================== PARSERS (XLSX / XLS / CSV) ====================

/**
 * Parse a student roster Excel (.xlsx/.xls) or UTF-8 CSV file into canonical `StudentRecord[]`.
 * Passwords are ALWAYS hashed with SHA-256 (`passwordHash`) — plaintext `password` is never emitted.
 */
export async function parseStudentsFromWorkbook(
  data: ArrayBuffer | Uint8Array,
  options?: { defaultPassword?: string; fallbackClass?: string; fallbackGrade?: string }
): Promise<StudentImportResult> {
  const defaultPassword = options?.defaultPassword ?? '123456';
  const fallbackClass = (options?.fallbackClass || '12A1').trim().toUpperCase();
  const fallbackGrade = options?.fallbackGrade || '';

  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  const wb = XLSX.read(bytes, { type: 'array', codepage: 65001 });
  const sheetName = selectDataSheetName(wb);
  if (!sheetName) {
    return { students: [], skipped: 0, warnings: ['Tệp không có trang tính (sheet) hợp lệ.'], classesFound: [] };
  }

  const ws = wb.Sheets[sheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });
  const defaultHash = await sha256Hex(defaultPassword);

  const byId = new Map<string, StudentRecord>();
  const classesSet = new Set<string>();
  const warnings: string[] = [];
  let skipped = 0;

  for (let i = 0; i < rawRows.length; i++) {
    const rowNum = i + 2; // +1 header, +1 1-based index
    const norm = buildNormalizedRow(rawRows[i]);

    const rawId = pickField(norm, ['mahs', 'sbd', 'sobaodanh', 'mahocsinh', 'studentid', 'id', 'code', 'taikhoan', 'username']);
    const rawName = pickField(norm, ['hoten', 'hovaten', 'tenhs', 'tenhocsinh', 'studentname', 'fullname', 'name', 'ten']);
    const rawCls = pickField(norm, ['lop', 'tenlop', 'classname', 'class', 'cls']);
    const rawGrade = pickField(norm, ['khoi', 'khoilop', 'grade']);
    const rawPass = pickField(norm, ['matkhau', 'matkhaubandau', 'matkhautam', 'mk', 'password', 'pass', 'pwd']);
    const rawEmail = pickField(norm, ['email', 'emailhs', 'emailhocsinh', 'emailph', 'gmail', 'mail']);
    const rawPhone = pickField(norm, ['sdths', 'sdthocsinh', 'sdt', 'sodienthoai', 'dienthoai', 'phone', 'studentphone', 'zalo']);
    const rawParentPhone = pickField(norm, ['sdtph', 'sdtphuhuynh', 'sodienthoaiphuhuynh', 'phuhuynh', 'parentphone', 'zaloph']);
    const rawStatus = pickField(norm, ['trangthai', 'status', 'active', 'kichhoat']);

    // Ignore blank or comment lines
    if (!rawId && !rawName) {
      skipped++;
      continue;
    }
    if (rawId.startsWith('#') || rawId.startsWith('//') || rawName.startsWith('#')) {
      skipped++;
      continue;
    }

    const cls = (rawCls || fallbackClass).trim().toUpperCase().slice(0, 32);
    const grade = inferGrade(cls, rawGrade || fallbackGrade).slice(0, 16);
    const id = sanitizeStudentId(rawId || `HS${cls}${String(i + 1).padStart(2, '0')}`);
    const name = (rawName || id).trim().slice(0, 120);

    if (!id) {
      skipped++;
      warnings.push(`Dòng ${rowNum}: Không xác định được Mã HS / SBD hợp lệ.`);
      continue;
    }

    const passwordHash = rawPass ? await sha256Hex(rawPass) : defaultHash;
    const cleanEmail = rawEmail.trim().toLowerCase();
    const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) ? cleanEmail.slice(0, 120) : undefined;
    const phone = sanitizePhone(rawPhone);
    const parentPhone = sanitizePhone(rawParentPhone);
    const active = parseActiveFlag(rawStatus);

    const record: StudentRecord = {
      id,
      name,
      cls,
      grade,
      passwordHash,
      mustChangePassword: true,
      active,
      updatedAt: new Date().toISOString(),
    };
    if (email) record.email = email;
    if (phone) record.phone = phone;
    if (parentPhone) record.parentPhone = parentPhone;

    byId.set(id, record);
    if (cls) classesSet.add(cls);
  }

  return {
    students: Array.from(byId.values()),
    skipped,
    warnings,
    classesFound: Array.from(classesSet),
  };
}

/**
 * Parse a teacher roster Excel (.xlsx/.xls) or UTF-8 CSV file into canonical `PortalTeacherAccount[]`.
 */
export function parseTeachersFromWorkbook(data: ArrayBuffer | Uint8Array): TeacherImportResult {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  const wb = XLSX.read(bytes, { type: 'array', codepage: 65001 });
  const sheetName = selectDataSheetName(wb);
  if (!sheetName) {
    return { teachers: [], skipped: 0, warnings: ['Tệp không có trang tính (sheet) hợp lệ.'] };
  }

  const ws = wb.Sheets[sheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });

  const byEmail = new Map<string, PortalTeacherAccount>();
  const warnings: string[] = [];
  let skipped = 0;

  for (let i = 0; i < rawRows.length; i++) {
    const rowNum = i + 2;
    const norm = buildNormalizedRow(rawRows[i]);

    const rawName = pickField(norm, ['hoten', 'hovaten', 'tengv', 'tengiaovien', 'giaovien', 'fullname', 'name']);
    const rawEmail = pickField(norm, ['email', 'gmail', 'emailgoogle', 'mail', 'taikhoan']);
    const rawPhone = pickField(norm, ['sdt', 'sdtgv', 'sodienthoai', 'dienthoai', 'phone', 'zalo', 'sdtzalo']);
    const rawCode = pickField(norm, ['matruycap', 'macap', 'accesscode', 'magv', 'magiaovien', 'code', 'pin', 'matkhau']);
    const rawDept = pickField(norm, ['tochuyenmon', 'bomon', 'to', 'department', 'dept', 'mon']);
    const rawRole = pickField(norm, ['vaitro', 'chucvu', 'quyen', 'role']);
    const rawClasses = pickField(norm, ['lopphutrach', 'lopday', 'cacloplienquan', 'assignedclasses', 'classes', 'lop']);
    const rawStatus = pickField(norm, ['trangthai', 'status', 'active', 'kichhoat']);

    if (!rawName && !rawEmail) {
      skipped++;
      continue;
    }
    if (rawName.startsWith('#') || rawEmail.startsWith('#')) {
      skipped++;
      continue;
    }

    const email = rawEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      skipped++;
      warnings.push(`Dòng ${rowNum} (${rawName || 'không tên'}): Email "${rawEmail || '(trống)'}" không hợp lệ.`);
      continue;
    }

    const name = (rawName || email.split('@')[0]).trim().slice(0, 120);
    const accessCode = (rawCode || `GV${String(101 + i)}TBS`).trim().toUpperCase().slice(0, 32);
    const department = (rawDept || 'Tổ Toán – Tin').trim().slice(0, 80);
    const role = parseTeacherRole(rawRole);
    const assignedClasses = rawClasses
      ? rawClasses
          .split(/[,;|/]+/)
          .map((c) => c.trim().toUpperCase())
          .filter(Boolean)
      : [];
    const active = parseActiveFlag(rawStatus);
    const phone = sanitizePhone(rawPhone);

    byEmail.set(email, {
      id: `gv_${email.replace(/[^a-z0-9]/g, '_').slice(0, 32)}`,
      name,
      email,
      ...(phone ? { phone } : {}),
      accessCode,
      department,
      role,
      assignedClasses: assignedClasses.length ? assignedClasses : undefined,
      active,
    });
  }

  return {
    teachers: Array.from(byEmail.values()),
    skipped,
    warnings,
  };
}

/**
 * Merge imported teachers into an existing portal teachers array (matching by lowercase email).
 */
export function mergeTeachersList(
  existing: PortalTeacherAccount[],
  incoming: PortalTeacherAccount[]
): { merged: PortalTeacherAccount[]; addedCount: number; updatedCount: number } {
  const byEmail = new Map<string, PortalTeacherAccount>();
  existing.forEach((t) => byEmail.set(t.email.trim().toLowerCase(), t));

  let addedCount = 0;
  let updatedCount = 0;

  incoming.forEach((t) => {
    const key = t.email.trim().toLowerCase();
    const prev = byEmail.get(key);
    if (prev) {
      updatedCount++;
      byEmail.set(key, {
        ...prev,
        ...t,
        id: prev.id,
      });
    } else {
      addedCount++;
      byEmail.set(key, t);
    }
  });

  return {
    merged: Array.from(byEmail.values()),
    addedCount,
    updatedCount,
  };
}

// ==================== TEMPLATE WORKBOOK & CSV GENERATORS ====================

export function buildStudentTemplateWorkbook(rows: StudentTemplateRow[] = STUDENT_TEMPLATE_SAMPLE_ROWS): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();

  const dataSheet = XLSX.utils.json_to_sheet(rows);
  dataSheet['!cols'] = [
    { wch: 6 },  // STT
    { wch: 14 }, // MaHS
    { wch: 26 }, // HoTen
    { wch: 10 }, // Lop
    { wch: 8 },  // Khoi
    { wch: 14 }, // MatKhau
    { wch: 28 }, // Email
    { wch: 15 }, // SDT_HS
    { wch: 15 }, // SDT_PH
    { wch: 14 }, // TrangThai
  ];
  XLSX.utils.book_append_sheet(wb, dataSheet, 'DanhSach_HocSinh');

  const guideRows = [
    { Muc: 'Trường', BatBuoc: 'Bắt buộc?', QuyCach: 'Mô tả & Ví dụ nhập liệu (Trường TH-THCS-THPT Thanh Bình)' },
    { Muc: 'STT', BatBuoc: 'Không', QuyCach: 'Số thứ tự (1, 2, 3...) — chỉ dùng để dễ theo dõi.' },
    { Muc: 'MaHS', BatBuoc: 'Nên có (Khóa chính)', QuyCach: 'Mã học sinh hoặc Số báo danh duy nhất, không dấu, không khoảng trắng. VD: HS12A101, SBD001.' },
    { Muc: 'HoTen', BatBuoc: 'Bắt buộc', QuyCach: 'Họ và tên đầy đủ của học sinh (tiếng Việt có dấu). VD: Nguyễn Minh Khang.' },
    { Muc: 'Lop', BatBuoc: 'Bắt buộc', QuyCach: 'Tên lớp học (VD: 12A1, 11A2, 9A1, 6A1). Nếu tệp có nhiều lớp, hệ thống tự tạo từng lớp.' },
    { Muc: 'Khoi', BatBuoc: 'Tự suy luận', QuyCach: 'Khối lớp từ 6 đến 12. Nếu bỏ trống, hệ thống tự lấy theo cột Lop (VD: 11A2 -> 11).' },
    { Muc: 'MatKhau', BatBuoc: 'Tùy chọn', QuyCach: 'Mật khẩu khởi tạo (mặc định 123456 nếu để trống). Khi upload hệ thống tự băm SHA-256 an toàn và yêu cầu HS đổi khi đăng nhập lần đầu.' },
    { Muc: 'Email', BatBuoc: 'Tùy chọn', QuyCach: 'Email học sinh hoặc phụ huynh (dùng để gửi mã đề & link vào phòng thi trực tiếp qua Email tự động).' },
    { Muc: 'SDT_HS', BatBuoc: 'Tùy chọn', QuyCach: 'Số điện thoại / Zalo học sinh (định dạng Text để giữ số 0 đầu). Dùng mở chat Zalo 1-click.' },
    { Muc: 'SDT_PH', BatBuoc: 'Tùy chọn', QuyCach: 'Số điện thoại / Zalo phụ huynh để gửi mã đề hoặc báo điểm. VD: 0918111201.' },
    { Muc: 'TrangThai', BatBuoc: 'Tùy chọn', QuyCach: 'Nhập "Hoạt động" (mặc định) hoặc "Tạm khóa" nếu muốn khóa tài khoản.' },
    { Muc: 'NƠI UPLOAD', BatBuoc: 'Hướng dẫn', QuyCach: '1) Tổ Chuyên Môn (dept.html) → Tab "Lớp / HS / GV" → Nút "Nhập Excel/CSV HS" | 2) BankQ Studio (bankq.html) → Tab "Học sinh" → Nút "Nhập Excel/CSV".' },
  ];
  const guideSheet = XLSX.utils.json_to_sheet(guideRows);
  guideSheet['!cols'] = [{ wch: 16 }, { wch: 20 }, { wch: 95 }];
  XLSX.utils.book_append_sheet(wb, guideSheet, 'Huong_Dan_Nhap_Lieu');

  return wb;
}

export function buildTeacherTemplateWorkbook(rows: TeacherTemplateRow[] = TEACHER_TEMPLATE_SAMPLE_ROWS): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();

  const dataSheet = XLSX.utils.json_to_sheet(rows);
  dataSheet['!cols'] = [
    { wch: 6 },  // STT
    { wch: 26 }, // HoTen
    { wch: 30 }, // Email
    { wch: 15 }, // SDT
    { wch: 14 }, // MaTruyCap
    { wch: 18 }, // ToChuyenMon
    { wch: 14 }, // VaiTro
    { wch: 22 }, // LopPhuTrach
    { wch: 14 }, // TrangThai
  ];
  XLSX.utils.book_append_sheet(wb, dataSheet, 'DanhSach_GiaoVien');

  const guideRows = [
    { Muc: 'Trường', BatBuoc: 'Bắt buộc?', QuyCach: 'Mô tả & Ví dụ nhập liệu (Tổ Toán – Tin • Trường TH-THCS-THPT Thanh Bình)' },
    { Muc: 'STT', BatBuoc: 'Không', QuyCach: 'Số thứ tự (1, 2, 3...).' },
    { Muc: 'HoTen', BatBuoc: 'Bắt buộc', QuyCach: 'Họ và tên giáo viên (VD: Đoàn Thế Hùng, Nguyễn Thị Lan Phương).' },
    { Muc: 'Email', BatBuoc: 'Bắt buộc (Khóa chính)', QuyCach: 'Địa chỉ Google Email (@gmail.com) dùng đăng nhập SSO Google OAuth và nhận mã đề qua Email tự động.' },
    { Muc: 'SDT', BatBuoc: 'Tùy chọn', QuyCach: 'Số điện thoại / Zalo giáo viên (dùng chia sẻ mã đề nhanh qua Zalo 1-click). VD: 0908123401.' },
    { Muc: 'MaTruyCap', BatBuoc: 'Tùy chọn', QuyCach: 'Mã truy cập nhanh dành cho giáo viên (nếu trống hệ thống tự cấp mã dạng GV101TBS).' },
    { Muc: 'ToChuyenMon', BatBuoc: 'Tùy chọn', QuyCach: 'Tên tổ chuyên môn (mặc định "Tổ Toán – Tin").' },
    { Muc: 'VaiTro', BatBuoc: 'Tùy chọn', QuyCach: 'Nhập "Giáo viên" (mặc định) hoặc "Tổ trưởng" (tương đương role = lead).' },
    { Muc: 'LopPhuTrach', BatBuoc: 'Tùy chọn', QuyCach: 'Danh sách lớp giảng dạy, ngăn cách bằng dấu phẩy. VD: 12A1, 12A2.' },
    { Muc: 'TrangThai', BatBuoc: 'Tùy chọn', QuyCach: 'Nhập "Hoạt động" (mặc định) hoặc "Tạm khóa" để tạm thu hồi quyền.' },
    { Muc: 'NƠI UPLOAD', BatBuoc: 'Hướng dẫn', QuyCach: '1) Cổng chính (index.html) → Trung tâm Quản trị → Tab "Giáo viên" → Nút "Nhập Excel/CSV GV" | 2) Tổ Chuyên Môn (dept.html) → Tab "Lớp / HS / GV" → Nút "Nhập Excel/CSV GV" | 3) BankQ (bankq.html) → Tab "Phân quyền".' },
  ];
  const guideSheet = XLSX.utils.json_to_sheet(guideRows);
  guideSheet['!cols'] = [{ wch: 16 }, { wch: 22 }, { wch: 100 }];
  XLSX.utils.book_append_sheet(wb, guideSheet, 'Huong_Dan_Nhap_Lieu');

  return wb;
}

function escapeCsvCell(val: unknown): string {
  const s = String(val ?? '');
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function rowsToUtf8BomCsv<T extends object>(rows: T[]): string {
  if (!rows.length) return '\uFEFF';
  const headers = Object.keys(rows[0]) as Array<keyof T>;
  const lines = [
    headers.map((h) => escapeCsvCell(String(h))).join(','),
    ...rows.map((r) => headers.map((h) => escapeCsvCell(r[h])).join(',')),
  ];
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

export function buildStudentTemplateCsv(rows: StudentTemplateRow[] = STUDENT_TEMPLATE_SAMPLE_ROWS): string {
  return rowsToUtf8BomCsv(rows);
}

export function buildTeacherTemplateCsv(rows: TeacherTemplateRow[] = TEACHER_TEMPLATE_SAMPLE_ROWS): string {
  return rowsToUtf8BomCsv(rows);
}

function triggerBlobDownload(content: BlobPart, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadStudentTemplateXlsx(): void {
  const wb = buildStudentTemplateWorkbook();
  XLSX.writeFile(wb, STUDENT_TEMPLATE_XLSX_NAME);
}

export function downloadStudentTemplateCsv(): void {
  triggerBlobDownload(buildStudentTemplateCsv(), STUDENT_TEMPLATE_CSV_NAME, 'text/csv;charset=utf-8;');
}

export function downloadTeacherTemplateXlsx(): void {
  const wb = buildTeacherTemplateWorkbook();
  XLSX.writeFile(wb, TEACHER_TEMPLATE_XLSX_NAME);
}

export function downloadTeacherTemplateCsv(): void {
  triggerBlobDownload(buildTeacherTemplateCsv(), TEACHER_TEMPLATE_CSV_NAME, 'text/csv;charset=utf-8;');
}
