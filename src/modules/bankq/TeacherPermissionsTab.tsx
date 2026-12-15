import React, { useEffect, useState } from 'react';
import { ShieldCheck, KeyRound, Plus, Trash2, Save, Database, Settings2, CheckCircle2, ArrowRight, Download, Upload } from 'lucide-react';
import { TBSDAL } from '@core/firebase-dal';
import { downloadTeacherTemplateXlsx, parseTeachersFromWorkbook } from '@core/account-excel-io';
import { navigateToSubApp } from '@core/sync-bus';
import { useAuthStore } from '@/stores/auth-store';
import { useWorkspaceStore } from '@/stores/workspace-store';

export const TeacherPermissionsTab: React.FC = () => {
  const { changeTeacherPin } = useAuthStore();
  const { activeExam, addBankQuestions, toast } = useWorkspaceStore();

  const [teachers, setTeachers] = useState<string[]>([]);
  const [newEmail, setNewEmail] = useState('');
  const [savingAuth, setSavingAuth] = useState(false);

  const [newPin, setNewPin] = useState('');
  const [showPracticeMenu, setShowPracticeMenu] = useState(true);
  const [defaultTimeLimit, setDefaultTimeLimit] = useState(90);
  const [savingSys, setSavingSys] = useState(false);

  useEffect(() => {
    TBSDAL.getAuthorizedTeachers().then(setTeachers).catch(() => {});
    TBSDAL.getSystemSettings()
      .then((s) => {
        if (s.showHamburgerMenu !== undefined) setShowPracticeMenu(Boolean(s.showHamburgerMenu));
        if (s.defaultTimeLimit) setDefaultTimeLimit(Number(s.defaultTimeLimit));
      })
      .catch(() => {});
  }, []);

  const handleAddTeacher = (e: React.FormEvent) => {
    e.preventDefault();
    const em = newEmail.trim().toLowerCase();
    if (!em || !em.includes('@')) {
      toast('Vui lòng nhập địa chỉ email Google hợp lệ!', 'warning');
      return;
    }
    if (teachers.includes(em)) {
      toast('Email này đã có trong danh sách giáo viên.', 'info');
      return;
    }
    setTeachers((prev) => [...prev, em]);
    setNewEmail('');
  };

  const handleImportTeachersFile = async (file: File) => {
    try {
      const buf = await file.arrayBuffer();
      const res = parseTeachersFromWorkbook(buf);
      if (!res.teachers.length) {
        toast(res.warnings[0] || 'Không đọc được email giáo viên hợp lệ từ tệp.', 'warning');
        return;
      }
      const incomingEmails = res.teachers.filter((t) => t.active).map((t) => t.email.toLowerCase());
      setTeachers((prev) => Array.from(new Set([...prev, ...incomingEmails])));
      toast(`Đã nạp ${incomingEmails.length} email GV từ file — nhấn "Đồng bộ Cloud" để lưu lên Firestore!`, 'success');
    } catch {
      toast('Lỗi đọc tệp Excel/CSV danh sách giáo viên.', 'error');
    }
  };

  const handleSaveTeachers = async () => {
    setSavingAuth(true);
    try {
      await TBSDAL.saveAuthorizedTeachers(teachers);
      toast('Đã lưu & đồng bộ danh sách Giáo viên được phân quyền lên Cloud!', 'success');
    } catch {
      toast('Không thể ghi Firestore (kiểm tra quyền SuperAdmin / kết nối).', 'error');
    } finally {
      setSavingAuth(false);
    }
  };

  const handleSaveSettings = async () => {
    setSavingSys(true);
    try {
      await TBSDAL.saveSystemSettings({
        showHamburgerMenu: showPracticeMenu,
        defaultTimeLimit,
      });
      toast('Đã cập nhật cài đặt hệ thống lên Cloud!', 'success');
    } catch {
      toast('Không thể lưu cài đặt hệ thống lên Cloud.', 'error');
    } finally {
      setSavingSys(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Direct Shortcut to Admin Online Storage Configuration */}
      <div className="tbs-glass rounded-2xl p-4 sm:p-5 border-l-4 border-indigo-600 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 flex items-center justify-center shrink-0">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">
              Thiết Lập Địa Chỉ Lưu Trữ Online (Firebase / Google Drive / Google Sheet)
            </h3>
            <p className="text-xs text-slate-500">
              Thay đổi Project Firebase, 4 thư mục Google Drive, 2 bảng tính Google Sheet, Apps Script &amp; đổi mật khẩu Admin (<code>tailieutoantbs@gmail.com</code>).
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigateToSubApp('dept', { tab: 'storage' })}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold tbs-btn-primary whitespace-nowrap"
        >
          Mở Cài Đặt Lưu Trữ Online <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* Authorized Teachers List (GameData/AuthorizedTeachers) */}
      <div className="tbs-glass rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-950 text-rose-600 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">Phân Quyền Giáo Viên (Google OAuth)</h3>
              <p className="text-xs text-slate-500">Danh sách email được phép quản trị đề thi, bảng tin & liên kết</p>
            </div>
          </div>
          <button
            type="button"
            disabled={savingAuth}
            onClick={handleSaveTeachers}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold tbs-btn-primary disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" /> {savingAuth ? 'Đang lưu...' : 'Đồng bộ Cloud'}
          </button>
        </div>

        <form onSubmit={handleAddTeacher} className="flex gap-2 text-xs">
          <input
            type="email"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder="Nhập email Google giáo viên (VD: gvtoan@gmail.com)..."
            className="flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
          <button type="submit" className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl font-bold tbs-btn-emerald">
            <Plus className="w-3.5 h-3.5" /> Thêm
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={downloadTeacherTemplateXlsx}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Download className="w-3.5 h-3.5 text-emerald-600" /> Tải mẫu GV (.xlsx)
          </button>
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer">
            <Upload className="w-3.5 h-3.5" /> Nhập nhanh từ Excel/CSV
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleImportTeachersFile(f);
                e.target.value = '';
              }}
            />
          </label>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden max-h-60 overflow-y-auto">
          {teachers.map((email) => (
            <div key={email} className="flex items-center justify-between px-3.5 py-2.5 bg-white/90 dark:bg-slate-900 text-xs">
              <span className="font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                {email}
              </span>
              {email !== 'tailieutoantbs@gmail.com' ? (
                <button
                  type="button"
                  onClick={() => setTeachers((prev) => prev.filter((x) => x !== email))}
                  className="p-1 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950"
                  title="Thu hồi quyền"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              ) : (
                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                  SuperAdmin
                </span>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Right Column: PIN Security + System Settings + Bank Push */}
      <div className="space-y-5">
        <div className="tbs-glass rounded-2xl p-5 space-y-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 flex items-center justify-center">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">Đổi Mã PIN Giáo Viên (SHA-256)</h3>
              <p className="text-xs text-slate-500">Bảo mật băm một chiều, không lưu mật khẩu văn bản thuần</p>
            </div>
          </div>
          <div className="flex gap-2">
            <input
              type="password"
              value={newPin}
              onChange={(e) => setNewPin(e.target.value)}
              placeholder="Nhập mã PIN mới (tối thiểu 4 ký tự)..."
              className="flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
            <button
              type="button"
              onClick={async () => {
                try {
                  await changeTeacherPin(newPin);
                  setNewPin('');
                  toast('Đã băm SHA-256 và cập nhật Mã PIN Giáo viên thành công!', 'success');
                } catch (e) {
                  toast(e instanceof Error ? e.message : 'Lỗi cập nhật PIN', 'error');
                }
              }}
              className="px-4 py-2 rounded-xl text-xs font-extrabold tbs-btn-primary"
            >
              Cập nhật PIN
            </button>
          </div>
        </div>

        <div className="tbs-glass rounded-2xl p-5 space-y-3.5 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-sm flex items-center gap-2">
              <Settings2 className="w-4 h-4 text-sky-600" /> Cài Đặt Hệ Thống Chung
            </h3>
            <button
              type="button"
              disabled={savingSys}
              onClick={handleSaveSettings}
              className="px-3.5 py-1.5 rounded-xl font-extrabold tbs-btn-emerald disabled:opacity-50"
            >
              {savingSys ? 'Đang lưu...' : 'Lưu cài đặt'}
            </button>
          </div>
          <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 cursor-pointer">
            <span className="font-semibold">Hiển thị Kho Đề Tự Luyện cho học sinh trên Portal</span>
            <input
              type="checkbox"
              checked={showPracticeMenu}
              onChange={(e) => setShowPracticeMenu(e.target.checked)}
              className="accent-indigo-600 w-4 h-4"
            />
          </label>
          <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
            <span className="font-semibold">Thời gian làm bài mặc định (phút)</span>
            <input
              type="number"
              min={10}
              max={180}
              value={defaultTimeLimit}
              onChange={(e) => setDefaultTimeLimit(Number(e.target.value) || 90)}
              className="w-20 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold text-center"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              const all = [...activeExam.round1, ...activeExam.round2, ...activeExam.round3];
              addBankQuestions(all);
              TBSDAL.saveQuestionsToBank(all).catch(() => {});
              toast(`Đã lưu ${all.length} câu hỏi từ đề hiện tại vào Ngân hàng Hợp nhất!`, 'success');
            }}
            className="w-full py-2.5 rounded-xl text-xs font-extrabold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 inline-flex items-center justify-center gap-1.5"
          >
            <Database className="w-4 h-4" /> Lưu toàn bộ câu hỏi đề đang soạn vào Ngân hàng Hợp nhất
          </button>
        </div>
      </div>
      </div>
    </div>
  );
};
