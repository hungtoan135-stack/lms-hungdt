import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Play, RotateCcw, SlidersHorizontal, Eye, Grid3X3 } from 'lucide-react';
import { MathContent } from './MathContent';
import { drawInteractivePlot, drawInteractiveSolid, fmtVi, type PlotLabelOverlay } from '@math/interactive-fig';
import type { FigureStepItem, PlotConfig, SolidConfig } from '@math/types';
import { useThemeStore } from '@/stores/theme-store';

function formatOverlayTex(lbl: PlotLabelOverlay): string {
  const raw = String(lbl.text ?? '').trim();
  if (!raw) return '';
  if (raw.includes('$')) return raw;
  return lbl.isMath ? `$${raw}$` : raw;
}

function getStepTitle(s: FigureStepItem, idx: number): string {
  if (typeof s === 'string') return s;
  if (s && typeof s === 'object') return String(s.t || s.title || `Bước ${idx + 1}`);
  return `Bước ${idx + 1}`;
}

function getStepDesc(s: FigureStepItem | undefined): string {
  if (s && typeof s === 'object' && s.d) return String(s.d);
  return '';
}

interface InteractivePlotProps {
  config: PlotConfig;
  height?: number;
}

export const InteractivePlotView: React.FC<InteractivePlotProps> = ({ config, height = 320 }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const darkMode = useThemeStore((s) => s.displayMode === 'dark');

  const sliderInitVal = config.slider?.value ?? config.slider?.v0 ?? 0;
  const defaultGrid = config.grid !== undefined ? config.grid : !config.ticks;

  const [paramVal, setParamVal] = useState<number>(sliderInitVal);
  const [activeStep, setActiveStep] = useState<number>(config.steps?.length ? config.steps.length : 999);
  const [showGrid, setShowGrid] = useState<boolean>(defaultGrid);
  const [pointerX, setPointerX] = useState<number | null>(null);
  const [labels, setLabels] = useState<PlotLabelOverlay[]>([]);
  const [width, setWidth] = useState<number>(460);

  useEffect(() => {
    setParamVal(config.slider?.value ?? config.slider?.v0 ?? 0);
    setActiveStep(config.steps?.length ? config.steps.length : 999);
    setShowGrid(config.grid !== undefined ? config.grid : !config.ticks);
  }, [config]);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (w && w > 120) setWidth(Math.round(w));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const res = drawInteractivePlot(ctx, width, height, config, {
      dark: darkMode,
      paramValue: paramVal,
      activeStep,
      pointerX: config.trace !== false ? pointerX : null,
      showGrid,
    });
    setLabels(res.labels);
  }, [config, width, height, darkMode, paramVal, activeStep, pointerX, showGrid]);

  const handleStepPlay = () => {
    if (!config.steps?.length) return;
    setActiveStep(1);
    let cur = 1;
    const timer = window.setInterval(() => {
      cur++;
      if (cur > (config.steps?.length ?? 0)) {
        window.clearInterval(timer);
      } else {
        setActiveStep(cur);
      }
    }, 850);
  };

  const readoutLines = useMemo(() => {
    if (!config.readout) return [];
    if (typeof config.readout === 'string') return [config.readout];
    return config.readout
      .filter((r) => activeStep >= (r.step ?? 0) && activeStep <= (r.stepMax ?? Infinity))
      .map((r) => r.text || '')
      .filter(Boolean);
  }, [config.readout, activeStep]);

  return (
    <div className="tbs-fig-wrap max-w-lg mx-auto">
      <div className="flex items-center justify-between gap-2 mb-2 px-1">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
          <SlidersHorizontal className="w-3.5 h-3.5" />
          {config.title || 'Đồ thị 2D chuẩn SGK'}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowGrid((g) => !g)}
            className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md border transition ${
              showGrid
                ? 'bg-indigo-100 dark:bg-indigo-950 border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
            title="Bật / tắt lưới tọa độ"
          >
            <Grid3X3 className="w-3 h-3" /> Lưới
          </button>
          {config.trace !== false && (
            <span className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:inline">
              Di chuột dò tọa độ (x; y)
            </span>
          )}
        </div>
      </div>

      <div
        ref={boxRef}
        className="tbs-fig-canvas-box rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
        style={{ height }}
        onPointerMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          setPointerX(e.clientX - rect.left);
        }}
        onPointerLeave={() => setPointerX(null)}
      >
        <canvas ref={canvasRef} style={{ width: '100%', height: '100%', display: 'block' }} />
        <div className="tbs-fig-overlay">
          {labels.map((lbl, idx) => (
            <span
              key={idx}
              className="tbs-fig-lbl"
              style={{ left: `${lbl.x}px`, top: `${lbl.y}px`, color: lbl.color }}
            >
              <MathContent content={formatOverlayTex(lbl)} inline />
            </span>
          ))}
        </div>
      </div>

      {readoutLines.length > 0 && (
        <div className="mt-2 px-3 py-1.5 rounded-lg bg-sky-50/80 dark:bg-sky-950/35 border border-sky-200/70 dark:border-sky-800/60 text-xs text-slate-700 dark:text-slate-200 space-y-0.5">
          {readoutLines.map((line, i) => (
            <div key={i}>
              <MathContent content={line} inline />
            </div>
          ))}
        </div>
      )}

      {config.slider && (() => {
        const sl = config.slider;
        const rawLabel = (sl.label || sl.name || sl.lab || 'm').replace(/<[^>]+>/g, '');
        const resetVal = sl.value ?? sl.v0 ?? 0;
        const stepVal = sl.step ?? sl.st ?? 0.1;
        const valueBadge = sl.show
          ? sl.show.replace(/\{v\}/g, fmtVi(paramVal))
          : `${rawLabel} = ${fmtVi(paramVal)}`;
        return (
          <div className="mt-2.5 flex items-center gap-3 px-2.5 py-1.5 rounded-lg bg-slate-100/85 dark:bg-slate-800/75">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
              {sl.show ? (
                <>
                  {rawLabel}: <strong className="text-indigo-600 dark:text-indigo-400 font-mono">{valueBadge}</strong>
                </>
              ) : (
                <>
                  {rawLabel} = <strong className="text-indigo-600 dark:text-indigo-400 font-mono">{fmtVi(paramVal)}</strong>
                </>
              )}
            </span>
            <input
              type="range"
              min={sl.min}
              max={sl.max}
              step={stepVal}
              value={paramVal}
              onChange={(e) => setParamVal(Number(e.target.value))}
              className="flex-1 accent-indigo-600 cursor-pointer"
            />
            <button
              type="button"
              onClick={() => setParamVal(resetVal)}
              className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
              title="Đặt lại tham số"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })()}

      {config.steps && config.steps.length > 0 && (
        <div className="mt-2 space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleStepPlay}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700"
            >
              <Play className="w-3 h-3" /> Dựng hình
            </button>
            {config.steps.map((s, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setActiveStep(idx + 1)}
                className={`px-2 py-1 rounded-md text-xs font-medium border transition ${
                  activeStep === idx + 1
                    ? 'bg-indigo-100 dark:bg-indigo-900/50 border-indigo-400 text-indigo-700 dark:text-indigo-200'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                }`}
              >
                B{idx + 1}: <MathContent content={getStepTitle(s, idx)} inline />
              </button>
            ))}
          </div>
          {getStepDesc(config.steps[activeStep - 1]) && (
            <div className="px-2.5 py-1.5 rounded-lg bg-indigo-50/75 dark:bg-indigo-950/40 text-xs text-slate-700 dark:text-slate-300">
              <strong className="text-indigo-700 dark:text-indigo-300">
                B{activeStep} (<MathContent content={getStepTitle(config.steps[activeStep - 1], activeStep - 1)} inline />):
              </strong>{' '}
              <MathContent content={getStepDesc(config.steps[activeStep - 1])} inline />
            </div>
          )}
        </div>
      )}
    </div>
  );
};

interface InteractiveSolidProps {
  config: SolidConfig;
  height?: number;
}

export const InteractiveSolidView: React.FC<InteractiveSolidProps> = ({ config, height = 310 }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const darkMode = useThemeStore((s) => s.displayMode === 'dark');

  const [yaw, setYaw] = useState<number>(config.yaw ?? 0.62);
  const [pitch, setPitch] = useState<number>(config.pitch ?? 0.34);
  const [activeStep, setActiveStep] = useState<number>(config.steps?.length ? config.steps.length : 999);
  const [width, setWidth] = useState<number>(440);
  const [labels, setLabels] = useState<PlotLabelOverlay[]>([]);
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 });

  useEffect(() => {
    setYaw(config.yaw ?? 0.62);
    setPitch(config.pitch ?? 0.34);
    setActiveStep(config.steps?.length ? config.steps.length : 999);
  }, [config]);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (w && w > 120) setWidth(Math.round(w));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const res = drawInteractiveSolid(ctx, width, height, config, { dark: darkMode, yaw, pitch, activeStep });
    setLabels(res.labels);
  }, [config, width, height, darkMode, yaw, pitch, activeStep]);

  const handleStepPlay = () => {
    if (!config.steps?.length) return;
    setActiveStep(1);
    let cur = 1;
    const timer = window.setInterval(() => {
      cur++;
      if (cur > (config.steps?.length ?? 0)) {
        window.clearInterval(timer);
      } else {
        setActiveStep(cur);
      }
    }, 900);
  };

  return (
    <div className="tbs-fig-wrap max-w-lg mx-auto">
      <div className="flex items-center justify-between gap-2 mb-2 px-1">
        <span className="text-xs font-extrabold uppercase tracking-wide text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
          <Eye className="w-3.5 h-3.5" />
          {config.title || 'Hình không gian 3D (Kéo để xoay)'}
        </span>
        <button
          type="button"
          onClick={() => {
            setYaw(config.yaw ?? 0.62);
            setPitch(config.pitch ?? 0.34);
          }}
          className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700"
        >
          <RotateCcw className="w-3 h-3" /> Góc chuẩn
        </button>
      </div>

      <div
        ref={boxRef}
        className="tbs-fig-canvas-box rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 cursor-grab active:cursor-grabbing"
        style={{ height }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          dragRef.current = { active: true, x: e.clientX, y: e.clientY };
        }}
        onPointerMove={(e) => {
          if (!dragRef.current.active) return;
          const dx = e.clientX - dragRef.current.x;
          const dy = e.clientY - dragRef.current.y;
          dragRef.current.x = e.clientX;
          dragRef.current.y = e.clientY;
          setYaw((v) => v + dx * 0.012);
          setPitch((v) => Math.max(-1.3, Math.min(1.3, v + dy * 0.01)));
        }}
        onPointerUp={() => {
          dragRef.current.active = false;
        }}
      >
        <canvas ref={canvasRef} style={{ width: '100%', height: '100%', display: 'block' }} />
        <div className="tbs-fig-overlay">
          {labels.map((lbl, idx) => (
            <span
              key={idx}
              className="tbs-fig-lbl"
              style={{ left: `${lbl.x}px`, top: `${lbl.y}px`, color: lbl.color }}
            >
              <MathContent content={formatOverlayTex(lbl)} inline />
            </span>
          ))}
        </div>
      </div>

      {config.steps && config.steps.length > 0 && (
        <div className="mt-2 space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleStepPlay}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700"
            >
              <Play className="w-3 h-3" /> Dựng hình 3D
            </button>
            {config.steps.map((s, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setActiveStep(idx + 1)}
                className={`px-2 py-1 rounded-md text-xs font-medium border transition ${
                  activeStep === idx + 1
                    ? 'bg-emerald-100 dark:bg-emerald-900/50 border-emerald-400 text-emerald-800 dark:text-emerald-200'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                }`}
              >
                B{idx + 1}: <MathContent content={getStepTitle(s, idx)} inline />
              </button>
            ))}
          </div>
          {getStepDesc(config.steps[activeStep - 1]) && (
            <div className="px-2.5 py-1.5 rounded-lg bg-emerald-50/75 dark:bg-emerald-950/40 text-xs text-slate-700 dark:text-slate-300">
              <strong className="text-emerald-700 dark:text-emerald-300">
                B{activeStep} (<MathContent content={getStepTitle(config.steps[activeStep - 1], activeStep - 1)} inline />):
              </strong>{' '}
              <MathContent content={getStepDesc(config.steps[activeStep - 1])} inline />
            </div>
          )}
        </div>
      )}
    </div>
  );
};
