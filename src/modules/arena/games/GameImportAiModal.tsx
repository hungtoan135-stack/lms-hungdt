import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bot,
  Check,
  ClipboardPaste,
  Copy,
  Database,
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  FileText,
  Gamepad2,
  KeyRound,
  Loader2,
  Paperclip,
  Play,
  Sparkles,
  Upload,
  Wand2,
  X,
  Zap,
  AlertTriangle,
} from 'lucide-react';
import {
  buildGameAiPrompt,
  GAME_KNOWLEDGE_FILES,
  GAME_SAMPLE_COMMANDS,
  GAME_SKILL_INSTRUCTIONS,
  validateAiExamJson,
  type SkillPlatform,
} from '@core/ai-prompt-engine';
import {
  AiFileReadError,
  examToCanonicalQuestions,
  extractJsonString,
  parseAnyInputToExam,
  parseRawVietnameseText,
} from '@core/question-adapter';
import {
  downloadStandard15ColExcelTemplate,
  exportQuestionsToExcel15Cols,
  parseUploadedQuestionFile,
} from '@core/excel-question-io';
import { MathContent } from '@/components/MathContent';
import { useWorkspaceStore } from '@/stores/workspace-store';
import type { TBSQuestion } from '@core/types';

type GameImportTab = 'file' | 'ai' | 'word' | 'skill';

interface GameImportAiModalProps {
  open: boolean;
  currentDeck: TBSQuestion[];
  currentDeckTitle: string;
  onClose: () => void;
  onImportQuestions: (questions: TBSQuestion[], deckTitle: string, options?: { alsoSaveToBank?: boolean }) => void;
}

const GRADES = ['12', '11', '10', '9', '8', '7', '6'] as const;

export const GameImportAiModal: React.FC<GameImportAiModalProps> = ({
  open,
  currentDeck,
  currentDeckTitle,
  onClose,
  onImportQuestions,
}) => {
  const { toast } = useWorkspaceStore();

  const [tab, setTab] = useState<GameImportTab>('ai');
  const [aiMode, setAiMode] = useState<'extract' | 'generate'>('extract');
  const [grade, setGrade] = useState('12');
  const [topic, setTopic] = useState('Ứng dụng đạo hàm khảo sát hàm số');
  const [gameStyle, setGameStyle] = useState('Tốc độ phản xạ 15–25s (Kéo co, Đua xe, Không chiến)');
  const [numMC, setNumMC] = useState(8);
  const [numTF, setNumTF] = useState(2);
  const [numSA, setNumSA] = useState(2);
  const [sourceText, setSourceText] = useState('');
  const [attachedPdfOrImg, setAttachedPdfOrImg] = useState<Array<{ name: string; mimeType: string; base64: string }>>([]);

  // Gemini API (BYOK)
  const [geminiKey, setGeminiKey] = useState(() => localStorage.getItem('gemini_api_key') || '');
  const [geminiModel, setGeminiModel] = useState('gemini-2.5-flash');
  const [aiBusy, setAiBusy] = useState(false);

  // Paste AI JSON & Word Text
  const [aiJsonText, setAiJsonText] = useState('');
  const [wordRawText, setWordRawText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [previewPlatform, setPreviewPlatform] = useState<SkillPlatform | null>(null);

  // Parsed Preview Staging Area
  const [stagedQuestions, setStagedQuestions] = useState<TBSQuestion[]>([]);
  const [stagedSetName, setStagedSetName] = useState('');
  const [alsoSaveToBank, setAlsoSaveToBank] = useState(true);
  const [showAllPreview, setShowAllPreview] = useState(false);

  const generatedGamePrompt = useMemo(() => {
    return buildGameAiPrompt({
      mode: aiMode,
      grade,
      topic: topic.trim() || `Toán Lớp ${grade}`,
      gameStyle,
      numMC,
      numTF,
      numSA,
      attachedFileNames: attachedPdfOrImg.map((f) => f.name),
    });
  }, [aiMode, grade, topic, gameStyle, numMC, numTF, numSA, attachedPdfOrImg]);

  const stagedStats = useMemo(() => {
    const c = { MC: 0, TF: 0, SA: 0 };
    stagedQuestions.forEach((q) => {
      if (q.type === 'MC' || q.type === 'TF' || q.type === 'SA') c[q.type]++;
    });
    return c;
  }, [stagedQuestions]);

  if (!open) return null;

  const copyText = async (id: string, text: string, msg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      toast(msg, 'success');
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      toast('Không thể sao chép tự động — hãy chọn và nhấn Ctrl+C.', 'warning');
    }
  };

  const stageFromQuestions = (qs: TBSQuestion[], title: string) => {
    const playable = qs.filter((q) => q.type === 'MC' || q.type === 'TF' || q.type === 'SA');
    if (playable.length === 0) {
      setErrorMsg('Không tìm thấy câu hỏi MC / TF / SA hợp lệ cho trò chơi.');
      return;
    }
    setErrorMsg(null);
    setStagedQuestions(playable);
    setStagedSetName(title || `Bộ đề Game Toán ${grade}`);
    toast(`Đã phân tích thành công ${playable.length} câu hỏi sẵn sàng đưa vào 14 Game!`, 'success');
  };

  const handleUploadAnyFile = async (file: File) => {
    setErrorMsg(null);
    try {
      const { exam, questions, sourceFormat } = await parseUploadedQuestionFile(file, grade);
      stageFromQuestions(
        questions,
        `${exam.meta.title}${sourceFormat === 'excel' ? ' (Excel 15 cột)' : ''}`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không đọc được tệp câu hỏi.');
    }
  };

  const handleAttachMultimodalFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const next: Array<{ name: string; mimeType: string; base64: string }> = [];
    let textBuf = '';

    for (const file of Array.from(files)) {
      if (/\.(txt|md|tex|json|csv)$/i.test(file.name) || file.type.startsWith('text/')) {
        const txt = await file.text();
        textBuf += `\n\n--- [${file.name}] ---\n${txt}`;
      } else if (/^(application\/pdf|image\/)/i.test(file.type) || /\.(pdf|png|jpe?g|webp)$/i.test(file.name)) {
        if (file.size <= 15 * 1024 * 1024) {
          const b64 = await new Promise<string | undefined>((resolve) => {
            const r = new FileReader();
            r.onload = () => {
              const s = String(r.result || '');
              const i = s.indexOf('base64,');
              resolve(i >= 0 ? s.slice(i + 7) : undefined);
            };
            r.onerror = () => resolve(undefined);
            r.readAsDataURL(file);
          });
          if (b64) {
            next.push({
              name: file.name,
              mimeType: file.type || (/\.pdf$/i.test(file.name) ? 'application/pdf' : 'image/png'),
              base64: b64,
            });
          }
        }
      }
    }
    if (next.length > 0) setAttachedPdfOrImg((prev) => [...prev, ...next]);
    if (textBuf) setSourceText((prev) => (prev ? `${prev}${textBuf}` : textBuf.trim()));
    toast(`Đã đính kèm ${files.length} tệp nguồn!`, 'success');
  };

  const handleRunGeminiGameApi = async () => {
    setErrorMsg(null);
    const k = geminiKey.trim();
    if (!k) {
      toast('Vui lòng nhập Gemini API Key (hoặc bấm "Sao chép Prompt" để dùng miễn phí trên Web AI!).', 'warning');
      return;
    }
    localStorage.setItem('gemini_api_key', k);
    setAiBusy(true);
    try {
      const fullPrompt = sourceText.trim()
        ? `${generatedGamePrompt}\n\n=== NỘI DUNG TÀI LIỆU NGUỒN ===\n${sourceText.trim()}`
        : generatedGamePrompt;

      const parts: Array<Record<string, unknown>> = [{ text: fullPrompt }];
      attachedPdfOrImg.forEach((f) => {
        parts.push({ inlineData: { mimeType: f.mimeType, data: f.base64 } });
      });

      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': k },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: { responseMimeType: 'application/json', temperature: aiMode === 'extract' ? 0.15 : 0.4 },
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const textOut = json?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || '').join('\n') || '';
      const parsed = parseAnyInputToExam(textOut);
      stageFromQuestions(examToCanonicalQuestions(parsed), parsed.meta.title || `Toán ${grade} - ${topic}`);
    } catch (err) {
      setErrorMsg(err instanceof AiFileReadError ? err.message : `Lỗi Gemini API: ${err instanceof Error ? err.message : 'Thử lại'}`);
    } finally {
      setAiBusy(false);
    }
  };

  const handleParseAiJsonText = (raw: string) => {
    setErrorMsg(null);
    if (!raw.trim()) {
      setErrorMsg('Vui lòng dán khối JSON từ Gemini / ChatGPT / Claude vào khung bên dưới.');
      return;
    }
    try {
      const audit = validateAiExamJson(JSON.parse(extractJsonString(raw)));
      if (audit.isAiFileError) {
        setErrorMsg(audit.errorMessage || 'AI báo không đọc được tệp đính kèm (KHONG_DOC_DUOC_FILE).');
        return;
      }
    } catch {
      // Let parseAnyInputToExam handle non-JSON or repairable JSON
    }
    try {
      const exam = parseAnyInputToExam(raw);
      stageFromQuestions(examToCanonicalQuestions(exam), exam.meta.title);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'JSON không hợp lệ.');
    }
  };

  const handlePasteClipboardAndParse = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (!clip.trim()) {
        toast('Clipboard đang trống!', 'warning');
        return;
      }
      setAiJsonText(clip);
      handleParseAiJsonText(clip);
    } catch {
      toast('Trình duyệt chưa cấp quyền đọc Clipboard tự động — hãy nhấn Ctrl+V vào ô rồi bấm Phân tích.', 'warning');
    }
  };

  const handleParseWordRaw = () => {
    setErrorMsg(null);
    if (!wordRawText.trim()) {
      setErrorMsg('Vui lòng dán nội dung đề thi từ Word / văn bản thô vào khung trước khi bóc tách.');
      return;
    }
    const qs = parseRawVietnameseText(wordRawText, grade);
    stageFromQuestions(qs, `Đề bóc tách từ Word (Lớp ${grade})`);
  };

  const handleConfirmImportToGame = () => {
    if (stagedQuestions.length === 0) return;
    onImportQuestions(stagedQuestions, stagedSetName.trim() || 'Bộ đề tùy chỉnh KhoGame', { alsoSaveToBank });
    onClose();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[92vh] flex flex-col bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden tbs-fade-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-600 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
              <Gamepad2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-black text-base sm:text-lg truncate">
                Nhập Bộ Đề 14 Game: Excel 15 Cột • AI Bóc Tách • Word • TBS Game Crafter
              </h3>
              <p className="text-[11.5px] text-white/90 truncate">
                Tương thích 100% chuẩn Math - IT DTH (15 cột Excel, JSON Game Crafter, JSON Studio GV CV 7991, LaTeX ex_test &amp; Word)
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-xl bg-white/15 hover:bg-white/25 transition">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 4 Tabs */}
        <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex flex-wrap items-center justify-center gap-2 shrink-0">
          {(
            [
              ['ai', 'AI Bóc Tách & Dán JSON AI', Bot],
              ['file', 'Excel 15 Cột (.xlsx / .csv / .json)', FileSpreadsheet],
              ['word', 'Bóc tách nhanh từ Word / Text', FileText],
              ['skill', 'Bộ Skill TBS Game Crafter', Wand2],
            ] as Array<[GameImportTab, string, React.ElementType]>
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id);
                setErrorMsg(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition ${
                tab === id
                  ? 'tbs-btn-emerald shadow-sm'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-emerald-400'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* TAB 1: AI BÓC TÁCH & DÁN JSON AI */}
          {tab === 'ai' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-6 space-y-3">
                <div className="p-3.5 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-2.5">
                  <div className="grid grid-cols-2 gap-2 text-xs font-extrabold">
                    <button
                      type="button"
                      onClick={() => setAiMode('extract')}
                      className={`py-2 px-3 rounded-xl border transition inline-flex items-center justify-center gap-1 ${
                        aiMode === 'extract'
                          ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <Zap className="w-3.5 h-3.5" /> Bóc tách đề có sẵn → Game
                    </button>
                    <button
                      type="button"
                      onClick={() => setAiMode('generate')}
                      className={`py-2 px-3 rounded-xl border transition inline-flex items-center justify-center gap-1 ${
                        aiMode === 'generate'
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5" /> Tự sinh câu hỏi 14 Game
                    </button>
                  </div>

                  <div className="grid grid-cols-12 gap-2 text-xs">
                    <select
                      value={grade}
                      onChange={(e) => setGrade(e.target.value)}
                      className="col-span-3 px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-black"
                    >
                      {GRADES.map((g) => (
                        <option key={g} value={g}>
                          Lớp {g}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      placeholder="Chủ đề / Tên đề thi..."
                      className="col-span-9 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
                    />
                  </div>

                  {aiMode === 'generate' && (
                    <>
                      <select
                        value={gameStyle}
                        onChange={(e) => setGameStyle(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                      >
                        <option value="Tốc độ phản xạ 15–25s (Kéo co, Đua xe, Không chiến)">
                          ⚡ Tốc độ phản xạ 15–25s (Kéo co, Đua xe, Không chiến)
                        </option>
                        <option value="Ai Là Triệu Phú (15 câu MC phân bậc khó tăng dần)">
                          💎 Ai Là Triệu Phú (phân bậc khó tăng dần)
                        </option>
                        <option value="Đường Lên Đỉnh Olympia & Đấu Trường Tri Thức">
                          🏆 Đường Lên Đỉnh Olympia &amp; Đấu Trường Tri Thức
                        </option>
                        <option value="Ô Chữ Toán Học & Vòng Quay May Mắn">
                          🧩 Ô Chữ Toán Học &amp; Vòng Quay May Mắn
                        </option>
                      </select>
                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <div>
                          <label className="block text-[10.5px] font-bold mb-0.5">Số câu MC (A-D)</label>
                          <input
                            type="number"
                            min={0}
                            max={30}
                            value={numMC}
                            onChange={(e) => setNumMC(Math.max(0, Number(e.target.value) || 0))}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-black text-center"
                          />
                        </div>
                        <div>
                          <label className="block text-[10.5px] font-bold mb-0.5">Số câu TF (Đ/S)</label>
                          <input
                            type="number"
                            min={0}
                            max={15}
                            value={numTF}
                            onChange={(e) => setNumTF(Math.max(0, Number(e.target.value) || 0))}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-black text-center"
                          />
                        </div>
                        <div>
                          <label className="block text-[10.5px] font-bold mb-0.5">Số câu SA (Ngắn)</label>
                          <input
                            type="number"
                            min={0}
                            max={15}
                            value={numSA}
                            onChange={(e) => setNumSA(Math.max(0, Number(e.target.value) || 0))}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-black text-center"
                          />
                        </div>
                      </div>
                    </>
                  )}

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span>Tài liệu nguồn (PDF / Ảnh / Văn bản):</span>
                      <label className="cursor-pointer inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-extrabold">
                        <Paperclip className="w-3 h-3" /> Đính kèm PDF/Ảnh/TXT
                        <input
                          type="file"
                          multiple
                          accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.tex,.md"
                          className="hidden"
                          onChange={(e) => {
                            handleAttachMultimodalFiles(e.target.files);
                            e.target.value = '';
                          }}
                        />
                      </label>
                    </div>
                    {attachedPdfOrImg.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {attachedPdfOrImg.map((f, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-emerald-300 text-[10.5px] font-bold"
                          >
                            {f.name}
                            <button
                              type="button"
                              onClick={() => setAttachedPdfOrImg((prev) => prev.filter((_, i) => i !== idx))}
                              className="text-rose-500 ml-1"
                            >
                              ✕
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                    <textarea
                      rows={3}
                      value={sourceText}
                      onChange={(e) => setSourceText(e.target.value)}
                      placeholder="Dán văn bản đề thi cần bóc tách sang Game (hoặc để trống nếu tự sinh theo chủ đề)..."
                      className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs resize-none"
                    />
                  </div>

                  {/* Gemini API Quick Call */}
                  <div className="grid grid-cols-12 gap-1.5 pt-1">
                    <div className="col-span-7 relative">
                      <KeyRound className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="password"
                        value={geminiKey}
                        onChange={(e) => setGeminiKey(e.target.value)}
                        placeholder="Gemini API Key (tùy chọn)..."
                        className="w-full pl-8 pr-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                      />
                    </div>
                    <select
                      value={geminiModel}
                      onChange={(e) => setGeminiModel(e.target.value)}
                      className="col-span-5 px-2 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                    >
                      <option value="gemini-2.5-flash">gemini-2.5-flash</option>
                      <option value="gemini-2.5-pro">gemini-2.5-pro</option>
                    </select>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      disabled={aiBusy}
                      onClick={handleRunGeminiGameApi}
                      className="flex-1 py-2.5 rounded-xl text-xs font-black bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-sm hover:brightness-110 flex items-center justify-center gap-1.5"
                    >
                      {aiBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
                      {aiBusy ? 'AI đang xử lý...' : 'Chạy Bằng Gemini API'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        copyText(
                          'game-prompt',
                          sourceText.trim()
                            ? `${generatedGamePrompt}\n\n=== NỘI DUNG NGUỒN ===\n${sourceText.trim()}`
                            : generatedGamePrompt,
                          'Đã sao chép Prompt Game — dán vào Gemini / ChatGPT / Claude rồi copy JSON dán sang ô bên phải!'
                        )
                      }
                      className="px-3.5 py-2.5 rounded-xl text-xs font-extrabold tbs-btn-primary inline-flex items-center gap-1.5"
                    >
                      {copiedId === 'game-prompt' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      Copy Prompt Miễn Phí
                    </button>
                  </div>
                </div>
              </div>

              {/* Right Column: Paste JSON from Gemini / ChatGPT / Claude */}
              <div className="lg:col-span-6 flex flex-col gap-2.5 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-black text-slate-800 dark:text-white">
                    🤖 Dán khối JSON từ Gemini / ChatGPT / Claude:
                  </span>
                  <button
                    type="button"
                    onClick={handlePasteClipboardAndParse}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-extrabold shadow-xs"
                  >
                    <ClipboardPaste className="w-3.5 h-3.5" /> Dán từ Clipboard &amp; Phân tích ngay
                  </button>
                </div>
                <p className="text-[11px] text-slate-500">
                  Nhận diện tự động cả <strong>JSON chuẩn Game</strong> (<code>&#123; setName, questions &#125;</code>) lẫn <strong>JSON chuẩn Đề thi CV 7991</strong> (<code>&#123; meta, round1, round2, round3 &#125;</code>).
                </p>
                <textarea
                  rows={9}
                  value={aiJsonText}
                  onChange={(e) => setAiJsonText(e.target.value)}
                  placeholder="Dán khối ```json ... ``` AI trả về vào đây..."
                  className="w-full flex-1 p-3 rounded-xl bg-slate-950 text-emerald-300 font-mono text-xs border border-slate-800 resize-none"
                />
                <button
                  type="button"
                  onClick={() => handleParseAiJsonText(aiJsonText)}
                  className="w-full py-2.5 rounded-xl text-xs font-black tbs-btn-primary"
                >
                  ⚡ Phân Tích Khối JSON
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: EXCEL 15 CỘT / CSV / JSON / TEX */}
          {tab === 'file' && (
            <div className="space-y-4 max-w-3xl mx-auto">
              <div className="p-4 rounded-2xl bg-indigo-50/80 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-xs font-black text-indigo-900 dark:text-indigo-200">
                    📋 Chuẩn 15 Cột Excel / Google Sheet của Math - IT DTH
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    <code>STT | ID question | Type | Level | Grade | Subject | Chapter | Topic | Question | Option 1..4 | Correct answer | Explain</code>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      downloadStandard15ColExcelTemplate();
                      toast('Đã tải tệp Excel mẫu chuẩn 15 cột (kèm sheet Hướng dẫn)!', 'success');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs"
                  >
                    <Download className="w-3.5 h-3.5" /> Tải Excel Mẫu 15 Cột
                  </button>
                  {currentDeck.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        exportQuestionsToExcel15Cols(currentDeck, `${currentDeckTitle || 'bo-de-game'}.xlsx`);
                        toast(`Đã xuất ${currentDeck.length} câu hỏi hiện tại ra Excel 15 cột!`, 'success');
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold bg-white dark:bg-slate-900 border border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-200"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" /> Xuất Đề Hiện Tại ({currentDeck.length} câu)
                    </button>
                  )}
                </div>
              </div>

              <label
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const f = e.dataTransfer.files?.[0];
                  if (f) handleUploadAnyFile(f);
                }}
                className="block p-8 rounded-3xl border-2 border-dashed border-emerald-400 dark:border-emerald-700 bg-emerald-50/40 dark:bg-emerald-950/20 text-center cursor-pointer hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition space-y-2"
              >
                <Upload className="w-9 h-9 text-emerald-600 mx-auto" />
                <div className="text-sm font-black text-slate-800 dark:text-white">
                  Kéo thả tệp vào đây hoặc bấm để chọn từ máy tính
                </div>
                <p className="text-xs text-slate-500">
                  Hỗ trợ <strong>.xlsx / .xls / .csv</strong> (15 cột chuẩn), <strong>.json</strong> (TBS Game Crafter &amp; Studio GV CV 7991), <strong>.tex</strong> (<code>ex_test.sty</code>) và <strong>.txt</strong>
                </p>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv,.json,.tex,.txt"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUploadAnyFile(f);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          )}

          {/* TAB 3: BÓC TÁCH TỰ ĐỘNG TỪ WORD / VĂN BẢN THÔ */}
          {tab === 'word' && (
            <div className="space-y-3 max-w-4xl mx-auto">
              <div className="p-3.5 rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-950 dark:text-amber-200">
                <strong>⚡ Bộ bóc tách thông minh từ Word / Văn bản thô:</strong> Mở file Word đề Toán, copy toàn bộ nội dung (gồm <code>Câu 1: [Nhận biết] ... A. ... B. ... Lời giải: Chọn B</code> hoặc <code>a) ... b) ... Đáp án: ĐSĐS</code>) dán vào khung dưới. Hệ thống tự phân loại MC / TF / SA ngay lập tức không cần API!
              </div>
              <textarea
                rows={10}
                value={wordRawText}
                onChange={(e) => setWordRawText(e.target.value)}
                placeholder={
                  'Câu 1: [Nhận biết] Tìm nguyên hàm của hàm số $f(x) = x^3$.\nA. $\\int f(x)dx = 3x^2 + C$   B. $\\int f(x)dx = \\frac{1}{4}x^4 + C$\nC. $\\int f(x)dx = x^4 + C$   D. $\\int f(x)dx = \\frac{1}{3}x^4 + C$\nLời giải: Áp dụng công thức cơ bản. Chọn B\n\nCâu 2: [Vận dụng] Tính $\\int_0^1 3x^2 dx$.\nĐáp án: 1'
                }
                className="w-full p-3.5 rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono leading-relaxed"
              />
              <button
                type="button"
                onClick={handleParseWordRaw}
                className="w-full py-3 rounded-2xl text-xs font-black uppercase tbs-btn-primary"
              >
                ⚡ Bóc Tách Đề Thi Word Tự Động
              </button>
            </div>
          )}

          {/* TAB 4: BỘ SKILL TBS GAME CRAFTER */}
          {tab === 'skill' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-50 via-teal-50 to-sky-50 dark:from-emerald-950/40 dark:via-teal-950/40 dark:to-sky-950/40 border-2 border-emerald-200 dark:border-emerald-800 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-black text-sm sm:text-base text-emerald-950 dark:text-emerald-100 flex items-center gap-2">
                    <Wand2 className="w-4 h-4 text-emerald-600" /> Bộ Kỹ Năng TBS Game Crafter v2.0 (Chuẩn 14 Game × Lớp 6–12)
                  </h4>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        copyText(
                          'game-allinone',
                          GAME_SKILL_INSTRUCTIONS.allinone,
                          'Đã sao chép Prompt All-in-One của TBS Game Crafter!'
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white"
                    >
                      {copiedId === 'game-allinone' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      Copy Prompt Trọn Gói Game
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewPlatform((p) => (p === 'allinone' ? null : 'allinone'))}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
                    >
                      <Eye className="w-3.5 h-3.5" /> {previewPlatform === 'allinone' ? 'Ẩn' : 'Xem'}
                    </button>
                    <a
                      href="/skills/tbs-game-crafter.zip"
                      download="tbs-game-crafter.zip"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold bg-white dark:bg-slate-900 text-emerald-700 border border-emerald-300"
                    >
                      <Download className="w-3.5 h-3.5" /> Tải tbs-game-crafter.zip
                    </a>
                  </div>
                </div>

                {previewPlatform && (
                  <pre className="p-3 rounded-xl bg-slate-950 text-emerald-300 font-mono text-[10.5px] whitespace-pre-wrap max-h-48 overflow-y-auto">
                    {GAME_SKILL_INSTRUCTIONS[previewPlatform]}
                  </pre>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                  {(
                    [
                      ['gemini', '1. Gemini Gem', 'bg-sky-600 hover:bg-sky-700', 'https://gemini.google.com/gems/create'],
                      ['chatgpt', '2. ChatGPT Custom GPT', 'bg-emerald-600 hover:bg-emerald-700', 'https://chatgpt.com/gpts/editor'],
                      ['claude', '3. Claude Skill / Project', 'bg-purple-600 hover:bg-purple-700', 'https://claude.ai/'],
                    ] as Array<[SkillPlatform, string, string, string]>
                  ).map(([pid, title, btnCls, url]) => (
                    <div key={pid} className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
                      <a href={url} target="_blank" rel="noopener noreferrer" className="text-xs font-black hover:underline inline-flex items-center gap-1">
                        {title} <ExternalLink className="w-3 h-3 text-indigo-500" />
                      </a>
                      <button
                        type="button"
                        onClick={() => copyText(pid, GAME_SKILL_INSTRUCTIONS[pid], `Đã sao chép Instructions ${title}!`)}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold text-white ${btnCls}`}
                      >
                        {copiedId === pid ? 'Đã chép' : 'Copy'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* 4 Knowledge Files */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-bold">
                {GAME_KNOWLEDGE_FILES.map((kf) => (
                  <a
                    key={kf.id}
                    href={kf.href}
                    download={kf.fileName}
                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 hover:border-emerald-400 flex items-center gap-2"
                  >
                    <Download className={`w-3.5 h-3.5 shrink-0 ${kf.accent}`} />
                    <span className="truncate">{kf.label}</span>
                  </a>
                ))}
              </div>

              {/* 4 Game Sample Commands */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {GAME_SAMPLE_COMMANDS.map((cmd) => (
                  <div
                    key={cmd.id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-2"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-black px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
                          {cmd.tag}
                        </span>
                        <button
                          type="button"
                          onClick={() => copyText(cmd.id, cmd.prompt, `Đã sao chép lệnh "${cmd.title}"!`)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-[11px] font-extrabold"
                        >
                          {copiedId === cmd.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          {copiedId === cmd.id ? 'Đã chép' : 'Copy lệnh'}
                        </button>
                      </div>
                      <div className="font-extrabold text-xs mt-1.5">{cmd.title}</div>
                      <p className="text-[11px] text-slate-500 mt-0.5">{cmd.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ERROR BANNER */}
          {errorMsg && (
            <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-xs font-bold text-rose-800 dark:text-rose-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* STAGED QUESTIONS PREVIEW & 1-CLICK CONFIRM */}
          {stagedQuestions.length > 0 && (
            <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border-2 border-emerald-400 dark:border-emerald-700 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs font-black text-emerald-900 dark:text-emerald-200">
                  <span>✓ Sẵn sàng nạp {stagedQuestions.length} câu hỏi:</span>
                  <span className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900">MC: {stagedStats.MC}</span>
                  <span className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900">TF: {stagedStats.TF}</span>
                  <span className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900">SA: {stagedStats.SA}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAllPreview((v) => !v)}
                  className="text-xs font-extrabold text-indigo-600 hover:underline"
                >
                  {showAllPreview ? 'Thu gọn xem trước' : `Xem toàn bộ (${stagedQuestions.length} câu)`}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
                <input
                  type="text"
                  value={stagedSetName}
                  onChange={(e) => setStagedSetName(e.target.value)}
                  placeholder="Tên bộ đề hiển thị trong Game..."
                  className="px-3 py-2 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-900 text-xs font-extrabold"
                />
                <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={alsoSaveToBank}
                    onChange={(e) => setAlsoSaveToBank(e.target.checked)}
                    className="rounded accent-emerald-600"
                  />
                  <Database className="w-3.5 h-3.5 text-emerald-600" />
                  Lưu đồng thời vào Ngân hàng Câu hỏi Cloud
                </label>
              </div>

              <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
                {(showAllPreview ? stagedQuestions : stagedQuestions.slice(0, 4)).map((q, idx) => (
                  <div
                    key={q.id || idx}
                    className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between font-extrabold text-[11px] text-indigo-600 dark:text-indigo-300">
                      <span>
                        Câu {idx + 1} • {q.type} • {q.level}
                      </span>
                      <span className="text-emerald-600">Đáp án: {q.answer}</span>
                    </div>
                    <MathContent content={q.text} className="text-xs text-slate-800 dark:text-slate-100" />
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={handleConfirmImportToGame}
                className="w-full py-3 rounded-2xl text-sm font-black uppercase bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-lg hover:brightness-110 flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4 fill-current" /> Nạp {stagedQuestions.length} Câu Hỏi Vào 14 Game Ngay
              </button>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
