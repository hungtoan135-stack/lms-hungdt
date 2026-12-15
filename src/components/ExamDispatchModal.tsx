import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Mail,
  MessageCircle,
  QrCode,
  RefreshCw,
  Search,
  Send,
  Settings2,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  buildClassZaloAnnouncement,
  buildExamDirectUrl,
  buildIndividualZaloMessage,
  buildMailtoBccUrl,
  buildZaloChatUrl,
  GOOGLE_APPS_SCRIPT_MAILER_SNIPPET,
  loadDispatchConfig,
  normalizeZaloPhone,
  saveDispatchConfig,
  sendBatchEmailsViaAppsScript,
  sendBatchZaloZns,
  type BatchDispatchResponse,
  type DispatchRecipient,
  type ExamDispatchConfig,
  type ExamDispatchContext,
} from '@core/exam-dispatch';
import { downloadStudentTemplateXlsx, downloadTeacherTemplateXlsx } from '@core/account-excel-io';
import { encodeExamToHashLink } from '@core/exam-offline-codec';
import { TBSDAL } from '@core/firebase-dal';
import { idb } from '@core/idb-store';
import { loadPortalState } from '@core/sync-bus';
import { useWorkspaceStore } from '@/stores/workspace-store';
import type { PortalTeacherAccount, StudentRecord, TBSExamPackage } from '@core/types';

type DispatchTab = 'zalo-group' | 'zalo-direct' | 'email' | 'zalo-zns';
type AudienceFilter = 'students' | 'teachers' | 'both';

interface ExamDispatchModalProps {
  open: boolean;
  onClose: () => void;
  exam: TBSExamPackage;
  gzipUrl?: string;
  initialStudents?: StudentRecord[];
}

export const ExamDispatchModal: React.FC<ExamDispatchModalProps> = ({
  open,
  onClose,
  exam,
  gzipUrl: externalGzipUrl,
  initialStudents,
}) => {
  const { toast } = useWorkspaceStore();

  const [tab, setTab] = useState<DispatchTab>('zalo-group');
  const [preferGzip, setPreferGzip] = useState(!exam.meta.code);
  const [roomPasswordPlain, setRoomPasswordPlain] = useState(exam.meta.password || '');
  const [customNote, setCustomNote] = useState('');
  const [targetClass, setTargetClass] = useState('ALL');
  const [audience, setAudience] = useState<AudienceFilter>('students');
  const [searchText, setSearchText] = useState('');

  // Link & QR state
  const [gzipUrl, setGzipUrl] = useState(externalGzipUrl || '');
  const [qrDataUrl, setQrDataUrl] = useState('');

  // Recipients loaded from Cloud + IDB + Portal
  const [students, setStudents] = useState<StudentRecord[]>(initialStudents || []);
  const [teachers, setTeachers] = useState<PortalTeacherAccount[]>([]);
  const [loadingRecipients, setLoadingRecipients] = useState(false);

  // Per-session sent tracker for 1-click Zalo direct chat
  const [sentKeys, setSentKeys] = useState<Record<string, boolean>>({});

  // Email & ZNS batch selection + config
  const [selectedEmailKeys, setSelectedEmailKeys] = useState<Record<string, boolean>>({});
  const [extraEmailsText, setExtraEmailsText] = useState('');
  const [cfg, setCfg] = useState<ExamDispatchConfig>(() => loadDispatchConfig());
  const [showGasSnippet, setShowGasSnippet] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailResult, setEmailResult] = useState<BatchDispatchResponse | null>(null);
  const [znsPhoneMode, setZnsPhoneMode] = useState<'student' | 'parent' | 'both'>('parent');
  const [sendingZns, setSendingZns] = useState(false);
  const [znsResult, setZnsResult] = useState<BatchDispatchResponse | null>(null);

  const baseExamUrl = useMemo(() => {
    try {
      return new URL('./exam.html', window.location.href).href;
    } catch {
      return './exam.html';
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    setPreferGzip(!exam.meta.code);
    setRoomPasswordPlain(exam.meta.password || '');
    setEmailResult(null);
    setZnsResult(null);
  }, [open, exam.meta.code, exam.meta.password]);

  // Load merged Students (Cloud + IDB rosters + initialStudents) and Teachers (Portal)
  const refreshRecipients = async () => {
    setLoadingRecipients(true);
    try {
      const [cloudStudents, rosters] = await Promise.all([
        TBSDAL.listStudents().catch(() => [] as StudentRecord[]),
        idb.classRosters.toArray().catch(() => []),
      ]);

      const stuMap = new Map<string, StudentRecord>();
      // Seed from local class rosters first
      for (const r of rosters) {
        for (const s of r.students || []) {
          const sid = String(s.sbd || '').trim().toUpperCase();
          if (!sid) continue;
          stuMap.set(sid, {
            id: sid,
            name: s.name || sid,
            cls: r.name,
            grade: r.grade || '12',
            active: true,
          });
        }
      }
      // Enrich with initialStudents & Cloud students (which have phone, parentPhone, email)
      for (const s of [...(initialStudents || []), ...cloudStudents]) {
        const sid = String(s.id || '').trim().toUpperCase();
        if (!sid) continue;
        const prev = stuMap.get(sid);
        stuMap.set(sid, { ...prev, ...s, id: sid });
      }
      setStudents(Array.from(stuMap.values()).filter((s) => s.active !== false));

      const portal = loadPortalState();
      setTeachers((portal.teachers || []).filter((t) => t.active !== false));
    } finally {
      setLoadingRecipients(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    refreshRecipients();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Compute Gzip URL if needed
  useEffect(() => {
    if (!open) return;
    if (externalGzipUrl) {
      setGzipUrl(externalGzipUrl);
      return;
    }
    let alive = true;
    encodeExamToHashLink(exam, exam.meta.code || 'ROOM_TBS')
      .then(({ prefix, token }) => {
        if (alive) setGzipUrl(`${baseExamUrl}${prefix}${token}`);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [open, exam, externalGzipUrl, baseExamUrl]);

  const dispatchCtx: ExamDispatchContext = useMemo(
    () => ({
      meta: exam.meta,
      baseExamUrl,
      gzipHashUrl: gzipUrl,
      preferGzip,
      roomPasswordPlain,
      customNote,
    }),
    [exam.meta, baseExamUrl, gzipUrl, preferGzip, roomPasswordPlain, customNote]
  );

  const directLink = useMemo(() => buildExamDirectUrl(dispatchCtx), [dispatchCtx]);

  // Generate QR code for current direct link
  useEffect(() => {
    if (!open) return;
    let alive = true;
    const qrTarget = directLink.length <= 2400 ? directLink : baseExamUrl;
    QRCode.toDataURL(qrTarget, { width: 320, margin: 2 })
      .then((url) => alive && setQrDataUrl(url))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [open, directLink, baseExamUrl]);

  const classOptions = useMemo(() => {
    const set = new Set<string>();
    students.forEach((s) => {
      if (s.cls) set.add(s.cls.trim().toUpperCase());
    });
    return Array.from(set).sort();
  }, [students]);

  const filteredStudents = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return students.filter((s) => {
      if (targetClass !== 'ALL' && (s.cls || '').toUpperCase() !== targetClass) return false;
      if (
        q &&
        !`${s.id} ${s.name} ${s.cls} ${s.email || ''} ${s.phone || ''} ${s.parentPhone || ''}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [students, targetClass, searchText]);

  const filteredTeachers = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return teachers.filter((t) => {
      if (
        q &&
        !`${t.name} ${t.email} ${t.phone || ''} ${t.department} ${(t.assignedClasses || []).join(' ')}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [teachers, searchText]);

  const classAnnouncementText = useMemo(
    () => buildClassZaloAnnouncement(dispatchCtx, targetClass === 'ALL' ? undefined : targetClass),
    [dispatchCtx, targetClass]
  );

  // Build candidate recipients for Email / ZNS tabs
  const emailCandidates = useMemo<DispatchRecipient[]>(() => {
    const out: DispatchRecipient[] = [];
    if (audience === 'students' || audience === 'both') {
      filteredStudents.forEach((s) => {
        if (s.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.email)) {
          out.push({
            id: s.id,
            name: s.name,
            role: 'student',
            cls: s.cls,
            email: s.email,
            phone: s.phone,
            parentPhone: s.parentPhone,
          });
        }
      });
    }
    if (audience === 'teachers' || audience === 'both') {
      filteredTeachers.forEach((t) => {
        if (t.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t.email)) {
          out.push({
            id: t.id,
            name: t.name,
            role: 'teacher',
            department: t.department,
            email: t.email,
            phone: t.phone,
          });
        }
      });
    }
    return out;
  }, [audience, filteredStudents, filteredTeachers]);

  // Auto-select all visible email candidates when filter/audience changes
  useEffect(() => {
    if (!open) return;
    const next: Record<string, boolean> = {};
    emailCandidates.forEach((r) => {
      next[`${r.role}:${r.id}`] = true;
    });
    setSelectedEmailKeys(next);
  }, [open, emailCandidates]);

  const extraRecipients = useMemo<DispatchRecipient[]>(() => {
    return extraEmailsText
      .split(/[\s,;]+/)
      .map((e) => e.trim().toLowerCase())
      .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))
      .map((email, idx) => ({
        id: `EXTRA_${idx + 1}`,
        name: email.split('@')[0],
        role: audience === 'teachers' ? 'teacher' : 'student',
        email,
      }));
  }, [extraEmailsText, audience]);

  const activeEmailRecipients = useMemo(() => {
    const picked = emailCandidates.filter((r) => selectedEmailKeys[`${r.role}:${r.id}`]);
    const byEmail = new Map<string, DispatchRecipient>();
    [...picked, ...extraRecipients].forEach((r) => {
      if (r.email) byEmail.set(r.email.toLowerCase(), r);
    });
    return Array.from(byEmail.values());
  }, [emailCandidates, selectedEmailKeys, extraRecipients]);

  const handleCopyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast(label, 'success');
    } catch {
      toast('Trình duyệt chặn clipboard — hãy bôi đen và copy thủ công.', 'warning');
    }
  };

  const handleOpenZaloDirect = async (recipient: DispatchRecipient, rawPhone: string, trackKey: string) => {
    const zaloUrl = buildZaloChatUrl(rawPhone);
    if (!zaloUrl) {
      toast('Số điện thoại Zalo không hợp lệ.', 'warning');
      return;
    }
    const msg = buildIndividualZaloMessage(dispatchCtx, recipient);
    try {
      await navigator.clipboard.writeText(msg);
    } catch {}
    setSentKeys((prev) => ({ ...prev, [trackKey]: true }));
    window.open(zaloUrl, '_blank', 'noopener,noreferrer');
    toast(
      `💬 Đã copy tin nhắn cá nhân hóa cho ${recipient.name} & mở Zalo (${normalizeZaloPhone(rawPhone)}) — chỉ cần nhấn Ctrl+V rồi Gửi!`,
      'success'
    );
  };

  const handleDownloadQrPng = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `QR_DeThi_${(exam.meta.code || 'TBS').toUpperCase()}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast('📷 Đã tải ảnh QR Code (.png) — gửi thẳng vào nhóm Zalo lớp!', 'success');
  };

  const handlePersistConfig = (next: ExamDispatchConfig) => {
    setCfg(next);
    saveDispatchConfig(next);
  };

  const handleSendEmailsBatch = async () => {
    if (!activeEmailRecipients.length) {
      toast('Chưa có địa chỉ Email hợp lệ nào được chọn.', 'warning');
      return;
    }
    saveDispatchConfig(cfg);
    setSendingEmail(true);
    setEmailResult(null);
    try {
      const res = await sendBatchEmailsViaAppsScript({
        gasUrl: cfg.gasMailerUrl,
        secretToken: cfg.gasSecretToken,
        senderName: cfg.senderName,
        ctx: dispatchCtx,
        recipients: activeEmailRecipients,
      });
      setEmailResult(res);
      toast(`📧 ${res.message}`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lỗi gửi Email hàng loạt.';
      setEmailResult({ ok: false, sent: 0, failed: activeEmailRecipients.length, message: msg });
      toast(msg, 'error');
    } finally {
      setSendingEmail(false);
    }
  };

  const handleSendZnsBatch = async () => {
    const targets: DispatchRecipient[] =
      audience === 'teachers'
        ? filteredTeachers.map((t) => ({
            id: t.id,
            name: t.name,
            role: 'teacher',
            department: t.department,
            phone: t.phone,
            email: t.email,
          }))
        : filteredStudents.map((s) => ({
            id: s.id,
            name: s.name,
            role: 'student',
            cls: s.cls,
            phone: s.phone,
            parentPhone: s.parentPhone,
            email: s.email,
          }));
    saveDispatchConfig(cfg);
    setSendingZns(true);
    setZnsResult(null);
    try {
      const res = await sendBatchZaloZns({
        webhookUrl: cfg.znsWebhookUrl,
        templateId: cfg.znsTemplateId,
        secretToken: cfg.znsSecretToken,
        ctx: dispatchCtx,
        recipients: targets,
        phoneMode: znsPhoneMode,
      });
      setZnsResult(res);
      toast(`📲 ${res.message}`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lỗi gửi Zalo OA / ZNS.';
      setZnsResult({ ok: false, sent: 0, failed: targets.length, message: msg });
      toast(msg, 'error');
    } finally {
      setSendingZns(false);
    }
  };

  if (!open) return null;

  const sentCount = Object.values(sentKeys).filter(Boolean).length;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-blue-700 via-indigo-700 to-sky-600 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Send className="w-5 h-5 text-amber-300 shrink-0" />
              <h2 className="font-black text-sm sm:text-base truncate">
                Phát Đề &amp; Gửi Link Trực Tiếp qua Zalo · Email
              </h2>
            </div>
            <p className="text-[11px] text-blue-100 truncate mt-0.5">
              Đề: <strong>{exam.meta.title}</strong> •{' '}
              {exam.meta.code ? (
                <>
                  Mã Cloud: <code className="px-1.5 py-0.5 rounded bg-white/20 font-bold">{exam.meta.code}</code>
                </>
              ) : (
                'Chưa xuất bản Cloud (đang dùng Link nén #examz=)'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/15 hover:bg-white/25 transition shrink-0"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Shared Controls Strip (Link mode, room password note, teacher note) */}
        <div className="px-5 py-3 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-12 gap-2.5 shrink-0">
          <div className="md:col-span-4 flex items-center gap-1.5">
            <span className="font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap">Loại link:</span>
            <button
              type="button"
              disabled={!exam.meta.code}
              onClick={() => setPreferGzip(false)}
              className={`flex-1 px-2.5 py-1.5 rounded-xl font-bold border transition ${
                !preferGzip && exam.meta.code
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 disabled:opacity-40'
              }`}
            >
              Mã Cloud
            </button>
            <button
              type="button"
              onClick={() => setPreferGzip(true)}
              className={`flex-1 px-2.5 py-1.5 rounded-xl font-bold border transition ${
                preferGzip || !exam.meta.code
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700'
              }`}
            >
              Nén #examz=
            </button>
          </div>
          <div className="md:col-span-3">
            <input
              value={roomPasswordPlain}
              onChange={(e) => setRoomPasswordPlain(e.target.value)}
              placeholder="Mật khẩu phòng thi (nếu muốn kèm)..."
              className="w-full px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
          <div className="md:col-span-5">
            <input
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              placeholder="Lời nhắn thêm của GV (VD: Hạn nộp trước 21h tối nay)..."
              className="w-full px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="px-5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['zalo-group', '1. Nhóm Zalo Lớp & QR', QrCode],
                ['zalo-direct', `2. Zalo Từng SĐT (${students.length} HS · ${teachers.length} GV)`, MessageCircle],
                ['email', '3. Gửi Email Tự Động Hàng Loạt', Mail],
                ['zalo-zns', '4. Zalo OA / ZNS (Chính thống)', Settings2],
              ] as Array<[DispatchTab, string, React.ElementType]>
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl font-extrabold transition ${
                  tab === id
                    ? 'bg-indigo-600 text-white shadow'
                    : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={refreshRecipients}
            disabled={loadingRecipients}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 font-bold hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingRecipients ? 'animate-spin' : ''}`} /> Nạp lại DS
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {/* TAB 1: ZALO CLASS GROUP + QR CODE */}
          {tab === 'zalo-group' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-7 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-black text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-blue-600" /> Mẫu Tin Nhắn Gửi Nhóm Zalo Lớp (Miễn phí · 1-Click)
                  </div>
                  <select
                    value={targetClass}
                    onChange={(e) => setTargetClass(e.target.value)}
                    className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
                  >
                    <option value="ALL">Chung Khối {exam.meta.grade || '12'}</option>
                    {classOptions.map((c) => (
                      <option key={c} value={c}>
                        Lớp {c}
                      </option>
                    ))}
                  </select>
                </div>

                <textarea
                  readOnly
                  rows={13}
                  value={classAnnouncementText}
                  className="w-full p-3.5 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-sans text-xs leading-relaxed"
                />

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyText(
                        classAnnouncementText,
                        '📋 Đã copy mẫu thông báo — chỉ cần dán (Ctrl+V) vào Nhóm Zalo lớp!'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold shadow"
                  >
                    <Copy className="w-4 h-4" /> Copy Thông Báo Gửi Nhóm Zalo
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyText(directLink, '🔗 Đã copy đường link phòng thi trực tiếp!')
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 font-bold hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Copy className="w-4 h-4 text-indigo-600" /> Chỉ Copy Link
                  </button>
                </div>
              </div>

              <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-4 flex flex-col items-center justify-center text-center gap-3">
                <div className="font-black text-sm">Mã QR Gửi Kèm Nhóm Zalo</div>
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt="QR Phòng thi"
                    className="w-52 h-52 rounded-2xl border-4 border-white shadow-lg"
                  />
                ) : (
                  <div className="w-52 h-52 rounded-2xl bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-slate-400">
                    Đang tạo QR...
                  </div>
                )}
                <p className="text-[11px] text-slate-500 max-w-xs">
                  Tải ảnh QR này thả vào nhóm Zalo hoặc chiếu lên màn hình lớp để học sinh quét camera vào thẳng đề thi.
                </p>
                <button
                  type="button"
                  onClick={handleDownloadQrPng}
                  disabled={!qrDataUrl}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold disabled:opacity-50"
                >
                  <Download className="w-4 h-4" /> Tải Ảnh QR (.png)
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: DIRECT 1-CLICK ZALO BY PHONE (STUDENTS / PARENTS / TEACHERS) */}
          {tab === 'zalo-direct' && (
            <div className="space-y-3">
              <div className="p-3 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 flex flex-wrap items-center justify-between gap-2">
                <div className="text-blue-900 dark:text-blue-200">
                  <strong>Cách hoạt động:</strong> Bấm <b>Zalo HS / Zalo PH / Zalo GV</b> → hệ thống tự <b>copy sẵn tin nhắn có Tên + SBD + Link điền sẵn SBD</b> và mở đúng khung chat <code>zalo.me/&lt;SĐT&gt;</code>. Thầy/Cô chỉ cần nhấn <code>Ctrl+V → Enter</code>.
                </div>
                {sentCount > 0 && (
                  <span className="px-2.5 py-1 rounded-full bg-emerald-600 text-white font-extrabold shrink-0">
                    Đã mở Zalo: {sentCount}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-xl border border-slate-300 dark:border-slate-700 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setAudience('students')}
                    className={`px-3 py-1.5 font-bold ${
                      audience !== 'teachers'
                        ? 'bg-indigo-600 text-white'
                        : 'bg-white dark:bg-slate-900'
                    }`}
                  >
                    Học sinh &amp; Phụ huynh ({students.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAudience('teachers')}
                    className={`px-3 py-1.5 font-bold ${
                      audience === 'teachers'
                        ? 'bg-indigo-600 text-white'
                        : 'bg-white dark:bg-slate-900'
                    }`}
                  >
                    Giáo viên ({teachers.length})
                  </button>
                </div>

                {audience !== 'teachers' && (
                  <select
                    value={targetClass}
                    onChange={(e) => setTargetClass(e.target.value)}
                    className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
                  >
                    <option value="ALL">Tất cả các lớp ({students.length} HS)</option>
                    {classOptions.map((c) => (
                      <option key={c} value={c}>
                        Lớp {c}
                      </option>
                    ))}
                  </select>
                )}

                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    placeholder="Tìm tên, SBD, lớp, SĐT, email..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
              </div>

              {audience !== 'teachers' ? (
                filteredStudents.length === 0 ? (
                  <div className="py-10 text-center space-y-2 border border-dashed border-slate-300 dark:border-slate-700 rounded-2xl">
                    <Users className="w-8 h-8 text-slate-400 mx-auto" />
                    <div className="font-bold text-slate-600 dark:text-slate-300">
                      Chưa có danh sách học sinh nào (hoặc không khớp bộ lọc).
                    </div>
                    <p className="text-slate-500">
                      Upload tệp Excel mẫu Học sinh tại <b>Tổ Chuyên Môn (dept.html)</b> hoặc <b>BankQ → Học sinh</b> để nạp SĐT &amp; Email.
                    </p>
                    <button
                      type="button"
                      onClick={downloadStudentTemplateXlsx}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-emerald-400 text-emerald-700 dark:text-emerald-300 font-bold"
                    >
                      <Download className="w-3.5 h-3.5" /> Tải mẫu Excel Học sinh (.xlsx)
                    </button>
                  </div>
                ) : (
                  <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-x-auto max-h-[380px] overflow-y-auto">
                    <table className="w-full text-left">
                      <thead className="bg-slate-100 dark:bg-slate-800 sticky top-0 font-bold">
                        <tr>
                          <th className="px-3 py-2.5">Mã HS / Lớp</th>
                          <th className="px-3 py-2.5">Họ và tên</th>
                          <th className="px-3 py-2.5">SĐT HS / Phụ huynh</th>
                          <th className="px-3 py-2.5 text-right">Gửi Zalo 1-Click</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {filteredStudents.map((s) => {
                          const phoneHs = normalizeZaloPhone(s.phone);
                          const phonePh = normalizeZaloPhone(s.parentPhone);
                          const keyHs = `hs:${s.id}`;
                          const keyPh = `ph:${s.id}`;
                          const stuRecipient: DispatchRecipient = {
                            id: s.id,
                            name: s.name,
                            role: 'student',
                            cls: s.cls,
                            email: s.email,
                            phone: s.phone,
                            parentPhone: s.parentPhone,
                          };
                          return (
                            <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                              <td className="px-3 py-2 font-mono font-bold whitespace-nowrap">
                                {s.id} <span className="text-slate-400">•</span>{' '}
                                <span className="text-indigo-600 dark:text-indigo-400">{s.cls}</span>
                              </td>
                              <td className="px-3 py-2 font-bold">
                                <div>{s.name}</div>
                                {s.email && <div className="text-[10px] text-slate-500 font-normal">{s.email}</div>}
                              </td>
                              <td className="px-3 py-2 font-mono text-[11px]">
                                <div>HS: {phoneHs || <span className="text-slate-400">—</span>}</div>
                                <div>PH: {phonePh || <span className="text-slate-400">—</span>}</div>
                              </td>
                              <td className="px-3 py-2 text-right whitespace-nowrap space-x-1">
                                {phoneHs && (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenZaloDirect(stuRecipient, phoneHs, keyHs)}
                                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-bold ${
                                      sentKeys[keyHs]
                                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                        : 'bg-blue-600 hover:bg-blue-700 text-white'
                                    }`}
                                  >
                                    {sentKeys[keyHs] ? <Check className="w-3 h-3" /> : <MessageCircle className="w-3 h-3" />}
                                    Zalo HS
                                  </button>
                                )}
                                {phonePh && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleOpenZaloDirect({ ...stuRecipient, role: 'parent' }, phonePh, keyPh)
                                    }
                                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-bold ${
                                      sentKeys[keyPh]
                                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                        : 'bg-sky-600 hover:bg-sky-700 text-white'
                                    }`}
                                  >
                                    {sentKeys[keyPh] ? <Check className="w-3 h-3" /> : <MessageCircle className="w-3 h-3" />}
                                    Zalo PH
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleCopyText(
                                      buildIndividualZaloMessage(dispatchCtx, stuRecipient),
                                      `📋 Đã copy tin nhắn + link riêng cho ${s.name}!`
                                    )
                                  }
                                  className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                                  title="Copy tin nhắn kèm link cá nhân hóa"
                                >
                                  <Copy className="w-3 h-3" /> Copy
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )
              ) : (
                <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-x-auto max-h-[380px] overflow-y-auto">
                  <table className="w-full text-left">
                    <thead className="bg-slate-100 dark:bg-slate-800 sticky top-0 font-bold">
                      <tr>
                        <th className="px-3 py-2.5">Giáo viên</th>
                        <th className="px-3 py-2.5">Email / SĐT Zalo</th>
                        <th className="px-3 py-2.5">Lớp phụ trách</th>
                        <th className="px-3 py-2.5 text-right">Gửi Zalo 1-Click</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredTeachers.map((t) => {
                        const phoneGv = normalizeZaloPhone(t.phone);
                        const keyGv = `gv:${t.id}`;
                        const teaRecipient: DispatchRecipient = {
                          id: t.id,
                          name: t.name,
                          role: 'teacher',
                          department: t.department,
                          email: t.email,
                          phone: t.phone,
                        };
                        return (
                          <tr key={t.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                            <td className="px-3 py-2 font-bold">
                              {t.name}{' '}
                              {t.role === 'lead' && (
                                <span className="ml-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px]">
                                  Tổ trưởng
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2 text-[11px]">
                              <div className="text-indigo-600 dark:text-indigo-400">{t.email}</div>
                              <div className="font-mono text-slate-500">
                                SĐT: {phoneGv || <span className="text-slate-400">Chưa có (nhập cột SDT trong mẫu GV)</span>}
                              </div>
                            </td>
                            <td className="px-3 py-2 text-[11px] text-slate-600 dark:text-slate-400">
                              {t.assignedClasses?.join(', ') || '—'}
                            </td>
                            <td className="px-3 py-2 text-right whitespace-nowrap space-x-1">
                              {phoneGv && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenZaloDirect(teaRecipient, phoneGv, keyGv)}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-bold ${
                                    sentKeys[keyGv]
                                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                      : 'bg-blue-600 hover:bg-blue-700 text-white'
                                  }`}
                                >
                                  {sentKeys[keyGv] ? <Check className="w-3 h-3" /> : <MessageCircle className="w-3 h-3" />}
                                  Zalo GV
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopyText(
                                    buildIndividualZaloMessage(dispatchCtx, teaRecipient),
                                    `📋 Đã copy tin nhắn chia sẻ đề cho Thầy/Cô ${t.name}!`
                                  )
                                }
                                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-bold"
                              >
                                <Copy className="w-3 h-3" /> Copy
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  {filteredTeachers.length === 0 && (
                    <div className="p-6 text-center text-slate-500 space-y-2">
                      <div>Chưa có giáo viên nào khớp tìm kiếm.</div>
                      <button
                        type="button"
                        onClick={downloadTeacherTemplateXlsx}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-emerald-400 text-emerald-700 font-bold"
                      >
                        <Download className="w-3.5 h-3.5" /> Tải mẫu Excel Giáo viên (.xlsx)
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: AUTOMATIC BATCH EMAIL VIA GOOGLE APPS SCRIPT + MAILTO FALLBACK */}
          {tab === 'email' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Left: Recipient selection */}
              <div className="lg:col-span-6 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={audience}
                    onChange={(e) => setAudience(e.target.value as AudienceFilter)}
                    className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
                  >
                    <option value="students">Học sinh có Email</option>
                    <option value="teachers">Giáo viên Tổ CM</option>
                    <option value="both">Cả Học sinh &amp; Giáo viên</option>
                  </select>
                  {audience !== 'teachers' && (
                    <select
                      value={targetClass}
                      onChange={(e) => setTargetClass(e.target.value)}
                      className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
                    >
                      <option value="ALL">Tất cả các lớp</option>
                      {classOptions.map((c) => (
                        <option key={c} value={c}>
                          Lớp {c}
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const allChecked = emailCandidates.every((r) => selectedEmailKeys[`${r.role}:${r.id}`]);
                      const next: Record<string, boolean> = {};
                      emailCandidates.forEach((r) => {
                        next[`${r.role}:${r.id}`] = !allChecked;
                      });
                      setSelectedEmailKeys(next);
                    }}
                    className="px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 font-bold"
                  >
                    Chọn / Bỏ chọn tất cả
                  </button>
                </div>

                <div className="border border-slate-200 dark:border-slate-800 rounded-2xl max-h-52 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                  {emailCandidates.length === 0 ? (
                    <div className="p-4 text-center text-slate-500">
                      Chưa có bản ghi nào có cột <b>Email</b> trong nhóm đang lọc. Bạn có thể nhập thêm email ở ô bên dưới hoặc upload mẫu Excel mới (đã có cột <code>Email</code>).
                    </div>
                  ) : (
                    emailCandidates.map((r) => {
                      const k = `${r.role}:${r.id}`;
                      return (
                        <label
                          key={k}
                          className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <input
                              type="checkbox"
                              checked={Boolean(selectedEmailKeys[k])}
                              onChange={(e) =>
                                setSelectedEmailKeys((prev) => ({ ...prev, [k]: e.target.checked }))
                              }
                              className="rounded accent-indigo-600"
                            />
                            <div className="min-w-0">
                              <div className="font-bold truncate">
                                {r.name}{' '}
                                <span className="text-[10px] font-normal text-slate-500">
                                  ({r.role === 'teacher' ? 'GV' : r.cls || r.id})
                                </span>
                              </div>
                              <div className="text-[11px] text-indigo-600 dark:text-indigo-400 truncate">
                                {r.email}
                              </div>
                            </div>
                          </div>
                        </label>
                      );
                    })
                  )}
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-600 dark:text-slate-300">
                    Thêm Email nhận bổ sung (cách nhau bằng dấu phẩy hoặc xuống dòng):
                  </label>
                  <textarea
                    rows={2}
                    value={extraEmailsText}
                    onChange={(e) => setExtraEmailsText(e.target.value)}
                    placeholder="VD: hs1@gmail.com, phuhuynh2@gmail.com..."
                    className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                  />
                </div>
              </div>

              {/* Right: Google Apps Script Auto-Mailer + mailto fallback */}
              <div className="lg:col-span-6 space-y-3">
                <div className="p-4 rounded-2xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/50 dark:bg-indigo-950/30 space-y-2.5">
                  <div className="font-black text-sm text-indigo-900 dark:text-indigo-200 flex items-center gap-1.5">
                    <Mail className="w-4 h-4" /> Gửi Tự Động 100% qua Google Apps Script (Miễn phí)
                  </div>
                  <div className="space-y-1.5">
                    <label className="block font-bold text-slate-600 dark:text-slate-300">
                      URL Apps Script Web App (/exec):
                    </label>
                    <input
                      value={cfg.gasMailerUrl}
                      onChange={(e) => handlePersistConfig({ ...cfg, gasMailerUrl: e.target.value })}
                      placeholder="https://script.google.com/macros/s/.../exec"
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-[11px]"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Tên người gửi:</label>
                      <input
                        value={cfg.senderName}
                        onChange={(e) => handlePersistConfig({ ...cfg, senderName: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                        Mã bảo vệ SECRET_TOKEN (tùy chọn):
                      </label>
                      <input
                        type="password"
                        value={cfg.gasSecretToken}
                        onChange={(e) => handlePersistConfig({ ...cfg, gasSecretToken: e.target.value })}
                        placeholder="Khớp SECRET_TOKEN trong Code.gs"
                        className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      disabled={sendingEmail || activeEmailRecipients.length === 0}
                      onClick={handleSendEmailsBatch}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold shadow disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {sendingEmail
                        ? 'Đang gửi Email...'
                        : `Gửi Email Tự Động (${activeEmailRecipients.length} người)`}
                    </button>
                    <a
                      href={buildMailtoBccUrl(
                        dispatchCtx,
                        activeEmailRecipients.map((r) => r.email || ''),
                        targetClass === 'ALL' ? undefined : targetClass
                      )}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-emerald-600" /> Mở App Mail (BCC)
                    </a>
                  </div>

                  {emailResult && (
                    <div
                      className={`p-2.5 rounded-xl border font-bold ${
                        emailResult.ok
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 text-emerald-800 dark:text-emerald-200'
                          : 'bg-rose-50 dark:bg-rose-950/50 border-rose-300 text-rose-700 dark:text-rose-200'
                      }`}
                    >
                      {emailResult.ok ? '✅ ' : '⚠️ '}
                      {emailResult.message}
                      {emailResult.remainingQuota !== undefined && (
                        <span className="ml-1 font-normal">
                          (Hạn mức Gmail còn lại hôm nay: {emailResult.remainingQuota} email)
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Collapsible Ready-to-Paste Google Apps Script Snippet */}
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setShowGasSnippet((v) => !v)}
                    className="w-full px-3.5 py-2.5 bg-slate-100 dark:bg-slate-800/80 flex items-center justify-between font-bold text-left"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Code2 className="w-4 h-4 text-indigo-600" />
                      Hướng dẫn &amp; Mã Google Apps Script gửi Email miễn phí (Dán trong 60 giây)
                    </span>
                    <span className="text-indigo-600">{showGasSnippet ? 'Ẩn ▲' : 'Xem mã ▼'}</span>
                  </button>
                  {showGasSnippet && (
                    <div className="p-3 space-y-2 bg-slate-950 text-slate-100">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] text-slate-400">
                          Dán vào <code>script.google.com</code> → Deploy Web App (Anyone) → dán link <code>/exec</code> vào ô trên.
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyText(
                              GOOGLE_APPS_SCRIPT_MAILER_SNIPPET,
                              '📋 Đã copy trọn bộ mã Google Apps Script gửi Email!'
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold"
                        >
                          <Copy className="w-3 h-3" /> Copy Code.gs
                        </button>
                      </div>
                      <pre className="text-[10px] leading-relaxed overflow-x-auto max-h-56 p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                        {GOOGLE_APPS_SCRIPT_MAILER_SNIPPET}
                      </pre>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: OFFICIAL ZALO OA / ZNS WEBHOOK */}
          {tab === 'zalo-zns' && (
            <div className="max-w-3xl mx-auto space-y-4">
              <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 space-y-1.5 text-amber-950 dark:text-amber-200">
                <div className="font-black text-sm flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" /> Kênh Zalo OA / ZNS Chính Thống (Tự động 100% vào Zalo từng SĐT)
                </div>
                <p>
                  Zalo chỉ cho phép gửi tin nhắn tự động hàng loạt qua <b>Zalo Official Account (OA) đã xác thực</b> của nhà trường (dịch vụ Zalo ZNS). Trong lúc chưa đăng ký OA, Thầy/Cô hãy dùng <b>Tab 1 (Nhóm Zalo + QR)</b>, <b>Tab 2 (Zalo 1-Click)</b> và <b>Tab 3 (Email Tự Động)</b> hoàn toàn miễn phí.
                </p>
              </div>

              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block font-bold mb-1">Webhook Relay Zalo OA / ZNS (HTTPS):</label>
                    <input
                      value={cfg.znsWebhookUrl}
                      onChange={(e) => handlePersistConfig({ ...cfg, znsWebhookUrl: e.target.value })}
                      placeholder="https://asia-southeast1-<project>.cloudfunctions.net/sendZaloZns"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">ZNS Template ID (đã duyệt):</label>
                    <input
                      value={cfg.znsTemplateId}
                      onChange={(e) => handlePersistConfig({ ...cfg, znsTemplateId: e.target.value })}
                      placeholder="VD: 312456"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Secret / Bearer Token:</label>
                    <input
                      type="password"
                      value={cfg.znsSecretToken}
                      onChange={(e) => handlePersistConfig({ ...cfg, znsSecretToken: e.target.value })}
                      placeholder="Token bảo mật gọi Webhook"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Đối tượng nhận ZNS:</label>
                    <select
                      value={znsPhoneMode}
                      onChange={(e) => setZnsPhoneMode(e.target.value as 'student' | 'parent' | 'both')}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
                    >
                      <option value="parent">SĐT Phụ huynh (SDT_PH)</option>
                      <option value="student">SĐT Học sinh (SDT_HS)</option>
                      <option value="both">Cả SĐT Học sinh &amp; Phụ huynh</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Phạm vi lớp:</label>
                    <select
                      value={targetClass}
                      onChange={(e) => setTargetClass(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
                    >
                      <option value="ALL">Tất cả các lớp ({students.length} HS)</option>
                      {classOptions.map((c) => (
                        <option key={c} value={c}>
                          Lớp {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={sendingZns || !cfg.znsWebhookUrl.trim()}
                    onClick={handleSendZnsBatch}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {sendingZns ? 'Đang bắn tin Zalo ZNS...' : 'Gửi Tự Động qua Zalo OA / ZNS'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      saveDispatchConfig(cfg);
                      toast('✅ Đã lưu cấu hình Zalo OA / ZNS!', 'success');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 font-bold"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Lưu cấu hình
                  </button>
                </div>

                {znsResult && (
                  <div
                    className={`p-2.5 rounded-xl border font-bold ${
                      znsResult.ok
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                        : 'bg-rose-50 border-rose-300 text-rose-700'
                    }`}
                  >
                    {znsResult.ok ? '✅ ' : '⚠️ '}
                    {znsResult.message}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
