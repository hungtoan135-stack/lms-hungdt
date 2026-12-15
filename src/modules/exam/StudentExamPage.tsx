import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Clock,
  Flame,
  ShieldAlert,
  Sparkles,
  Lightbulb,
  BookOpen,
  PenTool,
  CheckCircle2,
  XCircle,
  Printer,
  Download,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Send,
  Snowflake,
  Split,
  Award,
  Eye,
  FolderOpen,
  Search,
  Lock,
  CalendarClock,
  Save,
  Image as ImageIcon,
  X,
  AlertTriangle,
  Zap,
  ListChecks,
  ShieldCheck,
  UserCheck,
  LogOut,
  KeyRound,
  Camera,
  GraduationCap,
  Trash2,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { MathContent, QuestionImageView } from '@/components/MathContent';
import { InteractivePlotView, InteractiveSolidView } from '@/components/InteractiveFigure';
import { PrintScorecardModal } from './PrintScorecardModal';
import { TBSDAL } from '@core/firebase-dal';
import { audioEngine } from '@core/audio-engine';
import { computeExamMaxScore, getScoreRank, gradeExamSubmission, numberToVietnameseScore, resolveCorrectOptionIndex } from '@core/grading-engine';
import { compressEssayPhotoFile, decodeExamFromHashLink } from '@core/exam-offline-codec';
import { recordExamAttemptToLmsBridge } from '@core/exam-lms-bridge';
import { idb } from '@core/idb-store';
import { navigateToSubApp, readExamHandoff } from '@core/sync-bus';
import { optimizeMediaUrl, stripOptionPrefix } from '@math/math-renderer';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { useAuthStore } from '@/stores/auth-store';
import type { EssaySubmissionItem, InfographicItem, SubmissionRecord, TBSExamPackage, TBSQuestion } from '@core/types';

type Phase = 'setup' | 'playing' | 'submitted';
type ReviewMode = 'integrated' | 'split' | 'student' | 'official';

interface ExamDraftPayload {
  examKey: string;
  examTitle: string;
  studentId: string;
  studentName: string;
  studentClass: string;
  examMode: 'practice' | 'exam';
  choices: Record<string, unknown>;
  remainingSec: number;
  startedAt: string;
  activeRound: 1 | 2 | 3 | 4;
  qIdx: number;
  violations: number;
  savedAt: number;
}

function getDraftStorageKey(examCode: string | undefined, studentId: string): string {
  const code = (examCode || 'LOCAL_SAMPLE').trim().toUpperCase();
  const sid = (studentId || 'GUEST').trim().toUpperCase();
  return `tbs_exam_draft_${code}_${sid}`;
}

function readExamDraft(examCode: string | undefined, studentId: string): ExamDraftPayload | null {
  try {
    const raw = localStorage.getItem(getDraftStorageKey(examCode, studentId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ExamDraftPayload;
    if (!parsed || typeof parsed !== 'object' || !parsed.savedAt) return null;
    // Expire drafts older than 24h
    if (Date.now() - parsed.savedAt > 24 * 60 * 60 * 1000) {
      localStorage.removeItem(getDraftStorageKey(examCode, studentId));
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function clearExamDraft(examCode: string | undefined, studentId: string): void {
  try {
    localStorage.removeItem(getDraftStorageKey(examCode, studentId));
  } catch {}
}

function extractUserOptionIndex(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (raw && typeof raw === 'object' && typeof (raw as { userIndex?: unknown }).userIndex === 'number') {
    return (raw as { userIndex: number }).userIndex;
  }
  return null;
}

function extractShortAnswerText(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  if (typeof raw === 'string' || typeof raw === 'number') return String(raw);
  if (typeof raw === 'object' && 'userVal' in (raw as Record<string, unknown>)) {
    return String((raw as { userVal?: unknown }).userVal ?? '');
  }
  return '';
}

const MATH_KEYPAD = [
  { label: '−', insert: '-' },
  { label: ',', insert: ',' },
  { label: 'a/b', insert: '/' },
  { label: '√', insert: '\\sqrt{}' },
  { label: 'π', insert: '\\pi' },
  { label: 'x²', insert: '^2' },
];

export const StudentExamPage: React.FC = () => {
  const [urlCode, setUrlCode] = useState<string>(() => {
    try {
      return new URLSearchParams(window.location.search).get('code')?.trim().toUpperCase() || '';
    } catch {
      return '';
    }
  });

  const { activeExam, setActiveExam, setWhiteboardOverlayOpen, toast } = useWorkspaceStore();
  const { session, loginAsStudent, logout } = useAuthStore();
  const isVerifiedStudent = Boolean(session?.role === 'student' && session.verified && session.student);

  const [exam, setExam] = useState<TBSExamPackage>(activeExam);
  const [loadingExam, setLoadingExam] = useState(Boolean(urlCode));
  const [phase, setPhase] = useState<Phase>('setup');
  const [catalogList, setCatalogList] = useState<
    Array<{ code: string; name: string; folder: string; grade?: string }>
  >([]);
  const [codeInput, setCodeInput] = useState(urlCode);

  // Student info & access gate
  const [entryMode, setEntryMode] = useState<'account' | 'guest'>(() =>
    activeExam.meta.requireAccount || isVerifiedStudent ? 'account' : 'guest'
  );
  const [stuId, setStuId] = useState(() => {
    if (session?.student?.id) return session.student.id;
    try {
      const qSbd = new URLSearchParams(window.location.search).get('sbd')?.trim().toUpperCase();
      if (qSbd) return qSbd;
    } catch {}
    return 'HS12A101';
  });
  const [stuName, setStuName] = useState(session?.student?.name || 'Nguyễn Văn An');
  const [stuClass, setStuClass] = useState(() => {
    if (session?.student?.cls) return session.student.cls;
    try {
      const qCls = new URLSearchParams(window.location.search).get('cls')?.trim().toUpperCase();
      if (qCls) return qCls;
    } catch {}
    return '12A1';
  });
  const [accId, setAccId] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get('sbd')?.trim().toUpperCase() || '';
    } catch {
      return '';
    }
  });
  const [accPass, setAccPass] = useState('');
  const [accBusy, setAccBusy] = useState(false);
  const [accError, setAccError] = useState('');
  const [examModeOverride, setExamModeOverride] = useState<'practice' | 'exam'>(activeExam.meta.examMode || 'practice');
  const [passwordInput, setPasswordInput] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [savedDraft, setSavedDraft] = useState<ExamDraftPayload | null>(null);
  const [lastDraftSavedAt, setLastDraftSavedAt] = useState<number | null>(null);

  // Gameplay state (4 parts including Part IV Essay)
  const [activeRound, setActiveRound] = useState<1 | 2 | 3 | 4>(1);
  const [qIdx, setQIdx] = useState(0);
  const [qFontScale, setQFontScale] = useState<0.86 | 1 | 1.18 | 1.38>(() => {
    const saved = Number(localStorage.getItem('tbs_exam_q_scale') || '1');
    if (saved === 0.86 || saved === 1 || saved === 1.18 || saved === 1.38) return saved;
    if (saved >= 1.2) return 1.38;
    if (saved > 1.05) return 1.18;
    return 1;
  });
  const [choices, setChoices] = useState<Record<string, unknown>>({});
  const [essayMap, setEssayMap] = useState<Record<string, EssaySubmissionItem>>({});
  const [lmsBridgeStats, setLmsBridgeStats] = useState<{ wrongLogged: number; skillsUpdated: string[] } | null>(null);
  const [remainingSec, setRemainingSec] = useState(90 * 60);
  const [freezeSec, setFreezeSec] = useState(0);
  const [usedFreeze, setUsedFreeze] = useState(false);
  const [used5050, setUsed5050] = useState(false);
  const [eliminatedMap, setEliminatedMap] = useState<Record<string, number[]>>({});
  const [revealedHints, setRevealedHints] = useState<Record<string, number>>({});
  const [streak, setStreak] = useState(0);
  const [violations, setViolations] = useState(0);
  const [sessionConflict, setSessionConflict] = useState(false);
  const [startedAt, setStartedAt] = useState<string>('');
  const [submission, setSubmission] = useState<SubmissionRecord | null>(null);

  // Modals & review
  const [theoryOpen, setTheoryOpen] = useState(false);
  const [theoryModalTab, setTheoryModalTab] = useState<'theory' | 'infographics'>('theory');
  const [gradeInfographics, setGradeInfographics] = useState<InfographicItem[]>([]);
  const [zoomInfoImg, setZoomInfoImg] = useState<InfographicItem | null>(null);
  const [printOpen, setPrintOpen] = useState(false);
  const [reviewMode, setReviewMode] = useState<ReviewMode>('integrated');

  const lastViolationTs = useRef(0);
  const submittedRef = useRef(false);

  // Sync student form fields automatically when a student logs in from navbar or inline
  useEffect(() => {
    if (session?.role === 'student' && session.student) {
      setStuId(session.student.id);
      setStuName(session.student.name);
      setStuClass(session.student.cls);
      if (session.verified) {
        setEntryMode('account');
      }
    }
  }, [session?.role, session?.verified, session?.student?.id, session?.student?.name, session?.student?.cls]);

  // Enforce account login tab whenever the loaded exam requires student accounts
  useEffect(() => {
    if (exam.meta.requireAccount) {
      setEntryMode('account');
    }
  }, [exam.meta.requireAccount]);

  const handleInlineStudentLogin = async () => {
    if (!accId.trim() || !accPass.trim()) {
      setAccError('Vui lòng nhập đầy đủ Mã học sinh và Mật khẩu.');
      return;
    }
    setAccBusy(true);
    setAccError('');
    try {
      const stu = await TBSDAL.authenticateStudent(accId, accPass);
      if (stu) {
        loginAsStudent(stu, true);
        audioEngine.play('correct');
        setAccPass('');
        toast(
          stu.mustChangePassword
            ? `Xin chào ${stu.name}! Vui lòng đổi mật khẩu tạm trước khi vào thi.`
            : `Đã xác thực học sinh ${stu.name} (${stu.cls})!`,
          stu.mustChangePassword ? 'warning' : 'success'
        );
      } else {
        audioEngine.play('wrong');
        setAccError('Mã học sinh hoặc mật khẩu không chính xác. Vui lòng kiểm tra lại!');
      }
    } catch (err) {
      audioEngine.play('wrong');
      setAccError(err instanceof Error ? err.message : 'Không thể xác thực tài khoản học sinh.');
    } finally {
      setAccBusy(false);
    }
  };

  // Load available exam catalog for quick switching inside Exam Room
  useEffect(() => {
    TBSDAL.listExamCatalog()
      .then((list) => setCatalogList(list))
      .catch(() => {});
  }, []);

  // Detect any resumable local draft for current exam + studentId on Setup phase
  useEffect(() => {
    if (phase !== 'setup') return;
    setSavedDraft(readExamDraft(exam.meta.code, stuId));
  }, [phase, exam.meta.code, stuId]);

  // Auto-save exam draft while playing to survive accidental F5 / reload
  useEffect(() => {
    if (phase !== 'playing' || submittedRef.current) return;
    const payload: ExamDraftPayload = {
      examKey: exam.meta.code || 'LOCAL_SAMPLE',
      examTitle: exam.meta.title,
      studentId: stuId.trim().toUpperCase(),
      studentName: stuName,
      studentClass: stuClass,
      examMode: examModeOverride,
      choices,
      remainingSec,
      startedAt,
      activeRound,
      qIdx,
      violations,
      savedAt: Date.now(),
    };
    try {
      localStorage.setItem(getDraftStorageKey(exam.meta.code, stuId), JSON.stringify(payload));
      setLastDraftSavedAt(payload.savedAt);
    } catch {}
  }, [phase, exam.meta.code, exam.meta.title, stuId, stuName, stuClass, examModeOverride, choices, activeRound, qIdx, violations, startedAt]);

  // Periodically snapshot remainingSec every 10s while playing
  useEffect(() => {
    if (phase !== 'playing' || submittedRef.current) return;
    const id = window.setInterval(() => {
      try {
        const key = getDraftStorageKey(exam.meta.code, stuId);
        const existing = localStorage.getItem(key);
        if (existing) {
          const parsed = JSON.parse(existing) as ExamDraftPayload;
          parsed.remainingSec = remainingSec;
          parsed.savedAt = Date.now();
          localStorage.setItem(key, JSON.stringify(parsed));
          setLastDraftSavedAt(parsed.savedAt);
        }
      } catch {}
    }, 10000);
    return () => window.clearInterval(id);
  }, [phase, exam.meta.code, stuId, remainingSec]);

  // Load infographics when opening the Theory & Infographic modal
  useEffect(() => {
    if (!theoryOpen || gradeInfographics.length > 0) return;
    TBSDAL.listInfographics()
      .then((list) => setGradeInfographics(list))
      .catch(() => {});
  }, [theoryOpen, gradeInfographics.length]);

  // Sync browser tab title with the selected exam title
  useEffect(() => {
    const prevTitle = document.title;
    if (exam.meta.title) {
      document.title = `${exam.meta.title} — Phòng Thi EDUMATH TBS`;
    }
    return () => {
      document.title = prevTitle;
    };
  }, [exam.meta.title]);

  // Sync with activeExam when no ?code= query parameter is specified
  useEffect(() => {
    if (!urlCode) {
      setExam(activeExam);
      setExamModeOverride(activeExam.meta.examMode);
      setLoadingExam(false);
    }
  }, [urlCode, activeExam]);

  // Load exam from Firestore when ?code=... is present (and sync into activeExam store)
  useEffect(() => {
    setCodeInput(urlCode);
    if (!urlCode) return;
    let cancelled = false;
    setLoadingExam(true);
    setPhase('setup');
    TBSDAL.getExam(urlCode)
      .then((found) => {
        if (cancelled) return;
        if (found) {
          setExam(found);
          setActiveExam(found);
          setExamModeOverride(found.meta.examMode);
        } else {
          toast(`Không tìm thấy mã đề ${urlCode} trên Cloud — sử dụng Đề mẫu hiện tại.`, 'warning');
          setExam(activeExam);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingExam(false);
      });
    return () => {
      cancelled = true;
    };
  }, [urlCode, setActiveExam, toast]);

  // Support zero-server #examz= / #exam= Gzip URL hash AND ?from=handoff from BankQ Studio!
  useEffect(() => {
    const hash = window.location.hash || '';
    if (hash.startsWith('#examz=') || hash.startsWith('#exam=')) {
      decodeExamFromHashLink(hash).then((payload) => {
        if (payload?.exam) {
          setExam(payload.exam);
          setActiveExam(payload.exam);
          setExamModeOverride(payload.exam.meta.examMode || 'exam');
          toast(`📦 Đã giải mã đề thi từ liên kết nén (${payload.exam.meta.title})!`, 'success');
        }
      });
      return;
    }
    const params = new URLSearchParams(window.location.search);
    if (params.get('from') === 'handoff') {
      const h = readExamHandoff();
      if (h?.exam) {
        setExam(h.exam);
        setActiveExam(h.exam);
        setExamModeOverride(h.exam.meta.examMode || 'practice');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLoadExamCode = (targetCode: string) => {
    const clean = targetCode.trim().toUpperCase();
    setUrlCode(clean);
    try {
      const url = new URL(window.location.href);
      if (clean) url.searchParams.set('code', clean);
      else url.searchParams.delete('code');
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore
    }
  };

  const currentList: TBSQuestion[] = useMemo(() => {
    if (activeRound === 1) return exam.round1 || [];
    if (activeRound === 2) return exam.round2 || [];
    if (activeRound === 4) return exam.round4 || [];
    return exam.round3 || [];
  }, [exam, activeRound]);

  const currentQ = currentList[qIdx];

  const handleSubmit = useCallback(
    async (autoReason?: string) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      const gradeMatch = stuClass.match(/^(1[0-2]|[6-9])/);
      const studentGrade = gradeMatch ? gradeMatch[1] : exam.meta.grade || '12';
      const normalizedSid = stuId.trim().toUpperCase();
      const examCodeNorm = (exam.meta.code || 'LOCAL').toUpperCase();

      // Compute real attempt count from IndexedDB history (fixes hardcoded attempt: 1)
      let attemptNum = 1;
      try {
        const prevSubs = await idb.submissions.where('studentId').equals(normalizedSid).toArray();
        attemptNum = prevSubs.filter((s) => s.examCode.toUpperCase() === examCodeNorm).length + 1;
      } catch {
        attemptNum = 1;
      }

      const essayItems = (exam.round4 || []).map((q) => {
        const cur = essayMap[q.id];
        return {
          questionId: q.id,
          text: cur?.text || '',
          photos: cur?.photos || [],
          maxScore: q.maxScore ?? q.points ?? 1,
        } satisfies EssaySubmissionItem;
      });

      const rec = await TBSDAL.submitExam({
        exam: { ...exam, meta: { ...exam.meta, examMode: examModeOverride } },
        studentId: normalizedSid,
        studentName: stuName.trim() || normalizedSid,
        studentClass: stuClass.trim() || '12A1',
        grade: studentGrade,
        userChoices: choices,
        essayItems: essayItems.length ? essayItems : undefined,
        startedAt,
        attempt: attemptNum,
        violations,
        verifiedAccount: isVerifiedStudent,
      });

      // Closed-Loop Sync to LMS S01-S16 Mastery & Error Notebook!
      const gradedLocal = gradeExamSubmission({
        answerKey: exam,
        userChoices: choices,
        essayItems,
      });
      const bridgeRes = await recordExamAttemptToLmsBridge({
        studentId: normalizedSid,
        exam,
        userChoices: choices,
        graded: gradedLocal,
      });
      setLmsBridgeStats(bridgeRes);

      setSubmission(rec);
      setPhase('submitted');
      clearExamDraft(exam.meta.code, stuId);
      setSavedDraft(null);
      audioEngine.play(rec.score >= 8 ? 'win' : 'success');
      if (rec.score >= 8) {
        confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 } });
      }
      toast(
        autoReason
          ? `${autoReason} — Đã tự động nộp bài (Lần ${attemptNum} • ${rec.score.toFixed(2)}đ)`
          : `Nộp bài thành công (Lần ${attemptNum})! Điểm số: ${rec.score.toFixed(2)}/10`,
        autoReason ? 'warning' : 'success'
      );
    },
    [choices, essayMap, exam, examModeOverride, isVerifiedStudent, startedAt, stuClass, stuId, stuName, toast, violations]
  );

  // Timer tick (respects 60s Freeze power-up in practice mode)
  useEffect(() => {
    if (phase !== 'playing') return;
    const id = window.setInterval(() => {
      if (freezeSec > 0) {
        setFreezeSec((f) => Math.max(0, f - 1));
        return;
      }
      setRemainingSec((s) => {
        if (s <= 1) {
          handleSubmit('Hết thời gian làm bài');
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, freezeSec, handleSubmit]);

  // Anti-cheat & beforeunload guard ONLY while playing (FIXES v3 broken #result-modal beforeunload bug!)
  useEffect(() => {
    if (phase !== 'playing') return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!submittedRef.current) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);

    if (examModeOverride !== 'exam') {
      return () => window.removeEventListener('beforeunload', onBeforeUnload);
    }

    const recordViolation = (reason: string) => {
      const now = Date.now();
      if (now - lastViolationTs.current < 1500) return;
      lastViolationTs.current = now;
      setViolations((prev) => {
        const next = prev + 1;
        audioEngine.play('wrong');
        toast(`Cảnh báo quy chế (${next}/3): ${reason}`, 'error');
        if (next >= 3) {
          handleSubmit('Vi phạm quy chế thi 3 lần');
        }
        return next;
      });
    };

    const onVis = () => {
      if (document.hidden) recordViolation('Rời khỏi thẻ trình duyệt làm bài');
    };
    const onBlur = () => recordViolation('Chuyển sang cửa sổ khác');
    const onCtx = (e: MouseEvent) => e.preventDefault();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'F12' || (e.ctrlKey && e.shiftKey && ['I', 'J', 'C'].includes(e.key.toUpperCase()))) {
        e.preventDefault();
        recordViolation('Mở công cụ nhà phát triển');
      }
    };

    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('blur', onBlur);
    document.addEventListener('contextmenu', onCtx);
    window.addEventListener('keydown', onKey);

    // Single-device realtime session lock
    const token = `tok_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const unsub = TBSDAL.watchExamSession(exam.meta.code || 'LOCAL', stuId, token, () => setSessionConflict(true));

    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('contextmenu', onCtx);
      window.removeEventListener('keydown', onKey);
      unsub();
    };
  }, [phase, examModeOverride, exam.meta.code, stuId, toast, handleSubmit]);

  // Evaluate exam schedule window (openTime / closeTime)
  const scheduleGate = useMemo(() => {
    const now = Date.now();
    const openMs = exam.meta.openTime ? Date.parse(exam.meta.openTime) : NaN;
    const closeMs = exam.meta.closeTime ? Date.parse(exam.meta.closeTime) : NaN;
    if (Number.isFinite(openMs) && now < openMs) {
      return {
        blocked: true,
        kind: 'early' as const,
        message: `Phòng thi sẽ mở lúc ${new Date(openMs).toLocaleString('vi-VN')}. Vui lòng quay lại đúng giờ quy định.`,
      };
    }
    if (Number.isFinite(closeMs) && now > closeMs) {
      return {
        blocked: true,
        kind: 'closed' as const,
        message: `Phòng thi đã đóng lúc ${new Date(closeMs).toLocaleString('vi-VN')}. Liên hệ Giáo viên nếu cần mở gia hạn.`,
      };
    }
    return { blocked: false, kind: 'open' as const, message: '' };
  }, [exam.meta.openTime, exam.meta.closeTime]);

  const resumeSavedDraft = () => {
    if (!savedDraft) return;
    if (scheduleGate.blocked) {
      toast(scheduleGate.message, 'warning');
      return;
    }
    const gradeMatch = (savedDraft.studentClass || stuClass).match(/^(1[0-2]|[6-9])/);
    if (!isVerifiedStudent) {
      loginAsStudent(
        {
          id: savedDraft.studentId || stuId.trim().toUpperCase(),
          name: savedDraft.studentName || stuName,
          cls: savedDraft.studentClass || stuClass,
          grade: gradeMatch ? gradeMatch[1] : exam.meta.grade || '12',
        },
        false
      );
    }
    submittedRef.current = false;
    setChoices(savedDraft.choices || {});
    setRemainingSec(Math.max(30, savedDraft.remainingSec || (exam.meta.timeLimit || 90) * 60));
    setStartedAt(savedDraft.startedAt || new Date().toISOString());
    setActiveRound(savedDraft.activeRound || 1);
    setQIdx(savedDraft.qIdx || 0);
    setViolations(savedDraft.violations || 0);
    setExamModeOverride(savedDraft.examMode || exam.meta.examMode || 'practice');
    setPhase('playing');
    toast('🔄 Đã khôi phục toàn bộ đáp án & thời gian còn lại!', 'success');
  };

  const startExamSession = (e: React.FormEvent) => {
    e.preventDefault();
    if (scheduleGate.blocked) {
      toast(scheduleGate.message, 'error');
      return;
    }
    if ((exam.meta.requireAccount || entryMode === 'account') && !isVerifiedStudent) {
      toast('Vui lòng đăng nhập tài khoản học sinh do Giáo viên cấp trước khi bắt đầu làm bài!', 'error');
      audioEngine.play('wrong');
      return;
    }
    if (isVerifiedStudent && session?.student?.mustChangePassword) {
      toast('Vui lòng đổi mật khẩu tạm trước khi bắt đầu làm bài!', 'warning');
      return;
    }
    if (exam.meta.password && exam.meta.password.trim()) {
      if (passwordInput.trim() !== exam.meta.password.trim()) {
        setPasswordError('Mật khẩu phòng thi không chính xác. Vui lòng kiểm tra lại!');
        audioEngine.play('wrong');
        return;
      }
    }
    setPasswordError('');
    if (!isVerifiedStudent) {
      const gradeMatch = stuClass.match(/^(1[0-2]|[6-9])/);
      loginAsStudent(
        {
          id: stuId.trim().toUpperCase(),
          name: stuName.trim() || stuId,
          cls: stuClass.trim() || '12A1',
          grade: gradeMatch ? gradeMatch[1] : exam.meta.grade || '12',
        },
        false
      );
    }
    clearExamDraft(exam.meta.code, stuId);
    setSavedDraft(null);
    submittedRef.current = false;
    setChoices({});
    setViolations(0);
    setStreak(0);
    setUsed5050(false);
    setUsedFreeze(false);
    setEliminatedMap({});
    setRevealedHints({});
    setRemainingSec((exam.meta.timeLimit || 90) * 60);
    setStartedAt(new Date().toISOString());
    setActiveRound(exam.round1.length > 0 ? 1 : exam.round2.length > 0 ? 2 : 3);
    setQIdx(0);
    setPhase('playing');
    audioEngine.play('go');
  };

  const handleSelectR1 = (q: TBSQuestion, optIdx: number) => {
    const key = `round1_${q.id}`;
    if (examModeOverride === 'practice' && choices[key] !== undefined) return;
    setChoices((prev) => ({ ...prev, [key]: { userIndex: optIdx, optText: q.options?.[optIdx] || '' } }));
    if (examModeOverride === 'practice') {
      const correctIdx = resolveCorrectOptionIndex(q);
      if (optIdx === correctIdx) {
        audioEngine.play('correct');
        setStreak((s) => {
          const next = s + 1;
          if (next >= 3) {
            audioEngine.play('streak');
            confetti({ particleCount: 40, spread: 50, origin: { y: 0.7 } });
          }
          return next;
        });
      } else {
        audioEngine.play('wrong');
        setStreak(0);
      }
    } else {
      audioEngine.play('click');
    }
  };

  const handleSelectR2 = (q: TBSQuestion, stmtIdx: number, val: boolean) => {
    const key = `round2_${q.id}_${stmtIdx}`;
    setChoices((prev) => ({ ...prev, [key]: { userChoice: val } }));
    audioEngine.play('click');
  };

  const handleInputR3 = (q: TBSQuestion, val: string) => {
    setChoices((prev) => ({ ...prev, [`round3_${q.id}`]: { userVal: val } }));
  };

  const usePowerup5050 = () => {
    if (used5050 || !currentQ || currentQ.type !== 'MC') return;
    const correctIdx = resolveCorrectOptionIndex(currentQ);
    const wrongIndices = [0, 1, 2, 3].filter((i) => i !== correctIdx).sort(() => Math.random() - 0.5).slice(0, 2);
    setEliminatedMap((prev) => ({ ...prev, [currentQ.id]: wrongIndices }));
    setUsed5050(true);
    audioEngine.play('powerup');
    toast('Đã kích hoạt Quyền trợ giúp 50:50 — loại bỏ 2 phương án nhiễu!', 'success');
  };

  const usePowerupFreeze = () => {
    if (usedFreeze) return;
    setFreezeSec(60);
    setUsedFreeze(true);
    audioEngine.play('freeze');
    toast('Đã kích hoạt Đóng băng đồng hồ trong 60 giây!', 'info');
  };

  // FIXED v3 bug: working Export Submission JSON!
  const exportSubmissionJSON = () => {
    if (!submission) return;
    const blob = new Blob([JSON.stringify({ submission, examTitle: exam.meta.title }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `BaiLam_${submission.studentId}_${submission.examCode}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast('Đã xuất tệp JSON bài làm thành công!', 'success');
  };

  const answeredCount = useMemo(() => {
    let n = 0;
    exam.round1.forEach((q) => {
      if (choices[`round1_${q.id}`] !== undefined) n++;
    });
    exam.round2.forEach((q) => {
      if ([0, 1, 2, 3].some((j) => choices[`round2_${q.id}_${j}`] !== undefined)) n++;
    });
    exam.round3.forEach((q) => {
      const v = (choices[`round3_${q.id}`] as { userVal?: string } | undefined)?.userVal;
      if (v && v.trim()) n++;
    });
    (exam.round4 || []).forEach((q) => {
      const e = essayMap[q.id];
      if (e && (e.text.trim() || e.photos.length > 0)) n++;
    });
    return n;
  }, [choices, essayMap, exam]);

  const totalQCount = exam.round1.length + exam.round2.length + exam.round3.length + (exam.round4?.length || 0);

  if (loadingExam) {
    return (
      <div className="tbs-glass rounded-2xl p-12 text-center">
        <div className="text-sm font-bold animate-pulse">Đang tải đề thi {urlCode} từ máy chủ Cloud...</div>
      </div>
    );
  }

  // ---------------- PHASE 1: SETUP ----------------
  if (phase === 'setup') {
    const currentCode = exam.meta.code?.toUpperCase() || '';
    return (
      <div className="max-w-2xl mx-auto tbs-glass rounded-3xl p-6 sm:p-8 space-y-6 shadow-xl">
        {/* Quick Exam Picker / Code Switcher */}
        <div className="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-slate-700 dark:text-slate-200">
            <span className="inline-flex items-center gap-1.5">
              <FolderOpen className="w-3.5 h-3.5 text-indigo-600" /> Chọn đề thi từ Kho Cloud hoặc nhập Mã đề
            </span>
            {catalogList.length > 0 && (
              <span className="text-[11px] font-semibold text-slate-500">{catalogList.length} đề sẵn sàng</span>
            )}
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            {catalogList.length > 0 && (
              <select
                value={catalogList.some((c) => c.code.toUpperCase() === currentCode) ? currentCode : ''}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val) handleLoadExamCode(val);
                }}
                className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold truncate outline-none focus:border-indigo-500"
              >
                <option value="">-- Chọn nhanh đề thi ({catalogList.length} đề) --</option>
                {catalogList.map((c) => (
                  <option key={c.code} value={c.code.toUpperCase()}>
                    [{c.code}] {c.name} ({c.folder || 'Chung'})
                  </option>
                ))}
              </select>
            )}
            <div className="flex gap-1.5 sm:w-52 shrink-0">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleLoadExamCode(codeInput);
                    }
                  }}
                  placeholder="Mã đề..."
                  className="w-full pl-8 pr-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono font-bold uppercase outline-none focus:border-indigo-500"
                />
              </div>
              <button
                type="button"
                onClick={() => handleLoadExamCode(codeInput)}
                className="px-3 py-2 rounded-xl text-xs font-extrabold tbs-btn-primary whitespace-nowrap"
              >
                Tải đề
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-900 dark:text-indigo-200">
              <Sparkles className="w-3.5 h-3.5" /> Cấu trúc 3 Phần Chuẩn GDPT 2018
            </span>
            {exam.meta.folder && exam.meta.folder !== 'Chung' && (
              <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {exam.meta.folder}
              </span>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white leading-tight">
            {exam.meta.title}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Mã đề: <strong className="font-mono text-indigo-600 dark:text-indigo-400">{exam.meta.code || 'MẪU-V4'}</strong> • Lớp {exam.meta.grade} • Thời gian: {exam.meta.timeLimit} phút •{' '}
            {exam.round1.length} câu P.I + {exam.round2.length} câu P.II + {exam.round3.length} câu P.III
          </p>
        </div>

        {/* Resume Saved Draft Banner (F5 / Reload Protection) */}
        {savedDraft && !scheduleGate.blocked && (
          <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/50 dark:to-orange-950/40 border-2 border-amber-300 dark:border-amber-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5 text-xs">
              <div className="font-black text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                <Save className="w-4 h-4 text-amber-600" /> Phát hiện bài làm đang dở (tự động lưu chống F5)
              </div>
              <div className="text-amber-800/90 dark:text-amber-300">
                Đã chọn <strong>{Object.keys(savedDraft.choices || {}).length}</strong> mục • Còn{' '}
                <strong>
                  {Math.floor((savedDraft.remainingSec || 0) / 60)}:{String((savedDraft.remainingSec || 0) % 60).padStart(2, '0')}
                </strong>{' '}
                • Lưu lúc {new Date(savedDraft.savedAt).toLocaleTimeString('vi-VN')}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={resumeSavedDraft}
                className="px-3.5 py-2 rounded-xl text-xs font-extrabold tbs-btn-primary"
              >
                Tiếp tục làm bài →
              </button>
              <button
                type="button"
                onClick={() => {
                  clearExamDraft(exam.meta.code, stuId);
                  setSavedDraft(null);
                  toast('Đã xóa bản nháp cũ.', 'info');
                }}
                className="px-2.5 py-2 rounded-xl text-xs font-bold border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/50"
              >
                Làm mới
              </button>
            </div>
          </div>
        )}

        {/* Schedule Window Gate Banner (openTime / closeTime) */}
        {scheduleGate.blocked && (
          <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border-2 border-rose-300 dark:border-rose-800 flex items-start gap-3 text-xs text-rose-800 dark:text-rose-200">
            <CalendarClock className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-black uppercase">
                {scheduleGate.kind === 'early' ? 'Chưa tới giờ mở phòng thi' : 'Phòng thi đã đóng'}
              </div>
              <div className="mt-0.5 font-medium">{scheduleGate.message}</div>
            </div>
          </div>
        )}

        <form onSubmit={startExamSession} className="space-y-4">
          {/* Entry Mode Switcher: Verified Teacher-Issued Account vs Free Guest Entry */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setEntryMode('account')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                    entryMode === 'account'
                      ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-300 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" /> Tài khoản GV cấp
                </button>
                {!exam.meta.requireAccount && (
                  <button
                    type="button"
                    disabled={isVerifiedStudent}
                    onClick={() => setEntryMode('guest')}
                    title={isVerifiedStudent ? 'Hãy đăng xuất tài khoản nếu muốn nhập tự do' : 'Nhập nhanh thông tin tự do'}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold transition disabled:opacity-45 disabled:cursor-not-allowed ${
                      entryMode === 'guest'
                        ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-300 shadow-sm'
                        : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    <UserCheck className="w-3.5 h-3.5" /> Tự nhập (Tự do)
                  </button>
                )}
              </div>
              {exam.meta.requireAccount && (
                <span className="inline-flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                  <Lock className="w-3 h-3" /> Đề bắt buộc tài khoản HS
                </span>
              )}
            </div>

            {isVerifiedStudent && session?.student ? (
              <div className="p-4 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/35 border border-emerald-300 dark:border-emerald-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
                    <ShieldCheck className="w-4 h-4" /> Đã xác thực tài khoản học sinh (Khóa thông tin chống thi hộ)
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      setAccId('');
                      setAccPass('');
                      setAccError('');
                      toast('Đã đăng xuất tài khoản học sinh.', 'info');
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <LogOut className="w-3 h-3" /> Đăng xuất / Đổi HS
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">Số báo danh / Mã HS</label>
                    <input value={stuId} readOnly className="w-full px-3 py-2 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-white/80 dark:bg-slate-900/80 text-sm font-mono font-extrabold text-slate-800 dark:text-slate-100 cursor-not-allowed" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">Họ và tên</label>
                    <input value={stuName} readOnly className="w-full px-3 py-2 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-white/80 dark:bg-slate-900/80 text-sm font-bold text-slate-800 dark:text-slate-100 cursor-not-allowed" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">Lớp</label>
                    <input value={stuClass} readOnly className="w-full px-3 py-2 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-white/80 dark:bg-slate-900/80 text-sm font-bold text-slate-800 dark:text-slate-100 cursor-not-allowed" />
                  </div>
                </div>
              </div>
            ) : entryMode === 'account' ? (
              <div className="p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/35 border border-indigo-200 dark:border-indigo-800 space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-indigo-800 dark:text-indigo-200">
                  <KeyRound className="w-4 h-4" /> Đăng nhập bằng tài khoản do Giáo viên cấp
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    value={accId}
                    onChange={(e) => {
                      setAccId(e.target.value.toUpperCase());
                      setAccError('');
                    }}
                    placeholder="Mã HS (VD: HS12A101)"
                    className="px-3 py-2 rounded-xl border border-indigo-200 dark:border-indigo-700 bg-white dark:bg-slate-900 text-sm font-mono font-bold uppercase"
                  />
                  <input
                    type="password"
                    value={accPass}
                    onChange={(e) => {
                      setAccPass(e.target.value);
                      setAccError('');
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleInlineStudentLogin();
                      }
                    }}
                    placeholder="Mật khẩu học sinh..."
                    className="px-3 py-2 rounded-xl border border-indigo-200 dark:border-indigo-700 bg-white dark:bg-slate-900 text-sm"
                  />
                  <button
                    type="button"
                    disabled={accBusy}
                    onClick={handleInlineStudentLogin}
                    className="px-4 py-2 rounded-xl text-xs font-extrabold tbs-btn-primary disabled:opacity-50"
                  >
                    {accBusy ? 'Đang xác thực...' : 'Xác thực tài khoản'}
                  </button>
                </div>
                {accError && (
                  <div className="text-xs font-bold text-rose-600 dark:text-rose-300">{accError}</div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Số báo danh / Mã HS</label>
                  <input value={stuId} onChange={(e) => setStuId(e.target.value)} required className="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Họ và tên</label>
                  <input value={stuName} onChange={(e) => setStuName(e.target.value)} required className="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Lớp (tự nhận Khối)</label>
                  <input value={stuClass} onChange={(e) => setStuClass(e.target.value)} required className="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" />
                </div>
              </div>
            )}
          </div>

          {/* Exam Room Password Gate (when configured by teacher) */}
          {exam.meta.password && exam.meta.password.trim() && (
            <div className="p-3.5 rounded-2xl bg-indigo-50/75 dark:bg-indigo-950/35 border border-indigo-200 dark:border-indigo-800 space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-extrabold text-indigo-800 dark:text-indigo-200">
                <Lock className="w-3.5 h-3.5" /> Mật khẩu vào phòng thi (do Giáo viên cung cấp)
              </label>
              <input
                type="password"
                value={passwordInput}
                onChange={(e) => {
                  setPasswordInput(e.target.value);
                  setPasswordError('');
                }}
                placeholder="Nhập mật khẩu đề thi..."
                required
                className="w-full px-3.5 py-2 rounded-xl border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-900 text-sm font-mono font-bold outline-none focus:border-indigo-600"
              />
              {passwordError && <div className="text-xs font-bold text-rose-600">{passwordError}</div>}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled={Boolean(exam.meta.answersStripped)}
              onClick={() => setExamModeOverride('practice')}
              className={`p-3.5 rounded-2xl border text-left transition disabled:opacity-45 disabled:cursor-not-allowed ${
                examModeOverride === 'practice'
                  ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 ring-2 ring-emerald-400/40'
                  : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              <div className="font-extrabold text-sm text-emerald-700 dark:text-emerald-300">🌱 Chế độ Tự Luyện</div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {exam.meta.answersStripped
                  ? 'Đề này khóa chế độ Thi nghiêm túc (tách đáp án trên Cloud).'
                  : 'Phản hồi ngay, gợi ý từng bậc, 50:50, đóng băng 60s & xem lời giải tức thì.'}
              </div>
            </button>
            <button
              type="button"
              onClick={() => setExamModeOverride('exam')}
              className={`p-3.5 rounded-2xl border text-left transition ${
                examModeOverride === 'exam'
                  ? 'border-rose-500 bg-rose-50/70 dark:bg-rose-950/40 ring-2 ring-rose-400/40'
                  : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              <div className="font-extrabold text-sm text-rose-700 dark:text-rose-300">🛡️ Chế độ Thi Nghiêm Túc</div>
              <div className="text-[11px] text-slate-500 mt-0.5">Chống chuyển tab (3 lần tự nộp), khóa đơn phiên, chấm điểm sau khi nộp bài.</div>
            </button>
          </div>

          <button
            type="submit"
            disabled={scheduleGate.blocked || ((exam.meta.requireAccount || entryMode === 'account') && !isVerifiedStudent)}
            className="w-full py-3.5 rounded-2xl text-sm font-extrabold tbs-btn-primary shadow-lg disabled:opacity-45 disabled:cursor-not-allowed"
          >
            {scheduleGate.blocked
              ? 'Phòng thi đang khóa theo khung giờ'
              : (exam.meta.requireAccount || entryMode === 'account') && !isVerifiedStudent
                ? 'Vui lòng xác thực tài khoản học sinh để bắt đầu'
                : 'Bắt Đầu Làm Bài Ngay'}
          </button>
        </form>
      </div>
    );
  }

  // ---------------- PHASE 3: SUBMITTED & 3-STEP REVIEW ----------------
  if (phase === 'submitted' && submission) {
    const examMaxScore = computeExamMaxScore(exam);
    const examMaxScoreLabel = examMaxScore.toFixed(2).replace('.', ',');
    const rankInfo = getScoreRank(submission.score, examMaxScore);
    const allItems = [
      ...exam.round1.map((q, i) => ({ part: 1 as const, idx: i + 1, q, bd: submission.breakdown?.round1[i] })),
      ...exam.round2.map((q, i) => ({ part: 2 as const, idx: i + 1, q, bd: submission.breakdown?.round2[i] })),
      ...exam.round3.map((q, i) => ({ part: 3 as const, idx: i + 1, q, bd: submission.breakdown?.round3[i] })),
    ];

    return (
      <div className="space-y-6 max-w-5xl mx-auto">
        {/* Victory & Official Score Card */}
        <div className="tbs-hero-arena rounded-3xl p-6 sm:p-8 text-white flex flex-col md:flex-row items-center justify-between gap-6 shadow-2xl">
          <div className="tbs-hero-grid" />
          <div className="relative z-10 flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left">
            <div
              className="w-24 h-24 rounded-3xl flex flex-col items-center justify-center shadow-2xl border-2 border-white/30 shrink-0"
              style={{ background: `linear-gradient(135deg, ${rankInfo.color}, #0f172a)` }}
            >
              <span className="text-[10px] font-bold uppercase tracking-widest opacity-80">HẠNG</span>
              <span className="text-4xl font-black leading-none">{rankInfo.rank}</span>
            </div>
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-white/15 backdrop-blur-md border border-white/20 text-amber-200">
                  <Award className="w-3.5 h-3.5" /> {rankInfo.title}
                </div>
                <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-white/12 border border-white/20 text-white">
                  {exam.meta.title} ({exam.meta.code || 'MẪU-V4'})
                </span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-black">
                {submission.score.toFixed(2)} <span className="text-lg font-bold text-slate-300">/ {examMaxScoreLabel} điểm</span>
              </h1>
              <p className="text-sm italic font-semibold text-cyan-200">
                Bằng chữ: {numberToVietnameseScore(submission.score)}
              </p>
              <div className="flex flex-wrap justify-center sm:justify-start gap-2 text-xs font-bold pt-1">
                <span className="px-2.5 py-1 rounded-xl bg-white/12 border border-white/15">Phần I: {submission.scoreR1}đ</span>
                <span className="px-2.5 py-1 rounded-xl bg-white/12 border border-white/15">Phần II: {submission.scoreR2}đ</span>
                <span className="px-2.5 py-1 rounded-xl bg-white/12 border border-white/15">Phần III: {submission.scoreR3}đ</span>
                {(exam.round4?.length || 0) > 0 && (
                  <span className="px-2.5 py-1 rounded-xl bg-cyan-500/25 border border-cyan-300/40">
                    Phần IV (Tự luận): {submission.scoreR4 ? `${submission.scoreR4}đ` : 'Chờ GV chấm'}
                  </span>
                )}
                {submission.tt22Tier && (
                  <span className="px-2.5 py-1 rounded-xl bg-amber-400/25 border border-amber-300/40 text-amber-100">
                    TT22: {submission.tt22Tier}
                  </span>
                )}
                <span className="px-2.5 py-1 rounded-xl bg-white/12 border border-white/15">Vi phạm: {submission.violations}</span>
              </div>
              {lmsBridgeStats && (lmsBridgeStats.wrongLogged > 0 || lmsBridgeStats.skillsUpdated.length > 0) && (
                <div className="text-xs text-emerald-200 pt-1">
                  🔗 Đã đồng bộ khép kín sang LMS: <b>{lmsBridgeStats.wrongLogged}</b> câu sai vào Sổ Lỗi Sai
                  {lmsBridgeStats.skillsUpdated.length > 0 && ` • Cập nhật kỹ năng ${lmsBridgeStats.skillsUpdated.join(', ')}`}
                </div>
              )}
            </div>
          </div>

          <div className="relative z-10 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={() => setPrintOpen(true)} className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-extrabold tbs-btn-gold">
              <Printer className="w-4 h-4" /> In Phiếu A4 (4 Mẫu)
            </button>
            <button
              type="button"
              onClick={() => navigateToSubApp('lms', { tab: 'errors' })}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-extrabold bg-cyan-500 hover:bg-cyan-400 text-slate-950 transition"
            >
              <GraduationCap className="w-4 h-4" /> Ôn Vá Gốc LMS ngay
            </button>
            <button type="button" onClick={exportSubmissionJSON} className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-extrabold tbs-btn-emerald">
              <Download className="w-4 h-4" /> Xuất JSON
            </button>
            <button type="button" onClick={() => setPhase('setup')} className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-white/15 hover:bg-white/25 border border-white/25 text-white transition">
              <RotateCcw className="w-4 h-4" /> Làm lại
            </button>
          </div>
        </div>

        {/* 4-Mode Comparison & Detailed Solution Review */}
        <div className="tbs-glass rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-extrabold flex items-center gap-2">
              <Eye className="w-4 h-4 text-indigo-600" /> Đối Chiếu Đáp Án & Lời Giải Chi Tiết
            </h2>
            <div className="flex flex-wrap gap-1">
              {(
                [
                  ['integrated', 'Tổng hợp'],
                  ['split', 'Song song 2 cột'],
                  ['student', 'Bài làm HS'],
                  ['official', 'Đáp án chuẩn'],
                ] as Array<[ReviewMode, string]>
              ).map(([m, lbl]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setReviewMode(m)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold ${reviewMode === m ? 'tbs-btn-primary' : 'bg-slate-100 dark:bg-slate-800'}`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            {allItems.map(({ part, idx, q, bd }) => (
              <div key={`${part}_${q.id}`} className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/60 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-700 dark:bg-indigo-900 dark:text-indigo-200">
                      Phần {part === 1 ? 'I' : part === 2 ? 'II' : 'III'} — Câu {idx}
                    </span>
                    {bd?.isCorrect ? (
                      <span className="text-emerald-600 flex items-center gap-1"><CheckCircle2 className="w-4 h-4" /> +{bd.points}đ</span>
                    ) : (
                      <span className="text-rose-600 flex items-center gap-1"><XCircle className="w-4 h-4" /> +{bd?.points ?? 0}đ</span>
                    )}
                  </div>
                  {q.nationalId && <span className="text-[11px] font-mono text-slate-400">{q.nationalId}</span>}
                </div>

                <MathContent content={q.text} className="tbs-question-stem" />
                {q.image && <QuestionImageView image={q.image} />}
                {q.plot && <InteractivePlotView config={q.plot} height={260} />}
                {q.solid && <InteractiveSolidView config={q.solid} height={260} />}

                <div className={`grid gap-3.5 text-sm ${reviewMode === 'split' ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'}`}>
                  {/* PART I (MC) FORMATTED REVIEW */}
                  {part === 1 && (() => {
                    const userOptIdx = extractUserOptionIndex(bd?.userChoice);
                    const officialIdx = resolveCorrectOptionIndex(q);
                    const letters = ['A', 'B', 'C', 'D'];
                    return (
                      <>
                        {reviewMode !== 'official' && (
                          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2">
                            <div className="flex items-center justify-between font-extrabold">
                              <span className="text-slate-700 dark:text-slate-200">Bài làm của bạn:</span>
                              {userOptIdx === null ? (
                                <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300">Chưa chọn</span>
                              ) : (
                                <span className={`px-2 py-0.5 rounded-full ${bd?.isCorrect ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
                                  Chọn {letters[userOptIdx]} ({bd?.isCorrect ? 'Đúng' : 'Sai'})
                                </span>
                              )}
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {(q.options || []).map((opt, oi) => {
                                const isPicked = userOptIdx === oi;
                                const isAns = oi === officialIdx && reviewMode !== 'student';
                                return (
                                  <div
                                    key={oi}
                                    className={`px-3 py-2 rounded-xl border flex items-center gap-2 ${
                                      isAns
                                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 font-bold'
                                        : isPicked && !bd?.isCorrect
                                          ? 'border-rose-400 bg-rose-50 dark:bg-rose-950/40 font-bold'
                                          : isPicked
                                            ? 'border-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 font-bold'
                                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/70 opacity-80'
                                    }`}
                                  >
                                    <span className={`w-6 h-6 rounded-lg flex items-center justify-center font-black shrink-0 ${
                                      isAns ? 'bg-emerald-600 text-white' : isPicked ? 'bg-rose-600 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                                    }`}>
                                      {letters[oi]}
                                    </span>
                                    <MathContent content={stripOptionPrefix(opt)} inline />
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                        {reviewMode !== 'student' && (
                          <div className="p-3.5 rounded-xl bg-emerald-50/85 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-2">
                            <div className="font-extrabold text-emerald-800 dark:text-emerald-200 flex items-center gap-1.5">
                              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                              Đáp án chuẩn: {letters[officialIdx] ?? String(bd?.officialAnswer ?? q.answer ?? '')}
                              {q.options?.[officialIdx] && (
                                <span className="font-semibold text-emerald-900 dark:text-emerald-100">
                                  — <MathContent content={stripOptionPrefix(q.options[officialIdx])} inline />
                                </span>
                              )}
                            </div>
                            {q.explanation && (
                              <div className="pt-2 border-t border-emerald-200/70 dark:border-emerald-800/70 text-slate-700 dark:text-slate-200">
                                <MathContent content={q.explanation} />
                              </div>
                            )}
                          </div>
                        )}
                      </>
                    );
                  })()}

                  {/* PART II (TF) 4-STATEMENT COMPARISON TABLE */}
                  {part === 2 && (
                    <>
                      {reviewMode !== 'official' && (
                        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2">
                          <div className="flex items-center justify-between font-extrabold">
                            <span>Đối chiếu 4 mệnh đề Đúng / Sai:</span>
                            <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200">
                              Đúng {bd?.correctCount ?? 0}/4 ý (+{bd?.points ?? 0}đ)
                            </span>
                          </div>
                          <div className="space-y-1.5">
                            {(q.statements || []).map((st, si) => {
                              const stRes = bd?.statements?.[si];
                              const uVal = stRes?.userChoice ?? null;
                              const ok = stRes?.isCorrect ?? false;
                              return (
                                <div key={si} className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex items-start gap-1.5 flex-1 min-w-[200px]">
                                    <strong className="text-indigo-600">{st.label || ['a', 'b', 'c', 'd'][si]})</strong>
                                    <MathContent content={st.text} inline />
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <span className={`px-2 py-0.5 rounded-lg font-extrabold ${
                                      uVal === null
                                        ? 'bg-slate-200 text-slate-600'
                                        : ok
                                          ? 'bg-emerald-100 text-emerald-800'
                                          : 'bg-rose-100 text-rose-800'
                                    }`}>
                                      Bạn: {uVal === null ? 'Bỏ trống' : uVal ? 'ĐÚNG' : 'SAI'}
                                    </span>
                                    {reviewMode !== 'student' && (
                                      <span className={`px-2 py-0.5 rounded-lg font-extrabold ${st.isTrue ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'}`}>
                                        ĐA: {st.isTrue ? 'ĐÚNG' : 'SAI'}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                      {reviewMode !== 'student' && (
                        <div className="p-3.5 rounded-xl bg-emerald-50/85 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-2">
                          <div className="font-extrabold text-emerald-800 dark:text-emerald-200">
                            Đáp án chuẩn: {(q.statements || []).map((s, si) => `${['a', 'b', 'c', 'd'][si]}-${s.isTrue ? 'Đ' : 'S'}`).join(' • ')}
                          </div>
                          {q.explanation && (
                            <div className="pt-2 border-t border-emerald-200/70 dark:border-emerald-800/70">
                              <MathContent content={q.explanation} />
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  )}

                  {/* PART III (SA) FORMATTED KATEX & CAS COMPARISON */}
                  {part === 3 && (() => {
                    const studentAns = extractShortAnswerText(bd?.userChoice);
                    const officialAns = String(bd?.officialAnswer ?? q.answer ?? '');
                    return (
                      <>
                        {reviewMode !== 'official' && (
                          <div className={`p-3.5 rounded-xl border space-y-1.5 ${
                            bd?.isCorrect
                              ? 'bg-emerald-50/60 border-emerald-300 dark:bg-emerald-950/30 dark:border-emerald-800'
                              : 'bg-rose-50/60 border-rose-300 dark:bg-rose-950/30 dark:border-rose-800'
                          }`}>
                            <div className="flex items-center justify-between font-extrabold">
                              <span>Đáp số của bạn:</span>
                              {bd?.method && bd.method !== 'none' && (
                                <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[10px]">
                                  Chấm CAS ({bd.method})
                                </span>
                              )}
                            </div>
                            <div className="text-base font-black font-mono">
                              {studentAns.trim() ? (
                                <MathContent content={studentAns.includes('$') ? studentAns : `$${studentAns}$`} inline />
                              ) : (
                                <span className="text-xs italic text-slate-400 font-sans">Chưa nhập đáp số</span>
                              )}
                            </div>
                          </div>
                        )}
                        {reviewMode !== 'student' && (
                          <div className="p-3.5 rounded-xl bg-emerald-50/85 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-2">
                            <div className="font-extrabold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                              <span>Đáp án chuẩn:</span>
                              <span className="text-base font-black">
                                <MathContent content={officialAns.includes('$') ? officialAns : `$${officialAns}$`} inline />
                              </span>
                            </div>
                            {q.explanation && (
                              <div className="pt-2 border-t border-emerald-200/70 dark:border-emerald-800/70">
                                <MathContent content={q.explanation} />
                              </div>
                            )}
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
              </div>
            ))}
          </div>
        </div>

        {printOpen && <PrintScorecardModal submission={submission} exam={exam} onClose={() => setPrintOpen(false)} />}
      </div>
    );
  }

  // ---------------- PHASE 2: ACTIVE EXAM TAKING ----------------
  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;
  const r1Choice = currentQ ? (choices[`round1_${currentQ.id}`] as { userIndex?: number } | undefined) : undefined;
  const r1CorrectIdx = currentQ ? resolveCorrectOptionIndex(currentQ) : -1;
  const hintCountRevealed = currentQ ? revealedHints[currentQ.id] || 0 : 0;

  return (
    <div className="space-y-4">
      {sessionConflict && (
        <div className="p-3 rounded-xl bg-rose-600 text-white text-xs font-bold flex items-center justify-between">
          <span>⚠️ Phát hiện tài khoản đang mở bài thi này trên một thiết bị/thẻ trình duyệt khác!</span>
        </div>
      )}

      {/* Exam Status Bar + Selected Exam Title + Live Progress Ribbon */}
      <div className="tbs-glass rounded-2xl overflow-hidden sticky top-17 z-30">
        <div className="px-4 py-2 bg-slate-900/95 text-white flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2 py-0.5 rounded-md bg-indigo-600 font-mono font-extrabold text-[11px] shrink-0">
              {exam.meta.code || 'MẪU-V4'}
            </span>
            <h2 className="font-extrabold text-xs sm:text-sm truncate">{exam.meta.title}</h2>
          </div>
          <span className="text-[11px] text-slate-300 shrink-0">
            Lớp {exam.meta.grade} • {stuName} ({stuClass})
          </span>
        </div>
        <div className="p-3 sm:px-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-mono font-black text-sm ${remainingSec < 300 ? 'bg-rose-100 text-rose-700 animate-pulse' : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900 dark:text-indigo-200'}`}>
              <Clock className="w-4 h-4" />
              {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
              {freezeSec > 0 && <span className="ml-1 text-cyan-600 text-xs">❄️ {freezeSec}s</span>}
            </div>

            {examModeOverride === 'practice' && streak > 0 && (
              <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full bg-gradient-to-r from-amber-100 to-orange-100 text-orange-800 border border-orange-300 text-xs font-black ${streak >= 2 ? 'tbs-streak-hot' : ''}`}>
                <Flame className="w-3.5 h-3.5 text-orange-500 fill-orange-500" /> Chuỗi x{streak}
              </span>
            )}

            {examModeOverride === 'exam' && (
              <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold ${violations > 0 ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}`}>
                <ShieldAlert className="w-3.5 h-3.5" /> Vi phạm: {violations}/3
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {lastDraftSavedAt && (
              <span className="hidden xl:inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-1 rounded-lg">
                <Save className="w-3 h-3" /> Đã lưu nháp
              </span>
            )}
            {examModeOverride === 'practice' && (
              <>
                <button
                  type="button"
                  disabled={used5050 || currentQ?.type !== 'MC'}
                  onClick={usePowerup5050}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-violet-100 text-violet-800 hover:bg-violet-200 disabled:opacity-40"
                >
                  <Split className="w-3.5 h-3.5" /> 50:50
                </button>
                <button
                  type="button"
                  disabled={usedFreeze}
                  onClick={usePowerupFreeze}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-cyan-100 text-cyan-800 hover:bg-cyan-200 disabled:opacity-40"
                >
                  <Snowflake className="w-3.5 h-3.5" /> Đóng băng 60s
                </button>
                <button
                  type="button"
                  onClick={() => setTheoryOpen(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-teal-100 text-teal-900 dark:bg-teal-950 dark:text-teal-200 hover:bg-teal-200"
                >
                  <BookOpen className="w-3.5 h-3.5" /> Sổ tay & Infographic
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setWhiteboardOverlayOpen(true)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold tbs-btn-gold"
            >
              <PenTool className="w-3.5 h-3.5" /> Bảng nháp
            </button>

            <button
              type="button"
              onClick={() => handleSubmit()}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-extrabold tbs-btn-emerald"
            >
              <Send className="w-3.5 h-3.5" /> Nộp bài ({answeredCount}/{totalQCount})
            </button>
          </div>
        </div>
        <div className="h-1.5 w-full bg-slate-200/70 dark:bg-slate-800">
          <div
            className="h-full bg-gradient-to-r from-indigo-600 via-cyan-500 to-emerald-500 transition-all duration-300"
            style={{ width: `${totalQCount > 0 ? Math.round((answeredCount / totalQCount) * 100) : 0}%` }}
          />
        </div>
      </div>

      {/* Main Layout: Question Navigator + Active Question Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Palette */}
        <aside className="lg:col-span-3 tbs-glass rounded-3xl p-4 sm:p-5 space-y-4 h-fit border-t-4 border-indigo-500">
          {(
            [
              [1, 'Phần I: Trắc nghiệm', exam.round1, 'text-indigo-700 dark:text-indigo-300', 'bg-indigo-600 ring-indigo-300'],
              [2, 'Phần II: Đúng / Sai', exam.round2, 'text-violet-700 dark:text-violet-300', 'bg-violet-600 ring-violet-300'],
              [3, 'Phần III: Trả lời ngắn', exam.round3, 'text-amber-700 dark:text-amber-300', 'bg-amber-600 ring-amber-300'],
              ...((exam.round4?.length || 0) > 0
                ? [[4, 'Phần IV: Tự luận (Ảnh)', exam.round4 || [], 'text-cyan-700 dark:text-cyan-300', 'bg-cyan-600 ring-cyan-300'] as [1 | 2 | 3 | 4, string, TBSQuestion[], string, string]]
                : []),
            ] as Array<[1 | 2 | 3 | 4, string, TBSQuestion[], string, string]>
          ).map(([rNum, label, list, headTone, activeTone]) => (
            <div key={rNum} className="space-y-2.5">
              <div className={`text-xs font-black uppercase tracking-wide flex justify-between items-center ${headTone}`}>
                <span>{label}</span>
                <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  {list.length} câu
                </span>
              </div>
              <div className="grid grid-cols-5 sm:grid-cols-6 gap-1.5">
                {list.map((q, idx) => {
                  const isActive = activeRound === rNum && qIdx === idx;
                  const isDone =
                    rNum === 1
                      ? choices[`round1_${q.id}`] !== undefined
                      : rNum === 2
                        ? [0, 1, 2, 3].some((j) => choices[`round2_${q.id}_${j}`] !== undefined)
                        : rNum === 4
                          ? Boolean(essayMap[q.id]?.text?.trim() || (essayMap[q.id]?.photos?.length || 0) > 0)
                          : Boolean((choices[`round3_${q.id}`] as { userVal?: string } | undefined)?.userVal?.trim());
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => {
                        setActiveRound(rNum);
                        setQIdx(idx);
                      }}
                      className={`h-9 rounded-xl text-[13px] font-extrabold transition shadow-2xs ${
                        isActive
                          ? `${activeTone} text-white ring-2 scale-105 shadow-md`
                          : isDone
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300 dark:bg-emerald-900/60 dark:text-emerald-200 dark:border-emerald-700'
                            : 'bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </aside>

        {/* Right Active Question Stage */}
        <section className="lg:col-span-9 tbs-question-card rounded-3xl flex flex-col">
          {/* Top Accent Ribbon matching Active Exam Part */}
          <div
            className={`h-1.5 w-full ${
              activeRound === 1
                ? 'bg-gradient-to-r from-indigo-600 via-blue-500 to-cyan-400'
                : activeRound === 2
                  ? 'bg-gradient-to-r from-violet-600 via-purple-500 to-fuchsia-400'
                  : 'bg-gradient-to-r from-amber-500 via-orange-500 to-rose-400'
            }`}
          />

          <div
            className="p-5 sm:p-8 space-y-6"
            style={{ '--exam-q-scale': qFontScale } as React.CSSProperties}
          >
          {!currentQ ? (
            <div className="text-center py-12 text-slate-400 text-base font-semibold">Phần này không có câu hỏi. Hãy chuyển sang phần khác ở bảng bên trái.</div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2.5 pb-4 border-b border-slate-200/80 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-3.5 py-1.5 rounded-xl text-white text-xs sm:text-[13px] font-black shadow-sm ${
                      activeRound === 1
                        ? 'bg-gradient-to-r from-indigo-600 to-blue-600'
                        : activeRound === 2
                          ? 'bg-gradient-to-r from-violet-600 to-purple-600'
                          : 'bg-gradient-to-r from-amber-500 to-orange-600'
                    }`}
                  >
                    Phần {activeRound === 1 ? 'I' : activeRound === 2 ? 'II' : activeRound === 4 ? 'IV (Tự luận)' : 'III'} — Câu {qIdx + 1} / {currentList.length}
                  </span>
                  <span
                    className={`text-xs font-extrabold px-3 py-1 rounded-xl border ${
                      currentQ.level === 'Nhận biết'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
                        : currentQ.level === 'Thông hiểu'
                          ? 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800'
                          : currentQ.level === 'Vận dụng'
                            ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800'
                            : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800'
                    }`}
                  >
                    {currentQ.level}
                  </span>
                  {currentQ.nationalId && (
                    <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                      {currentQ.nationalId}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {/* Inline Reading Font Size Control (A- / A / A+ / A++) */}
                  <div
                    className="inline-flex items-center rounded-xl bg-slate-100 dark:bg-slate-800/90 p-0.5 border border-slate-200 dark:border-slate-700 text-[11px] font-black"
                    title={`Cỡ chữ câu hỏi & đáp án (${Math.round(qFontScale * 100)}%)`}
                  >
                    {(
                      [
                        [0.86, 'A−'],
                        [1, 'A'],
                        [1.18, 'A+'],
                        [1.38, 'A++'],
                      ] as const
                    ).map(([sc, lbl]) => (
                      <button
                        key={lbl}
                        type="button"
                        onClick={() => {
                          setQFontScale(sc);
                          localStorage.setItem('tbs_exam_q_scale', String(sc));
                        }}
                        className={`px-2 py-1 rounded-lg transition ${
                          qFontScale === sc
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-300 hover:text-indigo-600'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>

                  {/* Progressive Step-by-Step Hints */}
                  {examModeOverride === 'practice' && currentQ.hints && currentQ.hints.length > 0 && (
                    <button
                      type="button"
                      disabled={hintCountRevealed >= currentQ.hints.length}
                      onClick={() =>
                        setRevealedHints((prev) => ({
                          ...prev,
                          [currentQ.id]: Math.min(currentQ.hints!.length, (prev[currentQ.id] || 0) + 1),
                        }))
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold bg-amber-100 text-amber-900 border border-amber-300 hover:bg-amber-200 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-700 disabled:opacity-45"
                    >
                      <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
                      Gợi ý ({hintCountRevealed}/{currentQ.hints.length})
                    </button>
                  )}
                </div>
              </div>

              {/* Question Stem + Interactive 2D/3D Visuals */}
              <div className="space-y-4 p-4 sm:p-5 rounded-2xl bg-slate-50/75 dark:bg-slate-900/55 border border-slate-200/75 dark:border-slate-800">
                <MathContent content={currentQ.text} className="tbs-question-stem" />
                {currentQ.image && <QuestionImageView image={currentQ.image} />}
                {currentQ.plot && <InteractivePlotView config={currentQ.plot} />}
                {currentQ.solid && <InteractiveSolidView config={currentQ.solid} />}
              </div>

              {/* Revealed Hints Box */}
              {hintCountRevealed > 0 && currentQ.hints && (
                <div className="p-4 sm:p-5 rounded-2xl bg-amber-50/90 dark:bg-amber-950/35 border-l-4 border-amber-500 border border-amber-200 dark:border-amber-800 space-y-2.5">
                  <div className="text-xs sm:text-sm font-black text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                    <Lightbulb className="w-4 h-4 text-amber-500" /> Gợi ý định hướng từng bước:
                  </div>
                  {currentQ.hints.slice(0, hintCountRevealed).map((h, i) => (
                    <div key={i} className="tbs-explain-text flex gap-2.5">
                      <span className="font-black text-amber-700 dark:text-amber-400 shrink-0">Bước {i + 1}:</span>
                      <MathContent content={h} inline />
                    </div>
                  ))}
                </div>
              )}

              {/* PART I: 4 EXECUTIVE JEWEL-PASTEL MATH OPTION CARDS */}
              {activeRound === 1 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {(currentQ.options || []).map((opt, idx) => {
                    const letter = ['A', 'B', 'C', 'D'][idx];
                    const isSelected = r1Choice?.userIndex === idx;
                    const isEliminated = (eliminatedMap[currentQ.id] || []).includes(idx);
                    const showPracticeFeedback = examModeOverride === 'practice' && r1Choice !== undefined;
                    const isCorrectOpt = idx === r1CorrectIdx;

                    let stateRing = '';
                    if (showPracticeFeedback && isCorrectOpt) {
                      stateRing = 'ring-4 ring-emerald-500/70 !border-emerald-500 scale-[1.01]';
                    } else if (showPracticeFeedback && isSelected && !isCorrectOpt) {
                      stateRing = 'ring-4 ring-rose-500/70 !border-rose-500';
                    } else if (isSelected) {
                      stateRing = 'ring-4 ring-indigo-500/60 !border-indigo-600 scale-[1.01]';
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={isEliminated}
                        onClick={() => handleSelectR1(currentQ, idx)}
                        className={`tbs-opt-card tbs-opt-${idx % 4} p-4 sm:p-5 rounded-2xl text-left flex items-center justify-between gap-3.5 min-h-[72px] ${stateRing} ${isEliminated ? 'opacity-25 line-through cursor-not-allowed' : ''}`}
                      >
                        <div className="flex items-center gap-3.5 min-w-0 flex-1">
                          <span className="tbs-opt-key w-11 h-11 rounded-xl flex items-center justify-center font-black text-base shrink-0">
                            {letter}
                          </span>
                          <MathContent content={stripOptionPrefix(opt)} inline className="tbs-answer-text min-w-0 flex-1" />
                        </div>
                        {showPracticeFeedback && isCorrectOpt && (
                          <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
                        )}
                        {showPracticeFeedback && isSelected && !isCorrectOpt && (
                          <XCircle className="w-6 h-6 text-rose-600 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* PART II: TRUE / FALSE 4 STATEMENT CARDS */}
              {activeRound === 2 && (
                <div className="space-y-3.5">
                  {(currentQ.statements || []).map((stmt, j) => {
                    const key = `round2_${currentQ.id}_${j}`;
                    const picked = (choices[key] as { userChoice?: boolean } | undefined)?.userChoice;
                    const letterColors = [
                      'bg-indigo-600 text-white',
                      'bg-sky-600 text-white',
                      'bg-violet-600 text-white',
                      'bg-teal-600 text-white',
                    ];
                    return (
                      <div
                        key={j}
                        className={`tbs-tf-card p-4 sm:p-5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                          picked === true
                            ? '!border-emerald-400 !border-l-emerald-500'
                            : picked === false
                              ? '!border-rose-400 !border-l-rose-500'
                              : ''
                        }`}
                      >
                        <div className="flex items-start gap-3.5 min-w-0 flex-1">
                          <span
                            className={`w-9 h-9 rounded-xl font-black text-sm flex items-center justify-center shrink-0 shadow-xs uppercase ${letterColors[j % 4]}`}
                          >
                            {stmt.label || ['a', 'b', 'c', 'd'][j]}
                          </span>
                          <MathContent content={stmt.text} inline className="tbs-answer-text pt-0.5 min-w-0 flex-1" />
                        </div>
                        <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                          <button
                            type="button"
                            onClick={() => handleSelectR2(currentQ, j, true)}
                            className={`px-5 py-2.5 rounded-xl text-sm font-black border-2 transition shadow-2xs ${
                              picked === true
                                ? 'bg-emerald-600 text-white border-emerald-600 shadow-emerald-500/30 shadow-md scale-[1.03]'
                                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600 hover:border-emerald-500 hover:text-emerald-600'
                            }`}
                          >
                            ĐÚNG
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSelectR2(currentQ, j, false)}
                            className={`px-5 py-2.5 rounded-xl text-sm font-black border-2 transition shadow-2xs ${
                              picked === false
                                ? 'bg-rose-600 text-white border-rose-600 shadow-rose-500/30 shadow-md scale-[1.03]'
                                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600 hover:border-rose-500 hover:text-rose-600'
                            }`}
                          >
                            SAI
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* PART III: SHORT ANSWER + LIVE KATEX PREVIEW + MATH KEYPAD */}
              {activeRound === 3 && (
                <div className="p-5 rounded-2xl bg-gradient-to-br from-indigo-50/80 via-white to-sky-50/70 dark:from-indigo-950/35 dark:via-slate-900 dark:to-sky-950/25 border-2 border-indigo-200/80 dark:border-indigo-800/80 space-y-3.5 max-w-2xl">
                  <label className="block text-sm font-extrabold text-indigo-900 dark:text-indigo-200">
                    Nhập đáp số (hỗ trợ dấu phẩy/chấm, phân số a/b, căn thức — chấm tương đương CAS):
                  </label>
                  {String((choices[`round3_${currentQ.id}`] as { userVal?: string } | undefined)?.userVal ?? '').trim() && (
                    <div className="px-4 py-3 rounded-2xl bg-white dark:bg-slate-950 border border-indigo-200 dark:border-indigo-800 flex items-center justify-between text-sm shadow-xs">
                      <span className="font-bold text-indigo-600 dark:text-indigo-300">Hiển thị công thức:</span>
                      <MathContent
                        content={`$${String((choices[`round3_${currentQ.id}`] as { userVal?: string } | undefined)?.userVal ?? '')}$`}
                        inline
                        className="text-xl font-black text-slate-900 dark:text-white"
                      />
                    </div>
                  )}
                  <input
                    type="text"
                    value={String((choices[`round3_${currentQ.id}`] as { userVal?: string } | undefined)?.userVal ?? '')}
                    onChange={(e) => handleInputR3(currentQ, e.target.value)}
                    placeholder="VD: 12,5 hoặc 25/2 hoặc \sqrt{2}"
                    className="w-full px-4 py-3.5 rounded-2xl border-2 border-indigo-300 dark:border-indigo-700 focus:border-indigo-600 focus:ring-4 focus:ring-indigo-500/15 outline-none bg-white dark:bg-slate-950 font-mono text-lg font-black shadow-sm"
                  />
                  <div className="flex flex-wrap gap-2">
                    {MATH_KEYPAD.map((k) => (
                      <button
                        key={k.label}
                        type="button"
                        onClick={() => {
                          const cur = String((choices[`round3_${currentQ.id}`] as { userVal?: string } | undefined)?.userVal ?? '');
                          handleInputR3(currentQ, cur + k.insert);
                        }}
                        className="px-4 py-2 rounded-xl bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 hover:border-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 shadow-2xs text-sm font-black font-mono transition"
                      >
                        {k.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* PART IV: ESSAY WITH TEXT + COMPRESSED JPEG PHOTO UPLOAD */}
              {activeRound === 4 && (
                <div className="p-5 rounded-2xl bg-gradient-to-br from-cyan-50/80 via-white to-sky-50/70 dark:from-cyan-950/35 dark:via-slate-900 dark:to-sky-950/25 border-2 border-cyan-200/80 dark:border-cyan-800/80 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-sm font-extrabold text-cyan-900 dark:text-cyan-200">
                      Trình bày lời giải Tự luận ({currentQ.maxScore ?? currentQ.points ?? 1} điểm) — Gõ trực tiếp hoặc chụp ảnh giấy làm bài:
                    </div>
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-extrabold cursor-pointer shadow-sm">
                      <Camera className="w-4 h-4" /> Chụp / Tải ảnh bài làm
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        multiple
                        className="hidden"
                        onChange={async (e) => {
                          const files = Array.from(e.target.files || []);
                          if (files.length === 0) return;
                          const compressed: string[] = [];
                          for (const f of files.slice(0, 4)) {
                            compressed.push(await compressEssayPhotoFile(f, 1280, 0.74));
                          }
                          setEssayMap((prev) => {
                            const cur = prev[currentQ.id] || {
                              questionId: currentQ.id,
                              text: '',
                              photos: [],
                              maxScore: currentQ.maxScore ?? currentQ.points ?? 1,
                            };
                            return {
                              ...prev,
                              [currentQ.id]: { ...cur, photos: [...cur.photos, ...compressed].slice(0, 5) },
                            };
                          });
                          toast(`📸 Đã nén & đính kèm ${compressed.length} ảnh bài làm tự luận!`, 'success');
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                  <textarea
                    rows={5}
                    value={essayMap[currentQ.id]?.text || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setEssayMap((prev) => {
                        const cur = prev[currentQ.id] || {
                          questionId: currentQ.id,
                          text: '',
                          photos: [],
                          maxScore: currentQ.maxScore ?? currentQ.points ?? 1,
                        };
                        return { ...prev, [currentQ.id]: { ...cur, text: val } };
                      });
                    }}
                    placeholder="Gõ lời giải chi tiết (hỗ trợ $LaTeX$) hoặc chụp ảnh bài làm ở nút bên trên..."
                    className="w-full p-3.5 rounded-2xl border-2 border-cyan-300 dark:border-cyan-700 bg-white dark:bg-slate-950 text-sm outline-none focus:border-cyan-600"
                  />
                  {(essayMap[currentQ.id]?.photos?.length || 0) > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {essayMap[currentQ.id].photos.map((url, pi) => (
                        <div key={pi} className="relative rounded-xl overflow-hidden border border-cyan-300 dark:border-cyan-700 bg-white">
                          <img src={url} alt={`Bài làm tự luận ảnh ${pi + 1}`} className="w-full h-36 object-cover" />
                          <button
                            type="button"
                            onClick={() =>
                              setEssayMap((prev) => {
                                const cur = prev[currentQ.id];
                                if (!cur) return prev;
                                return {
                                  ...prev,
                                  [currentQ.id]: {
                                    ...cur,
                                    photos: cur.photos.filter((_, i) => i !== pi),
                                  },
                                };
                              })
                            }
                            className="absolute top-1.5 right-1.5 p-1 rounded-full bg-rose-600 text-white shadow"
                            title="Xóa ảnh"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Immediate Explanation in Practice Mode */}
              {examModeOverride === 'practice' && activeRound === 1 && r1Choice !== undefined && currentQ.explanation && (
                <div className="p-5 rounded-2xl bg-emerald-50/90 dark:bg-emerald-950/35 border-l-4 border-emerald-500 border border-emerald-200 dark:border-emerald-800 space-y-2">
                  <div className="text-sm font-black text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Lời giải chi tiết:
                  </div>
                  <MathContent content={currentQ.explanation} className="tbs-explain-text" />
                </div>
              )}

              {/* Prev / Next Navigation */}
              <div className="flex items-center justify-between pt-4 border-t border-slate-200/80 dark:border-slate-800">
                <button
                  type="button"
                  disabled={qIdx === 0 && activeRound === 1}
                  onClick={() => {
                    if (qIdx > 0) setQIdx((i) => i - 1);
                    else if (activeRound > 1) {
                      const prevR = (activeRound - 1) as 1 | 2 | 3;
                      const prevLen = prevR === 1 ? exam.round1.length : prevR === 2 ? exam.round2.length : exam.round3.length;
                      setActiveRound(prevR);
                      setQIdx(Math.max(0, prevLen - 1));
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-extrabold border-2 border-slate-300 dark:border-slate-700 hover:border-indigo-400 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition"
                >
                  <ChevronLeft className="w-4 h-4" /> Câu trước
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const maxRound: 3 | 4 = (exam.round4?.length || 0) > 0 ? 4 : 3;
                    if (qIdx < currentList.length - 1) setQIdx((i) => i + 1);
                    else if (activeRound < maxRound) {
                      setActiveRound((activeRound + 1) as 2 | 3 | 4);
                      setQIdx(0);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl text-sm font-extrabold tbs-btn-primary"
                >
                  Câu tiếp theo <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </>
          )}
          </div>
        </section>
      </div>

      {/* Portaled Just-in-Time Theory Handbook & Grade Infographic Modal */}
      {theoryOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setTheoryOpen(false)}
          >
            <div
              className="bg-white dark:bg-slate-900 rounded-3xl max-w-3xl w-full p-5 sm:p-6 space-y-4 max-h-[88vh] flex flex-col shadow-2xl border border-slate-200 dark:border-slate-700"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                <h3 className="font-black text-base flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-teal-600" /> Sổ Tay Lý Thuyết & Infographic Toán {exam.meta.grade}
                </h3>
                <div className="flex items-center gap-2">
                  <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 text-xs font-extrabold">
                    <button
                      type="button"
                      onClick={() => setTheoryModalTab('theory')}
                      className={`px-3 py-1 rounded-lg transition ${
                        theoryModalTab === 'theory' ? 'bg-teal-600 text-white shadow' : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      📘 Sổ tay Lý thuyết
                    </button>
                    <button
                      type="button"
                      onClick={() => setTheoryModalTab('infographics')}
                      className={`px-3 py-1 rounded-lg transition inline-flex items-center gap-1 ${
                        theoryModalTab === 'infographics' ? 'bg-indigo-600 text-white shadow' : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <ImageIcon className="w-3.5 h-3.5" /> Infographic Khối {exam.meta.grade}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTheoryOpen(false)}
                    className="p-1.5 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-rose-100 hover:text-rose-600"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto pr-1 space-y-4">
                {theoryModalTab === 'theory' ? (
                  exam.theory && (exam.theory.summary || exam.theory.sections?.length || exam.theory.formulas?.length) ? (
                    <div className="space-y-4 text-sm">
                      <div className="p-4 rounded-2xl bg-gradient-to-r from-teal-600 to-cyan-600 text-white space-y-1.5">
                        <div className="font-black text-base">{exam.theory.topic}</div>
                        {exam.theory.summary && <MathContent content={exam.theory.summary} className="text-white/95 text-xs sm:text-sm" />}
                      </div>
                      {(exam.theory.sections || []).map((sec, idx) => (
                        <div key={idx} className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/40 space-y-2">
                          <div className="font-black text-teal-800 dark:text-teal-300">{sec.title}</div>
                          <MathContent content={sec.content} />
                          {sec.example && (sec.example.question || sec.example.problem) && (
                            <div className="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/35 border border-indigo-200 dark:border-indigo-800 text-xs space-y-1.5">
                              <div className="font-extrabold text-indigo-800 dark:text-indigo-200">💡 Ví dụ áp dụng:</div>
                              <MathContent content={sec.example.question ?? sec.example.problem} />
                              {sec.example.solution && (
                                <div className="pt-1.5 border-t border-indigo-200/70 dark:border-indigo-800">
                                  <MathContent content={sec.example.solution} />
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                      {exam.theory.formulas && exam.theory.formulas.length > 0 && (
                        <div className="space-y-2">
                          <div className="text-xs font-black uppercase text-amber-700 dark:text-amber-300 flex items-center gap-1">
                            <Zap className="w-3.5 h-3.5" /> Công thức bỏ túi
                          </div>
                          {exam.theory.formulas.map((f, i) => (
                            <div key={i} className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-center overflow-x-auto">
                              <MathContent content={f} />
                            </div>
                          ))}
                        </div>
                      )}
                      {exam.theory.methods && (
                        <div className="p-3.5 rounded-xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 space-y-1">
                          <div className="text-xs font-black uppercase text-sky-800 dark:text-sky-300 flex items-center gap-1">
                            <ListChecks className="w-3.5 h-3.5" /> Phương pháp giải theo bước
                          </div>
                          <MathContent content={exam.theory.methods} />
                        </div>
                      )}
                      {exam.theory.traps && (
                        <div className="p-3.5 rounded-xl bg-rose-50/80 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800 space-y-1">
                          <div className="text-xs font-black uppercase text-rose-700 dark:text-rose-300 flex items-center gap-1">
                            <AlertTriangle className="w-3.5 h-3.5" /> Bẫy sai lầm cần tránh
                          </div>
                          <MathContent content={exam.theory.traps} />
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3 text-sm">
                      <div className="p-3.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/40">
                        <MathContent content={"**1. Tính đơn điệu & Cực trị:** Hàm số đồng biến trên $K$ khi $f'(x) \\ge 0\\ \\forall x \\in K$ (chỉ bằng $0$ tại hữu hạn điểm)."} />
                      </div>
                      <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/40">
                        <MathContent content={"**2. Tích phân & Thể tích:** $S = \\int_a^b |f(x)-g(x)|\\,dx$; $V = \\pi \\int_a^b [f(x)]^2\\,dx$."} />
                      </div>
                      <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/40">
                        <MathContent content={"**3. Hình học Oxyz:** Khoảng cách từ $M(x_0;y_0;z_0)$ tới $(P): Ax+By+Cz+D=0$ là $d = \\frac{|Ax_0+By_0+Cz_0+D|}{\\sqrt{A^2+B^2+C^2}}$."} />
                      </div>
                    </div>
                  )
                ) : (
                  (() => {
                    const matched = gradeInfographics.filter((item) => String(item.grade) === String(exam.meta.grade));
                    const displayList = matched.length > 0 ? matched : gradeInfographics;
                    return displayList.length === 0 ? (
                      <div className="py-12 text-center text-xs text-slate-400">
                        Chưa có Infographic cho Khối {exam.meta.grade}. Thầy/Cô có thể tải lên tại mục Kho Đề & Infographic!
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {matched.length === 0 && (
                          <div className="text-xs text-amber-700 dark:text-amber-300 font-semibold bg-amber-50 dark:bg-amber-950/30 px-3 py-2 rounded-xl">
                            Chưa có Infographic riêng của Khối {exam.meta.grade} — đang hiển thị toàn bộ {displayList.length} Infographic Toán 6–12.
                          </div>
                        )}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {displayList.map((inf) => (
                            <button
                              key={inf.id}
                              type="button"
                              onClick={() => setZoomInfoImg(inf)}
                              className="text-left rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden bg-slate-50 dark:bg-slate-950 hover:border-indigo-500 transition group"
                            >
                              <div className="aspect-video bg-slate-200 dark:bg-slate-800 overflow-hidden">
                                <img
                                  src={optimizeMediaUrl(inf.imageUrl)}
                                  alt={inf.title}
                                  className="w-full h-full object-cover group-hover:scale-105 transition"
                                  loading="lazy"
                                />
                              </div>
                              <div className="p-3 space-y-0.5">
                                <div className="text-[11px] font-extrabold text-indigo-600">Toán {inf.grade} {inf.lessonCode ? `• ${inf.lessonCode}` : ''}</div>
                                <div className="text-xs font-bold text-slate-900 dark:text-white line-clamp-2">{inf.title}</div>
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })()
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Zoom Lightbox for Infographic inside Exam Room */}
      {zoomInfoImg &&
        createPortal(
          <div
            className="fixed inset-0 z-[10000] bg-slate-950/90 backdrop-blur-md flex flex-col items-center justify-center p-4"
            onClick={() => setZoomInfoImg(null)}
          >
            <div className="max-w-5xl w-full flex items-center justify-between text-white mb-3" onClick={(e) => e.stopPropagation()}>
              <div className="font-extrabold text-sm truncate">{zoomInfoImg.title}</div>
              <button type="button" onClick={() => setZoomInfoImg(null)} className="px-3 py-1.5 rounded-xl bg-rose-600 text-xs font-bold">
                Đóng ảnh
              </button>
            </div>
            <img
              src={optimizeMediaUrl(zoomInfoImg.imageUrl)}
              alt={zoomInfoImg.title}
              className="max-h-[82vh] max-w-full rounded-2xl shadow-2xl object-contain"
              onClick={(e) => e.stopPropagation()}
            />
          </div>,
          document.body
        )}
    </div>
  );
};
