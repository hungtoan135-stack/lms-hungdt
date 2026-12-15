import React, { useEffect, useMemo, useState } from 'react';
import {
  Database,
  RefreshCw,
  Search,
  Users,
  ShieldAlert,
  Inbox,
  CheckCircle2,
  Plus,
  Trash2,
  Gamepad2,
  Box,
  FileCode2,
  Send,
  FileSpreadsheet,
  KeyRound,
  AlertTriangle,
} from 'lucide-react';
import { MathContent } from '@/components/MathContent';
import { TBSDAL } from '@core/firebase-dal';
import {
  createSharedTeamBank,
  joinSharedTeamBank,
  listSharedTeamQuestions,
  publishQuestionsToSharedTeam,
  type SharedTeamInfo,
} from '@core/extest-advanced';
import { idb } from '@core/idb-store';
import { parseExTestLatex, serializeQuestionToExTest } from '@core/ex-test-codec';
import { classifyQuestionKNTT } from '@core/math-id-bridge';
import { canonicalQuestionsToExam } from '@core/question-adapter';
import {
  navigateToSubApp,
  stage3DStageHandoff,
  stageExamHandoff,
  stageGameDeckHandoff,
} from '@core/sync-bus';
import { exportQuestionsToExcel15Cols } from '@core/excel-question-io';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { useAuthStore } from '@/stores/auth-store';
import type { BankQAuditFlag, TBSQuestion } from '@core/types';

type SubView = 'vault' | 'shared' | 'queue' | 'audit';

interface BankQUnifiedBankTabProps {
  onSendToStudio?: () => void;
  onSendToLatex?: (tex: string) => void;
}

/** Safe GDPT 2018 ID inferrer (replaces legacy inferAutoId that crashed on missing chapter/level) */
function safeInferMathId(q: Partial<TBSQuestion>): string {
  if (q.nationalId && q.nationalId.trim()) return q.nationalId.trim();
  const kntt = classifyQuestionKNTT({
    id: q.id || 'tmp',
    type: q.type || 'MC',
    text: q.text || '',
    grade: q.grade || '12',
    chapter: q.chapter,
    topic: q.topic,
    level: q.level || 'Thông hiểu',
  });
  const gChar =
    String(q.grade || '12') === '12'
      ? '2'
      : String(q.grade || '12') === '11'
        ? '1'
        : String(q.grade || '12') === '10'
          ? '0'
          : String(q.grade || '9');
  const lvl = (q.level || '').toLowerCase();
  const lChar = lvl.includes('biết') ? 'N' : lvl.includes('hiểu') ? 'H' : lvl.includes('cao') ? 'C' : 'V';
  const topicCode = kntt.chapter?.toLowerCase().includes('hình') || kntt.chapter?.toLowerCase().includes('không gian') ? 'H' : 'D';
  return `${gChar}${topicCode}1${lChar}1-1`;
}

export const BankQUnifiedBankTab: React.FC<BankQUnifiedBankTabProps> = ({
  onSendToStudio,
  onSendToLatex,
}) => {
  const { session } = useAuthStore();
  const {
    bankQuestions,
    addBankQuestions,
    deleteBankQuestion,
    setActiveExam,
    sendActiveExamToGame,
    toast,
  } = useWorkspaceStore();

  const [view, setView] = useState<SubView>('vault');
  const [query, setQuery] = useState('');
  const [gradeFilter, setGradeFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [syncingSheet, setSyncingSheet] = useState(false);

  // Team Shared Bank state
  const [teamIdInput, setTeamIdInput] = useState('to-toan-tbs');
  const [teamName, setTeamName] = useState('Tổ Toán Trường Thanh Bình');
  const [inviteCode, setInviteCode] = useState('');
  const [activeTeam, setActiveTeam] = useState<SharedTeamInfo | null>(() => {
    try {
      const raw = localStorage.getItem('tbs_active_shared_team_v5');
      return raw ? (JSON.parse(raw) as SharedTeamInfo) : null;
    } catch {
      return null;
    }
  });
  const [sharedQuestions, setSharedQuestions] = useState<TBSQuestion[]>([]);
  const [teamBusy, setTeamBusy] = useState(false);

  // /nap-BankQ Queue state
  const [queueInput, setQueueInput] = useState('');
  const [queueItems, setQueueItems] = useState<TBSQuestion[]>([]);

  // /duyet-BankQ Audit Flags state
  const [auditFlags, setAuditFlags] = useState<BankQAuditFlag[]>([]);

  const loadAuditFlags = async () => {
    try {
      const rows = await idb.auditFlags.orderBy('checkedAt').reverse().toArray();
      setAuditFlags(rows);
    } catch {
      setAuditFlags([]);
    }
  };

  useEffect(() => {
    loadAuditFlags();
  }, []);

  useEffect(() => {
    if (view === 'shared' && activeTeam) {
      setTeamBusy(true);
      listSharedTeamQuestions(activeTeam.id)
        .then(setSharedQuestions)
        .catch(() => {})
        .finally(() => setTeamBusy(false));
    }
  }, [view, activeTeam]);

  const filteredVault = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bankQuestions.filter((item) => {
      if (gradeFilter !== 'ALL' && String(item.grade) !== gradeFilter) return false;
      if (typeFilter !== 'ALL' && item.type !== typeFilter) return false;
      if (
        q &&
        !`${item.id} ${item.nationalId || ''} ${item.text} ${item.chapter || ''} ${item.topic || ''} ${item.skillId || ''}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [bankQuestions, query, gradeFilter, typeFilter]);

  const selectedList = useMemo(
    () => bankQuestions.filter((q) => selectedIds[q.id]),
    [bankQuestions, selectedIds]
  );

  const handleSyncBankQSheet = async () => {
    setSyncingSheet(true);
    try {
      const imported = await TBSDAL.syncBankQFromGoogleSheet();
      if (imported.length > 0) {
        addBankQuestions(imported);
        toast(`✅ Đã đồng bộ ${imported.length} câu hỏi từ Google Sheet BankQ-Hung!`, 'success');
      } else {
        toast('Google Sheet BankQ-Hung chưa có dữ liệu mới (hoặc cần kiểm tra kết nối công khai Sheet).', 'info');
      }
    } catch (err) {
      toast(`Lỗi đồng bộ Google Sheet BankQ-Hung: ${err instanceof Error ? err.message : ''}`, 'error');
    } finally {
      setSyncingSheet(false);
    }
  };

  const handleCreateTeam = async () => {
    if (!teamName.trim()) return;
    const code = inviteCode.trim() || `TBS-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    setTeamBusy(true);
    try {
      const team = await createSharedTeamBank({
        teamId: teamIdInput.trim() || 'to-toan-tbs',
        name: teamName.trim(),
        inviteCode: code,
        ownerUid: session?.email || session?.student?.id || 'teacher_local',
        ownerEmail: session?.email || 'tailieutoantbs@gmail.com',
        ownerName: session?.displayName || 'Giáo viên TBS',
      });
      setActiveTeam(team);
      localStorage.setItem('tbs_active_shared_team_v5', JSON.stringify(team));
      setInviteCode(code);
      toast(`🎉 Đã tạo Ngân hàng Tổ "${team.name}" (ID: ${team.id})! Mã mời bảo mật (hiện 1 lần): ${code}`, 'success');
    } catch (err) {
      toast(`Lỗi tạo nhóm chia sẻ: ${err instanceof Error ? err.message : ''}`, 'error');
    } finally {
      setTeamBusy(false);
    }
  };

  const handleJoinTeam = async () => {
    if (!inviteCode.trim()) {
      toast('Nhập mã mời Tổ chuyên môn trước!', 'warning');
      return;
    }
    setTeamBusy(true);
    try {
      const joined = await joinSharedTeamBank({
        teamId: teamIdInput.trim() || 'to-toan-tbs',
        inviteCode: inviteCode.trim(),
        uid: session?.email || session?.student?.id || `member_${Date.now()}`,
        displayName: session?.displayName || 'Giáo viên TBS',
        email: session?.email || 'teacher@tbs.edu.vn',
      });
      setActiveTeam(joined);
      localStorage.setItem('tbs_active_shared_team_v5', JSON.stringify(joined));
      const qs = await listSharedTeamQuestions(joined.id);
      setSharedQuestions(qs);
      toast(`🤝 Đã tham gia Ngân hàng Tổ "${joined.name}" (${qs.length} câu)!`, 'success');
    } catch (err) {
      toast(`Lỗi tham gia nhóm: ${err instanceof Error ? err.message : ''}`, 'error');
    } finally {
      setTeamBusy(false);
    }
  };

  const handlePublishToTeam = async () => {
    if (!activeTeam) {
      toast('Hãy tạo hoặc tham gia Ngân hàng Tổ trước!', 'warning');
      return;
    }
    const toPublish = selectedList.length > 0 ? selectedList : filteredVault.slice(0, 20);
    if (toPublish.length === 0) {
      toast('Chưa có câu hỏi để chia sẻ.', 'warning');
      return;
    }
    setTeamBusy(true);
    try {
      const res = await publishQuestionsToSharedTeam(
        activeTeam.id,
        toPublish,
        session?.email || session?.student?.id || 'teacher_local',
        session?.displayName || 'Giáo viên TBS'
      );
      const qs = await listSharedTeamQuestions(activeTeam.id);
      setSharedQuestions(qs);
      toast(`🚀 Đã chia sẻ ${res.published} câu lên Ngân hàng Tổ (bỏ qua ${res.skippedExisting} câu trùng tác giả khác)!`, 'success');
    } catch (err) {
      toast(`Lỗi chia sẻ lên nhóm: ${err instanceof Error ? err.message : ''}`, 'error');
    } finally {
      setTeamBusy(false);
    }
  };

  const handleParseQueue = () => {
    const raw = queueInput.trim();
    if (!raw) return;
    let parsed: TBSQuestion[] = [];
    if (raw.startsWith('[') || raw.startsWith('{')) {
      try {
        const obj = JSON.parse(raw);
        const arr = Array.isArray(obj) ? obj : obj.questions || [obj];
        parsed = arr.map((x: Partial<TBSQuestion>, idx: number) => ({
          id: x.id || `BQ_${Date.now()}_${idx}`,
          type: x.type || 'MC',
          grade: String(x.grade || '12'),
          level: x.level || 'Thông hiểu',
          text: String(x.text || ''),
          options: x.options,
          statements: x.statements,
          answer: x.answer || '',
          explanation: x.explanation,
          nationalId: safeInferMathId(x),
          skillId: x.skillId,
          points: x.points ?? (x.type === 'TF' ? 1 : x.type === 'SA' ? 0.5 : 0.25),
        }));
      } catch {
        toast('JSON không hợp lệ — hãy kiểm tra dấu ngoặc hoặc dán chuẩn LaTeX ex_test.', 'error');
        return;
      }
    } else {
      parsed = parseExTestLatex(raw).map((q) => ({
        ...q,
        nationalId: safeInferMathId(q),
      }));
    }
    if (parsed.length === 0) {
      toast('Không tách được câu hỏi nào từ nội dung dán vào.', 'warning');
      return;
    }
    setQueueItems((prev) => [...parsed, ...prev]);
    setQueueInput('');
    toast(`📥 Đã đưa ${parsed.length} câu vào hàng đợi /nap-BankQ (đã tự gắn mã ID chuẩn)!`, 'success');
  };

  const handleApproveQueue = async () => {
    if (queueItems.length === 0) return;
    addBankQuestions(queueItems);
    await TBSDAL.saveQuestionsToBank(queueItems).catch(() => {});
    const count = queueItems.length;
    setQueueItems([]);
    toast(`✅ Đã duyệt & nạp ${count} câu hỏi vào BankQ Hợp nhất (IndexedDB + Cloud)!`, 'success');
    setView('vault');
  };

  const handleFlagQuestion = async (q: TBSQuestion, reason: string) => {
    const flag: BankQAuditFlag = {
      id: `aud_${Date.now().toString(36)}`,
      questionId: q.id,
      status: 'pending',
      severity: 'medium',
      topic: q.chapter || q.topic || `Toán ${q.grade || '12'}`,
      errorType: reason,
      issueDetail: q.text.slice(0, 180),
      currentAnswer: String(q.answer ?? ''),
      reportedBy: session?.displayName || 'Giáo viên',
      checkedAt: new Date().toISOString(),
    };
    await idb.auditFlags.put(flag);
    await loadAuditFlags();
    toast('🚩 Đã đưa câu hỏi vào hàng đợi kiểm duyệt /duyet-BankQ!', 'warning');
  };

  const handleResolveAudit = async (flagId: string, status: 'applied' | 'dismissed') => {
    await idb.auditFlags.update(flagId, { status, resolvedAt: new Date().toISOString() });
    await loadAuditFlags();
    toast(status === 'applied' ? '✅ Đã xác nhận sửa xong lỗi câu hỏi!' : 'Đã đóng cảnh báo.', 'success');
  };

  const openFlagsCount = auditFlags.filter((f) => f.status === 'pending').length;

  return (
    <div className="space-y-4">
      {/* Sub-navigation bar */}
      <div className="tbs-glass rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5 text-xs">
          {(
            [
              ['vault', `Kho BankQ Hợp nhất (${bankQuestions.length})`, Database],
              ['shared', `Ngân hàng Tổ dùng chung (${sharedQuestions.length})`, Users],
              ['queue', `/nap-BankQ Hàng đợi (${queueItems.length})`, Inbox],
              ['audit', `/duyet-BankQ Kiểm duyệt (${openFlagsCount})`, ShieldAlert],
            ] as Array<[SubView, string, React.ElementType]>
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setView(id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-extrabold transition ${
                view === id ? 'tbs-btn-primary shadow' : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <button
            type="button"
            disabled={syncingSheet}
            onClick={handleSyncBankQSheet}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingSheet ? 'animate-spin' : ''}`} />
            Đồng bộ Google Sheet BankQ-Hung
          </button>
          <button
            type="button"
            onClick={() => {
              const list = selectedList.length > 0 ? selectedList : filteredVault;
              exportQuestionsToExcel15Cols(list, `BankQ_TBS_${list.length}Cau.xlsx`);
              toast(`📊 Đã xuất ${list.length} câu BankQ ra file Excel 15 cột!`, 'success');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 font-bold"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" /> Xuất Excel 15 cột
          </button>
        </div>
      </div>

      {/* VIEW 1: UNIFIED BANKQ VAULT */}
      {view === 'vault' && (
        <div className="space-y-3">
          {/* Filter + Bulk Handoff Bar */}
          <div className="tbs-glass rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Tìm theo Mã ID (2D1N1-1), nội dung, chương, kỹ năng S01–S16..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <select
                value={gradeFilter}
                onChange={(e) => setGradeFilter(e.target.value)}
                className="px-2.5 py-2 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
              >
                <option value="ALL">Mọi khối (6–12)</option>
                {['6', '7', '8', '9', '10', '11', '12'].map((g) => (
                  <option key={g} value={g}>Khối {g}</option>
                ))}
              </select>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="px-2.5 py-2 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
              >
                <option value="ALL">Mọi dạng (4P)</option>
                <option value="MC">Phần I (TN)</option>
                <option value="TF">Phần II (Đ/S)</option>
                <option value="SA">Phần III (TLN)</option>
                <option value="LA">Phần IV (Tự luận)</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-bold text-slate-500">Đã chọn: {selectedList.length}</span>
              <button
                type="button"
                disabled={selectedList.length === 0}
                onClick={() => {
                  const exam = canonicalQuestionsToExam(selectedList, {
                    title: `Đề chọn lọc BankQ (${selectedList.length} câu)`,
                    grade: selectedList[0]?.grade || '12',
                    timeLimit: 90,
                  });
                  setActiveExam(exam);
                  stageExamHandoff(exam);
                  toast(`📘 Đã chuyển ${selectedList.length} câu sang Studio Soạn Đề 4P!`, 'success');
                  if (onSendToStudio) onSendToStudio();
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-indigo-600 text-white font-bold disabled:opacity-40"
              >
                <Send className="w-3.5 h-3.5" /> Tạo Đề
              </button>
              <button
                type="button"
                disabled={selectedList.length === 0}
                onClick={() => {
                  const tex = selectedList.map(serializeQuestionToExTest).join('\n\n');
                  if (onSendToLatex) onSendToLatex(tex);
                  toast(`📝 Đã chuyển ${selectedList.length} câu sang Xưởng LaTeX Pro!`, 'success');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-600 text-white font-bold disabled:opacity-40"
              >
                <FileCode2 className="w-3.5 h-3.5" /> LaTeX
              </button>
              <button
                type="button"
                disabled={selectedList.length === 0}
                onClick={() => {
                  const exam = canonicalQuestionsToExam(selectedList, {
                    title: `Bộ câu hỏi Game BankQ (${selectedList.length} câu)`,
                    grade: selectedList[0]?.grade || '12',
                    timeLimit: 45,
                  });
                  setActiveExam(exam);
                  sendActiveExamToGame();
                  stageGameDeckHandoff(selectedList, exam.meta.title);
                  navigateToSubApp('arena', { source: 'edumath' });
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-600 text-white font-bold disabled:opacity-40"
              >
                <Gamepad2 className="w-3.5 h-3.5" /> 14 Games
              </button>
              <button
                type="button"
                disabled={selectedList.length === 0}
                onClick={() => {
                  stage3DStageHandoff({
                    title: `Chặng BankQ (${selectedList.length} câu)`,
                    grade: selectedList[0]?.grade || '12',
                    questions: selectedList,
                  });
                  navigateToSubApp('arena', { mode: '3d', source: 'bankq' });
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-cyan-600 text-white font-bold disabled:opacity-40"
              >
                <Box className="w-3.5 h-3.5" /> Chơi 3D
              </button>
            </div>
          </div>

          {/* Question Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[64vh] overflow-y-auto pr-1">
            {filteredVault.slice(0, 80).map((q) => {
              const checked = Boolean(selectedIds[q.id]);
              return (
                <div
                  key={q.id}
                  className={`tbs-glass rounded-2xl p-3.5 space-y-2 border transition ${
                    checked ? 'border-indigo-500 ring-2 ring-indigo-500/20' : 'border-slate-200/70 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <label className="inline-flex items-center gap-2 font-extrabold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedIds((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                        }
                      />
                      <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200 font-mono">
                        {q.nationalId || safeInferMathId(q)}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                        Lớp {q.grade} • {q.type}
                      </span>
                      {q.skillId && (
                        <span className="px-1.5 py-0.5 rounded bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-200 font-mono">
                          {q.skillId}
                        </span>
                      )}
                    </label>
                    <div className="flex items-center gap-1.5">
                      <span className="text-slate-500 font-mono" title="Số lần đã ra đề">
                        Dùng: {q.usedCount || 0}×
                      </span>
                      <button
                        type="button"
                        onClick={() => handleFlagQuestion(q, 'Giáo viên gắn cờ cần rà soát lại đáp án/đề bài')}
                        className="p-1 rounded text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                        title="Gắn cờ kiểm duyệt (/duyet-BankQ)"
                      >
                        <AlertTriangle className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!window.confirm('Xóa câu hỏi này khỏi BankQ?')) return;
                          deleteBankQuestion(q.id);
                          await TBSDAL.deleteBankQuestion(q.id).catch(() => {});
                        }}
                        className="p-1 rounded text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        title="Xóa câu"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="text-xs leading-relaxed line-clamp-3">
                    <MathContent content={q.text} />
                  </div>
                </div>
              );
            })}
          </div>
          {filteredVault.length > 80 && (
            <div className="text-center text-xs text-slate-500">
              Đang hiển thị 80 / {filteredVault.length} câu phù hợp — nhập từ khóa để lọc chính xác hơn.
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: TEAM SHARED BANK (Protected with hashed inviteCode & non-destructive author merge) */}
      {view === 'shared' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
          <div className="lg:col-span-4 tbs-glass rounded-2xl p-4 space-y-3">
            <h3 className="font-black text-sm flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-indigo-600" /> Kết Nối Ngân Hàng Tổ Chuyên Môn
            </h3>
            <p className="text-slate-500 leading-relaxed">
              Mã mời được băm SHA-256 trước khi lưu Cloud; câu hỏi xuất bản trùng nội dung không bao giờ ghi đè tác giả gốc.
            </p>
            {activeTeam && (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-1">
                <div className="font-black text-emerald-800 dark:text-emerald-200">✓ Đang kết nối: {activeTeam.name}</div>
                <div className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300">ID: {activeTeam.id}</div>
              </div>
            )}
            <div className="space-y-2 pt-2 border-t dark:border-slate-800">
              <label className="font-bold block">Mã ID Kho Tổ (slug):</label>
              <input
                value={teamIdInput}
                onChange={(e) => setTeamIdInput(e.target.value)}
                placeholder="to-toan-tbs"
                className="w-full px-3 py-1.5 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
              />
              <label className="font-bold block">Tên Ngân hàng Tổ:</label>
              <input
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <button
                type="button"
                disabled={teamBusy}
                onClick={handleCreateTeam}
                className="w-full py-2 rounded-xl tbs-btn-primary font-extrabold disabled:opacity-50"
              >
                + Tạo Nhóm &amp; Sinh Mã Mời Bảo Mật
              </button>
            </div>
            <div className="space-y-2 pt-2 border-t dark:border-slate-800">
              <label className="font-bold block">Hoặc nhập Mã mời để tham gia Tổ:</label>
              <input
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                placeholder="VD: TBS-8K2M9A"
                className="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold uppercase"
              />
              <button
                type="button"
                disabled={teamBusy}
                onClick={handleJoinTeam}
                className="w-full py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-extrabold disabled:opacity-50"
              >
                Tham Gia Nhóm Tổ Toán
              </button>
            </div>
          </div>

          <div className="lg:col-span-8 tbs-glass rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-black text-sm">
                Kho Câu Hỏi Dùng Chung ({sharedQuestions.length} câu)
              </h3>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={!activeTeam || teamBusy}
                  onClick={handlePublishToTeam}
                  className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white font-extrabold disabled:opacity-40"
                >
                  ↑ Chia sẻ {selectedList.length > 0 ? `${selectedList.length} câu đã chọn` : '20 câu đầu'} lên Tổ
                </button>
                <button
                  type="button"
                  disabled={sharedQuestions.length === 0}
                  onClick={() => {
                    addBankQuestions(sharedQuestions);
                    toast(`⬇️ Đã nhập ${sharedQuestions.length} câu từ Ngân hàng Tổ về kho cá nhân!`, 'success');
                  }}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-extrabold disabled:opacity-40"
                >
                  ↓ Nhập toàn bộ về máy
                </button>
              </div>
            </div>
            {sharedQuestions.length === 0 ? (
              <div className="py-12 text-center text-slate-400">
                Chưa có câu hỏi trong nhóm chia sẻ. Hãy tạo/tham gia nhóm và bấm "Chia sẻ lên Tổ".
              </div>
            ) : (
              <div className="space-y-2 max-h-[55vh] overflow-y-auto">
                {sharedQuestions.map((q) => (
                  <div key={q.id} className="p-3 rounded-xl border dark:border-slate-800 space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span className="font-mono font-bold text-indigo-600">{q.nationalId || q.id}</span>
                      <span>Tác giả: <b>{q.authorName || q.authorUid || 'GV Tổ Toán'}</b></span>
                    </div>
                    <div className="line-clamp-2"><MathContent content={q.text} /></div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* VIEW 3: /nap-BankQ INGESTION QUEUE */}
      {view === 'queue' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
          <div className="tbs-glass rounded-2xl p-4 space-y-3">
            <h3 className="font-black text-sm flex items-center gap-2">
              <Inbox className="w-4 h-4 text-indigo-600" /> Hàng Đợi Nạp Nhanh (<code>/nap-BankQ</code>)
            </h3>
            <p className="text-slate-500">
              Dán mã <code>ex_test.sty</code> hoặc mảng JSON từ AI Skill — hệ thống tự gắn mã ID GDPT 2018 an toàn (đã vá lỗi crash <code>inferAutoId</code>).
            </p>
            <textarea
              rows={10}
              value={queueInput}
              onChange={(e) => setQueueInput(e.target.value)}
              placeholder="Dán \begin{ex}...\end{ex} hoặc JSON câu hỏi vào đây..."
              className="w-full p-3 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
            />
            <button
              type="button"
              onClick={handleParseQueue}
              className="w-full py-2.5 rounded-xl tbs-btn-primary font-extrabold flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Tách &amp; Đưa vào Hàng Đợi Kiểm Duyệt
            </button>
          </div>
          <div className="tbs-glass rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-sm">Danh Sách Chờ Duyệt ({queueItems.length} câu)</h3>
              <button
                type="button"
                disabled={queueItems.length === 0}
                onClick={handleApproveQueue}
                className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold disabled:opacity-40"
              >
                ✓ Duyệt &amp; Nạp tất cả vào BankQ
              </button>
            </div>
            {queueItems.length === 0 ? (
              <div className="py-16 text-center text-slate-400">Hàng đợi đang trống.</div>
            ) : (
              <div className="space-y-2 max-h-[52vh] overflow-y-auto">
                {queueItems.map((q, i) => (
                  <div key={`${q.id}_${i}`} className="p-3 rounded-xl border dark:border-slate-800 space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-mono font-bold text-indigo-600">{q.nationalId} • {q.type}</span>
                      <button
                        type="button"
                        onClick={() => setQueueItems((prev) => prev.filter((_, idx) => idx !== i))}
                        className="text-rose-500 font-bold"
                      >
                        Bỏ
                      </button>
                    </div>
                    <div className="line-clamp-2"><MathContent content={q.text} /></div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* VIEW 4: /duyet-BankQ AUDIT & PSYCHOMETRIC ERROR FLAGS */}
      {view === 'audit' && (
        <div className="tbs-glass rounded-2xl p-4 sm:p-5 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="font-black text-sm flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-amber-600" /> Trung Tâm Kiểm Duyệt &amp; Báo Lỗi Câu Hỏi (<code>/duyet-BankQ</code>)
            </h3>
            <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 font-bold">
              {openFlagsCount} cảnh báo đang mở
            </span>
          </div>
          {auditFlags.length === 0 ? (
            <div className="p-8 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 font-bold flex items-center justify-center gap-2">
              <CheckCircle2 className="w-5 h-5" /> Ngân hàng câu hỏi sạch đẹp — chưa có cảnh báo lỗi nào từ Phòng thi hay Giáo viên!
            </div>
          ) : (
            <div className="space-y-2.5">
              {auditFlags.map((flag) => (
                <div
                  key={flag.id}
                  className={`p-3.5 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
                    flag.status === 'pending'
                      ? 'border-amber-300 bg-amber-50/70 dark:bg-amber-950/30'
                      : 'border-slate-200 dark:border-slate-800 opacity-65'
                  }`}
                >
                  <div className="space-y-1 flex-1 min-w-[240px]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-black text-indigo-700 dark:text-indigo-300">{flag.questionId}</span>
                      <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 font-bold">
                        {flag.errorType}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 font-semibold">
                        {flag.topic}
                      </span>
                      {flag.wrongRate !== undefined && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-200 text-amber-900 font-bold">
                          Tỉ lệ sai: {Math.round(flag.wrongRate * 100)}%
                        </span>
                      )}
                      {flag.reportedBy && <span className="text-slate-500">Bởi {flag.reportedBy}</span>}
                    </div>
                    <div className="text-slate-700 dark:text-slate-300 line-clamp-2">{flag.issueDetail}</div>
                  </div>
                  {flag.status === 'pending' ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleResolveAudit(flag.id, 'applied')}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold"
                      >
                        ✓ Đã sửa xong
                      </button>
                      <button
                        type="button"
                        onClick={() => handleResolveAudit(flag.id, 'dismissed')}
                        className="px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-800 font-bold"
                      >
                        Bỏ qua
                      </button>
                    </div>
                  ) : (
                    <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 font-bold">
                      {flag.status === 'applied' ? 'Đã xử lý' : 'Đã đóng'}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
