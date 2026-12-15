/**
 * =========================================================================
 * APP 3: KHO HỌC LIỆU, INFOGRAPHIC 6–12, LÝ THUYẾT & TRUNG TÂM AI SKILLS
 * (library.html)
 * =========================================================================
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Image as ImageIcon,
  FolderOpen,
  Layers,
  Sparkles,
  Megaphone,
  Search,
  Play,
  Gamepad2,
  Download,
  ExternalLink,
  RefreshCw,
  FileCode2,
  GraduationCap,
} from 'lucide-react';
import { TBSDAL } from '@core/firebase-dal';
import {
  loadPortalState,
  navigateToSubApp,
  stageGameDeckHandoff,
} from '@core/sync-bus';
import type { InfographicItem, TheoryDoc } from '@core/types';

interface ExamCatalogEntry {
  code: string;
  name: string;
  folder: string;
  grade?: string;
  date?: string;
}
import { MathContent } from '@/components/MathContent';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { InfographicGalleryPanel } from './InfographicGalleryPanel';
import { RepositoryManagerPanel } from './RepositoryManagerPanel';
import { HandbookGuidePanel } from './HandbookGuidePanel';

type LibraryTab = 'exams' | 'infographics' | 'repo' | 'theory' | 'guide' | 'news';

const AI_SKILL_PACKS = [
  {
    id: 'exam-crafter',
    title: 'TBS Exam Crafter (ZIP — Claude/ChatGPT/Gemini)',
    badge: 'Soạn đề CV 7991',
    desc: 'Skill chuẩn hóa bóc tách PDF/Ảnh/LaTeX ra đề thi JSON 4 Phần kèm đồ thị 2D/3D & bảng biến thiên.',
    href: './skills/tbs-exam-crafter.zip',
    accent: 'from-indigo-600 to-blue-600',
  },
  {
    id: 'game-crafter',
    title: 'TBS Game Crafter (ZIP — 14 Games Lớp Học)',
    badge: 'Đấu trường Game',
    desc: 'Skill sinh bộ câu hỏi nhanh cho Olympia, Kahoot, Kéo Co, Triệu Phú, Vòng Quay & Live PIN.',
    href: './skills/tbs-game-crafter.zip',
    accent: 'from-amber-500 to-orange-600',
  },
  {
    id: 'infographic-crafter',
    title: 'TBS Infographic Crafter (ZIP — Sơ Đồ A4 KNTT)',
    badge: 'Infographic 6–12',
    desc: 'Skill thiết kế Infographic Toán A4 dạng HTML tự chứa dùng trực tiếp trong Studio AI Infographic.',
    href: './skills/tbs-infographic-crafter.zip',
    accent: 'from-emerald-600 to-teal-600',
  },
  {
    id: 'infographic-template',
    title: 'Mẫu HTML Infographic A4 KNTT Chuẩn In',
    badge: 'Template HTML',
    desc: 'Tệp HTML mẫu A4 sẵn khung KaTeX, lưới 2 cột và bảng công thức sắc nét cho máy in & xuất PNG HD.',
    href: './skills/infographic-a4-mau-kntt.html',
    accent: 'from-teal-600 to-cyan-600',
  },
  {
    id: 'mathforge-3d-skill',
    title: 'MathForge 3D AI Skill (Markdown)',
    badge: 'MathForge 3D',
    desc: 'Hướng dẫn và JSON Schema để AI tạo cửa ải Boss Tầng 3D chuẩn mã ID GDPT 2018 & thang BGD 2025.',
    href: './skills/mathforge-3d-ai-skill.md',
    accent: 'from-violet-600 to-fuchsia-600',
  },
  {
    id: 'mystudents-lms-skill',
    title: 'MY STUDENTS TBS — Skill Soạn Gói LMS Vá Gốc',
    badge: 'LMS 16 Kỹ Năng',
    desc: 'Bộ Skill AI (SKILL.md) soạn gói bài tập 3 bậc (Tìm lỗi sai → Điền khuyết → Độc lập) nạp trực tiếp vào lms.html.',
    href: './skills/mystudents-tbs/SKILL.md',
    secondaryHref: './skills/mystudents-tbs/examples/sample-tbs-pack.json',
    secondaryLabel: 'Tải gói JSON mẫu',
    accent: 'from-rose-600 to-pink-600',
  },
];

export const LibraryApp: React.FC = () => {
  const { toast } = useWorkspaceStore();

  const initialTab = useMemo<LibraryTab>(() => {
    if (typeof window === 'undefined') return 'exams';
    const t = new URLSearchParams(window.location.search).get('tab');
    if (t && ['exams', 'infographics', 'repo', 'theory', 'guide', 'news'].includes(t)) {
      return t as LibraryTab;
    }
    return 'exams';
  }, []);

  const [tab, setTab] = useState<LibraryTab>(initialTab);
  const [exams, setExams] = useState<ExamCatalogEntry[]>([]);
  const [loadingExams, setLoadingExams] = useState(false);
  const [examGrade, setExamGrade] = useState<string>('ALL');
  const [examQuery, setExamQuery] = useState('');

  const [infographics, setInfographics] = useState<InfographicItem[]>([]);
  const [theoryDocs, setTheoryDocs] = useState<TheoryDoc[]>([]);
  const [selectedTheory, setSelectedTheory] = useState<TheoryDoc | null>(null);
  const [theoryGrade, setTheoryGrade] = useState<string>('ALL');

  const portalState = useMemo(() => loadPortalState(), []);

  const loadCloudData = async () => {
    setLoadingExams(true);
    try {
      const [exList, infoList, thList] = await Promise.all([
        TBSDAL.listExamCatalog().catch(() => []),
        TBSDAL.listInfographics().catch(() => []),
        TBSDAL.listTheoryArchives().catch(() => []),
      ]);
      setExams(exList);
      setInfographics(infoList);
      setTheoryDocs(thList);
      if (thList.length > 0 && !selectedTheory) {
        setSelectedTheory(thList[0]);
      }
    } finally {
      setLoadingExams(false);
    }
  };

  useEffect(() => {
    loadCloudData();
  }, []);

  const filteredExams = useMemo(() => {
    const q = examQuery.trim().toLowerCase();
    return exams.filter((ex) => {
      if (examGrade !== 'ALL' && String(ex.grade) !== examGrade) return false;
      if (!q) return true;
      return `${ex.name} ${ex.code} ${ex.folder || ''}`.toLowerCase().includes(q);
    });
  }, [exams, examGrade, examQuery]);

  const filteredTheory = useMemo(() => {
    return theoryDocs.filter((d) => theoryGrade === 'ALL' || String(d.grade) === theoryGrade);
  }, [theoryDocs, theoryGrade]);

  const handleLaunchExamToGames = async (code: string, title: string) => {
    try {
      const pkg = await TBSDAL.getExam(code, true);
      if (!pkg) {
        toast('Không tải được chi tiết đề từ Cloud.', 'error');
        return;
      }
      const qs = [...(pkg.round1 || []), ...(pkg.round2 || []), ...(pkg.round3 || [])];
      if (!qs.length) {
        toast('Đề này chưa có câu hỏi trắc nghiệm/Đ-S/TLN để đưa sang Game.', 'warning');
        return;
      }
      stageGameDeckHandoff(qs, title);
      navigateToSubApp('arena', { from: 'library' });
    } catch {
      toast('Không tải được chi tiết đề từ Cloud.', 'error');
    }
  };

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-5">
      {/* Header & Tabs */}
      <div className="tbs-glass rounded-3xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-t-4 border-emerald-500">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-emerald-600" /> Kho Học Liệu, Infographic 6–12 &amp; Trung Tâm AI Skills
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Hợp nhất Kho đề thi Cloud • Thư viện Infographic A4 (Sandbox an toàn) • Kho Tài liệu/Ảnh • Lý thuyết KNTT • Sổ tay 10 ảnh &amp; 6 gói AI Skills.
          </p>
        </div>
        <button
          type="button"
          onClick={loadCloudData}
          disabled={loadingExams}
          className="self-start lg:self-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingExams ? 'animate-spin' : ''}`} /> Đồng bộ Cloud
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 text-xs">
        {(
          [
            ['exams', `1. Kho Đề Thi Cloud (${exams.length})`, Layers],
            ['infographics', `2. Infographic 6–12 & AI Studio (${infographics.length})`, ImageIcon],
            ['repo', '3. Kho Tài Liệu & Hình Ảnh', FolderOpen],
            ['theory', `4. Thư Viện Lý Thuyết KNTT (${theoryDocs.length})`, BookOpen],
            ['guide', '5. Sổ Tay 10 Ảnh & AI Skills', Sparkles],
            ['news', '6. Bảng Tin & Liên Kết Tiện Ích', Megaphone],
          ] as Array<[LibraryTab, string, React.ElementType]>
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-extrabold transition ${
              tab === id
                ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow'
                : 'tbs-glass hover:border-emerald-400'
            }`}
          >
            <Icon className="w-3.5 h-3.5" /> {label}
          </button>
        ))}
      </div>

      {/* TAB 1: CLOUD EXAM CATALOG */}
      {tab === 'exams' && (
        <div className="space-y-4 text-xs">
          <div className="tbs-glass rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1">
              {['ALL', '12', '11', '10', '9', '8', '7', '6'].map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setExamGrade(g)}
                  className={`px-3 py-1.5 rounded-xl font-bold ${
                    examGrade === g ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800'
                  }`}
                >
                  {g === 'ALL' ? 'Tất cả khối' : `Toán ${g}`}
                </button>
              ))}
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-slate-400" />
              <input
                value={examQuery}
                onChange={(e) => setExamQuery(e.target.value)}
                placeholder="Tìm mã đề hoặc tên đề..."
                className="pl-8 pr-3 py-1.5 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 w-56"
              />
            </div>
          </div>

          {filteredExams.length === 0 ? (
            <div className="tbs-glass rounded-2xl p-10 text-center text-slate-400 space-y-2">
              <div className="font-bold">Chưa có đề thi Cloud nào hiển thị cho bộ lọc này.</div>
              <p>Giáo viên có thể soạn &amp; xuất bản đề tại App 5 (BankQ &amp; Studio GV).</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filteredExams.map((ex) => (
                <div key={ex.code} className="tbs-glass rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2 py-0.5 rounded-lg bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200 font-mono font-black">
                        {ex.code}
                      </span>
                      <span className="px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200 font-bold">
                        Khối {ex.grade || '12'}
                      </span>
                    </div>
                    <h3 className="font-black text-sm text-slate-900 dark:text-white leading-snug">{ex.name}</h3>
                    <div className="text-[11px] text-slate-500">
                      {ex.folder ? `Thư mục: ${ex.folder} • ` : ''}
                      {ex.date ? `Cập nhật: ${ex.date}` : 'Chuẩn GDPT 2018'}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-2 border-t dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => navigateToSubApp('exam', { code: ex.code })}
                      className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl tbs-btn-primary font-extrabold"
                    >
                      <Play className="w-3.5 h-3.5" /> Vào Phòng Thi
                    </button>
                    <button
                      type="button"
                      onClick={() => handleLaunchExamToGames(ex.code, ex.name)}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold"
                      title="Đưa bộ câu hỏi này sang 14 Trò chơi lớp học"
                    >
                      <Gamepad2 className="w-3.5 h-3.5" /> Game
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: INFOGRAPHICS 6-12 & SANDBOXED AI STUDIO */}
      {tab === 'infographics' && (
        <InfographicGalleryPanel
          infographics={infographics}
          onInfographicsChange={setInfographics}
        />
      )}

      {/* TAB 3: DOCUMENT & IMAGE REPOSITORY */}
      {tab === 'repo' && <RepositoryManagerPanel />}

      {/* TAB 4: KNTT THEORY LIBRARY */}
      {tab === 'theory' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
          <div className="lg:col-span-4 tbs-glass rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-black text-sm">Danh mục Lý thuyết ({filteredTheory.length})</h3>
              <select
                value={theoryGrade}
                onChange={(e) => setTheoryGrade(e.target.value)}
                className="px-2 py-1 rounded-lg border dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
              >
                <option value="ALL">Mọi khối</option>
                {['12', '11', '10', '9', '8', '7', '6'].map((g) => (
                  <option key={g} value={g}>Lớp {g}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5 max-h-[520px] overflow-y-auto">
              {filteredTheory.length === 0 ? (
                <div className="text-slate-400 py-8 text-center">
                  Chưa có bài giảng lý thuyết Cloud. Giáo viên soạn tại App 5 (Studio GV → tab Lý Thuyết) hoặc xem bản tích hợp sẵn trong LMS Toán Gốc.
                </div>
              ) : (
                filteredTheory.map((doc) => (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => setSelectedTheory(doc)}
                    className={`w-full text-left p-3 rounded-xl border transition ${
                      selectedTheory?.id === doc.id
                        ? 'bg-indigo-50 border-indigo-400 dark:bg-indigo-950/50 dark:border-indigo-700'
                        : 'border-slate-200 dark:border-slate-800 hover:border-indigo-300'
                    }`}
                  >
                    <div className="font-extrabold text-slate-900 dark:text-white">{doc.topic}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">Khối {doc.grade} • {doc.lessonCode || 'KNTT'}</div>
                  </button>
                ))
              )}
            </div>
            <button
              type="button"
              onClick={() => navigateToSubApp('lms', { tab: 'theory' })}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-extrabold inline-flex items-center justify-center gap-1.5"
            >
              <GraduationCap className="w-4 h-4" /> Mở Sổ Tay 4 Phần &amp; Slide LMS →
            </button>
          </div>

          <div className="lg:col-span-8 tbs-glass rounded-2xl p-5 space-y-4">
            {selectedTheory ? (
              <>
                <div className="border-b dark:border-slate-800 pb-3">
                  <span className="px-2 py-0.5 rounded-lg bg-indigo-100 text-indigo-800 font-bold">
                    Toán {selectedTheory.grade} {selectedTheory.lessonCode ? `• ${selectedTheory.lessonCode}` : ''}
                  </span>
                  <h2 className="text-lg font-black mt-1.5">{selectedTheory.topic}</h2>
                </div>
                {selectedTheory.summary && (
                  <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40">
                    <div className="font-black text-blue-800 dark:text-blue-200 mb-1">1. Tóm tắt trọng tâm</div>
                    <MathContent content={selectedTheory.summary} />
                  </div>
                )}
                {selectedTheory.sections && selectedTheory.sections.length > 0 && (
                  <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 space-y-2">
                    <div className="font-black text-emerald-800 dark:text-emerald-200">2. Kiến thức cốt lõi</div>
                    {selectedTheory.sections.map((sec, si) => (
                      <div key={si}>
                        <div className="font-bold">{sec.title}</div>
                        <MathContent content={sec.content} />
                      </div>
                    ))}
                  </div>
                )}
                {selectedTheory.methods && (
                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40">
                    <div className="font-black text-amber-800 dark:text-amber-200 mb-1">3. Phương pháp giải &amp; Lưu ý</div>
                    <MathContent content={selectedTheory.methods} />
                  </div>
                )}
                {selectedTheory.applications && selectedTheory.applications.length > 0 && (
                  <div className="space-y-2">
                    <div className="font-black text-indigo-700 dark:text-indigo-300">4. Bài toán Vận dụng Thực tiễn</div>
                    {selectedTheory.applications.map((app, idx) => (
                      <div key={idx} className="p-3 rounded-xl border dark:border-slate-800 space-y-1">
                        <div className="font-extrabold">{app.title}</div>
                        <MathContent content={app.problem} />
                        {app.solution && (
                          <div className="text-emerald-700 dark:text-emerald-300 pt-1">
                            <b>Lời giải:</b> <MathContent content={app.solution} inline />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="py-12 text-center text-slate-400">
                Chọn một chuyên đề lý thuyết bên trái để đọc hoặc mở trực tiếp Sổ Tay 4 Phần trong LMS Toán Gốc.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: ILLUSTRATED ROLE GUIDE + HANDBOOK + ALL 6 AI SKILL PACKS */}
      {tab === 'guide' && (
        <div className="space-y-6">
          {/* Dedicated Unified AI Skill Packs Shelf */}
          <div className="tbs-glass rounded-3xl p-5 border-t-4 border-violet-600 space-y-4">
            <div>
              <h2 className="text-lg font-black flex items-center gap-2">
                <FileCode2 className="w-5 h-5 text-violet-600" /> Trung Tâm Tải Gói AI Skills Chính Thức TBS v5.0 (6 Gói Hợp Nhất)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Tải trực tiếp gói kỹ năng AI để cài vào Gemini Gem, ChatGPT GPTs hoặc Claude Projects — soạn học liệu chuẩn 100% Schema toàn hệ sinh thái!
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              {AI_SKILL_PACKS.map((pk) => (
                <div key={pk.id} className="rounded-2xl border dark:border-slate-800 bg-white/85 dark:bg-slate-900/75 p-4 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black text-white bg-gradient-to-r ${pk.accent}`}>
                      {pk.badge}
                    </span>
                    <div className="font-black text-sm text-slate-900 dark:text-white">{pk.title}</div>
                    <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{pk.desc}</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-2 border-t dark:border-slate-800">
                    <a
                      href={pk.href}
                      download
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold"
                    >
                      <Download className="w-3.5 h-3.5" /> Tải gói Skill
                    </a>
                    {pk.secondaryHref && (
                      <a
                        href={pk.secondaryHref}
                        download
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold"
                      >
                        <Download className="w-3 h-3" /> {pk.secondaryLabel}
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <HandbookGuidePanel />
        </div>
      )}

      {/* TAB 6: PORTAL ANNOUNCEMENTS & UTILITIES */}
      {tab === 'news' && (
        <div className="space-y-4 text-xs">
          <div className="tbs-glass rounded-2xl p-5 border-l-4 border-amber-500 space-y-2">
            <div className="font-black text-sm text-amber-800 dark:text-amber-300 flex items-center gap-2">
              <Megaphone className="w-4 h-4" /> Thông Báo Mới Nhất Từ Cổng Toán Học TBS
            </div>
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 leading-relaxed">
              {portalState.announcement || 'Chào mừng năm học mới — Hệ sinh thái Toán học TBS v5.0 đã kết nối đồng bộ 6 App con!'}
            </p>
          </div>

          <div className="tbs-glass rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-sm">Danh Mục Liên Kết Tiện Ích &amp; Tài Nguyên Mở Rộng</h3>
              <button
                type="button"
                onClick={() => navigateToSubApp('portal')}
                className="text-indigo-600 dark:text-indigo-400 font-bold hover:underline"
              >
                Về Cổng Chính index.html →
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {portalState.utilities
                .filter((u) => u.visible)
                .map((u) => (
                  <a
                    key={u.id}
                    href={u.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-4 rounded-2xl border dark:border-slate-800 hover:border-indigo-500 bg-white/80 dark:bg-slate-900/70 transition flex items-start justify-between gap-2"
                  >
                    <div>
                      <div className="font-black text-sm text-slate-900 dark:text-white">{u.name}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{u.category} • {u.description}</div>
                    </div>
                    <ExternalLink className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
                  </a>
                ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
