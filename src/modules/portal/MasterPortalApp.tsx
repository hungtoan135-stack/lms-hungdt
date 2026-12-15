/**
 * =========================================================================
 * MASTER PORTAL APP — CỔNG GIÁO DỤC TOÁN HỌC TBS (index.html, v5.0)
 * =========================================================================
 * Preserves 100% of the original index.html visual identity, teacher hero
 * portrait, 5+custom theme switcher, 3-role auth, utility links, and
 * 4-tab Admin Management Center — now natively unified with:
 *  - All 6 Core Sub-Apps pre-wired (./lms.html .. ./dept.html)
 *  - Same-origin SSO & Theme sync across all 7 HTML pages
 *  - Dual SuperAdmin (hungtoan135@gmail.com & tailieutoantbs@gmail.com)
 *  - Live IndexedDB telemetry counters & same-tab / new-tab launch toggle
 * =========================================================================
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Award,
  BarChart3,
  BookOpen,
  BookOpenCheck,
  Box,
  Briefcase,
  Calculator,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Cpu,
  Database,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  FolderKanban,
  Globe,
  GraduationCap,
  Layers,
  LayoutGrid,
  Link,
  Link2,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Palette,
  Pencil,
  PenTool,
  Phone,
  Plus,
  PlusCircle,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  Trophy,
  Upload,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { isTeacherOrAbove, useAuthStore } from '@stores/auth-store';
import { PORTAL_THEME_PRESETS, useThemeStore, type PortalThemeKey } from '@stores/theme-store';
import { useWorkspaceStore } from '@stores/workspace-store';
import {
  DEFAULT_PORTAL_STATE,
  loadPortalState,
  savePortalState,
  subscribeBusEvents,
} from '@core/sync-bus';
import {
  isSuperAdminEmail,
  SUPER_ADMIN_EMAILS,
  updateStorageAdminPassword,
} from '@core/storage-config';
import { TBSDAL } from '@core/firebase-dal';
import { idb } from '@core/idb-store';
import {
  downloadTeacherTemplateXlsx,
  mergeTeachersList,
  parseTeachersFromWorkbook,
} from '@core/account-excel-io';
import { BrandLogoDTH3D } from '@components/BrandLogoDTH3D';
import type {
  PortalCoreCard,
  PortalStateConfig,
  PortalTeacherAccount,
  PortalUtilityLink,
} from '@core/types';

const COLOR_THEMES: Record<
  PortalCoreCard['color'],
  { bg: string; text: string; border: string; accent: string; badge: string }
> = {
  blue: { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200', accent: 'from-blue-600 to-tbs-700', badge: 'bg-blue-100 text-blue-800' },
  indigo: { bg: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-200', accent: 'from-indigo-600 to-violet-700', badge: 'bg-indigo-100 text-indigo-800' },
  emerald: { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200', accent: 'from-emerald-600 to-teal-700', badge: 'bg-emerald-100 text-emerald-800' },
  amber: { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200', accent: 'from-amber-500 to-orange-600', badge: 'bg-amber-100 text-amber-800' },
  rose: { bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200', accent: 'from-rose-600 to-pink-700', badge: 'bg-rose-100 text-rose-800' },
  cyan: { bg: 'bg-cyan-50', text: 'text-cyan-700', border: 'border-cyan-200', accent: 'from-cyan-600 to-sky-700', badge: 'bg-cyan-100 text-cyan-800' },
};

const ICON_MAP: Record<string, React.FC<{ className?: string }>> = {
  'graduation-cap': GraduationCap,
  'file-check-2': FileCheck2,
  'book-open': BookOpen,
  box: Box,
  trophy: Trophy,
  database: Database,
  briefcase: Briefcase,
  calculator: Calculator,
  compass: Compass,
  'bar-chart-3': BarChart3,
  sparkles: Sparkles,
  layers: Layers,
  globe: Globe,
  'pen-tool': PenTool,
  'folder-kanban': FolderKanban,
  award: Award,
  'link-2': Link2,
};

const ICON_OPTIONS = Object.keys(ICON_MAP);

const UTILITY_CATEGORIES = [
  'Vẽ đồ thị & Hình học',
  'Tính toán & CAS',
  'Tài liệu & Tra cứu',
  'Công cụ giảng dạy',
  'Tiện ích khác',
];

function DynamicIcon({ name, className }: { name?: string; className?: string }) {
  const Icon = (name && ICON_MAP[name]) || Globe;
  return <Icon className={className} />;
}

function normalizeUrl(url: string): string {
  const trimmed = (url || '').trim();
  if (!trimmed) return '';
  if (/^(\.\/|\/|https?:\/\/)/i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function accessLabel(access: PortalCoreCard['access']): string {
  if (access === 'all') return 'Tất cả (HS & GV)';
  if (access === 'student') return 'Học sinh & GV';
  if (access === 'teacher') return 'Giáo viên & Admin';
  return 'Chỉ Admin';
}

export const MasterPortalApp: React.FC = () => {
  const {
    session,
    loginAsSuperAdmin,
    loginAsPortalTeacher,
    loginAsGoogleTeacher,
    loginAsStudent,
    logout,
  } = useAuthStore();

  const {
    displayMode,
    toggleDarkMode,
    portalTheme,
    setPortalTheme,
    customColor,
    setCustomColor,
    hydrateDom,
  } = useThemeStore();

  const { toasts, toast, dismissToast } = useWorkspaceStore();

  const [portalState, setPortalState] = useState<PortalStateConfig>(() => loadPortalState());
  const [liveCounts, setLiveCounts] = useState({ bankCount: 153, examCount: 0, submissionCount: 0 });
  const [openInNewTab, setOpenInNewTab] = useState(false);

  // Filters & menus
  const [activeCategory, setActiveCategory] = useState('Tất cả');
  const [utilSearch, setUtilSearch] = useState('');
  const [themeOpen, setThemeOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Login Modal
  const [loginOpen, setLoginOpen] = useState(false);
  const [loginTab, setLoginTab] = useState<'student' | 'teacher' | 'admin'>('student');
  const [loginError, setLoginError] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [stuName, setStuName] = useState('');
  const [stuClass, setStuClass] = useState('');
  const [stuCode, setStuCode] = useState('');
  const [teaEmail, setTeaEmail] = useState('');
  const [teaPass, setTeaPass] = useState('');
  const [admEmail, setAdmEmail] = useState('hungtoan135@gmail.com');
  const [admPass, setAdmPass] = useState('');

  // Admin Modal & Editors
  const [adminOpen, setAdminOpen] = useState(false);
  const [adminTab, setAdminTab] = useState<'cards' | 'utilities' | 'teachers' | 'settings'>('cards');
  const [quickUrls, setQuickUrls] = useState<Record<string, string>>({});
  const [annDraft, setAnnDraft] = useState(portalState.announcement);
  const [newAdmPass, setNewAdmPass] = useState('');

  const [editingCard, setEditingCard] = useState<PortalCoreCard | null | 'new'>(null);
  const [editingUtil, setEditingUtil] = useState<PortalUtilityLink | null | 'new'>(null);
  const [editingTeacher, setEditingTeacher] = useState<PortalTeacherAccount | null | 'new'>(null);

  const [confirmModal, setConfirmModal] = useState<{
    title: string;
    desc: string;
    actionLabel?: string;
    onAction?: () => void;
  } | null>(null);

  const isAdmin = session?.role === 'superadmin';
  const isTeacher = isTeacherOrAbove(session?.role);

  useEffect(() => {
    hydrateDom();
  }, [hydrateDom]);

  useEffect(() => {
    const unsub = subscribeBusEvents((evt) => {
      if (evt.type === 'PORTAL_CONFIG_CHANGED') {
        const fresh = loadPortalState();
        setPortalState(fresh);
        setAnnDraft(fresh.announcement);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    Promise.all([
      idb.questions.count().catch(() => 0),
      idb.exams.count().catch(() => 0),
      idb.submissions.count().catch(() => 0),
    ]).then(([q, e, s]) => {
      setLiveCounts({ bankCount: Math.max(153, q), examCount: e, submissionCount: s });
    });
  }, []);

  const commitPortal = (next: PortalStateConfig) => {
    setPortalState(next);
    savePortalState(next);
  };

  const canViewCard = (card: PortalCoreCard): boolean => {
    if (!card.visible && !isAdmin) return false;
    if (isAdmin) return true;
    if (card.access === 'all') return true;
    if (card.access === 'student') return Boolean(session && (session.role === 'student' || isTeacher));
    if (card.access === 'teacher') return isTeacher;
    if (card.access === 'admin') return false;
    return true;
  };

  const visibleCoreCards = useMemo(() => portalState.coreCards.filter(canViewCard), [portalState.coreCards, session]);

  const filteredUtilities = useMemo(() => {
    const q = utilSearch.trim().toLowerCase();
    return portalState.utilities
      .filter((u) => isAdmin || u.visible)
      .filter((u) => activeCategory === 'Tất cả' || u.category === activeCategory)
      .filter((u) => !q || u.name.toLowerCase().includes(q) || u.description.toLowerCase().includes(q) || u.category.toLowerCase().includes(q))
      .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
  }, [portalState.utilities, isAdmin, activeCategory, utilSearch]);

  const linkedStats = useMemo(() => {
    const vis = portalState.coreCards.filter((c) => c.visible);
    const linked = vis.filter((c) => (c.url || '').trim().length > 0).length;
    return {
      linked,
      total: vis.length,
      utils: portalState.utilities.filter((u) => u.visible).length,
      teachers: portalState.teachers.filter((t) => t.active).length,
    };
  }, [portalState]);

  const openLogin = (tab: 'student' | 'teacher' | 'admin' = 'student') => {
    setLoginTab(tab);
    setLoginError('');
    setLoginOpen(true);
  };

  const openAdmin = (tab: 'cards' | 'utilities' | 'teachers' | 'settings' = 'cards') => {
    if (!isAdmin) {
      openLogin('admin');
      return;
    }
    setAdminTab(tab);
    setAnnDraft(portalState.announcement);
    const urls: Record<string, string> = {};
    portalState.coreCards.forEach((c) => {
      urls[c.id] = c.url || '';
    });
    setQuickUrls(urls);
    setAdminOpen(true);
  };

  const handleOpenCard = (card: PortalCoreCard) => {
    const url = (card.url || '').trim();
    if (!url) {
      if (isAdmin) {
        setEditingCard(card);
      } else {
        setConfirmModal({
          title: card.title,
          desc: 'Trang này hiện chưa được gắn đường dẫn đích. Quản trị viên sẽ cập nhật liên kết sớm nhất.',
        });
      }
      return;
    }
    const isInternalSubApp = /^\.?\/[a-z0-9_-]+\.html/i.test(url);
    if (isInternalSubApp && !openInNewTab) {
      window.location.href = url;
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  // ==================== LOGIN HANDLERS ====================
  const submitStudentLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!stuName.trim() || !stuClass.trim()) {
      setLoginError('Vui lòng nhập đầy đủ Họ tên và Lớp của em.');
      return;
    }
    const gMatch = stuClass.trim().match(/^(1[0-2]|[6-9])/);
    loginAsStudent(
      {
        id: stuCode.trim() || `HS_${Date.now().toString(36).toUpperCase()}`,
        name: stuName.trim(),
        cls: stuClass.trim().toUpperCase(),
        grade: gMatch?.[1] || '12',
        active: true,
      },
      false
    );
    setLoginOpen(false);
    toast(`Chào mừng học sinh ${stuName.trim()} (${stuClass.trim()})!`, 'success');
  };

  const submitTeacherLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const res = loginAsPortalTeacher(teaEmail, teaPass);
    if (!res.ok) {
      setLoginError(res.error || 'Đăng nhập Giáo viên thất bại.');
      return;
    }
    setLoginOpen(false);
    setTeaPass('');
    toast('Đăng nhập Giáo viên thành công! Đã mở khóa các phân hệ chuyên môn.', 'success');
  };

  const handleGoogleTeacher = async () => {
    setLoginError('');
    setLoginBusy(true);
    try {
      const cred = await TBSDAL.signInWithGoogle();
      const email = cred.user.email || '';
      const allowed = await TBSDAL.getAuthorizedTeachers().catch(() => [...SUPER_ADMIN_EMAILS]);
      const res = loginAsGoogleTeacher(email, cred.user.displayName || email, allowed);
      if (!res.ok) {
        setLoginError(res.error || 'Email chưa được phân quyền.');
      } else {
        setLoginOpen(false);
        toast(`Xin chào ${cred.user.displayName || email}!`, 'success');
      }
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Không thể đăng nhập Google.');
    } finally {
      setLoginBusy(false);
    }
  };

  const submitAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginBusy(true);
    try {
      const ok = await loginAsSuperAdmin(admEmail, admPass);
      if (!ok) {
        setLoginError(`Email phải thuộc SuperAdmin (${SUPER_ADMIN_EMAILS.join(' hoặc ')}) và đúng mật khẩu quản trị.`);
        return;
      }
      setLoginOpen(false);
      setAdmPass('');
      toast('Đăng nhập Quản trị viên thành công! Toàn hệ thống đã đồng bộ.', 'success');
    } finally {
      setLoginBusy(false);
    }
  };

  // ==================== ADMIN BACKUP / IMPORT ====================
  const handleImportTeachersFile = async (file: File) => {
    try {
      const buf = await file.arrayBuffer();
      const res = parseTeachersFromWorkbook(buf);
      if (!res.teachers.length) {
        toast(res.warnings[0] || 'Không đọc được danh sách giáo viên hợp lệ (cần ít nhất cột Email).', 'warning');
        return;
      }
      const { merged, addedCount, updatedCount } = mergeTeachersList(portalState.teachers, res.teachers);
      commitPortal({ ...portalState, teachers: merged });
      // Best-effort sync active Google emails to Cloud AuthorizedTeachers
      const activeEmails = Array.from(
        new Set([...SUPER_ADMIN_EMAILS, ...merged.filter((t) => t.active).map((t) => t.email.toLowerCase())])
      );
      TBSDAL.saveAuthorizedTeachers(activeEmails).catch(() => {});
      const warnSuffix = res.skipped > 0 ? ` (bỏ qua ${res.skipped} dòng)` : '';
      toast(
        `✅ Đã nhập ${res.teachers.length} GV (+${addedCount} mới, ${updatedCount} cập nhật)${warnSuffix} — đồng bộ toàn hệ thống!`,
        'success'
      );
    } catch {
      toast('Lỗi đọc tệp Excel/CSV danh sách giáo viên.', 'error');
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(portalState, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cau-hinh-cong-toan-tbs-v5.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast('Đã tải tệp sao lưu cấu hình JSON!', 'success');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<PortalStateConfig>;
        if (!Array.isArray(parsed.coreCards) || !Array.isArray(parsed.utilities)) {
          throw new Error('Invalid schema');
        }
        const next: PortalStateConfig = {
          theme: parsed.theme || portalState.theme,
          customColor: parsed.customColor || portalState.customColor,
          announcement: typeof parsed.announcement === 'string' ? parsed.announcement : portalState.announcement,
          coreCards: parsed.coreCards,
          utilities: parsed.utilities,
          teachers: Array.isArray(parsed.teachers) ? parsed.teachers : portalState.teachers,
        };
        commitPortal(next);
        if (next.theme) setPortalTheme(next.theme as PortalThemeKey);
        toast('Đã nạp cấu hình từ tệp JSON thành công!', 'success');
      } catch {
        toast('Tệp JSON không đúng định dạng cấu hình Cổng TBS.', 'error');
      }
    };
    reader.readAsText(file);
  };

  const currentThemeName =
    portalTheme === 'custom'
      ? `Tùy chỉnh (${customColor})`
      : PORTAL_THEME_PRESETS[portalTheme]?.name || 'Xanh dương nhạt';

  return (
    <div className="min-h-screen flex flex-col math-grid-bg text-slate-900 dark:text-slate-100">
      {/* ==================== HEADER / NAVBAR ==================== */}
      <header className="sticky top-0 z-40 bg-white/92 dark:bg-slate-900/92 backdrop-blur-md border-b themed-header dark:border-slate-800 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          {/* Brand */}
          <a href="#hero" className="flex items-center gap-3 min-w-0 group">
            <BrandLogoDTH3D size="md" />
            <div className="min-w-0">
              <div className="text-sm sm:text-base font-extrabold text-tbs-900 dark:text-white truncate leading-tight flex items-center gap-1.5">
                <span>Cổng Giáo Dục Toán Học</span>
                <span className="px-1.5 py-0.5 rounded-md bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 text-slate-950 font-black text-xs shadow-sm">
                  ĐTH
                </span>
              </div>
              <div className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate font-medium">
                Trường TH - THCS - THPT Thanh Bình • Hệ Sinh Thái v5.0
              </div>
            </div>
          </a>

          {/* Desktop Nav Links */}
          <nav className="hidden lg:flex items-center gap-0.5 text-xs xl:text-sm font-semibold text-slate-600 dark:text-slate-300 shrink-0">
            <a href="#hero" className="px-2.5 py-1.5 rounded-lg whitespace-nowrap hover:bg-tbs-50 dark:hover:bg-slate-800 hover:text-tbs-700 transition-colors">
              Trang chủ
            </a>
            <a href="#core-modules" className="px-2.5 py-1.5 rounded-lg whitespace-nowrap hover:bg-tbs-50 dark:hover:bg-slate-800 hover:text-tbs-700 transition-colors">
              7 Phân hệ
            </a>
            <a href="#utility-links" className="px-2.5 py-1.5 rounded-lg whitespace-nowrap hover:bg-tbs-50 dark:hover:bg-slate-800 hover:text-tbs-700 transition-colors">
              Tiện ích Toán
            </a>
            <a href="./library.html?tab=guide" className="px-2.5 py-1.5 rounded-lg whitespace-nowrap text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 transition-colors font-bold">
              Hướng dẫn
            </a>
            {isAdmin && (
              <button
                type="button"
                onClick={() => openAdmin('cards')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg whitespace-nowrap bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 transition-colors"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Quản trị</span>
              </button>
            )}
          </nav>

          {/* Theme Switcher + Dark Mode + Auth Area + Mobile Toggle */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleDarkMode}
              title={displayMode === 'dark' ? 'Chuyển sang nền sáng' : 'Chuyển sang nền tối'}
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-amber-300 transition-colors"
            >
              {displayMode === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setThemeOpen((v) => !v)}
                title="Tùy chỉnh gam màu giao diện"
                className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-tbs-50 dark:bg-slate-800 hover:bg-tbs-100 text-tbs-700 dark:text-sky-300 border border-tbs-200 dark:border-slate-700 text-xs font-bold transition-colors"
              >
                <Palette className="w-4 h-4" />
                <span className="hidden lg:inline">Màu sắc</span>
              </button>

              {themeOpen && (
                <div className="absolute right-0 mt-2 w-64 bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 p-4 space-y-3 z-50 fade-in">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-tbs-900 dark:text-white">Gam màu giao diện</span>
                    <span className="text-[11px] font-semibold text-tbs-600">{currentThemeName}</span>
                  </div>
                  <div className="grid grid-cols-5 gap-2">
                    {(Object.entries(PORTAL_THEME_PRESETS) as Array<[Exclude<PortalThemeKey, 'custom'>, (typeof PORTAL_THEME_PRESETS)['sky-light']]>).map(
                      ([key, preset]) => {
                        const active = portalTheme === key;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => {
                              setPortalTheme(key);
                              commitPortal({ ...portalState, theme: key });
                              toast(`Đã đổi gam màu: ${preset.name}`, 'info');
                            }}
                            title={preset.name}
                            className={`w-9 h-9 rounded-xl flex items-center justify-center transition-transform hover:scale-105 ${
                              active ? 'ring-2 ring-offset-2 ring-slate-800 dark:ring-white scale-105' : 'ring-1 ring-slate-200'
                            }`}
                            style={{ backgroundColor: preset.swatch }}
                          >
                            {active && <Check className="w-4 h-4 text-white drop-shadow" />}
                          </button>
                        );
                      }
                    )}
                  </div>
                  <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Tự chọn màu khác:</span>
                    <input
                      type="color"
                      value={customColor}
                      onChange={(e) => {
                        setCustomColor(e.target.value);
                        commitPortal({ ...portalState, theme: 'custom', customColor: e.target.value });
                      }}
                      className="w-7 h-7 rounded-lg border border-slate-300 cursor-pointer p-0.5 bg-white"
                    />
                  </div>
                </div>
              )}
            </div>

            {!session ? (
              <button
                type="button"
                onClick={() => openLogin('student')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-tbs-600 hover:bg-tbs-700 text-white text-xs sm:text-sm font-bold shadow-sm transition-colors"
              >
                <LogIn className="w-4 h-4" />
                <span>Đăng nhập</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <div
                  className={`hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold ${
                    isAdmin
                      ? 'bg-amber-100 text-amber-900 border-amber-300'
                      : isTeacher
                        ? 'bg-indigo-100 text-indigo-800 border-indigo-200'
                        : 'bg-sky-100 text-sky-800 border-sky-200'
                  }`}
                >
                  <span>{isAdmin ? 'Admin' : isTeacher ? 'Giáo viên' : 'Học sinh'}:</span>
                  <span className="max-w-[140px] truncate font-semibold">{session.displayName}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setAdminOpen(false);
                    toast('Đã đăng xuất khỏi toàn hệ thống.', 'warning');
                  }}
                  title="Đăng xuất"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 hover:text-rose-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  <span className="hidden sm:inline">Đăng xuất</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Mở menu điều hướng"
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 space-y-1">
            <a href="#hero" onClick={() => setMobileMenuOpen(false)} className="block px-3 py-2 rounded-lg text-sm font-semibold hover:bg-tbs-50">
              Trang chủ
            </a>
            <a href="#core-modules" onClick={() => setMobileMenuOpen(false)} className="block px-3 py-2 rounded-lg text-sm font-semibold hover:bg-tbs-50">
              7 Phân Hệ Chính
            </a>
            <a href="#utility-links" onClick={() => setMobileMenuOpen(false)} className="block px-3 py-2 rounded-lg text-sm font-semibold hover:bg-tbs-50">
              Tiện ích Toán
            </a>
            <a href="./library.html?tab=guide" onClick={() => setMobileMenuOpen(false)} className="block px-3 py-2 rounded-lg text-sm font-bold text-emerald-700 bg-emerald-50">
              Hướng dẫn sử dụng (10 ảnh &amp; AI Skills)
            </a>
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openAdmin('cards');
                }}
                className="w-full text-left px-3 py-2 rounded-lg text-sm font-semibold text-amber-800 bg-amber-50 flex items-center gap-2"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Bảng Quản trị Admin</span>
              </button>
            )}
          </div>
        )}
      </header>

      {/* ==================== HERO SECTION WITH ORIGINAL TEACHER PORTRAIT ==================== */}
      <section id="hero" className="relative overflow-hidden bg-tbs-950 text-white">
        <img
          src="./hero-teacher.jpg"
          alt="ThS. Đặng Thanh Hùng — Trường TH - THCS - THPT Thanh Bình"
          className="absolute inset-0 w-full h-full object-cover object-[76%_18%] sm:object-[74%_20%] lg:object-[72%_18%] select-none pointer-events-none"
        />
        <div className="absolute inset-0 hero-scrim" />

        <div className="absolute top-8 left-6 text-white/5 font-serif text-7xl select-none pointer-events-none hidden xl:block">∫</div>
        <div className="absolute bottom-8 left-1/3 text-white/5 font-serif text-6xl select-none pointer-events-none hidden xl:block">∑</div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex flex-wrap items-center gap-2 px-3.5 py-1.5 rounded-full glass-panel text-xs sm:text-sm font-medium text-blue-100">
                <span className="w-2 h-2 rounded-full bg-gold-400 animate-pulse" />
                <span>Hệ Sinh Thái Học Tập &amp; Luyện Thi Toán Học Hợp Nhất v5.0 • GDPT 2018</span>
              </div>

              <div className="space-y-3">
                <h1 className="tracking-tight leading-tight">
                  <span className="dth-3d-stack block text-2xl sm:text-4xl lg:text-[42px] xl:text-[46px] font-black uppercase tracking-tight">
                    <span className="dth-3d-main-back" aria-hidden="true">
                      CỔNG HỌC TẬP/THI EDUMATHTBS
                    </span>
                    <span className="dth-3d-main-front">
                      CỔNG HỌC TẬP/THI EDUMATHTBS
                    </span>
                  </span>
                  <span className="dth-3d-stack dth-calligraphy-font block text-3xl sm:text-5xl lg:text-[54px] font-bold mt-2 leading-[1.15]">
                    <span className="dth-3d-gold-back" aria-hidden="true">
                      TỔ TOÁN - TIN TBS
                    </span>
                    <span className="dth-3d-gold-front">
                      TỔ TOÁN - TIN TBS
                    </span>
                  </span>
                </h1>
                <p className="text-sm sm:text-base text-slate-200/95 max-w-2xl leading-relaxed">
                  Không gian kết nối tập trung dành cho <strong>Học sinh</strong> học tập – thi trực tuyến – chơi Game 3D, <strong>Giáo viên</strong> tổ Toán – Tin biên soạn BankQ/LaTeX/OMR, và <strong>Quản trị viên</strong> điều phối toàn bộ tài nguyên giảng dạy.
                </p>
              </div>

              {/* Dynamic Session Card */}
              <div className="glass-panel rounded-2xl p-4 sm:p-5 max-w-2xl space-y-4">
                {!session ? (
                  <>
                    <div>
                      <div className="text-xs uppercase tracking-wider text-amber-300 font-bold">Cổng đăng nhập hợp nhất (SSO)</div>
                      <div className="text-sm text-white/95 font-medium mt-0.5">
                        Đăng nhập 1 lần để đồng bộ xuyên suốt cả 6 web/app con trong hệ sinh thái
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <button
                        type="button"
                        onClick={() => openLogin('student')}
                        className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-tbs-500 hover:bg-tbs-600 text-white font-bold text-xs sm:text-sm whitespace-nowrap shadow-lg transition-all"
                      >
                        <GraduationCap className="w-4 h-4 shrink-0" />
                        <span>Học sinh học / thi</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openLogin('teacher')}
                        className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 font-bold text-xs sm:text-sm whitespace-nowrap transition-all"
                      >
                        <Briefcase className="w-4 h-4 shrink-0" />
                        <span>Giáo viên (GV)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openLogin('admin')}
                        className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-gold-500 hover:bg-gold-400 text-tbs-950 font-extrabold text-xs sm:text-sm whitespace-nowrap shadow-lg transition-all"
                      >
                        <ShieldCheck className="w-4 h-4 shrink-0" />
                        <span>Quản trị Admin</span>
                      </button>
                    </div>
                  </>
                ) : isAdmin ? (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-300 uppercase tracking-wider">
                        <ShieldCheck className="w-4 h-4" />
                        <span>Phiên Quản Trị Viên Đang Hoạt Động</span>
                      </div>
                      <div className="text-base font-bold text-white">Xin chào {session.displayName} ({session.email})</div>
                      <div className="text-xs text-blue-100/90">
                        Toàn quyền quản trị 6 web/app con, gắn link, phân quyền giáo viên và điều hành Cloud.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openAdmin('cards')}
                      className="px-4 py-2.5 rounded-xl bg-gold-500 hover:bg-gold-400 text-tbs-950 font-extrabold text-xs sm:text-sm shadow-md flex items-center gap-1.5 shrink-0"
                    >
                      <SlidersHorizontal className="w-4 h-4" />
                      <span>Mở Bảng Quản Trị</span>
                    </button>
                  </div>
                ) : isTeacher ? (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-sky-300 uppercase tracking-wider">
                        <UserCheck className="w-4 h-4" />
                        <span>Giáo Viên Được Phân Quyền</span>
                      </div>
                      <div className="text-base font-bold text-white">Xin chào {session.displayName}</div>
                      <div className="text-xs text-blue-100/90">
                        {session.department || 'Tổ Toán – Tin'} {session.email ? `• ${session.email}` : ''}
                      </div>
                    </div>
                    <a
                      href="#core-modules"
                      className="px-4 py-2.5 rounded-xl bg-white text-tbs-900 hover:bg-blue-50 font-bold text-xs sm:text-sm shadow-md inline-flex items-center gap-1.5 shrink-0"
                    >
                      <span>Vào phân hệ chuyên môn</span>
                      <ArrowDown className="w-4 h-4" />
                    </a>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-300 uppercase tracking-wider">
                        <Sparkles className="w-4 h-4" />
                        <span>Sẵn Sàng Học Tập, Thi &amp; Chinh Phục 3D</span>
                      </div>
                      <div className="text-base font-bold text-white">
                        Chào em {session.displayName} — Lớp {session.student?.cls || ''}
                      </div>
                      <div className="text-xs text-blue-100/90">
                        {session.student?.id ? `Mã HS/SBD: ${session.student.id} • ` : ''}Chúc em có một buổi học tập và thi đạt kết quả cao!
                      </div>
                    </div>
                    <a
                      href="#core-modules"
                      className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-tbs-950 font-extrabold text-xs sm:text-sm shadow-md inline-flex items-center gap-1.5 shrink-0"
                    >
                      <span>Bắt đầu ngay</span>
                      <ArrowDown className="w-4 h-4" />
                    </a>
                  </div>
                )}
              </div>

              {/* Quick Live Stats Strip */}
              <div className="grid grid-cols-3 gap-3 max-w-xl pt-1">
                <div className="glass-panel rounded-xl px-3.5 py-2.5">
                  <div className="text-xl sm:text-2xl font-extrabold text-amber-300">
                    {linkedStats.linked}/{linkedStats.total}
                  </div>
                  <div className="text-[11px] sm:text-xs text-slate-200 font-medium">Web/App con liên thông</div>
                </div>
                <div className="glass-panel rounded-xl px-3.5 py-2.5">
                  <div className="text-xl sm:text-2xl font-extrabold text-sky-300">{liveCounts.bankCount}+</div>
                  <div className="text-[11px] sm:text-xs text-slate-200 font-medium">Câu hỏi BankQ sẵn sàng</div>
                </div>
                <div className="glass-panel rounded-xl px-3.5 py-2.5">
                  <div className="text-xl sm:text-2xl font-extrabold text-emerald-300">{linkedStats.teachers}</div>
                  <div className="text-[11px] sm:text-xs text-slate-200 font-medium">GV được phân quyền</div>
                </div>
              </div>
            </div>

            {/* Right Floating Academic Badge */}
            <div className="lg:col-span-5 flex flex-col justify-end items-start lg:items-end lg:min-h-[380px]">
              <div className="rounded-2xl px-4 py-3 text-left max-w-xs shadow-xl bg-tbs-950/72 backdrop-blur-md border border-white/25 space-y-2">
                <div className="flex items-start gap-2.5">
                  <div className="w-9 h-9 rounded-full bg-gold-500/20 border border-gold-400/40 flex items-center justify-center text-gold-400 shrink-0 mt-0.5">
                    <GraduationCap className="w-5 h-5" />
                  </div>
                  <div className="space-y-0.5">
                    <div className="text-xs sm:text-sm font-extrabold text-white leading-tight">ThS. Đặng Thanh Hùng</div>
                    <div className="text-[11px] text-amber-200 font-semibold leading-snug">Thạc sĩ chuyên ngành LL&amp;PPDH Toán</div>
                    <div className="text-[11px] text-blue-100/90">Trường Đại học Vinh • Tổ Toán – Tin TBS</div>
                  </div>
                </div>
                <div className="pt-1.5 border-t border-white/15 flex items-center justify-between gap-3 text-[11px] text-blue-100">
                  <a href="tel:0919022202" className="inline-flex items-center gap-1.5 font-bold text-white hover:text-amber-300 transition-colors">
                    <Phone className="w-3.5 h-3.5 text-amber-300" />
                    <span>0919.022.202</span>
                  </a>
                  <span className="text-blue-200/80 truncate">hungtoan135@gmail.com</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== ANNOUNCEMENT BANNER ==================== */}
      <div className="bg-tbs-900 border-y border-tbs-800 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="px-2 py-0.5 rounded-md bg-gold-500 text-tbs-950 font-bold text-[11px] uppercase tracking-wider shrink-0">
              Thông báo
            </span>
            <p className="truncate text-blue-100 font-medium">{portalState.announcement}</p>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={() => openAdmin('settings')}
              className="inline-flex shrink-0 text-amber-300 hover:text-amber-200 text-xs font-semibold items-center gap-1"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Sửa</span>
            </button>
          )}
        </div>
      </div>

      {/* ==================== MAIN CONTENT ==================== */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
        {/* SECTION 0: V4_UNIFIED RADIANT SCHOOL LOGO HALO & 5 CORE VALUES CENTERPIECE */}
        <section aria-label="Biểu trưng Trường Thanh Bình và 5 Giá Trị Cốt Lõi" className="tbs-fade-up">
          <div className="tbs-hero-arena rounded-3xl p-6 sm:p-8 lg:p-9 text-white">
            <div className="tbs-hero-grid" />

            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-4 items-center">
              {/* LEFT: Ecosystem Identity & Telemetry */}
              <div className="lg:col-span-4 space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-cyan-400/15 backdrop-blur-md border border-cyan-300/30 text-cyan-100">
                    <Cpu className="w-3.5 h-3.5 text-amber-300" />
                    CAS Engine • KaTeX • 3D • PWA Offline
                  </span>
                </div>

                <h2 className="text-2xl sm:text-3xl font-black leading-tight">
                  Hệ Sinh Thái Toán Học <span className="tbs-shimmer-text">Thanh Bình</span>
                </h2>

                <p className="text-xs sm:text-sm text-slate-100/90 leading-relaxed">
                  Hợp nhất chuẩn <strong className="text-white">GDPT 2018 (4 Phần)</strong>, hồ sơ{' '}
                  <strong className="text-white">Công văn 7991</strong>,{' '}
                  <strong className="text-white">LMS Vá gốc 16 kỹ năng</strong>,{' '}
                  <strong className="text-white">14 Gameshow + Game 3D 42 tầng</strong>,{' '}
                  <strong className="text-white">Xưởng LaTeX ex_test.sty</strong> và{' '}
                  <strong className="text-white">Bảng Trắng Vô Cực</strong>.
                </p>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  {[
                    { val: '7 Phân Hệ', sub: 'Liên Thông 1 Chạm' },
                    { val: '14 Games + 3D', sub: '42 Tầng Khối 6–12' },
                    { val: `${liveCounts.bankCount}+ Câu`, sub: 'Ngân Hàng BankQ' },
                    { val: '100% CAS', sub: 'Chấm Toán Chuẩn' },
                  ].map((stat) => (
                    <div
                      key={stat.val}
                      className="px-3 py-2 rounded-2xl bg-white/12 backdrop-blur-md border border-white/20"
                    >
                      <div className="text-xs sm:text-sm font-extrabold text-white leading-tight">{stat.val}</div>
                      <div className="text-[10.5px] font-medium text-cyan-100/85 mt-0.5 truncate">{stat.sub}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* CENTER: Radiant School Logo with Sunburst Halo from Center + School Name + 5 Core Values */}
              <div className="lg:col-span-5 flex flex-col items-center text-center py-2">
                {/* Top Row: School Name */}
                <div className="relative z-10 inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/14 backdrop-blur-md border border-amber-200/40 shadow-lg">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-300 shadow-[0_0_8px_#fde047]" />
                  <span className="text-xs sm:text-[13px] font-black tracking-wider text-amber-100 drop-shadow">
                    TRƯỜNG TH - THCS - THPT THANH BÌNH
                  </span>
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-300 shadow-[0_0_8px_#fde047]" />
                </div>

                {/* Big Center School Logo with Radiant Halo Rays from Center */}
                <div className="relative flex items-center justify-center w-44 h-44 sm:w-52 sm:h-52 my-1 select-none">
                  <div className="tbs-halo-rays" />
                  <div className="tbs-halo-rays-reverse" />
                  <div className="tbs-halo-glow" />
                  <div className="tbs-halo-ring" />
                  <div className="relative z-10 w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-white p-2 shadow-[0_0_40px_rgba(254,240,138,0.65),0_12px_28px_rgba(15,23,42,0.45)] ring-4 ring-amber-200/80 flex items-center justify-center transition-transform duration-500 hover:scale-105">
                    <img
                      src="./logo.png"
                      alt="Logo Trường TH - THCS - THPT Thanh Bình"
                      className="w-full h-full rounded-full object-contain"
                    />
                  </div>
                </div>

                {/* Bottom Row: 5 Core Values */}
                <div className="relative z-10 space-y-1.5 max-w-md">
                  <div className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-amber-200/90">
                    ✦ 5 Giá Trị Cốt Lõi ✦
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    {['Trung Thực', 'Trách nhiệm', 'Kỷ luật', 'Tôn trọng', 'Tiến bộ mỗi ngày'].map((val) => (
                      <span
                        key={val}
                        className="px-2.5 py-1 rounded-full text-[11px] sm:text-xs font-extrabold bg-white/15 backdrop-blur-md border border-white/25 text-white shadow-sm"
                      >
                        {val}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* RIGHT: Floating Math Glyphs & Quick Launch */}
              <div className="hidden lg:flex lg:col-span-3 flex-col items-end gap-3.5">
                <div className="tbs-float px-4 py-2.5 rounded-2xl bg-white/12 backdrop-blur-md border border-white/20 text-cyan-100 font-mono text-xs xl:text-sm font-bold shadow-xl select-none pointer-events-none">
                  ∫ f(x) dx = F(b) − F(a)
                </div>
                <div
                  className="tbs-float px-4 py-2.5 rounded-2xl bg-white/12 backdrop-blur-md border border-white/20 text-amber-100 font-mono text-xs xl:text-sm font-bold shadow-xl mr-4 select-none pointer-events-none"
                  style={{ animationDelay: '1.4s' }}
                >
                  y&apos; = 3ax² + 2bx + c = 0
                </div>
                <div
                  className="tbs-float px-4 py-2.5 rounded-2xl bg-white/12 backdrop-blur-md border border-white/20 text-pink-100 font-mono text-xs xl:text-sm font-bold shadow-xl select-none pointer-events-none"
                  style={{ animationDelay: '2.6s' }}
                >
                  P(A|B) = P(A∩B) / P(B)
                </div>
                <a
                  href="./arena.html?mode=3d"
                  className="mt-1 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 font-black text-xs shadow-lg hover:brightness-105 transition"
                >
                  <Box className="w-4 h-4" /> Chơi Game 3D Mảnh Ghép →
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 1: CORE SUB-APPS */}
        <section id="core-modules" className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-tbs-600">
                <LayoutGrid className="w-4 h-4" />
                <span>Hệ Sinh Thái Web/App Con Liên Thông Toàn Diện</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-tbs-900 dark:text-white tracking-tight">
                Các Phân Hệ Chính Trong Hệ Thống
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl">
                Toàn bộ dữ liệu học tập, đề thi, OMR, Game 3D, BankQ–LaTeX và quản trị tổ chuyên môn được liên kết chặt chẽ trên cùng nền tảng SSO &amp; IndexedDB/Cloud.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 shadow-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={openInNewTab}
                  onChange={(e) => setOpenInNewTab(e.target.checked)}
                  className="rounded text-tbs-600"
                />
                <span>Mở ở tab mới</span>
              </label>

              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 shadow-sm">
                <Eye className="w-3.5 h-3.5 text-tbs-600" />
                <span>
                  {!session
                    ? 'Chế độ khách (Công khai)'
                    : isAdmin
                      ? 'Toàn quyền Quản trị (Admin)'
                      : isTeacher
                        ? `Giáo viên: ${session.displayName}`
                        : `Học sinh: ${session.displayName} (${session.student?.cls || ''})`}
                </span>
              </div>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setEditingCard('new')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-tbs-600 hover:bg-tbs-700 text-white text-xs sm:text-sm font-semibold shadow-sm"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Thêm thẻ chính</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleCoreCards.map((card) => {
              const theme = COLOR_THEMES[card.color] || COLOR_THEMES.blue;
              const hasLink = Boolean((card.url || '').trim());
              return (
                <article
                  key={card.id}
                  className={`portal-card group bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/90 dark:border-slate-800 ${
                    !card.visible ? 'opacity-60 border-dashed' : ''
                  } overflow-hidden flex flex-col shadow-sm`}
                >
                  <div className={`h-1.5 w-full bg-gradient-to-r ${theme.accent}`} />
                  <div className="p-6 flex-1 flex flex-col gap-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className={`w-12 h-12 rounded-2xl ${theme.bg} ${theme.text} border ${theme.border} flex items-center justify-center shrink-0 shadow-sm`}>
                        <DynamicIcon name={card.icon} className="w-6 h-6" />
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${theme.badge}`}>{card.badge || 'Phân hệ'}</span>
                        {!card.visible && <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-700">Đang ẩn</span>}
                      </div>
                    </div>

                    <div className="space-y-1.5 flex-1">
                      <h3 className="text-lg font-extrabold text-tbs-900 dark:text-white leading-snug group-hover:text-tbs-600 transition-colors">
                        {card.title}
                      </h3>
                      <div className={`text-xs font-semibold ${theme.text}`}>{card.subtitle}</div>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed pt-1">{card.description}</p>
                    </div>

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                      <div className={`flex items-center gap-1.5 text-[11px] font-semibold ${hasLink ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-600'}`}>
                        <span className={`w-2 h-2 rounded-full ${hasLink ? 'bg-emerald-500' : 'bg-amber-400'}`} />
                        <span>{hasLink ? 'Đã kết nối trực tiếp' : 'Chờ gắn link'}</span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => setEditingCard(card)}
                            title="Chỉnh sửa thẻ"
                            className="p-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleOpenCard(card)}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                            hasLink ? 'bg-tbs-600 hover:bg-tbs-700 text-white shadow-sm' : 'bg-slate-100 hover:bg-tbs-50 text-slate-700'
                          }`}
                        >
                          <span>{hasLink ? 'Mở ứng dụng' : isAdmin ? 'Gắn link ngay' : 'Xem thông tin'}</span>
                          {hasLink ? <ExternalLink className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* SECTION 2: UTILITY LINKS */}
        <section id="utility-links" className="space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/90 dark:border-slate-800 shadow-sm p-5 sm:p-8 space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  <Compass className="w-4 h-4" />
                  <span>Kho liên kết mở rộng</span>
                </div>
                <h2 className="text-2xl font-extrabold text-tbs-900 dark:text-white tracking-tight">
                  Liên Kết Tiện Ích &amp; Công Cụ Toán Học
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Tập hợp các công cụ vẽ đồ thị, tính toán đại số, biên dịch LaTeX/Typst và tài nguyên AI hỗ trợ dạy &amp; học Toán.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative flex-1 sm:flex-initial min-w-[210px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={utilSearch}
                    onChange={(e) => setUtilSearch(e.target.value)}
                    placeholder="Tìm tiện ích, công cụ..."
                    className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-tbs-500/30"
                  />
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setEditingUtil('new')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold shadow-sm"
                  >
                    <Link2 className="w-4 h-4" />
                    <span>Thêm tiện ích</span>
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {['Tất cả', ...UTILITY_CATEGORIES].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all ${
                    activeCategory === cat
                      ? 'bg-tbs-800 text-white shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {filteredUtilities.map((u) => (
                <div
                  key={u.id}
                  className={`group relative bg-slate-50/80 dark:bg-slate-800/60 hover:bg-white dark:hover:bg-slate-800 rounded-2xl border border-slate-200/90 dark:border-slate-700 hover:border-tbs-300 ${
                    !u.visible ? 'opacity-55 border-dashed' : ''
                  } p-4 flex flex-col justify-between gap-3 transition-all hover:shadow-md`}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="w-9 h-9 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-tbs-700 dark:text-sky-400 flex items-center justify-center shrink-0 shadow-sm group-hover:bg-tbs-600 group-hover:text-white transition-colors">
                        <DynamicIcon name={u.icon} className="w-4 h-4" />
                      </div>
                      <div className="flex items-center gap-1">
                        {u.pinned && <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">Ghim</span>}
                        {!u.visible && <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-bold">Ẩn</span>}
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => setEditingUtil(u)}
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-amber-100 hover:text-amber-800"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <div>
                      <h4 className="font-bold text-sm text-tbs-900 dark:text-white leading-snug">{u.name}</h4>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 line-clamp-2 leading-relaxed">{u.description}</p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-200/70 dark:border-slate-700">
                    <span className="text-[10px] font-semibold text-slate-500 truncate max-w-[130px]">{u.category}</span>
                    <button
                      type="button"
                      onClick={() => u.url && window.open(u.url, '_blank', 'noopener,noreferrer')}
                      className="inline-flex items-center gap-1 text-xs font-bold text-tbs-600 dark:text-sky-400 hover:text-tbs-800"
                    >
                      <span>Mở</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 3: ROLE GUIDE */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 flex items-start gap-4 shadow-sm">
            <div className="w-11 h-11 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
              <BookOpenCheck className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="font-bold text-slate-900 dark:text-white text-sm">Cổng Học Sinh</h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Đăng nhập 1 lần để vào ngay LMS Toán Gốc, Phòng Thi 4 phần, Kho Học Liệu, 14 Gameshow &amp; Xưởng Chế Tạo MathForge 3D.
              </p>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 flex items-start gap-4 shadow-sm">
            <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <UserCheck className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="font-bold text-slate-900 dark:text-white text-sm">Giáo Viên Được Phân Quyền</h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Mở khóa BankQ, Xưởng LaTeX Pro + Typst, Studio CV 7991, Quét OMR, Bảng Trắng Vô Cực và Cổng Tổ Chuyên Môn Toán – Tin.
              </p>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 flex items-start gap-4 shadow-sm">
            <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <Shield className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="font-bold text-slate-900 dark:text-white text-sm">Quản Trị Viên (SuperAdmin)</h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Đồng bộ 2 tài khoản <span className="font-semibold text-tbs-700 dark:text-sky-400">hungtoan135@gmail.com</span> &amp; <span className="font-semibold text-tbs-700 dark:text-sky-400">tailieutoantbs@gmail.com</span> toàn quyền điều hành hệ sinh thái.
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* ==================== FOOTER ==================== */}
      <footer className="bg-tbs-950 text-slate-300 border-t border-tbs-900 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs sm:text-sm">
          <div className="flex items-start sm:items-center gap-3 group">
            <BrandLogoDTH3D size="sm" />
            <div className="space-y-0.5">
              <div className="font-bold text-white">Cổng Giáo Dục Toán Học — Trường TH, THCS và THPT Thanh Bình</div>
              <div className="text-blue-200/90 text-xs">
                <strong className="text-white">ThS. Đặng Thanh Hùng</strong> • Thạc sĩ chuyên ngành LL&amp;PPDH Toán, Trường Đại học Vinh
              </div>
              <div className="text-slate-300 text-xs flex flex-wrap items-center gap-x-3 gap-y-1">
                <a href="tel:0919022202" className="inline-flex items-center gap-1 hover:text-amber-300 font-semibold">
                  <Phone className="w-3 h-3 text-amber-300" />
                  <span>ĐT: 0919.022.202</span>
                </a>
                <span>•</span>
                <span>hungtoan135@gmail.com • tailieutoantbs@gmail.com</span>
              </div>
            </div>
          </div>
          <div className="text-slate-400 text-xs text-center sm:text-right">
            Hệ sinh thái hợp nhất v5.0 (6 Web/App con • IndexedDB + Cloud Firebase • PWA)
          </div>
        </div>
      </footer>

      {/* ==================== LOGIN MODAL ==================== */}
      {loginOpen && (
        <div className="fixed inset-0 z-50 modal-backdrop flex items-center justify-center p-4" onClick={() => setLoginOpen(false)}>
          <div
            className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden fade-in border border-slate-200 dark:border-slate-700"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-r from-tbs-900 to-tbs-700 px-6 py-5 text-white flex items-center justify-between">
              <div>
                <h3 className="text-lg font-extrabold">Đăng Nhập Hệ Thống TBS</h3>
                <p className="text-xs text-blue-100 mt-0.5">Đăng nhập 1 lần — đồng bộ xuyên suốt cả 6 web/app con</p>
              </div>
              <button type="button" onClick={() => setLoginOpen(false)} className="p-1.5 rounded-lg hover:bg-white/15">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 bg-slate-100 dark:bg-slate-800 p-1.5 m-5 mb-0 rounded-2xl text-xs sm:text-sm font-bold">
              {(['student', 'teacher', 'admin'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setLoginTab(tab);
                    setLoginError('');
                  }}
                  className={`py-2.5 rounded-xl transition-all flex items-center justify-center gap-1.5 ${
                    loginTab === tab ? 'bg-white dark:bg-slate-900 text-tbs-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {tab === 'student' && <GraduationCap className="w-4 h-4" />}
                  {tab === 'teacher' && <Briefcase className="w-4 h-4" />}
                  {tab === 'admin' && <ShieldCheck className="w-4 h-4" />}
                  <span>{tab === 'student' ? 'Học sinh' : tab === 'teacher' ? 'Giáo viên' : 'Admin'}</span>
                </button>
              ))}
            </div>

            {loginError && (
              <div className="mx-6 mt-4 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{loginError}</span>
              </div>
            )}

            {loginTab === 'student' && (
              <form onSubmit={submitStudentLogin} className="p-6 space-y-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">Họ và tên học sinh *</label>
                  <input
                    required
                    value={stuName}
                    onChange={(e) => setStuName(e.target.value)}
                    placeholder="VD: Nguyễn Minh Khang"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">Lớp *</label>
                    <input
                      required
                      value={stuClass}
                      onChange={(e) => setStuClass(e.target.value)}
                      placeholder="VD: 12A1"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">Mã HS / SBD (tùy chọn)</label>
                    <input
                      value={stuCode}
                      onChange={(e) => setStuCode(e.target.value)}
                      placeholder="VD: TBS1201"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                    />
                  </div>
                </div>
                <div className="pt-1 flex flex-col gap-2">
                  <button type="submit" className="w-full py-2.5 rounded-xl bg-tbs-600 hover:bg-tbs-700 text-white font-bold text-sm shadow-md">
                    Vào Học Tập &amp; Thi Ngay
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStuName('Nguyễn Minh Khang');
                      setStuClass('12A1');
                      setStuCode('TBS1201');
                    }}
                    className="w-full py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 font-semibold text-xs"
                  >
                    Điền nhanh học sinh mẫu (Nguyễn Minh Khang • 12A1)
                  </button>
                </div>
              </form>
            )}

            {loginTab === 'teacher' && (
              <form onSubmit={submitTeacherLogin} className="p-6 space-y-4">
                <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-100 text-xs text-indigo-800">
                  Dành cho giáo viên đã được Admin cấp quyền (hoặc đăng nhập bằng Google OAuth).
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold">Email giáo viên *</label>
                  <input
                    required
                    type="email"
                    value={teaEmail}
                    onChange={(e) => setTeaEmail(e.target.value)}
                    placeholder="gv.toan1@tbs.edu.vn"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold">Mã truy cập giáo viên *</label>
                  <input
                    required
                    type="password"
                    value={teaPass}
                    onChange={(e) => setTeaPass(e.target.value)}
                    placeholder="Nhập mã truy cập..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                  />
                </div>
                <button type="submit" className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-md">
                  Đăng Nhập Giáo Viên
                </button>
                <button
                  type="button"
                  disabled={loginBusy}
                  onClick={handleGoogleTeacher}
                  className="w-full py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold"
                >
                  Đăng nhập nhanh bằng Google OAuth
                </button>
              </form>
            )}

            {loginTab === 'admin' && (
              <form onSubmit={submitAdminLogin} className="p-6 space-y-4">
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  Cả 2 email <strong>hungtoan135@gmail.com</strong> và <strong>tailieutoantbs@gmail.com</strong> đều được cấp quyền SuperAdmin.
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold">Email Quản trị viên *</label>
                  <input
                    required
                    type="email"
                    value={admEmail}
                    onChange={(e) => setAdmEmail(e.target.value)}
                    placeholder="hungtoan135@gmail.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold">Mật khẩu Quản trị *</label>
                  <input
                    required
                    type="password"
                    value={admPass}
                    onChange={(e) => setAdmPass(e.target.value)}
                    placeholder="Nhập mật khẩu quản trị..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                  />
                </div>
                <button
                  disabled={loginBusy}
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-tbs-950 font-extrabold text-sm shadow-md"
                >
                  {loginBusy ? 'Đang xác thực...' : 'Đăng Nhập Quản Trị Viên'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ==================== ADMIN MANAGEMENT CENTER MODAL ==================== */}
      {adminOpen && isAdmin && (
        <div className="fixed inset-0 z-50 modal-backdrop flex items-center justify-center p-3 sm:p-5" onClick={() => setAdminOpen(false)}>
          <div
            className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden fade-in border border-slate-200 dark:border-slate-700"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-r from-tbs-950 via-tbs-900 to-tbs-800 px-6 py-4 text-white flex items-center justify-between gap-4 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-300/40 text-amber-300 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base sm:text-lg font-extrabold truncate">Trung Tâm Quản Trị Cổng Toán TBS</h3>
                  <p className="text-xs text-blue-200 truncate">Admin: {session?.email} • Quản lý 6 app con, tiện ích &amp; phân quyền giáo viên</p>
                </div>
              </div>
              <button type="button" onClick={() => setAdminOpen(false)} className="p-2 rounded-xl hover:bg-white/15">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 sm:px-6 flex items-center gap-1 overflow-x-auto shrink-0">
              {(
                [
                  ['cards', 'Thẻ trang chính', LayoutGrid],
                  ['utilities', 'Link tiện ích khác', Link2],
                  ['teachers', 'Phân quyền Giáo viên', Users],
                  ['settings', 'Cài đặt & Sao lưu', Settings],
                ] as const
              ).map(([tab, label, Icon]) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setAdminTab(tab)}
                  className={`px-4 py-3 text-xs sm:text-sm font-bold border-b-2 whitespace-nowrap flex items-center gap-1.5 ${
                    adminTab === tab
                      ? 'border-tbs-600 text-tbs-700 bg-white dark:bg-slate-900 dark:text-sky-400'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto flex-1 bg-slate-50/50 dark:bg-slate-950/40">
              {adminTab === 'cards' && (
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h4 className="font-extrabold text-tbs-900 dark:text-white text-sm sm:text-base">
                        Danh sách Thẻ Trang Chính ({portalState.coreCards.length})
                      </h4>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        Mặc định đã gắn sẵn 6 web/app con (./lms.html .. ./dept.html). Admin vẫn có thể đổi URL, ẩn/hiện hoặc sắp xếp lại.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditingCard('new')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-tbs-600 hover:bg-tbs-700 text-white text-xs font-bold shadow-sm shrink-0"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Thêm thẻ mới</span>
                    </button>
                  </div>

                  <div className="space-y-3">
                    {portalState.coreCards.map((c, idx) => (
                      <div key={c.id} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col lg:flex-row lg:items-center gap-3 shadow-sm">
                        <div className="flex-1 min-w-0 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-sm">{c.title}</span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800">{accessLabel(c.access)}</span>
                            {!c.visible && <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700">Đang ẩn</span>}
                          </div>
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={quickUrls[c.id] ?? c.url}
                              onChange={(e) => setQuickUrls((p) => ({ ...p, [c.id]: e.target.value }))}
                              className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const nextUrl = normalizeUrl(quickUrls[c.id] ?? c.url);
                                const nextCards = portalState.coreCards.map((item) => (item.id === c.id ? { ...item, url: nextUrl } : item));
                                commitPortal({ ...portalState, coreCards: nextCards });
                                toast(`Đã cập nhật link cho "${c.title}"!`, 'success');
                              }}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shrink-0"
                            >
                              Lưu link
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => {
                              const arr = [...portalState.coreCards];
                              [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]];
                              commitPortal({ ...portalState, coreCards: arr });
                            }}
                            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-35"
                          >
                            <ChevronUp className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === portalState.coreCards.length - 1}
                            onClick={() => {
                              const arr = [...portalState.coreCards];
                              [arr[idx + 1], arr[idx]] = [arr[idx], arr[idx + 1]];
                              commitPortal({ ...portalState, coreCards: arr });
                            }}
                            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-35"
                          >
                            <ChevronDown className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingCard(c)}
                            className="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold"
                          >
                            Sửa
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmModal({
                                title: 'Xác nhận xóa thẻ chính?',
                                desc: `Bạn có chắc muốn xóa thẻ "${c.title}"?`,
                                actionLabel: 'Xóa thẻ',
                                onAction: () => {
                                  commitPortal({ ...portalState, coreCards: portalState.coreCards.filter((x) => x.id !== c.id) });
                                  toast('Đã xóa thẻ trang chính.', 'warning');
                                },
                              })
                            }
                            className="p-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {adminTab === 'utilities' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <h4 className="font-extrabold text-sm sm:text-base">Quản lý Liên Kết Tiện Ích ({portalState.utilities.length})</h4>
                    <button
                      type="button"
                      onClick={() => setEditingUtil('new')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Thêm liên kết tiện ích</span>
                    </button>
                  </div>
                  <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 font-bold">
                        <tr>
                          <th className="px-4 py-3">Tên tiện ích</th>
                          <th className="px-4 py-3">Danh mục</th>
                          <th className="px-4 py-3">URL</th>
                          <th className="px-4 py-3 text-center">Trạng thái</th>
                          <th className="px-4 py-3 text-right">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {portalState.utilities.map((u) => (
                          <tr key={u.id}>
                            <td className="px-4 py-3 font-bold">
                              {u.name}
                              {u.pinned && <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px]">Ghim</span>}
                            </td>
                            <td className="px-4 py-3 text-slate-500">{u.category}</td>
                            <td className="px-4 py-3 max-w-[200px] truncate text-tbs-600">{u.url}</td>
                            <td className="px-4 py-3 text-center">
                              <button
                                type="button"
                                onClick={() => {
                                  const next = portalState.utilities.map((x) => (x.id === u.id ? { ...x, visible: !x.visible } : x));
                                  commitPortal({ ...portalState, utilities: next });
                                }}
                                className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                                  u.visible ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                                }`}
                              >
                                {u.visible ? 'Đang hiện' : 'Đang ẩn'}
                              </button>
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                              <button type="button" onClick={() => setEditingUtil(u)} className="px-2.5 py-1.5 rounded-lg bg-amber-50 text-amber-800 font-bold">
                                Sửa
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  commitPortal({ ...portalState, utilities: portalState.utilities.filter((x) => x.id !== u.id) });
                                  toast('Đã xóa tiện ích.', 'warning');
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-700 font-bold"
                              >
                                Xóa
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {adminTab === 'teachers' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h4 className="font-extrabold text-sm sm:text-base">Danh sách Giáo Viên Phân Quyền ({portalState.teachers.length})</h4>
                      <p className="text-xs text-slate-500">Đồng bộ trực tiếp với Cổng Tổ Chuyên Môn (dept.html) và đăng nhập SSO toàn hệ thống.</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={downloadTeacherTemplateXlsx}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold"
                        title="Tải tệp Excel mẫu cấp tài khoản giáo viên"
                      >
                        <Download className="w-4 h-4 text-emerald-600" />
                        <span>Tải mẫu GV (.xlsx)</span>
                      </button>
                      <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer">
                        <Upload className="w-4 h-4" />
                        <span>Nhập Excel/CSV GV</span>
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
                      <button
                        type="button"
                        onClick={() => setEditingTeacher('new')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold"
                      >
                        <UserPlus className="w-4 h-4" />
                        <span>Cấp quyền giáo viên</span>
                      </button>
                    </div>
                  </div>
                  <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 font-bold">
                        <tr>
                          <th className="px-4 py-3">Họ tên</th>
                          <th className="px-4 py-3">Email</th>
                          <th className="px-4 py-3">Bộ môn / Vai trò</th>
                          <th className="px-4 py-3">Mã truy cập</th>
                          <th className="px-4 py-3 text-center">Trạng thái</th>
                          <th className="px-4 py-3 text-right">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {portalState.teachers.map((t) => (
                          <tr key={t.id}>
                            <td className="px-4 py-3 font-bold">
                              <div>{t.name}</div>
                              {t.assignedClasses && t.assignedClasses.length > 0 && (
                                <div className="text-[10px] font-medium text-slate-500 mt-0.5">
                                  Lớp: {t.assignedClasses.join(', ')}
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-3 text-indigo-600 font-medium">
                              <div>{t.email}</div>
                              {t.phone && <div className="text-[10px] font-mono text-slate-500">Zalo/SĐT: {t.phone}</div>}
                            </td>
                            <td className="px-4 py-3">
                              {t.department}{' '}
                              {t.role === 'lead' && <span className="ml-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">Tổ trưởng</span>}
                            </td>
                            <td className="px-4 py-3">
                              <code className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-bold">{t.accessCode}</code>
                            </td>
                            <td className="px-4 py-3 text-center">
                              <button
                                type="button"
                                onClick={() => {
                                  const next = portalState.teachers.map((x) => (x.id === t.id ? { ...x, active: !x.active } : x));
                                  commitPortal({ ...portalState, teachers: next });
                                }}
                                className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                                  t.active ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700'
                                }`}
                              >
                                {t.active ? 'Hoạt động' : 'Tạm khóa'}
                              </button>
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                              <button type="button" onClick={() => setEditingTeacher(t)} className="px-2.5 py-1.5 rounded-lg bg-amber-50 text-amber-800 font-bold">
                                Sửa
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  commitPortal({ ...portalState, teachers: portalState.teachers.filter((x) => x.id !== t.id) });
                                  toast('Đã thu hồi quyền giáo viên.', 'warning');
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-700 font-bold"
                              >
                                Xóa
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {adminTab === 'settings' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-5">
                    <div className="space-y-2">
                      <h4 className="font-extrabold text-sm">Thông báo trên thanh đầu trang</h4>
                      <textarea
                        rows={3}
                        value={annDraft}
                        onChange={(e) => setAnnDraft(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-xs sm:text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          commitPortal({ ...portalState, announcement: annDraft.trim() || DEFAULT_PORTAL_STATE.announcement });
                          toast('Đã cập nhật thanh thông báo!', 'success');
                        }}
                        className="px-4 py-2 rounded-xl bg-tbs-600 text-white text-xs font-bold"
                      >
                        Cập nhật thông báo
                      </button>
                    </div>

                    <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
                      <h4 className="font-extrabold text-sm">Đổi mật khẩu SuperAdmin (Áp dụng cho cả 2 email Admin)</h4>
                      <input
                        type="password"
                        value={newAdmPass}
                        onChange={(e) => setNewAdmPass(e.target.value)}
                        placeholder="Nhập mật khẩu mới (tối thiểu 6 ký tự)"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-xs sm:text-sm"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await updateStorageAdminPassword(newAdmPass.trim(), undefined, session?.email);
                            setNewAdmPass('');
                            toast('Đã cập nhật mật khẩu SuperAdmin (SHA-256)!', 'success');
                          } catch (err) {
                            toast(err instanceof Error ? err.message : 'Lỗi đổi mật khẩu.', 'error');
                          }
                        }}
                        className="px-4 py-2 rounded-xl bg-amber-500 text-tbs-950 text-xs font-extrabold"
                      >
                        Lưu mật khẩu mới
                      </button>
                    </div>
                  </div>

                  <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
                    <div className="space-y-1">
                      <h4 className="font-extrabold text-sm">Sao lưu &amp; Khôi phục cấu hình Cổng (JSON)</h4>
                      <p className="text-xs text-slate-500">Để sao lưu toàn bộ IndexedDB (BankQ, LMS, Đề thi, 3D...), mở App Quản trị Tổ &amp; Cloud (dept.html).</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={handleExportJson} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">
                        <Download className="w-4 h-4" />
                        <span>Tải tệp cấu hình (.json)</span>
                      </button>
                      <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold cursor-pointer">
                        <Upload className="w-4 h-4" />
                        <span>Nạp tệp JSON</span>
                        <input type="file" accept=".json,application/json" onChange={handleImportJson} className="hidden" />
                      </label>
                    </div>
                    <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
                      <h5 className="text-xs font-bold text-rose-600">Khôi phục mặc định 6 Web/App Con</h5>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmModal({
                            title: 'Khôi phục cấu hình mặc định?',
                            desc: 'Đặt lại 6 thẻ web/app con, liên kết tiện ích và danh sách giáo viên về mặc định v5.0.',
                            actionLabel: 'Khôi phục ngay',
                            onAction: () => {
                              commitPortal(structuredClone(DEFAULT_PORTAL_STATE));
                              toast('Đã khôi phục cấu hình mặc định v5.0.', 'warning');
                            },
                          })
                        }
                        className="px-4 py-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold"
                      >
                        Khôi phục mặc định
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== CORE CARD EDITOR MODAL ==================== */}
      {editingCard && (
        <CoreCardEditorModal
          card={editingCard === 'new' ? null : editingCard}
          onClose={() => setEditingCard(null)}
          onSave={(payload, isEdit) => {
            const nextCards = isEdit
              ? portalState.coreCards.map((c) => (c.id === payload.id ? payload : c))
              : [...portalState.coreCards, payload];
            commitPortal({ ...portalState, coreCards: nextCards });
            setEditingCard(null);
            toast(isEdit ? 'Đã cập nhật thẻ trang chính!' : 'Đã thêm thẻ trang chính mới!', 'success');
          }}
        />
      )}

      {/* ==================== UTILITY EDITOR MODAL ==================== */}
      {editingUtil && (
        <UtilityEditorModal
          util={editingUtil === 'new' ? null : editingUtil}
          onClose={() => setEditingUtil(null)}
          onSave={(payload, isEdit) => {
            const nextUtils = isEdit
              ? portalState.utilities.map((u) => (u.id === payload.id ? payload : u))
              : [payload, ...portalState.utilities];
            commitPortal({ ...portalState, utilities: nextUtils });
            setEditingUtil(null);
            toast(isEdit ? 'Đã cập nhật tiện ích!' : 'Đã thêm tiện ích mới!', 'success');
          }}
        />
      )}

      {/* ==================== TEACHER EDITOR MODAL ==================== */}
      {editingTeacher && (
        <TeacherEditorModal
          teacher={editingTeacher === 'new' ? null : editingTeacher}
          onClose={() => setEditingTeacher(null)}
          onSave={(payload, isEdit) => {
            if (isSuperAdminEmail(payload.email)) {
              toast('Email này thuộc tài khoản SuperAdmin chính!', 'error');
              return;
            }
            const nextTeachers = isEdit
              ? portalState.teachers.map((t) => (t.id === payload.id ? payload : t))
              : [...portalState.teachers, payload];
            commitPortal({ ...portalState, teachers: nextTeachers });
            setEditingTeacher(null);
            toast(isEdit ? 'Đã cập nhật quyền giáo viên!' : 'Đã cấp quyền giáo viên mới!', 'success');
          }}
        />
      )}

      {/* ==================== CONFIRM / INFO MODAL ==================== */}
      {confirmModal && (
        <div className="fixed inset-0 z-[60] modal-backdrop flex items-center justify-center p-4" onClick={() => setConfirmModal(null)}>
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-md p-6 space-y-4 fade-in border border-slate-200 dark:border-slate-700" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-tbs-50 text-tbs-600 flex items-center justify-center shrink-0">
                <Link className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-extrabold">{confirmModal.title}</h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{confirmModal.desc}</p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              {confirmModal.actionLabel && confirmModal.onAction && (
                <button
                  type="button"
                  onClick={() => {
                    const fn = confirmModal.onAction;
                    setConfirmModal(null);
                    fn?.();
                  }}
                  className="px-4 py-2 rounded-xl bg-tbs-600 hover:bg-tbs-700 text-white text-xs sm:text-sm font-bold"
                >
                  {confirmModal.actionLabel}
                </button>
              )}
              <button type="button" onClick={() => setConfirmModal(null)} className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs sm:text-sm font-bold">
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TOASTS ==================== */}
      <div className="fixed bottom-5 right-5 z-[70] flex flex-col gap-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            onClick={() => dismissToast(t.id)}
            className={`pointer-events-auto cursor-pointer px-4 py-3 rounded-xl shadow-xl text-xs sm:text-sm font-semibold flex items-center gap-2 fade-in max-w-sm ${
              t.tone === 'error'
                ? 'bg-rose-600 text-white'
                : t.tone === 'warning'
                  ? 'bg-amber-500 text-tbs-950'
                  : 'bg-tbs-900 text-white'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{t.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

// ==================== SUB-MODALS ====================
const CoreCardEditorModal: React.FC<{
  card: PortalCoreCard | null;
  onClose: () => void;
  onSave: (card: PortalCoreCard, isEdit: boolean) => void;
}> = ({ card, onClose, onSave }) => {
  const [title, setTitle] = useState(card?.title || '');
  const [subtitle, setSubtitle] = useState(card?.subtitle || '');
  const [badge, setBadge] = useState(card?.badge || 'Phân hệ chính');
  const [url, setUrl] = useState(card?.url || '');
  const [description, setDescription] = useState(card?.description || '');
  const [color, setColor] = useState<PortalCoreCard['color']>(card?.color || 'blue');
  const [icon, setIcon] = useState(card?.icon || 'globe');
  const [access, setAccess] = useState<PortalCoreCard['access']>(card?.access || 'all');
  const [visible, setVisible] = useState(card ? card.visible : true);

  return (
    <div className="fixed inset-0 z-[60] modal-backdrop flex items-center justify-center p-4" onClick={onClose}>
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          onSave(
            {
              id: card?.id || uid('core'),
              subAppId: card?.subAppId,
              title: title.trim(),
              subtitle: subtitle.trim(),
              badge: badge.trim() || 'Phân hệ',
              url: normalizeUrl(url),
              description: description.trim(),
              color,
              icon,
              access,
              visible,
            },
            Boolean(card)
          );
        }}
        className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-lg p-6 space-y-3.5 text-xs sm:text-sm border border-slate-200 dark:border-slate-700"
      >
        <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-base font-extrabold">{card ? 'Chỉnh sửa Thẻ Trang Chính' : 'Thêm Thẻ Trang Chính Mới'}</h3>
          <button type="button" onClick={onClose}><X className="w-5 h-5" /></button>
        </div>
        <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Tiêu đề thẻ *" className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent" />
        <div className="grid grid-cols-2 gap-3">
          <input value={subtitle} onChange={(e) => setSubtitle(e.target.value)} placeholder="Phụ đề ngắn" className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent" />
          <input value={badge} onChange={(e) => setBadge(e.target.value)} placeholder="Nhãn Badge" className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent" />
        </div>
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="VD: ./lms.html hoặc https://..." className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent" />
        <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Mô tả chức năng" className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent" />
        <div className="grid grid-cols-3 gap-2">
          <select value={color} onChange={(e) => setColor(e.target.value as PortalCoreCard['color'])} className="px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
            {Object.keys(COLOR_THEMES).map((k) => <option key={k} value={k}>{k}</option>)}
          </select>
          <select value={icon} onChange={(e) => setIcon(e.target.value)} className="px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
            {ICON_OPTIONS.map((ic) => <option key={ic} value={ic}>{ic}</option>)}
          </select>
          <select value={access} onChange={(e) => setAccess(e.target.value as PortalCoreCard['access'])} className="px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
            <option value="all">Tất cả</option>
            <option value="student">Học sinh &amp; GV</option>
            <option value="teacher">Giáo viên &amp; Admin</option>
            <option value="admin">Chỉ Admin</option>
          </select>
        </div>
        <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
          <input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} />
          <span>Hiển thị thẻ này trên trang chủ</span>
        </label>
        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold text-xs">Hủy</button>
          <button type="submit" className="px-5 py-2 rounded-xl bg-tbs-600 text-white font-bold text-xs">Lưu thay đổi</button>
        </div>
      </form>
    </div>
  );
};

const UtilityEditorModal: React.FC<{
  util: PortalUtilityLink | null;
  onClose: () => void;
  onSave: (u: PortalUtilityLink, isEdit: boolean) => void;
}> = ({ util, onClose, onSave }) => {
  const [name, setName] = useState(util?.name || '');
  const [url, setUrl] = useState(util?.url || '');
  const [category, setCategory] = useState(util?.category || UTILITY_CATEGORIES[0]);
  const [icon, setIcon] = useState(util?.icon || 'link-2');
  const [description, setDescription] = useState(util?.description || '');
  const [pinned, setPinned] = useState(Boolean(util?.pinned));
  const [visible, setVisible] = useState(util ? util.visible : true);

  return (
    <div className="fixed inset-0 z-[60] modal-backdrop flex items-center justify-center p-4" onClick={onClose}>
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          onSave(
            {
              id: util?.id || uid('util'),
              name: name.trim(),
              url: normalizeUrl(url),
              category,
              icon,
              description: description.trim(),
              pinned,
              visible,
            },
            Boolean(util)
          );
        }}
        className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-lg p-6 space-y-3.5 text-xs sm:text-sm border border-slate-200 dark:border-slate-700"
      >
        <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-base font-extrabold">{util ? 'Chỉnh sửa Liên Kết Tiện Ích' : 'Thêm Liên Kết Tiện Ích Mới'}</h3>
          <button type="button" onClick={onClose}><X className="w-5 h-5" /></button>
        </div>
        <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Tên tiện ích *" className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent" />
        <input required value={url} onChange={(e) => setUrl(e.target.value)} placeholder="URL đích *" className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent" />
        <div className="grid grid-cols-2 gap-3">
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
            {UTILITY_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select value={icon} onChange={(e) => setIcon(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
            {ICON_OPTIONS.map((ic) => <option key={ic} value={ic}>{ic}</option>)}
          </select>
        </div>
        <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Mô tả ngắn" className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent" />
        <div className="flex gap-4 text-xs font-semibold">
          <label className="flex items-center gap-2"><input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} /> Ghim nổi bật</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} /> Hiển thị</label>
        </div>
        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold text-xs">Hủy</button>
          <button type="submit" className="px-5 py-2 rounded-xl bg-emerald-600 text-white font-bold text-xs">Lưu tiện ích</button>
        </div>
      </form>
    </div>
  );
};

const TeacherEditorModal: React.FC<{
  teacher: PortalTeacherAccount | null;
  onClose: () => void;
  onSave: (t: PortalTeacherAccount, isEdit: boolean) => void;
}> = ({ teacher, onClose, onSave }) => {
  const [name, setName] = useState(teacher?.name || '');
  const [email, setEmail] = useState(teacher?.email || '');
  const [department, setDepartment] = useState(teacher?.department || 'Tổ Toán – Tin');
  const [accessCode, setAccessCode] = useState(teacher?.accessCode || 'TBS2026');
  const [role, setRole] = useState<'teacher' | 'lead'>(teacher?.role || 'teacher');
  const [active, setActive] = useState(teacher ? teacher.active : true);

  return (
    <div className="fixed inset-0 z-[60] modal-backdrop flex items-center justify-center p-4" onClick={onClose}>
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          onSave(
            {
              id: teacher?.id || uid('tea'),
              name: name.trim(),
              email: email.trim().toLowerCase(),
              department: department.trim() || 'Tổ Toán – Tin',
              accessCode: accessCode.trim(),
              role,
              active,
            },
            Boolean(teacher)
          );
        }}
        className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-lg p-6 space-y-3.5 text-xs sm:text-sm border border-slate-200 dark:border-slate-700"
      >
        <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-base font-extrabold">{teacher ? 'Cập nhật Phân Quyền Giáo Viên' : 'Cấp Quyền Giáo Viên Mới'}</h3>
          <button type="button" onClick={onClose}><X className="w-5 h-5" /></button>
        </div>
        <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Họ tên giáo viên *" className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent" />
        <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email đăng nhập *" className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent" />
        <div className="grid grid-cols-3 gap-2">
          <input value={department} onChange={(e) => setDepartment(e.target.value)} placeholder="Tổ / Khối" className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent" />
          <input required value={accessCode} onChange={(e) => setAccessCode(e.target.value)} placeholder="Mã truy cập *" className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent" />
          <select value={role} onChange={(e) => setRole(e.target.value as 'teacher' | 'lead')} className="px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
            <option value="teacher">Giáo viên</option>
            <option value="lead">Tổ trưởng</option>
          </select>
        </div>
        <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
          <span>Cho phép đăng nhập (Hoạt động)</span>
        </label>
        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold text-xs">Hủy</button>
          <button type="submit" className="px-5 py-2 rounded-xl bg-indigo-600 text-white font-bold text-xs">Lưu giáo viên</button>
        </div>
      </form>
    </div>
  );
};
