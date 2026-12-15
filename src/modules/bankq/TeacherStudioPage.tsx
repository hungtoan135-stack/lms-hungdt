import React, { useMemo, useState } from 'react';
import {
  Plus,
  Trash2,
  Sparkles,
  CloudUpload,
  Gamepad2,
  Printer,
  FileCode2,
  Eye,
  MonitorPlay,
  Database,
  BookOpen,
  ShieldAlert,
  Users,
  Code2,
  Image as ImageIcon,
  Wand2,
  Upload,
  Download,
  CheckCircle2,
  AlertTriangle,
  Search,
  KeyRound,
  FolderOpen,
  BarChart3,
  RefreshCw,
  Maximize2,
  Pencil,
  Lightbulb,
  Lock,
  ShieldCheck,
  Box,
  Send,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { MathContent, QuestionImageView } from '@/components/MathContent';
import { ExamDispatchModal } from '@/components/ExamDispatchModal';
import { InteractivePlotView, InteractiveSolidView } from '@/components/InteractiveFigure';
import { MathVisualStudioModal } from './MathVisualStudioModal';
import { CV7991ExportModal } from './CV7991ExportModal';
import { QuestionPreviewModal } from './QuestionPreviewModal';
import { TeacherCloudBankTab } from './TeacherCloudBankTab';
import { TeacherResultsAnalyticsTab } from './TeacherResultsAnalyticsTab';
import { TeacherPermissionsTab } from './TeacherPermissionsTab';
import { TeacherPresentationTab } from './TeacherPresentationTab';
import { TeacherTheoryStudioTab } from './TeacherTheoryStudioTab';
import { TeacherImportAiModal, type ImportTab } from './TeacherImportAiModal';
import type { AiPromptMode } from '@core/ai-prompt-engine';
import { exportQuestionsToExcel15Cols } from '@core/excel-question-io';
import { downloadStudentTemplateXlsx, parseStudentsFromWorkbook } from '@core/account-excel-io';
import { InfographicGalleryPanel } from '@modules/library/InfographicGalleryPanel';
import { TBSDAL, uploadImageToCloudinary } from '@core/firebase-dal';
import { resolveCorrectOptionIndex } from '@core/grading-engine';
import { examToCanonicalQuestions, parseAnyInputToExam, validateExamPackage } from '@core/question-adapter';
import { navigateToSubApp, stage3DStageHandoff, stageExamHandoff, stageGameDeckHandoff } from '@core/sync-bus';
import { searchMathIdTaxonomy } from '@core/math-id-bridge';
import { stripOptionPrefix } from '@math/math-renderer';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { useAuthStore } from '@/stores/auth-store';
import { audioEngine } from '@core/audio-engine';
import type { CognitiveLevel, InfographicItem, StudentRecord, TBSQuestion } from '@core/types';

type StudioTab =
  | 'round1'
  | 'round2'
  | 'round3'
  | 'round4'
  | 'theory'
  | 'infographics'
  | 'presentation'
  | 'qbank'
  | 'bank'
  | 'results'
  | 'students'
  | 'fix_errors'
  | 'permissions'
  | 'json';

const LEVELS: CognitiveLevel[] = ['Nhận biết', 'Thông hiểu', 'Vận dụng', 'Vận dụng cao'];

export interface TeacherStudioPageProps {
  onSwitchToLatex?: () => void;
}

export const TeacherStudioPage: React.FC<TeacherStudioPageProps> = ({ onSwitchToLatex }) => {
  const { session, loginAsTeacherPin, loginAsGoogleTeacher } = useAuthStore();
  const [gatePin, setGatePin] = useState('');
  const [gateBusy, setGateBusy] = useState(false);
  const [gateError, setGateError] = useState('');
  const {
    activeExam,
    setActiveExam,
    updateActiveExamMeta,
    bankQuestions,
    addBankQuestions,
    updateBankQuestion,
    deleteBankQuestion,
    sendActiveExamToGame,
    toast,
  } = useWorkspaceStore();

  const [tab, setTab] = useState<StudioTab>('round1');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [visualModalOpen, setVisualModalOpen] = useState(false);
  const [cv7991Open, setCv7991Open] = useState(false);
  const [dispatchOpen, setDispatchOpen] = useState(false);
  const [previewState, setPreviewState] = useState<
    | null
    | { mode: 'exam'; roundKey: 'round1' | 'round2' | 'round3' | 'round4'; idx: number; editMode?: boolean }
    | { mode: 'bank'; idx: number; editMode?: boolean }
  >(null);
  const [importModalCfg, setImportModalCfg] = useState<{
    open: boolean;
    initialTab: ImportTab;
    initialAiMode: AiPromptMode;
    defaultSaveToBank: boolean;
  }>({
    open: false,
    initialTab: 'ai',
    initialAiMode: 'formal',
    defaultSaveToBank: false,
  });
  const [idPickerQuery, setIdPickerQuery] = useState('');
  const [idPickerOpen, setIdPickerOpen] = useState(false);

  // Bank & Custom Matrix Builder
  const [bankQuery, setBankQuery] = useState('');
  const [bankTypeFilter, setBankTypeFilter] = useState('ALL');
  const [bankGradeFilter, setBankGradeFilter] = useState('ALL');
  const [bankLevelFilter, setBankLevelFilter] = useState('ALL');
  const [syncingBank, setSyncingBank] = useState(false);
  const [matrixCfg, setMatrixCfg] = useState({ mc: 12, tf: 4, sa: 6, grade: 'ALL' });

  // Infographics tab state
  const [studioInfographics, setStudioInfographics] = useState<InfographicItem[]>([]);

  // Students CRUD
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [stuSearch, setStuSearch] = useState('');
  const [stuClassFilter, setStuClassFilter] = useState('ALL');
  const [newStu, setNewStu] = useState({ id: '', name: '', cls: '12A1', pass: '123456' });

  // Cloud & JSON
  const [publishing, setPublishing] = useState(false);
  const [rawJsonDraft, setRawJsonDraft] = useState('');

  const loadStudentsFromCloud = async () => {
    setLoadingStudents(true);
    try {
      const list = await TBSDAL.listStudents();
      setStudents(list);
    } catch {
      toast('Không tải được danh sách học sinh từ Cloud.', 'warning');
    } finally {
      setLoadingStudents(false);
    }
  };

  const syncQuestionBankCloud = async () => {
    setSyncingBank(true);
    try {
      const cloudQs = await TBSDAL.listBankQuestions();
      if (cloudQs.length > 0) {
        addBankQuestions(cloudQs);
        toast(`Đã đồng bộ ${cloudQs.length} câu hỏi từ Cloud về Ngân hàng Hợp nhất!`, 'success');
      } else {
        toast('Ngân hàng Cloud hiện chưa có câu hỏi bổ sung.', 'info');
      }
    } catch {
      toast('Lỗi đồng bộ Ngân hàng câu hỏi từ Cloud.', 'warning');
    } finally {
      setSyncingBank(false);
    }
  };

  const createBlankExam = () => {
    setActiveExam({
      meta: {
        title: `Đề Kiểm Tra Toán (${new Date().toLocaleDateString('vi-VN')})`,
        grade: activeExam.meta.grade || '12',
        subject: 'Toán',
        folder: `TOAN ${activeExam.meta.grade || '12'}`,
        timeLimit: 90,
        examMode: 'practice',
        updatedAt: new Date().toISOString(),
      },
      round1: [],
      round2: [],
      round3: [],
      round4: [],
    });
    setTab('round1');
    setSelectedIdx(0);
    toast('Đã tạo khung đề trắng mới sẵn sàng soạn thảo!', 'success');
  };

  const activeRoundKey: 'round1' | 'round2' | 'round3' | 'round4' =
    tab === 'round1' || tab === 'round2' || tab === 'round3' || tab === 'round4' ? tab : 'round1';
  const currentList = activeExam[activeRoundKey] || [];
  const activeQ: TBSQuestion | undefined = currentList[selectedIdx];
  const issues = useMemo(() => validateExamPackage(activeExam), [activeExam]);

  const updateQuestion = (patch: Partial<TBSQuestion>) => {
    if (!activeQ) return;
    const nextList = currentList.map((q, idx) => (idx === selectedIdx ? { ...q, ...patch } : q));
    setActiveExam({ ...activeExam, [activeRoundKey]: nextList });
  };

  const addNewQuestion = () => {
    const id = `Q_${activeRoundKey}_${Date.now()}`;
    const q: TBSQuestion =
      activeRoundKey === 'round1'
        ? { id, type: 'MC', grade: activeExam.meta.grade, level: 'Thông hiểu', text: 'Nội dung câu hỏi trắc nghiệm mới ($x^2 - 1 = 0$)...', options: ['A. $1$', 'B. $2$', 'C. $3$', 'D. $4$'], answer: 'A', correctIndex: 0, points: 0.25 }
        : activeRoundKey === 'round2'
          ? {
              id,
              type: 'TF',
              grade: activeExam.meta.grade,
              level: 'Thông hiểu',
              text: 'Xét hàm số $y = f(x)$. Các mệnh đề sau đúng hay sai?',
              statements: [
                { id: 'a', label: 'a', text: 'Mệnh đề a', isTrue: true },
                { id: 'b', label: 'b', text: 'Mệnh đề b', isTrue: false },
                { id: 'c', label: 'c', text: 'Mệnh đề c', isTrue: true },
                { id: 'd', label: 'd', text: 'Mệnh đề d', isTrue: false },
              ],
              answer: 'ĐSĐS',
              points: 1.0,
            }
          : activeRoundKey === 'round4'
            ? {
                id,
                type: 'LA',
                grade: activeExam.meta.grade,
                level: 'Vận dụng',
                text: 'Giải bài toán tự luận sau và chụp ảnh bài làm nộp lên hệ thống...',
                rubric: 'Bước 1 (0,5đ): Thiết lập phương trình.\nBước 2 (0,5đ): Giải và kết luận.',
                maxScore: 1.0,
                points: 1.0,
              }
            : { id, type: 'SA', grade: activeExam.meta.grade, level: 'Vận dụng', text: 'Tính giá trị biểu thức...', answer: '0', points: 0.5 };
    const nextList = [...currentList, q];
    setActiveExam({ ...activeExam, [activeRoundKey]: nextList });
    setSelectedIdx(nextList.length - 1);
  };

  const deleteQuestionAt = (roundKey: 'round1' | 'round2' | 'round3' | 'round4', idx: number) => {
    const list = activeExam[roundKey] || [];
    const target = list[idx];
    if (!target) return;
    if (!window.confirm(`Xóa Câu ${idx + 1} khỏi đề thi đang biên soạn?`)) return;
    const nextList = list.filter((_, i) => i !== idx);
    setActiveExam({ ...activeExam, [roundKey]: nextList });
    if (roundKey === activeRoundKey) {
      setSelectedIdx(Math.max(0, Math.min(selectedIdx, nextList.length - 1)));
    }
    toast(`Đã xóa Câu ${idx + 1} khỏi đề đang soạn.`, 'info');
  };

  const deleteSelectedQuestion = () => {
    if (!activeQ) return;
    deleteQuestionAt(activeRoundKey, selectedIdx);
  };

  const handleSaveBankQuestion = async (updated: TBSQuestion) => {
    updateBankQuestion(updated.id, updated);
    await TBSDAL.saveQuestionsToBank([updated]).catch(() => {});
    toast('Đã cập nhật câu hỏi trong Ngân hàng Hợp nhất!', 'success');
  };

  const handleDeleteBankQuestion = async (q: TBSQuestion) => {
    if (!window.confirm(`Xóa vĩnh viễn câu hỏi này khỏi Ngân hàng câu hỏi?\n"${q.text.slice(0, 80)}..."`)) return;
    deleteBankQuestion(q.id);
    await TBSDAL.deleteBankQuestion(q.id).catch(() => {});
    toast('Đã xóa câu hỏi khỏi Ngân hàng Hợp nhất.', 'info');
  };

  const handlePublishCloud = async () => {
    setPublishing(true);
    try {
      const code = await TBSDAL.publishExam(activeExam);
      updateActiveExamMeta({ code });
      toast(`Đã xuất bản đề thi thành công! Mã đề: ${code} (đã tách bảng đáp án chuẩn xác)`, 'success');
    } catch (err) {
      toast(`Xuất bản Cloud gặp lỗi quyền/mạng (đã lưu bộ nhớ đệm cục bộ): ${err instanceof Error ? err.message : ''}`, 'warning');
    } finally {
      setPublishing(false);
    }
  };

  const handleUploadImage = async (file: File) => {
    try {
      const url = await uploadImageToCloudinary(file);
      updateQuestion({ image: url });
      toast('Đã tải ảnh lên Cloudinary siêu tốc!', 'success');
    } catch {
      const reader = new FileReader();
      reader.onload = () => {
        updateQuestion({ image: String(reader.result || '') });
        toast('Đang ngoại tuyến — đã nhúng ảnh cục bộ.', 'info');
      };
      reader.readAsDataURL(file);
    }
  };

  const handleImportStudentsExcel = async (file: File) => {
    try {
      const buf = await file.arrayBuffer();
      const res = await parseStudentsFromWorkbook(buf);
      if (!res.students.length) {
        toast(res.warnings[0] || 'Không tìm thấy dòng học sinh hợp lệ (cần cột MaHS/HoTen).', 'warning');
        return;
      }
      setStudents((prev) => {
        const map = new Map(prev.map((s) => [s.id, s]));
        res.students.forEach((p) => map.set(p.id, p));
        return Array.from(map.values());
      });
      try {
        await TBSDAL.saveStudentsBatch(res.students);
        toast(
          `Đã cấp/đồng bộ ${res.students.length} học sinh (${res.classesFound.length} lớp • mật khẩu SHA-256) lên Cloud + IndexedDB!`,
          'success'
        );
      } catch {
        toast(`Đã nhập ${res.students.length} học sinh cục bộ (ngoại tuyến Cloud).`, 'warning');
      }
    } catch {
      toast('Lỗi đọc tệp Excel/CSV danh sách học sinh.', 'error');
    }
  };

  const filteredBank = useMemo(() => {
    const q = bankQuery.toLowerCase();
    return bankQuestions.filter((item) => {
      if (bankTypeFilter !== 'ALL' && item.type !== bankTypeFilter) return false;
      if (bankGradeFilter !== 'ALL' && item.grade !== bankGradeFilter) return false;
      if (bankLevelFilter !== 'ALL' && item.level !== bankLevelFilter) return false;
      if (q && !`${item.text} ${item.topic || ''} ${item.chapter || ''} ${item.nationalId || ''}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [bankQuestions, bankQuery, bankTypeFilter, bankGradeFilter, bankLevelFilter]);

  const drawMatrixFromBank = () => {
    const pool =
      matrixCfg.grade === 'ALL'
        ? bankQuestions
        : bankQuestions.filter((q) => String(q.grade) === String(matrixCfg.grade));
    const pick = (t: TBSQuestion['type'], n: number) =>
      pool
        .filter((q) => q.type === t)
        .sort(() => Math.random() - 0.5)
        .slice(0, Math.max(0, n));
    const r1 = pick('MC', matrixCfg.mc);
    const r2 = pick('TF', matrixCfg.tf);
    const r3 = pick('SA', matrixCfg.sa);
    setActiveExam({
      ...activeExam,
      meta: {
        ...activeExam.meta,
        code: undefined,
        grade: matrixCfg.grade === 'ALL' ? activeExam.meta.grade : matrixCfg.grade,
        title: `Đề Rút Ma Trận GDPT 2018 (${new Date().toLocaleDateString('vi-VN')})`,
      },
      round1: r1,
      round2: r2,
      round3: r3,
    });
    setTab('round1');
    toast(
      `Đã rút Ma trận tùy chỉnh (${r1.length} P.I • ${r2.length} P.II • ${r3.length} P.III)!`,
      'success'
    );
  };

  const uniqueStuClasses = useMemo(
    () => Array.from(new Set(students.map((s) => s.cls).filter(Boolean))).sort(),
    [students]
  );

  const filteredStudents = useMemo(() => {
    const q = stuSearch.trim().toLowerCase();
    return students.filter((s) => {
      if (stuClassFilter !== 'ALL' && s.cls !== stuClassFilter) return false;
      if (q && !`${s.id} ${s.name} ${s.cls}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [students, stuSearch, stuClassFilter]);

  const idResults = useMemo(() => (idPickerOpen ? searchMathIdTaxonomy(idPickerQuery, activeExam.meta.grade, 24) : []), [idPickerOpen, idPickerQuery, activeExam.meta.grade]);

  const isAuthorizedTeacher = session?.role === 'teacher' || session?.role === 'superadmin';

  const handleTeacherGatePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gatePin.trim()) return;
    setGateBusy(true);
    setGateError('');
    try {
      const ok = await loginAsTeacherPin(gatePin);
      if (ok) {
        try {
          await TBSDAL.signInWithPinToken(gatePin);
        } catch {}
        audioEngine.play('correct');
        toast('Đã xác thực Giáo viên thành công!', 'success');
        setGatePin('');
      } else {
        audioEngine.play('wrong');
        setGateError('Mã PIN Giáo viên không chính xác.');
      }
    } finally {
      setGateBusy(false);
    }
  };

  const handleTeacherGateGoogle = async () => {
    setGateBusy(true);
    setGateError('');
    try {
      const cred = await TBSDAL.signInWithGoogle();
      if (cred.user.email) {
        loginAsGoogleTeacher(cred.user.email, cred.user.displayName || cred.user.email);
        toast(`Xin chào ${cred.user.displayName || cred.user.email}!`, 'success');
      }
    } catch (err) {
      setGateError(err instanceof Error ? err.message : 'Đăng nhập Google thất bại.');
    } finally {
      setGateBusy(false);
    }
  };

  if (!isAuthorizedTeacher) {
    return (
      <div className="max-w-md mx-auto my-8 tbs-glass rounded-3xl p-7 shadow-xl border border-indigo-200/80 dark:border-indigo-900 space-y-5">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-900 dark:text-white">Khu Vực Dành Riêng Cho Giáo Viên</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Vui lòng xác thực tài khoản Giáo viên / Quản trị để mở <strong>Studio GV</strong>, ngân hàng đề, đáp án và quản lý điểm.
            </p>
          </div>
        </div>

        {session?.role === 'student' && (
          <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200">
            Bạn đang đăng nhập với vai trò <strong>Học sinh ({session.displayName})</strong> nên không có quyền truy cập Studio Giáo viên.
          </div>
        )}

        <form onSubmit={handleTeacherGatePin} className="space-y-3">
          <div>
            <label className="block text-xs font-bold mb-1">Mã PIN Giáo viên</label>
            <input
              type="password"
              value={gatePin}
              onChange={(e) => {
                setGatePin(e.target.value);
                setGateError('');
              }}
              placeholder="Nhập mã PIN Giáo viên..."
              required
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            />
          </div>
          {gateError && (
            <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs font-bold text-rose-600 dark:text-rose-300">
              {gateError}
            </div>
          )}
          <button
            type="submit"
            disabled={gateBusy}
            className="w-full py-2.5 rounded-xl text-sm font-extrabold tbs-btn-primary disabled:opacity-50"
          >
            {gateBusy ? 'Đang xác thực...' : 'Mở Khóa Studio Giáo Viên'}
          </button>
        </form>

        <div className="relative text-center text-xs text-slate-400">hoặc</div>

        <button
          type="button"
          onClick={handleTeacherGateGoogle}
          disabled={gateBusy}
          className="w-full py-2.5 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
        >
          Đăng nhập Google Giáo viên (Firebase Auth)
        </button>

        <button
          type="button"
          onClick={() => navigateToSubApp('exam')}
          className="w-full py-2 rounded-xl text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
        >
          ← Quay về Phòng Thi Học Sinh
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top 1-Click Unified Studio Action Bar */}
      <div className="tbs-glass rounded-2xl p-3.5 sm:px-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`text-[11px] font-mono font-extrabold px-2.5 py-1 rounded-lg ${
              activeExam.meta.code
                ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-200'
                : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-200'
            }`}
            title={activeExam.meta.code ? 'Đang chỉnh sửa mã đề Cloud (bấm Xuất bản sẽ ghi đè)' : 'Đề mới chưa xuất bản'}
          >
            {activeExam.meta.code ? `Mã: ${activeExam.meta.code}` : 'Đề mới'}
          </span>
          <input
            value={activeExam.meta.title}
            onChange={(e) => updateActiveExamMeta({ title: e.target.value })}
            className="font-extrabold text-sm sm:text-base bg-transparent border-b border-transparent hover:border-slate-300 focus:border-indigo-500 outline-none px-1 min-w-[200px]"
          />
          <select
            value={activeExam.meta.grade}
            onChange={(e) => updateActiveExamMeta({ grade: e.target.value })}
            className="text-xs font-bold px-2 py-1 rounded-lg border dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            {['6', '7', '8', '9', '10', '11', '12'].map((g) => (
              <option key={g} value={g}>Khối {g}</option>
            ))}
          </select>
          <select
            value={activeExam.meta.examMode}
            onChange={(e) => updateActiveExamMeta({ examMode: e.target.value as 'practice' | 'exam' })}
            className="text-xs font-bold px-2 py-1 rounded-lg border dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            <option value="practice">Chế độ Tự luyện</option>
            <option value="exam">Thi nghiêm túc (Tách đáp án)</option>
          </select>
          <label
            className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-lg border cursor-pointer select-none transition ${
              activeExam.meta.requireAccount
                ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-400 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
            title="Khi bật, học sinh bắt buộc phải đăng nhập bằng tài khoản (Mã HS + Mật khẩu) do Giáo viên cấp mới được vào thi"
          >
            <input
              type="checkbox"
              checked={Boolean(activeExam.meta.requireAccount)}
              onChange={(e) => updateActiveExamMeta({ requireAccount: e.target.checked })}
              className="rounded accent-emerald-600"
            />
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>Yêu cầu tài khoản HS</span>
          </label>
        </div>

        {/* 1-Click Cross-Module Ecosystem Buttons */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              setImportModalCfg({
                open: true,
                initialTab: 'ai',
                initialAiMode: 'formal',
                defaultSaveToBank: false,
              })
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold bg-gradient-to-r from-violet-600 to-purple-600 hover:brightness-110 text-white shadow-sm"
          >
            <Sparkles className="w-3.5 h-3.5" /> Nhập Đề / AI / LaTeX
          </button>
          <button type="button" onClick={() => setCv7991Open(true)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold bg-gradient-to-r from-blue-600 to-sky-500 hover:brightness-110 text-white shadow-sm">
            <Printer className="w-3.5 h-3.5" /> Xuất CV 7991 / Word / ZIP
          </button>
          <button
            type="button"
            onClick={() => {
              sendActiveExamToGame();
              stageGameDeckHandoff(examToCanonicalQuestions(activeExam), activeExam.meta.title);
              navigateToSubApp('arena', { source: 'edumath' });
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold tbs-btn-emerald"
          >
            <Gamepad2 className="w-3.5 h-3.5" /> Đưa sang 14 Game
          </button>
          <button
            type="button"
            onClick={() => {
              const all = examToCanonicalQuestions(activeExam);
              stage3DStageHandoff({
                title: activeExam.meta.title,
                grade: activeExam.meta.grade || '12',
                questions: all,
              });
              navigateToSubApp('arena', { mode: '3d', source: 'bankq' });
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold bg-gradient-to-r from-cyan-600 to-teal-600 hover:brightness-110 text-white shadow-sm"
            title="Biến đề thi này thành chặng đua 3D trong MathForge 3D"
          >
            <Box className="w-3.5 h-3.5" /> Đấu trường 3D
          </button>
          <button
            type="button"
            onClick={() => {
              if (onSwitchToLatex) onSwitchToLatex();
              else navigateToSubApp('bankq', { tab: 'latex' });
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border-2 border-amber-500/70 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950"
          >
            <FileCode2 className="w-3.5 h-3.5" /> LaTeX Pro
          </button>
          <button
            type="button"
            onClick={() => {
              stageExamHandoff(activeExam);
              navigateToSubApp('exam', { from: 'handoff' });
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border-2 border-indigo-500/70 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950"
          >
            <Eye className="w-3.5 h-3.5" /> Thi thử
          </button>
          <button
            type="button"
            disabled={publishing}
            onClick={handlePublishCloud}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-extrabold tbs-btn-primary"
          >
            <CloudUpload className="w-3.5 h-3.5" /> {publishing ? 'Đang xuất bản...' : 'Xuất bản Cloud'}
          </button>
          <button
            type="button"
            onClick={() => setDispatchOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-extrabold bg-gradient-to-r from-blue-600 to-sky-500 hover:brightness-110 text-white shadow-sm"
            title="Gửi mã đề & đường link thi trực tiếp qua Zalo hoặc Email cho Học sinh / Phụ huynh / Giáo viên"
          >
            <Send className="w-3.5 h-3.5" /> Phát Đề Zalo / Email
          </button>
        </div>
      </div>

      {/* Live GDPT 2018 Score & Health Telemetry Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
        <div className="tbs-glass rounded-xl px-3.5 py-2.5 flex items-center justify-between">
          <span className="font-semibold text-slate-500">Phần I (TN)</span>
          <strong className="text-sky-600 dark:text-sky-400">
            {activeExam.round1.length} câu ({(activeExam.round1.length * 0.25).toFixed(2)}đ)
          </strong>
        </div>
        <div className="tbs-glass rounded-xl px-3.5 py-2.5 flex items-center justify-between">
          <span className="font-semibold text-slate-500">Phần II (Đ/S)</span>
          <strong className="text-purple-600 dark:text-purple-400">
            {activeExam.round2.length} câu ({(activeExam.round2.length * 1.0).toFixed(2)}đ)
          </strong>
        </div>
        <div className="tbs-glass rounded-xl px-3.5 py-2.5 flex items-center justify-between">
          <span className="font-semibold text-slate-500">Phần III (TLN)</span>
          <strong className="text-amber-600 dark:text-amber-400">
            {activeExam.round3.length} câu ({(activeExam.round3.length * 0.5).toFixed(2)}đ)
          </strong>
        </div>
        <div className="tbs-glass rounded-xl px-3.5 py-2.5 flex items-center justify-between">
          <span className="font-semibold text-slate-500">Tổng điểm / Lỗi</span>
          <strong className={issues.length === 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600'}>
            {(activeExam.round1.length * 0.25 + activeExam.round2.length + activeExam.round3.length * 0.5).toFixed(2)}đ • {issues.length} lỗi
          </strong>
        </div>
      </div>

      {/* Studio Navigation Tabs (Full 13 Unified Tabs — V3 Parity & Beyond) */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['round1', `P.I Trắc nghiệm (${activeExam.round1.length})`, CheckCircle2],
            ['round2', `P.II Đúng/Sai (${activeExam.round2.length})`, CheckCircle2],
            ['round3', `P.III Trả lời ngắn (${activeExam.round3.length})`, CheckCircle2],
            ['round4', `P.IV Tự luận (${(activeExam.round4 || []).length})`, Pencil],
            ['theory', 'Lý thuyết & Bài giảng', BookOpen],
            ['infographics', 'Infographic 6–12', ImageIcon],
            ['presentation', 'Trình chiếu', MonitorPlay],
            ['qbank', `Ngân hàng & Ma trận (${bankQuestions.length})`, Database],
            ['bank', 'Kho Đề Lưu Cloud', FolderOpen],
            ['results', 'Quản Lý Điểm', BarChart3],
            ['students', 'Học sinh & Lớp', Users],
            ['fix_errors', `Kiểm lỗi (${issues.length})`, ShieldAlert],
            ['permissions', 'Phân quyền & PIN', KeyRound],
            ['json', 'Raw JSON', Code2],
          ] as Array<[StudioTab, string, React.ElementType]>
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setTab(id);
              setSelectedIdx(0);
              if (id === 'json') setRawJsonDraft(JSON.stringify(activeExam, null, 2));
              if (id === 'students' && students.length === 0) loadStudentsFromCloud();
              if (id === 'infographics' && studioInfographics.length === 0) {
                TBSDAL.listInfographics().then(setStudioInfographics).catch(() => {});
              }
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition ${
              tab === id ? 'tbs-btn-primary shadow' : 'tbs-glass hover:border-indigo-400'
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" /> {label}
          </button>
        ))}
      </div>

      {/* TABS 1-4: MASTER-DETAIL QUESTION EDITOR */}
      {(tab === 'round1' || tab === 'round2' || tab === 'round3' || tab === 'round4') && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Question List */}
          <div className="lg:col-span-3 tbs-glass rounded-2xl p-3 space-y-2 max-h-[74vh] overflow-y-auto">
            <button type="button" onClick={addNewQuestion} className="w-full py-2 rounded-xl text-xs font-bold tbs-btn-primary flex items-center justify-center gap-1">
              <Plus className="w-4 h-4" /> Thêm câu hỏi mới
            </button>
            {currentList.map((q, idx) => (
              <div
                key={q.id}
                onClick={() => setSelectedIdx(idx)}
                className={`w-full p-2.5 rounded-xl text-left text-xs border transition cursor-pointer group ${
                  idx === selectedIdx
                    ? 'border-indigo-600 bg-indigo-50/90 dark:bg-indigo-950/60'
                    : 'border-slate-200 dark:border-slate-800 hover:border-indigo-300'
                }`}
              >
                <div className="flex items-center justify-between gap-1 font-bold mb-1">
                  <div className="flex items-center gap-1 min-w-0">
                    <span>Câu {idx + 1}</span>
                    {q.plot && <span className="px-1 py-0.5 rounded bg-blue-100 text-blue-700 text-[9px]">2D</span>}
                    {q.solid && <span className="px-1 py-0.5 rounded bg-emerald-100 text-emerald-700 text-[9px]">3D</span>}
                    {q.hints?.length ? <span className="px-1 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px]">💡</span> : null}
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedIdx(idx);
                        setPreviewState({ mode: 'exam', roundKey: activeRoundKey, idx });
                      }}
                      className="p-1 rounded-lg text-indigo-600 hover:bg-indigo-100 dark:hover:bg-indigo-900/60"
                      title="Xem trước phóng to câu này"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteQuestionAt(activeRoundKey, idx);
                      }}
                      className="p-1 rounded-lg text-rose-500 hover:bg-rose-100 dark:hover:bg-rose-900/60"
                      title="Xóa câu này"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="line-clamp-2 text-slate-600 dark:text-slate-400">{q.text}</div>
              </div>
            ))}
          </div>

          {/* Right Split Editor + Live Preview */}
          <div className="lg:col-span-9 tbs-glass rounded-2xl p-5 space-y-4">
            {!activeQ ? (
              <div className="py-16 text-center text-slate-400 text-sm">Chưa có câu hỏi trong phần này. Hãy bấm "Thêm câu hỏi mới" hoặc "Nhập Đề / AI".</div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={activeQ.level}
                      onChange={(e) => updateQuestion({ level: e.target.value as CognitiveLevel })}
                      className="text-xs font-bold px-2.5 py-1.5 rounded-lg border dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      {LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
                    </select>
                    <button
                      type="button"
                      onClick={() => setIdPickerOpen((v) => !v)}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold bg-amber-100 text-amber-900"
                    >
                      {activeQ.nationalId || '+ Gắn Mã ID Toán 6–12'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setVisualModalOpen(true)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-indigo-100 text-indigo-700 hover:bg-indigo-200"
                    >
                      <Wand2 className="w-3.5 h-3.5" /> Math Visual Studio (2D/3D/BBT)
                    </button>
                    <label className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-100 text-emerald-800 cursor-pointer">
                      <ImageIcon className="w-3.5 h-3.5" /> Tải ảnh Cloudinary
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && handleUploadImage(e.target.files[0])} />
                    </label>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPreviewState({ mode: 'exam', roundKey: activeRoundKey, idx: selectedIdx })}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-extrabold tbs-btn-primary"
                      title="Xem trước toàn bộ câu hỏi (đáp án, đồ thị 2D/3D, gợi ý, lời giải)"
                    >
                      <Eye className="w-3.5 h-3.5" /> Xem trước câu
                    </button>
                    <button type="button" onClick={deleteSelectedQuestion} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50">
                      <Trash2 className="w-3.5 h-3.5" /> Xóa câu
                    </button>
                  </div>
                </div>

                {/* Inline Math ID Picker */}
                {idPickerOpen && (
                  <div className="p-3 rounded-xl border border-amber-300 bg-amber-50/70 dark:bg-amber-950/30 space-y-2">
                    <input
                      value={idPickerQuery}
                      onChange={(e) => setIdPickerQuery(e.target.value)}
                      placeholder="Tìm theo tên bài, chương hoặc mã ID (VD: cực trị, tích phân, Oxyz)..."
                      className="w-full px-3 py-1.5 rounded-lg border text-xs bg-white dark:bg-slate-900"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-40 overflow-y-auto">
                      {idResults.map((r) => (
                        <button
                          key={r.standardId}
                          type="button"
                          onClick={() => {
                            updateQuestion({ nationalId: r.standardId, legacyLatexId: r.legacyLatexId, chapter: r.chapterName, lesson: r.lessonName, topic: `${r.standardId} ${r.lessonName}` });
                            setIdPickerOpen(false);
                          }}
                          className="text-left p-2 rounded-lg bg-white dark:bg-slate-900 border hover:border-indigo-500 text-[11px]"
                        >
                          <strong className="font-mono text-indigo-600">{r.standardId}</strong> — {r.lessonName} ({r.typeName})
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                  {/* Left: Inputs */}
                  <div className="space-y-3 text-xs">
                    <div>
                      <label className="font-bold block mb-1">Nội dung câu hỏi (LaTeX $...$, \begin&#123;tkztab&#125;, \begin&#123;tabular&#125;)</label>
                      <textarea
                        rows={4}
                        value={activeQ.text}
                        onChange={(e) => updateQuestion({ text: e.target.value })}
                        className="w-full p-3 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs"
                      />
                    </div>

                    {tab === 'round1' && (
                      <div className="space-y-2">
                        <div className="font-bold">4 Phương án & Chọn Đáp án đúng:</div>
                        {(activeQ.options || ['', '', '', '']).map((opt, oi) => (
                          <div key={oi} className="flex items-center gap-2">
                            <input
                              type="radio"
                              name="correct_r1"
                              checked={(activeQ.correctIndex ?? 0) === oi}
                              onChange={() => updateQuestion({ correctIndex: oi, answer: ['A', 'B', 'C', 'D'][oi] })}
                            />
                            <span className="font-black w-5">{['A', 'B', 'C', 'D'][oi]}.</span>
                            <input
                              value={opt}
                              onChange={(e) => {
                                const next = [...(activeQ.options || ['', '', '', ''])];
                                next[oi] = e.target.value;
                                updateQuestion({ options: next });
                              }}
                              className="flex-1 px-2.5 py-1.5 rounded-lg border dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    {tab === 'round2' && (
                      <div className="space-y-2">
                        <div className="font-bold">4 Mệnh đề Đúng / Sai:</div>
                        {(activeQ.statements || []).map((st, si) => (
                          <div key={si} className="flex items-center gap-2">
                            <span className="font-black w-5">{['a', 'b', 'c', 'd'][si]})</span>
                            <input
                              value={st.text}
                              onChange={(e) => {
                                const next = (activeQ.statements || []).map((x, i) => (i === si ? { ...x, text: e.target.value } : x));
                                updateQuestion({ statements: next });
                              }}
                              className="flex-1 px-2.5 py-1.5 rounded-lg border dark:border-slate-700 bg-white dark:bg-slate-900"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const next = (activeQ.statements || []).map((x, i) => (i === si ? { ...x, isTrue: !x.isTrue } : x));
                                updateQuestion({ statements: next, answer: next.map((x) => (x.isTrue ? 'Đ' : 'S')).join('') });
                              }}
                              className={`px-2.5 py-1 rounded-lg font-bold ${st.isTrue ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'}`}
                            >
                              {st.isTrue ? 'ĐÚNG' : 'SAI'}
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {tab === 'round3' && (
                      <div>
                        <label className="font-bold block mb-1">Đáp án chuẩn (hỗ trợ nhiều dạng cách nhau bởi `|` hoặc `;`)</label>
                        <input
                          value={activeQ.answer || ''}
                          onChange={(e) => updateQuestion({ answer: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold"
                        />
                      </div>
                    )}

                    {tab === 'round4' && (
                      <div className="space-y-2.5">
                        <div className="grid grid-cols-2 gap-2">
                          <label className="font-bold block">
                            Điểm tối đa câu tự luận
                            <input
                              type="number"
                              step="0.25"
                              min="0.25"
                              value={activeQ.maxScore ?? activeQ.points ?? 1}
                              onChange={(e) => {
                                const val = Number(e.target.value) || 1;
                                updateQuestion({ maxScore: val, points: val });
                              }}
                              className="w-full mt-1 px-3 py-2 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold"
                            />
                          </label>
                          <label className="font-bold block">
                            Mã Kỹ Năng Vá Gốc (LMS S01–S16)
                            <input
                              value={activeQ.skillId || ''}
                              onChange={(e) => updateQuestion({ skillId: e.target.value.trim().toUpperCase() || undefined })}
                              placeholder="VD: S07, S12"
                              className="w-full mt-1 px-3 py-2 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold"
                            />
                          </label>
                        </div>
                        <div>
                          <label className="font-bold block mb-1">Biểu điểm chấm Tự luận (Rubric từng bước cho GV)</label>
                          <textarea
                            rows={3}
                            value={activeQ.rubric || ''}
                            onChange={(e) => updateQuestion({ rubric: e.target.value })}
                            placeholder="VD: Bước 1 (0,25đ): Tìm TXĐ... Bước 2 (0,5đ): Đạo hàm..."
                            className="w-full p-2.5 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                          />
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="font-bold block mb-1">Gợi ý theo bậc (mỗi dòng 1 gợi ý)</label>
                      <textarea
                        rows={2}
                        value={(activeQ.hints || []).join('\n')}
                        onChange={(e) => updateQuestion({ hints: e.target.value.split('\n').filter((l) => l.trim()) })}
                        className="w-full p-2.5 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                      />
                    </div>

                    <div>
                      <label className="font-bold block mb-1">Lời giải chi tiết</label>
                      <textarea
                        rows={3}
                        value={activeQ.explanation || ''}
                        onChange={(e) => updateQuestion({ explanation: e.target.value })}
                        className="w-full p-2.5 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                      />
                    </div>
                  </div>

                  {/* Right: Instant Full KaTeX + Options + Interactive 2D/3D Live Preview */}
                  <div className="tbs-question-card rounded-2xl p-5 space-y-4">
                    <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200/80 dark:border-slate-800">
                      <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
                        Xem trước trực tiếp (&lt;1ms KaTeX + 2D/3D Live)
                      </span>
                      <button
                        type="button"
                        onClick={() => setPreviewState({ mode: 'exam', roundKey: activeRoundKey, idx: selectedIdx })}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-200 hover:bg-indigo-100"
                      >
                        <Maximize2 className="w-3.5 h-3.5" /> Phóng to
                      </button>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 space-y-3">
                      <MathContent content={activeQ.text} className="tbs-question-stem" />
                      {activeQ.image && <QuestionImageView image={activeQ.image} />}
                      {activeQ.plot && <InteractivePlotView config={activeQ.plot} height={240} />}
                      {activeQ.solid && <InteractiveSolidView config={activeQ.solid} height={240} />}
                    </div>

                    {activeQ.type === 'MC' && activeQ.options && activeQ.options.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {activeQ.options.map((opt, oi) => {
                          const isCorrect = resolveCorrectOptionIndex(activeQ) === oi;
                          return (
                            <div
                              key={oi}
                              className={`tbs-opt-card tbs-opt-${oi % 4} p-3 rounded-2xl flex items-center gap-2.5 ${
                                isCorrect ? 'ring-3 ring-emerald-500/75 !border-emerald-500' : ''
                              }`}
                            >
                              <span className="tbs-opt-key w-8 h-8 rounded-xl text-xs font-black flex items-center justify-center shrink-0">
                                {['A', 'B', 'C', 'D'][oi]}
                              </span>
                              <div className="min-w-0 flex-1">
                                <MathContent content={stripOptionPrefix(opt)} inline className="tbs-answer-text" />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {activeQ.type === 'TF' && activeQ.statements && activeQ.statements.length > 0 && (
                      <div className="space-y-2.5">
                        {activeQ.statements.map((st, si) => (
                          <div key={si} className="tbs-tf-card p-3 rounded-2xl flex items-start justify-between gap-2.5">
                            <div className="min-w-0 flex-1 flex items-start gap-2">
                              <span className="w-6 h-6 rounded-lg bg-indigo-600 text-white text-xs font-black flex items-center justify-center shrink-0 uppercase">
                                {['a', 'b', 'c', 'd'][si]}
                              </span>
                              <MathContent content={st.text} inline className="tbs-answer-text" />
                            </div>
                            <span
                              className={`px-2.5 py-0.5 rounded-lg text-xs font-black shrink-0 ${
                                st.isTrue ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
                              }`}
                            >
                              {st.isTrue ? 'ĐÚNG' : 'SAI'}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {activeQ.type === 'SA' && (
                      <div className="p-2.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800 text-xs">
                        <strong>Đáp án chuẩn:</strong>{' '}
                        <span className="font-mono font-black text-indigo-700 dark:text-indigo-300">{activeQ.answer || '(trống)'}</span>
                      </div>
                    )}

                    {activeQ.hints && activeQ.hints.length > 0 && (
                      <div className="p-2.5 rounded-xl bg-sky-50/80 dark:bg-sky-950/35 border border-sky-200 dark:border-sky-800 text-xs space-y-1">
                        <div className="font-bold text-sky-700 dark:text-sky-300 flex items-center gap-1">
                          <Lightbulb className="w-3.5 h-3.5 text-amber-500" /> Gợi ý ({activeQ.hints.length} bậc):
                        </div>
                        {activeQ.hints.map((h, hi) => (
                          <div key={hi} className="text-[11px]">
                            • <MathContent content={h} inline />
                          </div>
                        ))}
                      </div>
                    )}

                    {activeQ.explanation && (
                      <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/40 text-xs">
                        <strong>Lời giải:</strong>
                        <MathContent content={activeQ.explanation} />
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: CLASSROOM PRESENTATION & TEAM SHOW MODE (Upgraded Roulette Wheel + Custom Audio + Vibrant Cards) */}
      {tab === 'presentation' && <TeacherPresentationTab exam={activeExam} />}

      {/* TAB 5: UNIFIED QUESTION BANK & CUSTOM MATRIX BUILDER */}
      {tab === 'qbank' && (
        <div className="tbs-glass rounded-2xl p-5 space-y-4">
          {/* Custom Matrix Builder Strip */}
          <div className="p-4 rounded-2xl bg-indigo-50/75 dark:bg-indigo-950/35 border border-indigo-200 dark:border-indigo-800/70 flex flex-wrap items-end justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-end gap-2.5">
              <div>
                <label className="block font-bold text-indigo-800 dark:text-indigo-200 mb-1">Khối rút ma trận</label>
                <select
                  value={matrixCfg.grade}
                  onChange={(e) => setMatrixCfg((c) => ({ ...c, grade: e.target.value }))}
                  className="px-2.5 py-1.5 rounded-xl border border-indigo-200 dark:border-indigo-700 bg-white dark:bg-slate-900 font-bold"
                >
                  <option value="ALL">Mọi khối</option>
                  {['12', '11', '10', '9', '8', '7', '6'].map((g) => (
                    <option key={g} value={g}>Khối {g}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-indigo-800 dark:text-indigo-200 mb-1">Số câu P.I (TN)</label>
                <input
                  type="number"
                  min={0}
                  max={40}
                  value={matrixCfg.mc}
                  onChange={(e) => setMatrixCfg((c) => ({ ...c, mc: Number(e.target.value) }))}
                  className="w-20 px-2.5 py-1.5 rounded-xl border border-indigo-200 dark:border-indigo-700 bg-white dark:bg-slate-900 font-mono font-bold text-center"
                />
              </div>
              <div>
                <label className="block font-bold text-indigo-800 dark:text-indigo-200 mb-1">Số câu P.II (Đ/S)</label>
                <input
                  type="number"
                  min={0}
                  max={12}
                  value={matrixCfg.tf}
                  onChange={(e) => setMatrixCfg((c) => ({ ...c, tf: Number(e.target.value) }))}
                  className="w-20 px-2.5 py-1.5 rounded-xl border border-indigo-200 dark:border-indigo-700 bg-white dark:bg-slate-900 font-mono font-bold text-center"
                />
              </div>
              <div>
                <label className="block font-bold text-indigo-800 dark:text-indigo-200 mb-1">Số câu P.III (TLN)</label>
                <input
                  type="number"
                  min={0}
                  max={12}
                  value={matrixCfg.sa}
                  onChange={(e) => setMatrixCfg((c) => ({ ...c, sa: Number(e.target.value) }))}
                  className="w-20 px-2.5 py-1.5 rounded-xl border border-indigo-200 dark:border-indigo-700 bg-white dark:bg-slate-900 font-mono font-bold text-center"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setImportModalCfg({
                    open: true,
                    initialTab: 'ai',
                    initialAiMode: 'extract',
                    defaultSaveToBank: true,
                  })
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold bg-gradient-to-r from-amber-500 to-orange-600 hover:brightness-110 text-white shadow-sm"
              >
                <Sparkles className="w-3.5 h-3.5" /> ⚡ AI Bóc Tách Đề Vào Ngân Hàng
              </button>
              <button
                type="button"
                onClick={() => {
                  exportQuestionsToExcel15Cols(filteredBank, `ngan-hang-toan-tbs-${filteredBank.length}-cau.xlsx`);
                  toast(`Đã xuất ${filteredBank.length} câu hỏi Ngân hàng ra Excel chuẩn 15 cột!`, 'success');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-200 hover:bg-emerald-100"
              >
                <Download className="w-3.5 h-3.5" /> Xuất Excel 15 Cột ({filteredBank.length})
              </button>
              <button
                type="button"
                disabled={syncingBank}
                onClick={syncQuestionBankCloud}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-white dark:bg-slate-900 border border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-200 hover:bg-indigo-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncingBank ? 'animate-spin' : ''}`} /> Đồng bộ Ngân hàng Cloud
              </button>
              <button type="button" onClick={drawMatrixFromBank} className="px-4 py-2 rounded-xl text-xs font-extrabold tbs-btn-primary">
                🎲 Rút Ma Trận ({matrixCfg.mc}–{matrixCfg.tf}–{matrixCfg.sa})
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-2 text-slate-400" />
              <input value={bankQuery} onChange={(e) => setBankQuery(e.target.value)} placeholder="Tìm nội dung, chuyên đề, mã ID..." className="pl-9 pr-3 py-1.5 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:w-64" />
            </div>
            <select value={bankTypeFilter} onChange={(e) => setBankTypeFilter(e.target.value)} className="px-2.5 py-1.5 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold">
              <option value="ALL">Mọi dạng</option>
              <option value="MC">Trắc nghiệm (MC)</option>
              <option value="TF">Đúng/Sai (TF)</option>
              <option value="SA">Trả lời ngắn (SA)</option>
            </select>
            <select value={bankGradeFilter} onChange={(e) => setBankGradeFilter(e.target.value)} className="px-2.5 py-1.5 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold">
              <option value="ALL">Mọi khối</option>
              {['6', '7', '8', '9', '10', '11', '12'].map((g) => <option key={g} value={g}>Khối {g}</option>)}
            </select>
            <select value={bankLevelFilter} onChange={(e) => setBankLevelFilter(e.target.value)} className="px-2.5 py-1.5 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold">
              <option value="ALL">Mọi mức độ</option>
              {LEVELS.map((lv) => <option key={lv} value={lv}>{lv}</option>)}
            </select>
            <span className="text-xs text-slate-500 ml-auto font-semibold">Tìm thấy {filteredBank.length} câu</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[58vh] overflow-y-auto">
            {filteredBank.slice(0, 60).map((q, bIdx) => (
              <div key={q.id} className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-900/70 hover:border-indigo-400 transition flex flex-col justify-between gap-3 text-xs">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-extrabold text-indigo-600 dark:text-indigo-400">
                        {q.type} • Lớp {q.grade} • {q.level}
                      </span>
                      {q.nationalId && (
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                          {q.nationalId}
                        </span>
                      )}
                      {q.plot && <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 text-[10px] font-bold">2D</span>}
                      {q.solid && <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 text-[10px] font-bold">3D</span>}
                      {q.image && <span className="px-1.5 py-0.5 rounded bg-violet-100 text-violet-700 text-[10px] font-bold">🖼️</span>}
                      {q.hints?.length ? <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">💡</span> : null}
                    </div>
                  </div>
                  <div
                    onClick={() => setPreviewState({ mode: 'bank', idx: bIdx, editMode: false })}
                    className="cursor-pointer hover:text-indigo-700 dark:hover:text-indigo-300 transition"
                    title="Bấm để xem trước đầy đủ câu hỏi"
                  >
                    <MathContent content={q.text} className="line-clamp-3" />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPreviewState({ mode: 'bank', idx: bIdx, editMode: false })}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/70 dark:hover:bg-indigo-900 text-indigo-700 dark:text-indigo-200 font-bold"
                      title="Xem trước đầy đủ đáp án, hình 2D/3D, lời giải"
                    >
                      <Eye className="w-3.5 h-3.5" /> Xem trước
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewState({ mode: 'bank', idx: bIdx, editMode: true })}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/60 dark:hover:bg-amber-900 text-amber-800 dark:text-amber-200 font-bold"
                      title="Chỉnh sửa trực tiếp câu hỏi này"
                    >
                      <Pencil className="w-3.5 h-3.5" /> Sửa
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteBankQuestion(q)}
                      className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/50 dark:hover:bg-rose-900 text-rose-600 dark:text-rose-300 font-bold"
                      title="Xóa câu hỏi khỏi ngân hàng"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Xóa
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const target = q.type === 'MC' ? 'round1' : q.type === 'TF' ? 'round2' : 'round3';
                      setActiveExam({ ...activeExam, [target]: [...activeExam[target], { ...q, id: `${q.id}_${Date.now()}` }] });
                      toast('Đã thêm câu hỏi vào đề thi hiện tại!', 'success');
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200 font-extrabold hover:bg-emerald-200 shrink-0"
                  >
                    + Đưa vào đề
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 6: COMPREHENSIVE THEORY & MICRO-LEARNING LECTURE STUDIO (4 Sub-tabs) */}
      {tab === 'theory' && (
        <TeacherTheoryStudioTab
          theory={activeExam.theory}
          grade={activeExam.meta.grade}
          onChange={(nextTheory) => setActiveExam({ ...activeExam, theory: nextTheory })}
        />
      )}

      {/* TAB NEW: INFOGRAPHICS 6-12 MANAGER */}
      {tab === 'infographics' && (
        <div className="tbs-glass rounded-2xl p-5">
          <InfographicGalleryPanel
            infographics={studioInfographics}
            onInfographicsChange={setStudioInfographics}
          />
        </div>
      )}

      {/* TAB NEW: CLOUD EXAM BANK (58+ Published Exams Management) */}
      {tab === 'bank' && (
        <TeacherCloudBankTab
          onLoadedExamToEditor={() => {
            setTab('round1');
            setSelectedIdx(0);
          }}
          onCreateBlankExam={createBlankExam}
        />
      )}

      {/* TAB NEW: RESULTS & ANALYTICS DASHBOARD */}
      {tab === 'results' && <TeacherResultsAnalyticsTab />}

      {/* TAB 7: ERROR VALIDATOR */}
      {tab === 'fix_errors' && (
        <div className="tbs-glass rounded-2xl p-6 space-y-3">
          <h2 className="font-extrabold text-base flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-amber-500" /> Kiểm Định Chất Lượng LaTeX, Đồ Thị AST & Bảo Mật SVG
          </h2>
          {issues.length === 0 ? (
            <div className="p-6 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-bold text-sm flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5" /> Đề thi hoàn hảo! Không phát hiện lỗi cú pháp LaTeX, đồ thị hay bảo mật SVG.
            </div>
          ) : (
            issues.map((iss, i) => (
              <div key={i} className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${iss.severity === 'error' ? 'border-rose-300 bg-rose-50 text-rose-800' : 'border-amber-300 bg-amber-50 text-amber-900'}`}>
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <strong>{iss.location}:</strong> {iss.message}
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 8: STUDENTS CRUD + SEARCH + RESET PASSWORD + EXCEL IMPORT/EXPORT */}
      {tab === 'students' && (
        <div className="tbs-glass rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-extrabold text-base">Quản Lý Danh Sách Học Sinh ({students.length} HS • Bảo Mật SHA-256)</h2>
              <p className="text-xs text-slate-500">Đồng bộ Firestore `Students` — hỗ trợ lọc theo lớp, đặt lại mật khẩu và nhập/xuất Excel</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={loadStudentsFromCloud}
                disabled={loadingStudents}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-700"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingStudents ? 'animate-spin' : ''}`} /> Tải Cloud
              </button>
              <button
                type="button"
                onClick={downloadStudentTemplateXlsx}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border border-emerald-400/70 text-emerald-700 dark:text-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/30 hover:bg-emerald-100/80"
                title="Tải tệp Excel mẫu cấp tài khoản học sinh (gồm sheet Hướng dẫn)"
              >
                <Download className="w-3.5 h-3.5" /> Tải mẫu HS (.xlsx)
              </button>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 text-white cursor-pointer">
                <Upload className="w-3.5 h-3.5" /> Nhập Excel/CSV
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleImportStudentsExcel(f);
                    e.target.value = '';
                  }}
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  const ws = XLSX.utils.json_to_sheet(
                    filteredStudents.map((s, idx) => ({
                      STT: idx + 1,
                      MaHS: s.id,
                      HoTen: s.name,
                      Lop: s.cls,
                      Khoi: s.grade,
                      Email: s.email || '',
                      SDT_HS: s.phone || '',
                      SDT_PH: s.parentPhone || '',
                      TrangThai: s.active === false ? 'Tạm khóa' : 'Hoạt động',
                    }))
                  );
                  const wb = XLSX.utils.book_new();
                  XLSX.utils.book_append_sheet(wb, ws, 'HocSinh');
                  XLSX.writeFile(wb, 'DanhSachHocSinh_TBS.xlsx');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-700"
              >
                <Download className="w-3.5 h-3.5" /> Xuất Excel
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 text-xs">
            <input value={newStu.id} onChange={(e) => setNewStu({ ...newStu, id: e.target.value })} placeholder="Mã HS / SBD" className="px-3 py-2 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900" />
            <input value={newStu.name} onChange={(e) => setNewStu({ ...newStu, name: e.target.value })} placeholder="Họ và tên" className="px-3 py-2 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900" />
            <input value={newStu.cls} onChange={(e) => setNewStu({ ...newStu, cls: e.target.value })} placeholder="Lớp (VD: 11A2)" className="px-3 py-2 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900" />
            <input value={newStu.pass} onChange={(e) => setNewStu({ ...newStu, pass: e.target.value })} placeholder="Mật khẩu tạm" className="px-3 py-2 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900" />
            <button
              type="button"
              onClick={async () => {
                if (!newStu.id.trim()) return;
                const rec: StudentRecord = {
                  id: newStu.id.trim().toUpperCase(),
                  name: newStu.name.trim() || newStu.id,
                  cls: newStu.cls.trim(),
                  grade: newStu.cls.match(/^(1[0-2]|[6-9])/)?.[1] || '12',
                  mustChangePassword: true,
                };
                setStudents((p) => [rec, ...p.filter((x) => x.id !== rec.id)]);
                await TBSDAL.saveStudent(rec, newStu.pass).catch(() => {});
                setNewStu({ id: '', name: '', cls: '12A1', pass: '123456' });
                toast(`Đã lưu học sinh ${rec.name} (chỉ lưu mật khẩu băm SHA-256)!`, 'success');
              }}
              className="py-2 rounded-xl font-bold tbs-btn-primary"
            >
              + Thêm / Cập nhật HS
            </button>
          </div>

          {/* Search & Class Filter */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={stuSearch}
                onChange={(e) => setStuSearch(e.target.value)}
                placeholder="Tìm mã HS, họ tên..."
                className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 w-56"
              />
            </div>
            <select
              value={stuClassFilter}
              onChange={(e) => setStuClassFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
            >
              <option value="ALL">Tất cả lớp ({uniqueStuClasses.length})</option>
              {uniqueStuClasses.map((c) => (
                <option key={c} value={c}>Lớp {c}</option>
              ))}
            </select>
            <span className="text-slate-500 ml-auto font-semibold">Hiển thị {filteredStudents.length} học sinh</span>
          </div>

          <div className="overflow-x-auto max-h-[50vh] overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-100/90 dark:bg-slate-800/90 sticky top-0">
                <tr className="text-slate-600 dark:text-slate-300">
                  <th className="py-2.5 px-3">Mã HS</th>
                  <th className="py-2.5 px-3">Họ và tên</th>
                  <th className="py-2.5 px-3">Lớp / Khối</th>
                  <th className="py-2.5 px-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-400">
                      {loadingStudents ? 'Đang tải danh sách học sinh từ Cloud...' : 'Chưa có học sinh nào khớp bộ lọc.'}
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map((s) => (
                    <tr key={s.id} className="border-t border-slate-100 dark:border-slate-800 hover:bg-indigo-50/40 dark:hover:bg-slate-800/40">
                      <td className="py-2 px-3 font-mono font-bold text-indigo-600">{s.id}</td>
                      <td className="py-2 px-3 font-semibold">{s.name}</td>
                      <td className="py-2 px-3">{s.cls} (Khối {s.grade})</td>
                      <td className="py-2 px-3 text-right space-x-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            await TBSDAL.saveStudent(s, '123456').catch(() => {});
                            toast(`Đã đặt lại mật khẩu của ${s.name} về 123456!`, 'info');
                          }}
                          className="px-2 py-1 rounded-lg bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200 font-bold hover:bg-amber-200"
                          title="Đặt lại mật khẩu về 123456"
                        >
                          Reset MK
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!window.confirm(`Xóa học sinh ${s.name} (${s.id})?`)) return;
                            await TBSDAL.deleteStudent(s.id).catch(() => {});
                            setStudents((prev) => prev.filter((x) => x.id !== s.id));
                            toast(`Đã xóa học sinh ${s.name}!`, 'info');
                          }}
                          className="p-1 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950 inline-flex align-middle"
                          title="Xóa học sinh"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 9: PERMISSIONS, PIN & SYSTEM SETTINGS */}
      {tab === 'permissions' && <TeacherPermissionsTab />}

      {/* TAB 10: RAW JSON EDITOR */}
      {tab === 'json' && (
        <div className="tbs-glass rounded-2xl p-5 space-y-3">
          <div className="flex justify-between items-center">
            <h2 className="font-bold text-sm">Trình Chỉnh Sửa JSON Đề Thi Trực Tiếp</h2>
            <button
              type="button"
              onClick={() => {
                try {
                  setActiveExam(parseAnyInputToExam(rawJsonDraft));
                  toast('Đã đồng bộ JSON vào Studio!', 'success');
                } catch (e) {
                  toast(e instanceof Error ? e.message : 'JSON không hợp lệ', 'error');
                }
              }}
              className="px-4 py-1.5 rounded-xl text-xs font-bold tbs-btn-primary"
            >
              Áp dụng JSON
            </button>
          </div>
          <textarea
            rows={18}
            value={rawJsonDraft}
            onChange={(e) => setRawJsonDraft(e.target.value)}
            className="w-full p-3 rounded-xl border dark:border-slate-700 bg-slate-950 text-emerald-300 font-mono text-xs"
          />
        </div>
      )}

      {/* FULL V3+ 3-TAB SMART IMPORT, EXTRACTION & AI GENERATOR MODAL (Portaled above header) */}
      <TeacherImportAiModal
        open={importModalCfg.open}
        defaultGrade={activeExam.meta.grade}
        initialTab={importModalCfg.initialTab}
        initialAiMode={importModalCfg.initialAiMode}
        defaultSaveToBank={importModalCfg.defaultSaveToBank}
        onClose={() => setImportModalCfg((prev) => ({ ...prev, open: false }))}
        onImportExam={(parsed, options) => {
          setActiveExam(parsed);
          if (options?.alsoSaveToBank) {
            const extractedAll = [...parsed.round1, ...parsed.round2, ...parsed.round3];
            if (extractedAll.length > 0) {
              addBankQuestions(extractedAll);
              TBSDAL.saveQuestionsToBank(extractedAll).catch(() => {});
            }
          }
          setTab('round1');
          setSelectedIdx(0);
        }}
      />

      {visualModalOpen && activeQ && (
        <MathVisualStudioModal
          questionText={activeQ.text}
          onInsertSvg={(svg) => updateQuestion({ image: svg })}
          onInsertPlot={(plot) => updateQuestion({ plot })}
          onInsertSolid={(solid) => updateQuestion({ solid })}
          onClose={() => setVisualModalOpen(false)}
        />
      )}

      {cv7991Open && <CV7991ExportModal exam={activeExam} onClose={() => setCv7991Open(false)} />}

      {/* FULLSCREEN QUESTION PREVIEW / EDIT / DELETE MODAL (Editor & Question Bank) */}
      {previewState && (() => {
        if (previewState.mode === 'exam') {
          const list = activeExam[previewState.roundKey] || [];
          const q = list[previewState.idx];
          if (!q) return null;
          const partLabel =
            previewState.roundKey === 'round1'
              ? 'Biên soạn Phần I'
              : previewState.roundKey === 'round2'
                ? 'Biên soạn Phần II'
                : 'Biên soạn Phần III';
          return (
            <QuestionPreviewModal
              question={q}
              sourceLabel={partLabel}
              index={previewState.idx}
              total={list.length}
              initialEditMode={Boolean(previewState.editMode)}
              onPrev={
                previewState.idx > 0
                  ? () => {
                      const prevIdx = previewState.idx - 1;
                      setSelectedIdx(prevIdx);
                      setPreviewState({ ...previewState, idx: prevIdx });
                    }
                  : undefined
              }
              onNext={
                previewState.idx < list.length - 1
                  ? () => {
                      const nextIdx = previewState.idx + 1;
                      setSelectedIdx(nextIdx);
                      setPreviewState({ ...previewState, idx: nextIdx });
                    }
                  : undefined
              }
              onSaveEdit={(updated) => {
                const nextList = list.map((item, i) => (i === previewState.idx ? updated : item));
                setActiveExam({ ...activeExam, [previewState.roundKey]: nextList });
                toast(`Đã lưu chỉnh sửa Câu ${previewState.idx + 1}!`, 'success');
              }}
              onDelete={() => {
                if (!window.confirm(`Xóa Câu ${previewState.idx + 1} khỏi đề thi đang biên soạn?`)) return;
                const nextList = list.filter((_, i) => i !== previewState.idx);
                setActiveExam({ ...activeExam, [previewState.roundKey]: nextList });
                if (nextList.length === 0) {
                  setPreviewState(null);
                  setSelectedIdx(0);
                } else {
                  const nextIdx = Math.min(previewState.idx, nextList.length - 1);
                  setSelectedIdx(nextIdx);
                  setPreviewState({ ...previewState, idx: nextIdx });
                }
                toast(`Đã xóa Câu ${previewState.idx + 1} khỏi đề đang soạn.`, 'info');
              }}
              onClose={() => setPreviewState(null)}
            />
          );
        }

        const q = filteredBank[previewState.idx];
        if (!q) return null;
        return (
          <QuestionPreviewModal
            question={q}
            sourceLabel="Ngân hàng câu hỏi"
            index={previewState.idx}
            total={filteredBank.length}
            initialEditMode={Boolean(previewState.editMode)}
            onPrev={
              previewState.idx > 0
                ? () => setPreviewState({ ...previewState, idx: previewState.idx - 1 })
                : undefined
            }
            onNext={
              previewState.idx < filteredBank.length - 1
                ? () => setPreviewState({ ...previewState, idx: previewState.idx + 1 })
                : undefined
            }
            onSaveEdit={(updated) => {
              handleSaveBankQuestion(updated);
            }}
            onAddToExam={() => {
              const target = q.type === 'MC' ? 'round1' : q.type === 'TF' ? 'round2' : 'round3';
              setActiveExam({ ...activeExam, [target]: [...activeExam[target], { ...q, id: `${q.id}_${Date.now()}` }] });
              toast('Đã thêm câu hỏi từ Ngân hàng vào đề thi hiện tại!', 'success');
            }}
            onDelete={() => {
              if (!window.confirm(`Xóa vĩnh viễn câu hỏi này khỏi Ngân hàng câu hỏi?\n"${q.text.slice(0, 80)}..."`)) return;
              deleteBankQuestion(q.id);
              TBSDAL.deleteBankQuestion(q.id).catch(() => {});
              if (filteredBank.length <= 1) {
                setPreviewState(null);
              } else {
                setPreviewState({ ...previewState, idx: Math.min(previewState.idx, filteredBank.length - 2) });
              }
              toast('Đã xóa câu hỏi khỏi Ngân hàng Hợp nhất.', 'info');
            }}
            onClose={() => setPreviewState(null)}
          />
        );
      })()}

      <ExamDispatchModal
        open={dispatchOpen}
        onClose={() => setDispatchOpen(false)}
        exam={activeExam}
        initialStudents={students}
      />
    </div>
  );
};
