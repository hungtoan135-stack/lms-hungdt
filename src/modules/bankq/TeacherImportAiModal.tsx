import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Sparkles,
  X,
  Bot,
  FileCode2,
  Wand2,
  SlidersHorizontal,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Search,
  Trash2,
  FolderOpen,
  FilePlus2,
  Paperclip,
  Target,
  Layers,
  Plus,
  Copy,
  Check,
  ExternalLink,
  KeyRound,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertTriangle,
  FlaskConical,
  Download,
  Loader2,
  FileText,
  Upload,
  Zap,
  ShieldCheck,
  Database,
} from 'lucide-react';
import taxonomyRaw from '@data/datasets/math-id-taxonomy.json';
import sampleExamRaw from '@data/datasets/sample-exam.json';
import { AiFileReadError, extractJsonString, parseAnyInputToExam } from '@core/question-adapter';
import { downloadStandard15ColExcelTemplate, parseUploadedQuestionFile } from '@core/excel-question-io';
import {
  buildExamPrompt,
  buildSystemPrompt,
  KNOWLEDGE_FILES,
  SKILL_INSTRUCTIONS,
  SKILL_SAMPLE_COMMANDS,
  validateAiExamJson,
  type AdherenceMode,
  type AiPromptMode,
  type SampleCommandGroup,
  type SkillPlatform,
} from '@core/ai-prompt-engine';
import type { TBSExamPackage } from '@core/types';
import { useWorkspaceStore } from '@/stores/workspace-store';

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

export type ImportTab = 'ai' | 'paste' | 'skill';

interface AiRoundRule {
  id: string;
  part: 'round1' | 'round2' | 'round3';
  count: number;
  level: string;
}

interface AttachedFileItem {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  kind: 'text' | 'binary';
  textContent?: string;
  base64Data?: string; // For Gemini Multimodal PDF / Image direct upload
}

export interface TeacherImportAiModalProps {
  open: boolean;
  defaultGrade?: string;
  initialTab?: ImportTab;
  initialAiMode?: AiPromptMode;
  defaultSaveToBank?: boolean;
  onClose: () => void;
  onImportExam: (exam: TBSExamPackage, options?: { alsoSaveToBank?: boolean }) => void;
}

const TEXT_EXT_RE = /\.(txt|md|csv|json|tex|html|htm)$/i;
const MULTIMODAL_MIME_RE = /^(application\/pdf|image\/)/i;

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const TeacherImportAiModal: React.FC<TeacherImportAiModalProps> = ({
  open,
  defaultGrade = '12',
  initialTab = 'ai',
  initialAiMode = 'formal',
  defaultSaveToBank = false,
  onClose,
  onImportExam,
}) => {
  const { toast } = useWorkspaceStore();

  const [tab, setTab] = useState<ImportTab>(initialTab);
  const [aiMode, setAiMode] = useState<AiPromptMode>(initialAiMode);
  const [grade, setGrade] = useState(defaultGrade || '12');

  // Extraction-specific options
  const [includeMatrixInExtract, setIncludeMatrixInExtract] = useState(true);
  const [upgradeVisualsInExtract, setUpgradeVisualsInExtract] = useState(true);
  const [alsoSaveToBank, setAlsoSaveToBank] = useState(defaultSaveToBank);

  // Curriculum Topic Tree state
  const [topicDrawerOpen, setTopicDrawerOpen] = useState(false);
  const [topicSearch, setTopicSearch] = useState('');
  const [selectedTopics, setSelectedTopics] = useState<string[]>([]);
  const [customTopic, setCustomTopic] = useState('');

  // Supplemental multi-file + adherence + custom request
  const [attachedFiles, setAttachedFiles] = useState<AttachedFileItem[]>([]);
  const [adherence, setAdherence] = useState<AdherenceMode>('strict');
  const [customRequest, setCustomRequest] = useState('');
  const [sourceText, setSourceText] = useState('');

  // Dynamic AI structure rounds
  const [rounds, setRounds] = useState<AiRoundRule[]>([
    { id: 'r1', part: 'round1', count: 12, level: 'Hỗn hợp (NB-TH-VD)' },
    { id: 'r2', part: 'round2', count: 4, level: 'Thông hiểu - Vận dụng' },
    { id: 'r3', part: 'round3', count: 6, level: 'Vận dụng - Thực tế' },
  ]);

  // Direct Gemini API (BYOK) state
  const [geminiKey, setGeminiKey] = useState(() => localStorage.getItem('gemini_api_key') || '');
  const [showKey, setShowKey] = useState(false);
  const [geminiModel, setGeminiModel] = useState('gemini-2.5-flash');
  const [testingKey, setTestingKey] = useState(false);
  const [keyStatus, setKeyStatus] = useState<'idle' | 'ok' | 'error'>('idle');
  const [aiBusy, setAiBusy] = useState(false);
  const [apiErrorBanner, setApiErrorBanner] = useState<{ title: string; message: string } | null>(null);

  // Tab 2: Paste JSON / LaTeX / Text state
  const [pasteText, setPasteText] = useState('');
  const [pasteError, setPasteError] = useState<{ title: string; message: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Tab 3: Skill preview & sample command filter
  const [previewPlatform, setPreviewPlatform] = useState<SkillPlatform | null>(null);
  const [cmdGroup, setCmdGroup] = useState<'all' | SampleCommandGroup>('all');
  const [expandedCmdId, setExpandedCmdId] = useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      if (defaultGrade) setGrade(defaultGrade);
      setTab(initialTab);
      setAiMode(initialAiMode);
      setAlsoSaveToBank(defaultSaveToBank);
      setApiErrorBanner(null);
    }
  }, [open, defaultGrade, initialTab, initialAiMode, defaultSaveToBank]);

  // Extract chapters & lessons for selected grade from math-id-taxonomy.json
  const curriculumChapters = useMemo(() => {
    const key = GRADE_TO_TAX_KEY[grade] || '2';
    const g = TAXONOMY[key];
    const chapters: Array<{
      id: string;
      branchName: string;
      chapterName: string;
      lessons: Array<{ code: string; label: string }>;
    }> = [];
    if (!g?.branches) return chapters;
    Object.entries(g.branches).forEach(([bKey, bVal]) => {
      Object.entries(bVal.chapters || {}).forEach(([cKey, cVal]) => {
        const lessons: Array<{ code: string; label: string }> = [];
        Object.entries(cVal.lessons || {}).forEach(([lKey, lVal]) => {
          const code = `[${key}${bKey}${cKey}?${lKey}]`;
          lessons.push({ code, label: `${code} Bài ${lKey}: ${lVal.name}` });
        });
        chapters.push({
          id: `${bKey}_${cKey}`,
          branchName: bVal.name,
          chapterName: cVal.name,
          lessons,
        });
      });
    });
    return chapters;
  }, [grade]);

  const filteredChapters = useMemo(() => {
    const q = topicSearch.trim().toLowerCase();
    if (!q) return curriculumChapters;
    return curriculumChapters
      .map((ch) => {
        const matchCh = ch.chapterName.toLowerCase().includes(q) || ch.branchName.toLowerCase().includes(q);
        const lessons = matchCh ? ch.lessons : ch.lessons.filter((l) => l.label.toLowerCase().includes(q));
        return { ...ch, lessons };
      })
      .filter((ch) => ch.lessons.length > 0);
  }, [curriculumChapters, topicSearch]);

  const binaryFiles = useMemo(() => attachedFiles.filter((f) => f.kind === 'binary'), [attachedFiles]);

  const applyAiMode = (nextMode: AiPromptMode) => {
    setAiMode(nextMode);
    setApiErrorBanner(null);
    if (nextMode === 'formal') {
      setRounds([
        { id: 'r1', part: 'round1', count: 12, level: 'Hỗn hợp (NB-TH-VD)' },
        { id: 'r2', part: 'round2', count: 4, level: 'Thông hiểu - Vận dụng' },
        { id: 'r3', part: 'round3', count: 6, level: 'Vận dụng - Thực tế' },
      ]);
    } else if (nextMode === 'practice') {
      setRounds([
        { id: 'r1', part: 'round1', count: 6, level: 'Nhận biết - Thông hiểu' },
        { id: 'r2', part: 'round2', count: 2, level: 'Thông hiểu' },
        { id: 'r3', part: 'round3', count: 2, level: 'Vận dụng' },
      ]);
    } else {
      setAdherence('strict');
    }
  };

  const applyTopicPreset = (preset: 'all' | 'gk1' | 'ck1' | 'gk2' | 'ck2' | 'thpt') => {
    const allLessons = curriculumChapters.flatMap((c) => c.lessons.map((l) => l.label));
    if (preset === 'all') {
      setSelectedTopics([]);
      setCustomTopic(`Toàn bộ chương trình Toán Lớp ${grade} (KNTT - GDPT 2018)`);
      toast(`Đã chọn Toàn bộ chương trình Lớp ${grade}`, 'info');
      return;
    }
    if (preset === 'thpt') {
      setGrade('12');
      setSelectedTopics([]);
      setCustomTopic('Đề minh họa Tốt nghiệp THPT 2025+ (Tổng hợp kiến thức Toán 12 & 11 trọng tâm, 12-4-6 câu chuẩn CV 7991)');
      applyAiMode('formal');
      toast('Đã thiết lập cấu trúc Đề TN THPT 2025+ (12-4-6 câu CV 7991)!', 'success');
      return;
    }
    const n = allLessons.length;
    if (n === 0) return;
    let slice: string[] = [];
    let title = '';
    if (preset === 'gk1') {
      slice = allLessons.slice(0, Math.max(2, Math.ceil(n * 0.25)));
      title = `Ôn tập / Kiểm tra Giữa HK1 Toán ${grade}`;
    } else if (preset === 'ck1') {
      slice = allLessons.slice(0, Math.max(4, Math.ceil(n * 0.5)));
      title = `Ôn tập / Kiểm tra Cuối HK1 Toán ${grade}`;
    } else if (preset === 'gk2') {
      slice = allLessons.slice(Math.floor(n * 0.5), Math.max(Math.floor(n * 0.5) + 2, Math.ceil(n * 0.75)));
      title = `Ôn tập / Kiểm tra Giữa HK2 Toán ${grade}`;
    } else {
      slice = allLessons.slice(Math.floor(n * 0.5));
      title = `Ôn tập / Kiểm tra Cuối HK2 Toán ${grade}`;
    }
    setSelectedTopics(slice);
    setCustomTopic(title);
    toast(`Đã chọn nhanh ${slice.length} bài cho ${title}!`, 'success');
  };

  const toggleTopic = (label: string) => {
    setSelectedTopics((prev) => (prev.includes(label) ? prev.filter((x) => x !== label) : [...prev, label]));
  };

  const toggleWholeChapter = (lessons: Array<{ label: string }>) => {
    const labels = lessons.map((l) => l.label);
    const allSelected = labels.every((l) => selectedTopics.includes(l));
    if (allSelected) {
      setSelectedTopics((prev) => prev.filter((x) => !labels.includes(x)));
    } else {
      setSelectedTopics((prev) => Array.from(new Set([...prev, ...labels])));
    }
  };

  const handleSupplementalFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const added: AttachedFileItem[] = [];
    let appendedText = '';

    for (const file of Array.from(fileList)) {
      const isText = TEXT_EXT_RE.test(file.name) || file.type.startsWith('text/');
      if (isText) {
        const content = await file.text();
        added.push({
          id: `${file.name}_${Date.now()}_${Math.random()}`,
          name: file.name,
          size: file.size,
          mimeType: file.type || 'text/plain',
          kind: 'text',
          textContent: content,
        });
        appendedText += `\n\n--- [FILE NGUỒN: ${file.name}] ---\n${content}`;
      } else {
        let base64Data: string | undefined;
        if (MULTIMODAL_MIME_RE.test(file.type) || /\.(pdf|png|jpe?g|webp|gif)$/i.test(file.name)) {
          if (file.size <= 15 * 1024 * 1024) {
            base64Data = await new Promise<string | undefined>((resolve) => {
              const reader = new FileReader();
              reader.onload = () => {
                const res = String(reader.result || '');
                const idx = res.indexOf('base64,');
                resolve(idx >= 0 ? res.slice(idx + 7) : undefined);
              };
              reader.onerror = () => resolve(undefined);
              reader.readAsDataURL(file);
            });
          }
        }
        const guessedMime =
          file.type ||
          (/\.pdf$/i.test(file.name)
            ? 'application/pdf'
            : /\.png$/i.test(file.name)
              ? 'image/png'
              : /\.jpe?g$/i.test(file.name)
                ? 'image/jpeg'
                : /\.webp$/i.test(file.name)
                  ? 'image/webp'
                  : 'application/octet-stream');
        added.push({
          id: `${file.name}_${Date.now()}_${Math.random()}`,
          name: file.name,
          size: file.size,
          mimeType: guessedMime,
          kind: 'binary',
          base64Data,
        });
      }
    }

    setAttachedFiles((prev) => [...prev, ...added]);
    if (appendedText) {
      setSourceText((prev) => (prev.trim() ? `${prev.trim()}${appendedText}` : appendedText.trim()));
    }
    toast(`Đã nạp ${added.length} tệp tài liệu nguồn!`, 'success');
  };

  // Topic Mode status summary (exact parity with V3 + extract mode)
  const topicModeStatus = useMemo(() => {
    const hasFiles = attachedFiles.length > 0 || sourceText.trim().length > 0;
    const hasTopics = selectedTopics.length > 0 || customTopic.trim().length > 0;
    if (aiMode === 'extract') {
      return hasFiles
        ? `Chế độ BÓC TÁCH ĐỀ CHUYÊN SÂU — đang nhận ${attachedFiles.length} tệp${sourceText.trim() ? ' + nội dung ô nguồn' : ''} (bảo vệ chống bịa KHONG_DOC_DUOC_FILE).`
        : 'Chế độ BÓC TÁCH ĐỀ: Hãy chọn file PDF/Word/Ảnh ở trên hoặc dán văn bản đề thi thô vào ô nguồn bên phải.';
    }
    if (hasFiles && adherence === 'strict') {
      return `Chế độ bám sát 100% tài liệu nguồn (${attachedFiles.length} tệp đính kèm${sourceText.trim() ? ' + nội dung ô nguồn' : ''}).`;
    }
    if (hasFiles && hasTopics) {
      return `Kết hợp tài liệu làm nền (${attachedFiles.length} tệp) + ${selectedTopics.length > 0 ? `${selectedTopics.length} bài SGK đã chọn` : customTopic.trim()}.`;
    }
    if (selectedTopics.length > 0) {
      return `Đang chọn ${selectedTopics.length} bài học chi tiết SGK Lớp ${grade} KNTT.`;
    }
    if (customTopic.trim()) {
      return `Chủ đề tùy chỉnh Lớp ${grade}: "${customTopic.trim()}".`;
    }
    return `Dùng toàn bộ chương trình Toán Lớp ${grade} (chưa tick bài cụ thể và chưa có tài liệu bổ sung).`;
  }, [aiMode, attachedFiles.length, sourceText, selectedTopics.length, customTopic, adherence, grade]);

  // Full Single-Source-of-Truth Prompt from @core/ai-prompt-engine
  const generatedPrompt = useMemo(() => {
    const topicRequirementLine =
      selectedTopics.length > 0
        ? `Các bài học SGK Toán ${grade} KNTT đã chọn:\n- ${selectedTopics.join('\n- ')}`
        : customTopic.trim()
          ? customTopic.trim()
          : `Toàn bộ chương trình Toán Lớp ${grade} (SGK Kết Nối Tri Thức - GDPT 2018)`;

    const safeTopic =
      customTopic.trim() ||
      (selectedTopics.length > 0 ? selectedTopics[0].replace(/^\[[^\]]+\]\s*/, '') : `Toán Lớp ${grade} KNTT`);

    return buildExamPrompt({
      mode: aiMode,
      grade,
      gradeCode: GRADE_TO_TAX_KEY[grade] || grade,
      topicRequirementLine,
      safeTopic,
      rounds: rounds.map((r) => ({ part: r.part, count: r.count, level: r.level })),
      attachedFiles: attachedFiles.map((f) => ({ name: f.name, kind: f.kind })),
      adherence,
      customRequest,
      includeMatrixInExtract,
      upgradeVisualsInExtract,
    });
  }, [
    aiMode,
    grade,
    selectedTopics,
    customTopic,
    rounds,
    attachedFiles,
    adherence,
    customRequest,
    includeMatrixInExtract,
    upgradeVisualsInExtract,
  ]);

  // Live pre-validation for Tab 2 Paste box (instant diagnostics before import)
  const livePasteAudit = useMemo(() => {
    const raw = pasteText.trim();
    if (!raw || /\\begin\{(ex|bt)\}/.test(raw)) return null;
    if (!raw.includes('{') && !raw.includes('[')) return null;
    try {
      const parsed = JSON.parse(extractJsonString(raw));
      return validateAiExamJson(parsed);
    } catch {
      return null;
    }
  }, [pasteText]);

  const filteredCommands = useMemo(() => {
    if (cmdGroup === 'all') return SKILL_SAMPLE_COMMANDS;
    return SKILL_SAMPLE_COMMANDS.filter((c) => c.group === cmdGroup);
  }, [cmdGroup]);

  if (!open) return null;

  const copyText = async (id: string, text: string, msg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      toast(msg, 'success');
      setTimeout(() => setCopiedId(null), 2200);
    } catch {
      toast('Không thể sao chép tự động — hãy chọn và copy thủ công.', 'warning');
    }
  };

  const handleCopyPromptWithSource = () => {
    const full = sourceText.trim()
      ? `${generatedPrompt}\n\n===================================================================\nNỘI DUNG TÀI LIỆU / VĂN BẢN ĐỀ THI NGUỒN (BẮT BUỘC BÁM SÁT 100%):\n"""\n${sourceText.trim()}\n"""`
      : generatedPrompt;
    copyText(
      'main-prompt',
      full,
      binaryFiles.length > 0
        ? `Đã sao chép Prompt! Nhớ đính kèm thêm ${binaryFiles.length} file (${binaryFiles.map((f) => f.name).join(', ')}) khi dán vào Web AI nhé.`
        : 'Đã sao chép trọn bộ Prompt chuẩn V4 (kèm nội dung nguồn) — dán ngay vào Gemini / ChatGPT / Claude!'
    );
  };

  const handleTestApiKey = async () => {
    const k = geminiKey.trim();
    if (!k) {
      toast('Vui lòng nhập Gemini API Key trước khi kiểm tra!', 'warning');
      return;
    }
    localStorage.setItem('gemini_api_key', k);
    setTestingKey(true);
    setKeyStatus('idle');
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': k },
        body: JSON.stringify({ contents: [{ parts: [{ text: 'Reply OK' }] }] }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setKeyStatus('ok');
      toast(`Gemini API Key hợp lệ & model ${geminiModel} phản hồi tốt!`, 'success');
    } catch (err) {
      setKeyStatus('error');
      toast(`API Key chưa hoạt động (${err instanceof Error ? err.message : 'Lỗi kết nối'}).`, 'error');
    } finally {
      setTestingKey(false);
    }
  };

  const handleGenerateViaApi = async () => {
    setApiErrorBanner(null);
    const k = geminiKey.trim();
    if (!k) {
      toast('Vui lòng nhập Gemini API Key (hoặc bấm "Sao chép Prompt" để dùng Web AI miễn phí không cần Key!).', 'warning');
      return;
    }
    const unsupportedBinaries = binaryFiles.filter((f) => !f.base64Data);
    if (unsupportedBinaries.length > 0 && !sourceText.trim()) {
      const names = unsupportedBinaries.map((f) => f.name).join(', ');
      setApiErrorBanner({
        title: 'Định dạng file cần gửi qua Web AI hoặc dán văn bản',
        message: `File (${names}) chưa hỗ trợ gửi trực tiếp qua Gemini REST API (chỉ PDF/Ảnh ≤ 15MB được gửi trực tiếp). Hãy bấm "Sao chép Prompt" và đính kèm file vào Gemini / ChatGPT / Claude, hoặc copy nội dung dán vào ô nguồn.`,
      });
      return;
    }

    localStorage.setItem('gemini_api_key', k);
    setAiBusy(true);
    try {
      const fullPrompt = sourceText.trim()
        ? `${generatedPrompt}\n\n===================================================================\nNỘI DUNG TÀI LIỆU / VĂN BẢN ĐỀ THI NGUỒN (BẮT BUỘC BÁM SÁT 100%):\n"""\n${sourceText.trim()}\n"""`
        : generatedPrompt;

      const parts: Array<Record<string, unknown>> = [{ text: fullPrompt }];

      for (const f of attachedFiles) {
        if (f.kind === 'binary' && f.base64Data) {
          parts.push({
            inlineData: {
              mimeType: f.mimeType,
              data: f.base64Data,
            },
          });
        }
      }

      const sysPrompt = buildSystemPrompt({
        mode: aiMode,
        hasSource: Boolean(sourceText.trim()),
        hasAttachedFiles: attachedFiles.length > 0,
      });

      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': k },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: sysPrompt }] },
          contents: [{ parts }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: aiMode === 'extract' ? 0.15 : 0.35,
          },
        }),
      });
      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        throw new Error(`HTTP ${res.status} ${errBody.slice(0, 140)}`);
      }
      const json = await res.json();
      const textOut = json?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || '').join('\n') || '';
      if (!textOut.trim()) throw new Error('AI không trả về nội dung văn bản.');

      // Pre-audit AI output for KHONG_DOC_DUOC_FILE & quality summary
      let visualCount = 0;
      let hintCount = 0;
      try {
        const audit = validateAiExamJson(JSON.parse(extractJsonString(textOut)));
        if (audit.isAiFileError) {
          setApiErrorBanner({
            title: `AI báo lỗi đọc tệp (${audit.errorCode || 'KHONG_DOC_DUOC_FILE'})`,
            message: audit.errorMessage || 'AI không đọc được tệp đính kèm.',
          });
          toast(audit.errorMessage || 'AI không đọc được tệp tài liệu.', 'error');
          return;
        }
        visualCount = audit.counts.withVisuals;
        hintCount = audit.counts.withHints;
      } catch {
        // Fallback to parseAnyInputToExam below
      }

      const parsed = parseAnyInputToExam(textOut);
      if (!parsed.meta.grade) parsed.meta.grade = grade;
      onImportExam(parsed, { alsoSaveToBank });
      toast(
        `${aiMode === 'extract' ? 'Đã bóc tách' : 'Gemini AI đã sinh'} "${parsed.meta.title}" (${parsed.round1.length} P.I • ${parsed.round2.length} P.II • ${parsed.round3.length} P.III${visualCount ? ` • ${visualCount} hình trực quan` : ''}${hintCount ? ` • ${hintCount} gợi ý` : ''})${alsoSaveToBank ? ' & lưu vào Ngân hàng!' : '!'}`,
        'success'
      );
      onClose();
    } catch (err) {
      if (err instanceof AiFileReadError) {
        setApiErrorBanner({
          title: `Lỗi đọc tài liệu (${err.errorCode})`,
          message: err.message,
        });
        toast(err.message, 'error');
      } else {
        const msg = err instanceof Error ? err.message : 'Kiểm tra API key hoặc thử đổi model';
        setApiErrorBanner({ title: 'Lỗi gọi Gemini API', message: msg });
        toast(`Lỗi gọi Gemini API: ${msg}`, 'error');
      }
    } finally {
      setAiBusy(false);
    }
  };

  const handleConfirmPaste = () => {
    setPasteError(null);
    if (!pasteText.trim()) {
      setPasteError({
        title: 'Chưa có dữ liệu đầu vào',
        message: 'Ô dữ liệu đang trống — vui lòng dán JSON, mã LaTeX \\begin{ex}, đề văn bản Word hoặc nạp tệp.',
      });
      return;
    }
    try {
      const parsed = parseAnyInputToExam(pasteText);
      const total = parsed.round1.length + parsed.round2.length + parsed.round3.length;
      if (total === 0) {
        setPasteError({
          title: 'Không tìm thấy câu hỏi hợp lệ',
          message:
            'Hãy kiểm tra cấu trúc JSON (round1/round2/round3 hoặc questions[]) hoặc cú pháp LaTeX \\begin{ex}...\\end{ex}.',
        });
        return;
      }
      onImportExam(parsed, { alsoSaveToBank });
      setPasteText('');
      toast(
        `Đã phân tích & nạp thành công ${total} câu hỏi (${parsed.round1.length} P.I • ${parsed.round2.length} P.II • ${parsed.round3.length} P.III)${alsoSaveToBank ? ' + lưu vào Ngân hàng!' : '!'}`,
        'success'
      );
      onClose();
    } catch (err) {
      if (err instanceof AiFileReadError) {
        setPasteError({
          title:
            err.errorCode === 'KHONG_DOC_DUOC_FILE'
              ? 'Lỗi: AI không đọc được tệp tài liệu (KHONG_DOC_DUOC_FILE)'
              : `Thông báo lỗi từ AI (${err.errorCode})`,
          message: err.message,
        });
      } else {
        setPasteError({
          title: 'Cấu trúc JSON / LaTeX chưa hợp lệ',
          message: `${err instanceof Error ? err.message : 'Sai cú pháp JSON/LaTeX'}. Nếu câu trả lời AI bị ngắt giữa chừng, hãy dùng Lệnh mẫu #9 (Tab Bộ Skill AI) yêu cầu AI viết nối tiếp phần còn lại.`,
        });
      }
    }
  };

  const handleLoadInteractiveDemoExam = async (directlyIntoStudio = false) => {
    let rawJsonText = JSON.stringify(sampleExamRaw, null, 2);
    try {
      const res = await fetch('/skills/tbs-exam-crafter/references/vi-du-mau.json');
      if (res.ok) rawJsonText = await res.text();
    } catch {
      // Fallback to bundled sampleExamRaw
    }

    const demoExam = parseAnyInputToExam(rawJsonText);
    if (directlyIntoStudio) {
      onImportExam(demoExam, { alsoSaveToBank });
      toast('Đã nạp Đề Mẫu Tương Tác (2D Plot • 3D Solid • BBT tkztab • SVG thực tế) vào Studio!', 'success');
      onClose();
    } else {
      setPasteText(rawJsonText);
      setPasteError(null);
      setTab('paste');
      toast('Đã nạp mã JSON Đề Mẫu Tương Tác vào khung — bấm "Phân Tích & Nạp Vào Studio Ngay" để sử dụng!', 'info');
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-6xl h-[92vh] flex flex-col bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden tbs-fade-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-indigo-600 via-violet-600 to-sky-600 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
              <Bot className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-black text-base sm:text-lg truncate">
                Nhập Đề Đa Định Dạng, AI Bóc Tách &amp; Trung Tâm Sinh Đề (GDPT 2018)
              </h3>
              <p className="text-[11.5px] text-white/90 truncate">
                Bóc tách PDF/Word/Ảnh/OCR • Tạo Prompt CV 7991 + API Gemini Multimodal • Dán/Nạp JSON/LaTeX • Bộ Skill Gem / GPT / Claude
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/15 hover:bg-white/25 transition shrink-0"
            title="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 3 Main Tabs */}
        <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 flex flex-wrap items-center justify-center gap-2 shrink-0">
          {(
            [
              ['ai', 'Tạo / Bóc Tách bằng AI (Prompt + API + Đa File)', Bot],
              ['paste', 'Dán / Nạp File (JSON • LaTeX • Word/TXT)', FileCode2],
              ['skill', 'Bộ Skill AI (Gem / GPT / Claude • 10 Lệnh Mẫu)', Wand2],
            ] as Array<[ImportTab, string, React.ElementType]>
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold transition ${
                tab === id
                  ? 'tbs-btn-primary shadow-md'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-indigo-400'
              }`}
            >
              <Icon className="w-4 h-4" /> {label}
            </button>
          ))}
        </div>

        {/* Main Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {/* ================= TAB 1: TẠO & BÓC TÁCH BẰNG AI GEMINI ================= */}
          {tab === 'ai' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* LEFT COLUMN: 3 Modes + Grade/Topic Tree + Multi-file + Rounds */}
              <div className="lg:col-span-7 space-y-4">
                {/* 1. 3-Mode AI Switcher (CV 7991 | Bóc tách chuyên sâu | Luyện tập nhanh) */}
                <div className="p-3.5 rounded-2xl bg-indigo-50/80 dark:bg-indigo-950/35 border border-indigo-200 dark:border-indigo-800 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-indigo-900 dark:text-indigo-200 flex items-center gap-1.5">
                      <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-600" /> Chế độ biên soạn / bóc tách AI
                    </span>
                    <span
                      className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full text-white ${
                        aiMode === 'extract'
                          ? 'bg-gradient-to-r from-amber-500 to-orange-600'
                          : aiMode === 'formal'
                            ? 'bg-indigo-600'
                            : 'bg-emerald-600'
                      }`}
                    >
                      {aiMode === 'extract'
                        ? 'Bóc tách chuyên sâu'
                        : aiMode === 'formal'
                          ? 'Chuẩn CV 7991'
                          : 'Luyện tập nhanh'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs font-bold">
                    <button
                      type="button"
                      onClick={() => applyAiMode('formal')}
                      className={`py-2 px-2.5 rounded-xl border transition ${
                        aiMode === 'formal'
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-indigo-400'
                      }`}
                    >
                      🎓 Thi nghiêm túc (CV 7991)
                    </button>
                    <button
                      type="button"
                      onClick={() => applyAiMode('extract')}
                      className={`py-2 px-2.5 rounded-xl border transition inline-flex items-center justify-center gap-1 ${
                        aiMode === 'extract'
                          ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white border-orange-500 shadow-sm'
                          : 'bg-white dark:bg-slate-900 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200 hover:bg-amber-50'
                      }`}
                    >
                      <Zap className="w-3.5 h-3.5 shrink-0" /> Bóc tách đề có sẵn
                    </button>
                    <button
                      type="button"
                      onClick={() => applyAiMode('practice')}
                      className={`py-2 px-2.5 rounded-xl border transition ${
                        aiMode === 'practice'
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-emerald-400'
                      }`}
                    >
                      ✏️ Luyện tập (Nhanh)
                    </button>
                  </div>

                  {aiMode === 'extract' ? (
                    <div className="p-2.5 rounded-xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 space-y-1.5 text-[11px] text-amber-950 dark:text-amber-200">
                      <p className="font-bold">
                        ⚡ Tự động tách chuẩn 3 phần (P.I TN • P.II Đ/S • P.III TLN), truy vết bảng đáp án + lời giải cuối đề, sửa lỗi OCR/Unicode LaTeX &amp; chống bịa tệp (KHONG_DOC_DUOC_FILE).
                      </p>
                      <div className="flex flex-wrap gap-3 pt-1">
                        <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
                          <input
                            type="checkbox"
                            checked={includeMatrixInExtract}
                            onChange={(e) => setIncludeMatrixInExtract(e.target.checked)}
                            className="rounded accent-amber-600"
                          />
                          Tự lập Ma trận &amp; Đặc tả CV 7991
                        </label>
                        <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
                          <input
                            type="checkbox"
                            checked={upgradeVisualsInExtract}
                            onChange={(e) => setUpgradeVisualsInExtract(e.target.checked)}
                            className="rounded accent-amber-600"
                          />
                          Tự nâng cấp 2D Plot / 3D Solid / BBT tkztab &amp; Gợi ý
                        </label>
                      </div>
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-600 dark:text-slate-300">
                      {aiMode === 'formal'
                        ? 'Sinh đầy đủ 3 phần chuẩn CV 7991 (12-4-6 câu), Ma trận + Đặc tả, Reason-First kiểm chứng 2 lần, ≥20% đồ thị 2D/3D/SVG/BBT & lời giải chi tiết.'
                        : 'Sinh nhanh bộ câu hỏi ôn tập 15 phút / KhoGame kèm gợi ý từng bậc (hints) và lời giải ngắn gọn dễ hiểu.'}
                    </p>
                  )}
                </div>

                {/* 2. Grade + Fast Presets + Expandable SGK KNTT Topic Tree */}
                <div className="p-3.5 rounded-2xl bg-sky-50/80 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-sky-900 dark:text-sky-200 flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5 text-sky-600" /> Khối Lớp &amp; Phạm Vi Kiến Thức (SGK KNTT)
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-600 text-white">GDPT 2018</span>
                  </div>

                  {/* Grade & 6 Presets */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <select
                      value={grade}
                      onChange={(e) => {
                        setGrade(e.target.value);
                        setSelectedTopics([]);
                      }}
                      className="px-2.5 py-1.5 rounded-xl border-2 border-sky-200 dark:border-sky-800 bg-white dark:bg-slate-900 text-xs font-black"
                    >
                      {GRADES.map((g) => (
                        <option key={g} value={g}>
                          Lớp {g}
                        </option>
                      ))}
                    </select>
                    {(
                      [
                        ['all', '✨ Toàn bộ CT'],
                        ['gk1', 'Giữa HK1'],
                        ['ck1', 'Cuối HK1'],
                        ['gk2', 'Giữa HK2'],
                        ['ck2', 'Cuối HK2'],
                        ['thpt', '🎓 Đề TN 2025'],
                      ] as const
                    ).map(([id, lbl]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => applyTopicPreset(id)}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition ${
                          id === 'thpt'
                            ? 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-200 border-purple-200 dark:border-purple-700 hover:bg-purple-100'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-sky-400'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>

                  {/* Expandable Multi-Select Curriculum Tree */}
                  <div>
                    <button
                      type="button"
                      onClick={() => setTopicDrawerOpen((v) => !v)}
                      className="w-full px-3 py-2 rounded-xl border-2 border-sky-200 dark:border-sky-800 bg-white dark:bg-slate-900 text-xs font-bold flex items-center justify-between hover:border-sky-400 transition"
                    >
                      <span className="truncate text-slate-700 dark:text-slate-200">
                        {selectedTopics.length > 0
                          ? `Đã chọn ${selectedTopics.length} bài học SGK Lớp ${grade}`
                          : `Chọn chi tiết Chương / Bài học SGK Lớp ${grade} (có thể tick nhiều)...`}
                      </span>
                      <span className="flex items-center gap-1.5 shrink-0 ml-2">
                        {selectedTopics.length > 0 && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-sky-600 text-white">
                            {selectedTopics.length}
                          </span>
                        )}
                        {topicDrawerOpen ? <ChevronUp className="w-4 h-4 text-sky-600" /> : <ChevronDown className="w-4 h-4 text-sky-600" />}
                      </span>
                    </button>

                    {topicDrawerOpen && (
                      <div className="mt-2 p-3 rounded-2xl bg-white dark:bg-slate-900 border-2 border-sky-200 dark:border-sky-800 space-y-2.5 shadow-md">
                        <div className="flex items-center gap-2">
                          <div className="relative flex-1">
                            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                              type="text"
                              value={topicSearch}
                              onChange={(e) => setTopicSearch(e.target.value)}
                              placeholder="Tìm chương, bài học, mã ID..."
                              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelectedTopics([])}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-[11px] font-bold inline-flex items-center gap-1"
                          >
                            <Trash2 className="w-3 h-3" /> Bỏ chọn
                          </button>
                        </div>

                        <div className="max-h-52 overflow-y-auto space-y-2 pr-1">
                          {filteredChapters.map((ch) => {
                            const allIn = ch.lessons.every((l) => selectedTopics.includes(l.label));
                            return (
                              <div key={ch.id} className="p-2 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 space-y-1">
                                <label className="flex items-center gap-2 text-xs font-extrabold text-sky-800 dark:text-sky-300 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={allIn}
                                    onChange={() => toggleWholeChapter(ch.lessons)}
                                    className="rounded accent-sky-600"
                                  />
                                  <span>{ch.chapterName}</span>
                                  <span className="text-[10px] font-normal text-slate-400">({ch.branchName})</span>
                                </label>
                                <div className="pl-5 space-y-1">
                                  {ch.lessons.map((l) => (
                                    <label key={l.code} className="flex items-center gap-2 text-[11.5px] text-slate-700 dark:text-slate-300 cursor-pointer hover:text-indigo-600">
                                      <input
                                        type="checkbox"
                                        checked={selectedTopics.includes(l.label)}
                                        onChange={() => toggleTopic(l.label)}
                                        className="rounded accent-indigo-600"
                                      />
                                      <span className="truncate">{l.label}</span>
                                    </label>
                                  ))}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => setTopicDrawerOpen(false)}
                            className="px-3 py-1 rounded-lg bg-sky-600 text-white text-[11px] font-bold"
                          >
                            Xong &amp; Thu gọn
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Custom Topic Input */}
                  <input
                    type="text"
                    value={customTopic}
                    onChange={(e) => setCustomTopic(e.target.value)}
                    placeholder="Nhập chủ đề / tên đề thi cần bóc tách hoặc biên soạn..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                  />
                </div>

                {/* 3. Supplemental Multi-File Source + Adherence + Custom Request */}
                <div className="p-3.5 rounded-2xl bg-emerald-50/75 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-800 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-black text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                      <FolderOpen className="w-3.5 h-3.5 text-emerald-600" /> Nguồn tài liệu bổ sung / Đề cần bóc tách (Đa định dạng)
                    </span>
                    <div className="flex items-center gap-1.5">
                      <label className="cursor-pointer inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold shadow-xs transition">
                        <FilePlus2 className="w-3.5 h-3.5" /> Chọn nhiều file
                        <input
                          type="file"
                          multiple
                          accept=".txt,.md,.csv,.json,.tex,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.png,.jpg,.jpeg,.webp,.gif"
                          className="hidden"
                          onChange={(e) => {
                            handleSupplementalFiles(e.target.files);
                            e.target.value = '';
                          }}
                        />
                      </label>
                      {attachedFiles.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setAttachedFiles([])}
                          className="px-2.5 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-[11px] font-bold"
                        >
                          Xóa hết
                        </button>
                      )}
                    </div>
                  </div>

                  {attachedFiles.length > 0 && (
                    <div className="space-y-1 max-h-28 overflow-y-auto">
                      {attachedFiles.map((f) => (
                        <div
                          key={f.id}
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 text-[11px]"
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <Paperclip className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span className="font-bold truncate">{f.name}</span>
                            <span className="text-slate-400 shrink-0">({formatFileSize(f.size)})</span>
                            {f.base64Data && (
                              <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-200 text-[9.5px] font-black shrink-0">
                                Multimodal API ✓
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => setAttachedFiles((prev) => prev.filter((x) => x.id !== f.id))}
                            className="text-rose-500 hover:text-rose-700 font-bold"
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {binaryFiles.length > 0 && (
                    <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-[11px] text-amber-900 dark:text-amber-200 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <span>
                        <strong>PDF/Ảnh (≤ 15MB)</strong> được gửi trực tiếp khi bấm nút <strong>API</strong> bên phải. Nếu dùng nút <strong>Sao chép Prompt</strong> sang Web Gemini/ChatGPT/Claude, nhớ đính kèm thêm file: <code>{binaryFiles.map((f) => f.name).join(', ')}</code> (Prompt đã có rào bảo vệ chống bịa <code>KHONG_DOC_DUOC_FILE</code>).
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2 text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() => setAdherence('strict')}
                      className={`py-1.5 px-2.5 rounded-xl border inline-flex items-center justify-center gap-1.5 transition ${
                        adherence === 'strict'
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <Target className="w-3.5 h-3.5" /> Bám sát 100% tài liệu
                    </button>
                    <button
                      type="button"
                      onClick={() => setAdherence('base')}
                      className={`py-1.5 px-2.5 rounded-xl border inline-flex items-center justify-center gap-1.5 transition ${
                        adherence === 'base'
                          ? 'bg-amber-500 text-white border-amber-500'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <Layers className="w-3.5 h-3.5" /> Lấy tài liệu làm nền
                    </button>
                  </div>

                  <textarea
                    rows={2}
                    value={customRequest}
                    onChange={(e) => setCustomRequest(e.target.value)}
                    placeholder="Yêu cầu riêng (VD: Tập trung bài toán thực tế, đổi số liệu đề cũ thành đề tương đương, bổ sung đồ thị 2D/3D...)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs resize-none"
                  />

                  <div className="px-3 py-2 rounded-xl bg-sky-50/90 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 text-[11px] font-bold text-sky-800 dark:text-sky-200">
                    ℹ️ {topicModeStatus}
                  </div>
                </div>

                {/* 4. Dynamic AI Structure Rounds (Hidden/Informative in Extract Mode) */}
                {aiMode === 'extract' ? (
                  <div className="p-3.5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-black">Chế độ Bóc tách giữ nguyên 100% số lượng câu hỏi của tài liệu gốc</div>
                      <p className="text-[11px] opacity-90 mt-0.5">
                        AI sẽ đọc từ Câu 1 đến câu cuối cùng, tự phân loại chính xác vào Phần I (TN), Phần II (Đúng/Sai), Phần III (Trả lời ngắn) và đối chiếu bảng đáp án ở cuối đề.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-slate-800 dark:text-white">
                        Cấu trúc Yêu cầu AI (3 Phần × Số câu × Mức độ):
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setRounds((prev) => [
                            ...prev,
                            { id: `r_${Date.now()}`, part: 'round1', count: 4, level: 'Vận dụng' },
                          ])
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-200 text-[11px] font-extrabold hover:bg-indigo-200"
                      >
                        <Plus className="w-3 h-3" /> Thêm Lệnh
                      </button>
                    </div>
                    <div className="space-y-2">
                      {rounds.map((r) => (
                        <div key={r.id} className="grid grid-cols-12 gap-1.5 items-center text-xs">
                          <select
                            value={r.part}
                            onChange={(e) =>
                              setRounds((prev) =>
                                prev.map((x) => (x.id === r.id ? { ...x, part: e.target.value as AiRoundRule['part'] } : x))
                              )
                            }
                            className="col-span-5 px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold text-[11.5px]"
                          >
                            <option value="round1">Phần I — Trắc nghiệm</option>
                            <option value="round2">Phần II — Đúng/Sai</option>
                            <option value="round3">Phần III — Trả lời ngắn</option>
                          </select>
                          <input
                            type="number"
                            min={1}
                            max={40}
                            value={r.count}
                            onChange={(e) =>
                              setRounds((prev) =>
                                prev.map((x) => (x.id === r.id ? { ...x, count: Math.max(1, Number(e.target.value) || 1) } : x))
                              )
                            }
                            className="col-span-2 px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-black text-center text-[11.5px]"
                          />
                          <input
                            type="text"
                            value={r.level}
                            onChange={(e) =>
                              setRounds((prev) => prev.map((x) => (x.id === r.id ? { ...x, level: e.target.value } : x)))
                            }
                            className="col-span-4 px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px]"
                          />
                          <button
                            type="button"
                            onClick={() => setRounds((prev) => (prev.length > 1 ? prev.filter((x) => x.id !== r.id) : prev))}
                            className="col-span-1 py-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg font-bold text-center"
                            title="Xóa dòng"
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* RIGHT COLUMN: Gemini API (BYOK) + Source Text Dropzone + Live Generated Prompt Box */}
              <div className="lg:col-span-5 flex flex-col gap-4">
                {/* Gemini API Key & Model Box */}
                <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border-2 border-indigo-200 dark:border-indigo-800 space-y-3 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-xs font-black text-indigo-900 dark:text-indigo-200 flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5 text-indigo-600" /> Gọi Gemini API Trực Tiếp (BYOK)
                    </span>
                    <div className="flex items-center gap-1.5">
                      <a
                        href="https://aistudio.google.com/app/apikey"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-100 dark:bg-sky-950 text-sky-700 dark:text-sky-300 text-[10.5px] font-bold hover:underline"
                      >
                        Lấy API Key <ExternalLink className="w-3 h-3" />
                      </a>
                      <button
                        type="button"
                        onClick={handleTestApiKey}
                        disabled={testingKey}
                        className="px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-200 text-[10.5px] font-bold hover:bg-amber-200"
                      >
                        {testingKey ? 'Đang thử...' : 'Kiểm tra Key'}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-12 gap-2">
                    <div className="col-span-7 relative">
                      <input
                        type={showKey ? 'text' : 'password'}
                        value={geminiKey}
                        onChange={(e) => {
                          setGeminiKey(e.target.value);
                          setKeyStatus('idle');
                        }}
                        placeholder="Nhập Gemini API Key..."
                        className="w-full pl-3 pr-8 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => setShowKey((v) => !v)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-indigo-600"
                      >
                        {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                    <select
                      value={geminiModel}
                      onChange={(e) => setGeminiModel(e.target.value)}
                      className="col-span-5 px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-bold"
                    >
                      <option value="gemini-2.5-flash">gemini-2.5-flash</option>
                      <option value="gemini-2.5-pro">gemini-2.5-pro</option>
                      <option value="gemini-2.0-flash">gemini-2.0-flash</option>
                    </select>
                  </div>

                  {keyStatus === 'ok' && (
                    <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> API Key hợp lệ — sẵn sàng sinh đề &amp; bóc tách PDF/Ảnh!
                    </div>
                  )}

                  {/* Source Textarea (with drag & drop) */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-extrabold text-slate-600 dark:text-slate-300">
                        Nội dung / Văn bản đề thi gốc (Ô nguồn — kéo thả file vào đây):
                      </label>
                      {sourceText && (
                        <button
                          type="button"
                          onClick={() => setSourceText('')}
                          className="text-[10.5px] font-bold text-rose-500 hover:underline"
                        >
                          Xóa ô nguồn
                        </button>
                      )}
                    </div>
                    <textarea
                      rows={5}
                      value={sourceText}
                      onChange={(e) => setSourceText(e.target.value)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        handleSupplementalFiles(e.dataTransfer.files);
                      }}
                      placeholder="Dán toàn bộ văn bản đề thi thô (kèm bảng đáp án & lời giải nếu có), mã LaTeX, hoặc kéo thả file TXT / MD / TEX / PDF / Ảnh vào đây..."
                      className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs leading-relaxed resize-none"
                    />
                  </div>

                  {/* Also Save to Bank Toggle */}
                  <label className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11.5px] font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={alsoSaveToBank}
                      onChange={(e) => setAlsoSaveToBank(e.target.checked)}
                      className="rounded accent-indigo-600"
                    />
                    <Database className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                    <span>Đồng thời lưu toàn bộ câu hỏi vào Ngân hàng Câu hỏi Cloud</span>
                  </label>

                  {apiErrorBanner && (
                    <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-[11px] text-rose-800 dark:text-rose-200 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-black">{apiErrorBanner.title}</div>
                        <div className="mt-0.5">{apiErrorBanner.message}</div>
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={aiBusy}
                    onClick={handleGenerateViaApi}
                    className={`w-full py-3 rounded-xl text-xs font-black uppercase tracking-wide text-white shadow-md hover:brightness-110 transition flex items-center justify-center gap-2 disabled:opacity-60 ${
                      aiMode === 'extract'
                        ? 'bg-gradient-to-r from-amber-500 via-orange-600 to-rose-500'
                        : 'bg-gradient-to-r from-indigo-600 via-blue-600 to-sky-500'
                    }`}
                  >
                    {aiBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : aiMode === 'extract' ? <Zap className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
                    {aiBusy
                      ? 'Đang gửi Gemini AI xử lý & kiểm định...'
                      : aiMode === 'extract'
                        ? '⚡ Chạy Bóc Tách Đề Bằng Gemini API'
                        : 'Tạo bằng API (Gửi AI Xử Lý & Nạp Thẳng Studio)'}
                  </button>
                </div>

                {/* Live Generated Prompt Box (Free Web AI Workflow) */}
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-2.5 flex-1 flex flex-col">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-slate-700 dark:text-slate-200">
                      Hoặc dùng miễn phí trên Web AI ({generatedPrompt.length.toLocaleString()} ký tự):
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleCopyPromptWithSource}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[11px] font-extrabold transition ${
                          copiedId === 'main-prompt' ? 'bg-emerald-600 text-white' : 'tbs-btn-primary'
                        }`}
                      >
                        {copiedId === 'main-prompt' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedId === 'main-prompt' ? 'Đã chép Prompt' : 'Sao chép Prompt'}
                      </button>
                      <a
                        href="https://gemini.google.com/app"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-[11px] font-bold hover:border-indigo-400"
                      >
                        Gemini <ExternalLink className="w-3 h-3" />
                      </a>
                      <a
                        href="https://chatgpt.com/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-[11px] font-bold hover:border-emerald-400"
                      >
                        ChatGPT <ExternalLink className="w-3 h-3" />
                      </a>
                      <a
                        href="https://claude.ai/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-[11px] font-bold hover:border-purple-400"
                      >
                        Claude <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                  <textarea
                    readOnly
                    rows={10}
                    value={generatedPrompt}
                    className="w-full flex-1 p-3 rounded-xl bg-slate-900 text-emerald-300 font-mono text-[10.5px] leading-relaxed resize-none border border-slate-800"
                  />
                </div>
              </div>
            </div>
          )}

          {/* ================= TAB 2: DÁN / NẠP FILE JSON / LATEX / WORD ================= */}
          {tab === 'paste' && (
            <div className="space-y-4 max-w-4xl mx-auto">
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-indigo-600 shrink-0" />
                  <span>
                    Hỗ trợ dán hoặc kéo thả <strong>JSON chuẩn App / Skill AI</strong> (<code>round1/2/3</code>, <code>plot</code> 2D, <code>solid</code> 3D, <code>tkztab</code>), mã <strong>LaTeX <code>\begin&#123;ex&#125;</code></strong> hoặc <strong>đề văn bản Word</strong>.
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold tbs-btn-primary">
                    <Upload className="w-3.5 h-3.5" /> Nạp .XLSX (15 cột) / .JSON / .TEX / .TXT
                    <input
                      type="file"
                      accept=".xlsx,.xls,.csv,.json,.tex,.txt,.md"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (!f) return;
                        if (/\.(xlsx|xls|csv)$/i.test(f.name)) {
                          try {
                            const { exam } = await parseUploadedQuestionFile(f, grade);
                            onImportExam(exam, { alsoSaveToBank });
                            toast(
                              `Đã nhập trực tiếp tệp Excel "${f.name}" (${exam.round1.length} P.I • ${exam.round2.length} P.II • ${exam.round3.length} P.III)!`,
                              'success'
                            );
                            onClose();
                          } catch (err) {
                            setPasteError({
                              title: 'Lỗi đọc tệp Excel / CSV',
                              message: err instanceof Error ? err.message : 'Không đọc được tệp bảng tính.',
                            });
                          }
                        } else {
                          f.text().then((txt) => {
                            setPasteText(txt);
                            setPasteError(null);
                            toast(`Đã đọc tệp "${f.name}"!`, 'info');
                          });
                        }
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      downloadStandard15ColExcelTemplate();
                      toast('Đã tải tệp Excel mẫu chuẩn 15 cột!', 'success');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700 hover:bg-emerald-100"
                  >
                    <Download className="w-3.5 h-3.5" /> Excel Mẫu 15 Cột
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLoadInteractiveDemoExam(false)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 border border-amber-300 dark:border-amber-700 hover:bg-amber-100"
                  >
                    <FlaskConical className="w-3.5 h-3.5" /> Nạp Đề Mẫu Tương Tác
                  </button>
                </div>
              </div>

              <textarea
                rows={13}
                value={pasteText}
                onChange={(e) => {
                  setPasteText(e.target.value);
                  if (pasteError) setPasteError(null);
                }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const f = e.dataTransfer.files?.[0];
                  if (f) f.text().then((txt) => setPasteText(txt));
                }}
                placeholder={'Dán nguyên văn câu trả lời JSON của Gemini Gem / ChatGPT / Claude, mã LaTeX \\begin{ex}...\\end{ex}, đề văn bản Câu 1: ... A. ... B. ... hoặc kéo thả file vào đây...'}
                className="w-full p-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-slate-950 text-emerald-300 font-mono text-xs leading-relaxed outline-none focus:border-indigo-500"
              />

              {/* Live JSON Quality Audit Strip */}
              {livePasteAudit && (
                <div
                  className={`p-3.5 rounded-2xl border text-xs space-y-2 ${
                    livePasteAudit.isAiFileError
                      ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                      : livePasteAudit.issues.length === 0
                        ? 'bg-emerald-50/90 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                        : 'bg-amber-50/90 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200'
                  }`}
                >
                  {livePasteAudit.isAiFileError ? (
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-black">Phát hiện lỗi đọc tệp từ AI ({livePasteAudit.errorCode})</div>
                        <div className="mt-0.5">{livePasteAudit.errorMessage}</div>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center gap-2 font-extrabold">
                        <ShieldCheck className="w-4 h-4 shrink-0" />
                        <span>Kiểm định JSON tức thì:</span>
                        <span className="px-2 py-0.5 rounded-md bg-white/80 dark:bg-slate-900/70">
                          P.I: {livePasteAudit.counts.r1}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-white/80 dark:bg-slate-900/70">
                          P.II: {livePasteAudit.counts.r2}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-white/80 dark:bg-slate-900/70">
                          P.III: {livePasteAudit.counts.r3}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-white/80 dark:bg-slate-900/70">
                          Hình 2D/3D/SVG/BBT: {livePasteAudit.counts.withVisuals}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-white/80 dark:bg-slate-900/70">
                          Gợi ý hints: {livePasteAudit.counts.withHints}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-white/80 dark:bg-slate-900/70">
                          Lời giải: {livePasteAudit.counts.withExplanations}
                        </span>
                      </div>
                      {livePasteAudit.issues.length > 0 && (
                        <ul className="list-disc pl-5 text-[11px] space-y-0.5">
                          {livePasteAudit.issues.slice(0, 5).map((iss, i) => (
                            <li key={i}>{iss}</li>
                          ))}
                          {livePasteAudit.issues.length > 5 && (
                            <li className="font-bold">...và {livePasteAudit.issues.length - 5} lưu ý khác (vẫn có thể nạp &amp; sửa trong Studio).</li>
                          )}
                        </ul>
                      )}
                    </>
                  )}
                </div>
              )}

              {pasteError && (
                <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-black uppercase">{pasteError.title}</div>
                    <div className="mt-0.5 font-medium">{pasteError.message}</div>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={alsoSaveToBank}
                    onChange={(e) => setAlsoSaveToBank(e.target.checked)}
                    className="rounded accent-indigo-600"
                  />
                  <Database className="w-4 h-4 text-indigo-500" />
                  Đồng thời lưu toàn bộ câu hỏi vào Ngân hàng Câu hỏi Cloud
                </label>
              </div>

              <button
                type="button"
                onClick={handleConfirmPaste}
                className="w-full py-3.5 rounded-2xl text-sm font-black uppercase tracking-wide tbs-btn-primary shadow-lg"
              >
                Phân Tích &amp; Nạp Vào Studio Ngay
              </button>
            </div>
          )}

          {/* ================= TAB 3: BỘ SKILL AI (GEM / GPT / CLAUDE) ================= */}
          {tab === 'skill' && (
            <div className="space-y-4">
              {/* Top Skill Hero */}
              <div className="p-5 rounded-2xl bg-gradient-to-r from-indigo-50 via-purple-50 to-sky-50 dark:from-indigo-950/50 dark:via-purple-950/40 dark:to-sky-950/40 border-2 border-indigo-200 dark:border-indigo-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-black text-base text-indigo-950 dark:text-indigo-100 flex items-center gap-2">
                    <Wand2 className="w-5 h-5 text-indigo-600" /> Bộ Kỹ Năng Soạn &amp; Bóc Tách Đề Chuẩn App (TBS Exam Crafter v2.0)
                  </h4>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        copyText(
                          'allinone',
                          SKILL_INSTRUCTIONS.allinone,
                          'Đã sao chép Prompt Trọn Gói (1 file duy nhất, đầy đủ schema 2D/3D/tkztab) — dán trực tiếp vào Gemini / ChatGPT / Claude!'
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-sm hover:brightness-110"
                    >
                      {copiedId === 'allinone' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      Copy Prompt Trọn Gói (Không cần upload thêm file)
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewPlatform((p) => (p === 'allinone' ? null : 'allinone'))}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:border-indigo-400"
                    >
                      <Eye className="w-3.5 h-3.5" /> {previewPlatform === 'allinone' ? 'Ẩn xem trước' : 'Xem nội dung'}
                    </button>
                    <a
                      href="/skills/tbs-exam-crafter.zip"
                      download="tbs-exam-crafter.zip"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 border border-indigo-300 dark:border-indigo-700 hover:bg-indigo-50"
                    >
                      <Download className="w-3.5 h-3.5" /> Tải trọn bộ .ZIP
                    </a>
                  </div>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  Cài 1 lần lên <strong>Gemini Gem / ChatGPT Custom GPT / Claude Project</strong> để AI tự động bóc tách file PDF/Word/Ảnh/OCR hoặc tự sinh đề Toán Lớp 6–12 chuẩn CV 7991 kèm <strong>Đồ thị 2D tương tác (slider/trace)</strong>, <strong>Hình không gian 3D kéo-xoay</strong>, <strong>Hình SVG bài toán thực tế</strong>, <strong>Bảng biến thiên tkztab</strong>, <strong>Gợi ý từng bậc (hints)</strong> và <strong>rào bảo vệ KHONG_DOC_DUOC_FILE</strong>.
                </p>

                {previewPlatform && (
                  <div className="pt-1 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-extrabold text-indigo-800 dark:text-indigo-200">
                      <span>Xem trước System Instructions ({previewPlatform.toUpperCase()} — {SKILL_INSTRUCTIONS[previewPlatform].length.toLocaleString()} ký tự):</span>
                      <button
                        type="button"
                        onClick={() => setPreviewPlatform(null)}
                        className="text-rose-500 hover:underline"
                      >
                        Thu gọn
                      </button>
                    </div>
                    <pre className="p-3.5 rounded-xl bg-slate-950 text-emerald-300 font-mono text-[10.5px] leading-relaxed whitespace-pre-wrap max-h-60 overflow-y-auto border border-slate-800">
                      {SKILL_INSTRUCTIONS[previewPlatform]}
                    </pre>
                  </div>
                )}
              </div>

              {/* 3 Platform Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {(
                  [
                    {
                      id: 'gemini' as const,
                      title: '1. Google Gemini (Gem)',
                      steps: [
                        'Vào Gem manager → New Gem.',
                        'Dán System Instructions (nút copy bên dưới).',
                        'Upload 3 tệp Knowledge ở khung dưới (hoặc dùng Prompt Trọn Gói).',
                      ],
                      btnClass: 'bg-sky-600 hover:bg-sky-700',
                      borderClass: 'border-sky-200 dark:border-sky-800',
                      url: 'https://gemini.google.com/gems/create',
                    },
                    {
                      id: 'chatgpt' as const,
                      title: '2. ChatGPT (GPT / Project)',
                      steps: [
                        'Vào Explore GPTs → Create (hoặc New Project).',
                        'Dán Instructions & bật Code Interpreter (tự giải kiểm chứng Python).',
                        'Upload 3 tệp Knowledge ở khung dưới.',
                      ],
                      btnClass: 'bg-emerald-600 hover:bg-emerald-700',
                      borderClass: 'border-emerald-200 dark:border-emerald-800',
                      url: 'https://chatgpt.com/gpts/editor',
                    },
                    {
                      id: 'claude' as const,
                      title: '3. Claude (Skill / Project)',
                      steps: [
                        'Tạo Claude Project (hoặc tải file tbs-exam-crafter.zip vào Claude Skills).',
                        'Dán Project Instructions & nạp 3 tệp Knowledge.',
                      ],
                      btnClass: 'bg-purple-600 hover:bg-purple-700',
                      borderClass: 'border-purple-200 dark:border-purple-800',
                      url: 'https://claude.ai/',
                    },
                  ]
                ).map((p) => (
                  <div
                    key={p.id}
                    className={`p-4 rounded-2xl bg-white dark:bg-slate-900 border-2 ${p.borderClass} flex flex-col justify-between gap-3`}
                  >
                    <div>
                      <div className="font-black text-sm text-slate-900 dark:text-white mb-2 flex items-center justify-between">
                        <span>{p.title}</span>
                        <a href={p.url} target="_blank" rel="noopener noreferrer" className="text-xs text-indigo-600 hover:underline inline-flex items-center gap-0.5">
                          Mở <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                      <ol className="text-xs text-slate-600 dark:text-slate-300 space-y-1 list-decimal pl-4 leading-relaxed">
                        {p.steps.map((s, idx) => (
                          <li key={idx}>{s}</li>
                        ))}
                      </ol>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => copyText(p.id, SKILL_INSTRUCTIONS[p.id], `Đã sao chép đầy đủ System Instructions cho ${p.title}!`)}
                        className={`flex-1 py-2 rounded-xl text-xs font-extrabold text-white transition flex items-center justify-center gap-1.5 ${p.btnClass}`}
                      >
                        {copiedId === p.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedId === p.id ? 'Đã sao chép!' : `Copy Instructions ${p.id.toUpperCase()}`}
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewPlatform((cur) => (cur === p.id ? null : p.id))}
                        className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-indigo-400"
                        title="Xem trước Instructions"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* 5 Individual Knowledge Files Download Grid (Full V3 Parity!) */}
              <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-black text-slate-700 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                    <Paperclip className="w-4 h-4 text-indigo-500" /> 5 Tệp Kiến Thức (Knowledge Files) dùng tải lên Gem / GPT / Claude:
                  </span>
                  <button
                    type="button"
                    onClick={() => handleLoadInteractiveDemoExam(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 border border-amber-300 dark:border-amber-700 text-[11px] font-black hover:bg-amber-100"
                  >
                    <FlaskConical className="w-3.5 h-3.5" /> Nạp thử ngay Đề Mẫu (2D/3D/tkztab) vào Studio
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs font-bold">
                  {KNOWLEDGE_FILES.map((kf) => (
                    <a
                      key={kf.id}
                      href={kf.href}
                      download={kf.fileName}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/70 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 border border-slate-200 dark:border-slate-700 hover:border-indigo-400 text-slate-700 dark:text-slate-200 transition flex items-center gap-2"
                    >
                      <Download className={`w-3.5 h-3.5 shrink-0 ${kf.accent}`} />
                      <span className="truncate">{kf.label}</span>
                    </a>
                  ))}
                </div>
              </div>

              {/* 10 Categorized Quick Copy Sample Commands (All 4 Groups from SO_TAY_CAU_LENH_MAU.md) */}
              <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border-2 border-violet-200 dark:border-violet-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-black text-violet-900 dark:text-violet-200 uppercase tracking-wide">
                      Sổ Tay Tiện Ích: 10 Câu Lệnh Mẫu Copy 1 Chạm (Gemini / ChatGPT / Claude)
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Bấm nút Sao chép ở từng tình huống rồi dán vào khung chat Gem / Custom GPT / Claude cùng file đề hoặc yêu cầu của bạn.
                    </p>
                  </div>
                  <a
                    href="/skills/tbs-exam-crafter/SO_TAY_CAU_LENH_MAU.md"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-200 border border-violet-200 dark:border-violet-700 text-[11px] font-black hover:bg-violet-100"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Mở toàn bộ Sổ tay (.md)
                  </a>
                </div>

                {/* Group Filter Pills */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      ['all', 'Tất cả (10)'],
                      ['extract', '⚡ Bóc tách đề (2)'],
                      ['generate', '🎓 Tự sinh CV 7991 & 15p (2)'],
                      ['visual', '📐 Đồ họa 2D/3D/SVG (3)'],
                      ['audit', '🛡️ Kiểm định & Xử lý lỗi (3)'],
                    ] as Array<['all' | SampleCommandGroup, string]>
                  ).map(([gid, glabel]) => (
                    <button
                      key={gid}
                      type="button"
                      onClick={() => setCmdGroup(gid)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition ${
                        cmdGroup === gid
                          ? 'bg-violet-600 text-white shadow-xs'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-violet-50'
                      }`}
                    >
                      {glabel}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {filteredCommands.map((cmd) => {
                    const isExpanded = expandedCmdId === cmd.id;
                    return (
                      <div
                        key={cmd.id}
                        className={`p-3 rounded-xl bg-slate-50 dark:bg-slate-950/70 border transition flex flex-col justify-between gap-2 ${cmd.color}`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="inline-block text-[9.5px] font-black uppercase px-1.5 py-0.5 rounded bg-white/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300 mb-1">
                                {cmd.tag}
                              </span>
                              <div className="font-extrabold text-xs leading-snug">{cmd.title}</div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => setExpandedCmdId(isExpanded ? null : cmd.id)}
                                className="p-1.5 rounded-lg bg-white/80 dark:bg-slate-800 text-slate-500 hover:text-indigo-600"
                                title="Xem nội dung câu lệnh"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => copyText(cmd.id, cmd.prompt, `Đã sao chép câu lệnh: "${cmd.title}"!`)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition ${
                                  copiedId === cmd.id
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-white dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-700 hover:bg-indigo-600 hover:text-white'
                                }`}
                              >
                                {copiedId === cmd.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                                {copiedId === cmd.id ? 'Đã chép' : 'Copy'}
                              </button>
                            </div>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">{cmd.desc}</p>
                        </div>

                        {isExpanded && (
                          <pre className="p-2.5 rounded-lg bg-slate-900 text-emerald-300 font-mono text-[10px] leading-relaxed whitespace-pre-wrap max-h-40 overflow-y-auto">
                            {cmd.prompt}
                          </pre>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
