import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { EditorState, Compartment } from '@codemirror/state';
import { EditorView, lineNumbers, keymap, highlightActiveLine, highlightActiveLineGutter } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { StreamLanguage, bracketMatching, syntaxHighlighting, HighlightStyle } from '@codemirror/language';
import { tags } from '@lezer/highlight';
import { stex } from '@codemirror/legacy-modes/mode/stex';
import {
  FileCode2,
  ArrowRightLeft,
  Gamepad2,
  CheckCircle2,
  Upload,
  Sparkles,
  Database,
  Table2,
  Shuffle,
  ShieldCheck,
  AlertTriangle,
  Moon,
  Sun,
  Image as ImageIcon,
  Wand2,
  Copy,
  Check,
  Save,
  Trash2,
  X,
  ShoppingCart,
  History,
  FilePlus2,
  Wrench,
  Sparkle,
  LineChart,
  ScanEye,
} from 'lucide-react';
import { MathContent } from '@/components/MathContent';
import {
  findDuplicateQuestions,
  lintExTestLatex,
  parseExTestLatex,
  serializeQuestionToExTest,
} from '@core/ex-test-codec';
import {
  autoFixExTestSource,
  callUnifiedAiAssistant,
  findNearDuplicateQuestions,
  formatExTestSource,
  generateTikzFunctionPlot,
  loadUnifiedAiConfig,
  saveUnifiedAiConfig,
  type UnifiedAiConfig,
} from '@core/extest-advanced';
import { idb } from '@core/idb-store';
import { navigateToSubApp, stageExamHandoff, stageGameDeckHandoff } from '@core/sync-bus';
import { TBSDAL, uploadImageToCloudinary } from '@core/firebase-dal';
import { canonicalQuestionsToExam, examToCanonicalQuestions } from '@core/question-adapter';
import { useWorkspaceStore } from '@/stores/workspace-store';
import type { LatexDocRecord, LatexSnapshotRecord, TBSQuestion } from '@core/types';
import { LaTeXBankBrowserTab } from './LaTeXBankBrowserTab';
import { LaTeXMatrixBuilderTab } from './LaTeXMatrixBuilderTab';
import { LaTeXMixerPrintTab } from './LaTeXMixerPrintTab';

type LatexTab = 'editor' | 'bank' | 'matrix' | 'mixer' | 'lint';

const SAMPLE_EX_TEST = `\\begin{ex}[2D1N1-1]
Cho hàm số $y = x^3 - 3x + 2$. Số điểm cực trị của hàm số đã cho là
\\choice
{\\True $2$}
{$1$}
{$0$}
{$3$}
\\loigiai{Ta có $y' = 3x^2 - 3 = 0 \\Leftrightarrow x = \\pm 1$. Do đó hàm số có $2$ điểm cực trị.}
\\end{ex}

\\begin{ex}[2D1H2-1]
Cho hàm số $f(x) = \\frac{2x-1}{x-1}$. Xét tính đúng sai của các mệnh đề sau:
\\choiceTF
{\\True Tập xác định của hàm số là $D = \\mathbb{R} \\setminus \\{1\\}$}
{Đồ thị hàm số có tiệm cận ngang $y = 1$}
{\\True Hàm số nghịch biến trên khoảng $(-\\infty; 1)$}
{Đồ thị hàm số đi qua điểm $M(0; -1)$}
\\loigiai{Ta có $y' = \\frac{-1}{(x-1)^2} < 0$ với mọi $x \\ne 1$, TCN là $y = 2$, giao điểm với trục tung là $(0; 1)$.}
\\end{ex}

\\begin{ex}[2D3V2-1]
Tính tích phân $I = \\int_0^2 (3x^2 - 2x + 1)\\,dx$.
\\shortans{6}
\\loigiai{$I = \\left.(x^3 - x^2 + x)\\right|_0^2 = 8 - 4 + 2 = 6$.}
\\end{ex}`;

const DARK_EDITOR_THEME = [
  EditorView.theme(
    {
      '&': {
        backgroundColor: '#0f172a',
        color: '#e2e8f0',
        fontSize: '13px',
        height: '520px',
        borderRadius: '14px',
        overflow: 'hidden',
      },
      '.cm-scroller': { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', lineHeight: '1.6' },
      '.cm-gutters': { backgroundColor: '#1e293b', color: '#64748b', borderRight: '1px solid #334155' },
      '.cm-activeLineGutter': { backgroundColor: '#334155', color: '#38bdf8' },
      '.cm-activeLine': { backgroundColor: 'rgba(56, 189, 248, 0.08)' },
      '.cm-cursor': { borderLeftColor: '#38bdf8' },
      '&.cm-focused .cm-selectionBackground, ::selection': { backgroundColor: 'rgba(99, 102, 241, 0.35)' },
    },
    { dark: true }
  ),
  syntaxHighlighting(
    HighlightStyle.define([
      { tag: tags.keyword, color: '#38bdf8', fontWeight: '700' },
      { tag: tags.tagName, color: '#c084fc', fontWeight: '700' },
      { tag: tags.bracket, color: '#fbbf24' },
      { tag: tags.comment, color: '#64748b', fontStyle: 'italic' },
      { tag: tags.string, color: '#4ade80' },
      { tag: tags.number, color: '#fb923c' },
      { tag: tags.atom, color: '#f472b6' },
    ])
  ),
];

const LIGHT_EDITOR_THEME = [
  EditorView.theme({
    '&': {
      backgroundColor: '#f8fafc',
      color: '#0f172a',
      fontSize: '13px',
      height: '520px',
      borderRadius: '14px',
      overflow: 'hidden',
    },
    '.cm-scroller': { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', lineHeight: '1.6' },
    '.cm-gutters': { backgroundColor: '#f1f5f9', color: '#94a3b8', borderRight: '1px solid #e2e8f0' },
    '.cm-activeLineGutter': { backgroundColor: '#e0e7ff', color: '#4338ca' },
    '.cm-activeLine': { backgroundColor: 'rgba(99, 102, 241, 0.06)' },
  }),
  syntaxHighlighting(
    HighlightStyle.define([
      { tag: tags.keyword, color: '#2563eb', fontWeight: '700' },
      { tag: tags.tagName, color: '#7c3aed', fontWeight: '700' },
      { tag: tags.bracket, color: '#d97706' },
      { tag: tags.comment, color: '#94a3b8', fontStyle: 'italic' },
      { tag: tags.string, color: '#059669' },
      { tag: tags.number, color: '#ea580c' },
    ])
  ),
];

const AI_LATEX_PROMPT = `Bạn là chuyên gia chuyển đổi đề thi Toán học sang chuẩn gói lệnh ex_test.sty (Chương trình GDPT 2018 Việt Nam).
Hãy chuyển đổi nội dung đề thi / văn bản dưới đây sang mã LaTeX chuẩn ex_test.sty:
1. Mỗi câu hỏi đặt trong \\begin{ex}[MÃ_ID] ... \\end{ex} (gắn mã ID chuẩn VD: [2D1N1-1], [2D1H2-1], [2D3V2-1]).
2. Phần I (Trắc nghiệm 4 phương án): dùng \\choice và đánh dấu \\True trước đáp án đúng.
3. Phần II (Đúng/Sai 4 mệnh đề): dùng \\choiceTF và đánh dấu \\True trước mệnh đề đúng.
4. Phần III (Trả lời ngắn): dùng \\shortans{đáp_số}.
5. Mỗi câu có kèm \\loigiai{...} ngắn gọn, chuẩn LaTeX ($...$).
Chỉ trả về mã LaTeX sạch, không kèm lời bình luận.`;

const MATH_TOOLBAR_ITEMS: Array<{ label: string; title: string; before: string; after: string }> = [
  { label: 'B', title: 'In đậm (\\textbf)', before: '\\textbf{', after: '}' },
  { label: 'I', title: 'In nghiêng (\\textit)', before: '\\textit{', after: '}' },
  { label: 'U', title: 'Gạch chân (\\underline)', before: '\\underline{', after: '}' },
  { label: 'Đỏ', title: 'Chữ đỏ (\\textcolor{red})', before: '\\textcolor{red}{', after: '}' },
  { label: 'Xanh', title: 'Chữ xanh (\\textcolor{blue})', before: '\\textcolor{blue}{', after: '}' },
  { label: 'a/b', title: 'Phân số (\\frac)', before: '\\frac{', after: '}{}' },
  { label: '√', title: 'Căn bậc hai (\\sqrt)', before: '\\sqrt{', after: '}' },
  { label: '∫', title: 'Tích phân', before: '\\int_{a}^{b} ', after: '\\,dx' },
  { label: 'lim', title: 'Giới hạn', before: '\\lim_{x \\to ', after: '} ' },
  { label: '→v', title: 'Vectơ (\\overrightarrow)', before: '\\overrightarrow{', after: '}' },
  { label: '{Hệ', title: 'Hệ phương trình (\\heva)', before: '\\heva{& ', after: ' \\\\ & }' },
  { label: '[Hoặc', title: 'Tuyển phương trình (\\hoac)', before: '\\hoac{& ', after: ' \\\\ & }' },
];

export interface LaTeXProPageProps {
  onSwitchToStudio?: () => void;
}

export const LaTeXProPage: React.FC<LaTeXProPageProps> = ({ onSwitchToStudio }) => {
  const { activeExam, setActiveExam, addBankQuestions, sendActiveExamToGame, toast } = useWorkspaceStore();

  const editorHostRef = useRef<HTMLDivElement | null>(null);
  const editorViewRef = useRef<EditorView | null>(null);
  const themeCompartmentRef = useRef(new Compartment());

  const [tab, setTab] = useState<LatexTab>('editor');
  const [darkEditor, setDarkEditor] = useState(true);
  const [latexSource, setLatexSource] = useState<string>(SAMPLE_EX_TEST);
  const [examCart, setExamCart] = useState<TBSQuestion[]>([]);
  const [selectedPreviewIdxs, setSelectedPreviewIdxs] = useState<Record<number, boolean>>({});
  const [savingBank, setSavingBank] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);

  // Multi-Doc & Version Snapshots (Dexie idb.latexDocs & idb.latexSnapshots)
  const [docs, setDocs] = useState<LatexDocRecord[]>([]);
  const [activeDocId, setActiveDocId] = useState<string>('doc_default');
  const [activeDocTitle, setActiveDocTitle] = useState<string>('De_Toan_12_ex_test.tex');
  const [snapshots, setSnapshots] = useState<LatexSnapshotRecord[]>([]);
  const [showSnapshots, setShowSnapshots] = useState(false);

  // TikZ Plot Generator mini modal
  const [tikzOpen, setTikzOpen] = useState(false);
  const [tikzExpr, setTikzExpr] = useState('sin(2*x) + 0.5*x^2');
  const [tikzRange, setTikzRange] = useState({ xmin: -3, xmax: 3, ymin: -3, ymax: 4 });

  // Multi-Provider BYOK AI & Vision OCR Modal
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiRawInput, setAiRawInput] = useState('');
  const [aiImageBase64, setAiImageBase64] = useState<string>('');
  const [aiImageMime, setAiImageMime] = useState<string>('image/jpeg');
  const [aiCfg, setAiCfg] = useState<UnifiedAiConfig>(() => loadUnifiedAiConfig());
  const [aiBusy, setAiBusy] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const parsedQuestions = useMemo(() => parseExTestLatex(latexSource), [latexSource]);
  const lintIssues = useMemo(() => lintExTestLatex(latexSource), [latexSource]);
  const duplicateGroups = useMemo(() => findDuplicateQuestions(parsedQuestions), [parsedQuestions]);
  const nearDuplicatePairs = useMemo(
    () => findNearDuplicateQuestions(parsedQuestions, { threshold: 0.72 }),
    [parsedQuestions]
  );
  const errorCount = useMemo(() => lintIssues.filter((i) => i.severity === 'error').length, [lintIssues]);

  // Load saved Multi-Docs from IndexedDB on mount
  useEffect(() => {
    idb.latexDocs
      .orderBy('updatedAt')
      .reverse()
      .toArray()
      .then((rows) => {
        if (rows.length > 0) {
          setDocs(rows);
          setActiveDocId(rows[0].id);
          setActiveDocTitle(rows[0].name);
          if (rows[0].source?.trim()) setLatexSource(rows[0].source);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    idb.latexSnapshots
      .where('docId')
      .equals(activeDocId)
      .reverse()
      .sortBy('createdAt')
      .then(setSnapshots)
      .catch(() => {});
  }, [activeDocId]);

  const currentExamPackage = useMemo(
    () =>
      canonicalQuestionsToExam(parsedQuestions, {
        title: activeExam.meta.title || 'Đề Kiểm Tra Toán Từ Xưởng LaTeX Pro',
        grade: parsedQuestions[0]?.grade || activeExam.meta.grade || '12',
        timeLimit: activeExam.meta.timeLimit || 90,
      }),
    [parsedQuestions, activeExam.meta.title, activeExam.meta.grade, activeExam.meta.timeLimit]
  );

  const replaceEditorDoc = useCallback((nextText: string) => {
    setLatexSource(nextText);
    const view = editorViewRef.current;
    if (view && view.state.doc.toString() !== nextText) {
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: nextText } });
    }
  }, []);

  const insertSnippet = useCallback((before: string, after = '') => {
    const view = editorViewRef.current;
    if (!view) {
      setLatexSource((prev) => prev + before + after);
      return;
    }
    const { from, to } = view.state.selection.main;
    const selected = view.state.sliceDoc(from, to);
    const insert = `${before}${selected}${after}`;
    view.dispatch({
      changes: { from, to, insert },
      selection: { anchor: from + before.length + selected.length },
    });
    view.focus();
  }, []);

  const jumpToLine = (lineNo: number) => {
    setTab('editor');
    window.setTimeout(() => {
      const view = editorViewRef.current;
      if (!view) return;
      const safeLine = Math.max(1, Math.min(view.state.doc.lines, lineNo));
      const lineObj = view.state.doc.line(safeLine);
      view.dispatch({
        selection: { anchor: lineObj.from },
        effects: EditorView.scrollIntoView(lineObj.from, { y: 'center' }),
      });
      view.focus();
    }, 60);
  };

  // Upload image helper (file input OR Ctrl+V paste into CodeMirror!)
  const handleImageFileUpload = useCallback(
    async (file: File) => {
      setUploadingImg(true);
      try {
        const url = await uploadImageToCloudinary(file);
        insertSnippet(`\n\\begin{center}\n\\includegraphics[width=0.6\\textwidth]{${url}}\n\\end{center}\n`);
        toast('🖼️ Đã tải ảnh lên Cloudinary & chèn lệnh \\includegraphics!', 'success');
      } catch {
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = String(reader.result || '');
          if (dataUrl) {
            insertSnippet(`\n\\includegraphics[width=0.6\\textwidth]{${dataUrl}}\n`);
            toast('Đang ngoại tuyến — đã nhúng ảnh cục bộ vào mã LaTeX.', 'info');
          }
        };
        reader.readAsDataURL(file);
      } finally {
        setUploadingImg(false);
      }
    },
    [insertSnippet, toast]
  );

  // Mount CodeMirror 6 stex IDE whenever Editor tab is active
  useEffect(() => {
    if (tab !== 'editor' || !editorHostRef.current) return;
    const themeComp = themeCompartmentRef.current;
    const state = EditorState.create({
      doc: latexSource,
      extensions: [
        lineNumbers(),
        highlightActiveLineGutter(),
        highlightActiveLine(),
        bracketMatching(),
        history(),
        keymap.of([...defaultKeymap, ...historyKeymap]),
        StreamLanguage.define(stex),
        EditorView.lineWrapping,
        themeComp.of(darkEditor ? DARK_EDITOR_THEME : LIGHT_EDITOR_THEME),
        EditorView.updateListener.of((upd) => {
          if (upd.docChanged) {
            setLatexSource(upd.state.doc.toString());
          }
        }),
        EditorView.domEventHandlers({
          paste: (event) => {
            const items = event.clipboardData?.items;
            if (!items) return false;
            for (const item of Array.from(items)) {
              if (item.type.startsWith('image/')) {
                const file = item.getAsFile();
                if (file) {
                  event.preventDefault();
                  handleImageFileUpload(file);
                  return true;
                }
              }
            }
            return false;
          },
        }),
      ],
    });
    const view = new EditorView({ state, parent: editorHostRef.current });
    editorViewRef.current = view;
    return () => {
      view.destroy();
      editorViewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  // Live reconfigure Dark / Light editor theme without losing cursor/undo history
  useEffect(() => {
    const view = editorViewRef.current;
    if (!view) return;
    view.dispatch({
      effects: themeCompartmentRef.current.reconfigure(darkEditor ? DARK_EDITOR_THEME : LIGHT_EDITOR_THEME),
    });
  }, [darkEditor]);

  const pullFromTeacherStudio = () => {
    const all = examToCanonicalQuestions(activeExam);
    const tex = all.map(serializeQuestionToExTest).join('\n\n');
    replaceEditorDoc(tex);
    setTab('editor');
    toast(`Đã chuyển ${all.length} câu hỏi từ Studio GV sang chuẩn LaTeX ex_test.sty!`, 'success');
  };

  const handleSaveDoc = async () => {
    const now = new Date().toISOString();
    const existing = docs.find((d) => d.id === activeDocId);
    const rec: LatexDocRecord = {
      id: activeDocId,
      name: activeDocTitle.trim() || 'TaiLieu_LaTeX.tex',
      source: latexSource,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };
    await idb.latexDocs.put(rec);
    const all = await idb.latexDocs.orderBy('updatedAt').reverse().toArray();
    setDocs(all);
    toast(`💾 Đã lưu tệp "${rec.name}" vào kho Multi-Doc cục bộ!`, 'success');
  };

  const handleCreateNewDoc = async () => {
    const id = `doc_${Date.now().toString(36)}`;
    const name = `De_Moi_${docs.length + 1}.tex`;
    const now = new Date().toISOString();
    const rec: LatexDocRecord = {
      id,
      name,
      source: SAMPLE_EX_TEST,
      createdAt: now,
      updatedAt: now,
    };
    await idb.latexDocs.put(rec);
    const all = await idb.latexDocs.orderBy('updatedAt').reverse().toArray();
    setDocs(all);
    setActiveDocId(id);
    setActiveDocTitle(name);
    replaceEditorDoc(SAMPLE_EX_TEST);
    toast(`📄 Đã tạo tệp LaTeX mới: ${name}`, 'info');
  };

  const handleSaveSnapshot = async () => {
    const snap: LatexSnapshotRecord = {
      id: `snap_${Date.now().toString(36)}`,
      docId: activeDocId,
      label: `Bản lưu ${new Date().toLocaleTimeString('vi-VN')} (${parsedQuestions.length} câu)`,
      source: latexSource,
      createdAt: new Date().toISOString(),
    };
    await idb.latexSnapshots.put(snap);
    const list = await idb.latexSnapshots
      .where('docId')
      .equals(activeDocId)
      .reverse()
      .sortBy('createdAt');
    setSnapshots(list);
    toast('🕒 Đã chụp Snapshot phiên bản để khôi phục bất kỳ lúc nào!', 'success');
  };

  const handleFormatCode = () => {
    const { formatted, changesCount } = formatExTestSource(latexSource);
    replaceEditorDoc(formatted);
    toast(
      changesCount > 0
        ? `✨ Đã chuẩn hóa định dạng mã nguồn ex_test (${changesCount} thay đổi)!`
        : 'Mã nguồn đã được chuẩn hóa sạch đẹp sẵn.',
      'success'
    );
  };

  const handleAutoFixCode = () => {
    const { fixed, fixesApplied } = autoFixExTestSource(latexSource);
    replaceEditorDoc(fixed);
    if (fixesApplied.length > 0) {
      toast(`🛠️ Đã tự động sửa ${fixesApplied.length} lỗi: ${fixesApplied.join(' • ')}`, 'success');
    } else {
      toast('Không có lỗi tự động sửa nào cần xử lý!', 'info');
    }
  };

  const pushToTeacherStudio = (goToGames = false) => {
    if (parsedQuestions.length === 0) {
      toast('Chưa có câu hỏi \\begin{ex} hợp lệ để chuyển!', 'warning');
      return;
    }
    setActiveExam(currentExamPackage);
    addBankQuestions(parsedQuestions);
    if (goToGames) {
      sendActiveExamToGame();
      stageGameDeckHandoff(parsedQuestions, currentExamPackage.meta.title);
      navigateToSubApp('arena', { source: 'edumath' });
    } else {
      stageExamHandoff(currentExamPackage);
      toast(`Đã đồng bộ ${parsedQuestions.length} câu sang Studio GV & Ngân hàng Hợp nhất!`, 'success');
      if (onSwitchToStudio) {
        onSwitchToStudio();
      }
    }
  };

  const handleSaveToBank = async (onlySelected: boolean) => {
    const list = onlySelected
      ? parsedQuestions.filter((_, idx) => selectedPreviewIdxs[idx])
      : parsedQuestions;
    if (list.length === 0) {
      toast(onlySelected ? 'Hãy tick chọn ít nhất 1 câu ở khung xem trước!' : 'Không có câu hợp lệ để lưu.', 'warning');
      return;
    }
    setSavingBank(true);
    try {
      addBankQuestions(list);
      await TBSDAL.saveQuestionsToBank(list);
      toast(`💾 Đã lưu ${list.length} câu hỏi LaTeX vào Ngân hàng Hợp nhất (IndexedDB + Cloud)!`, 'success');
    } catch {
      toast(`Đã lưu ${list.length} câu vào bộ nhớ Ngân hàng cục bộ.`, 'info');
    } finally {
      setSavingBank(false);
    }
  };

  const handleCleanDuplicates = () => {
    const seen = new Set<string>();
    const unique = parsedQuestions.filter((q) => {
      const sig = (q.text || '')
        .toLowerCase()
        .replace(/\\(left|right|displaystyle|limits|,|;|quad|qquad)/g, '')
        .replace(/[\s{}$.,;:!?()[\]]+/g, '');
      if (!sig || seen.has(sig)) return false;
      seen.add(sig);
      return true;
    });
    const removed = parsedQuestions.length - unique.length;
    if (removed > 0) {
      replaceEditorDoc(unique.map(serializeQuestionToExTest).join('\n\n'));
      toast(`🧹 Đã tự động dọn sạch ${removed} câu hỏi trùng lặp!`, 'success');
    } else {
      toast('Tuyệt vời — không phát hiện câu hỏi trùng lặp nào!', 'info');
    }
  };

  const handleAiConvertTextToLatex = async () => {
    if (!aiRawInput.trim() && !aiImageBase64) {
      toast('Hãy dán đề thô (từ Word/PDF) HOẶC tải ảnh đề thi để AI OCR!', 'warning');
      return;
    }
    if (!aiCfg.apiKey.trim()) {
      toast('Nhập API Key (Gemini hoặc OpenAI/OpenRouter/Ollama) trước khi gọi AI.', 'warning');
      return;
    }
    saveUnifiedAiConfig(aiCfg);
    setAiBusy(true);
    try {
      const prompt = aiRawInput.trim()
        ? `${AI_LATEX_PROMPT}\n\nNỘI DUNG NGUỒN:\n${aiRawInput}`
        : `${AI_LATEX_PROMPT}\n\nHãy OCR toàn bộ câu hỏi Toán từ ảnh đính kèm và xuất sang chuẩn ex_test.sty.`;
      let out = await callUnifiedAiAssistant(aiCfg, prompt, {
        inlineMedia: aiImageBase64
          ? [{ mimeType: aiImageMime, dataBase64: aiImageBase64 }]
          : undefined,
      });
      out = out.replace(/^```(?:latex|tex)?\s*/i, '').replace(/\s*```$/, '').trim();
      if (!out) throw new Error('AI không trả về mã LaTeX.');
      replaceEditorDoc(out);
      setAiModalOpen(false);
      setTab('editor');
      toast(`✨ ${aiCfg.provider === 'gemini' ? 'Gemini' : 'AI'} (${aiCfg.model}) đã chuyển đổi sang ex_test.sty thành công!`, 'success');
    } catch (err) {
      toast(`Lỗi gọi AI: ${err instanceof Error ? err.message : ''}`, 'error');
    } finally {
      setAiBusy(false);
    }
  };

  const selectedCount = useMemo(
    () => parsedQuestions.filter((_, i) => selectedPreviewIdxs[i]).length,
    [parsedQuestions, selectedPreviewIdxs]
  );

  return (
    <div className="space-y-4">
      {/* IDE-GRADE DARK HERO HEADER */}
      <div className="tbs-hero-arena rounded-3xl p-5 text-white flex flex-wrap items-center justify-between gap-4">
        <div className="tbs-hero-grid" />
        <div className="relative z-10 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg sm:text-xl font-black flex items-center gap-2">
              <FileCode2 className="w-5 h-5 text-amber-300" /> Xưởng LaTeX Pro (<code>ex_test.sty</code> + CodeMirror 6 IDE)
            </h1>
            <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-white/15 border border-white/20">
              {parsedQuestions.length} câu AST
            </span>
            <button
              type="button"
              onClick={() => setTab('lint')}
              className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border transition ${
                errorCount === 0
                  ? 'bg-emerald-500/25 border-emerald-400/50 text-emerald-100'
                  : 'bg-rose-500/35 border-rose-400/60 text-rose-100 animate-pulse'
              }`}
            >
              {errorCount === 0 ? '✓ Cú pháp chuẩn' : `⚠ ${errorCount} lỗi cú pháp`}
            </button>
          </div>
          <p className="text-xs text-slate-200/90">
            Động cơ AST ngoặc lồng + Linter theo dòng + Ma trận BGD CV 7991 + Trộn đề đa mã 2 cột A4 & ZIP 100% không cần MiKTeX!
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={pullFromTeacherStudio}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-white/15 hover:bg-white/25 border border-white/25 text-white transition"
          >
            <ArrowRightLeft className="w-3.5 h-3.5" /> Lấy từ Studio GV
          </button>
          <button
            type="button"
            onClick={() => pushToTeacherStudio(false)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold tbs-btn-gold"
          >
            <Sparkles className="w-3.5 h-3.5" /> Gửi sang Studio GV
          </button>
          <button
            type="button"
            onClick={() => pushToTeacherStudio(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold tbs-btn-emerald"
          >
            <Gamepad2 className="w-3.5 h-3.5" /> Chơi KhoGame
          </button>
        </div>
      </div>

      {/* 5-TAB UNIFIED LATEX PRO NAVIGATION */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            ['editor', `Soạn thảo & Nhập Đề (${parsedQuestions.length})`, FileCode2],
            ['bank', `Ngân hàng LaTeX & Giỏ đề${examCart.length ? ` (${examCart.length})` : ''}`, Database],
            ['matrix', 'Ma Trận Đề BGD (CV 7991)', Table2],
            ['mixer', 'Trộn Đề Đa Mã & In A4 / ZIP', Shuffle],
            ['lint', `Lọc Trùng & Kiểm Định (${lintIssues.length + duplicateGroups.length})`, ShieldCheck],
          ] as Array<[LatexTab, string, React.ElementType]>
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-extrabold transition ${
              tab === id ? 'tbs-btn-primary shadow-md' : 'tbs-glass hover:border-indigo-400'
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" /> {label}
          </button>
        ))}
      </div>

      {/* ================================================================= */}
      {/* TAB 1: CODEMIRROR 6 IDE + MATH TOOLBAR + CTRL+V + LIVE PREVIEW    */}
      {/* ================================================================= */}
      {tab === 'editor' && (
        <div className="space-y-3">
          {/* Multi-Doc & Snapshot Ribbon */}
          <div className="tbs-glass rounded-2xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-black text-slate-500">Tệp IDE:</span>
              {docs.length > 0 && (
                <select
                  value={activeDocId}
                  onChange={(e) => {
                    const found = docs.find((d) => d.id === e.target.value);
                    if (found) {
                      setActiveDocId(found.id);
                      setActiveDocTitle(found.name);
                      replaceEditorDoc(found.source);
                    }
                  }}
                  className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
                >
                  {docs.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              )}
              <input
                value={activeDocTitle}
                onChange={(e) => setActiveDocTitle(e.target.value)}
                className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold w-44"
                placeholder="Ten_tep.tex"
              />
              <button type="button" onClick={handleSaveDoc} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 text-white font-bold">
                <Save className="w-3.5 h-3.5" /> Lưu tệp
              </button>
              <button type="button" onClick={handleCreateNewDoc} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 font-bold">
                <FilePlus2 className="w-3.5 h-3.5" /> Tệp mới
              </button>
              <button type="button" onClick={handleSaveSnapshot} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200 font-bold">
                <History className="w-3.5 h-3.5" /> Chụp Snapshot
              </button>
              <button type="button" onClick={() => setShowSnapshots((s) => !s)} className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 font-bold">
                Lịch sử ({snapshots.length})
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button type="button" onClick={handleFormatCode} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200 font-bold">
                <Sparkle className="w-3.5 h-3.5" /> Format chuẩn
              </button>
              <button type="button" onClick={handleAutoFixCode} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200 font-bold">
                <Wrench className="w-3.5 h-3.5" /> Auto-Fix lỗi
              </button>
              <button type="button" onClick={() => setTikzOpen((v) => !v)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200 font-bold">
                <LineChart className="w-3.5 h-3.5" /> + Đồ thị TikZ
              </button>
            </div>
          </div>

          {showSnapshots && (
            <div className="tbs-glass rounded-2xl p-3 space-y-2 text-xs">
              <div className="font-black text-slate-600 dark:text-slate-300">Lịch sử Snapshot của tệp "{activeDocTitle}":</div>
              {snapshots.length === 0 ? (
                <div className="text-slate-500 italic">Chưa có Snapshot nào — bấm "Chụp Snapshot" để lưu mốc.</div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {snapshots.map((sn) => (
                    <button
                      key={sn.id}
                      type="button"
                      onClick={() => {
                        replaceEditorDoc(sn.source);
                        toast(`♻️ Đã khôi phục ${sn.label}`, 'success');
                      }}
                      className="px-3 py-1.5 rounded-xl border border-amber-300 bg-amber-50/70 dark:bg-amber-950/30 font-bold hover:border-amber-500"
                    >
                      {sn.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {tikzOpen && (
            <div className="tbs-glass rounded-2xl p-3.5 flex flex-wrap items-end gap-2 text-xs border border-emerald-300 dark:border-emerald-800">
              <div className="flex-1 min-w-[200px]">
                <label className="font-bold block mb-1">Biểu thức hàm số TikZ (tự động đổi sin/cos/tan sang deg(...)):</label>
                <input
                  value={tikzExpr}
                  onChange={(e) => setTikzExpr(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold"
                />
              </div>
              {(['xmin', 'xmax', 'ymin', 'ymax'] as const).map((k) => (
                <label key={k} className="w-16 font-bold">
                  {k}
                  <input
                    type="number"
                    value={tikzRange[k]}
                    onChange={(e) => setTikzRange((r) => ({ ...r, [k]: Number(e.target.value) }))}
                    className="w-full px-2 py-1.5 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                  />
                </label>
              ))}
              <button
                type="button"
                onClick={() => {
                  const tikz = generateTikzFunctionPlot({ expr: tikzExpr, ...tikzRange });
                  insertSnippet(`\n${tikz}\n`);
                  setTikzOpen(false);
                  toast('📐 Đã chèn mã TikZ đồ thị chuẩn (đã cân bằng ngoặc deg)!', 'success');
                }}
                className="px-4 py-1.5 rounded-xl bg-emerald-600 text-white font-extrabold"
              >
                Chèn mã TikZ
              </button>
            </div>
          )}

          {/* Primary Action & Snippet Strip */}
          <div className="tbs-glass rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-700">
                <Upload className="w-3.5 h-3.5 text-indigo-600" /> Nạp .tex
                <input
                  type="file"
                  accept=".tex,.txt"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) f.text().then(replaceEditorDoc);
                    e.target.value = '';
                  }}
                />
              </label>
              <button
                type="button"
                onClick={() => setAiModalOpen(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200 font-extrabold hover:bg-violet-200"
              >
                <Wand2 className="w-3.5 h-3.5" /> AI Chuyển PDF/Word → LaTeX
              </button>
              <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200 font-bold cursor-pointer">
                <ImageIcon className="w-3.5 h-3.5" /> {uploadingImg ? 'Đang tải ảnh...' : 'Chèn Ảnh (Ctrl+V)'}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleImageFileUpload(f);
                    e.target.value = '';
                  }}
                />
              </label>
              <span className="text-slate-300 dark:text-slate-700">|</span>
              <button
                type="button"
                onClick={() =>
                  insertSnippet(
                    '\n\\begin{ex}[2D1H1-1]\nNội dung câu hỏi...\n\\choice\n{\\True $A$}\n{$B$}\n{$C$}\n{$D$}\n\\loigiai{Lời giải...}\n\\end{ex}\n'
                  )
                }
                className="px-2.5 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-200 font-bold"
              >
                + Câu TN
              </button>
              <button
                type="button"
                onClick={() =>
                  insertSnippet(
                    '\n\\begin{ex}[2D1H2-1]\nNội dung Đúng/Sai...\n\\choiceTF\n{\\True Mệnh đề a}\n{Mệnh đề b}\n{\\True Mệnh đề c}\n{Mệnh đề d}\n\\loigiai{...}\n\\end{ex}\n'
                  )
                }
                className="px-2.5 py-1.5 rounded-xl bg-purple-50 text-purple-700 dark:bg-purple-950 dark:text-purple-200 font-bold"
              >
                + Câu Đ/S
              </button>
              <button
                type="button"
                onClick={() =>
                  insertSnippet('\n\\begin{ex}[2D3V1-1]\nTính giá trị...\n\\shortans{5}\n\\loigiai{...}\n\\end{ex}\n')
                }
                className="px-2.5 py-1.5 rounded-xl bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-200 font-bold"
              >
                + TLN
              </button>
              <button
                type="button"
                onClick={() =>
                  insertSnippet(
                    '\n\\begin{tkztab}\\tkzTabInit[lgt=1.2,espcl=2,deltacl=0.6]{$x$/0.7,$y\'$/0.7,$y$/2.0}{$-\\infty$,$-1$,$1$,$+\\infty$}\\tkzTabLine{,+,0,-,0,+,}\\tkzTabVar{-/$-\\infty$,+/$2$,-/$-2$,+/$+\\infty$}\\end{tkztab}\n'
                  )
                }
                className="px-2.5 py-1.5 rounded-xl bg-teal-50 text-teal-800 dark:bg-teal-950 dark:text-teal-200 font-bold"
              >
                + BBT tkztab
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setDarkEditor((d) => !d)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
                title="Đổi giao diện IDE Sáng / Tối"
              >
                {darkEditor ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-indigo-600" />}
                {darkEditor ? 'IDE Sáng' : 'IDE Tối'}
              </button>
              <button
                type="button"
                disabled={savingBank}
                onClick={() => handleSaveToBank(selectedCount > 0)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-extrabold disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                {selectedCount > 0 ? `Lưu đã chọn (${selectedCount})` : `Lưu Ngân hàng (${parsedQuestions.length})`}
              </button>
              <button
                type="button"
                onClick={() => setTab('mixer')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl tbs-btn-primary font-extrabold"
              >
                <Shuffle className="w-3.5 h-3.5" /> Trộn & In A4 →
              </button>
            </div>
          </div>

          {/* Quick Math & Formatting Ribbon (wraps selection) */}
          <div className="tbs-glass rounded-2xl px-3 py-2 flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="font-black text-slate-500 uppercase mr-1">Lệnh nhanh:</span>
            {MATH_TOOLBAR_ITEMS.map((item) => (
              <button
                key={item.label}
                type="button"
                title={item.title}
                onClick={() => insertSnippet(item.before, item.after)}
                className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-indigo-500 font-mono font-bold transition"
              >
                {item.label}
              </button>
            ))}
            <span className="ml-auto text-[11px] text-slate-400 hidden xl:inline">
              💡 Mẹo: Chụp màn hình (Win+Shift+S) rồi nhấn <kbd className="px-1 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-mono">Ctrl+V</kbd> trực tiếp trong khung mã để chèn ảnh Cloudinary!
            </span>
          </div>

          {/* Split Pane: CodeMirror 6 IDE + Live KaTeX Preview */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="tbs-glass rounded-2xl p-3 space-y-2">
              <div className="flex items-center justify-between text-xs px-1">
                <span className="font-extrabold text-slate-600 dark:text-slate-300">
                  Trình soạn thảo CodeMirror 6 ({darkEditor ? 'One Dark Pro' : 'Light'} • sTeX)
                </span>
                <span className="text-[11px] font-mono text-slate-400">{latexSource.length} ký tự</span>
              </div>
              <div ref={editorHostRef} className="border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden shadow-inner" />
              {lintIssues.length > 0 && (
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 space-y-1 text-xs">
                  {lintIssues.slice(0, 3).map((iss, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => jumpToLine(iss.line)}
                      className="w-full text-left flex items-center gap-1.5 text-rose-700 dark:text-rose-200 hover:underline font-semibold"
                    >
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>Dòng {iss.line}: {iss.message}</span>
                    </button>
                  ))}
                  {lintIssues.length > 3 && (
                    <button type="button" onClick={() => setTab('lint')} className="text-[11px] font-extrabold text-rose-600 underline">
                      Xem tất cả {lintIssues.length} cảnh báo →
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Live Parsed AST Preview */}
            <div className="tbs-glass rounded-2xl p-4 space-y-3 max-h-[600px] overflow-y-auto">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
                <span className="text-xs font-extrabold uppercase text-indigo-600 dark:text-indigo-400">
                  Xem Trước Trực Tiếp KaTeX & BBT ({parsedQuestions.length} câu)
                </span>
                <span className="text-[11px] text-slate-400">
                  P.I: {currentExamPackage.round1.length} • P.II: {currentExamPackage.round2.length} • P.III: {currentExamPackage.round3.length}
                </span>
              </div>

              {parsedQuestions.length === 0 ? (
                <div className="py-16 text-center text-slate-400 text-xs">
                  Chưa có khối <code>\begin&#123;ex&#125;...\end&#123;ex&#125;</code> hợp lệ. Hãy bấm <strong>+ Câu TN</strong> hoặc nạp file <code>.tex</code>!
                </div>
              ) : (
                parsedQuestions.map((q, idx) => (
                  <div key={q.id} className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 space-y-2.5 text-sm">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <label className="inline-flex items-center gap-2 font-extrabold text-indigo-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(selectedPreviewIdxs[idx])}
                          onChange={(e) => setSelectedPreviewIdxs((p) => ({ ...p, [idx]: e.target.checked }))}
                        />
                        <span>Câu {idx + 1} ({q.type})</span>
                      </label>
                      <div className="flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold text-[10px]">{q.level}</span>
                        {q.nationalId && <span className="font-mono text-[11px] text-slate-400">{q.nationalId}</span>}
                      </div>
                    </div>

                    <MathContent content={q.text} />

                    {q.type === 'MC' && q.options && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        {q.options.map((opt, oi) => (
                          <div
                            key={oi}
                            className={`p-2 rounded-xl border ${
                              oi === q.correctIndex
                                ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 font-bold'
                                : 'border-slate-200 dark:border-slate-800'
                            }`}
                          >
                            <strong className="mr-1.5 text-indigo-600">{['A', 'B', 'C', 'D'][oi]}.</strong>
                            <MathContent content={opt} inline />
                          </div>
                        ))}
                      </div>
                    )}

                    {q.type === 'TF' && q.statements && (
                      <div className="space-y-1.5 text-xs">
                        {q.statements.map((st, si) => (
                          <div key={si} className="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-50 dark:bg-slate-900">
                            <span>
                              <strong className="mr-1.5 text-indigo-600">{['a', 'b', 'c', 'd'][si]})</strong>
                              <MathContent content={st.text} inline />
                            </span>
                            <span className={`font-black shrink-0 ${st.isTrue ? 'text-emerald-600' : 'text-rose-600'}`}>
                              {st.isTrue ? 'ĐÚNG' : 'SAI'}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {q.type === 'SA' && (
                      <div className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 rounded-lg">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Đáp số: {q.answer}
                      </div>
                    )}

                    {q.explanation && (
                      <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs">
                        <strong className="text-indigo-600">Lời giải: </strong>
                        <MathContent content={q.explanation} inline />
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: UNIFIED LATEX QUESTION BANK & EXAM CART                    */}
      {/* ================================================================= */}
      {tab === 'bank' && (
        <LaTeXBankBrowserTab
          cart={examCart}
          onToggleCart={(q) =>
            setExamCart((prev) => (prev.some((x) => x.id === q.id) ? prev.filter((x) => x.id !== q.id) : [...prev, q]))
          }
          onClearCart={() => setExamCart([])}
          onSendCartToEditor={(mode) => {
            const tex = examCart.map(serializeQuestionToExTest).join('\n\n');
            replaceEditorDoc(mode === 'replace' ? tex : `${latexSource.trim()}\n\n${tex}`);
            setTab('editor');
            toast(`🛒 Đã đưa ${examCart.length} câu từ Giỏ đề vào Xưởng Soạn thảo LaTeX!`, 'success');
          }}
        />
      )}

      {/* ================================================================= */}
      {/* TAB 3: MOET CV 7991 MATRIX BUILDER (CHAPTER × LEVEL × PART)       */}
      {/* ================================================================= */}
      {tab === 'matrix' && (
        <LaTeXMatrixBuilderTab
          onDrawResult={(qs, target, gradeStr) => {
            const builtExam = canonicalQuestionsToExam(qs, {
              title: `Đề Rút Ma Trận BGD Lớp ${gradeStr} (${new Date().toLocaleDateString('vi-VN')})`,
              grade: gradeStr,
              timeLimit: 90,
            });
            if (target === 'latex') {
              replaceEditorDoc(qs.map(serializeQuestionToExTest).join('\n\n'));
              setTab('mixer');
              toast(`⚡ Đã rút ${qs.length} câu theo Ma trận BGD và chuyển sang Xưởng Trộn Mã A4/ZIP!`, 'success');
            } else if (target === 'studio') {
              setActiveExam(builtExam);
              stageExamHandoff(builtExam);
              toast(`📘 Đã rút ${qs.length} câu theo Ma trận và mở tại Studio Giáo Viên!`, 'success');
              if (onSwitchToStudio) onSwitchToStudio();
            } else {
              setActiveExam(builtExam);
              sendActiveExamToGame();
              stageGameDeckHandoff(qs, builtExam.meta.title);
              navigateToSubApp('arena', { source: 'edumath' });
              toast(`🎮 Đã rút ${qs.length} câu theo Ma trận và nạp sẵn vào 14 Games KhoGame!`, 'success');
            }
          }}
        />
      )}

      {/* ================================================================= */}
      {/* TAB 4: MULTI-CODE SHUFFLER & MOET 2-COL A4 PRINT / ZIP / EXCEL    */}
      {/* ================================================================= */}
      {tab === 'mixer' && <LaTeXMixerPrintTab exam={currentExamPackage} />}

      {/* ================================================================= */}
      {/* TAB 5: DUPLICATE CLEANER & LINE-BY-LINE LATEX SYNTAX LINTER       */}
      {/* ================================================================= */}
      {tab === 'lint' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Syntax Linter Report */}
          <div className="tbs-glass rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-black text-sm flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-indigo-600" /> Kiểm Định Cú Pháp <code>ex_test.sty</code> ({lintIssues.length})
              </h3>
              <div className="flex items-center gap-1.5">
                <button type="button" onClick={handleFormatCode} className="px-2.5 py-1 rounded-xl bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200 text-xs font-extrabold">
                  Format
                </button>
                <button type="button" onClick={handleAutoFixCode} className="px-2.5 py-1 rounded-xl bg-rose-600 text-white text-xs font-extrabold">
                  Auto-Fix
                </button>
              </div>
            </div>
            {lintIssues.length === 0 ? (
              <div className="p-5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                Mã nguồn LaTeX hoàn hảo! Đóng mở ngoặc, môi trường `\begin&#123;ex&#125;`, dấu `$` và đáp án `\True` đều chuẩn xác.
              </div>
            ) : (
              <div className="space-y-2 max-h-[55vh] overflow-y-auto">
                {lintIssues.map((iss, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => jumpToLine(iss.line)}
                    className={`w-full text-left p-3 rounded-xl border text-xs flex items-center justify-between gap-2 transition hover:brightness-95 ${
                      iss.severity === 'error'
                        ? 'border-rose-300 bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:text-rose-200'
                        : 'border-amber-300 bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>
                        <strong>Dòng {iss.line}:</strong> {iss.message}
                      </span>
                    </div>
                    <span className="font-extrabold underline shrink-0">Tới dòng →</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Duplicate Question Detector */}
          <div className="tbs-glass rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-black text-sm flex items-center gap-2">
                <ShoppingCart className="w-5 h-5 text-amber-600" /> Lọc Câu Hỏi Trùng Lặp ({duplicateGroups.length} nhóm)
              </h3>
              {duplicateGroups.length > 0 && (
                <button
                  type="button"
                  onClick={handleCleanDuplicates}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Dọn sạch tất cả câu trùng
                </button>
              )}
            </div>
            {duplicateGroups.length === 0 ? (
              <div className="p-5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                Không có câu hỏi trùng lặp trong {parsedQuestions.length} câu hiện tại!
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[55vh] overflow-y-auto">
                {duplicateGroups.map((grp, gi) => (
                  <div key={gi} className="p-3 rounded-xl border border-amber-300 bg-amber-50/70 dark:bg-amber-950/30 text-xs space-y-1">
                    <div className="font-black text-amber-900 dark:text-amber-200">
                      Trùng lặp tại các vị trí: {grp.indices.map((i) => `Câu ${i + 1}`).join(', ')}
                    </div>
                    <div className="text-slate-600 dark:text-slate-300 line-clamp-2">{grp.preview}</div>
                  </div>
                ))}
              </div>
            )}
            {/* 4-Shingle Jaccard Near-Duplicate Detection */}
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <div className="font-black text-xs text-indigo-700 dark:text-indigo-300">
                🔍 Quét trùng gần (4-Shingle Jaccard + Cosine + Dấu vân tay Toán ≥ 72%): {nearDuplicatePairs.length} cặp
              </div>
              {nearDuplicatePairs.length === 0 ? (
                <div className="text-xs text-slate-500">Không phát hiện cặp câu hỏi nào giống nhau vượt ngưỡng 72%.</div>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {nearDuplicatePairs.slice(0, 12).map((p, pi) => (
                    <div key={pi} className="p-2.5 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/60 dark:bg-indigo-950/30 text-xs space-y-1">
                      <div className="flex items-center justify-between font-extrabold text-indigo-800 dark:text-indigo-200">
                        <span>Câu {p.indexA} ↔ Câu {p.indexB}</span>
                        <span className="px-2 py-0.5 rounded-full bg-indigo-600 text-white text-[10px]">
                          Giống {Math.round(p.score * 100)}% (Thân:{Math.round(p.stemScore * 100)}% · Toán:{Math.round(p.mathScore * 100)}%)
                        </span>
                      </div>
                      <div className="text-slate-600 dark:text-slate-300 line-clamp-1">A: {p.questionA.text}</div>
                      <div className="text-slate-600 dark:text-slate-300 line-clamp-1">B: {p.questionB.text}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PORTAL MODAL: AI CONVERT PDF / WORD / TEXT TO ex_test.sty */}
      {aiModalOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setAiModalOpen(false)}
          >
            <div
              className="bg-white dark:bg-slate-900 rounded-3xl max-w-2xl w-full p-5 sm:p-6 space-y-4 shadow-2xl max-h-[88vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                <h3 className="font-black text-base flex items-center gap-2">
                  <Wand2 className="w-5 h-5 text-violet-600" /> Trợ Lý AI Chuyển Đề PDF / Word → Chuẩn <code>ex_test.sty</code>
                </h3>
                <button
                  type="button"
                  onClick={() => setAiModalOpen(false)}
                  className="p-1.5 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-rose-100 hover:text-rose-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <strong className="text-slate-800 dark:text-slate-200">Cách 1 (Miễn phí): Copy Prompt gửi kèm PDF/Ảnh sang ChatGPT / Gemini / Claude</strong>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(AI_LATEX_PROMPT);
                      setCopiedPrompt(true);
                      toast('📋 Đã copy Prompt chuẩn ex_test.sty!', 'success');
                      window.setTimeout(() => setCopiedPrompt(false), 2000);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-600 text-white font-bold"
                  >
                    {copiedPrompt ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedPrompt ? 'Đã copy!' : 'Copy Prompt'}
                  </button>
                </div>
                <pre className="whitespace-pre-wrap text-[11px] font-mono text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-900 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
                  {AI_LATEX_PROMPT}
                </pre>
              </div>

              <div className="space-y-2.5 text-xs">
                <strong className="text-violet-800 dark:text-violet-300">
                  Cách 2 (Multi-Provider BYOK + Vision OCR): Gemini 2.5 / OpenAI / OpenRouter / Ollama
                </strong>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <select
                    value={aiCfg.provider}
                    onChange={(e) => {
                      const provider = e.target.value as UnifiedAiConfig['provider'];
                      setAiCfg((prev) => ({
                        ...prev,
                        provider,
                        model: provider === 'gemini' ? 'gemini-2.5-flash' : 'gpt-4o-mini',
                      }));
                    }}
                    className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold"
                  >
                    <option value="gemini">Google Gemini API</option>
                    <option value="openai-compatible">OpenAI / OpenRouter / Ollama</option>
                  </select>
                  <input
                    value={aiCfg.model}
                    onChange={(e) => setAiCfg((p) => ({ ...p, model: e.target.value }))}
                    placeholder="gemini-2.5-flash"
                    className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                  <input
                    type="password"
                    value={aiCfg.apiKey}
                    onChange={(e) => setAiCfg((p) => ({ ...p, apiKey: e.target.value }))}
                    placeholder="API Key (lưu tại máy)..."
                    className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </div>
                {aiCfg.provider === 'openai-compatible' && (
                  <input
                    value={aiCfg.baseUrl || ''}
                    onChange={(e) => setAiCfg((p) => ({ ...p, baseUrl: e.target.value }))}
                    placeholder="Base URL (VD: https://api.openai.com/v1 hoặc http://localhost:11434/v1)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200 font-bold cursor-pointer">
                    <ScanEye className="w-4 h-4" />
                    {aiImageBase64 ? '✓ Đã nạp ảnh chụp đề thi (OCR)' : 'Tải ảnh chụp đề thi (Vision OCR)'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        setAiImageMime(f.type || 'image/jpeg');
                        const reader = new FileReader();
                        reader.onload = () => {
                          const dataUrl = String(reader.result || '');
                          const b64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
                          setAiImageBase64(b64);
                        };
                        reader.readAsDataURL(f);
                        e.target.value = '';
                      }}
                    />
                  </label>
                  {aiImageBase64 && (
                    <button
                      type="button"
                      onClick={() => setAiImageBase64('')}
                      className="text-rose-600 font-bold underline"
                    >
                      Bỏ ảnh
                    </button>
                  )}
                </div>
                <textarea
                  rows={5}
                  value={aiRawInput}
                  onChange={(e) => setAiRawInput(e.target.value)}
                  placeholder="Dán nội dung đề thô từ Word / PDF vào đây (hoặc để trống nếu đã tải ảnh chụp đề thi ở trên)..."
                  className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                />
                <button
                  type="button"
                  disabled={aiBusy}
                  onClick={handleAiConvertTextToLatex}
                  className="w-full py-2.5 rounded-xl font-black text-white bg-gradient-to-r from-violet-600 to-indigo-600 hover:brightness-110 disabled:opacity-50"
                >
                  {aiBusy ? '⏳ AI đang biên dịch sang ex_test.sty...' : '✨ Chuyển đổi sang LaTeX ex_test.sty ngay'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
