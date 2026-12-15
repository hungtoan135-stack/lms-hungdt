/**
 * =========================================================================
 * UNIFIED SSO AUTH & RBAC STORE — TBS UNIFIED v5.0
 * =========================================================================
 * Single Sign-On across index.html & ALL 6 Sub-Apps via same-origin
 * localStorage + BroadcastChannel('tbs-unified-bus-v5'):
 *  - Dual SuperAdmin: `hungtoan135@gmail.com` AND `tailieutoantbs@gmail.com`
 *  - Authorized Teacher login via Portal Teacher Email + Access Code (synced with index.html)
 *  - Teacher Google OAuth (checks AuthorizedTeachers allowlist) & PIN (SHA-256 only; NO plaintext backdoor!)
 *  - Student Verified Account & Quick Guest login
 * =========================================================================
 */

import { create } from 'zustand';
import type { StudentRecord, UserRole } from '@core/types';
import { isSuperAdminEmail, sha256Hex, verifyStorageAdminLogin } from '@core/storage-config';
import { loadPortalState, publishBusEvent, subscribeBusEvents } from '@core/sync-bus';

export interface AuthSession {
  role: UserRole;
  displayName: string;
  email?: string;
  department?: string;
  student?: StudentRecord;
  verified?: boolean;
  loggedInAt: string;
}

export const SESSION_KEY = 'tbs_unified_session_v5';
const LEGACY_SESSION_KEY = 'edumath_tbs_v4_session';
const CUSTOM_PIN_KEY = 'tbs_custom_teacher_pin_hash';

// SHA-256 hashes only (removed hardcoded plaintext phone backdoor!)
const DEFAULT_PIN_HASHES = [
  '8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92', // 123456
  '3b612c75a7b5048a435fb6ec81e52ff92d6d795a8b5a9c17070f6a63c97a53b2', // 666888
];

export function isTeacherOrAbove(role?: UserRole | null): boolean {
  return role === 'teacher' || role === 'lead' || role === 'superadmin';
}

interface AuthState {
  session: AuthSession | null;
  loginAsSuperAdmin: (email: string, password: string) => Promise<boolean>;
  loginAsPortalTeacher: (email: string, accessCode: string) => { ok: boolean; error?: string };
  loginAsTeacherPin: (pin: string) => Promise<boolean>;
  loginAsGoogleTeacher: (email: string, displayName: string, allowedEmails?: string[]) => { ok: boolean; error?: string };
  loginAsStudent: (student: StudentRecord, verified?: boolean) => void;
  updateStudentProfile: (patch: Partial<StudentRecord>) => void;
  changeTeacherPin: (newPin: string) => Promise<void>;
  refreshFromStorage: () => void;
  logout: () => void;
}

function loadSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY) || localStorage.getItem(LEGACY_SESSION_KEY);
    return raw ? (JSON.parse(raw) as AuthSession) : null;
  } catch {
    return null;
  }
}

function persistSession(session: AuthSession | null) {
  try {
    if (session) {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } else {
      localStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(LEGACY_SESSION_KEY);
    }
    publishBusEvent({ type: 'SESSION_CHANGED', at: Date.now() });
  } catch {}
}

export const useAuthStore = create<AuthState>((set) => ({
  session: loadSession(),

  loginAsSuperAdmin: async (email: string, password: string) => {
    const cleanEmail = email.trim().toLowerCase();
    const ok = await verifyStorageAdminLogin(cleanEmail, password);
    if (!ok) return false;
    const session: AuthSession = {
      role: 'superadmin',
      displayName: cleanEmail === 'hungtoan135@gmail.com' ? 'ThS. Đặng Thanh Hùng' : 'Admin Tổ Toán TBS',
      email: cleanEmail,
      department: 'Quản trị viên hệ thống',
      verified: true,
      loggedInAt: new Date().toISOString(),
    };
    persistSession(session);
    set({ session });
    return true;
  },

  loginAsPortalTeacher: (email: string, accessCode: string) => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanCode = accessCode.trim();
    const portal = loadPortalState();
    const found = portal.teachers.find((t) => t.email.trim().toLowerCase() === cleanEmail);
    if (!found) {
      return { ok: false, error: 'Email này chưa được Admin cấp quyền giáo viên trong hệ thống.' };
    }
    if (!found.active) {
      return { ok: false, error: 'Tài khoản giáo viên này hiện đang bị tạm khóa. Vui lòng liên hệ Admin.' };
    }
    if (found.accessCode !== cleanCode) {
      return { ok: false, error: 'Mã truy cập giáo viên chưa chính xác.' };
    }
    const session: AuthSession = {
      role: found.role === 'lead' ? 'lead' : 'teacher',
      displayName: found.name,
      email: found.email,
      department: found.department,
      verified: true,
      loggedInAt: new Date().toISOString(),
    };
    persistSession(session);
    set({ session });
    return { ok: true };
  },

  loginAsTeacherPin: async (pin: string) => {
    const clean = pin.trim();
    if (!clean) return false;
    const h = await sha256Hex(clean);
    const customHash = localStorage.getItem(CUSTOM_PIN_KEY);
    const ok = (customHash && h === customHash) || (!customHash && DEFAULT_PIN_HASHES.includes(h));
    if (!ok) return false;
    const session: AuthSession = {
      role: 'teacher',
      displayName: 'Giáo viên Toán TBS',
      department: 'Tổ Toán – Tin',
      loggedInAt: new Date().toISOString(),
    };
    persistSession(session);
    set({ session });
    return true;
  },

  loginAsGoogleTeacher: (email: string, displayName: string, allowedEmails?: string[]) => {
    const clean = email.trim().toLowerCase();
    if (isSuperAdminEmail(clean)) {
      const session: AuthSession = {
        role: 'superadmin',
        displayName: displayName || (clean === 'hungtoan135@gmail.com' ? 'ThS. Đặng Thanh Hùng' : 'Admin TBS'),
        email: clean,
        department: 'Quản trị viên hệ thống',
        verified: true,
        loggedInAt: new Date().toISOString(),
      };
      persistSession(session);
      set({ session });
      return { ok: true };
    }

    // Check against portal teacher list AND Firestore AuthorizedTeachers allowlist
    const portal = loadPortalState();
    const portalTeacher = portal.teachers.find((t) => t.email.trim().toLowerCase() === clean && t.active);
    const inCloudList = Array.isArray(allowedEmails) && allowedEmails.some((e) => e.trim().toLowerCase() === clean);

    if (!portalTeacher && !inCloudList) {
      return {
        ok: false,
        error: `Email ${clean} chưa có trong danh sách Giáo viên được phân quyền. Liên hệ Admin để cấp quyền.`,
      };
    }

    const session: AuthSession = {
      role: portalTeacher?.role === 'lead' ? 'lead' : 'teacher',
      displayName: portalTeacher?.name || displayName || clean,
      email: clean,
      department: portalTeacher?.department || 'Tổ Toán – Tin',
      verified: true,
      loggedInAt: new Date().toISOString(),
    };
    persistSession(session);
    set({ session });
    return { ok: true };
  },

  loginAsStudent: (student: StudentRecord, verified = false) => {
    const session: AuthSession = {
      role: 'student',
      displayName: student.name,
      student,
      verified,
      loggedInAt: new Date().toISOString(),
    };
    persistSession(session);
    set({ session });
  },

  updateStudentProfile: (patch: Partial<StudentRecord>) => {
    set((state) => {
      if (!state.session || state.session.role !== 'student' || !state.session.student) return state;
      const updatedStudent: StudentRecord = { ...state.session.student, ...patch };
      const nextSession: AuthSession = {
        ...state.session,
        displayName: updatedStudent.name,
        student: updatedStudent,
      };
      persistSession(nextSession);
      return { session: nextSession };
    });
  },

  changeTeacherPin: async (newPin: string) => {
    if (newPin.trim().length < 4) throw new Error('Mã PIN mới cần tối thiểu 4 ký tự.');
    const h = await sha256Hex(newPin.trim());
    localStorage.setItem(CUSTOM_PIN_KEY, h);
  },

  refreshFromStorage: () => {
    set({ session: loadSession() });
  },

  logout: () => {
    persistSession(null);
    set({ session: null });
  },
}));

// Keep SSO in sync live across index.html and all 6 sub-apps!
if (typeof window !== 'undefined') {
  subscribeBusEvents((evt) => {
    if (evt.type === 'SESSION_CHANGED') {
      useAuthStore.getState().refreshFromStorage();
    }
  });
  window.addEventListener('storage', (e) => {
    if (e.key === SESSION_KEY) {
      useAuthStore.getState().refreshFromStorage();
    }
  });
}
