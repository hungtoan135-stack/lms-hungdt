import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Image as ImageIcon,
  Search,
  ExternalLink,
  Plus,
  Pencil,
  Trash2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Download,
  X,
  Upload,
  CloudUpload,
  Lock,
  BookOpen,
  Layers,
  Calculator,
  Shapes,
  Sparkles,
} from 'lucide-react';
import taxonomyRaw from '@data/datasets/math-id-taxonomy.json';
import { getCloudConfig } from '@core/storage-config';
import { TBSDAL, uploadImageToCloudinary } from '@core/firebase-dal';
import { useAuthStore } from '@/stores/auth-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import type { InfographicItem } from '@core/types';
import { InfographicSkillModal } from './InfographicSkillModal';

interface TaxonomyLesson {
  name: string;
  types?: Record<string, string>;
}
interface TaxonomyChapter {
  name: string;
  lessons?: Record<string, TaxonomyLesson>;
}
interface TaxonomyBranch {
  name: string;
  chapters?: Record<string, TaxonomyChapter>;
}
interface TaxonomyGrade {
  gradeName: string;
  code: string;
  branches?: Record<string, TaxonomyBranch>;
}

const TAXONOMY = taxonomyRaw as Record<string, TaxonomyGrade>;

const GRADES = ['12', '11', '10', '9', '8', '7', '6'] as const;

const GRADE_TO_TAX_KEY: Record<string, string> = {
  '10': '0',
  '11': '1',
  '12': '2',
  '9': '9',
  '8': '8',
  '7': '7',
  '6': '6',
};

export function convertDriveImageUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  const fileMatch = trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (fileMatch?.[1]) {
    return `https://drive.google.com/thumbnail?id=${fileMatch[1]}&sz=w2000`;
  }
  const idMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (idMatch?.[1] && !trimmed.includes('/folders/')) {
    return `https://drive.google.com/thumbnail?id=${idMatch[1]}&sz=w2000`;
  }
  return trimmed;
}

function normalizeVN(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

export function getInfographicDriveFolderUrl(): string {
  const folderId = getCloudConfig().google.infographicDriveFolderId || '1SFTz4ONPh1EodIWm84b1Qsgj58ggGEjG';
  return `https://drive.google.com/drive/folders/${folderId}?lfhs=2`;
}

interface InfographicGalleryPanelProps {
  infographics: InfographicItem[];
  onInfographicsChange: (next: InfographicItem[]) => void;
  initialViewerItem?: InfographicItem | null;
  onClearInitialViewer?: () => void;
}

export const InfographicGalleryPanel: React.FC<InfographicGalleryPanelProps> = ({
  infographics,
  onInfographicsChange,
  initialViewerItem = null,
  onClearInitialViewer,
}) => {
  const { session, loginAsTeacherPin } = useAuthStore();
  const { toast } = useWorkspaceStore();
  const isTeacher = session?.role === 'teacher' || session?.role === 'superadmin';
  const driveFolderUrl = getInfographicDriveFolderUrl();

  const [selectedGrade, setSelectedGrade] = useState<string>('12');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewFilter, setViewFilter] = useState<'all' | 'uploaded'>('all');

  // Lightbox viewer modal state
  const [viewerItem, setViewerItem] = useState<{
    title: string;
    lessonCode?: string;
    grade: string;
    summary?: string;
    imageUrl?: string;
    driveUrl?: string;
    rawItem?: InfographicItem;
  } | null>(null);
  const [viewerZoom, setViewerZoom] = useState(1);

  // Sync externally opened viewer item (e.g. clicking highlight card from Exams tab)
  React.useEffect(() => {
    if (initialViewerItem) {
      setViewerZoom(1);
      setViewerItem({
        title: initialViewerItem.title,
        lessonCode: initialViewerItem.lessonCode,
        grade: initialViewerItem.grade,
        summary: initialViewerItem.summary,
        imageUrl: convertDriveImageUrl(initialViewerItem.imageUrl),
        driveUrl: initialViewerItem.driveUrl || driveFolderUrl,
        rawItem: initialViewerItem,
      });
      onClearInitialViewer?.();
    }
  }, [initialViewerItem, driveFolderUrl, onClearInitialViewer]);

  // Teacher Add / Edit Infographic Modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formGrade, setFormGrade] = useState('12');
  const [formLessonCode, setFormLessonCode] = useState('');
  const [formTitle, setFormTitle] = useState('');
  const [formSummary, setFormSummary] = useState('');
  const [formImageUrl, setFormImageUrl] = useState('');
  const [formDriveUrl, setFormDriveUrl] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [uploadingImg, setUploadingImg] = useState(false);
  const [saving, setSaving] = useState(false);
  const [skillModalOpen, setSkillModalOpen] = useState(false);
  const [skillLessonPreset, setSkillLessonPreset] = useState('');

  const normalizedQ = normalizeVN(searchQuery.trim());

  const gradeInfographics = useMemo(() => {
    return infographics.filter((item) => {
      if (selectedGrade !== 'all' && String(item.grade) !== String(selectedGrade)) return false;
      if (!normalizedQ) return true;
      const hay = normalizeVN(`${item.title} ${item.lessonCode || ''} ${item.summary || ''} lop ${item.grade}`);
      return hay.includes(normalizedQ);
    });
  }, [infographics, selectedGrade, normalizedQ]);

  const taxonomyGradeKey = GRADE_TO_TAX_KEY[selectedGrade === 'all' ? '12' : selectedGrade] || '2';
  const gradeTaxonomy = TAXONOMY[taxonomyGradeKey];

  const lessonOptionsForForm = useMemo(() => {
    const key = GRADE_TO_TAX_KEY[formGrade] || '2';
    const g = TAXONOMY[key];
    const out: Array<{ code: string; label: string }> = [];
    if (!g?.branches) return out;
    Object.entries(g.branches).forEach(([bKey, bVal]) => {
      Object.entries(bVal.chapters || {}).forEach(([cKey, cVal]) => {
        Object.entries(cVal.lessons || {}).forEach(([lKey, lVal]) => {
          const code = `[${key}${bKey}${cKey}?${lKey}]`;
          out.push({ code, label: `${code} Bài ${lKey}: ${lVal.name}` });
        });
      });
    });
    return out;
  }, [formGrade]);

  const openEditor = (preset?: { item?: InfographicItem; grade?: string; lessonCode?: string; title?: string }) => {
    setPinInput('');
    if (preset?.item) {
      setEditingId(preset.item.id);
      setFormGrade(String(preset.item.grade || '12'));
      setFormLessonCode(preset.item.lessonCode || '');
      setFormTitle(preset.item.title || '');
      setFormSummary(preset.item.summary || '');
      setFormImageUrl(preset.item.imageUrl || '');
      setFormDriveUrl(preset.item.driveUrl || '');
    } else {
      setEditingId(null);
      setFormGrade(preset?.grade || (selectedGrade === 'all' ? '12' : selectedGrade));
      setFormLessonCode(preset?.lessonCode || '');
      setFormTitle(preset?.title || '');
      setFormSummary('');
      setFormImageUrl('');
      setFormDriveUrl('');
    }
    setEditorOpen(true);
  };

  const handleFileUpload = async (file: File) => {
    setUploadingImg(true);
    try {
      const url = await uploadImageToCloudinary(file);
      setFormImageUrl(url);
      toast('Đã tải ảnh Infographic lên Cloudinary thành công!', 'success');
    } catch {
      const reader = new FileReader();
      reader.onload = () => {
        setFormImageUrl(String(reader.result || ''));
        toast('Đã nạp ảnh cục bộ (dự phòng Base64)!', 'info');
      };
      reader.readAsDataURL(file);
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSaveInfographic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      toast('Vui lòng nhập tiêu đề Infographic!', 'warning');
      return;
    }
    if (!formImageUrl.trim() && !formDriveUrl.trim()) {
      toast('Vui lòng tải ảnh lên hoặc dán đường dẫn ảnh / Google Drive!', 'warning');
      return;
    }
    if (!isTeacher) {
      if (!pinInput.trim()) {
        toast('Vui lòng nhập mã PIN Giáo viên để lưu Infographic!', 'warning');
        return;
      }
      const ok = await loginAsTeacherPin(pinInput.trim());
      if (!ok) {
        toast('Mã PIN Giáo viên không chính xác!', 'error');
        return;
      }
    }

    setSaving(true);
    try {
      const cleanImg = convertDriveImageUrl(formImageUrl.trim() || formDriveUrl.trim());
      const item: InfographicItem = {
        id: editingId || `info_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        grade: formGrade,
        lessonCode: formLessonCode.trim() || undefined,
        title: formTitle.trim(),
        summary: formSummary.trim() || 'Sơ đồ tư duy & Tóm tắt kiến thức cốt lõi GDPT 2018',
        imageUrl: cleanImg,
        driveUrl: formDriveUrl.trim() || undefined,
        updatedAt: new Date().toISOString(),
      };

      const existingIdx = infographics.findIndex(
        (x) => x.id === item.id || (item.lessonCode && x.lessonCode === item.lessonCode && String(x.grade) === String(item.grade))
      );
      const nextList =
        existingIdx >= 0
          ? infographics.map((x, idx) => (idx === existingIdx ? item : x))
          : [item, ...infographics];

      onInfographicsChange(nextList);
      await TBSDAL.saveInfographics(nextList, session?.displayName || 'Giáo viên TBS');
      toast('Đã lưu & đồng bộ Infographic lên Cloud thành công!', 'success');
      setEditorOpen(false);
    } catch {
      toast('Đã lưu Infographic vào bộ nhớ cục bộ.', 'info');
      setEditorOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteInfographic = async (id: string) => {
    if (!isTeacher) return;
    if (!window.confirm('Bạn có chắc muốn xóa Infographic này khỏi danh sách?')) return;
    const nextList = infographics.filter((x) => x.id !== id);
    onInfographicsChange(nextList);
    setViewerItem(null);
    try {
      await TBSDAL.saveInfographics(nextList, session?.displayName || 'Giáo viên TBS');
      toast('Đã xóa Infographic và đồng bộ Cloud!', 'success');
    } catch {
      toast('Đã xóa Infographic cục bộ.', 'info');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Action & Google Drive Banner */}
      <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-emerald-50 via-teal-50/70 to-indigo-50/80 dark:from-emerald-950/40 dark:via-slate-900/80 dark:to-indigo-950/40 border border-emerald-200/80 dark:border-emerald-800/60 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-lg shadow-emerald-500/25 shrink-0">
            <ImageIcon className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                Kho Infographic & Sơ Đồ Tư Duy Toán 6–12
              </h3>
              <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-900/80 dark:text-emerald-200">
                {infographics.length} ảnh HD đã đồng bộ
              </span>
            </div>
            <p className="text-[13px] text-slate-600 dark:text-slate-300 mt-0.5">
              Tóm tắt kiến thức trọng tâm theo từng Chương / Bài GDPT 2018 — xem ảnh HD phóng to hoặc mở kho Google Drive
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setSkillLessonPreset('');
              setSkillModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-[13px] font-extrabold bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white shadow-md whitespace-nowrap transition"
          >
            <Sparkles className="w-4 h-4" /> Skill Tạo Infographic A4
          </button>
          <a
            href={driveFolderUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-[13px] font-extrabold tbs-btn-gold whitespace-nowrap"
          >
            <ExternalLink className="w-4 h-4" /> Mở Kho Drive
          </a>
          <button
            type="button"
            onClick={() => openEditor()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-[13px] font-extrabold tbs-btn-primary whitespace-nowrap"
          >
            {isTeacher ? <Plus className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
            {isTeacher ? 'Thêm Infographic' : 'Quản lý Infographic'}
          </button>
        </div>
      </div>

      {/* Grade Selector + Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedGrade('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition ${
              selectedGrade === 'all'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-slate-700'
            }`}
          >
            Tất cả ({infographics.length})
          </button>
          {GRADES.map((g) => {
            const count = infographics.filter((x) => String(x.grade) === g).length;
            const active = selectedGrade === g;
            return (
              <button
                key={g}
                type="button"
                onClick={() => setSelectedGrade(g)}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 ${
                  active
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-indigo-50 dark:hover:bg-slate-700'
                }`}
              >
                <span>Lớp {g}</span>
                {count > 0 && (
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                      active ? 'bg-white/25 text-white' : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-200'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm bài học, mã chuyên đề..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[13px] outline-none focus:border-indigo-500"
            />
          </div>
          <button
            type="button"
            onClick={() => setViewFilter((v) => (v === 'all' ? 'uploaded' : 'all'))}
            className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap border transition ${
              viewFilter === 'uploaded'
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
            title="Chỉ hiện các bài đã tải ảnh HD"
          >
            {viewFilter === 'uploaded' ? 'Chỉ ảnh HD ✓' : 'Lọc ảnh HD'}
          </button>
        </div>
      </div>

      {/* SECTION A: Uploaded HD Infographics Visual Gallery */}
      {gradeInfographics.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-extrabold text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" />
              Ảnh Infographic HD sẵn sàng xem ngay ({gradeInfographics.length})
            </h4>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {gradeInfographics.map((item) => {
              const imgSrc = convertDriveImageUrl(item.imageUrl);
              return (
                <div
                  key={item.id}
                  onClick={() => {
                    setViewerZoom(1);
                    setViewerItem({
                      title: item.title,
                      lessonCode: item.lessonCode,
                      grade: item.grade,
                      summary: item.summary,
                      imageUrl: imgSrc,
                      driveUrl: item.driveUrl || driveFolderUrl,
                      rawItem: item,
                    });
                  }}
                  className="group cursor-pointer rounded-2xl overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 tbs-glass-hover flex flex-col"
                >
                  <div className="relative aspect-[16/10] bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    {imgSrc ? (
                      <img
                        src={imgSrc}
                        alt={item.title}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-400">
                        <ImageIcon className="w-10 h-10" />
                      </div>
                    )}
                    <div className="absolute top-2 left-2 flex items-center gap-1">
                      <span className="px-2 py-0.5 rounded-lg bg-slate-900/75 text-white text-[10px] font-extrabold backdrop-blur-sm">
                        Lớp {item.grade}
                      </span>
                      {item.lessonCode && (
                        <span className="px-2 py-0.5 rounded-lg bg-indigo-600/90 text-white text-[10px] font-mono font-bold backdrop-blur-sm">
                          {item.lessonCode}
                        </span>
                      )}
                    </div>
                    {isTeacher && (
                      <div className="opacity-0 group-hover:opacity-100 absolute top-2 right-2 flex items-center gap-1 transition">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditor({ item });
                          }}
                          className="p-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white shadow"
                          title="Chỉnh sửa"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteInfographic(item.id);
                          }}
                          className="p-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white shadow"
                          title="Xóa"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="p-3.5 flex-1 flex flex-col justify-between gap-1.5">
                    <h5 className="font-bold text-[13.5px] text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-300 line-clamp-2 leading-snug">
                      {item.title}
                    </h5>
                    {item.summary && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{item.summary}</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {gradeInfographics.length === 0 && viewFilter === 'uploaded' && (
        <div className="p-8 text-center rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 space-y-2">
          <ImageIcon className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-600" />
          <p className="text-sm font-bold text-slate-600 dark:text-slate-300">
            Chưa có ảnh Infographic HD riêng nào được tải lên cho bộ lọc hiện tại.
          </p>
          <p className="text-xs text-slate-500">
            Bạn có thể xem toàn bộ thư mục trên <strong>Google Drive</strong> hoặc tắt nút <strong>Lọc ảnh HD</strong> để duyệt cây chương trình Toán 6–12 bên dưới.
          </p>
        </div>
      )}

      {/* SECTION B: Structured GDPT 2018 Curriculum Tree (Chapters & Lessons) */}
      {viewFilter === 'all' && gradeTaxonomy?.branches && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-extrabold text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <Layers className="w-4 h-4 text-indigo-600" />
              Danh mục bài học GDPT 2018 — {gradeTaxonomy.gradeName}
            </h4>
            <span className="text-xs text-slate-500">Bấm vào từng bài để xem Infographic hoặc mở trên Drive</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {Object.entries(gradeTaxonomy.branches).map(([bKey, bVal]) => {
              const isAlgebra = bKey === 'D';
              return (
                <div
                  key={bKey}
                  className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-900/75 overflow-hidden flex flex-col"
                >
                  <div
                    className={`px-4 py-3 border-b border-slate-200 dark:border-slate-700 flex items-center gap-2 font-extrabold text-xs uppercase tracking-wide ${
                      isAlgebra
                        ? 'bg-indigo-50/90 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-200'
                        : 'bg-emerald-50/90 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200'
                    }`}
                  >
                    {isAlgebra ? <Calculator className="w-4 h-4" /> : <Shapes className="w-4 h-4" />}
                    <span>Phần: {bVal.name}</span>
                  </div>

                  <div className="p-3.5 space-y-3">
                    {Object.entries(bVal.chapters || {}).map(([cKey, cVal]) => {
                      const lessons = Object.entries(cVal.lessons || {}).filter(([lKey, lVal]) => {
                        if (!normalizedQ) return true;
                        const code = `[${taxonomyGradeKey}${bKey}${cKey}?${lKey}]`;
                        return normalizeVN(`${code} chuong ${cKey} ${cVal.name} bai ${lKey} ${lVal.name}`).includes(normalizedQ);
                      });
                      if (lessons.length === 0) return null;

                      return (
                        <div
                          key={cKey}
                          className="rounded-xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70 p-3 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-slate-800 dark:text-slate-100">
                            <span>
                              [{taxonomyGradeKey}
                              {bKey}
                              {cKey}] Chương {cKey}: {cVal.name}
                            </span>
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 shrink-0">
                              {lessons.length} bài
                            </span>
                          </div>

                          <div className="space-y-1.5">
                            {lessons.map(([lKey, lVal]) => {
                              const lessonCode = `[${taxonomyGradeKey}${bKey}${cKey}?${lKey}]`;
                              const lessonTitle = `Bài ${lKey}: ${lVal.name}`;
                              const activeGradeNum = selectedGrade === 'all' ? '12' : selectedGrade;
                              const matched = infographics.find(
                                (x) =>
                                  x.lessonCode === lessonCode ||
                                  (String(x.grade) === activeGradeNum && x.title && x.title.includes(lVal.name))
                              );
                              const hasImg = Boolean(matched?.imageUrl);

                              return (
                                <button
                                  key={lKey}
                                  type="button"
                                  onClick={() => {
                                    setViewerZoom(1);
                                    setViewerItem({
                                      title: matched?.title || lessonTitle,
                                      lessonCode,
                                      grade: activeGradeNum,
                                      summary: matched?.summary || `Sơ đồ tư duy ${lessonTitle} (${gradeTaxonomy.gradeName})`,
                                      imageUrl: matched?.imageUrl ? convertDriveImageUrl(matched.imageUrl) : undefined,
                                      driveUrl: matched?.driveUrl || driveFolderUrl,
                                      rawItem: matched,
                                    });
                                  }}
                                  className={`w-full text-left px-3 py-2 rounded-xl border transition flex items-center justify-between gap-2 group ${
                                    hasImg
                                      ? 'bg-indigo-50/70 dark:bg-indigo-950/40 border-indigo-200 dark:border-indigo-800 hover:border-indigo-400'
                                      : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-700 hover:border-indigo-300 hover:bg-indigo-50/40 dark:hover:bg-slate-800'
                                  }`}
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <ImageIcon
                                      className={`w-3.5 h-3.5 shrink-0 ${hasImg ? 'text-indigo-600' : 'text-amber-500'}`}
                                    />
                                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200 group-hover:text-indigo-700 dark:group-hover:text-indigo-300 truncate">
                                      <span className="font-mono text-[11px] text-slate-400 mr-1">{lessonCode}</span>
                                      {lessonTitle}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    {hasImg && (
                                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 font-extrabold">
                                        Ảnh HD
                                      </span>
                                    )}
                                    <span className="text-[11px] px-2 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-300 font-bold group-hover:bg-indigo-600 group-hover:text-white transition">
                                      Xem
                                    </span>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* FULLSCREEN ZOOMABLE INFOGRAPHIC VIEWER MODAL (portaled to document.body above header) */}
      {viewerItem &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-2 sm:p-4"
            onClick={() => setViewerItem(null)}
          >
          <div
            className="w-full max-w-5xl max-h-[92vh] bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 flex flex-col overflow-hidden tbs-fade-up"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-lg bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-200">
                    Lớp {viewerItem.grade}
                  </span>
                  {viewerItem.lessonCode && (
                    <span className="text-[11px] font-mono font-bold text-slate-500">{viewerItem.lessonCode}</span>
                  )}
                </div>
                <h3 className="font-extrabold text-base text-slate-900 dark:text-white truncate mt-0.5">
                  {viewerItem.title}
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {viewerItem.imageUrl && (
                  <>
                    <button
                      type="button"
                      onClick={() => setViewerZoom((z) => Math.max(0.6, +(z - 0.25).toFixed(2)))}
                      className="p-2 rounded-xl bg-slate-200/80 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700"
                      title="Thu nhỏ"
                    >
                      <ZoomOut className="w-4 h-4" />
                    </button>
                    <span className="text-xs font-mono font-bold w-11 text-center">{Math.round(viewerZoom * 100)}%</span>
                    <button
                      type="button"
                      onClick={() => setViewerZoom((z) => Math.min(2.5, +(z + 0.25).toFixed(2)))}
                      className="p-2 rounded-xl bg-slate-200/80 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700"
                      title="Phóng to"
                    >
                      <ZoomIn className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewerZoom(1)}
                      className="p-2 rounded-xl bg-slate-200/80 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700"
                      title="100%"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                    <a
                      href={viewerItem.imageUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      download
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-extrabold tbs-btn-emerald"
                    >
                      <Download className="w-3.5 h-3.5" /> Ảnh gốc
                    </a>
                  </>
                )}
                <a
                  href={viewerItem.driveUrl || driveFolderUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-extrabold tbs-btn-gold"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Mở Drive
                </a>
                <button
                  type="button"
                  onClick={() => {
                    const target = viewerItem;
                    setViewerItem(null);
                    openEditor(
                      target.rawItem
                        ? { item: target.rawItem }
                        : { grade: target.grade, lessonCode: target.lessonCode, title: target.title }
                    );
                  }}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-extrabold bg-indigo-600 hover:bg-indigo-700 text-white"
                  title="Tải ảnh hoặc cập nhật Infographic cho bài này"
                >
                  <Pencil className="w-3.5 h-3.5" /> {viewerItem.rawItem ? 'Sửa' : 'Gắn ảnh HD'}
                </button>
                <button
                  type="button"
                  onClick={() => setViewerItem(null)}
                  className="p-2 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950 text-slate-500 hover:text-rose-600"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-auto p-4 sm:p-6 bg-slate-100/80 dark:bg-slate-950/70 flex flex-col items-center justify-center min-h-[340px]">
              {viewerItem.imageUrl ? (
                <div className="overflow-auto max-w-full">
                  <img
                    src={viewerItem.imageUrl}
                    alt={viewerItem.title}
                    style={{ transform: `scale(${viewerZoom})`, transformOrigin: 'top center' }}
                    className="max-w-full max-h-[68vh] rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 transition-transform"
                  />
                </div>
              ) : (
                <div className="max-w-md text-center space-y-4 p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg">
                  <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-100 dark:bg-amber-950 text-amber-600 flex items-center justify-center">
                    <BookOpen className="w-8 h-8" />
                  </div>
                  <div className="space-y-1.5">
                    <h4 className="font-extrabold text-base text-slate-900 dark:text-white">
                      Bài này đang lưu trên Kho Google Drive
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      {viewerItem.summary}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <a
                      href={viewerItem.driveUrl || driveFolderUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-extrabold tbs-btn-gold"
                    >
                      <ExternalLink className="w-4 h-4" /> Mở thư mục Google Drive
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        const t = viewerItem;
                        setViewerItem(null);
                        openEditor({ grade: t.grade, lessonCode: t.lessonCode, title: t.title });
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-extrabold tbs-btn-primary"
                    >
                      <Upload className="w-4 h-4" /> Tải ảnh HD lên đây
                    </button>
                  </div>
                </div>
              )}
            </div>

            {viewerItem.summary && viewerItem.imageUrl && (
              <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900">
                {viewerItem.summary}
              </div>
            )}
          </div>
        </div>,
        document.body
      )}

      {/* TEACHER ADD / EDIT INFOGRAPHIC MODAL (portaled to document.body above header) */}
      {editorOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
            onClick={() => setEditorOpen(false)}
          >
          <form
            onSubmit={handleSaveInfographic}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden tbs-fade-up"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600 flex items-center justify-center">
                  <ImageIcon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white">
                    {editingId ? 'Cập Nhật Infographic' : 'Thêm Infographic Toán 6–12 Mới'}
                  </h3>
                  <p className="text-[11px] text-slate-500">Tải ảnh Full HD lên Cloudinary hoặc dán link Google Drive</p>
                </div>
              </div>
              <button type="button" onClick={() => setEditorOpen(false)} className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3.5 text-xs">
              {!isTeacher && (
                <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex flex-col sm:flex-row sm:items-center gap-2">
                  <span className="font-bold text-amber-800 dark:text-amber-200 flex items-center gap-1.5">
                    <Lock className="w-4 h-4 shrink-0" /> Mã PIN Giáo viên:
                  </span>
                  <input
                    type="password"
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value)}
                    placeholder="Nhập mã PIN giáo viên..."
                    className="flex-1 px-3 py-1.5 rounded-xl border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 font-bold"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Khối lớp</label>
                  <select
                    value={formGrade}
                    onChange={(e) => setFormGrade(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
                  >
                    {GRADES.map((g) => (
                      <option key={g} value={g}>
                        Toán Lớp {g}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Gắn với bài học GDPT 2018 (tuỳ chọn)
                  </label>
                  <select
                    value={formLessonCode}
                    onChange={(e) => {
                      const code = e.target.value;
                      setFormLessonCode(code);
                      const found = lessonOptionsForForm.find((o) => o.code === code);
                      if (found && !formTitle.trim()) {
                        setFormTitle(found.label.replace(code, '').trim());
                      }
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
                  >
                    <option value="">-- Chọn bài học theo chương trình --</option>
                    {lessonOptionsForForm.map((opt) => (
                      <option key={opt.code} value={opt.code}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Tiêu đề Infographic *</label>
                <input
                  type="text"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="VD: Bài 1: Tính đơn điệu và cực trị của hàm số"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Mô tả tóm tắt</label>
                <input
                  type="text"
                  value={formSummary}
                  onChange={(e) => setFormSummary(e.target.value)}
                  placeholder="Tóm tắt công thức, sơ đồ tư duy giải nhanh..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-slate-700 dark:text-slate-200">Hình ảnh Infographic (HD / 4K)</span>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    {uploadingImg ? 'Đang tải...' : 'Chọn ảnh từ máy'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={uploadingImg}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleFileUpload(f);
                        e.currentTarget.value = '';
                      }}
                    />
                  </label>
                </div>
                <input
                  type="text"
                  value={formImageUrl}
                  onChange={(e) => setFormImageUrl(e.target.value)}
                  placeholder="Hoặc dán link ảnh trực tiếp (Cloudinary / Google Drive file link)..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-[11px]"
                />
                {formImageUrl && (
                  <div className="flex items-center gap-3 p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                    <img
                      src={convertDriveImageUrl(formImageUrl)}
                      alt="Preview"
                      className="w-20 h-14 rounded-lg object-cover border border-slate-200"
                    />
                    <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                      Đã nạp ảnh xem trước sẵn sàng lưu!
                    </span>
                  </div>
                )}
              </div>

              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Link Google Drive gốc (tuỳ chọn)
                </label>
                <input
                  type="text"
                  value={formDriveUrl}
                  onChange={(e) => setFormDriveUrl(e.target.value)}
                  placeholder="https://drive.google.com/..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-[11px]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900">
              <button type="button" onClick={() => setEditorOpen(false)} className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-700">
                Hủy
              </button>
              <button
                type="submit"
                disabled={saving || uploadingImg}
                className="px-5 py-2 rounded-xl text-xs font-extrabold tbs-btn-emerald inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                <CloudUpload className="w-4 h-4" />
                {saving ? 'Đang lưu...' : 'Lưu & Đồng Bộ Cloud'}
              </button>
            </div>
          </form>
        </div>,
        document.body
      )}

      {/* Skill AI Tạo Infographic A4 (4 Phần KNTT GDPT 2018) */}
      <InfographicSkillModal
        open={skillModalOpen}
        onClose={() => setSkillModalOpen(false)}
        defaultGrade={selectedGrade === 'all' ? '12' : selectedGrade}
        defaultLessonLabel={skillLessonPreset}
        infographics={infographics}
        onInfographicsChange={onInfographicsChange}
      />
    </div>
  );
};
