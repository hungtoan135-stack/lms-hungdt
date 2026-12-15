/**
 * =========================================================================
 * DIRECT EXAM DISPATCH ENGINE (ZALO & EMAIL) — EDUMATH TBS v5.0
 * =========================================================================
 * Enables teachers to send exam codes & direct links to Students, Parents,
 * and Teachers via:
 *   1. Zalo Class Group Announcement + downloadable QR PNG (1-click, free)
 *   2. Zalo 1-Click Direct Chat (`https://zalo.me/<phone>` + clipboard copy)
 *   3. Automatic Batch Email via Google Apps Script (`MailApp.sendEmail`)
 *      with 1-click `mailto:` BCC fallback (free, no paid server needed)
 *   4. Optional Official Zalo OA / ZNS Webhook relay (when school enables OA)
 * =========================================================================
 */

import { getCloudConfig } from './storage-config';
import type { ExamMeta } from './types';

const DISPATCH_CFG_KEY = 'tbs_exam_dispatch_config_v5';

export interface ExamDispatchConfig {
  gasMailerUrl: string;
  gasSecretToken: string;
  senderName: string;
  znsWebhookUrl: string;
  znsTemplateId: string;
  znsSecretToken: string;
}

export interface DispatchRecipient {
  id: string;
  name: string;
  role: 'student' | 'parent' | 'teacher';
  cls?: string;
  department?: string;
  email?: string;
  phone?: string;
  parentPhone?: string;
}

export interface ExamDispatchContext {
  meta: ExamMeta;
  baseExamUrl: string;
  gzipHashUrl?: string;
  preferGzip?: boolean;
  roomPasswordPlain?: string;
  customNote?: string;
  schoolName?: string;
}

export interface BatchDispatchResponse {
  ok: boolean;
  sent: number;
  failed: number;
  remainingQuota?: number;
  message: string;
}

export const DEFAULT_SCHOOL_NAME = 'TRƯỜNG TH-THCS-THPT THANH BÌNH';
export const DEFAULT_SENDER_NAME = 'Tổ Toán – Tin • Trường TH-THCS-THPT Thanh Bình';

export function loadDispatchConfig(): ExamDispatchConfig {
  const storageGas = getCloudConfig().google.edumathWebAppUrl || '';
  const defaults: ExamDispatchConfig = {
    gasMailerUrl: storageGas,
    gasSecretToken: '',
    senderName: DEFAULT_SENDER_NAME,
    znsWebhookUrl: '',
    znsTemplateId: '',
    znsSecretToken: '',
  };
  try {
    const raw = localStorage.getItem(DISPATCH_CFG_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<ExamDispatchConfig>;
    return {
      ...defaults,
      ...parsed,
      gasMailerUrl: parsed.gasMailerUrl !== undefined ? parsed.gasMailerUrl : storageGas,
    };
  } catch {
    return defaults;
  }
}

export function saveDispatchConfig(cfg: ExamDispatchConfig): void {
  try {
    localStorage.setItem(DISPATCH_CFG_KEY, JSON.stringify(cfg));
  } catch {}
}

// ==================== PHONE & LINK HELPERS ====================

/**
 * Normalize Vietnamese phone numbers to `0xxxxxxxxx` for `https://zalo.me/<phone>`.
 * Returns empty string if input does not contain a plausible phone number.
 */
export function normalizeZaloPhone(raw?: string | null): string {
  if (!raw) return '';
  let digits = String(raw).replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('84') && digits.length >= 10 && digits.length <= 12) {
    digits = `0${digits.slice(2)}`;
  } else if (/^[35789]\d{8}$/.test(digits)) {
    digits = `0${digits}`;
  }
  if (digits.length < 9 || digits.length > 11) return '';
  return digits;
}

export function buildZaloChatUrl(rawPhone?: string | null): string | null {
  const phone = normalizeZaloPhone(rawPhone);
  if (!phone) return null;
  return `https://zalo.me/${phone}`;
}

export function buildExamDirectUrl(
  ctx: ExamDispatchContext,
  studentPrefill?: { id?: string; cls?: string }
): string {
  const code = (ctx.meta.code || '').trim().toUpperCase();
  if (ctx.preferGzip || !code) {
    return ctx.gzipHashUrl || ctx.baseExamUrl;
  }
  const cleanBase = ctx.baseExamUrl.split('?')[0].split('#')[0];
  const params = new URLSearchParams();
  params.set('code', code);
  if (studentPrefill?.id) params.set('sbd', studentPrefill.id.trim().toUpperCase());
  if (studentPrefill?.cls) params.set('cls', studentPrefill.cls.trim().toUpperCase());
  return `${cleanBase}?${params.toString()}`;
}

function formatScheduleLine(openTime?: string, closeTime?: string): string {
  if (!openTime && !closeTime) return '';
  const fmt = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  };
  if (openTime && closeTime) return `⏰ Mở đề: ${fmt(openTime)} → Đóng đề: ${fmt(closeTime)}`;
  if (openTime) return `⏰ Thời gian mở đề: ${fmt(openTime)}`;
  return `⏰ Hạn nộp bài: ${fmt(closeTime!)}`;
}

// ==================== MESSAGE TEMPLATES (ZALO & EMAIL) ====================

export function buildClassZaloAnnouncement(ctx: ExamDispatchContext, targetClass?: string): string {
  const school = ctx.schoolName || DEFAULT_SCHOOL_NAME;
  const code = (ctx.meta.code || '').trim().toUpperCase();
  const link = buildExamDirectUrl(ctx);
  const modeLabel = ctx.meta.examMode === 'exam' ? 'Thi nghiêm túc (Chấm tự động 4 phần)' : 'Luyện tập tự do';
  const schedule = formatScheduleLine(ctx.meta.openTime, ctx.meta.closeTime);

  const lines: string[] = [
    `📚 THÔNG BÁO LÀM BÀI TRỰC TUYẾN — ${school}`,
    `━━━━━━━━━━━━━━━━━━━━`,
    `📝 Đề thi: ${ctx.meta.title || 'Đề kiểm tra Toán'}`,
    targetClass ? `🏫 Lớp áp dụng: ${targetClass}` : `🎓 Khối: ${ctx.meta.grade || '12'}`,
    code ? `🔑 Mã đề: ${code}` : `📦 Kênh giao đề: Link nén trực tiếp (không cần mã)`,
    `⏱ Thời gian làm bài: ${ctx.meta.timeLimit || 90} phút • Hình thức: ${modeLabel}`,
  ];
  if (schedule) lines.push(schedule);
  if (ctx.roomPasswordPlain?.trim()) {
    lines.push(`🔐 Mật khẩu phòng thi: ${ctx.roomPasswordPlain.trim()}`);
  }
  if (ctx.meta.requireAccount) {
    lines.push(`👤 Yêu cầu: Đăng nhập bằng Mã HS (SBD) & Mật khẩu đã cấp.`);
  }
  if (ctx.customNote?.trim()) {
    lines.push(`📌 Lưu ý GV: ${ctx.customNote.trim()}`);
  }
  lines.push('');
  lines.push(`👉 Bấm vào đường link để vào làm bài ngay:`);
  lines.push(link);
  lines.push('');
  lines.push(`Chúc các em làm bài thật tốt! — Tổ Toán – Tin TBS`);
  return lines.join('\n');
}

export function buildIndividualZaloMessage(
  ctx: ExamDispatchContext,
  recipient: DispatchRecipient
): string {
  const school = ctx.schoolName || DEFAULT_SCHOOL_NAME;
  const code = (ctx.meta.code || '').trim().toUpperCase();
  const isStudentOrParent = recipient.role === 'student' || recipient.role === 'parent';
  const link = buildExamDirectUrl(
    ctx,
    isStudentOrParent ? { id: recipient.id, cls: recipient.cls } : undefined
  );
  const schedule = formatScheduleLine(ctx.meta.openTime, ctx.meta.closeTime);

  const greeting =
    recipient.role === 'parent'
      ? `Kính gửi Quý Phụ huynh em ${recipient.name}${recipient.cls ? ` (Lớp ${recipient.cls})` : ''} — ${school},`
      : recipient.role === 'teacher'
        ? `Kính gửi Thầy/Cô ${recipient.name}${recipient.department ? ` (${recipient.department})` : ''},`
        : `Chào em ${recipient.name}${recipient.cls ? ` (Lớp ${recipient.cls} • SBD: ${recipient.id})` : ''},`;

  const intro =
    recipient.role === 'teacher'
      ? `Tổ Toán – Tin gửi Thầy/Cô mã đề & đường link phòng thi trực tuyến để kiểm tra/giao cho lớp:`
      : recipient.role === 'parent'
        ? `Thầy/Cô gửi đường link bài kiểm tra Toán trực tuyến để nhắc em hoàn thành đúng thời gian quy định:`
        : `Thầy/Cô gửi link vào phòng thi Toán trực tuyến (đã điền sẵn SBD của em):`;

  const lines: string[] = [
    greeting,
    intro,
    `📝 Đề thi: ${ctx.meta.title || 'Đề kiểm tra Toán'}`,
    code ? `🔑 Mã đề: ${code}` : `📦 Kênh: Link nén trực tiếp`,
    `⏱ Thời gian: ${ctx.meta.timeLimit || 90} phút`,
  ];
  if (isStudentOrParent && recipient.id) {
    lines.push(`🪪 Mã HS / SBD: ${recipient.id}${recipient.cls ? ` • Lớp ${recipient.cls}` : ''}`);
  }
  if (schedule) lines.push(schedule);
  if (ctx.roomPasswordPlain?.trim()) {
    lines.push(`🔐 Mật khẩu phòng thi: ${ctx.roomPasswordPlain.trim()}`);
  }
  if (ctx.customNote?.trim()) {
    lines.push(`📌 Ghi chú: ${ctx.customNote.trim()}`);
  }
  lines.push(`👉 Link vào làm bài trực tiếp: ${link}`);
  return lines.join('\n');
}

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildEmailSubject(ctx: ExamDispatchContext): string {
  const codePart = ctx.meta.code ? `[Mã đề ${ctx.meta.code.toUpperCase()}] ` : '';
  return `${codePart}${ctx.meta.title || 'Đề kiểm tra Toán'} — Trường TH-THCS-THPT Thanh Bình`;
}

export function buildEmailHtmlBody(
  ctx: ExamDispatchContext,
  recipient: DispatchRecipient
): string {
  const school = escapeHtml(ctx.schoolName || DEFAULT_SCHOOL_NAME);
  const title = escapeHtml(ctx.meta.title || 'Đề kiểm tra Toán');
  const code = escapeHtml((ctx.meta.code || 'LINK_TRUC_TIEP').toUpperCase());
  const isStudentOrParent = recipient.role === 'student' || recipient.role === 'parent';
  const link = buildExamDirectUrl(
    ctx,
    isStudentOrParent ? { id: recipient.id, cls: recipient.cls } : undefined
  );
  const safeLink = escapeHtml(link);
  const greeting =
    recipient.role === 'teacher'
      ? `Kính gửi Thầy/Cô <strong>${escapeHtml(recipient.name)}</strong>,`
      : `Chào em <strong>${escapeHtml(recipient.name)}</strong>${recipient.cls ? ` (Lớp <strong>${escapeHtml(recipient.cls)}</strong> • SBD: <code>${escapeHtml(recipient.id)}</code>)` : ''},`;
  const schedule = formatScheduleLine(ctx.meta.openTime, ctx.meta.closeTime);

  return `<!DOCTYPE html>
<html lang="vi">
<body style="margin:0;padding:20px;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
  <div style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;box-shadow:0 8px 24px rgba(15,23,42,0.08);">
    <div style="background:linear-gradient(135deg,#1e3a8a,#2563eb);padding:20px 24px;color:#ffffff;">
      <div style="font-size:11px;letter-spacing:1px;text-transform:uppercase;opacity:0.85;">SỞ GD&amp;ĐT TP HỒ CHÍ MINH</div>
      <div style="font-size:16px;font-weight:800;margin-top:2px;">${school}</div>
      <div style="font-size:12px;color:#fde047;margin-top:4px;font-weight:700;">CỔNG HỌC TẬP &amp; THI TRỰC TUYẾN EDUMATH TBS</div>
    </div>
    <div style="padding:24px;font-size:14px;line-height:1.6;">
      <p style="margin:0 0 12px;">${greeting}</p>
      <p style="margin:0 0 16px;">Tổ Toán – Tin gửi đến ${recipient.role === 'teacher' ? 'Thầy/Cô' : 'em'} thông tin và đường link vào phòng thi trực tuyến:</p>
      <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:12px;padding:14px 16px;margin-bottom:18px;">
        <div><strong>Đề thi:</strong> ${title}</div>
        <div><strong>Mã đề:</strong> <span style="font-family:monospace;font-weight:800;color:#1d4ed8;">${code}</span></div>
        <div><strong>Thời gian làm bài:</strong> ${ctx.meta.timeLimit || 90} phút</div>
        ${schedule ? `<div>${escapeHtml(schedule)}</div>` : ''}
        ${ctx.roomPasswordPlain?.trim() ? `<div><strong>Mật khẩu phòng thi:</strong> <code>${escapeHtml(ctx.roomPasswordPlain.trim())}</code></div>` : ''}
        ${ctx.meta.requireAccount ? `<div style="color:#047857;"><strong>Lưu ý:</strong> Đăng nhập bằng Mã HS (SBD) và mật khẩu đã được cấp.</div>` : ''}
        ${ctx.customNote?.trim() ? `<div style="margin-top:6px;color:#475569;"><strong>Ghi chú GV:</strong> ${escapeHtml(ctx.customNote.trim())}</div>` : ''}
      </div>
      <div style="text-align:center;margin:22px 0;">
        <a href="${safeLink}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;font-weight:800;padding:12px 28px;border-radius:10px;font-size:15px;">VÀO PHÒNG THI NGAY →</a>
      </div>
      <p style="font-size:12px;color:#64748b;word-break:break-all;margin:12px 0 0;">
        Nếu nút trên không hoạt động, hãy sao chép đường link sau dán vào trình duyệt:<br/>
        <a href="${safeLink}" style="color:#2563eb;">${safeLink}</a>
      </p>
    </div>
    <div style="background:#f8fafc;padding:12px 24px;font-size:11px;color:#64748b;border-top:1px solid #e2e8f0;text-align:center;">
      Hệ thống Học tập &amp; Khảo thí Tổ Toán – Tin • Trường TH-THCS-THPT Thanh Bình
    </div>
  </div>
</body>
</html>`;
}

export function buildMailtoBccUrl(
  ctx: ExamDispatchContext,
  emails: string[],
  targetClass?: string
): string {
  const uniqueEmails = Array.from(
    new Set(emails.map((e) => e.trim().toLowerCase()).filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)))
  );
  const subject = buildEmailSubject(ctx);
  const body = buildClassZaloAnnouncement(ctx, targetClass);
  const query = new URLSearchParams();
  if (uniqueEmails.length) query.set('bcc', uniqueEmails.join(','));
  query.set('subject', subject);
  query.set('body', body);
  return `mailto:?${query.toString().replace(/\+/g, '%20')}`;
}

// ==================== NETWORK DISPATCH (GAS EMAIL & ZALO OA/ZNS) ====================

export async function sendBatchEmailsViaAppsScript(params: {
  gasUrl: string;
  secretToken?: string;
  senderName?: string;
  ctx: ExamDispatchContext;
  recipients: DispatchRecipient[];
}): Promise<BatchDispatchResponse> {
  const url = params.gasUrl.trim();
  if (!/^https:\/\/script\.google\.com\/macros\/s\/.+$/i.test(url) && !/^https?:\/\/.+$/i.test(url)) {
    throw new Error('Địa chỉ Google Apps Script Web App không hợp lệ.');
  }

  const validRecipients = params.recipients.filter(
    (r) => r.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email.trim())
  );
  if (!validRecipients.length) {
    throw new Error('Không có người nhận nào có địa chỉ Email hợp lệ.');
  }

  const subject = buildEmailSubject(params.ctx);
  const payload = {
    action: 'send_exam_links',
    token: params.secretToken?.trim() || '',
    senderName: params.senderName?.trim() || DEFAULT_SENDER_NAME,
    schoolName: params.ctx.schoolName || DEFAULT_SCHOOL_NAME,
    examCode: (params.ctx.meta.code || '').toUpperCase(),
    examTitle: params.ctx.meta.title || 'Đề kiểm tra Toán',
    subject,
    recipients: validRecipients.map((r) => ({
      id: r.id,
      name: r.name,
      role: r.role,
      cls: r.cls || '',
      email: r.email!.trim().toLowerCase(),
      link: buildExamDirectUrl(
        params.ctx,
        r.role !== 'teacher' ? { id: r.id, cls: r.cls } : undefined
      ),
      plainBody: buildIndividualZaloMessage(params.ctx, r),
      htmlBody: buildEmailHtmlBody(params.ctx, r),
    })),
  };

  // text/plain avoids CORS preflight OPTIONS failure on Google Apps Script Web Apps
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    throw new Error(`Máy chủ Apps Script trả lỗi HTTP ${res.status}. Kiểm tra quyền triển khai "Anyone".`);
  }

  const text = await res.text();
  try {
    const parsed = JSON.parse(text) as Partial<BatchDispatchResponse> & { error?: string };
    if (parsed.ok === false || parsed.error) {
      throw new Error(parsed.error || parsed.message || 'Apps Script từ chối yêu cầu gửi Email.');
    }
    return {
      ok: true,
      sent: Number(parsed.sent ?? validRecipients.length),
      failed: Number(parsed.failed ?? 0),
      remainingQuota: parsed.remainingQuota,
      message:
        parsed.message ||
        `Đã gửi thành công ${parsed.sent ?? validRecipients.length} email qua Google Apps Script!`,
    };
  } catch (err) {
    if (err instanceof SyntaxError) {
      return {
        ok: true,
        sent: validRecipients.length,
        failed: 0,
        message: `Đã gửi yêu cầu phát ${validRecipients.length} email tới Apps Script (vui lòng kiểm tra hộp thư Đã gửi).`,
      };
    }
    throw err;
  }
}

export async function sendBatchZaloZns(params: {
  webhookUrl: string;
  templateId: string;
  secretToken?: string;
  ctx: ExamDispatchContext;
  recipients: DispatchRecipient[];
  phoneMode: 'student' | 'parent' | 'both';
}): Promise<BatchDispatchResponse> {
  const url = params.webhookUrl.trim();
  if (!/^https:\/\/.+$/i.test(url)) {
    throw new Error('Webhook Zalo OA / ZNS phải là địa chỉ HTTPS hợp lệ.');
  }
  const items: Array<{ phone: string; name: string; role: string; cls: string; sbd: string; link: string; message: string }> = [];
  const seenPhones = new Set<string>();

  for (const r of params.recipients) {
    const candidates: Array<{ phone: string; role: DispatchRecipient['role'] }> = [];
    if (r.role === 'teacher') {
      const p = normalizeZaloPhone(r.phone);
      if (p) candidates.push({ phone: p, role: 'teacher' });
    } else {
      if (params.phoneMode === 'student' || params.phoneMode === 'both') {
        const p = normalizeZaloPhone(r.phone);
        if (p) candidates.push({ phone: p, role: 'student' });
      }
      if (params.phoneMode === 'parent' || params.phoneMode === 'both') {
        const pp = normalizeZaloPhone(r.parentPhone);
        if (pp) candidates.push({ phone: pp, role: 'parent' });
      }
    }
    for (const c of candidates) {
      if (seenPhones.has(c.phone)) continue;
      seenPhones.add(c.phone);
      const targetRec: DispatchRecipient = { ...r, role: c.role };
      items.push({
        phone: c.phone,
        name: r.name,
        role: c.role,
        cls: r.cls || '',
        sbd: r.id,
        link: buildExamDirectUrl(params.ctx, c.role !== 'teacher' ? { id: r.id, cls: r.cls } : undefined),
        message: buildIndividualZaloMessage(params.ctx, targetRec),
      });
    }
  }

  if (!items.length) {
    throw new Error('Không tìm thấy số điện thoại Zalo hợp lệ nào trong danh sách đã chọn.');
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(params.secretToken?.trim() ? { Authorization: `Bearer ${params.secretToken.trim()}` } : {}),
    },
    body: JSON.stringify({
      action: 'send_zalo_zns',
      templateId: params.templateId.trim(),
      examCode: (params.ctx.meta.code || '').toUpperCase(),
      examTitle: params.ctx.meta.title || 'Đề kiểm tra Toán',
      recipients: items,
    }),
  });

  if (!res.ok) {
    throw new Error(`Zalo OA / ZNS Webhook trả lỗi HTTP ${res.status}.`);
  }

  const data = (await res.json().catch(() => ({}))) as Partial<BatchDispatchResponse> & { error?: string };
  if (data.ok === false || data.error) {
    throw new Error(data.error || data.message || 'Zalo OA / ZNS từ chối yêu cầu.');
  }
  return {
    ok: true,
    sent: Number(data.sent ?? items.length),
    failed: Number(data.failed ?? 0),
    message: data.message || `Đã gửi lệnh Zalo ZNS tới ${items.length} số điện thoại!`,
  };
}

// ==================== READY-TO-DEPLOY GOOGLE APPS SCRIPT SNIPPET ====================

export const GOOGLE_APPS_SCRIPT_MAILER_SNIPPET = `/**
 * EDUMATH TBS v5.0 — Bộ Gửi Mã Đề & Link Thi Tự Động qua Gmail (Miễn phí)
 * Hướng dẫn triển khai (60 giây):
 * 1. Mở https://script.google.com -> Dự án mới (hoặc dán thêm vào file Code.gs hiện tại).
 * 2. Nếu đặt mã bảo vệ, sửa SECRET_TOKEN bên dưới khớp với ô "Mã bảo vệ" trong app.
 * 3. Nhấn Triển khai (Deploy) -> Triển khai mới -> Ứng dụng web (Web App):
 *    - Thực thi dưới dạng: Tôi (Me)
 *    - Ai có quyền truy cập: Bất kỳ ai (Anyone)
 * 4. Copy đường link Web App (/exec) dán vào mục "URL Apps Script gửi Email" trong app.
 */
const SECRET_TOKEN = ''; // (Tùy chọn) VD: 'TBS2026SECRET'

function doPost(e) {
  try {
    const body = JSON.parse(e.postData && e.postData.contents ? e.postData.contents : '{}');
    if (body.action !== 'send_exam_links') {
      return jsonOut({ ok: false, error: 'Unsupported action' });
    }
    if (SECRET_TOKEN && body.token !== SECRET_TOKEN) {
      return jsonOut({ ok: false, error: 'Sai mã bảo vệ SECRET_TOKEN.' });
    }
    const list = Array.isArray(body.recipients) ? body.recipients : [];
    const senderName = body.senderName || 'Tổ Toán - Tin Trường TH-THCS-THPT Thanh Bình';
    const subject = body.subject || ('[EDUMATH TBS] ' + (body.examTitle || 'Đề kiểm tra'));

    let sent = 0;
    let failed = 0;
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      if (!r || !r.email) { failed++; continue; }
      try {
        MailApp.sendEmail({
          to: r.email,
          subject: subject,
          name: senderName,
          body: r.plainBody || ('Link phòng thi: ' + (r.link || '')),
          htmlBody: r.htmlBody || undefined
        });
        sent++;
      } catch (err) {
        failed++;
      }
    }
    return jsonOut({
      ok: true,
      sent: sent,
      failed: failed,
      remainingQuota: MailApp.getRemainingDailyQuota(),
      message: 'Đã gửi ' + sent + ' email thành công' + (failed ? ' (' + failed + ' lỗi).' : '.')
    });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  }
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}`;
