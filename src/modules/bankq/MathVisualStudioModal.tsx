import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Sparkles, Check, Calculator, Plus, Trash2 } from 'lucide-react';
import {
  BBT_PRESETS,
  OXY_GRAPH_PRESETS,
  PLANE_GEO_PRESETS,
  SOLID_PRESETS,
  autoDetectVisualFromText,
  generateLinearInequalitySVG,
  generateOxyGraphSVG,
  generatePlaneGeoSVG,
  generateProbStatSVG,
  syncBBTFromExpression,
  type LinearHalfPlane,
} from '@math/math-visual-svg';
import { compileBBTDataToSVG, sanitizeHtmlSafe } from '@math/math-renderer';
import { differentiateLatex } from '@math/cas-engine';
import { InteractivePlotView, InteractiveSolidView } from '@/components/InteractiveFigure';
import type { PlotConfig, SolidConfig } from '@math/types';

interface MathVisualStudioModalProps {
  questionText?: string;
  onInsertSvg: (svg: string) => void;
  onInsertPlot: (plot: PlotConfig) => void;
  onInsertSolid: (solid: SolidConfig) => void;
  onClose: () => void;
}

type StudioTab = 'oxy' | 'ineq' | 'bbt' | 'solid3d' | 'geo2d' | 'prob';
type ProbKind = 'bayes' | 'venn2' | 'venn3' | 'spinner' | 'boxplot';

const DEFAULT_HALF_PLANES: LinearHalfPlane[] = [
  { a: -1, b: 0, c: 0, label: 'x ≥ 0' },
  { a: 0, b: -1, c: 0, label: 'y ≥ 0' },
  { a: 1, b: 1, c: 5, label: 'x + y ≤ 5' },
  { a: 2, b: 1, c: 8, label: '2x + y ≤ 8' },
];

export const MathVisualStudioModal: React.FC<MathVisualStudioModalProps> = ({
  questionText = '',
  onInsertSvg,
  onInsertPlot,
  onInsertSolid,
  onClose,
}) => {
  const [tab, setTab] = useState<StudioTab>('oxy');
  const [expr, setExpr] = useState('x^3 - 3*x');
  const [xmin, setXmin] = useState(-4);
  const [xmax, setXmax] = useState(4);
  const [ymin, setYmin] = useState(-4);
  const [ymax, setYmax] = useState(4);
  const [withSlider, setWithSlider] = useState(true);
  const [bbtIdx, setBbtIdx] = useState(0);
  const [customBbtSvg, setCustomBbtSvg] = useState<string | null>(null);
  const [solidIdx, setSolidIdx] = useState(0);
  const [geoShape, setGeoShape] = useState<string>('right-triangle');
  const [probKind, setProbKind] = useState<ProbKind>('bayes');
  const [probParams, setProbParams] = useState<Record<string, string>>({
    pA: '0,4',
    pAc: '0,6',
    pBA: '0,8',
    pBcA: '0,2',
    pBAc: '0,3',
    pBcAc: '0,7',
    sectors: '6',
    min: '2',
    q1: '4',
    med: '6',
    q3: '8',
    max: '10',
  });

  // Sutherland-Hodgman Linear Inequalities state
  const [halfPlanes, setHalfPlanes] = useState<LinearHalfPlane[]>(DEFAULT_HALF_PLANES);
  const [ineqBounds, setIneqBounds] = useState({ xmin: -1, xmax: 7, ymin: -1, ymax: 7 });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const oxySvg = useMemo(
    () => generateOxyGraphSVG({ expr, xmin, xmax, ymin, ymax, label: `y = ${expr}` }),
    [expr, xmin, xmax, ymin, ymax]
  );
  const ineqResult = useMemo(
    () => generateLinearInequalitySVG(halfPlanes, ineqBounds),
    [halfPlanes, ineqBounds]
  );
  const bbtSvg = useMemo(
    () => customBbtSvg || compileBBTDataToSVG(BBT_PRESETS[bbtIdx].data),
    [bbtIdx, customBbtSvg]
  );
  const geoSvg = useMemo(() => generatePlaneGeoSVG(geoShape), [geoShape]);
  const probSvg = useMemo(() => generateProbStatSVG(probKind, probParams), [probKind, probParams]);
  const casDeriv = useMemo(() => differentiateLatex(expr.replace(/\*/g, '')), [expr]);

  const interactivePlotCfg: PlotConfig = useMemo(
    () => ({
      title: `Đồ thị y = ${expr}`,
      xmin,
      xmax,
      ymin,
      ymax,
      fns: withSlider
        ? [
            { expr, color: 'B', label: `y = ${expr}` },
            { expr: 'm', color: 'R', dashed: true, label: 'y = m' },
          ]
        : [{ expr, color: 'B', label: `y = ${expr}` }],
      slider: withSlider
        ? { name: 'm', label: 'Tham số m', min: ymin + 1, max: ymax - 1, step: 0.25, value: 0 }
        : undefined,
      trace: true,
    }),
    [expr, xmin, xmax, ymin, ymax, withSlider]
  );

  const handleAutoDraw = () => {
    const res = autoDetectVisualFromText(questionText);
    if (res.kind === 'plot' && res.plot) {
      onInsertPlot(res.plot);
      onClose();
    } else if (res.kind === 'solid' && res.solid) {
      onInsertSolid(res.solid);
      onClose();
    } else if (res.svg) {
      onInsertSvg(res.svg);
      onClose();
    }
  };

  const updateHalfPlane = (idx: number, patch: Partial<LinearHalfPlane>) => {
    setHalfPlanes((prev) =>
      prev.map((hp, i) => {
        if (i !== idx) return hp;
        const next = { ...hp, ...patch };
        if (patch.label === undefined) {
          next.label = `${next.a}x + ${next.b}y ${next.strict ? '<' : '≤'} ${next.c}`;
        }
        return next;
      })
    );
  };

  return createPortal(
    <div className="fixed inset-0 z-[9999] bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
      <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-5xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-700">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="font-extrabold text-sm sm:text-base flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-indigo-600" /> Math Visual Studio v5 — Đồ Thị 2D/3D, Hệ BPT, BBT, 14 Khối 3D &amp; 10 Hình Phẳng
          </div>
          <div className="flex items-center gap-2">
            {questionText && (
              <button
                type="button"
                onClick={handleAutoDraw}
                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white"
              >
                ✨ Tự động vẽ từ đề bài
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-3 flex flex-wrap gap-1.5 border-b border-slate-100 dark:border-slate-800 pb-3">
          {(
            [
              ['oxy', '1. Đồ thị Oxy (2D)'],
              ['ineq', '2. Miền nghiệm Hệ BPT'],
              ['bbt', '3. Bảng biến thiên'],
              ['solid3d', `4. Không gian 3D (${SOLID_PRESETS.length})`],
              ['geo2d', `5. Hình phẳng (${PLANE_GEO_PRESETS.length})`],
              ['prob', '6. Xác suất & Thống kê (5)'],
            ] as Array<[StudioTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                tab === id ? 'tbs-btn-primary' : 'bg-slate-100 dark:bg-slate-800'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {tab === 'oxy' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-5 space-y-3 text-xs">
                <div>
                  <label className="font-bold block mb-1">Biểu thức hàm số y = f(x) (AST an toàn)</label>
                  <input
                    value={expr}
                    onChange={(e) => setExpr(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-transparent font-mono font-bold"
                  />
                </div>
                {casDeriv && (
                  <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-200 flex items-center gap-2">
                    <Calculator className="w-4 h-4 shrink-0" />
                    <span>
                      CAS đạo hàm tự động: <code>y&apos; = {casDeriv}</code>
                    </span>
                  </div>
                )}
                <div className="grid grid-cols-4 gap-2">
                  <label>
                    xmin
                    <input
                      type="number"
                      value={xmin}
                      onChange={(e) => setXmin(Number(e.target.value))}
                      className="w-full px-2 py-1 rounded border dark:border-slate-700 bg-transparent"
                    />
                  </label>
                  <label>
                    xmax
                    <input
                      type="number"
                      value={xmax}
                      onChange={(e) => setXmax(Number(e.target.value))}
                      className="w-full px-2 py-1 rounded border dark:border-slate-700 bg-transparent"
                    />
                  </label>
                  <label>
                    ymin
                    <input
                      type="number"
                      value={ymin}
                      onChange={(e) => setYmin(Number(e.target.value))}
                      className="w-full px-2 py-1 rounded border dark:border-slate-700 bg-transparent"
                    />
                  </label>
                  <label>
                    ymax
                    <input
                      type="number"
                      value={ymax}
                      onChange={(e) => setYmax(Number(e.target.value))}
                      className="w-full px-2 py-1 rounded border dark:border-slate-700 bg-transparent"
                    />
                  </label>
                </div>
                <label className="flex items-center gap-2 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={withSlider}
                    onChange={(e) => setWithSlider(e.target.checked)}
                  />
                  Kèm thanh trượt đường thẳng tương giao y = m
                </label>
                <div>
                  <div className="font-bold mb-1">12 Mẫu hàm số phổ thông:</div>
                  <div className="grid grid-cols-2 gap-1.5 max-h-44 overflow-y-auto">
                    {OXY_GRAPH_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setExpr(p.expr);
                          setXmin(p.xmin);
                          setXmax(p.xmax);
                          setYmin(p.ymin);
                          setYmax(p.ymax);
                        }}
                        className="text-left px-2.5 py-1.5 rounded-lg border dark:border-slate-700 hover:border-indigo-500 truncate"
                      >
                        {p.name}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      onInsertPlot(interactivePlotCfg);
                      onClose();
                    }}
                    className="flex-1 py-2 px-3 rounded-xl font-bold tbs-btn-primary flex items-center justify-center gap-1"
                  >
                    <Check className="w-4 h-4" /> Chèn Đồ Thị 2D Tương Tác
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onInsertSvg(oxySvg);
                      onClose();
                    }}
                    className="py-2 px-3 rounded-xl font-bold bg-emerald-600 text-white"
                  >
                    Chèn SVG tĩnh
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const bbt = syncBBTFromExpression(expr, xmin, xmax);
                      setCustomBbtSvg(compileBBTDataToSVG(bbt));
                      setTab('bbt');
                    }}
                    className="w-full py-1.5 rounded-xl font-bold border border-indigo-400 text-indigo-600 dark:text-indigo-300"
                  >
                    Đồng bộ sang Bảng Biến Thiên (1 chạm) →
                  </button>
                </div>
              </div>
              <div className="lg:col-span-7">
                <InteractivePlotView config={interactivePlotCfg} height={330} />
              </div>
            </div>
          )}

          {tab === 'ineq' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
              <div className="lg:col-span-6 space-y-3">
                <div className="p-2.5 rounded-xl bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-200">
                  <b>Thuật toán Sutherland–Hodgman:</b> Cắt chính xác đa giác miền nghiệm của hệ bất phương trình bậc nhất hai ẩn <code>a·x + b·y ≤ c</code> (đổi dấu nếu dùng ≥).
                </div>
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {halfPlanes.map((hp, i) => (
                    <div key={i} className="grid grid-cols-12 gap-1.5 items-center p-2 rounded-xl border dark:border-slate-700">
                      <input
                        type="number"
                        step="0.5"
                        value={hp.a}
                        onChange={(e) => updateHalfPlane(i, { a: Number(e.target.value) })}
                        className="col-span-2 px-1.5 py-1 rounded border dark:border-slate-700 bg-transparent text-center font-mono"
                        title="Hệ số a của x"
                      />
                      <span className="col-span-1 text-center font-bold">x +</span>
                      <input
                        type="number"
                        step="0.5"
                        value={hp.b}
                        onChange={(e) => updateHalfPlane(i, { b: Number(e.target.value) })}
                        className="col-span-2 px-1.5 py-1 rounded border dark:border-slate-700 bg-transparent text-center font-mono"
                        title="Hệ số b của y"
                      />
                      <span className="col-span-1 text-center font-bold">y</span>
                      <button
                        type="button"
                        onClick={() => updateHalfPlane(i, { strict: !hp.strict })}
                        className="col-span-2 px-1.5 py-1 rounded bg-slate-100 dark:bg-slate-800 font-bold"
                        title="Chuyển nét liền (≤) / nét đứt (<)"
                      >
                        {hp.strict ? '< (đứt)' : '≤ (liền)'}
                      </button>
                      <input
                        type="number"
                        step="0.5"
                        value={hp.c}
                        onChange={(e) => updateHalfPlane(i, { c: Number(e.target.value) })}
                        className="col-span-3 px-1.5 py-1 rounded border dark:border-slate-700 bg-transparent text-center font-mono"
                        title="Vế phải c"
                      />
                      <button
                        type="button"
                        onClick={() => setHalfPlanes((prev) => prev.filter((_, idx) => idx !== i))}
                        className="col-span-1 p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded"
                        title="Xóa BPT"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setHalfPlanes((prev) => [...prev, { a: 1, b: 2, c: 6, label: 'x + 2y ≤ 6' }])
                    }
                    className="px-3 py-1.5 rounded-xl border border-indigo-400 text-indigo-600 dark:text-indigo-300 font-bold flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Thêm bất phương trình
                  </button>
                  <button
                    type="button"
                    onClick={() => setHalfPlanes(DEFAULT_HALF_PLANES)}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold"
                  >
                    Mẫu Quy hoạch tuyến tính 10
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {(['xmin', 'xmax', 'ymin', 'ymax'] as const).map((k) => (
                    <label key={k}>
                      {k}
                      <input
                        type="number"
                        value={ineqBounds[k]}
                        onChange={(e) =>
                          setIneqBounds((prev) => ({ ...prev, [k]: Number(e.target.value) }))
                        }
                        className="w-full px-2 py-1 rounded border dark:border-slate-700 bg-transparent"
                      />
                    </label>
                  ))}
                </div>
                <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200">
                  <b>Đỉnh đa giác miền nghiệm ({ineqResult.vertices.length}):</b>{' '}
                  {ineqResult.vertices.length === 0
                    ? 'Miền nghiệm rỗng (∅)'
                    : ineqResult.vertices
                        .map((v) => `(${Number(v.x.toFixed(2))}; ${Number(v.y.toFixed(2))})`)
                        .join(' , ')}
                </div>
              </div>
              <div className="lg:col-span-6 flex flex-col items-center gap-3">
                <div
                  className="w-full flex justify-center p-2 rounded-2xl border dark:border-slate-700 bg-white dark:bg-slate-950"
                  dangerouslySetInnerHTML={{ __html: sanitizeHtmlSafe(ineqResult.svg) }}
                />
                <button
                  type="button"
                  onClick={() => {
                    onInsertSvg(ineqResult.svg);
                    onClose();
                  }}
                  className="px-5 py-2.5 rounded-xl font-bold tbs-btn-primary"
                >
                  Chèn SVG Miền Nghiệm vào câu hỏi
                </button>
              </div>
            </div>
          )}

          {tab === 'bbt' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {BBT_PRESETS.map((p, idx) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setCustomBbtSvg(null);
                      setBbtIdx(idx);
                    }}
                    className={`p-2 rounded-xl text-xs font-bold border text-left ${
                      !customBbtSvg && bbtIdx === idx
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                        : 'dark:border-slate-700'
                    }`}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
              <div
                className="p-4 rounded-2xl border dark:border-slate-700 bg-white dark:bg-slate-950 flex justify-center overflow-x-auto"
                dangerouslySetInnerHTML={{ __html: sanitizeHtmlSafe(bbtSvg) }}
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    onInsertSvg(bbtSvg);
                    onClose();
                  }}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold tbs-btn-primary"
                >
                  Chèn Bảng Biến Thiên SVG vào câu hỏi
                </button>
              </div>
            </div>
          )}

          {tab === 'solid3d' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-5 flex flex-col gap-2">
                <div className="space-y-1.5 max-h-80 overflow-y-auto pr-1">
                  {SOLID_PRESETS.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSolidIdx(idx)}
                      className={`w-full p-2.5 rounded-xl text-xs font-bold border text-left ${
                        solidIdx === idx
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-200'
                          : 'dark:border-slate-700'
                      }`}
                    >
                      {s.name}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onInsertSolid(SOLID_PRESETS[solidIdx].config);
                    onClose();
                  }}
                  className="w-full py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white mt-2"
                >
                  Chèn Hình 3D Kéo-Xoay vào câu hỏi
                </button>
              </div>
              <div className="lg:col-span-7">
                <InteractiveSolidView config={SOLID_PRESETS[solidIdx].config} height={360} />
              </div>
            </div>
          )}

          {tab === 'geo2d' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                {PLANE_GEO_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setGeoShape(p.id)}
                    className={`px-2.5 py-2 rounded-xl text-xs font-bold border text-left ${
                      geoShape === p.id
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-200'
                        : 'dark:border-slate-700'
                    }`}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
              <div className="flex justify-center" dangerouslySetInnerHTML={{ __html: sanitizeHtmlSafe(geoSvg) }} />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    onInsertSvg(geoSvg);
                    onClose();
                  }}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold tbs-btn-primary"
                >
                  Chèn Hình Học Phẳng SVG
                </button>
              </div>
            </div>
          )}

          {tab === 'prob' && (
            <div className="space-y-4 text-xs">
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ['bayes', '1. Sơ đồ cây Bayes'],
                    ['venn2', '2. Biểu đồ Venn 2 tập'],
                    ['venn3', '3. Biểu đồ Venn 3 tập'],
                    ['spinner', '4. Vòng quay Xác suất'],
                    ['boxplot', '5. Biểu đồ Hộp (Tứ phân vị)'],
                  ] as Array<[ProbKind, string]>
                ).map(([id, lbl]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setProbKind(id)}
                    className={`px-3 py-1.5 rounded-xl font-bold border ${
                      probKind === id
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-200'
                        : 'dark:border-slate-700'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              {probKind === 'bayes' && (
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {(['pA', 'pAc', 'pBA', 'pBcA', 'pBAc', 'pBcAc'] as const).map((k) => (
                    <label key={k} className="font-semibold">
                      {k}
                      <input
                        value={probParams[k] || ''}
                        onChange={(e) => setProbParams((p) => ({ ...p, [k]: e.target.value }))}
                        className="w-full px-2 py-1 rounded border dark:border-slate-700 bg-transparent"
                      />
                    </label>
                  ))}
                </div>
              )}

              {probKind === 'spinner' && (
                <label className="inline-flex items-center gap-2 font-semibold">
                  Số ô bằng nhau:
                  <input
                    type="number"
                    min={3}
                    max={12}
                    value={probParams.sectors || '6'}
                    onChange={(e) => setProbParams((p) => ({ ...p, sectors: e.target.value }))}
                    className="w-20 px-2 py-1 rounded border dark:border-slate-700 bg-transparent"
                  />
                </label>
              )}

              {probKind === 'boxplot' && (
                <div className="grid grid-cols-5 gap-2">
                  {(['min', 'q1', 'med', 'q3', 'max'] as const).map((k) => (
                    <label key={k} className="font-semibold">
                      {k.toUpperCase()}
                      <input
                        value={probParams[k] || ''}
                        onChange={(e) => setProbParams((p) => ({ ...p, [k]: e.target.value }))}
                        className="w-full px-2 py-1 rounded border dark:border-slate-700 bg-transparent"
                      />
                    </label>
                  ))}
                </div>
              )}

              <div className="flex justify-center" dangerouslySetInnerHTML={{ __html: sanitizeHtmlSafe(probSvg) }} />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    onInsertSvg(probSvg);
                    onClose();
                  }}
                  className="px-5 py-2.5 rounded-xl font-bold tbs-btn-primary"
                >
                  Chèn Sơ Đồ Xác Suất / Thống Kê SVG
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
