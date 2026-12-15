import React, { useCallback, useEffect, useState } from 'react';
import {
  Database,
  ShieldCheck,
  Activity,
  Save,
  RotateCcw,
  Layers,
  Download,
  Upload,
  KeyRound,
  History,
  CheckCircle2,
  XCircle,
  Sparkles,
  ExternalLink,
  HardDrive,
  FileSpreadsheet,
  Flame,
  Eye,
  EyeOff,
  Lock,
  Copy,
  Cloud,
  BarChart3,
  RefreshCw,
  CloudUpload,
  Trash2,
  BookOpen,
  Image as ImageIcon,
  Users,
  FileCheck2,
  FolderArchive,
  GraduationCap,
  Cpu,
  AlertTriangle,
} from 'lucide-react';
import {
  DEFAULT_CLOUD_CONFIG,
  EXTEST_CLOUD_PRESET,
  SUPER_ADMIN_EMAIL,
  SUPER_ADMIN_EMAILS,
  appendStorageAudit,
  buildGoogleDriveFolderUrl,
  buildGoogleSheetUrl,
  extractGoogleIdFromUrl,
  getCloudConfig,
  getStorageAdminAuthMeta,
  getStorageAudit,
  getStorageProfiles,
  parseFirebaseSnippet,
  resetCloudConfig,
  resetStorageAdminPassword,
  saveCloudConfig,
  saveStorageProfile,
  testEndpointHealth,
  updateStorageAdminPassword,
} from '@core/storage-config';
import { TBSDAL, reinitializeCloudClients } from '@core/firebase-dal';
import {
  exportFullUnifiedBackup,
  getPendingOfflineSubmissions,
  idb,
  restoreFullUnifiedBackup,
} from '@core/idb-store';
import type { CloudEndpointsConfig } from '@core/types';
import { useAuthStore } from '@/stores/auth-store';
import { useWorkspaceStore } from '@/stores/workspace-store';

type AdminTab = 'telemetry' | 'endpoints' | 'profiles' | 'backup' | 'security' | 'audit';

interface TelemetrySnapshot {
  loadedAt: string;
  cloud: {
    exams: number;
    theory: number;
    infographics: number;
    students: number;
    submissions: number;
    teachers: number;
  };
  local: {
    exams: number;
    questions: number;
    submissions: number;
    pendingOffline: number;
    theoryArchives: number;
    whiteboardSessions: number;
    gamePresets: number;
    gameResults: number;
  };
  quota: {
    usageBytes: number;
    quotaBytes: number;
  } | null;
}

interface FullSystemBackupPayload {
  format: 'EDUMATH_TBS_FULL_BACKUP_V4';
  exportedAt: string;
  cloudConfig: CloudEndpointsConfig;
  profiles?: ReturnType<typeof getStorageProfiles>;
  localStorage?: {
    customInfographics?: unknown[];
  };
  indexedDB: {
    exams: unknown[];
    questions: unknown[];
    submissions: unknown[];
    theoryArchives: unknown[];
    whiteboardSessions: unknown[];
    gamePresets: unknown[];
    gameResults: unknown[];
  };
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx++;
  }
  return `${val.toFixed(idx === 0 ? 0 : 2)} ${units[idx]}`;
}

export const StorageAdminPanel: React.FC = () => {
  const { toast } = useWorkspaceStore();
  const { session, loginAsSuperAdmin, logout } = useAuthStore();
  const isSuperAdminSession = session?.role === 'superadmin';

  const [unlocked, setUnlocked] = useState(isSuperAdminSession);
  const [email, setEmail] = useState(SUPER_ADMIN_EMAIL);
  const [password, setPassword] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);

  const [tab, setTab] = useState<AdminTab>('telemetry');
  const [cfg, setCfg] = useState<CloudEndpointsConfig>(() => getCloudConfig());
  const [health, setHealth] = useState<Record<string, { ok: boolean; latencyMs: number; message: string }>>({});
  const [testing, setTesting] = useState(false);
  const [snippetInput, setSnippetInput] = useState('');
  const [profileName, setProfileName] = useState('');
  const [profiles, setProfiles] = useState(() => getStorageProfiles());

  // Live Telemetry & Full System Backup state
  const [telemetry, setTelemetry] = useState<TelemetrySnapshot | null>(null);
  const [loadingTelemetry, setLoadingTelemetry] = useState(false);
  const [syncingOffline, setSyncingOffline] = useState(false);
  const [exportingFull, setExportingFull] = useState(false);
  const [restoringFull, setRestoringFull] = useState(false);
  const [confirmClearCache, setConfirmClearCache] = useState(false);

  // Security / Password change state
  const [authMeta, setAuthMeta] = useState(() => getStorageAdminAuthMeta());
  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [showNewPass, setShowNewPass] = useState(false);
  const [audit, setAudit] = useState(() => getStorageAudit());

  const loadTelemetry = useCallback(async (silent = false) => {
    setLoadingTelemetry(true);
    try {
      const [
        examsRes,
        theoryRes,
        infoRes,
        studentsRes,
        subsRes,
        teachersRes,
        idbExams,
        idbQuestions,
        idbSubs,
        idbPending,
        idbTheory,
        idbWb,
        idbPresets,
        idbGames,
        storageEst,
      ] = await Promise.allSettled([
        TBSDAL.listExamCatalog(),
        TBSDAL.listTheoryArchives(),
        TBSDAL.listInfographics(),
        TBSDAL.listStudents(),
        TBSDAL.listSubmissions(500),
        TBSDAL.getAuthorizedTeachers(),
        idb.exams.count(),
        idb.questions.count(),
        idb.submissions.count(),
        getPendingOfflineSubmissions(),
        idb.theoryArchives.count(),
        idb.whiteboardSessions.count(),
        idb.gamePresets.count(),
        idb.gameResults.count(),
        navigator.storage?.estimate ? navigator.storage.estimate() : Promise.resolve(null),
      ]);

      const quotaRaw = storageEst.status === 'fulfilled' ? storageEst.value : null;
      setTelemetry({
        loadedAt: new Date().toISOString(),
        cloud: {
          exams: examsRes.status === 'fulfilled' ? examsRes.value.length : 0,
          theory: theoryRes.status === 'fulfilled' ? theoryRes.value.length : 0,
          infographics: infoRes.status === 'fulfilled' ? infoRes.value.length : 0,
          students: studentsRes.status === 'fulfilled' ? studentsRes.value.length : 0,
          submissions: subsRes.status === 'fulfilled' ? subsRes.value.length : 0,
          teachers: teachersRes.status === 'fulfilled' ? teachersRes.value.length : 0,
        },
        local: {
          exams: idbExams.status === 'fulfilled' ? idbExams.value : 0,
          questions: idbQuestions.status === 'fulfilled' ? idbQuestions.value : 0,
          submissions: idbSubs.status === 'fulfilled' ? idbSubs.value : 0,
          pendingOffline: idbPending.status === 'fulfilled' ? idbPending.value.length : 0,
          theoryArchives: idbTheory.status === 'fulfilled' ? idbTheory.value : 0,
          whiteboardSessions: idbWb.status === 'fulfilled' ? idbWb.value : 0,
          gamePresets: idbPresets.status === 'fulfilled' ? idbPresets.value : 0,
          gameResults: idbGames.status === 'fulfilled' ? idbGames.value : 0,
        },
        quota:
          quotaRaw && typeof quotaRaw.usage === 'number' && typeof quotaRaw.quota === 'number'
            ? { usageBytes: quotaRaw.usage, quotaBytes: quotaRaw.quota }
            : null,
      });
      if (!silent) toast('Đã cập nhật số liệu Telemetry Cloud & IndexedDB!', 'success');
    } catch {
      if (!silent) toast('Không thể tải trọn vẹn Telemetry — kiểm tra kết nối mạng.', 'warning');
    } finally {
      setLoadingTelemetry(false);
    }
  }, [toast]);

  useEffect(() => {
    if (isSuperAdminSession) {
      setUnlocked(true);
    }
  }, [isSuperAdminSession]);

  useEffect(() => {
    if (unlocked) {
      loadTelemetry(true);
    }
  }, [unlocked, loadTelemetry]);

  const handleSyncOfflineQueue = async () => {
    setSyncingOffline(true);
    try {
      const count = await TBSDAL.syncPendingSubmissions();
      appendStorageAudit(`Đồng bộ hàng đợi ngoại tuyến (${count} bài nộp)`);
      setAudit(getStorageAudit());
      await loadTelemetry(true);
      toast(
        count > 0
          ? `Đã đồng bộ thành công ${count} bài nộp ngoại tuyến lên Cloud Firestore!`
          : 'Không có bài nộp ngoại tuyến nào đang chờ đồng bộ.',
        count > 0 ? 'success' : 'info'
      );
    } catch {
      toast('Lỗi đồng bộ hàng đợi ngoại tuyến — kiểm tra kết nối Firebase.', 'error');
    } finally {
      setSyncingOffline(false);
    }
  };

  const handleClearExamCache = async () => {
    if (!confirmClearCache) {
      setConfirmClearCache(true);
      setTimeout(() => setConfirmClearCache(false), 5000);
      return;
    }
    setConfirmClearCache(false);
    const removed = await idb.exams.count();
    await idb.exams.clear();
    appendStorageAudit(`Dọn bộ nhớ đệm đề thi cục bộ (${removed} đề)`);
    setAudit(getStorageAudit());
    await loadTelemetry(true);
    toast(`Đã dọn ${removed} đề thi trong bộ nhớ đệm IndexedDB (không ảnh hưởng Cloud & bài nộp).`, 'success');
  };

  const handleExportFullSystemBackup = async () => {
    setExportingFull(true);
    try {
      const unified = await exportFullUnifiedBackup();
      let customInfographics: unknown[] = [];
      try {
        const raw = localStorage.getItem('tbs_custom_infographics');
        if (raw) customInfographics = JSON.parse(raw);
      } catch {}

      const payload = {
        ...unified,
        format: 'EDUMATH_TBS_FULL_BACKUP_V5',
        cloudConfig: cfg,
        profiles: getStorageProfiles(),
        localStorage: { customInfographics },
      };

      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `edumath-tbs-v5-full-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);

      appendStorageAudit('Xuất Full System Backup JSON v5 (đầy đủ 16 bảng IndexedDB + Cloud Config)');
      setAudit(getStorageAudit());
      toast('Đã xuất tệp sao lưu toàn hệ thống v5.0 (16 bảng IndexedDB + cấu hình Cloud)!', 'success');
    } catch {
      toast('Không thể tạo tệp sao lưu toàn hệ thống.', 'error');
    } finally {
      setExportingFull(false);
    }
  };

  const handleRestoreFullSystemBackup = async (file: File) => {
    setRestoringFull(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Record<string, unknown> & Partial<FullSystemBackupPayload> & Partial<CloudEndpointsConfig>;

      const isV5 = parsed.schema === 'EDUMATH_TBS_FULL_BACKUP_V5' || String(parsed.format || '') === 'EDUMATH_TBS_FULL_BACKUP_V5';
      const isV4 = String(parsed.format || '') === 'EDUMATH_TBS_FULL_BACKUP_V4';

      // Graceful fallback: if user uploaded a config-only JSON file
      if (!isV5 && !isV4) {
        if (parsed.firebase && parsed.google) {
          await handleImportJsonFile(file);
          return;
        }
        toast('Tệp JSON không phải bản sao lưu toàn hệ thống EDUMATH TBS v4/v5!', 'error');
        return;
      }

      if (parsed.cloudConfig) {
        const saved = saveCloudConfig({
          ...cfg,
          ...parsed.cloudConfig,
          firebase: { ...cfg.firebase, ...(parsed.cloudConfig.firebase || {}) },
          google: { ...cfg.google, ...(parsed.cloudConfig.google || {}) },
          supabase: { ...cfg.supabase, ...(parsed.cloudConfig.supabase || {}) },
          cloudinary: { ...cfg.cloudinary, ...(parsed.cloudConfig.cloudinary || {}) },
          latexApi: { ...cfg.latexApi, ...(parsed.cloudConfig.latexApi || {}) },
          sync: { ...cfg.sync, ...(parsed.cloudConfig.sync || {}) },
        });
        reinitializeCloudClients();
        setCfg(saved);
      }

      if (Array.isArray(parsed.localStorage?.customInfographics)) {
        try {
          localStorage.setItem('tbs_custom_infographics', JSON.stringify(parsed.localStorage.customInfographics));
        } catch {}
      }

      let restoredTotal = 0;
      if (isV5) {
        restoredTotal = await restoreFullUnifiedBackup(parsed);
      } else if (parsed.indexedDB) {
        restoredTotal = await restoreFullUnifiedBackup({ tables: parsed.indexedDB });
      }

      appendStorageAudit(`Khôi phục Full Backup JSON (${restoredTotal} bản ghi dữ liệu)`);
      setAudit(getStorageAudit());
      await loadTelemetry(true);
      toast(`Khôi phục thành công ${restoredTotal} bản ghi dữ liệu vào hệ thống!`, 'success');
    } catch {
      toast('Lỗi khôi phục tệp Full Backup JSON — vui lòng kiểm tra lại định dạng tệp.', 'error');
    } finally {
      setRestoringFull(false);
    }
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await loginAsSuperAdmin(email, password);
    if (ok) {
      setUnlocked(true);
      setPassword('');
      toast(`Đăng nhập Admin (${SUPER_ADMIN_EMAIL}) thành công!`, 'success');
    } else {
      toast('Email hoặc mật khẩu Admin không chính xác!', 'error');
    }
  };

  const applyAndSaveConfig = (nextCfg: CloudEndpointsConfig, message?: string) => {
    const saved = saveCloudConfig(nextCfg);
    reinitializeCloudClients();
    setCfg(saved);
    setAudit(getStorageAudit());
    toast(message || 'Đã lưu & áp dụng địa chỉ lưu trữ Online cho toàn hệ thống!', 'success');
  };

  const runHealthCheck = async () => {
    setTesting(true);
    try {
      const res = await testEndpointHealth(cfg);
      setHealth(res);
      toast('Hoàn tất kiểm tra sức khỏe 5 hạ tầng lưu trữ Online!', 'info');
    } finally {
      setTesting(false);
    }
  };

  const handleImportJsonFile = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<CloudEndpointsConfig>;
      if (!parsed.firebase || !parsed.google) {
        toast('Tệp JSON không đúng cấu trúc cấu hình lưu trữ EDUMATH TBS!', 'error');
        return;
      }
      const merged: CloudEndpointsConfig = {
        ...cfg,
        ...parsed,
        firebase: { ...cfg.firebase, ...parsed.firebase },
        google: { ...cfg.google, ...parsed.google },
        supabase: { ...cfg.supabase, ...(parsed.supabase || {}) },
        cloudinary: { ...cfg.cloudinary, ...(parsed.cloudinary || {}) },
        latexApi: { ...cfg.latexApi, ...(parsed.latexApi || {}) },
        sync: { ...cfg.sync, ...(parsed.sync || {}) },
      };
      applyAndSaveConfig(merged, 'Đã nhập & kích hoạt cấu hình lưu trữ từ tệp JSON!');
    } catch {
      toast('Không thể đọc tệp JSON — vui lòng kiểm tra cú pháp tệp.', 'error');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPass !== confirmPass) {
      toast('Mật khẩu xác nhận không khớp với mật khẩu mới!', 'error');
      return;
    }
    try {
      await updateStorageAdminPassword(newPass, currentPass);
      setCurrentPass('');
      setNewPass('');
      setConfirmPass('');
      setAuthMeta(getStorageAdminAuthMeta());
      setAudit(getStorageAudit());
      toast('Đã đổi mật khẩu tài khoản Admin thành công!', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Lỗi đổi mật khẩu Admin', 'error');
    }
  };

  const handleResetPassword = () => {
    resetStorageAdminPassword();
    setAuthMeta(getStorageAdminAuthMeta());
    setAudit(getStorageAudit());
    toast('Đã khôi phục mật khẩu Admin về cấu hình mặc định ban đầu!', 'warning');
  };

  if (!unlocked) {
    return (
      <div className="max-w-md mx-auto mt-8 tbs-glass rounded-3xl p-7 space-y-5 shadow-2xl border-t-4 border-indigo-600 tbs-fade-up">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center shadow-lg">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-900 dark:text-white">Đăng Nhập Quản Trị Admin</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Telemetry Cloud • Firebase • Google Drive • Sao lưu JSON (SHA-256)
            </p>
          </div>
        </div>

        {session && session.role !== 'superadmin' && (
          <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 text-[11px] text-amber-800 dark:text-amber-200 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
            <span>
              Bạn đang đăng nhập với quyền <strong>{session.role === 'teacher' ? 'Giáo viên' : 'Học sinh'}</strong> ({session.displayName}).
              Khu vực cấu hình Cloud &amp; Sao lưu hệ thống yêu cầu xác thực <strong>SuperAdmin</strong> (tự động mở khóa SSO khi đăng nhập bằng{' '}
              <code className="font-mono">{SUPER_ADMIN_EMAIL}</code>).
            </span>
          </div>
        )}

        <form onSubmit={handleUnlock} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold mb-1 text-slate-700 dark:text-slate-200">Tài khoản Admin</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={SUPER_ADMIN_EMAIL}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1 text-slate-700 dark:text-slate-200">Mật khẩu Admin</label>
            <div className="relative">
              <input
                type={showLoginPass ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Nhập mật khẩu quản trị..."
                className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                required
              />
              <button
                type="button"
                onClick={() => setShowLoginPass((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-indigo-600"
                title={showLoginPass ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              >
                {showLoginPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <p className="text-[11px] text-slate-500 mt-1.5">
              Tài khoản mặc định: <code className="font-mono font-bold text-indigo-600 dark:text-indigo-400">{SUPER_ADMIN_EMAIL}</code>{' '}
              (có thể đổi mật khẩu sau khi đăng nhập).
            </p>
          </div>
          <button type="submit" className="w-full py-2.5 rounded-xl text-sm font-extrabold tbs-btn-primary shadow-md">
            Mở Khóa Quản Trị Lưu Trữ Online
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-5 tbs-fade-up">
      {/* Header Action Bar */}
      <div className="tbs-glass rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4 border-t-4 border-indigo-600">
        <div className="flex items-start gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-600 via-blue-600 to-cyan-500 text-white flex items-center justify-center shadow-lg shrink-0">
            <Database className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
                Quản Trị Admin &amp; Thiết Lập Lưu Trữ Online
              </h1>
              <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                {SUPER_ADMIN_EMAIL}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Hồ sơ đang chạy: <strong className="text-indigo-600 dark:text-indigo-400">{cfg.activeProfileName}</strong> • Firebase:{' '}
              <code className="font-mono">{cfg.firebase.projectId}</code> • RTDB: <code className="font-mono">/{cfg.latexApi.rtdbNode}</code>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={runHealthCheck}
            disabled={testing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold tbs-btn-emerald disabled:opacity-50"
          >
            <Activity className="w-3.5 h-3.5" /> {testing ? 'Đang kiểm tra...' : 'Kiểm tra kết nối'}
          </button>
          <button
            type="button"
            onClick={() => applyAndSaveConfig(cfg)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold tbs-btn-primary"
          >
            <Save className="w-3.5 h-3.5" /> Lưu &amp; Áp dụng ngay
          </button>
          <button
            type="button"
            onClick={() => {
              setUnlocked(false);
              if (isSuperAdminSession) logout();
              toast('Đã khóa bảng Quản trị Admin.', 'info');
            }}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
            title="Khóa phiên quản trị"
          >
            <Lock className="w-3.5 h-3.5" /> Khóa
          </button>
        </div>
      </div>

      {/* Health Badges (5 Services) */}
      {Object.keys(health).length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {Object.entries(health).map(([key, info]) => (
            <div key={key} className="tbs-glass rounded-2xl p-3 flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                {info.ok ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                ) : (
                  <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="font-extrabold uppercase">{key}</div>
                  <div className="text-[11px] text-slate-500 truncate" title={info.message}>
                    {info.message}
                  </div>
                </div>
              </div>
              <span className="font-mono text-[11px] text-slate-400 shrink-0">{info.latencyMs}ms</span>
            </div>
          ))}
        </div>
      )}

      {/* Admin Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['telemetry', 'Tổng quan & Telemetry Cloud', BarChart3],
            ['endpoints', 'Địa chỉ Lưu trữ Online', Database],
            ['profiles', 'Hồ sơ Môi trường', Layers],
            ['backup', 'Sao lưu & Khôi phục JSON', Download],
            ['security', 'Tài khoản & Mật Khẩu Admin', KeyRound],
            ['audit', 'Nhật ký thay đổi', History],
          ] as Array<[AdminTab, string, React.ElementType]>
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition ${
              tab === id ? 'tbs-btn-primary shadow-sm' : 'tbs-glass hover:border-indigo-400'
            }`}
          >
            <Icon className="w-3.5 h-3.5" /> {label}
            {id === 'telemetry' && (telemetry?.local.pendingOffline ?? 0) > 0 && (
              <span className="ml-1 px-1.5 py-0.5 rounded-full text-[10px] font-black bg-amber-500 text-white">
                {telemetry?.local.pendingOffline}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* TAB 0: LIVE CLOUD & INDEXEDDB TELEMETRY DASHBOARD */}
      {tab === 'telemetry' && (
        <div className="space-y-5">
          {/* Cloud Firestore Live Telemetry */}
          <div className="tbs-glass rounded-3xl p-5 sm:p-6 space-y-4 border-t-4 border-emerald-500">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600 flex items-center justify-center">
                  <Cloud className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white">
                    Bảng Đo Lường Dữ Liệu Cloud Firestore (Thời gian thực)
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Project <code className="font-mono font-bold">{cfg.firebase.projectId}</code>
                    {telemetry?.loadedAt && ` • Cập nhật lúc ${new Date(telemetry.loadedAt).toLocaleTimeString('vi-VN')}`}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => loadTelemetry(false)}
                  disabled={loadingTelemetry}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingTelemetry ? 'animate-spin' : ''}`} />
                  {loadingTelemetry ? 'Đang quét...' : 'Làm mới số liệu'}
                </button>
                <button
                  type="button"
                  onClick={handleExportFullSystemBackup}
                  disabled={exportingFull}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold tbs-btn-primary disabled:opacity-50"
                >
                  <FolderArchive className="w-3.5 h-3.5" />
                  {exportingFull ? 'Đang đóng gói...' : 'Sao lưu Toàn hệ thống (.json)'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {(
                [
                  {
                    label: 'Đề xuất bản',
                    value: telemetry?.cloud.exams ?? '—',
                    sub: 'AdminHistory',
                    icon: FileCheck2,
                    tone: 'from-indigo-500 to-blue-600',
                  },
                  {
                    label: 'Bài giảng Lý thuyết',
                    value: telemetry?.cloud.theory ?? '—',
                    sub: 'TheoryArchives',
                    icon: BookOpen,
                    tone: 'from-violet-500 to-purple-600',
                  },
                  {
                    label: 'Infographic 6–12',
                    value: telemetry?.cloud.infographics ?? '—',
                    sub: 'GameData/Info',
                    icon: ImageIcon,
                    tone: 'from-pink-500 to-rose-600',
                  },
                  {
                    label: 'Tài khoản Học sinh',
                    value: telemetry?.cloud.students ?? '—',
                    sub: 'Students',
                    icon: GraduationCap,
                    tone: 'from-emerald-500 to-teal-600',
                  },
                  {
                    label: 'Lượt nộp bài',
                    value: telemetry?.cloud.submissions ?? '—',
                    sub: 'Submissions',
                    icon: BarChart3,
                    tone: 'from-amber-500 to-orange-600',
                  },
                  {
                    label: 'GV phân quyền',
                    value: telemetry?.cloud.teachers ?? '—',
                    sub: 'Authorized',
                    icon: Users,
                    tone: 'from-sky-500 to-cyan-600',
                  },
                ] as const
              ).map((kpi) => {
                const KpiIcon = kpi.icon;
                return (
                  <div
                    key={kpi.label}
                    className="rounded-2xl p-3.5 bg-white/80 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col justify-between gap-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">{kpi.label}</span>
                      <div className={`w-7 h-7 rounded-xl bg-gradient-to-br ${kpi.tone} text-white flex items-center justify-center shadow`}>
                        <KpiIcon className="w-3.5 h-3.5" />
                      </div>
                    </div>
                    <div>
                      <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                        {loadingTelemetry && !telemetry ? '...' : kpi.value}
                      </div>
                      <div className="text-[10px] font-mono text-slate-400">{kpi.sub}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Local IndexedDB + Offline Queue + Browser Quota */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
            <div className="xl:col-span-2 tbs-glass rounded-3xl p-5 sm:p-6 space-y-4 border-t-4 border-indigo-500">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 flex items-center justify-center">
                    <Cpu className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">
                      Cơ Sở Dữ Liệu Cục Bộ IndexedDB (<code className="font-mono">EduMathTBS_v4</code>)
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Kiến trúc Offline-First giúp thi không mất bài, tải đề tức thì và đồng bộ tự động khi có mạng
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSyncOfflineQueue}
                    disabled={syncingOffline}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold tbs-btn-emerald disabled:opacity-50"
                  >
                    <CloudUpload className="w-3.5 h-3.5" />
                    {syncingOffline ? 'Đang đồng bộ...' : `Đồng bộ ngoại tuyến (${telemetry?.local.pendingOffline ?? 0})`}
                  </button>
                  <button
                    type="button"
                    onClick={handleClearExamCache}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                      confirmClearCache
                        ? 'bg-rose-600 text-white border-rose-600'
                        : 'text-rose-600 border-rose-200 dark:border-rose-800 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {confirmClearCache ? 'Bấm lần nữa để xác nhận dọn!' : 'Dọn cache Đề'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {(
                  [
                    ['Đề thi Cache', telemetry?.local.exams ?? 0, 'idb.exams'],
                    ['Ngân hàng Câu hỏi', telemetry?.local.questions ?? 0, 'idb.questions'],
                    ['Bài nộp cục bộ', telemetry?.local.submissions ?? 0, 'idb.submissions'],
                    ['Chờ đồng bộ Cloud', telemetry?.local.pendingOffline ?? 0, 'offlineQueue'],
                    ['Kho Lý thuyết', telemetry?.local.theoryArchives ?? 0, 'idb.theoryArchives'],
                    ['Phiên Bảng trắng', telemetry?.local.whiteboardSessions ?? 0, 'idb.whiteboard'],
                    ['Preset KhoGame', telemetry?.local.gamePresets ?? 0, 'idb.gamePresets'],
                    ['Lịch sử Trận đấu', telemetry?.local.gameResults ?? 0, 'idb.gameResults'],
                  ] as Array<[string, number, string]>
                ).map(([label, count, table]) => {
                  const isPendingWarn = table === 'offlineQueue' && count > 0;
                  return (
                    <div
                      key={table}
                      className={`p-3 rounded-2xl border ${
                        isPendingWarn
                          ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700'
                          : 'bg-slate-50/90 dark:bg-slate-900/60 border-slate-200/80 dark:border-slate-800'
                      }`}
                    >
                      <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 truncate">{label}</div>
                      <div
                        className={`text-xl font-black mt-0.5 ${
                          isPendingWarn ? 'text-amber-600 dark:text-amber-300' : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {count}
                      </div>
                      <div className="text-[10px] font-mono text-slate-400">{table}</div>
                    </div>
                  );
                })}
              </div>

              {/* Browser Storage Quota Meter */}
              {telemetry?.quota && (
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-700 dark:text-slate-200">
                      Dung lượng bộ nhớ trình duyệt (IndexedDB + Cache PWA)
                    </span>
                    <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                      {formatBytes(telemetry.quota.usageBytes)} / {formatBytes(telemetry.quota.quotaBytes)}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-cyan-500 transition-all"
                      style={{
                        width: `${Math.min(100, Math.max(2, (telemetry.quota.usageBytes / Math.max(1, telemetry.quota.quotaBytes)) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Quick Cloud Shortcuts */}
            <div className="tbs-glass rounded-3xl p-5 sm:p-6 space-y-3 border-t-4 border-sky-500">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-sky-100 dark:bg-sky-950 text-sky-600 flex items-center justify-center">
                  <HardDrive className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">Lối Tắt Kho Cloud Đang Gắn</h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Mở nhanh các bảng tính &amp; thư mục lưu trữ</p>
                </div>
              </div>
              <div className="space-y-2">
                {[
                  {
                    label: `Firebase Console (${cfg.firebase.projectId})`,
                    url: cfg.firebase.projectId
                      ? `https://console.firebase.google.com/project/${encodeURIComponent(cfg.firebase.projectId)}`
                      : '',
                    badge: 'Firebase',
                  },
                  { label: 'Google Sheet EduMath (Đề & Điểm)', url: buildGoogleSheetUrl(cfg.google.edumathSheetId), badge: 'Sheet' },
                  { label: 'Google Sheet KhoGame (14 Games)', url: buildGoogleSheetUrl(cfg.google.gameSheetId), badge: 'Sheet' },
                  { label: 'Drive Lý thuyết & Bài giảng', url: buildGoogleDriveFolderUrl(cfg.google.theoryDriveFolderId), badge: 'Drive' },
                  { label: 'Drive Kho Infographic 6–12', url: buildGoogleDriveFolderUrl(cfg.google.infographicDriveFolderId), badge: 'Drive' },
                  { label: 'Drive Ngân hàng LaTeX', url: buildGoogleDriveFolderUrl(cfg.google.latexDriveFolderId), badge: 'Drive' },
                ]
                  .filter((item) => Boolean(item.url))
                  .map((item) => (
                    <a
                      key={item.label}
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 hover:border-indigo-400 transition text-xs"
                    >
                      <span className="font-bold text-slate-700 dark:text-slate-200 truncate">{item.label}</span>
                      <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-indigo-600 dark:text-indigo-400 shrink-0">
                        {item.badge} <ExternalLink className="w-3 h-3" />
                      </span>
                    </a>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 1: ONLINE STORAGE ENDPOINTS (FIREBASE / GOOGLE DRIVE / GOOGLE SHEET / SECONDARY) */}
      {tab === 'endpoints' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            {/* 1. FIREBASE */}
            <div className="tbs-glass rounded-3xl p-5 sm:p-6 space-y-3.5 border-t-4 border-amber-500">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950 text-amber-600 flex items-center justify-center">
                    <Flame className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-extrabold text-sm text-slate-900 dark:text-white">
                      1. Firebase (Firestore • Realtime DB • Auth)
                    </h2>
                    <p className="text-[11px] text-slate-500">Lưu đề thi, đáp án tách lớp, bài nộp, học sinh &amp; phòng đấu PIN</p>
                  </div>
                </div>
                {cfg.firebase.projectId && (
                  <a
                    href={`https://console.firebase.google.com/project/${encodeURIComponent(cfg.firebase.projectId)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 hover:underline"
                  >
                    Console <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={snippetInput}
                  onChange={(e) => setSnippetInput(e.target.value)}
                  placeholder="Dán nguyên đoạn const firebaseConfig = { ... } để tách tự động 7 trường"
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    const parsed = parseFirebaseSnippet(snippetInput);
                    const count = Object.keys(parsed).length;
                    if (count === 0) {
                      toast('Không tìm thấy trường Firebase hợp lệ trong đoạn dán!', 'warning');
                      return;
                    }
                    setCfg((prev) => ({ ...prev, firebase: { ...prev.firebase, ...parsed } }));
                    setSnippetInput('');
                    toast(`Đã tự động điền ${count} thông số Firebase từ snippet!`, 'success');
                  }}
                  className="px-3.5 py-2 rounded-xl bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-200 text-xs font-extrabold flex items-center gap-1 shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Tách tự động
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(
                  [
                    ['projectId', 'Project ID'],
                    ['apiKey', 'Web API Key'],
                    ['authDomain', 'Auth Domain'],
                    ['databaseURL', 'Realtime Database URL (RTDB)'],
                    ['storageBucket', 'Storage Bucket'],
                    ['messagingSenderId', 'Messaging Sender ID'],
                    ['appId', 'App ID'],
                  ] as Array<[keyof CloudEndpointsConfig['firebase'], string]>
                ).map(([k, label]) => (
                  <div key={k} className={k === 'databaseURL' || k === 'appId' ? 'sm:col-span-2' : ''}>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">{label}</label>
                    <input
                      type="text"
                      value={cfg.firebase[k]}
                      onChange={(e) => setCfg((prev) => ({ ...prev, firebase: { ...prev.firebase, [k]: e.target.value } }))}
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                    />
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-slate-200/70 dark:border-slate-800">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    RTDB Node Ngân hàng LaTeX
                  </label>
                  <input
                    type="text"
                    value={cfg.latexApi.rtdbNode}
                    onChange={(e) => setCfg((p) => ({ ...p, latexApi: { ...p.latexApi, rtdbNode: e.target.value } }))}
                    placeholder="latex_bank_data"
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Cơ sở dữ liệu ưu tiên
                  </label>
                  <select
                    value={cfg.sync.primaryDatabase}
                    onChange={(e) =>
                      setCfg((p) => ({ ...p, sync: { ...p.sync, primaryDatabase: e.target.value as 'firebase' | 'supabase' } }))
                    }
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                  >
                    <option value="firebase">Firebase (Mặc định khuyên dùng)</option>
                    <option value="supabase">Supabase</option>
                  </select>
                </div>
              </div>
            </div>

            {/* 2 & 3. GOOGLE DRIVE & GOOGLE SHEETS */}
            <div className="space-y-5">
              {/* 2. GOOGLE DRIVE FOLDERS */}
              <div className="tbs-glass rounded-3xl p-5 sm:p-6 space-y-3.5 border-t-4 border-sky-500">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-sky-100 dark:bg-sky-950 text-sky-600 flex items-center justify-center">
                    <HardDrive className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-extrabold text-sm text-slate-900 dark:text-white">
                      2. Google Drive (4 Thư Mục Lưu Trữ Trực Tuyến)
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      Dán trực tiếp link thư mục <code>drive.google.com/drive/folders/...</code> — hệ thống tự trích xuất ID!
                    </p>
                  </div>
                </div>

                {(
                  [
                    ['theoryDriveFolderId', 'Thư mục Drive Lý thuyết & Bài giảng'],
                    ['infographicDriveFolderId', 'Thư mục Drive Kho Infographic (Khối 6–12)'],
                    ['gameDriveFolderId', 'Thư mục Drive Dữ liệu KhoGame'],
                    ['latexDriveFolderId', 'Thư mục Drive Ngân hàng LaTeX'],
                    ['bankqDriveImagesFolderId', 'Thư mục Drive BankQ_Images (Hình ảnh ngân hàng câu hỏi)'],
                  ] as Array<[keyof CloudEndpointsConfig['google'], string]>
                ).map(([field, label]) => {
                  const val = cfg.google[field] || '';
                  const openUrl = buildGoogleDriveFolderUrl(val);
                  return (
                    <div key={field}>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">{label}</label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={val}
                          onChange={(e) =>
                            setCfg((p) => ({
                              ...p,
                              google: { ...p.google, [field]: extractGoogleIdFromUrl(e.target.value) },
                            }))
                          }
                          placeholder="Dán link Google Drive hoặc Folder ID..."
                          className="flex-1 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                        />
                        {openUrl && (
                          <a
                            href={openUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[11px] font-bold bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 shrink-0 hover:bg-sky-100"
                            title="Mở thư mục Google Drive"
                          >
                            Mở Drive <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* 3. GOOGLE SHEETS & APPS SCRIPT */}
              <div className="tbs-glass rounded-3xl p-5 sm:p-6 space-y-3.5 border-t-4 border-emerald-500">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600 flex items-center justify-center">
                    <FileSpreadsheet className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-extrabold text-sm text-slate-900 dark:text-white">
                      3. Google Sheet &amp; Apps Script (WebApp Đồng Bộ)
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      Dán link bảng tính <code>docs.google.com/spreadsheets/d/...</code> sẽ tự động lấy Sheet ID.
                    </p>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Google Apps Script WebApp URL (<code>/exec</code>)
                  </label>
                  <input
                    type="text"
                    value={cfg.google.edumathWebAppUrl}
                    onChange={(e) => setCfg((p) => ({ ...p, google: { ...p.google, edumathWebAppUrl: e.target.value.trim() } }))}
                    placeholder="https://script.google.com/macros/s/.../exec"
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                  />
                </div>

                {(
                  [
                    ['edumathSheetId', 'Google Sheet EduMath (Đề thi, Học sinh & Bảng điểm)'],
                    ['bankqSheetId', 'Google Sheet BankQ-Hung (Ngân hàng câu hỏi chuẩn hóa)'],
                    ['gameSheetId', 'Google Sheet KhoGame (Bộ câu hỏi 14 Trò chơi)'],
                  ] as Array<[keyof CloudEndpointsConfig['google'], string]>
                ).map(([field, label]) => {
                  const val = cfg.google[field] || '';
                  const openUrl = buildGoogleSheetUrl(val);
                  return (
                    <div key={field}>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">{label}</label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={val}
                          onChange={(e) =>
                            setCfg((p) => ({
                              ...p,
                              google: { ...p.google, [field]: extractGoogleIdFromUrl(e.target.value) },
                            }))
                          }
                          placeholder="Dán link Google Sheet hoặc Sheet ID..."
                          className="flex-1 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                        />
                        {openUrl && (
                          <a
                            href={openUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 shrink-0 hover:bg-emerald-100"
                            title="Mở bảng tính Google Sheet"
                          >
                            Mở Sheet <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 4. SECONDARY STORAGE (SUPABASE, CLOUDINARY, LOCAL LATEX) */}
          <div className="tbs-glass rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-violet-100 dark:bg-violet-950 text-violet-600 flex items-center justify-center">
                  <Cloud className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-extrabold text-sm text-slate-900 dark:text-white">
                    4. Lưu Trữ Phụ Trợ (Cloudinary Ảnh • Supabase • Local LaTeX Compiler)
                  </h2>
                  <p className="text-[11px] text-slate-500">Tùy chọn nâng cao cho tải ảnh siêu tốc và đồng bộ phụ trợ</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const restored = resetCloudConfig();
                  reinitializeCloudClients();
                  setCfg(restored);
                  setAudit(getStorageAudit());
                  toast('Đã khôi phục toàn bộ địa chỉ lưu trữ về cấu hình mặc định!', 'warning');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-rose-600 border border-rose-200 dark:border-rose-800 hover:bg-rose-50 dark:hover:bg-rose-950/50"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Khôi phục địa chỉ mặc định
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Cloudinary Cloud Name
                </label>
                <input
                  type="text"
                  value={cfg.cloudinary.cloudName}
                  onChange={(e) => setCfg((p) => ({ ...p, cloudinary: { ...p.cloudinary, cloudName: e.target.value } }))}
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Cloudinary Upload Preset
                </label>
                <input
                  type="text"
                  value={cfg.cloudinary.uploadPreset}
                  onChange={(e) => setCfg((p) => ({ ...p, cloudinary: { ...p.cloudinary, uploadPreset: e.target.value } }))}
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Supabase URL</label>
                <input
                  type="text"
                  value={cfg.supabase.url}
                  onChange={(e) => setCfg((p) => ({ ...p, supabase: { ...p.supabase, url: e.target.value } }))}
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Local MiKTeX / LaTeX API (tùy chọn)
                </label>
                <input
                  type="text"
                  value={cfg.latexApi.baseUrl}
                  onChange={(e) => setCfg((p) => ({ ...p, latexApi: { ...p.latexApi, baseUrl: e.target.value } }))}
                  placeholder="http://localhost:5000"
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                />
              </div>
              <div className="md:col-span-2 xl:col-span-4">
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Supabase Anon Key</label>
                <input
                  type="text"
                  value={cfg.supabase.anonKey}
                  onChange={(e) => setCfg((p) => ({ ...p, supabase: { ...p.supabase, anonKey: e.target.value } }))}
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PROFILES */}
      {tab === 'profiles' && (
        <div className="tbs-glass rounded-3xl p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="font-extrabold text-sm text-slate-900 dark:text-white">
              Lưu &amp; Chuyển Đổi Nhanh Hồ Sơ Địa Chỉ Lưu Trữ
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Lưu sẵn nhiều bộ địa chỉ (VD: Firebase Trường A, Firebase Dự Phòng, Drive Năm học 2026–2027) để chuyển đổi chỉ bằng 1 bấm.
            </p>
          </div>
          {/* Built-in Hot-Swap Presets: cosodulieutbs <-> tpn123-cb59c */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[
              {
                label: 'Hồ sơ Chính · Firebase cosodulieutbs (Mặc định v5)',
                desc: 'Firebase chính trường Thanh Bình + Google Sheet BankQ-Hung + Drive BankQ_Images.',
                preset: DEFAULT_CLOUD_CONFIG,
              },
              {
                label: 'Hồ sơ Dự phòng / ExTest Suite · Firebase tpn123-cb59c',
                desc: 'Chuyển nhanh sang dự án Firebase ExTest Suite (tpn123-cb59c) chỉ với 1 bấm.',
                preset: EXTEST_CLOUD_PRESET,
              },
            ].map((item) => {
              const active = cfg.firebase.projectId === item.preset.firebase.projectId;
              return (
                <div
                  key={item.preset.firebase.projectId}
                  className={`p-4 rounded-2xl border space-y-2 ${
                    active ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30' : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-black text-xs text-slate-900 dark:text-white">{item.label}</div>
                    {active && <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black">Đang dùng</span>}
                  </div>
                  <p className="text-[11px] text-slate-500">{item.desc}</p>
                  <button
                    type="button"
                    disabled={active}
                    onClick={() => applyAndSaveConfig(item.preset, `Đã chuyển sang ${item.preset.activeProfileName}!`)}
                    className="px-3 py-1.5 rounded-xl bg-indigo-600 disabled:opacity-40 text-white text-xs font-extrabold"
                  >
                    Kích hoạt hồ sơ này
                  </button>
                </div>
              );
            })}
          </div>

          <div className="flex gap-2 max-w-md">
            <input
              type="text"
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              placeholder="Tên hồ sơ mới (VD: Năm học 2026-2027)..."
              className="flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
            <button
              type="button"
              onClick={() => {
                if (!profileName.trim()) return;
                setProfiles(saveStorageProfile(profileName.trim(), cfg));
                setProfileName('');
                setAudit(getStorageAudit());
                toast('Đã lưu hồ sơ môi trường!', 'success');
              }}
              className="px-4 py-2 rounded-xl text-xs font-extrabold tbs-btn-primary"
            >
              Lưu hồ sơ
            </button>
          </div>
          {profiles.length === 0 ? (
            <div className="p-8 text-center rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-400">
              Chưa có hồ sơ tùy chỉnh nào. Hãy nhập tên hồ sơ ở trên và bấm <strong>Lưu hồ sơ</strong>.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {profiles.map((p) => (
                <div key={p.name} className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/70 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-extrabold text-sm truncate">{p.name}</div>
                    <div className="text-[11px] text-slate-500">
                      {p.config.firebase.projectId} • {new Date(p.savedAt).toLocaleString('vi-VN')}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => applyAndSaveConfig(p.config, `Đã kích hoạt hồ sơ "${p.name}"!`)}
                    className="px-3 py-1.5 rounded-xl text-xs font-extrabold bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-200 shrink-0"
                  >
                    Kích hoạt
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: FULL SYSTEM BACKUP & CLOUD CONFIG JSON */}
      {tab === 'backup' && (
        <div className="space-y-5">
          {/* Section A: Full System Snapshot Backup & Restore */}
          <div className="tbs-glass rounded-3xl p-5 sm:p-6 space-y-4 border-t-4 border-emerald-500">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600 flex items-center justify-center shrink-0">
                  <FolderArchive className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white">
                    1. Sao Lưu &amp; Khôi Phục Toàn Bộ Dữ Liệu Hệ Thống (Full Backup JSON v4.0)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Đóng gói trọn bộ 7 bảng IndexedDB (Đề thi, Ngân hàng câu hỏi, Bài nộp, Lý thuyết, Bảng trắng, Preset &amp; Lịch sử Game), Infographic và Cấu hình Cloud vào 1 tệp JSON duy nhất.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportFullSystemBackup}
                  disabled={exportingFull}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-extrabold tbs-btn-primary disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  {exportingFull ? 'Đang đóng gói...' : 'Xuất Full System Backup (.json)'}
                </button>
                <label className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-extrabold tbs-btn-emerald cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  {restoringFull ? 'Đang khôi phục...' : 'Khôi phục từ Full Backup (.json)'}
                  <input
                    type="file"
                    accept="application/json,.json"
                    className="hidden"
                    disabled={restoringFull}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleRestoreFullSystemBackup(f);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800">
                <div className="text-slate-500 text-[11px]">Đề &amp; Ngân hàng câu</div>
                <div className="font-black text-base text-slate-900 dark:text-white mt-0.5">
                  {telemetry?.local.exams ?? 0} đề • {telemetry?.local.questions ?? 0} câu
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800">
                <div className="text-slate-500 text-[11px]">Bài nộp &amp; Lý thuyết</div>
                <div className="font-black text-base text-slate-900 dark:text-white mt-0.5">
                  {telemetry?.local.submissions ?? 0} bài • {telemetry?.local.theoryArchives ?? 0} chuyên đề
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800">
                <div className="text-slate-500 text-[11px]">KhoGame &amp; Bảng trắng</div>
                <div className="font-black text-base text-slate-900 dark:text-white mt-0.5">
                  {telemetry?.local.gameResults ?? 0} trận • {telemetry?.local.whiteboardSessions ?? 0} bảng
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800">
                <div className="text-slate-500 text-[11px]">Hồ sơ Cloud &amp; Endpoints</div>
                <div className="font-black text-base text-emerald-600 dark:text-emerald-400 mt-0.5">
                  Bao gồm sẵn ({profiles.length + 1} cấu hình)
                </div>
              </div>
            </div>
          </div>

          {/* Section B: Lightweight Cloud Endpoints Config JSON */}
          <div className="tbs-glass rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-extrabold text-sm text-slate-900 dark:text-white">
                  2. Sao Lưu &amp; Nhập Nhanh Cấu Hình Địa Chỉ Lưu Trữ (Config-Only JSON)
                </h2>
                <p className="text-xs text-slate-500">Chỉ xuất/nhập cấu hình Firebase, Google Drive, Google Sheet, Cloudinary &amp; Supabase.</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold tbs-btn-emerald cursor-pointer">
                  <Upload className="w-3.5 h-3.5" /> Nhập tệp Config JSON
                  <input
                    type="file"
                    accept="application/json,.json"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleImportJsonFile(f);
                      e.target.value = '';
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(JSON.stringify(cfg, null, 2));
                      toast('Đã sao chép JSON cấu hình vào bộ nhớ tạm!', 'success');
                    } catch {
                      toast('Không thể sao chép tự động.', 'warning');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Copy className="w-3.5 h-3.5" /> Sao chép JSON
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const blob = new Blob([JSON.stringify(cfg, null, 2)], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `tbs-storage-config-${Date.now()}.json`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold tbs-btn-primary"
                >
                  <Download className="w-3.5 h-3.5" /> Tải Config JSON
                </button>
              </div>
            </div>
            <pre className="p-4 rounded-2xl bg-slate-950 text-emerald-300 text-xs overflow-x-auto max-h-80 font-mono">
              {JSON.stringify(cfg, null, 2)}
            </pre>
          </div>
        </div>
      )}

      {/* TAB 4: ADMIN ACCOUNT & PASSWORD MANAGEMENT */}
      {tab === 'security' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="tbs-glass rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-extrabold text-sm text-slate-900 dark:text-white">Thông Tin Tài Khoản Admin</h2>
                <p className="text-xs text-slate-500">Bảo mật băm SHA-256 có muối — không lưu mật khẩu thuần</p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Dual SuperAdmin:</span>
                <strong className="font-mono text-indigo-600 dark:text-indigo-400 text-right">{SUPER_ADMIN_EMAILS.join(' • ')}</strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Trạng thái mật khẩu:</span>
                <span
                  className={`px-2 py-0.5 rounded-full font-extrabold text-[11px] ${
                    authMeta.isCustomPassword
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200'
                  }`}
                >
                  {authMeta.isCustomPassword ? 'Đã đặt mật khẩu tùy chỉnh' : 'Đang dùng mật khẩu mặc định'}
                </span>
              </div>
              {authMeta.updatedAt && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Đổi lần cuối:</span>
                  <span className="font-mono">{new Date(authMeta.updatedAt).toLocaleString('vi-VN')}</span>
                </div>
              )}
            </div>

            {authMeta.isCustomPassword && (
              <button
                type="button"
                onClick={handleResetPassword}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-rose-600 border border-rose-200 dark:border-rose-800 hover:bg-rose-50 dark:hover:bg-rose-950/50"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Khôi phục mật khẩu mặc định ban đầu
              </button>
            )}
          </div>

          <form onSubmit={handleChangePassword} className="tbs-glass rounded-3xl p-5 sm:p-6 space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-indigo-600" /> Đổi Mật Khẩu Tài Khoản Admin
              </h2>
              <button
                type="button"
                onClick={() => setShowNewPass((v) => !v)}
                className="text-xs font-bold text-indigo-600 inline-flex items-center gap-1"
              >
                {showNewPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                {showNewPass ? 'Ẩn' : 'Hiện'}
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">Mật khẩu hiện tại</label>
              <input
                type={showNewPass ? 'text' : 'password'}
                value={currentPass}
                onChange={(e) => setCurrentPass(e.target.value)}
                placeholder="Nhập mật khẩu quản trị hiện tại..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Mật khẩu mới (tối thiểu 6 ký tự)</label>
              <input
                type={showNewPass ? 'text' : 'password'}
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                placeholder="Nhập mật khẩu mới..."
                minLength={6}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Nhập lại mật khẩu mới</label>
              <input
                type={showNewPass ? 'text' : 'password'}
                value={confirmPass}
                onChange={(e) => setConfirmPass(e.target.value)}
                placeholder="Xác nhận mật khẩu mới..."
                minLength={6}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                required
              />
            </div>

            <button type="submit" className="w-full py-2.5 rounded-xl text-xs font-extrabold tbs-btn-primary">
              Cập Nhật Mật Khẩu Admin
            </button>
          </form>
        </div>
      )}

      {/* TAB 5: AUDIT LOG */}
      {tab === 'audit' && (
        <div className="tbs-glass rounded-3xl p-5 sm:p-6 space-y-2">
          <h2 className="font-extrabold text-sm mb-2">Nhật ký thay đổi (30 bản ghi gần nhất)</h2>
          {audit.length === 0 ? (
            <p className="text-xs text-slate-400">Chưa có lịch sử thay đổi.</p>
          ) : (
            audit.map((a, idx) => (
              <div key={idx} className="text-xs flex justify-between gap-3 py-2 border-b border-slate-100 dark:border-slate-800">
                <span className="font-medium">{a.action}</span>
                <span className="font-mono text-slate-400 shrink-0">{new Date(a.at).toLocaleString('vi-VN')}</span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
