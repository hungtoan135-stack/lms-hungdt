/**
 * =========================================================================
 * DEPT ROSTER & UNIFIED HONOR BOARD PANEL (App 6 — Lớp/HS/GV & Bảng Vàng)
 * =========================================================================
 *  - Mode 'roster':
 *      * 2-way synced Teachers list with `index.html` (`loadPortalState`/`savePortalState`)
 *      * Class Roster & SBD Reconciliation persisted in `idb.classRosters`
 *        (zero legacy Firebase/LS sync loops!) + `TBSDAL.saveStudentsBatch()`
 *      * Excel (.xlsx) import & export of student rosters
 *  - Mode 'honor':
 *      * Unified Telemetry across Exams (TT22 Tốt/Khá/Đạt/CĐ), 14 Games,
 *        MathForge 3D XP, and BankQ Audit Flags
 *      * Season Reset & Hall of Fame Archiving (`idb.lmsBlobs`)
 * =========================================================================
 */

import React, { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Archive,
  Award,
  CheckCircle2,
  Crown,
  Download,
  Flag,
  Plus,
  RefreshCw,
  Trash2,
  Trophy,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import { idb, type GameResultRow, type MathForgeUserRow } from '@core/idb-store';
import { TBSDAL } from '@core/firebase-dal';
import { SUPER_ADMIN_EMAILS } from '@core/storage-config';
import {
  downloadStudentTemplateXlsx,
  downloadTeacherTemplateXlsx,
  mergeTeachersList,
  parseStudentsFromWorkbook,
  parseTeachersFromWorkbook,
} from '@core/account-excel-io';
import { loadPortalState, navigateToSubApp, savePortalState } from '@core/sync-bus';
import { classifyTT22 } from '@core/grading-engine';
import type {
  BankQAuditFlag,
  ClassRosterRecord,
  PortalStateConfig,
  PortalTeacherAccount,
  SubmissionRecord,
} from '@core/types';
import { useAuthStore } from '@/stores/auth-store';
import { useWorkspaceStore } from '@/stores/workspace-store';

const SEASON_ARCHIVE_KEY = 'tbs_dept_season_archives_v5';

export interface SeasonArchiveEntry {
  id: string;
  seasonName: string;
  archivedAt: string;
  archivedBy: string;
  totalSubmissions: number;
  totalGames: number;
  topStudents: Array<{ name: string; cls: string; score: number; source: string }>;
}

export function reconcileClassSbdList(
  rosters: ClassRosterRecord[],
  submissions: SubmissionRecord[]
): Array<{
  className: string;
  totalRoster: number;
  submittedCount: number;
  missingSbds: Array<{ sbd: string; name: string }>;
}> {
  const submittedSet = new Set(
    submissions.map((s) => String(s.studentId || '').trim().toUpperCase()).filter(Boolean)
  );
  return rosters.map((r) => {
    const missing = r.students.filter(
      (st) => !submittedSet.has(String(st.sbd || '').trim().toUpperCase())
    );
    return {
      className: r.name,
      totalRoster: r.students.length,
      submittedCount: r.students.length - missing.length,
      missingSbds: missing.map((m) => ({ sbd: m.sbd, name: m.name })),
    };
  });
}

export const DeptRosterHonorPanel: React.FC<{ mode: 'roster' | 'honor' }> = ({ mode }) => {
  const { session } = useAuthStore();
  const { toast } = useWorkspaceStore();

  // Roster state
  const [portal, setPortal] = useState<PortalStateConfig>(() => loadPortalState());
  const [rosters, setRosters] = useState<ClassRosterRecord[]>([]);
  const [newClassName, setNewClassName] = useState('');
  const [newClassGrade, setNewClassGrade] = useState('12');
  const [selectedRosterId, setSelectedRosterId] = useState<string>('');
  const [bulkStudentsText, setBulkStudentsText] = useState('');

  // New teacher form
  const [tName, setTName] = useState('');
  const [tEmail, setTEmail] = useState('');
  const [tCode, setTCode] = useState('');

  // Honor & Telemetry state
  const [submissions, setSubmissions] = useState<SubmissionRecord[]>([]);
  const [gameResults, setGameResults] = useState<GameResultRow[]>([]);
  const [forgeUsers, setForgeUsers] = useState<MathForgeUserRow[]>([]);
  const [auditFlags, setAuditFlags] = useState<BankQAuditFlag[]>([]);
  const [seasonArchives, setSeasonArchives] = useState<SeasonArchiveEntry[]>([]);
  const [seasonName, setSeasonName] = useState('Học kỳ I · Năm học 2026–2027');

  const refreshData = async () => {
    const [rList, localSubs, cloudSubs, gRes, fUsers, flags, archRow] = await Promise.all([
      idb.classRosters.toArray().catch(() => []),
      idb.submissions.toArray().catch(() => []),
      TBSDAL.listSubmissions(300).catch(() => []),
      idb.gameResults.toArray().catch(() => []),
      idb.mathForgeUsers.toArray().catch(() => []),
      idb.auditFlags.toArray().catch(() => []),
      idb.lmsBlobs.get(SEASON_ARCHIVE_KEY).catch(() => undefined),
    ]);
    setRosters(rList);
    if (rList.length && !selectedRosterId) setSelectedRosterId(rList[0].id);

    // Deduplicate submissions by id
    const subMap = new Map<string, SubmissionRecord>();
    [...localSubs, ...cloudSubs].forEach((s) => subMap.set(s.id, s));
    setSubmissions(Array.from(subMap.values()));

    setGameResults(gRes.sort((a, b) => b.at.localeCompare(a.at)));
    setForgeUsers(fUsers.sort((a, b) => (b.xp || 0) - (a.xp || 0)));
    setAuditFlags(flags);
    if (archRow?.dataJson) {
      try {
        setSeasonArchives(JSON.parse(archRow.dataJson) as SeasonArchiveEntry[]);
      } catch {}
    }
  };

  useEffect(() => {
    refreshData();
  }, []);

  const handleAddTeacher = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tName.trim() || !tEmail.trim()) {
      toast('Nhập đầy đủ Họ tên và Email giáo viên.', 'warning');
      return;
    }
    const nextTeacher: PortalTeacherAccount = {
      id: `gv_${Date.now().toString(36)}`,
      name: tName.trim(),
      email: tEmail.trim().toLowerCase(),
      accessCode: tCode.trim() || `GV${Math.floor(1000 + Math.random() * 9000)}`,
      department: 'Tổ Toán – Tin',
      role: 'teacher',
      active: true,
    };
    const nextPortal: PortalStateConfig = {
      ...portal,
      teachers: [nextTeacher, ...portal.teachers],
    };
    setPortal(nextPortal);
    savePortalState(nextPortal);
    setTName('');
    setTEmail('');
    setTCode('');
    toast('✅ Đã thêm Giáo viên — đồng bộ ngay về Cổng chính index.html!', 'success');
  };

  const handleRemoveTeacher = (id: string) => {
    const nextPortal: PortalStateConfig = {
      ...portal,
      teachers: portal.teachers.filter((t) => t.id !== id),
    };
    setPortal(nextPortal);
    savePortalState(nextPortal);
    toast('Đã gỡ tài khoản giáo viên khỏi danh sách.', 'info');
  };

  const handleImportTeachersExcel = async (file: File) => {
    try {
      const buf = await file.arrayBuffer();
      const res = parseTeachersFromWorkbook(buf);
      if (!res.teachers.length) {
        toast(res.warnings[0] || 'Không đọc được danh sách giáo viên (cần cột Email & HoTen).', 'warning');
        return;
      }
      const { merged, addedCount, updatedCount } = mergeTeachersList(portal.teachers, res.teachers);
      const nextPortal: PortalStateConfig = { ...portal, teachers: merged };
      setPortal(nextPortal);
      savePortalState(nextPortal);
      const activeEmails = Array.from(
        new Set([...SUPER_ADMIN_EMAILS, ...merged.filter((t) => t.active).map((t) => t.email.toLowerCase())])
      );
      TBSDAL.saveAuthorizedTeachers(activeEmails).catch(() => {});
      toast(
        `📊 Đã nhập ${res.teachers.length} giáo viên (+${addedCount} mới, ${updatedCount} cập nhật) & đồng bộ về index.html!`,
        'success'
      );
    } catch {
      toast('Lỗi đọc tệp Excel/CSV danh sách giáo viên.', 'error');
    }
  };

  const handleCreateClassRoster = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClassName.trim()) return;
    const rec: ClassRosterRecord = {
      id: `cls_${newClassName.trim().toUpperCase().replace(/\s+/g, '_')}`,
      name: newClassName.trim().toUpperCase(),
      grade: newClassGrade,
      schoolYear: '2026-2027',
      students: [],
      updatedAt: new Date().toISOString(),
    };
    await idb.classRosters.put(rec);
    setNewClassName('');
    setSelectedRosterId(rec.id);
    await refreshData();
    toast(`✅ Đã tạo lớp ${rec.name}!`, 'success');
  };

  const activeRoster = rosters.find((r) => r.id === selectedRosterId) || rosters[0] || null;

  const handleAppendStudentsBulk = async () => {
    if (!activeRoster || !bulkStudentsText.trim()) return;
    const lines = bulkStudentsText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const parsed = lines.map((line, idx) => {
      const parts = line.split(/[,\t;|]+/).map((p) => p.trim());
      const sbd = parts[0] || `${activeRoster.name}_${String(activeRoster.students.length + idx + 1).padStart(2, '0')}`;
      const name = parts[1] || parts[0] || `Học sinh ${idx + 1}`;
      return { sbd: sbd.toUpperCase(), name };
    });
    const map = new Map(activeRoster.students.map((s) => [s.sbd.toUpperCase(), s]));
    parsed.forEach((p) => map.set(p.sbd, p));
    const updated: ClassRosterRecord = {
      ...activeRoster,
      students: Array.from(map.values()),
      updatedAt: new Date().toISOString(),
    };
    await idb.classRosters.put(updated);
    // Sync batch to TBSDAL so Exam & Live Arena recognize students
    await TBSDAL.saveStudentsBatch(
      parsed.map((p) => ({
        id: p.sbd,
        name: p.name,
        cls: activeRoster.name,
        grade: activeRoster.grade,
        active: true,
      }))
    ).catch(() => {});
    setBulkStudentsText('');
    await refreshData();
    toast(`✅ Đã nạp ${parsed.length} học sinh vào lớp ${activeRoster.name} & đồng bộ Cloud!`, 'success');
  };

  const handleImportRosterExcel = async (file: File) => {
    try {
      const buf = await file.arrayBuffer();
      const res = await parseStudentsFromWorkbook(buf, {
        fallbackClass: activeRoster?.name || '12A1',
        fallbackGrade: activeRoster?.grade || '12',
      });
      if (!res.students.length) {
        toast(res.warnings[0] || 'Không đọc được cột HoTen / MaHS trong tệp Excel/CSV.', 'warning');
        return;
      }

      // Group imported students by class so multi-class workbooks auto-create/update every class!
      const grouped = new Map<string, { grade: string; students: Array<{ sbd: string; name: string }> }>();
      res.students.forEach((stu) => {
        const clsName = (stu.cls || activeRoster?.name || '12A1').toUpperCase();
        const entry = grouped.get(clsName) || { grade: stu.grade || '12', students: [] };
        entry.students.push({ sbd: stu.id, name: stu.name });
        grouped.set(clsName, entry);
      });

      const existingByName = new Map(rosters.map((r) => [r.name.toUpperCase(), r]));
      let lastRosterId = activeRoster?.id || '';

      for (const [clsName, info] of grouped.entries()) {
        const prev = existingByName.get(clsName);
        const rosterId = prev?.id || `cls_${clsName.replace(/\s+/g, '_')}`;
        const studentMap = new Map((prev?.students || []).map((s) => [s.sbd.toUpperCase(), s]));
        info.students.forEach((s) => studentMap.set(s.sbd.toUpperCase(), s));
        await idb.classRosters.put({
          id: rosterId,
          name: clsName,
          grade: prev?.grade || info.grade,
          schoolYear: prev?.schoolYear || '2026-2027',
          students: Array.from(studentMap.values()),
          updatedAt: new Date().toISOString(),
        });
        if (!lastRosterId) lastRosterId = rosterId;
      }

      await TBSDAL.saveStudentsBatch(res.students).catch(() => {});
      if (lastRosterId && !selectedRosterId) setSelectedRosterId(lastRosterId);
      await refreshData();
      toast(
        `📊 Đã cấp/cập nhật ${res.students.length} tài khoản HS (${grouped.size} lớp • SHA-256) & đồng bộ Cloud!`,
        'success'
      );
    } catch {
      toast('Lỗi đọc tệp Excel/CSV danh sách học sinh.', 'error');
    }
  };

  const handleExportRosterExcel = () => {
    if (!activeRoster) return;
    const ws = XLSX.utils.json_to_sheet(
      activeRoster.students.map((s, i) => ({
        STT: i + 1,
        SBD: s.sbd,
        HoTen: s.name,
        Lop: activeRoster.name,
        Khoi: activeRoster.grade,
      }))
    );
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, activeRoster.name);
    XLSX.writeFile(wb, `Danh_Sach_Lop_${activeRoster.name}.xlsx`);
  };

  const reconciliation = useMemo(
    () => reconcileClassSbdList(rosters, submissions),
    [rosters, submissions]
  );

  // TT22 distribution across all submissions
  const tt22Stats = useMemo(() => {
    const counts = { Tốt: 0, Khá: 0, Đạt: 0, 'Chưa đạt': 0 };
    submissions.forEach((s) => {
      const tier = classifyTT22(s.score || 0);
      counts[tier] += 1;
    });
    return counts;
  }, [submissions]);

  const topExamSubmissions = useMemo(
    () => [...submissions].sort((a, b) => (b.score || 0) - (a.score || 0)).slice(0, 15),
    [submissions]
  );

  const handleArchiveSeason = async () => {
    const topStudents = [
      ...topExamSubmissions.slice(0, 5).map((s) => ({
        name: s.studentName || s.studentId,
        cls: s.studentClass || '—',
        score: s.score,
        source: `Thi ${s.examCode}`,
      })),
      ...forgeUsers.slice(0, 5).map((f) => ({
        name: f.displayName || f.userKey,
        cls: f.cls || '—',
        score: f.xp || 0,
        source: 'MathForge 3D XP',
      })),
    ];
    const entry: SeasonArchiveEntry = {
      id: `season_${Date.now().toString(36)}`,
      seasonName: seasonName.trim() || 'Mùa giải TBS',
      archivedAt: new Date().toISOString(),
      archivedBy: session?.displayName || 'Admin',
      totalSubmissions: submissions.length,
      totalGames: gameResults.length,
      topStudents,
    };
    const next = [entry, ...seasonArchives].slice(0, 20);
    setSeasonArchives(next);
    await idb.lmsBlobs.put({
      key: SEASON_ARCHIVE_KEY,
      dataJson: JSON.stringify(next),
      updatedAt: new Date().toISOString(),
    });
    toast(`🏆 Đã chốt lưu trữ mùa giải "${entry.seasonName}" vào Hall of Fame!`, 'success');
  };

  if (mode === 'roster') {
    return (
      <div className="space-y-5 text-xs">
        {/* Teachers 2-way synced with index.html */}
        <div className="tbs-glass rounded-3xl p-5 space-y-3 border-t-4 border-indigo-600">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-black text-sm flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-indigo-600" /> Danh Sách Giáo Viên Tổ Toán – Tin (Đồng bộ 2 chiều với index.html)
            </h2>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-bold text-slate-500 mr-1">{portal.teachers.length} giáo viên</span>
              <button
                type="button"
                onClick={downloadTeacherTemplateXlsx}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Download className="w-3.5 h-3.5 text-emerald-600" /> Tải mẫu GV (.xlsx)
              </button>
              <label className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer">
                <Upload className="w-3.5 h-3.5" /> Nhập Excel/CSV GV
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleImportTeachersExcel(f);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          </div>
          <form onSubmit={handleAddTeacher} className="flex flex-wrap gap-2">
            <input value={tName} onChange={(e) => setTName(e.target.value)} placeholder="Họ tên giáo viên..." className="flex-1 min-w-[160px] px-3 py-1.5 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900" />
            <input value={tEmail} onChange={(e) => setTEmail(e.target.value)} placeholder="Email Google (@gmail.com)..." className="flex-1 min-w-[180px] px-3 py-1.5 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900" />
            <input value={tCode} onChange={(e) => setTCode(e.target.value)} placeholder="Mã truy cập (tùy chọn)..." className="w-40 px-3 py-1.5 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 font-mono" />
            <button type="submit" className="px-4 py-1.5 rounded-xl tbs-btn-primary font-extrabold inline-flex items-center gap-1">
              <Plus className="w-3.5 h-3.5" /> Thêm GV
            </button>
          </form>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {portal.teachers.map((t) => (
              <div key={t.id} className="p-3 rounded-2xl border dark:border-slate-800 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-black truncate flex items-center gap-1.5">
                    <span>{t.name}</span>
                    {t.role === 'lead' && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-extrabold shrink-0">
                        Tổ trưởng
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {t.email} • Mã: <span className="font-mono">{t.accessCode}</span>
                  </div>
                  {t.assignedClasses && t.assignedClasses.length > 0 && (
                    <div className="text-[10px] text-indigo-600 dark:text-indigo-400 font-semibold truncate">
                      Lớp: {t.assignedClasses.join(', ')}
                    </div>
                  )}
                </div>
                <button type="button" onClick={() => handleRemoveTeacher(t.id)} className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Class Rosters & SBD Reconciliation */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-4 tbs-glass rounded-3xl p-4 space-y-3">
            <h3 className="font-black text-sm flex items-center gap-1.5">
              <Users className="w-4 h-4 text-emerald-600" /> Danh Mục Lớp Học ({rosters.length})
            </h3>
            <form onSubmit={handleCreateClassRoster} className="flex gap-1.5">
              <select value={newClassGrade} onChange={(e) => setNewClassGrade(e.target.value)} className="px-2 py-1.5 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 font-bold">
                {['12', '11', '10', '9', '8', '7', '6'].map((g) => <option key={g} value={g}>K{g}</option>)}
              </select>
              <input value={newClassName} onChange={(e) => setNewClassName(e.target.value)} placeholder="VD: 12A1" className="flex-1 px-2.5 py-1.5 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 font-bold" />
              <button type="submit" className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-extrabold">Tạo</button>
            </form>
            <div className="space-y-1.5">
              {rosters.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedRosterId(r.id)}
                  className={`w-full p-3 rounded-xl border text-left flex items-center justify-between ${
                    activeRoster?.id === r.id ? 'bg-indigo-50 border-indigo-500 dark:bg-indigo-950/50' : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div>
                    <div className="font-black">Lớp {r.name}</div>
                    <div className="text-[11px] text-slate-500">Khối {r.grade} • {r.students.length} học sinh</div>
                  </div>
                  <CheckCircle2 className={`w-4 h-4 ${activeRoster?.id === r.id ? 'text-indigo-600' : 'text-slate-300'}`} />
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-8 tbs-glass rounded-3xl p-4 space-y-3">
            {activeRoster ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-black text-sm">Sĩ Số &amp; Đối Soát SBD — Lớp {activeRoster.name} ({activeRoster.students.length} HS)</h3>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={downloadStudentTemplateXlsx}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <Download className="w-3.5 h-3.5 text-emerald-600" /> Tải mẫu HS (.xlsx)
                    </button>
                    <label className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer">
                      <Upload className="w-3.5 h-3.5" /> Nhập Excel/CSV HS
                      <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleImportRosterExcel(f); e.target.value = ''; }} />
                    </label>
                    <button type="button" onClick={handleExportRosterExcel} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold">
                      <Download className="w-3.5 h-3.5" /> Xuất Excel
                    </button>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <textarea
                    rows={3}
                    value={bulkStudentsText}
                    onChange={(e) => setBulkStudentsText(e.target.value)}
                    placeholder="Dán nhanh từng dòng dạng: SBD, Họ và tên (VD: TBS1201, Nguyễn Minh Khang)"
                    className="flex-1 p-2.5 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                  />
                  <button type="button" onClick={handleAppendStudentsBulk} className="px-4 py-2 rounded-xl tbs-btn-primary font-extrabold self-end sm:self-stretch">
                    + Nạp vào Lớp &amp; Cloud
                  </button>
                </div>

                {/* Reconciliation Summary */}
                {reconciliation
                  .filter((rec) => rec.className === activeRoster.name)
                  .map((rec) => (
                    <div key={rec.className} className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border dark:border-slate-800 space-y-1">
                      <div className="font-black text-indigo-700 dark:text-indigo-300">
                        Đối soát nộp bài SBD: Đã nộp {rec.submittedCount} / {rec.totalRoster} học sinh
                      </div>
                      {rec.missingSbds.length > 0 && (
                        <div className="text-[11px] text-rose-600 dark:text-rose-400">
                          Chưa có bài nộp: {rec.missingSbds.slice(0, 12).map((m) => `${m.sbd} (${m.name})`).join(', ')}
                          {rec.missingSbds.length > 12 ? ` và ${rec.missingSbds.length - 12} em khác...` : ''}
                        </div>
                      )}
                    </div>
                  ))}
              </>
            ) : (
              <div className="py-10 text-center space-y-3">
                <p className="text-slate-500">
                  Tạo 1 lớp ở cột trái <strong>hoặc</strong> tải lên tệp Excel/CSV danh sách học sinh (hỗ trợ nhiều lớp cùng lúc — hệ thống tự tạo từng lớp).
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={downloadStudentTemplateXlsx}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-600" /> Tải mẫu HS (.xlsx)
                  </button>
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" /> Upload Excel/CSV cấp tài khoản HS
                    <input
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleImportRosterExcel(f);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // MODE === 'honor'
  const pendingFlags = auditFlags.filter((f) => f.status === 'pending').length;

  return (
    <div className="space-y-5 text-xs">
      {/* Unified KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="tbs-glass rounded-2xl p-4 border-t-4 border-indigo-500">
          <div className="text-[11px] text-slate-500 font-bold">Tổng bài thi (Exam 4P)</div>
          <div className="text-2xl font-black mt-1">{submissions.length}</div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            TT22: Tốt {tt22Stats.Tốt} • Khá {tt22Stats.Khá} • Đạt {tt22Stats.Đạt} • CĐ {tt22Stats['Chưa đạt']}
          </div>
        </div>
        <div className="tbs-glass rounded-2xl p-4 border-t-4 border-amber-500">
          <div className="text-[11px] text-slate-500 font-bold">Trận 14 Games &amp; Live</div>
          <div className="text-2xl font-black mt-1">{gameResults.length}</div>
        </div>
        <div className="tbs-glass rounded-2xl p-4 border-t-4 border-cyan-500">
          <div className="text-[11px] text-slate-500 font-bold">Kỹ sư MathForge 3D</div>
          <div className="text-2xl font-black mt-1">{forgeUsers.length}</div>
        </div>
        <div className="tbs-glass rounded-2xl p-4 border-t-4 border-rose-500">
          <div className="text-[11px] text-slate-500 font-bold">Câu hỏi BankQ chờ duyệt</div>
          <div className="text-2xl font-black mt-1 text-rose-600">{pendingFlags}</div>
          {pendingFlags > 0 && (
            <button type="button" onClick={() => navigateToSubApp('bankq', { tab: 'bankq' })} className="text-[10px] text-indigo-600 font-bold underline mt-0.5">
              Mở /duyet-BankQ →
            </button>
          )}
        </div>
        <div className="tbs-glass rounded-2xl p-4 border-t-4 border-emerald-500 flex flex-col justify-between">
          <div className="text-[11px] text-slate-500 font-bold">Mùa giải đã lưu trữ</div>
          <div className="flex items-center justify-between mt-1">
            <span className="text-2xl font-black">{seasonArchives.length}</span>
            <button type="button" onClick={refreshData} className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800" title="Làm mới">
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Top Exam Scores + Top MathForge 3D Side by Side */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="tbs-glass rounded-3xl p-5 space-y-3">
          <h3 className="font-black text-sm flex items-center gap-2">
            <Crown className="w-4 h-4 text-amber-500" /> Bảng Vàng Phòng Thi 4P &amp; OMR (Top 15)
          </h3>
          {topExamSubmissions.length === 0 ? (
            <div className="py-8 text-center text-slate-400">Chưa có bài nộp thi nào.</div>
          ) : (
            <div className="space-y-1.5 max-h-72 overflow-y-auto">
              {topExamSubmissions.map((s, idx) => (
                <div key={s.id} className="p-2.5 rounded-xl border dark:border-slate-800 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-black w-7 text-center">{idx === 0 ? '👑' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}</span>
                    <div className="min-w-0">
                      <div className="font-bold truncate">{s.studentName || s.studentId}</div>
                      <div className="text-[10px] text-slate-500">{s.studentClass || '—'} • Đề {s.examCode} • {classifyTT22(s.score)}</div>
                    </div>
                  </div>
                  <span className="font-mono font-black text-indigo-600 text-sm">{s.score.toFixed(2)} đ</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="tbs-glass rounded-3xl p-5 space-y-3">
          <h3 className="font-black text-sm flex items-center gap-2">
            <Trophy className="w-4 h-4 text-cyan-500" /> Bảng Vàng MathForge 3D &amp; Đấu Trường Games
          </h3>
          {forgeUsers.length === 0 && gameResults.length === 0 ? (
            <div className="py-8 text-center text-slate-400">Chưa có lịch sử đấu 14 Games / MathForge 3D.</div>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {forgeUsers.slice(0, 8).map((u, idx) => (
                <div key={u.userKey} className="p-2.5 rounded-xl border dark:border-slate-800 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold">#{idx + 1} {u.displayName || u.userKey} ({u.cls || '—'})</div>
                    <div className="text-[10px] text-slate-500">MathForge 3D • {u.completedParts ?? 0}/42 linh kiện</div>
                  </div>
                  <span className="font-mono font-black text-cyan-600">{(u.xp ?? 0).toLocaleString('vi-VN')} XP</span>
                </div>
              ))}
              {gameResults.slice(0, 6).map((g, i) => (
                <div key={g.id ?? i} className="p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold">{g.gameName || g.gameId}</div>
                    <div className="text-[10px] text-slate-500">Vô địch: <b>{g.winner}</b> ({g.mode})</div>
                  </div>
                  <Award className="w-4 h-4 text-amber-500" />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Season Reset & Hall of Fame Archiving */}
      <div className="tbs-glass rounded-3xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-black text-sm flex items-center gap-2">
            <Archive className="w-4 h-4 text-violet-600" /> Chốt Mùa Giải &amp; Phòng Truyền Thống (Hall of Fame Archive)
          </h3>
          <div className="flex flex-wrap gap-2">
            <input
              value={seasonName}
              onChange={(e) => setSeasonName(e.target.value)}
              className="px-3 py-1.5 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 w-64 font-bold"
            />
            <button type="button" onClick={handleArchiveSeason} className="px-4 py-1.5 rounded-xl tbs-btn-primary font-extrabold inline-flex items-center gap-1">
              <Flag className="w-3.5 h-3.5" /> Lưu Bản Chốt Mùa Giải
            </button>
          </div>
        </div>

        {seasonArchives.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {seasonArchives.map((ar) => (
              <div key={ar.id} className="p-3.5 rounded-2xl border dark:border-slate-800 space-y-1.5">
                <div className="flex justify-between font-black">
                  <span className="text-violet-700 dark:text-violet-300">{ar.seasonName}</span>
                  <span className="text-[10px] text-slate-400">{new Date(ar.archivedAt).toLocaleDateString('vi-VN')}</span>
                </div>
                <div className="text-[11px] text-slate-500">
                  {ar.totalSubmissions} bài thi • {ar.totalGames} trận game • Lưu bởi: {ar.archivedBy}
                </div>
                <div className="flex flex-wrap gap-1">
                  {ar.topStudents.slice(0, 4).map((ts, i) => (
                    <span key={i} className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[10px] font-bold">
                      {ts.name}: {ts.score} ({ts.source})
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
