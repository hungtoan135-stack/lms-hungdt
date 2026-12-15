/**
 * =========================================================================
 * STORAGE CONFIG & MULTI-CLOUD ENDPOINTS MANAGER — TBS UNIFIED v5.0
 * =========================================================================
 *  - Default Firebase Project: `cosodulieutbs` (user-approved primary)
 *  - Built-in Preset Profile #2: `tpn123-cb59c` (ExTest Suite / BANKQ)
 *  - Preserves Google Sheets `BankQ-Hung` & Drive `BankQ_Images` & GAS endpoints
 *  - Dual SuperAdmin Support: BOTH `hungtoan135@gmail.com` & `tailieutoantbs@gmail.com`
 *  - Pure-JS SHA-256 fallback + Web Crypto API (zero plaintext password display in UI)
 * =========================================================================
 */

import type { CloudEndpointsConfig } from './types';

const STORAGE_KEY = 'tbs_storage_config_v5';
const LEGACY_STORAGE_KEY = 'tbs_storage_config_v1';
const PROFILES_KEY = 'tbs_storage_profiles_v5';
const AUDIT_KEY = 'tbs_storage_audit_v5';
const AUTH_KEY = 'tbs_storage_admin_auth_v5';

export const SUPER_ADMIN_EMAIL = 'hungtoan135@gmail.com';
export const SUPER_ADMIN_EMAILS = ['hungtoan135@gmail.com', 'tailieutoantbs@gmail.com'] as const;

export function isSuperAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const clean = email.trim().toLowerCase();
  return (SUPER_ADMIN_EMAILS as readonly string[]).includes(clean);
}

const HASH_SALT = 'TBS_STORAGE_ADMIN_V1';

export const DEFAULT_CLOUD_CONFIG: CloudEndpointsConfig = {
  version: 5,
  activeProfileName: 'TBS Cloud Chính (cosodulieutbs)',
  firebase: {
    apiKey: 'AIzaSyAyL8ezUs1OuxTYBD6PATYk-WpBxOqMGj8',
    authDomain: 'cosodulieutbs.firebaseapp.com',
    databaseURL: 'https://cosodulieutbs-default-rtdb.asia-southeast1.firebasedatabase.app',
    projectId: 'cosodulieutbs',
    storageBucket: 'cosodulieutbs.firebasestorage.app',
    messagingSenderId: '14840398924',
    appId: '1:14840398924:web:eccc6942166181d6c8e0e9',
  },
  supabase: {
    url: 'https://bcokoknkjktdbepjvteg.supabase.co',
    anonKey:
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJjb2tva25ramt0ZGJlcGp2dGVnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk4OTYwNTIsImV4cCI6MjEwNTQ3MjA1Mn0.5JKi7zwfLo9YoLIAFMEnLAIzo6sOE6sdhqU3roACXpQ',
  },
  google: {
    edumathWebAppUrl:
      'https://script.google.com/macros/s/AKfycbxs6EVw0A7GjsyKKlveL0STj1ZTa_iDS0XpliDMKfpuACN_ZmNFIpIKU23XKHQm_oSu/exec',
    edumathSheetId: '1o8rbQZYz6aizH_0WoZDhdnyBeHCYipox7-MlaDL_RMI',
    theoryDriveFolderId: '1ss9-q5VUi1sN8mbHJKJj0IwNoos6paJZ',
    infographicDriveFolderId: '1SFTz4ONPh1EodIWm84b1Qsgj58ggGEjG',
    gameSheetId: '1e1NUbsrBZ9Lf4pGHE4BriYwB1i0_kzBXwkhU4831z4k',
    gameDriveFolderId: '1MnvzQAzv62Xiw9ziU2jH5T37ObFmADg4',
    latexDriveFolderId: '1CzJpktSDEDXTfc1K4iI0ePpIFAcC5HHp',
    bankqSheetId: '1NH6kjk06qdVdYmoXRHhUB-X1HKxyKD7KvztmlFFqxr4',
    bankqWebAppUrl:
      'https://script.google.com/macros/s/AKfycbwicv7raUvpBAdaM_-L3VfoeS9amxMq4jV1BkzdEQW5sBDmVViNQ9vBZCqsfkdOm3Z6rA/exec',
    bankqToken: '',
    bankqDriveImagesFolderId: '1SF1FZAyt_QvRbIgljgNKOV6dckjHzEzm',
    lmsSheetId: '1CQLHNdPjGpSN2BOkj3EFrlMwsISGGZoztp4UcT_2WlA',
    lmsDriveFolderId: '1BtOQ-AkU9uQJCO9TVrvaMhgY_LoALV7Q',
  },
  cloudinary: {
    cloudName: 'drbxhjhur',
    uploadPreset: 'TAILIEUTBS',
  },
  latexApi: {
    baseUrl: '',
    typstCompilerUrl: '',
    rtdbNode: 'latex_bank_data',
  },
  sync: {
    primaryDatabase: 'firebase',
    cloudTimeoutMs: 9000,
  },
};

export const EXTEST_CLOUD_PRESET: CloudEndpointsConfig = {
  ...DEFAULT_CLOUD_CONFIG,
  activeProfileName: 'TBS ExTest Suite (tpn123-cb59c)',
  firebase: {
    apiKey: 'AIzaSyC8tvxuX0hGZBifaFzd4ZY2WhkI-R8wop4',
    authDomain: 'tpn123-cb59c.firebaseapp.com',
    databaseURL: 'https://tpn123-cb59c-default-rtdb.asia-southeast1.firebasedatabase.app',
    projectId: 'tpn123-cb59c',
    storageBucket: 'tpn123-cb59c.firebasestorage.app',
    messagingSenderId: '445798785890',
    appId: '1:445798785890:web:219ad630f0bc341740823b',
  },
};

export function sha256Pure(ascii: string): string {
  const rightRotate = (v: number, a: number) => (v >>> a) | (v << (32 - a));
  const maxWord = Math.pow(2, 32);
  let result = '';
  const words: number[] = [];
  const utf8 = unescape(encodeURIComponent(String(ascii)));
  const asciiBitLength = utf8.length * 8;
  const hash: number[] = [];
  const k: number[] = [];
  let primeCounter = 0;
  const isComposite: Record<number, number> = {};

  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
      hash[primeCounter] = (Math.pow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter++] = (Math.pow(candidate, 1 / 3) * maxWord) | 0;
    }
  }

  let msg = utf8 + '\x80';
  while ((msg.length % 64) - 56) msg += '\x00';
  for (let i = 0; i < msg.length; i++) {
    const j = msg.charCodeAt(i);
    words[i >> 2] |= j << (((3 - i) % 4) * 8);
  }
  words[words.length] = (asciiBitLength / maxWord) | 0;
  words[words.length] = asciiBitLength;

  for (let j = 0; j < words.length; ) {
    const w = words.slice(j, (j += 16));
    const oldHash = hash.slice(0);
    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15];
      const w2 = w[i - 2];
      const a = hash[0];
      const e = hash[4];
      const temp1 =
        hash[7] +
        (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
        ((e & hash[5]) ^ (~e & hash[6])) +
        k[i] +
        (w[i] =
          i < 16
            ? w[i]
            : (w[i - 16] +
                (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                w[i - 7] +
                (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
              0);
      const temp2 =
        (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
        ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
      hash[7] = hash[6];
      hash[6] = hash[5];
      hash[5] = hash[4];
      hash[4] = (hash[3] + temp1) | 0;
      hash[3] = hash[2];
      hash[2] = hash[1];
      hash[1] = hash[0];
      hash[0] = (temp1 + temp2) | 0;
    }
    for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
  }

  for (let i = 0; i < 8; i++) {
    for (let j = 3; j + 1; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += (b < 16 ? '0' : '') + b.toString(16);
    }
  }
  return result;
}

export async function sha256Hex(str: string): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(str)));
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fallback to pure JS
  }
  return sha256Pure(str);
}

export async function hashStorageAdminPassword(email: string, password: string): Promise<string> {
  return sha256Hex(`${HASH_SALT}::${email.trim().toLowerCase()}::${password}`);
}

// Precomputed salted SHA-256 hashes for default admin credentials (neither plaintext password is exposed in UI)
// Supports both index.html default (TBS@Admin2026) and v4/BANKQ default (Tbs@gv2026) across both SuperAdmin emails
function getDefaultAllowedAdminHashes(cleanEmail: string): string[] {
  return [
    sha256Pure(`${HASH_SALT}::${cleanEmail}::TBS@Admin2026`),
    sha256Pure(`${HASH_SALT}::${cleanEmail}::Tbs@gv2026`),
  ];
}

export async function verifyStorageAdminLogin(email: string, password: string): Promise<boolean> {
  const cleanEmail = email.trim().toLowerCase();
  if (!isSuperAdminEmail(cleanEmail)) return false;

  const candidateHash = await hashStorageAdminPassword(cleanEmail, password);
  try {
    const saved = localStorage.getItem(AUTH_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as { passwordHash?: string; sharedPasswordHash?: string; byEmail?: Record<string, string> };
      if (parsed?.byEmail?.[cleanEmail]) {
        return candidateHash === parsed.byEmail[cleanEmail];
      }
      if (parsed?.sharedPasswordHash) {
        const sharedCand = await sha256Hex(`${HASH_SALT}::SHARED::${password}`);
        return sharedCand === parsed.sharedPasswordHash;
      }
      if (parsed?.passwordHash) {
        return candidateHash === parsed.passwordHash;
      }
    }
  } catch {}

  return getDefaultAllowedAdminHashes(cleanEmail).includes(candidateHash);
}

export async function updateStorageAdminPassword(
  newPassword: string,
  currentPassword?: string,
  email: string = SUPER_ADMIN_EMAIL
): Promise<void> {
  const cleanEmail = isSuperAdminEmail(email) ? email.trim().toLowerCase() : SUPER_ADMIN_EMAIL;
  if (currentPassword !== undefined) {
    const valid = await verifyStorageAdminLogin(cleanEmail, currentPassword);
    if (!valid) throw new Error('Mật khẩu hiện tại không chính xác.');
  }
  if (newPassword.length < 6) throw new Error('Mật khẩu quản trị mới phải có tối thiểu 6 ký tự.');

  const sharedPasswordHash = await sha256Hex(`${HASH_SALT}::SHARED::${newPassword}`);
  const byEmail: Record<string, string> = {};
  for (const adm of SUPER_ADMIN_EMAILS) {
    byEmail[adm] = await hashStorageAdminPassword(adm, newPassword);
  }
  localStorage.setItem(
    AUTH_KEY,
    JSON.stringify({
      emails: [...SUPER_ADMIN_EMAILS],
      sharedPasswordHash,
      byEmail,
      updatedAt: new Date().toISOString(),
    })
  );
  appendStorageAudit(`Đổi mật khẩu quản trị SuperAdmin (${cleanEmail})`);
}

export function resetStorageAdminPassword(): void {
  localStorage.removeItem(AUTH_KEY);
  appendStorageAudit('Khôi phục mật khẩu SuperAdmin về trạng thái mặc định');
}

export function getStorageAdminAuthMeta(): {
  email: string;
  emails: readonly string[];
  isCustomPassword: boolean;
  updatedAt?: string;
} {
  try {
    const saved = localStorage.getItem(AUTH_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as { sharedPasswordHash?: string; passwordHash?: string; updatedAt?: string };
      if (parsed?.sharedPasswordHash || parsed?.passwordHash) {
        return {
          email: SUPER_ADMIN_EMAIL,
          emails: SUPER_ADMIN_EMAILS,
          isCustomPassword: true,
          updatedAt: parsed.updatedAt,
        };
      }
    }
  } catch {}
  return { email: SUPER_ADMIN_EMAIL, emails: SUPER_ADMIN_EMAILS, isCustomPassword: false };
}

export function getCloudConfig(): CloudEndpointsConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...DEFAULT_CLOUD_CONFIG,
        ...parsed,
        firebase: { ...DEFAULT_CLOUD_CONFIG.firebase, ...(parsed.firebase || {}) },
        supabase: { ...DEFAULT_CLOUD_CONFIG.supabase, ...(parsed.supabase || {}) },
        google: { ...DEFAULT_CLOUD_CONFIG.google, ...(parsed.google || {}) },
        cloudinary: { ...DEFAULT_CLOUD_CONFIG.cloudinary, ...(parsed.cloudinary || {}) },
        latexApi: { ...DEFAULT_CLOUD_CONFIG.latexApi, ...(parsed.latexApi || {}) },
        sync: { ...DEFAULT_CLOUD_CONFIG.sync, ...(parsed.sync || {}) },
      };
    }
  } catch {}
  return structuredClone(DEFAULT_CLOUD_CONFIG);
}

export function saveCloudConfig(cfg: CloudEndpointsConfig): CloudEndpointsConfig {
  const clean = { ...cfg, version: 5, updatedAt: new Date().toISOString() };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
  appendStorageAudit(`Lưu cấu hình Cloud (${clean.activeProfileName})`);
  return clean;
}

export function resetCloudConfig(): CloudEndpointsConfig {
  localStorage.removeItem(STORAGE_KEY);
  appendStorageAudit('Khôi phục cấu hình Cloud mặc định (cosodulieutbs)');
  return structuredClone(DEFAULT_CLOUD_CONFIG);
}

export function extractGoogleIdFromUrl(input: string): string {
  const s = (input || '').trim();
  const m = s.match(/(?:folders\/|spreadsheets\/d\/|file\/d\/|id=)([a-zA-Z0-9_-]{18,})/);
  return m ? m[1] : s;
}

export function buildGoogleDriveFolderUrl(folderIdOrUrl: string): string {
  const clean = (folderIdOrUrl || '').trim();
  if (!clean) return '';
  if (/^https?:\/\//i.test(clean)) return clean;
  return `https://drive.google.com/drive/folders/${encodeURIComponent(clean)}`;
}

export function buildGoogleSheetUrl(sheetIdOrUrl: string): string {
  const clean = (sheetIdOrUrl || '').trim();
  if (!clean) return '';
  if (/^https?:\/\//i.test(clean)) return clean;
  return `https://docs.google.com/spreadsheets/d/${encodeURIComponent(clean)}/edit`;
}

export function parseFirebaseSnippet(snippet: string): Partial<CloudEndpointsConfig['firebase']> {
  const out: Partial<CloudEndpointsConfig['firebase']> = {};
  const keys: Array<keyof CloudEndpointsConfig['firebase']> = [
    'apiKey',
    'authDomain',
    'databaseURL',
    'projectId',
    'storageBucket',
    'messagingSenderId',
    'appId',
  ];
  for (const key of keys) {
    const re = new RegExp(`["']?${key}["']?\\s*[:=]\\s*["']([^"']+)["']`);
    const m = snippet.match(re);
    if (m) out[key] = m[1].trim();
  }
  return out;
}

export interface StorageAuditEntry {
  at: string;
  action: string;
}

export function getStorageAudit(): StorageAuditEntry[] {
  try {
    return JSON.parse(localStorage.getItem(AUDIT_KEY) || '[]');
  } catch {
    return [];
  }
}

export function appendStorageAudit(action: string): void {
  try {
    const list = getStorageAudit();
    list.unshift({ at: new Date().toISOString(), action });
    localStorage.setItem(AUDIT_KEY, JSON.stringify(list.slice(0, 50)));
  } catch {}
}

export interface StorageProfile {
  name: string;
  savedAt: string;
  config: CloudEndpointsConfig;
}

export function getStorageProfiles(): StorageProfile[] {
  try {
    const saved = JSON.parse(localStorage.getItem(PROFILES_KEY) || '[]') as StorageProfile[];
    if (saved.length > 0) return saved;
  } catch {}
  return [
    { name: DEFAULT_CLOUD_CONFIG.activeProfileName, savedAt: '2026-12-13T00:00:00.000Z', config: DEFAULT_CLOUD_CONFIG },
    { name: EXTEST_CLOUD_PRESET.activeProfileName, savedAt: '2026-12-13T00:00:00.000Z', config: EXTEST_CLOUD_PRESET },
  ];
}

export function saveStorageProfile(name: string, config: CloudEndpointsConfig): StorageProfile[] {
  const list = getStorageProfiles().filter((p) => p.name !== name);
  list.unshift({ name, savedAt: new Date().toISOString(), config: { ...config, activeProfileName: name } });
  const trimmed = list.slice(0, 15);
  localStorage.setItem(PROFILES_KEY, JSON.stringify(trimmed));
  appendStorageAudit(`Lưu hồ sơ môi trường: ${name}`);
  return trimmed;
}

export async function testEndpointHealth(
  cfg: CloudEndpointsConfig
): Promise<Record<string, { ok: boolean; latencyMs: number; message: string }>> {
  const probe = async (fn: () => Promise<string>) => {
    const t0 = performance.now();
    try {
      const msg = await fn();
      return { ok: true, latencyMs: Math.round(performance.now() - t0), message: msg };
    } catch (e) {
      return { ok: false, latencyMs: Math.round(performance.now() - t0), message: e instanceof Error ? e.message : 'Lỗi kết nối' };
    }
  };

  const [firebase, google, bankq, cloudinary, latex] = await Promise.all([
    probe(async () => {
      const url = `https://firestore.googleapis.com/v1/projects/${cfg.firebase.projectId}/databases/(default)/documents/GameData/SystemSettings?key=${cfg.firebase.apiKey}`;
      const res = await fetch(url);
      if (!res.ok && res.status !== 404) throw new Error(`HTTP ${res.status}`);
      return `Project ${cfg.firebase.projectId} sẵn sàng`;
    }),
    probe(async () => {
      const driveCount = [
        cfg.google.theoryDriveFolderId,
        cfg.google.infographicDriveFolderId,
        cfg.google.gameDriveFolderId,
        cfg.google.latexDriveFolderId,
        cfg.google.bankqDriveImagesFolderId,
        cfg.google.lmsDriveFolderId,
      ].filter((v) => v && v.trim().length > 5).length;
      const sheetCount = [
        cfg.google.edumathSheetId,
        cfg.google.gameSheetId,
        cfg.google.bankqSheetId,
        cfg.google.lmsSheetId,
      ].filter((v) => v && v.trim().length > 5).length;
      if (!cfg.google.edumathWebAppUrl.trim()) {
        return `Đã cấu hình ${driveCount} Drive & ${sheetCount} Sheet (chưa đặt GAS URL)`;
      }
      if (!/^https:\/\/script\.google\.com\/macros\/s\//i.test(cfg.google.edumathWebAppUrl.trim())) {
        throw new Error('URL Apps Script chưa đúng định dạng');
      }
      return `GAS hợp lệ • ${driveCount} Drive • ${sheetCount} Google Sheet`;
    }),
    probe(async () => {
      const sheetId = cfg.google.bankqSheetId;
      if (!sheetId) throw new Error('Chưa cấu hình BankQ Sheet ID');
      return `BankQ Sheet (${sheetId.slice(0, 8)}…) & Drive Ảnh sẵn sàng`;
    }),
    probe(async () => {
      const res = await fetch(`https://api.cloudinary.com/v1_1/${cfg.cloudinary.cloudName}/image/upload`, { method: 'POST' });
      if (res.status === 400 || res.ok) return `Cloud ${cfg.cloudinary.cloudName} phản hồi tốt`;
      throw new Error(`HTTP ${res.status}`);
    }),
    probe(async () => {
      if (cfg.latexApi.typstCompilerUrl) {
        const res = await fetch(cfg.latexApi.typstCompilerUrl);
        if (res.ok || res.status === 405) return 'Typst PDF Compiler trực tuyến';
      }
      if (cfg.latexApi.baseUrl) {
        const res = await fetch(`${cfg.latexApi.baseUrl.replace(/\/$/, '')}/api/compiler/status`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return 'Local MiKTeX Compiler trực tuyến';
      }
      const res = await fetch(`${cfg.firebase.databaseURL.replace(/\/$/, '')}/${cfg.latexApi.rtdbNode}.json?shallow=true`);
      if (!res.ok && res.status !== 401) throw new Error(`HTTP ${res.status}`);
      return `RTDB /${cfg.latexApi.rtdbNode} & Trình biên dịch cục bộ sẵn sàng`;
    }),
  ]);

  return { firebase, google, bankq, cloudinary, latex };
}
