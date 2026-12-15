import React, { useMemo, useState } from 'react';
import {
  Database,
  Search,
  ShoppingCart,
  RefreshCw,
  Plus,
  Check,
  Trash2,
  ArrowRight,
  BarChart3,
} from 'lucide-react';
import { MathContent } from '@/components/MathContent';
import { TBSDAL } from '@core/firebase-dal';
import { removeVietnameseTones } from '@core/math-id-bridge';
import { useWorkspaceStore } from '@/stores/workspace-store';
import type { CognitiveLevel, TBSQuestion } from '@core/types';

const LEVELS: CognitiveLevel[] = ['Nhận biết', 'Thông hiểu', 'Vận dụng', 'Vận dụng cao'];

interface LaTeXBankBrowserTabProps {
  cart: TBSQuestion[];
  onToggleCart: (q: TBSQuestion) => void;
  onClearCart: () => void;
  onSendCartToEditor: (mode: 'replace' | 'append') => void;
}

export const LaTeXBankBrowserTab: React.FC<LaTeXBankBrowserTabProps> = ({
  cart,
  onToggleCart,
  onClearCart,
  onSendCartToEditor,
}) => {
  const { bankQuestions, addBankQuestions, toast } = useWorkspaceStore();

  const [query, setQuery] = useState('');
  const [gradeFilter, setGradeFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [levelFilter, setLevelFilter] = useState('ALL');
  const [visibleLimit, setVisibleLimit] = useState(20);
  const [syncing, setSyncing] = useState(false);

  const cartIds = useMemo(() => new Set(cart.map((q) => q.id)), [cart]);

  const filtered = useMemo(() => {
    const qNorm = removeVietnameseTones(query);
    return bankQuestions.filter((item) => {
      if (gradeFilter !== 'ALL' && String(item.grade) !== gradeFilter) return false;
      if (typeFilter !== 'ALL' && item.type !== typeFilter) return false;
      if (levelFilter !== 'ALL' && item.level !== levelFilter) return false;
      if (qNorm) {
        const hay = removeVietnameseTones(
          `${item.text} ${item.nationalId || ''} ${item.legacyLatexId || ''} ${item.chapter || ''} ${item.lesson || ''} ${item.topic || ''}`
        );
        if (!hay.includes(qNorm)) return false;
      }
      return true;
    });
  }, [bankQuestions, query, gradeFilter, typeFilter, levelFilter]);

  const stats = useMemo(() => {
    const byType = { MC: 0, TF: 0, SA: 0, LA: 0 };
    const byLevel: Record<string, number> = { 'Nhận biết': 0, 'Thông hiểu': 0, 'Vận dụng': 0, 'Vận dụng cao': 0 };
    filtered.forEach((q) => {
      if (q.type in byType) byType[q.type as keyof typeof byType]++;
      if (q.level in byLevel) byLevel[q.level]++;
    });
    return { byType, byLevel };
  }, [filtered]);

  const handleSyncCloud = async () => {
    setSyncing(true);
    try {
      const cloudQs = await TBSDAL.listBankQuestions();
      if (cloudQs.length > 0) {
        addBankQuestions(cloudQs);
        toast(`☁️ Đã đồng bộ ${cloudQs.length} câu hỏi từ Firestore QuestionBank!`, 'success');
      } else {
        toast('Ngân hàng Cloud hiện chưa có thêm câu hỏi mới.', 'info');
      }
    } catch {
      toast('Không đồng bộ được Cloud — đang hiển thị Ngân hàng Hợp nhất cục bộ.', 'warning');
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Stats + Cart Action Bar */}
      <div className="tbs-glass rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-black text-indigo-700 dark:text-indigo-300">
            <Database className="w-4 h-4" /> Ngân hàng Hợp nhất ({bankQuestions.length} câu)
          </span>
          <span className="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200 font-bold">
            TN: {stats.byType.MC}
          </span>
          <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-200 font-bold">
            Đ/S: {stats.byType.TF}
          </span>
          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200 font-bold">
            TLN: {stats.byType.SA}
          </span>
          <span className="hidden md:inline-flex items-center gap-1 text-[11px] text-slate-500 font-semibold ml-1">
            <BarChart3 className="w-3.5 h-3.5" /> NB {stats.byLevel['Nhận biết']} • TH {stats.byLevel['Thông hiểu']} • VD{' '}
            {stats.byLevel['Vận dụng']} • VDC {stats.byLevel['Vận dụng cao']}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            disabled={syncing}
            onClick={handleSyncCloud}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} /> Đồng bộ Cloud
          </button>

          {cart.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 px-3 py-1 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800">
              <ShoppingCart className="w-3.5 h-3.5 text-indigo-600" />
              <strong className="text-indigo-800 dark:text-indigo-200">Giỏ đề: {cart.length} câu</strong>
              <button
                type="button"
                onClick={() => onSendCartToEditor('append')}
                className="px-2 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-[11px]"
              >
                + Chèn vào Editor
              </button>
              <button
                type="button"
                onClick={() => onSendCartToEditor('replace')}
                className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-[11px]"
              >
                Tạo đề mới <ArrowRight className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={onClearCart}
                className="p-1 text-rose-600 hover:bg-rose-100 rounded"
                title="Xóa giỏ đề"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Multi-Facet Filters */}
      <div className="tbs-glass rounded-2xl p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm theo mã ID ([2D1N1-1]), chương, bài học, nội dung câu..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold outline-none focus:border-indigo-500"
          />
        </div>
        <select
          value={gradeFilter}
          onChange={(e) => setGradeFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
        >
          <option value="ALL">Mọi khối (6–12)</option>
          {['12', '11', '10', '9', '8', '7', '6'].map((g) => (
            <option key={g} value={g}>Toán Lớp {g}</option>
          ))}
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
        >
          <option value="ALL">Mọi dạng câu</option>
          <option value="MC">Trắc nghiệm (P.I)</option>
          <option value="TF">Đúng / Sai (P.II)</option>
          <option value="SA">Trả lời ngắn (P.III)</option>
          <option value="LA">Tự luận (P.IV)</option>
        </select>
        <select
          value={levelFilter}
          onChange={(e) => setLevelFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
        >
          <option value="ALL">Mọi mức độ</option>
          {LEVELS.map((lv) => (
            <option key={lv} value={lv}>{lv}</option>
          ))}
        </select>
      </div>

      {/* Question Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[60vh] overflow-y-auto pr-1">
        {filtered.length === 0 ? (
          <div className="md:col-span-2 py-12 text-center text-xs text-slate-400 tbs-glass rounded-2xl">
            Không có câu hỏi nào khớp bộ lọc hiện tại.
          </div>
        ) : (
          filtered.slice(0, visibleLimit).map((q) => {
            const inCart = cartIds.has(q.id);
            return (
              <div
                key={q.id}
                className={`p-4 rounded-2xl border-2 transition flex flex-col justify-between gap-2.5 text-xs ${
                  inCart
                    ? 'border-indigo-500 bg-indigo-50/60 dark:bg-indigo-950/40 shadow-sm'
                    : 'border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/70'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-md font-extrabold bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200">
                      {q.type}
                    </span>
                    <span className="px-2 py-0.5 rounded-md font-bold bg-slate-100 dark:bg-slate-800">Lớp {q.grade}</span>
                    <span className="px-2 py-0.5 rounded-md font-bold bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                      {q.level}
                    </span>
                    {q.nationalId && (
                      <span className="font-mono text-[11px] font-bold text-teal-700 dark:text-teal-300">{q.nationalId}</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleCart(q)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl font-extrabold transition shrink-0 ${
                      inCart
                        ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                        : 'bg-indigo-600 text-white hover:bg-indigo-700'
                    }`}
                  >
                    {inCart ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                    {inCart ? 'Đã chọn' : 'Chọn vào giỏ'}
                  </button>
                </div>

                <div className="text-slate-800 dark:text-slate-100 line-clamp-3">
                  <MathContent content={q.text} />
                </div>

                {q.type === 'MC' && q.options && q.options.length > 0 && (
                  <div className="grid grid-cols-2 gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                    {q.options.slice(0, 4).map((o, oi) => (
                      <div key={oi} className="truncate px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800">
                        <strong className="text-indigo-600 mr-1">{['A', 'B', 'C', 'D'][oi]}.</strong>
                        <MathContent content={o} inline />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
        {filtered.length > visibleLimit && (
          <div className="md:col-span-2 text-center pt-2">
            <button
              type="button"
              onClick={() => setVisibleLimit((n) => n + 20)}
              className="px-4 py-2 rounded-xl text-xs font-extrabold border border-indigo-300 dark:border-indigo-700 bg-indigo-50/80 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-200 hover:bg-indigo-100"
            >
              Xem thêm câu hỏi ({visibleLimit}/{filtered.length})
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
