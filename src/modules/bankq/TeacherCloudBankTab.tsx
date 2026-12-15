import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Cloud,
  FolderOpen,
  Search,
  RefreshCw,
  Pencil,
  Trash2,
  Copy,
  Eye,
  Gamepad2,
  FilePlus2,
  DownloadCloud,
  Lock,
  Clock,
  CheckCircle2,
  X,
  Save,
} from 'lucide-react';
import { TBSDAL } from '@core/firebase-dal';
import { examToCanonicalQuestions } from '@core/question-adapter';
import { navigateToSubApp, stageGameDeckHandoff } from '@core/sync-bus';
import { useWorkspaceStore } from '@/stores/workspace-store';

interface CloudExamSummary {
  code: string;
  name: string;
  folder: string;
  grade?: string;
  date?: string;
  examMode?: string;
}

interface TeacherCloudBankTabProps {
  onLoadedExamToEditor: () => void;
  onCreateBlankExam: () => void;
}

export const TeacherCloudBankTab: React.FC<TeacherCloudBankTabProps> = ({
  onLoadedExamToEditor,
  onCreateBlankExam,
}) => {
  const { activeExam, setActiveExam, updateActiveExamMeta, setActiveGameDeck, toast } = useWorkspaceStore();

  const [items, setItems] = useState<CloudExamSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyCode, setBusyCode] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [folderFilter, setFolderFilter] = useState('ALL');

  // Rename / Edit folder modal
  const [editingMeta, setEditingMeta] = useState<CloudExamSummary | null>(null);
  const [editName, setEditName] = useState('');
  const [editFolder, setEditFolder] = useState('');
  const [savingMeta, setSavingMeta] = useState(false);

  const loadCatalog = async () => {
    setLoading(true);
    try {
      const list = await TBSDAL.listExamCatalog();
      setItems(list);
    } catch {
      toast('Không tải được danh mục Kho Đề Cloud.', 'warning');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCatalog();
  }, []);

  const folders = useMemo(() => {
    const s = new Set<string>();
    items.forEach((it) => s.add((it.folder || 'Chung').trim().toUpperCase()));
    return ['ALL', ...Array.from(s).sort()];
  }, [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      const f = (it.folder || 'Chung').trim().toUpperCase();
      if (folderFilter !== 'ALL' && f !== folderFilter) return false;
      if (!q) return true;
      return (
        it.name.toLowerCase().includes(q) ||
        it.code.toLowerCase().includes(q) ||
        f.toLowerCase().includes(q)
      );
    });
  }, [items, folderFilter, search]);

  const handleOpenInStudio = async (code: string) => {
    setBusyCode(code);
    try {
      const full = await TBSDAL.getExam(code, true);
      if (!full) {
        toast(`Không tìm thấy dữ liệu đề ${code} trên Cloud.`, 'error');
        return;
      }
      setActiveExam(full);
      toast(`Đã nạp đề [${code}] "${full.meta.title}" vào Studio (đủ đáp án & lời giải)!`, 'success');
      onLoadedExamToEditor();
    } catch (e) {
      toast(`Lỗi tải đề ${code}: ${e instanceof Error ? e.message : ''}`, 'error');
    } finally {
      setBusyCode(null);
    }
  };

  const handleSendToGame = async (code: string) => {
    setBusyCode(code);
    try {
      const full = await TBSDAL.getExam(code, true);
      if (!full) {
        toast(`Không tải được đề ${code}.`, 'error');
        return;
      }
      const qs = examToCanonicalQuestions(full);
      setActiveGameDeck(qs, `[${code}] ${full.meta.title}`);
      stageGameDeckHandoff(qs, `[${code}] ${full.meta.title}`);
      toast(`Đã nạp ${qs.length} câu từ đề ${code} sang KhoGame!`, 'success');
      navigateToSubApp('arena', { source: 'edumath' });
    } finally {
      setBusyCode(null);
    }
  };

  const handleDelete = async (item: CloudExamSummary) => {
    if (!window.confirm(`Xóa vĩnh viễn đề [${item.code}] "${item.name}" khỏi Cloud? Thao tác không thể hoàn tác.`)) {
      return;
    }
    setBusyCode(item.code);
    try {
      await TBSDAL.deleteExam(item.code);
      setItems((prev) => prev.filter((x) => x.code !== item.code));
      toast(`Đã xóa vĩnh viễn đề ${item.code}!`, 'success');
    } catch {
      toast('Lỗi xóa đề trên Cloud (kiểm tra quyền Giáo viên).', 'error');
    } finally {
      setBusyCode(null);
    }
  };

  const handleSaveRename = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMeta || !editName.trim()) return;
    setSavingMeta(true);
    try {
      await TBSDAL.updateExamCatalogInfo(editingMeta.code, {
        name: editName.trim(),
        folder: editFolder.trim() || 'Chung',
      });
      setItems((prev) =>
        prev.map((x) =>
          x.code === editingMeta.code ? { ...x, name: editName.trim(), folder: editFolder.trim() || 'Chung' } : x
        )
      );
      if (activeExam.meta.code?.toUpperCase() === editingMeta.code.toUpperCase()) {
        updateActiveExamMeta({ title: editName.trim(), folder: editFolder.trim() || 'Chung' });
      }
      toast(`Đã cập nhật thông tin đề [${editingMeta.code}] lên Cloud!`, 'success');
      setEditingMeta(null);
    } catch {
      toast('Không thể cập nhật lên Cloud (kiểm tra kết nối / quyền GV).', 'error');
    } finally {
      setSavingMeta(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Publish Settings for Currently Open Exam */}
      <div className="tbs-glass rounded-2xl p-5 border-l-4 border-indigo-500 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Cloud className="w-5 h-5 text-indigo-600" />
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Thiết lập xuất bản cho đề đang soạn
              </h3>
              <p className="text-xs text-slate-500">
                Đang mở:{' '}
                <strong className="text-indigo-600 dark:text-indigo-400">
                  {activeExam.meta.code ? `[${activeExam.meta.code}] ` : '[Đề mới chưa có mã] '}
                  {activeExam.meta.title}
                </strong>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {activeExam.meta.code && (
              <button
                type="button"
                onClick={() => {
                  updateActiveExamMeta({ code: undefined });
                  toast('Đã tách thành bản mới — khi xuất bản sẽ sinh Mã đề mới!', 'info');
                }}
                className="px-3 py-1.5 rounded-xl text-xs font-bold border border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950"
              >
                Tách thành mã mới
              </button>
            )}
            <button
              type="button"
              onClick={onCreateBlankExam}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold tbs-btn-emerald"
            >
              <FilePlus2 className="w-3.5 h-3.5" /> Tạo đề trắng mới
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block font-bold text-slate-500 mb-1">Thư mục / Nhóm lớp</label>
            <input
              value={activeExam.meta.folder || 'Chung'}
              onChange={(e) => updateActiveExamMeta({ folder: e.target.value })}
              placeholder="VD: TOAN 12, TOAN 11..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-500 mb-1 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> Thời gian làm bài (phút)
            </label>
            <input
              type="number"
              min={5}
              max={240}
              value={activeExam.meta.timeLimit || 90}
              onChange={(e) => updateActiveExamMeta({ timeLimit: Number(e.target.value) || 90 })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-500 mb-1 flex items-center gap-1">
              <Lock className="w-3.5 h-3.5" /> Mật khẩu vào thi (tuỳ chọn)
            </label>
            <input
              value={activeExam.meta.password || ''}
              onChange={(e) => updateActiveExamMeta({ password: e.target.value })}
              placeholder="Để trống = Mở tự do"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-500 mb-1">Khung giờ mở / đóng (tuỳ chọn)</label>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="datetime-local"
                value={activeExam.meta.openTime ? activeExam.meta.openTime.slice(0, 16) : ''}
                onChange={(e) => updateActiveExamMeta({ openTime: e.target.value ? new Date(e.target.value).toISOString() : undefined })}
                title="Giờ mở đề"
                className="px-2 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px]"
              />
              <input
                type="datetime-local"
                value={activeExam.meta.closeTime ? activeExam.meta.closeTime.slice(0, 16) : ''}
                onChange={(e) => updateActiveExamMeta({ closeTime: e.target.value ? new Date(e.target.value).toISOString() : undefined })}
                title="Giờ đóng đề"
                className="px-2 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px]"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Cloud Exam Catalog Management */}
      <div className="tbs-glass rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <FolderOpen className="w-5 h-5 text-sky-600" />
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              Kho Đề Đã Xuất Bản Trên Cloud ({items.length})
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm mã đề, tên đề..."
                className="pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:w-56 outline-none focus:border-indigo-500"
              />
            </div>
            <button
              type="button"
              onClick={loadCatalog}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Làm mới
            </button>
          </div>
        </div>

        {/* Folder filter pills */}
        <div className="flex flex-wrap gap-1.5">
          {folders.map((f) => {
            const cnt =
              f === 'ALL'
                ? items.length
                : items.filter((it) => (it.folder || 'Chung').trim().toUpperCase() === f).length;
            return (
              <button
                key={f}
                type="button"
                onClick={() => setFolderFilter(f)}
                className={`px-3 py-1 rounded-xl text-xs font-bold transition ${
                  folderFilter === f
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-indigo-50 dark:hover:bg-slate-700'
                }`}
              >
                {f === 'ALL' ? 'Tất cả' : f} ({cnt})
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="py-12 text-center text-sm font-semibold text-slate-400 animate-pulse">
            Đang tải danh sách đề thi từ Firestore...
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-400 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
            Không tìm thấy đề thi nào phù hợp.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {filtered.map((item) => {
              const isOpen = activeExam.meta.code?.toUpperCase() === item.code.toUpperCase();
              const isBusy = busyCode === item.code;
              return (
                <div
                  key={item.code}
                  className={`p-4 rounded-2xl border transition flex flex-col justify-between gap-3 ${
                    isOpen
                      ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40 ring-2 ring-indigo-400/30'
                      : 'border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-900/75 hover:border-indigo-300'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-xs font-extrabold px-2 py-0.5 rounded-lg bg-indigo-100 text-indigo-700 dark:bg-indigo-900 dark:text-indigo-200">
                          {item.code}
                        </span>
                        {isOpen && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950 px-2 py-0.5 rounded-full">
                            <CheckCircle2 className="w-3 h-3" /> Đang mở
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] font-bold text-slate-500">{item.folder || 'Chung'}</span>
                    </div>
                    <h4 className="font-extrabold text-sm text-slate-900 dark:text-white leading-snug line-clamp-2">
                      {item.name}
                    </h4>
                    {item.date && <div className="text-[11px] text-slate-400">Cập nhật: {item.date}</div>}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleOpenInStudio(item.code)}
                      className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-extrabold tbs-btn-primary disabled:opacity-50"
                    >
                      <DownloadCloud className="w-3.5 h-3.5" /> {isBusy ? 'Đang nạp...' : 'Mở sửa'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingMeta(item);
                        setEditName(item.name);
                        setEditFolder(item.folder || 'Chung');
                      }}
                      title="Đổi tên / Thư mục"
                      className="p-1.5 rounded-xl bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200 hover:bg-amber-200"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const link = new URL(`./exam.html?code=${encodeURIComponent(item.code)}`, window.location.href).href;
                        navigator.clipboard.writeText(link).then(() =>
                          toast(`Đã sao chép link phòng thi mã ${item.code}!`, 'success')
                        );
                      }}
                      title="Sao chép link phòng thi"
                      className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateToSubApp('exam', { code: item.code })}
                      title="Mở thử trong Phòng thi"
                      className="p-1.5 rounded-xl bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-200 hover:bg-sky-200"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleSendToGame(item.code)}
                      title="Đưa đề này sang 14 Game KhoGame"
                      className="p-1.5 rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-200 hover:bg-emerald-200"
                    >
                      <Gamepad2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDelete(item)}
                      title="Xóa vĩnh viễn khỏi Cloud"
                      className="p-1.5 rounded-xl bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-200 hover:bg-rose-200"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Rename / Move Folder Modal */}
      {editingMeta &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setEditingMeta(null)}
          >
            <form
              onSubmit={handleSaveRename}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl p-6 space-y-4 shadow-2xl border border-slate-200 dark:border-slate-700 tbs-fade-up"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-extrabold text-base">
                  Đổi tên & Thư mục đề <span className="font-mono text-indigo-600">{editingMeta.code}</span>
                </h3>
                <button type="button" onClick={() => setEditingMeta(null)} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-bold mb-1">Tên đề thi</label>
                  <input
                    autoFocus
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-bold"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Thư mục / Khối</label>
                  <input
                    value={editFolder}
                    onChange={(e) => setEditFolder(e.target.value)}
                    placeholder="VD: TOAN 12, TOAN 11, K10..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-semibold"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setEditingMeta(null)} className="px-4 py-2 rounded-xl text-xs font-bold border">
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={savingMeta}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold tbs-btn-primary disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" /> {savingMeta ? 'Đang lưu...' : 'Lưu thay đổi'}
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}
    </div>
  );
};
