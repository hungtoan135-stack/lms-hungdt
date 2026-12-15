import React, { useMemo, useState } from 'react';
import { Table2, Plus, Trash2, Sparkles, Gamepad2, FileCode2, GraduationCap, CheckCircle2, AlertTriangle } from 'lucide-react';
import { MATH_CURRICULUM_KNTT, removeVietnameseTones } from '@core/math-id-bridge';
import { useWorkspaceStore } from '@/stores/workspace-store';
import type { CognitiveLevel, QuestionType, TBSQuestion } from '@core/types';

interface MatrixSpecRow {
  id: string;
  chapter: string; // 'ALL' or chapter name
  type: 'MC' | 'TF' | 'SA';
  nb: number;
  th: number;
  vd: number;
  vdc: number;
}

interface LaTeXMatrixBuilderTabProps {
  onDrawResult: (questions: TBSQuestion[], target: 'latex' | 'studio' | 'games', grade: string) => void;
}

function shufflePick<T>(arr: T[], count: number): T[] {
  if (count <= 0) return [];
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}

export const LaTeXMatrixBuilderTab: React.FC<LaTeXMatrixBuilderTabProps> = ({ onDrawResult }) => {
  const { bankQuestions, toast } = useWorkspaceStore();

  const [grade, setGrade] = useState('12');
  const [rows, setRows] = useState<MatrixSpecRow[]>([
    { id: 'r1', chapter: 'ALL', type: 'MC', nb: 6, th: 4, vd: 2, vdc: 0 },
    { id: 'r2', chapter: 'ALL', type: 'TF', nb: 1, th: 2, vd: 1, vdc: 0 },
    { id: 'r3', chapter: 'ALL', type: 'SA', nb: 0, th: 2, vd: 3, vdc: 1 },
  ]);

  const chaptersForGrade = useMemo(() => {
    const g = MATH_CURRICULUM_KNTT[grade];
    return g?.chapters?.map((c) => c.name) || [];
  }, [grade]);

  const poolForGrade = useMemo(() => {
    if (grade === 'ALL') return bankQuestions;
    return bankQuestions.filter((q) => String(q.grade) === String(grade));
  }, [bankQuestions, grade]);

  const matchRowPool = (row: MatrixSpecRow, level?: CognitiveLevel): TBSQuestion[] => {
    const chapNorm = row.chapter !== 'ALL' ? removeVietnameseTones(row.chapter) : '';
    return poolForGrade.filter((q) => {
      if (q.type !== row.type) return false;
      if (level && q.level !== level) return false;
      if (chapNorm) {
        const hay = removeVietnameseTones(`${q.chapter || ''} ${q.topic || ''} ${q.lesson || ''} ${q.text}`);
        // Match first 2 significant words of chapter name for flexible matching
        const tokens = chapNorm.split(/\s+/).filter((w) => w.length > 2).slice(0, 3);
        if (tokens.length > 0 && !tokens.some((tok) => hay.includes(tok))) return false;
      }
      return true;
    });
  };

  const totals = useMemo(() => {
    let mc = 0, tf = 0, sa = 0, nb = 0, th = 0, vd = 0, vdc = 0;
    rows.forEach((r) => {
      const sum = r.nb + r.th + r.vd + r.vdc;
      if (r.type === 'MC') mc += sum;
      else if (r.type === 'TF') tf += sum;
      else sa += sum;
      nb += r.nb;
      th += r.th;
      vd += r.vd;
      vdc += r.vdc;
    });
    const points = mc * 0.25 + tf * 1.0 + sa * 0.5;
    return { mc, tf, sa, total: mc + tf + sa, nb, th, vd, vdc, points };
  }, [rows]);

  const applyPreset = (kind: 'gdpt' | 'midterm' | 'game') => {
    if (kind === 'gdpt') {
      setRows([
        { id: 'g1', chapter: 'ALL', type: 'MC', nb: 6, th: 4, vd: 2, vdc: 0 },
        { id: 'g2', chapter: 'ALL', type: 'TF', nb: 1, th: 2, vd: 1, vdc: 0 },
        { id: 'g3', chapter: 'ALL', type: 'SA', nb: 0, th: 2, vd: 3, vdc: 1 },
      ]);
      toast('Đã áp dụng Ma trận chuẩn THPT GDPT 2018 (12 TN • 4 Đ/S • 6 TLN = 10,00đ)!', 'info');
    } else if (kind === 'midterm') {
      setRows([
        { id: 'm1', chapter: 'ALL', type: 'MC', nb: 6, th: 4, vd: 2, vdc: 0 },
        { id: 'm2', chapter: 'ALL', type: 'TF', nb: 1, th: 1, vd: 1, vdc: 0 },
        { id: 'm3', chapter: 'ALL', type: 'SA', nb: 0, th: 2, vd: 2, vdc: 0 },
      ]);
      toast('Đã áp dụng Ma trận Kiểm tra 45 phút (12 TN • 3 Đ/S • 4 TLN)!', 'info');
    } else {
      setRows([
        { id: 'k1', chapter: 'ALL', type: 'MC', nb: 5, th: 5, vd: 2, vdc: 0 },
        { id: 'k2', chapter: 'ALL', type: 'SA', nb: 0, th: 2, vd: 1, vdc: 0 },
      ]);
      toast('Đã áp dụng Ma trận Đấu Trí KhoGame (12 TN tốc độ + 3 TLN CAS)!', 'info');
    }
  };

  const executeDraw = (target: 'latex' | 'studio' | 'games') => {
    const usedIds = new Set<string>();
    const picked: TBSQuestion[] = [];

    const drawFrom = (candidates: TBSQuestion[], need: number) => {
      const avail = candidates.filter((q) => !usedIds.has(q.id));
      const chosen = shufflePick(avail, need);
      chosen.forEach((q) => {
        usedIds.add(q.id);
        picked.push({ ...q, id: `${q.id}_M${Date.now()}_${picked.length}` });
      });
      return chosen.length;
    };

    rows.forEach((row) => {
      const levelTargets: Array<[CognitiveLevel, number]> = [
        ['Nhận biết', row.nb],
        ['Thông hiểu', row.th],
        ['Vận dụng', row.vd],
        ['Vận dụng cao', row.vdc],
      ];
      let deficit = 0;
      levelTargets.forEach(([lvl, count]) => {
        if (count <= 0) return;
        const got = drawFrom(matchRowPool(row, lvl), count);
        deficit += count - got;
      });
      // Fallback to same type & chapter (any level), then same type across grade, then global bank of same type
      if (deficit > 0) deficit -= drawFrom(matchRowPool(row), deficit);
      if (deficit > 0) deficit -= drawFrom(poolForGrade.filter((q) => q.type === row.type), deficit);
      if (deficit > 0) drawFrom(bankQuestions.filter((q) => q.type === row.type), deficit);
    });

    if (picked.length === 0) {
      toast('Ngân hàng chưa có câu hỏi phù hợp để rút theo ma trận này!', 'warning');
      return;
    }
    onDrawResult(picked, target, grade === 'ALL' ? '12' : grade);
  };

  return (
    <div className="space-y-4">
      {/* Controls & Presets */}
      <div className="tbs-glass rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-black text-indigo-700 dark:text-indigo-300 inline-flex items-center gap-1.5">
            <Table2 className="w-4 h-4" /> Ma Trận Đặc Tả BGD / CV 7991
          </span>
          <select
            value={grade}
            onChange={(e) => setGrade(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-extrabold"
          >
            <option value="ALL">Mọi khối (6–12)</option>
            {['12', '11', '10', '9', '8', '7', '6'].map((g) => (
              <option key={g} value={g}>Toán Lớp {g}</option>
            ))}
          </select>
          <span className="text-slate-500 font-semibold">Kho khối chọn: <strong>{poolForGrade.length}</strong> câu</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => applyPreset('gdpt')}
            className="px-2.5 py-1.5 rounded-xl bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200 font-extrabold hover:bg-indigo-200"
          >
            Mẫu GDPT 2018 (10đ)
          </button>
          <button
            type="button"
            onClick={() => applyPreset('midterm')}
            className="px-2.5 py-1.5 rounded-xl bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200 font-bold hover:bg-sky-200"
          >
            Mẫu 45 phút
          </button>
          <button
            type="button"
            onClick={() => applyPreset('game')}
            className="px-2.5 py-1.5 rounded-xl bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200 font-extrabold hover:bg-emerald-200"
          >
            🎮 Mẫu KhoGame (15 câu)
          </button>
          <button
            type="button"
            onClick={() =>
              setRows((prev) => [
                ...prev,
                { id: `row_${Date.now()}`, chapter: chaptersForGrade[0] || 'ALL', type: 'MC', nb: 2, th: 2, vd: 1, vdc: 0 },
              ])
            }
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl tbs-btn-primary font-extrabold"
          >
            <Plus className="w-3.5 h-3.5" /> Thêm dòng Chương
          </button>
        </div>
      </div>

      {/* Interactive Matrix Table */}
      <div className="tbs-glass rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-slate-100/95 dark:bg-slate-800/90 text-slate-700 dark:text-slate-200">
              <tr>
                <th className="py-3 px-3">Chương / Chủ đề KNTT</th>
                <th className="py-3 px-2.5">Phần thi</th>
                <th className="py-3 px-2 text-center">NB</th>
                <th className="py-3 px-2 text-center">TH</th>
                <th className="py-3 px-2 text-center">VD</th>
                <th className="py-3 px-2 text-center">VDC</th>
                <th className="py-3 px-3 text-center">Tổng / Tồn kho</th>
                <th className="py-3 px-2 text-right">Xóa</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const need = row.nb + row.th + row.vd + row.vdc;
                const avail = matchRowPool(row).length;
                const enough = avail >= need;
                const patchRow = (patch: Partial<MatrixSpecRow>) =>
                  setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, ...patch } : r)));

                return (
                  <tr key={row.id} className="border-t border-slate-100 dark:border-slate-800">
                    <td className="py-2.5 px-3">
                      <select
                        value={row.chapter}
                        onChange={(e) => patchRow({ chapter: e.target.value })}
                        className="w-full min-w-[200px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
                      >
                        <option value="ALL">Tất cả các chương (Khối {grade})</option>
                        {chaptersForGrade.map((ch) => (
                          <option key={ch} value={ch}>{ch}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5 px-2.5">
                      <select
                        value={row.type}
                        onChange={(e) => patchRow({ type: e.target.value as 'MC' | 'TF' | 'SA' })}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-extrabold"
                      >
                        <option value="MC">P.I Trắc nghiệm (0.25đ)</option>
                        <option value="TF">P.II Đúng/Sai (1.0đ)</option>
                        <option value="SA">P.III TL ngắn (0.5đ)</option>
                      </select>
                    </td>
                    {(['nb', 'th', 'vd', 'vdc'] as const).map((k) => (
                      <td key={k} className="py-2.5 px-1.5 text-center">
                        <input
                          type="number"
                          min={0}
                          max={40}
                          value={row[k]}
                          onChange={(e) => patchRow({ [k]: Math.max(0, Number(e.target.value)) })}
                          className="w-14 px-1.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-center font-mono font-bold"
                        />
                      </td>
                    ))}
                    <td className="py-2.5 px-3 text-center">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-extrabold ${
                          enough
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
                            : 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200'
                        }`}
                        title={enough ? 'Đủ câu trong kho chương chọn' : 'Thiếu câu ở chương này — khi rút sẽ tự bổ sung từ ngân hàng cùng dạng'}
                      >
                        {enough ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                        {need} / {avail}
                      </span>
                    </td>
                    <td className="py-2.5 px-2 text-right">
                      <button
                        type="button"
                        onClick={() => setRows((prev) => prev.filter((r) => r.id !== row.id))}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="bg-indigo-50/75 dark:bg-indigo-950/40 font-black">
              <tr>
                <td colSpan={2} className="py-3 px-3 text-indigo-900 dark:text-indigo-200">
                  TỔNG CỘNG MA TRẬN ({totals.mc} P.I • {totals.tf} P.II • {totals.sa} P.III)
                </td>
                <td className="py-3 px-2 text-center">{totals.nb}</td>
                <td className="py-3 px-2 text-center">{totals.th}</td>
                <td className="py-3 px-2 text-center">{totals.vd}</td>
                <td className="py-3 px-2 text-center">{totals.vdc}</td>
                <td colSpan={2} className="py-3 px-3 text-center text-emerald-700 dark:text-emerald-300">
                  {totals.total} câu • {totals.points.toFixed(2)} điểm
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* 3 ONE-CLICK MATRIX EXECUTION TARGETS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => executeDraw('latex')}
          className="p-4 rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:brightness-110 text-white shadow-lg flex items-center justify-center gap-2 font-black text-xs sm:text-sm transition"
        >
          <FileCode2 className="w-5 h-5" /> Rút Đề → Xưởng LaTeX & Trộn Mã
        </button>
        <button
          type="button"
          onClick={() => executeDraw('studio')}
          className="p-4 rounded-2xl tbs-btn-gold flex items-center justify-center gap-2 font-black text-xs sm:text-sm"
        >
          <GraduationCap className="w-5 h-5" /> Rút Đề → Studio GV & Phòng Thi
        </button>
        <button
          type="button"
          onClick={() => executeDraw('games')}
          className="p-4 rounded-2xl tbs-btn-emerald flex items-center justify-center gap-2 font-black text-xs sm:text-sm"
        >
          <Gamepad2 className="w-5 h-5" /> Rút Đề → Chơi Ngay 14 Games
        </button>
      </div>
    </div>
  );
};
