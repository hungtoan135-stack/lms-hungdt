import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Eye,
  EyeOff,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Trash2,
  Plus,
  Save,
  CheckCircle2,
  Lightbulb,
  BookOpen,
} from 'lucide-react';
import { MathContent, QuestionImageView } from '@/components/MathContent';
import { InteractivePlotView, InteractiveSolidView } from '@/components/InteractiveFigure';
import { resolveCorrectOptionIndex } from '@core/grading-engine';
import { stripOptionPrefix } from '@math/math-renderer';
import type { CognitiveLevel, TBSQuestion } from '@core/types';

const LEVELS: CognitiveLevel[] = ['Nhận biết', 'Thông hiểu', 'Vận dụng', 'Vận dụng cao'];
const GRADES = ['6', '7', '8', '9', '10', '11', '12'];

export interface QuestionPreviewModalProps {
  question: TBSQuestion;
  sourceLabel: string;
  index: number;
  total: number;
  initialEditMode?: boolean;
  onPrev?: () => void;
  onNext?: () => void;
  onClose: () => void;
  /** Called when user saves edits directly inside the modal */
  onSaveEdit?: (updated: TBSQuestion) => void;
  /** Optional: jump straight into the main Studio Editor (for authoring tab) */
  onJumpToEditor?: () => void;
  /** Called when user confirms deleting the current question */
  onDelete?: () => void;
  /** Optional: add bank question into the active exam */
  onAddToExam?: () => void;
}

export const QuestionPreviewModal: React.FC<QuestionPreviewModalProps> = ({
  question,
  sourceLabel,
  index,
  total,
  initialEditMode = false,
  onPrev,
  onNext,
  onClose,
  onSaveEdit,
  onJumpToEditor,
  onDelete,
  onAddToExam,
}) => {
  const [showAnswers, setShowAnswers] = useState(true);
  const [editing, setEditing] = useState(initialEditMode);
  const [draft, setDraft] = useState<TBSQuestion>(() => structuredClone(question));
  const [revealedHints, setRevealedHints] = useState(0);

  // Sync draft when navigating prev/next to a different question
  useEffect(() => {
    setDraft(structuredClone(question));
    setRevealedHints(0);
  }, [question]);

  // Keyboard navigation: Esc to close, Left/Right arrows when not editing
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (!editing && e.key === 'ArrowLeft' && onPrev) {
        onPrev();
      } else if (!editing && e.key === 'ArrowRight' && onNext) {
        onNext();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editing, onClose, onNext, onPrev]);

  const activeData = editing ? draft : question;
  const correctIdx = resolveCorrectOptionIndex(activeData);
  const typeBadge =
    activeData.type === 'MC'
      ? 'Phần I • Trắc nghiệm'
      : activeData.type === 'TF'
        ? 'Phần II • Đúng / Sai'
        : 'Phần III • Trả lời ngắn';

  const handleSave = () => {
    if (!onSaveEdit) return;
    onSaveEdit(draft);
    setEditing(false);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-5"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 rounded-3xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-700 tbs-fade-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50/80 dark:bg-slate-950/60">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-200">
              <Eye className="w-3.5 h-3.5" /> {sourceLabel} • Câu {index + 1}/{total}
            </span>
            <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
              {typeBadge}
            </span>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300">
              Lớp {activeData.grade}
            </span>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200">
              {activeData.level}
            </span>
            {activeData.nationalId && (
              <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300">
                {activeData.nationalId}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!onPrev}
              onClick={onPrev}
              className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
              title="Câu trước (←)"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={!onNext}
              onClick={onNext}
              className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
              title="Câu tiếp theo (→)"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/60 text-slate-500 hover:text-rose-600 ml-1"
              title="Đóng (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Action Strip */}
        <div className="px-4 sm:px-6 py-2.5 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <button
            type="button"
            onClick={() => setShowAnswers((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold border transition ${
              showAnswers
                ? 'bg-emerald-50 border-emerald-300 text-emerald-700 dark:bg-emerald-950/50 dark:border-emerald-800 dark:text-emerald-300'
                : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            {showAnswers ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            {showAnswers ? 'Đang hiện Đáp án & Lời giải' : 'Đang ẩn Đáp án (Góc nhìn HS)'}
          </button>

          <div className="flex flex-wrap items-center gap-1.5">
            {onAddToExam && (
              <button
                type="button"
                onClick={onAddToExam}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl font-extrabold tbs-btn-emerald"
              >
                <Plus className="w-3.5 h-3.5" /> Đưa vào đề
              </button>
            )}
            {onSaveEdit && (
              <button
                type="button"
                onClick={() => {
                  if (editing) {
                    setDraft(structuredClone(question));
                    setEditing(false);
                  } else {
                    setEditing(true);
                  }
                }}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl font-extrabold transition ${
                  editing
                    ? 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                    : 'bg-amber-100 hover:bg-amber-200 text-amber-900 dark:bg-amber-950 dark:text-amber-200'
                }`}
              >
                <Pencil className="w-3.5 h-3.5" /> {editing ? 'Hủy sửa' : 'Sửa câu này'}
              </button>
            )}
            {onJumpToEditor && !onSaveEdit && (
              <button
                type="button"
                onClick={() => {
                  onJumpToEditor();
                  onClose();
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl font-extrabold bg-amber-100 hover:bg-amber-200 text-amber-900"
              >
                <Pencil className="w-3.5 h-3.5" /> Mở trình soạn thảo
              </button>
            )}
            {editing && onSaveEdit && (
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl font-extrabold tbs-btn-primary"
              >
                <Save className="w-3.5 h-3.5" /> Lưu thay đổi
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                onClick={onDelete}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl font-extrabold bg-rose-50 hover:bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-800"
              >
                <Trash2 className="w-3.5 h-3.5" /> Xóa câu
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {editing ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Inline Edit Form */}
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="font-bold block mb-1">Khối lớp</label>
                    <select
                      value={draft.grade}
                      onChange={(e) => setDraft((d) => ({ ...d, grade: e.target.value }))}
                      className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
                    >
                      {GRADES.map((g) => (
                        <option key={g} value={g}>
                          Khối {g}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="font-bold block mb-1">Mức độ nhận thức</label>
                    <select
                      value={draft.level}
                      onChange={(e) => setDraft((d) => ({ ...d, level: e.target.value as CognitiveLevel }))}
                      className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
                    >
                      {LEVELS.map((lv) => (
                        <option key={lv} value={lv}>
                          {lv}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="font-bold block mb-1">Nội dung câu hỏi (LaTeX $...$)</label>
                  <textarea
                    rows={4}
                    value={draft.text}
                    onChange={(e) => setDraft((d) => ({ ...d, text: e.target.value }))}
                    className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs"
                  />
                </div>

                {draft.type === 'MC' && (
                  <div className="space-y-2">
                    <div className="font-bold">4 Phương án &amp; Đáp án đúng:</div>
                    {(draft.options || ['', '', '', '']).map((opt, oi) => (
                      <div key={oi} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="modal_correct_r1"
                          checked={resolveCorrectOptionIndex(draft) === oi}
                          onChange={() =>
                            setDraft((d) => ({ ...d, correctIndex: oi, answer: ['A', 'B', 'C', 'D'][oi] }))
                          }
                        />
                        <span className="font-black w-5">{['A', 'B', 'C', 'D'][oi]}.</span>
                        <input
                          value={opt}
                          onChange={(e) => {
                            const next = [...(draft.options || ['', '', '', ''])];
                            next[oi] = e.target.value;
                            setDraft((d) => ({ ...d, options: next }));
                          }}
                          className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                        />
                      </div>
                    ))}
                  </div>
                )}

                {draft.type === 'TF' && (
                  <div className="space-y-2">
                    <div className="font-bold">4 Mệnh đề Đúng / Sai:</div>
                    {(draft.statements || []).map((st, si) => (
                      <div key={si} className="flex items-center gap-2">
                        <span className="font-black w-5">{['a', 'b', 'c', 'd'][si]})</span>
                        <input
                          value={st.text}
                          onChange={(e) => {
                            const next = (draft.statements || []).map((x, i) =>
                              i === si ? { ...x, text: e.target.value } : x
                            );
                            setDraft((d) => ({ ...d, statements: next }));
                          }}
                          className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const next = (draft.statements || []).map((x, i) =>
                              i === si ? { ...x, isTrue: !x.isTrue } : x
                            );
                            setDraft((d) => ({
                              ...d,
                              statements: next,
                              answer: next.map((x) => (x.isTrue ? 'Đ' : 'S')).join(''),
                            }));
                          }}
                          className={`px-2.5 py-1 rounded-lg font-bold ${
                            st.isTrue ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
                          }`}
                        >
                          {st.isTrue ? 'ĐÚNG' : 'SAI'}
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {draft.type === 'SA' && (
                  <div>
                    <label className="font-bold block mb-1">Đáp án chuẩn</label>
                    <input
                      value={draft.answer || ''}
                      onChange={(e) => setDraft((d) => ({ ...d, answer: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold"
                    />
                  </div>
                )}

                <div>
                  <label className="font-bold block mb-1">Gợi ý theo bậc (mỗi dòng 1 gợi ý)</label>
                  <textarea
                    rows={2}
                    value={(draft.hints || []).join('\n')}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, hints: e.target.value.split('\n').filter((l) => l.trim()) }))
                    }
                    className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                </div>

                <div>
                  <label className="font-bold block mb-1">Lời giải chi tiết</label>
                  <textarea
                    rows={3}
                    value={draft.explanation || ''}
                    onChange={(e) => setDraft((d) => ({ ...d, explanation: e.target.value }))}
                    className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                </div>
              </div>

              {/* Live Side Preview While Editing */}
              <div className="p-4 rounded-2xl border border-indigo-200 dark:border-indigo-800/80 bg-slate-50/70 dark:bg-slate-950/60 space-y-3">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  Xem trước trực tiếp khi sửa
                </div>
                <QuestionRenderedBody
                  q={draft}
                  correctIdx={correctIdx}
                  showAnswers={showAnswers}
                  revealedHints={revealedHints}
                  onRevealNextHint={() => setRevealedHints((n) => n + 1)}
                />
              </div>
            </div>
          ) : (
            <QuestionRenderedBody
              q={question}
              correctIdx={correctIdx}
              showAnswers={showAnswers}
              revealedHints={revealedHints}
              onRevealNextHint={() => setRevealedHints((n) => n + 1)}
            />
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};

interface QuestionRenderedBodyProps {
  q: TBSQuestion;
  correctIdx: number;
  showAnswers: boolean;
  revealedHints: number;
  onRevealNextHint: () => void;
}

const QuestionRenderedBody: React.FC<QuestionRenderedBodyProps> = ({
  q,
  correctIdx,
  showAnswers,
  revealedHints,
  onRevealNextHint,
}) => {
  return (
    <div className="space-y-5">
      <div className="p-4 sm:p-5 rounded-2xl bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 space-y-4">
        <MathContent content={q.text} className="tbs-question-stem" />
        {q.image && <QuestionImageView image={q.image} />}
        {q.plot && <InteractivePlotView config={q.plot} height={280} />}
        {q.solid && <InteractiveSolidView config={q.solid} height={280} />}
      </div>

      {/* Part I: Multiple Choice Options */}
      {q.type === 'MC' && q.options && q.options.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {q.options.map((opt, oi) => {
            const isCorrect = showAnswers && oi === correctIdx;
            return (
              <div
                key={oi}
                className={`tbs-opt-card tbs-opt-${oi % 4} p-4 rounded-2xl flex items-center justify-between gap-3 ${
                  isCorrect ? 'ring-4 ring-emerald-500/70 !border-emerald-500 scale-[1.01]' : ''
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span className="tbs-opt-key w-10 h-10 rounded-xl text-sm font-black flex items-center justify-center shrink-0">
                    {['A', 'B', 'C', 'D'][oi]}
                  </span>
                  <div className="flex-1 min-w-0">
                    <MathContent content={stripOptionPrefix(opt)} inline className="tbs-answer-text" />
                  </div>
                </div>
                {isCorrect && <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />}
              </div>
            );
          })}
        </div>
      )}

      {/* Part II: True / False Statements */}
      {q.type === 'TF' && q.statements && q.statements.length > 0 && (
        <div className="space-y-3">
          {q.statements.map((st, si) => (
            <div
              key={si}
              className="tbs-tf-card p-4 rounded-2xl flex items-start justify-between gap-3.5"
            >
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <span className="w-8 h-8 rounded-xl bg-indigo-600 text-white font-black text-xs flex items-center justify-center shrink-0 uppercase">
                  {['a', 'b', 'c', 'd'][si]}
                </span>
                <div className="min-w-0 flex-1 pt-0.5">
                  <MathContent content={st.text} inline className="tbs-answer-text" />
                </div>
              </div>
              {showAnswers && (
                <span
                  className={`px-3 py-1 rounded-xl text-xs font-black shrink-0 ${
                    st.isTrue
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-rose-600 text-white shadow-xs'
                  }`}
                >
                  {st.isTrue ? 'ĐÚNG' : 'SAI'}
                </span>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Part III: Short Answer */}
      {q.type === 'SA' && showAnswers && (
        <div className="p-4 rounded-2xl bg-amber-50/90 dark:bg-amber-950/40 border-l-4 border-amber-500 border border-amber-200 dark:border-amber-800 flex items-center gap-3 text-base">
          <span className="font-extrabold text-amber-900 dark:text-amber-200">Đáp án chuẩn (CAS):</span>
          <span className="font-mono font-black text-lg text-indigo-700 dark:text-indigo-300 px-3 py-1 rounded-xl bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700">
            {q.answer || '(Chưa nhập đáp án)'}
          </span>
        </div>
      )}

      {/* Stepped Hints */}
      {q.hints && q.hints.length > 0 && (
        <div className="p-4 rounded-2xl bg-sky-50/85 dark:bg-sky-950/35 border-l-4 border-sky-500 border border-sky-200 dark:border-sky-800/80 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-black text-sky-800 dark:text-sky-200 flex items-center gap-1.5">
              <Lightbulb className="w-4 h-4 text-amber-500" /> Gợi ý theo bậc ({q.hints.length} bậc)
            </span>
            {!showAnswers && revealedHints < q.hints.length && (
              <button
                type="button"
                onClick={onRevealNextHint}
                className="px-3 py-1.5 rounded-xl bg-sky-600 text-white text-xs font-bold hover:bg-sky-700"
              >
                Mở gợi ý {revealedHints + 1}/{q.hints.length}
              </button>
            )}
          </div>
          {(showAnswers ? q.hints : q.hints.slice(0, revealedHints)).map((h, hi) => (
            <div key={hi} className="p-3 rounded-xl bg-white/90 dark:bg-slate-900/75 border border-sky-100 dark:border-sky-900 tbs-explain-text">
              <strong className="text-sky-700 dark:text-sky-300">Gợi ý {hi + 1}:</strong>{' '}
              <MathContent content={h} inline />
            </div>
          ))}
        </div>
      )}

      {/* Detailed Explanation */}
      {showAnswers && q.explanation && (
        <div className="p-5 rounded-2xl bg-emerald-50/85 dark:bg-emerald-950/40 border-l-4 border-emerald-500 border border-emerald-200 dark:border-emerald-800/70 space-y-2">
          <div className="text-sm font-black text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
            <BookOpen className="w-4 h-4" /> Lời giải chi tiết
          </div>
          <MathContent content={q.explanation} className="tbs-explain-text" />
        </div>
      )}
    </div>
  );
};
