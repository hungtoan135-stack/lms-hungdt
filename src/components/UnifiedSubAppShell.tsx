/**
 * =========================================================================
 * UNIFIED SUB-APP SHELL — SHARED BY ALL 6 WEB/APP CON OF index.html (v5.0)
 * =========================================================================
 * Provides:
 *  - Seamless link back to index.html + quick switcher across all 6 sub-apps
 *  - Ctrl+K Global Command Palette across the entire ecosystem
 *  - Unified SSO Login Modal (Student / Teacher Email-Code-Google-PIN / Dual SuperAdmin)
 *  - Forced First-Login Student Password Change Modal
 *  - Theme & Display Popover (5 Portal Themes + Custom Color + Dark Mode + 4 Fonts + A-/A+)
 *  - Global Floating Infinite Whiteboard Scratchpad overlay on EVERY sub-app
 *  - Online/Offline badge with automatic IndexedDB submission sync
 *  - Global Toast Stack
 * =========================================================================
 */

import React, { Suspense, lazy, useEffect, useState } from 'react';
import {
  BookOpen,
  Box,
  Briefcase,
  Check,
  Command,
  Database,
  FileCheck2,
  GraduationCap,
  HelpCircle,
  Home,
  KeyRound,
  LogIn,
  LogOut,
  Maximize2,
  Menu,
  Minimize2,
  Moon,
  Palette,
  PenTool,
  ShieldCheck,
  Sliders,
  Sun,
  Trophy,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { isTeacherOrAbove, useAuthStore } from '@stores/auth-store';
import {
  PORTAL_THEME_PRESETS,
  useThemeStore,
  type FontFamily,
  type PortalThemeKey,
} from '@stores/theme-store';
import { useWorkspaceStore } from '@stores/workspace-store';
import { TBSDAL } from '@core/firebase-dal';
import { audioEngine } from '@core/audio-engine';
import { SUPER_ADMIN_EMAILS } from '@core/storage-config';
import { navigateToSubApp, SUB_APP_REGISTRY } from '@core/sync-bus';
import type { SubAppId } from '@core/types';
import { BrandLogoDTH3D } from './BrandLogoDTH3D';
import { SubAppGuideModal, type GuideAppKey } from './SubAppGuideModal';

const WhiteboardWorkspace = lazy(() =>
  import('@modules/whiteboard/WhiteboardWorkspace').then((m) => ({ default: m.WhiteboardWorkspace }))
);

interface UnifiedSubAppShellProps {
  activeApp: Exclude<SubAppId, 'portal'>;
  title?: string;
  subtitle?: string;
  requireTeacher?: boolean;
  children: React.ReactNode;
}

const SUB_APP_NAV: Array<{
  key: string;
  id: Exclude<SubAppId, 'portal'>;
  href?: string;
  label: string;
  short: string;
  icon: React.FC<{ className?: string }>;
  teacherOnly?: boolean;
}> = [
  { key: 'lms', id: 'lms', label: 'Học Tập LMS', short: 'LMS', icon: GraduationCap },
  { key: 'exam', id: 'exam', label: 'Phòng Thi & OMR', short: 'Thi', icon: FileCheck2 },
  { key: 'library', id: 'library', label: 'Kho Học Liệu', short: 'Học liệu', icon: BookOpen },
  { key: 'arena', id: 'arena', href: './arena.html', label: '14 Gameshow', short: 'Games', icon: Trophy },
  { key: 'mathforge3d', id: 'arena', href: './arena.html?mode=3d', label: 'Game 3D Mảnh Ghép', short: 'Game 3D', icon: Box },
  { key: 'bankq', id: 'bankq', label: 'BankQ & LaTeX', short: 'BankQ', icon: Database, teacherOnly: true },
  { key: 'dept', id: 'dept', label: 'Tổ Chuyên Môn', short: 'Tổ CM', icon: Briefcase, teacherOnly: true },
];

export const UnifiedSubAppShell: React.FC<UnifiedSubAppShellProps> = ({
  activeApp,
  title,
  requireTeacher = false,
  children,
}) => {
  const {
    session,
    loginAsSuperAdmin,
    loginAsPortalTeacher,
    loginAsTeacherPin,
    loginAsGoogleTeacher,
    loginAsStudent,
    updateStudentProfile,
    logout,
  } = useAuthStore();

  const {
    displayMode,
    toggleDarkMode,
    fontFamily,
    setFontFamily,
    fontScale,
    stepFontScale,
    portalTheme,
    setPortalTheme,
    customColor,
    setCustomColor,
    muted,
    toggleMuted,
    hydrateDom,
  } = useThemeStore();

  const { whiteboardOverlayOpen, setWhiteboardOverlayOpen, toasts, dismissToast, toast } = useWorkspaceStore();

  const [online, setOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [displayOpen, setDisplayOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideInitialKey, setGuideInitialKey] = useState<GuideAppKey>(activeApp);
  const [cmdQuery, setCmdQuery] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Auth modal tabs
  const [authTab, setAuthTab] = useState<'student' | 'teacher' | 'admin'>('student');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // Student form
  const [stuMode, setStuMode] = useState<'quick' | 'account'>('quick');
  const [stuName, setStuName] = useState('');
  const [stuClass, setStuClass] = useState('');
  const [stuId, setStuId] = useState('');
  const [stuPass, setStuPass] = useState('');

  // Teacher form
  const [teaMethod, setTeaMethod] = useState<'email' | 'pin'>('email');
  const [teaEmail, setTeaEmail] = useState('');
  const [teaCode, setTeaCode] = useState('');
  const [teaPin, setTeaPin] = useState('');

  // Admin form
  const [admEmail, setAdmEmail] = useState('hungtoan135@gmail.com');
  const [admPass, setAdmPass] = useState('');

  // Forced first-login student password change
  const [pwdCur, setPwdCur] = useState('');
  const [pwdNew, setPwdNew] = useState('');
  const [pwdConfirm, setPwdConfirm] = useState('');
  const [pwdBusy, setPwdBusy] = useState(false);
  const [pwdErr, setPwdErr] = useState('');

  const isTeacher = isTeacherOrAbove(session?.role);
  const mustChangeStuPwd = Boolean(
    session?.role === 'student' && session.verified && session.student?.mustChangePassword
  );

  useEffect(() => {
    hydrateDom();
    audioEngine.muted = muted;
  }, [hydrateDom, muted]);

  useEffect(() => {
    const onOnline = async () => {
      setOnline(true);
      const count = await TBSDAL.syncPendingSubmissions().catch(() => 0);
      if (count > 0) toast(`Đã tự động đồng bộ ${count} bài thi ngoại tuyến lên Cloud!`, 'success');
    };
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [toast]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setCmdOpen(false);
        setDisplayOpen(false);
      }
    };
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    window.addEventListener('keydown', onKey);
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('fullscreenchange', onFs);
    };
  }, []);

  // F1 hotkey & custom event listener so any sub-app button can open the Visual Guide
  useEffect(() => {
    const resolveCurrentGuideKey = (): GuideAppKey => {
      if (typeof window !== 'undefined' && activeApp === 'arena') {
        if (new URLSearchParams(window.location.search).get('mode') === '3d') return 'mathforge3d';
      }
      return activeApp;
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'F1') {
        e.preventDefault();
        setGuideInitialKey(resolveCurrentGuideKey());
        setGuideOpen((v) => !v);
      }
    };
    const onCustomGuide = (ev: Event) => {
      const detail = (ev as CustomEvent<GuideAppKey | undefined>).detail;
      setGuideInitialKey(detail || resolveCurrentGuideKey());
      setGuideOpen(true);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('tbs-open-subapp-guide', onCustomGuide);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('tbs-open-subapp-guide', onCustomGuide);
    };
  }, [activeApp]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const handleStudentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (stuMode === 'quick') {
      if (!stuName.trim() || !stuClass.trim()) {
        setAuthError('Vui lòng nhập đầy đủ Họ tên và Lớp.');
        return;
      }
      const gMatch = stuClass.trim().match(/^(1[0-2]|[6-9])/);
      loginAsStudent(
        {
          id: stuId.trim() || `HS_${Date.now().toString(36).toUpperCase()}`,
          name: stuName.trim(),
          cls: stuClass.trim().toUpperCase(),
          grade: gMatch?.[1] || '12',
          active: true,
        },
        false
      );
      setAuthModalOpen(false);
      toast(`Chào mừng học sinh ${stuName.trim()} (${stuClass.trim()})!`, 'success');
      return;
    }

    setAuthBusy(true);
    try {
      const rec = await TBSDAL.authenticateStudent(stuId, stuPass);
      if (!rec) {
        setAuthError('Mã học sinh hoặc mật khẩu không chính xác.');
      } else {
        loginAsStudent(rec, true);
        setAuthModalOpen(false);
        toast(`Đăng nhập thành công: ${rec.name} (${rec.cls})`, 'success');
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Lỗi xác thực học sinh.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleTeacherSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (teaMethod === 'email') {
      const res = loginAsPortalTeacher(teaEmail, teaCode);
      if (!res.ok) {
        setAuthError(res.error || 'Sai thông tin giáo viên.');
        return;
      }
      setAuthModalOpen(false);
      toast('Đăng nhập Giáo viên thành công!', 'success');
      return;
    }

    setAuthBusy(true);
    try {
      await TBSDAL.signInWithPinToken(teaPin).catch(() => {});
      const ok = await loginAsTeacherPin(teaPin);
      if (!ok) {
        setAuthError('Mã PIN Giáo viên không chính xác.');
      } else {
        setAuthModalOpen(false);
        toast('Đã mở khóa quyền Giáo viên!', 'success');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleGoogleTeacher = async () => {
    setAuthError('');
    setAuthBusy(true);
    try {
      const cred = await TBSDAL.signInWithGoogle();
      const email = cred.user.email || '';
      const allowed = await TBSDAL.getAuthorizedTeachers().catch(() => [...SUPER_ADMIN_EMAILS]);
      const res = loginAsGoogleTeacher(email, cred.user.displayName || email, allowed);
      if (!res.ok) {
        setAuthError(res.error || 'Email chưa được cấp quyền.');
      } else {
        setAuthModalOpen(false);
        toast(`Xin chào ${cred.user.displayName || email}!`, 'success');
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Không thể đăng nhập Google.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      const ok = await loginAsSuperAdmin(admEmail, admPass);
      if (!ok) {
        setAuthError(`Email phải thuộc SuperAdmin (${SUPER_ADMIN_EMAILS.join(' / ')}) và đúng mật khẩu.`);
      } else {
        setAuthModalOpen(false);
        setAdmPass('');
        toast('Đăng nhập SuperAdmin thành công! Đồng bộ toàn hệ thống.', 'success');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleForceChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdErr('');
    if (!session?.student) return;
    if (pwdNew.trim().length < 6) {
      setPwdErr('Mật khẩu mới cần ít nhất 6 ký tự.');
      return;
    }
    if (pwdNew.trim() !== pwdConfirm.trim()) {
      setPwdErr('Mật khẩu xác nhận không khớp.');
      return;
    }
    setPwdBusy(true);
    try {
      await TBSDAL.changeStudentPassword(session.student.id, pwdCur, pwdNew);
      updateStudentProfile({ mustChangePassword: false });
      toast('Đổi mật khẩu thành công!', 'success');
    } catch (err) {
      setPwdErr(err instanceof Error ? err.message : 'Không thể đổi mật khẩu.');
    } finally {
      setPwdBusy(false);
    }
  };

  const commands = [
    { label: 'Về Cổng Chính TBS (index.html)', group: 'Điều hướng', action: () => navigateToSubApp('portal') },
    { label: 'Mở App 1: Hệ Thống Học Tập LMS & Toán Gốc', group: 'App con', action: () => navigateToSubApp('lms') },
    { label: 'Mở App 2: Phòng Thi Trực Tuyến & Quét OMR', group: 'App con', action: () => navigateToSubApp('exam') },
    { label: 'Mở App 3: Kho Học Liệu, Infographic & AI Skills', group: 'App con', action: () => navigateToSubApp('library') },
    { label: 'Mở App 4: Sân Chơi 14 Game & MathForge 3D', group: 'App con', action: () => navigateToSubApp('arena') },
    { label: 'Mở App 5: Ngân Hàng BankQ, LaTeX Pro & Studio GV', group: 'Chuyên môn', action: () => navigateToSubApp('bankq') },
    { label: 'Mở App 6: Quản Trị Tổ Toán–Tin & Cloud Admin', group: 'Chuyên môn', action: () => navigateToSubApp('dept') },
    { label: 'Bật / Tắt Bảng Trắng Nháp Phủ Nổi', group: 'Công cụ', action: () => setWhiteboardOverlayOpen(!whiteboardOverlayOpen) },
    { label: 'Chuyển Chế Độ Sáng / Tối', group: 'Giao diện', action: () => toggleDarkMode() },
    { label: 'Phóng to cỡ chữ (A+)', group: 'Giao diện', action: () => stepFontScale(1) },
    { label: 'Thu nhỏ cỡ chữ (A-)', group: 'Giao diện', action: () => stepFontScale(-1) },
  ].filter((c) => !cmdQuery.trim() || c.label.toLowerCase().includes(cmdQuery.trim().toLowerCase()));

  const accessBlocked = requireTeacher && !isTeacher;

  return (
    <div className="min-h-screen flex flex-col math-grid-bg text-slate-900 dark:text-slate-100">
      {/* ==================== UNIFIED STICKY TOPBAR ==================== */}
      <header
        className="no-print sticky top-0 z-40 bg-white/92 dark:bg-slate-900/92 backdrop-blur-md border-b themed-header dark:border-slate-800 shadow-sm"
        style={{ fontSize: '14px' }}
      >
        <div className="max-w-[1600px] mx-auto px-3 sm:px-5 h-15 flex items-center justify-between gap-2">
          {/* Left: Home back to index.html + Active Sub-App Title */}
          <div className="flex items-center gap-2.5 min-w-0">
            <a
              href="./index.html"
              title="Quay về Cổng chính ĐTH (index.html)"
              className="flex items-center gap-2 group shrink-0 px-2 py-1 rounded-xl hover:bg-tbs-50 dark:hover:bg-slate-800 transition-colors"
            >
              <BrandLogoDTH3D size="sm" statusDot={online ? 'online' : 'offline'} />
              <div className="hidden sm:block leading-tight">
                <div className="text-xs font-extrabold text-tbs-900 dark:text-white flex items-center gap-1">
                  <Home className="w-3 h-3 text-tbs-600" />
                  <span>Cổng ĐTH</span>
                </div>
                <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate max-w-[150px]">
                  {title || SUB_APP_REGISTRY[activeApp].shortLabel}
                </div>
              </div>
            </a>

            {/* Desktop Sub-App Navigation Pills */}
            <nav className="hidden xl:flex items-center gap-1 pl-2 border-l border-slate-200 dark:border-slate-700">
              {SUB_APP_NAV.map((item) => {
                const Icon = item.icon;
                const is3dQuery = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('mode') === '3d';
                const active =
                  item.key === 'mathforge3d'
                    ? activeApp === 'arena' && is3dQuery
                    : item.key === 'arena'
                      ? activeApp === 'arena' && !is3dQuery
                      : item.id === activeApp;
                const locked = item.teacherOnly && !isTeacher;
                return (
                  <a
                    key={item.key}
                    href={item.href || SUB_APP_REGISTRY[item.id].href}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      active
                        ? 'bg-tbs-600 text-white shadow-sm'
                        : locked
                          ? 'text-slate-400 dark:text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-tbs-50 dark:hover:bg-slate-800 hover:text-tbs-700'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{item.label}</span>
                  </a>
                );
              })}
            </nav>
          </div>

          {/* Right: Utilities + SSO */}
          <div className="flex items-center gap-1.5 shrink-0">
            {/* Ctrl+K Quick Jump */}
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              title="Chuyển nhanh phân hệ (Ctrl+K)"
              className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-semibold transition-colors"
            >
              <Command className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Tìm nhanh</span>
              <kbd className="text-[10px] px-1 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700">
                Ctrl+K
              </kbd>
            </button>

            {/* Context-Aware User Guide Button (Available on ALL Sub-Apps!) */}
            <button
              type="button"
              onClick={() => {
                const is3d =
                  typeof window !== 'undefined' &&
                  activeApp === 'arena' &&
                  new URLSearchParams(window.location.search).get('mode') === '3d';
                setGuideInitialKey(is3d ? 'mathforge3d' : activeApp);
                setGuideOpen(true);
              }}
              title="Hướng dẫn sử dụng trực quan phân hệ này (F1)"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-extrabold border bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 transition-colors"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Hướng dẫn</span>
            </button>

            {/* Floating Whiteboard Scratchpad */}
            <button
              type="button"
              onClick={() => setWhiteboardOverlayOpen(!whiteboardOverlayOpen)}
              title="Mở Bảng Trắng Nháp phủ nổi"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                whiteboardOverlayOpen
                  ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-sm'
                  : 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800 hover:bg-amber-100'
              }`}
            >
              <PenTool className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Bảng nháp</span>
            </button>

            {/* Display & Theme Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setDisplayOpen((v) => !v)}
                title="Giao diện, Gam màu, Cỡ chữ & Âm thanh"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-tbs-50 dark:bg-slate-800 text-tbs-700 dark:text-sky-300 border border-tbs-200 dark:border-slate-700 text-xs font-bold hover:bg-tbs-100 transition-colors"
              >
                <Palette className="w-3.5 h-3.5" />
                <Sliders className="w-3 h-3 hidden sm:inline" />
              </button>

              {displayOpen && (
                <div className="absolute right-0 mt-2 w-72 bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 p-4 space-y-3.5 z-50 fade-in">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-tbs-900 dark:text-white">Tùy chỉnh Hiển thị TBS</span>
                    <button
                      type="button"
                      onClick={toggleDarkMode}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-bold"
                    >
                      {displayMode === 'dark' ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-indigo-600" />}
                      <span>{displayMode === 'dark' ? 'Sáng' : 'Tối'}</span>
                    </button>
                  </div>

                  {/* 5 Brand Theme Swatches + Custom Color */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold text-slate-500">Gam màu đồng bộ Cổng TBS</div>
                    <div className="flex items-center gap-2">
                      {(Object.entries(PORTAL_THEME_PRESETS) as Array<[Exclude<PortalThemeKey, 'custom'>, (typeof PORTAL_THEME_PRESETS)['sky-light']]>).map(
                        ([key, preset]) => {
                          const active = portalTheme === key;
                          return (
                            <button
                              key={key}
                              type="button"
                              onClick={() => setPortalTheme(key)}
                              title={preset.name}
                              className={`w-8 h-8 rounded-xl flex items-center justify-center transition-transform hover:scale-105 ${
                                active ? 'ring-2 ring-offset-2 ring-slate-800 dark:ring-white scale-105' : 'ring-1 ring-slate-200'
                              }`}
                              style={{ backgroundColor: preset.swatch }}
                            >
                              {active && <Check className="w-4 h-4 text-white drop-shadow" />}
                            </button>
                          );
                        }
                      )}
                      <input
                        type="color"
                        value={customColor}
                        onChange={(e) => setCustomColor(e.target.value)}
                        title="Tự chọn màu khác"
                        className="w-8 h-8 rounded-xl border border-slate-300 cursor-pointer p-0.5 bg-white"
                      />
                    </div>
                  </div>

                  {/* Font Scale & Family */}
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div>
                      <div className="text-[11px] font-bold text-slate-500 mb-1">Cỡ chữ ({Math.round(fontScale * 100)}%)</div>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => stepFontScale(-1)}
                          className="flex-1 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-bold hover:bg-slate-200"
                        >
                          A-
                        </button>
                        <button
                          type="button"
                          onClick={() => stepFontScale(1)}
                          className="flex-1 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-bold hover:bg-slate-200"
                        >
                          A+
                        </button>
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] font-bold text-slate-500 mb-1">Phông chữ</div>
                      <select
                        value={fontFamily}
                        onChange={(e) => setFontFamily(e.target.value as FontFamily)}
                        className="w-full py-1 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
                      >
                        <option value="vietnam">Be Vietnam</option>
                        <option value="montserrat">Montserrat</option>
                        <option value="times">Times Roman</option>
                        <option value="baloo">Baloo 2</option>
                      </select>
                    </div>
                  </div>

                  {/* Audio & Fullscreen */}
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={toggleMuted}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-bold"
                    >
                      {muted ? <VolumeX className="w-3.5 h-3.5 text-rose-500" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-600" />}
                      <span>{muted ? 'Đang tắt tiếng' : 'Âm thanh bật'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={toggleFullscreen}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-bold"
                    >
                      {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                      <span>{isFullscreen ? 'Thu gọn' : 'Toàn màn'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Auth Status / Login Button */}
            {!session ? (
              <button
                type="button"
                onClick={() => {
                  setAuthError('');
                  setAuthModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-tbs-600 hover:bg-tbs-700 text-white text-xs font-bold shadow-sm transition-colors"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Đăng nhập</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <div
                  className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-bold ${
                    session.role === 'superadmin'
                      ? 'bg-amber-50 text-amber-900 border-amber-300'
                      : isTeacher
                        ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                        : 'bg-sky-50 text-sky-800 border-sky-200'
                  }`}
                >
                  <span>
                    {session.role === 'superadmin'
                      ? 'Admin'
                      : session.role === 'lead'
                        ? 'Tổ trưởng'
                        : session.role === 'teacher'
                          ? 'GV'
                          : 'HS'}
                    :
                  </span>
                  <span className="max-w-[120px] truncate">{session.displayName}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    toast('Đã đăng xuất trên toàn hệ thống TBS.', 'warning');
                  }}
                  title="Đăng xuất"
                  className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 hover:text-rose-600 text-slate-600 dark:text-slate-300 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Mobile Drawer Toggle */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="xl:hidden p-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Mở menu"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="xl:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 grid grid-cols-2 sm:grid-cols-3 gap-2">
            <a
              href="./index.html"
              className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100"
            >
              <Home className="w-4 h-4 text-tbs-600" />
              <span>Cổng chính TBS</span>
            </a>
            {SUB_APP_NAV.map((item) => {
              const Icon = item.icon;
              const is3dQuery = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('mode') === '3d';
              const active =
                item.key === 'mathforge3d'
                  ? activeApp === 'arena' && is3dQuery
                  : item.key === 'arena'
                    ? activeApp === 'arena' && !is3dQuery
                    : item.id === activeApp;
              return (
                <a
                  key={item.key}
                  href={item.href || SUB_APP_REGISTRY[item.id].href}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold ${
                    active ? 'bg-tbs-600 text-white' : 'bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </a>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                const is3d =
                  typeof window !== 'undefined' &&
                  activeApp === 'arena' &&
                  new URLSearchParams(window.location.search).get('mode') === '3d';
                setGuideInitialKey(is3d ? 'mathforge3d' : activeApp);
                setGuideOpen(true);
              }}
              className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-extrabold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800"
            >
              <HelpCircle className="w-4 h-4 shrink-0" />
              <span>Hướng dẫn sử dụng</span>
            </button>
          </div>
        )}
      </header>

      {/* ==================== MAIN SUB-APP BODY ==================== */}
      <main className="flex-1 w-full">
        {accessBlocked ? (
          <div className="max-w-lg mx-auto my-16 px-4">
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xl p-8 text-center space-y-5">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-indigo-50 dark:bg-indigo-950 text-indigo-600 flex items-center justify-center">
                <ShieldCheck className="w-8 h-8" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-xl font-extrabold text-tbs-900 dark:text-white">Phân Hệ Chuyên Môn Dành Cho Giáo Viên</h2>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Vui lòng đăng nhập bằng tài khoản <strong>Giáo viên được phân quyền</strong> hoặc <strong>Quản trị viên (Admin)</strong> để mở khóa {SUB_APP_REGISTRY[activeApp].label}.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('teacher');
                    setAuthModalOpen(true);
                  }}
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-md"
                >
                  Đăng nhập Giáo viên / Admin
                </button>
                <a
                  href="./index.html"
                  className="px-5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 font-bold text-sm"
                >
                  Về Cổng chính
                </a>
              </div>
            </div>
          </div>
        ) : (
          children
        )}
      </main>

      {/* ==================== FLOATING WHITEBOARD OVERLAY ==================== */}
      {whiteboardOverlayOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
          <div className="w-full h-full max-w-[1560px] max-h-[94vh] bg-white dark:bg-slate-950 rounded-2xl overflow-hidden shadow-2xl border border-slate-300 dark:border-slate-700 flex flex-col">
            <div className="px-4 py-2.5 bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2 font-extrabold text-sm">
                <PenTool className="w-4 h-4" />
                <span>Bảng Trắng Nháp Vô Cực TBS (Phủ nổi — Không tính lỗi rời tab)</span>
              </div>
              <button
                type="button"
                onClick={() => setWhiteboardOverlayOpen(false)}
                className="p-1.5 rounded-lg bg-black/10 hover:bg-black/20"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-hidden">
              <Suspense fallback={<div className="p-10 text-center text-sm font-semibold">Đang tải Bảng trắng...</div>}>
                <WhiteboardWorkspace compact />
              </Suspense>
            </div>
          </div>
        </div>
      )}

      {/* ==================== CTRL+K COMMAND PALETTE ==================== */}
      {cmdOpen && (
        <div className="fixed inset-0 z-50 modal-backdrop flex items-start justify-center pt-[12vh] p-4" onClick={() => setCmdOpen(false)}>
          <div
            className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
              <Command className="w-4 h-4 text-tbs-600" />
              <input
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Gõ tên phân hệ hoặc lệnh nhanh..."
                className="flex-1 bg-transparent text-sm outline-none"
              />
              <button type="button" onClick={() => setCmdOpen(false)} className="text-xs text-slate-400 font-bold">
                ESC
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {commands.map((c, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    setCmdOpen(false);
                    setCmdQuery('');
                    c.action();
                  }}
                  className="w-full px-4 py-2.5 text-left hover:bg-tbs-50 dark:hover:bg-slate-800 flex items-center justify-between text-xs sm:text-sm font-semibold"
                >
                  <span>{c.label}</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500">{c.group}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== UNIFIED 3-ROLE SSO AUTH MODAL ==================== */}
      {authModalOpen && (
        <div className="fixed inset-0 z-50 modal-backdrop flex items-center justify-center p-4" onClick={() => setAuthModalOpen(false)}>
          <div
            className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden fade-in border border-slate-200 dark:border-slate-700"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-r from-tbs-900 to-tbs-700 px-6 py-4 text-white flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold">Đăng Nhập Hợp Nhất (SSO) — TBS v5.0</h3>
                <p className="text-xs text-blue-100">Đăng nhập 1 lần, đồng bộ tự động trên Cổng chính &amp; cả 6 app con</p>
              </div>
              <button type="button" onClick={() => setAuthModalOpen(false)} className="p-1.5 rounded-lg hover:bg-white/15">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 bg-slate-100 dark:bg-slate-800 p-1.5 m-5 mb-0 rounded-2xl text-xs font-bold">
              {(['student', 'teacher', 'admin'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setAuthTab(t);
                    setAuthError('');
                  }}
                  className={`py-2 rounded-xl transition-all ${
                    authTab === t
                      ? 'bg-white dark:bg-slate-900 text-tbs-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {t === 'student' ? 'Học sinh' : t === 'teacher' ? 'Giáo viên' : 'SuperAdmin'}
                </button>
              ))}
            </div>

            {authError && (
              <div className="mx-6 mt-4 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                {authError}
              </div>
            )}

            {authTab === 'student' && (
              <form onSubmit={handleStudentSubmit} className="p-6 space-y-3.5 text-sm">
                <div className="flex gap-2 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setStuMode('quick')}
                    className={`flex-1 py-1.5 rounded-xl border ${
                      stuMode === 'quick' ? 'bg-tbs-50 border-tbs-500 text-tbs-800' : 'border-slate-200 text-slate-500'
                    }`}
                  >
                    Vào nhanh (Họ tên &amp; Lớp)
                  </button>
                  <button
                    type="button"
                    onClick={() => setStuMode('account')}
                    className={`flex-1 py-1.5 rounded-xl border ${
                      stuMode === 'account' ? 'bg-tbs-50 border-tbs-500 text-tbs-800' : 'border-slate-200 text-slate-500'
                    }`}
                  >
                    Tài khoản trường cấp (SBD)
                  </button>
                </div>

                {stuMode === 'quick' ? (
                  <>
                    <input
                      required
                      value={stuName}
                      onChange={(e) => setStuName(e.target.value)}
                      placeholder="Họ và tên học sinh (VD: Nguyễn Minh Khang)"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                    />
                    <div className="grid grid-cols-2 gap-3">
                      <input
                        required
                        value={stuClass}
                        onChange={(e) => setStuClass(e.target.value)}
                        placeholder="Lớp (VD: 12A1)"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                      />
                      <input
                        value={stuId}
                        onChange={(e) => setStuId(e.target.value)}
                        placeholder="Mã HS / SBD (tùy chọn)"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <input
                      required
                      value={stuId}
                      onChange={(e) => setStuId(e.target.value)}
                      placeholder="Mã học sinh / SBD (VD: HS12A101)"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                    />
                    <input
                      required
                      type="password"
                      value={stuPass}
                      onChange={(e) => setStuPass(e.target.value)}
                      placeholder="Mật khẩu học sinh"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                    />
                  </>
                )}

                <button
                  disabled={authBusy}
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-tbs-600 hover:bg-tbs-700 text-white font-bold text-sm shadow-md"
                >
                  {authBusy ? 'Đang xác thực...' : 'Vào Học Tập & Thi Ngay'}
                </button>
              </form>
            )}

            {authTab === 'teacher' && (
              <form onSubmit={handleTeacherSubmit} className="p-6 space-y-3.5 text-sm">
                <div className="flex gap-2 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setTeaMethod('email')}
                    className={`flex-1 py-1.5 rounded-xl border ${
                      teaMethod === 'email' ? 'bg-indigo-50 border-indigo-500 text-indigo-800' : 'border-slate-200 text-slate-500'
                    }`}
                  >
                    Email + Mã truy cập
                  </button>
                  <button
                    type="button"
                    onClick={() => setTeaMethod('pin')}
                    className={`flex-1 py-1.5 rounded-xl border ${
                      teaMethod === 'pin' ? 'bg-indigo-50 border-indigo-500 text-indigo-800' : 'border-slate-200 text-slate-500'
                    }`}
                  >
                    Mã PIN Giáo viên
                  </button>
                </div>

                {teaMethod === 'email' ? (
                  <>
                    <input
                      required
                      type="email"
                      value={teaEmail}
                      onChange={(e) => setTeaEmail(e.target.value)}
                      placeholder="Email GV được phân quyền (VD: gv.toan1@tbs.edu.vn)"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                    />
                    <input
                      required
                      type="password"
                      value={teaCode}
                      onChange={(e) => setTeaCode(e.target.value)}
                      placeholder="Mã truy cập giáo viên"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                    />
                  </>
                ) : (
                  <input
                    required
                    type="password"
                    value={teaPin}
                    onChange={(e) => setTeaPin(e.target.value)}
                    placeholder="Nhập mã PIN Giáo viên..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                  />
                )}

                <button
                  disabled={authBusy}
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm"
                >
                  Đăng Nhập Giáo Viên
                </button>
                <button
                  disabled={authBusy}
                  type="button"
                  onClick={handleGoogleTeacher}
                  className="w-full py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold"
                >
                  Hoặc đăng nhập bằng Google OAuth (Email đã cấp quyền)
                </button>
              </form>
            )}

            {authTab === 'admin' && (
              <form onSubmit={handleAdminSubmit} className="p-6 space-y-3.5 text-sm">
                <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">
                  Hỗ trợ đồng thời 2 tài khoản SuperAdmin: <strong>hungtoan135@gmail.com</strong> &amp; <strong>tailieutoantbs@gmail.com</strong>
                </div>
                <input
                  required
                  type="email"
                  value={admEmail}
                  onChange={(e) => setAdmEmail(e.target.value)}
                  placeholder="Email Quản trị viên"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                />
                <input
                  required
                  type="password"
                  value={admPass}
                  onChange={(e) => setAdmPass(e.target.value)}
                  placeholder="Mật khẩu Quản trị"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                />
                <button
                  disabled={authBusy}
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-tbs-950 font-extrabold text-sm"
                >
                  Đăng Nhập SuperAdmin
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ==================== FORCED STUDENT PASSWORD CHANGE ==================== */}
      {mustChangeStuPwd && (
        <div className="fixed inset-0 z-50 modal-backdrop flex items-center justify-center p-4">
          <form
            onSubmit={handleForceChangePassword}
            className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-md p-6 space-y-4 border border-slate-200 dark:border-slate-700"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold">Đổi mật khẩu lần đầu</h3>
                <p className="text-xs text-slate-500">Bảo vệ tài khoản học sinh {session?.student?.name}</p>
              </div>
            </div>
            {pwdErr && <div className="text-xs font-semibold text-rose-600 bg-rose-50 p-2.5 rounded-xl">{pwdErr}</div>}
            <input
              type="password"
              required
              value={pwdCur}
              onChange={(e) => setPwdCur(e.target.value)}
              placeholder="Mật khẩu hiện tại"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <input
              type="password"
              required
              value={pwdNew}
              onChange={(e) => setPwdNew(e.target.value)}
              placeholder="Mật khẩu mới (ít nhất 6 ký tự)"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <input
              type="password"
              required
              value={pwdConfirm}
              onChange={(e) => setPwdConfirm(e.target.value)}
              placeholder="Nhập lại mật khẩu mới"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <button
              type="submit"
              disabled={pwdBusy}
              className="w-full py-2.5 rounded-xl bg-tbs-600 hover:bg-tbs-700 text-white font-bold text-sm"
            >
              {pwdBusy ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}
            </button>
          </form>
        </div>
      )}

      {/* ==================== CONTEXT-AWARE SUB-APP VISUAL GUIDE MODAL ==================== */}
      <SubAppGuideModal
        open={guideOpen}
        initialApp={guideInitialKey}
        onClose={() => setGuideOpen(false)}
      />

      {/* ==================== GLOBAL TOAST STACK ==================== */}
      <div className="no-print fixed bottom-5 right-5 z-[70] flex flex-col gap-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            onClick={() => dismissToast(t.id)}
            className={`pointer-events-auto cursor-pointer px-4 py-3 rounded-xl shadow-xl text-xs sm:text-sm font-semibold flex items-center gap-2 fade-in max-w-sm ${
              t.tone === 'error'
                ? 'bg-rose-600 text-white'
                : t.tone === 'warning'
                  ? 'bg-amber-500 text-tbs-950'
                  : t.tone === 'success'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-tbs-900 text-white'
            }`}
          >
            {online ? <Wifi className="w-4 h-4 shrink-0 opacity-80" /> : <WifiOff className="w-4 h-4 shrink-0 opacity-80" />}
            <span>{t.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
