/**
 * =========================================================================
 * REPOSITORY MANAGER PANEL (App 3 — Kho Tài Liệu, Đề Mẫu & Hình Ảnh)
 * =========================================================================
 * Preserves & upgrades GAME 3D RepositoryManager using Unified IndexedDB
 * (`idb.repoItems`) + optional Cloudinary image upload & Google Drive links.
 * =========================================================================
 */

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Upload,
  Search,
  Trash2,
  Download,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  FolderOpen,
  Link2,
  Plus,
  Eye,
  X,
  CloudUpload,
} from 'lucide-react';
import { idb } from '@core/idb-store';
import { uploadImageToCloudinary } from '@core/firebase-dal';
import type { RepoItemRecord } from '@core/types';
import { isTeacherOrAbove, useAuthStore } from '@/stores/auth-store';
import { useWorkspaceStore } from '@/stores/workspace-store';

function formatSize(bytes: number): string {
  if (!bytes || bytes <= 0) return 'Link ngoài';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const RepositoryManagerPanel: React.FC = () => {
  const { session } = useAuthStore();
  const { toast } = useWorkspaceStore();
  const isTeacher = isTeacherOrAbove(session?.role);

  const [items, setItems] = useState<RepoItemRecord[]>([]);
  const [catFilter, setCatFilter] = useState<'all' | 'exam' | 'image' | 'document'>('all');
  const [gradeFilter, setGradeFilter] = useState<string>('ALL');
  const [query, setQuery] = useState('');
  const [uploading, setUploading] = useState(false);

  // Add form state
  const [newCategory, setNewCategory] = useState<'exam' | 'image' | 'document'>('exam');
  const [newGrade, setNewGrade] = useState<string>('12');
  const [newNote, setNewNote] = useState('');
  const [linkTitle, setLinkTitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');

  // Preview lightbox
  const [preview, setPreview] = useState<RepoItemRecord | null>(null);

  const loadItems = async () => {
    const rows = await idb.repoItems.orderBy('createdAt').reverse().toArray();
    setItems(rows);
  };

  useEffect(() => {
    loadItems().catch(() => {});
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((it) => {
      if (catFilter !== 'all' && it.category !== catFilter) return false;
      if (gradeFilter !== 'ALL' && it.grade !== gradeFilter) return false;
      if (!q) return true;
      return `${it.name} ${it.note || ''} ${it.uploader}`.toLowerCase().includes(q);
    });
  }, [items, catFilter, gradeFilter, query]);

  const handleFileUpload = async (file: File, pushCloudinary: boolean) => {
    if (file.size > 12 * 1024 * 1024) {
      toast('Tệp vượt quá 12 MB — hãy nén hoặc gắn liên kết Google Drive.', 'warning');
      return;
    }
    setUploading(true);
    try {
      let dataUrl: string | undefined;
      let externalUrl: string | undefined;

      if (pushCloudinary && file.type.startsWith('image/')) {
        const up = await uploadImageToCloudinary(file);
        if (up) externalUrl = up;
      }

      if (!externalUrl) {
        dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Không thể đọc tệp cục bộ.'));
          reader.readAsDataURL(file);
        });
      }

      const detectedCat: RepoItemRecord['category'] = file.type.startsWith('image/')
        ? 'image'
        : newCategory;

      const record: RepoItemRecord = {
        id: `repo_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        category: detectedCat,
        name: file.name,
        grade: newGrade,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        dataUrl,
        externalUrl,
        uploader: session?.displayName || 'Giáo viên TBS',
        note: newNote.trim() || undefined,
        createdAt: new Date().toISOString(),
      };
      await idb.repoItems.put(record);
      setNewNote('');
      await loadItems();
      toast(
        externalUrl
          ? `☁️ Đã tải ảnh "${file.name}" lên Cloudinary & lưu vào Kho!`
          : `📁 Đã lưu "${file.name}" vào Kho học liệu Offline (IndexedDB)!`,
        'success'
      );
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Lỗi tải tệp lên kho.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleAddExternalLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkTitle.trim() || !linkUrl.trim()) {
      toast('Nhập đầy đủ Tên tài liệu và Đường dẫn Drive/Web.', 'warning');
      return;
    }
    const cleanUrl = linkUrl.trim();
    if (!/^https?:\/\//i.test(cleanUrl)) {
      toast('Liên kết phải bắt đầu bằng https:// hoặc http://', 'warning');
      return;
    }
    const record: RepoItemRecord = {
      id: `repo_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      category: newCategory,
      name: linkTitle.trim(),
      grade: newGrade,
      mimeType: 'text/uri-list',
      sizeBytes: 0,
      externalUrl: cleanUrl,
      uploader: session?.displayName || 'Giáo viên TBS',
      note: newNote.trim() || undefined,
      createdAt: new Date().toISOString(),
    };
    await idb.repoItems.put(record);
    setLinkTitle('');
    setLinkUrl('');
    setNewNote('');
    await loadItems();
    toast('🔗 Đã gắn tài liệu Drive/Web vào Kho học liệu!', 'success');
  };

  const handleDelete = async (id: string) => {
    await idb.repoItems.delete(id);
    await loadItems();
    toast('Đã xóa tài liệu khỏi kho cục bộ.', 'info');
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Teacher Upload & Link Bar */}
      {isTeacher && (
        <div className="tbs-glass rounded-2xl p-4 space-y-3 border-t-4 border-teal-500">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-black text-sm flex items-center gap-2 text-slate-900 dark:text-white">
              <FolderOpen className="w-4 h-4 text-teal-600" /> Bổ Sung Đề Mẫu, Giáo Án &amp; Hình Ảnh Vào Kho
            </h3>
            <div className="flex flex-wrap gap-1.5">
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as 'exam' | 'image' | 'document')}
                className="px-2.5 py-1.5 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
              >
                <option value="exam">Đề thi / Đề cương</option>
                <option value="document">Tài liệu / Chuyên đề</option>
                <option value="image">Hình ảnh / Sơ đồ</option>
              </select>
              <select
                value={newGrade}
                onChange={(e) => setNewGrade(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
              >
                {['12', '11', '10', '9', '8', '7', '6', 'ALL'].map((g) => (
                  <option key={g} value={g}>{g === 'ALL' ? 'Chung 6–12' : `Khối ${g}`}</option>
                ))}
              </select>
              <input
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                placeholder="Ghi chú ngắn (HK1, Ôn TN, KNTT...)"
                className="px-3 py-1.5 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 w-52"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {/* Local File & Cloudinary Upload */}
            <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border dark:border-slate-800">
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold cursor-pointer">
                <Upload className="w-3.5 h-3.5" /> {uploading ? 'Đang nạp...' : 'Tải tệp lưu Offline (PDF/DOCX/PNG/TEX)'}
                <input
                  type="file"
                  disabled={uploading}
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFileUpload(f, false);
                    e.target.value = '';
                  }}
                />
              </label>
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-extrabold cursor-pointer">
                <CloudUpload className="w-3.5 h-3.5" /> Tải Ảnh lên Cloudinary
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploading}
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFileUpload(f, true);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>

            {/* External Google Drive / Web Link */}
            <form onSubmit={handleAddExternalLink} className="flex flex-wrap items-center gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border dark:border-slate-800">
              <input
                value={linkTitle}
                onChange={(e) => setLinkTitle(e.target.value)}
                placeholder="Tên tài liệu Google Drive..."
                className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded-lg border dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <input
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://drive.google.com/..."
                className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-lg border dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-extrabold"
              >
                <Plus className="w-3.5 h-3.5" /> Gắn Link
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="tbs-glass rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['all', `Tất cả (${items.length})`],
              ['exam', 'Đề thi / Đề cương'],
              ['document', 'Tài liệu / Chuyên đề'],
              ['image', 'Hình ảnh / Sơ đồ'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setCatFilter(id)}
              className={`px-3 py-1.5 rounded-xl font-bold transition ${
                catFilter === id ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <select
            value={gradeFilter}
            onChange={(e) => setGradeFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
          >
            <option value="ALL">Mọi khối lớp</option>
            {['12', '11', '10', '9', '8', '7', '6'].map((g) => (
              <option key={g} value={g}>Khối {g}</option>
            ))}
          </select>
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm tên tài liệu..."
              className="pl-8 pr-3 py-1.5 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 w-48"
            />
          </div>
        </div>
      </div>

      {/* Items Grid */}
      {filtered.length === 0 ? (
        <div className="tbs-glass rounded-2xl p-10 text-center text-slate-400 space-y-2">
          <FolderOpen className="w-10 h-10 mx-auto opacity-50" />
          <div className="font-bold">Chưa có tài liệu nào khớp bộ lọc.</div>
          <p className="text-[11px]">Giáo viên có thể tải tệp PDF/Word/Ảnh trực tiếp hoặc gắn link Google Drive ở thanh trên.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map((item) => {
            const href = item.externalUrl || item.dataUrl || '#';
            const isImg = item.category === 'image' || item.mimeType.startsWith('image/');
            return (
              <div key={item.id} className="tbs-glass rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 flex items-center justify-center shrink-0">
                        {isImg ? <ImageIcon className="w-4 h-4" /> : item.externalUrl ? <Link2 className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
                      </div>
                      <div className="min-w-0">
                        <div className="font-extrabold text-slate-900 dark:text-white truncate" title={item.name}>
                          {item.name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {item.grade === 'ALL' ? 'Khối 6–12' : `Khối ${item.grade}`} • {formatSize(item.sizeBytes)} • {item.uploader}
                        </div>
                      </div>
                    </div>
                  </div>
                  {isImg && (item.externalUrl || item.dataUrl) && (
                    <button
                      type="button"
                      onClick={() => setPreview(item)}
                      className="block w-full h-32 rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-950 border dark:border-slate-800"
                    >
                      <img src={item.externalUrl || item.dataUrl} alt={item.name} className="w-full h-full object-cover hover:scale-105 transition" />
                    </button>
                  )}
                  {item.note && <p className="text-[11px] text-slate-600 dark:text-slate-300">{item.note}</p>}
                </div>

                <div className="flex items-center justify-between gap-1.5 pt-2 border-t dark:border-slate-800">
                  <div className="flex gap-1.5">
                    {isImg && (
                      <button
                        type="button"
                        onClick={() => setPreview(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 font-bold"
                      >
                        <Eye className="w-3.5 h-3.5" /> Xem
                      </button>
                    )}
                    {item.externalUrl ? (
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 text-white font-bold"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> Mở Link
                      </a>
                    ) : (
                      <a
                        href={href}
                        download={item.name}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-bold"
                      >
                        <Download className="w-3.5 h-3.5" /> Tải về
                      </a>
                    )}
                  </div>
                  {isTeacher && (
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                      title="Xóa khỏi kho"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Image Preview Lightbox */}
      {preview &&
        createPortal(
          <div className="fixed inset-0 z-[9999] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setPreview(null)}>
            <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-4xl w-full p-4 space-y-3" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between">
                <div className="font-black text-sm">{preview.name}</div>
                <button type="button" onClick={() => setPreview(null)} className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <img src={preview.externalUrl || preview.dataUrl} alt={preview.name} className="max-h-[75vh] mx-auto rounded-xl object-contain" />
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
