/**
 * =========================================================================
 * INTERACTIVE 2D PLOT & 3D SOLID CANVAS ENGINE (TBSInteractiveFig v4 — Chuẩn SGK)
 * =========================================================================
 * 100% Safe AST evaluation via compileSafeExpr() — ZERO `new Function()`.
 * Full backward compatibility with V3 (`ux/uy`, `ticks`, `lines[].pts`, `pts`,
 * `labs`, `fills`, `bands`, `P`, `segs`) AND V4 declarative schemas.
 *
 * Key Textbook Standards (Chuẩn SGK Toán Việt Nam):
 *  - Preserves proportional `ux : uy` (or 1:1) aspect ratio — never squashes curves
 *  - TikZ-style stealth arrowheads on Ox, Oy, and 2D/3D vectors
 *  - Crisp dashed coordinate projections from extrema / key points to Ox & Oy
 *  - KaTeX-ready overlay labels (`x`, `y`, `O`, `CĐ(-1;2)`, `CT(1;-2)`, ticks)
 *  - HiDPI scaling, Dark Mode palette, pointer trace probe, step-by-step construction
 * =========================================================================
 */

import { compileSafeExpr, evalSafeNumber } from './expression-ast';
import type { ColorKey, PlotConfig, SolidConfig, SolidEdgeSpec, SolidVertexSpec } from './types';

export interface Palette {
  ink: string;
  grid: string;
  bg: string;
  B: string;
  R: string;
  G: string;
  O: string;
  P: string;
  X: string;
}

export function getFigurePalette(dark: boolean): Palette {
  return dark
    ? {
        ink: '#e2e8f0',
        grid: '#334155',
        bg: '#0f172a',
        B: '#60a5fa',
        R: '#f87171',
        G: '#4ade80',
        O: '#fb923c',
        P: '#c084fc',
        X: '#94a3b8',
      }
    : {
        ink: '#0f172a',
        grid: '#e2e8f0',
        bg: '#ffffff',
        B: '#1565C0',
        R: '#D32F2F',
        G: '#2E7D32',
        O: '#EF6C00',
        P: '#6A1B9A',
        X: '#64748B',
      };
}

function resolveColor(c: ColorKey | undefined, pal: Palette, fallback: string): string {
  if (!c) return fallback;
  if (c in pal) return pal[c as keyof Palette];
  return c;
}

function hexAlpha(hex: string, alpha: number): string {
  if (!hex.startsWith('#') || hex.length < 7) return `rgba(21,101,192,${alpha})`;
  const n = parseInt(hex.slice(1, 7), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

export function fmtVi(v: number, digits = 2): string {
  if (!Number.isFinite(v)) return '';
  const r = Number(v.toFixed(digits));
  return String(Object.is(r, -0) ? 0 : r).replace('.', ',');
}

export interface PlotLabelOverlay {
  x: number;
  y: number;
  text: string;
  color: string;
  isMath?: boolean;
  align?: 'center' | 'left' | 'right';
}

export interface PlotDrawResult {
  labels: PlotLabelOverlay[];
}

function stepAllowed(item: { step?: number; stepMax?: number }, activeStep: number): boolean {
  const minS = item.step ?? 0;
  const maxS = item.stepMax ?? Infinity;
  return activeStep >= minS && activeStep <= maxS;
}

/**
 * Draw TikZ-style stealth arrowhead at (x2, y2) pointing from (x1, y1).
 * Returns trimmed line endpoint so thick strokes don't poke past the arrow tip.
 */
function drawStealthArrow(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  lineWidth = 1.6
): [number, number] {
  const L = 9.5 * Math.max(1, lineWidth / 1.7);
  const a = Math.atan2(y2 - y1, x2 - x1);
  const c = Math.cos(a);
  const s = Math.sin(a);
  ctx.save();
  ctx.setLineDash([]);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - L * c + L * 0.4 * s, y2 - L * s - L * 0.4 * c);
  ctx.lineTo(x2 - L * 0.72 * c, y2 - L * 0.72 * s);
  ctx.lineTo(x2 - L * c - L * 0.4 * s, y2 - L * s + L * 0.4 * c);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  return [x2 - L * 0.72 * c, y2 - L * 0.72 * s];
}

function offsetByAngle(x: number, y: number, angDeg: number, dist = 16): [number, number] {
  const rad = (angDeg * Math.PI) / 180;
  return [x + Math.cos(rad) * dist, y - Math.sin(rad) * dist];
}

/**
 * Draw a textbook-standard interactive 2D plot onto a CanvasRenderingContext2D
 */
export function drawInteractivePlot(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cfg: PlotConfig,
  opts: {
    dark?: boolean;
    paramValue?: number;
    activeStep?: number;
    pointerX?: number | null;
    showGrid?: boolean;
  } = {}
): PlotDrawResult {
  const pal = getFigurePalette(Boolean(opts.dark));
  const xmin = cfg.xmin ?? -5;
  const xmax = cfg.xmax ?? 5;
  const ymin = cfg.ymin ?? -5;
  const ymax = cfg.ymax ?? 5;
  const maxStep = opts.activeStep ?? 999;

  // Textbook aspect ratio preservation (never squash horizontally!)
  const hasCustomScale = cfg.ux !== undefined || cfg.uy !== undefined;
  const ux = cfg.ux ?? 1;
  const uy = cfg.uy ?? (hasCustomScale ? ux : 1);
  const wcm = Math.max(0.5, (xmax - xmin) * ux);
  const hcm = Math.max(0.5, (ymax - ymin) * uy);

  const padL = 34;
  const padR = 34;
  const padT = 30;
  const padB = 30;
  const availW = Math.max(60, width - padL - padR);
  const availH = Math.max(60, height - padT - padB);

  const scaleK = Math.min(availW / wcm, availH / hcm);
  const plotW = wcm * scaleK;
  const plotH = hcm * scaleK;
  const left = (width - plotW) / 2;
  const top = (height - plotH) / 2;
  const right = left + plotW;
  const bottom = top + plotH;

  const paramName = cfg.slider?.name || 'm';
  const paramVal = opts.paramValue ?? cfg.slider?.value ?? cfg.slider?.v0 ?? 0;

  const toSx = (x: number) => left + ((x - xmin) / (xmax - xmin)) * plotW;
  const toSy = (y: number) => top + ((ymax - y) / (ymax - ymin)) * plotH;
  const toWx = (sx: number) => xmin + ((sx - left) / plotW) * (xmax - xmin);

  const evalCoord = (val: number | string | undefined, fallback = 0): number => {
    if (typeof val === 'number') return val;
    if (val === undefined || val === null) return fallback;
    const trimmed = String(val).trim();
    if (trimmed === 'v' || trimmed === paramName) return paramVal;
    const fn = compileSafeExpr(trimmed, ['v', paramName]);
    const res = fn(paramVal, paramVal);
    return Number.isFinite(res) ? res : evalSafeNumber(trimmed, fallback);
  };

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, width, height);

  const labels: PlotLabelOverlay[] = [];

  // Determine grid visibility: explicit prop > config > off when custom textbook ticks exist
  const gridVisible =
    opts.showGrid !== undefined
      ? opts.showGrid
      : cfg.grid !== undefined
        ? cfg.grid
        : !cfg.ticks;

  // 1. Subtle Textbook Grid
  if (gridVisible) {
    ctx.save();
    ctx.strokeStyle = pal.grid;
    ctx.lineWidth = 0.85;
    for (let x = Math.ceil(xmin); x <= Math.floor(xmax); x++) {
      const sx = toSx(x);
      ctx.beginPath();
      ctx.moveTo(sx, top);
      ctx.lineTo(sx, bottom);
      ctx.stroke();
    }
    for (let y = Math.ceil(ymin); y <= Math.floor(ymax); y++) {
      const sy = toSy(y);
      ctx.beginPath();
      ctx.moveTo(left, sy);
      ctx.lineTo(right, sy);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 2. Clipped Geometry Layer (fills, bands, polygons, areas, curves, clipped lines)
  ctx.save();
  ctx.beginPath();
  ctx.rect(left - 1, top - 1, plotW + 2, plotH + 2);
  ctx.clip();

  // V3 Fills
  (cfg.fills || []).forEach((fl) => {
    if (!stepAllowed(fl, maxStep) || !fl.pts?.length) return;
    const col = resolveColor(fl.col, pal, pal.B);
    ctx.beginPath();
    fl.pts.forEach((p, idx) => {
      const sx = toSx(evalCoord(p[0]));
      const sy = toSy(evalCoord(p[1]));
      if (idx === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    });
    ctx.closePath();
    ctx.fillStyle = hexAlpha(col, fl.op ?? 0.16);
    ctx.fill();
  });

  // V3 Vertical Bands
  (cfg.bands || []).forEach((bd) => {
    if (!stepAllowed(bd, maxStep)) return;
    const x1 = toSx(evalCoord(bd.a));
    const x2 = toSx(evalCoord(bd.b));
    const col = resolveColor(bd.col, pal, pal.B);
    ctx.fillStyle = hexAlpha(col, bd.op ?? 0.13);
    ctx.fillRect(Math.min(x1, x2), top, Math.abs(x2 - x1), plotH);
  });

  // V4 Polygons
  (cfg.polygons || []).forEach((poly) => {
    if (!stepAllowed(poly, maxStep) || !poly.pts?.length) return;
    const col = resolveColor(poly.color, pal, pal.B);
    ctx.beginPath();
    poly.pts.forEach(([px, py], idx) => {
      if (idx === 0) ctx.moveTo(toSx(px), toSy(py));
      else ctx.lineTo(toSx(px), toSy(py));
    });
    ctx.closePath();
    ctx.fillStyle = hexAlpha(col, poly.alpha ?? 0.2);
    ctx.fill();
    if (poly.stroke !== false) {
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  });

  // V4 Shaded Integral Areas
  (cfg.areas || []).forEach((area) => {
    if (!stepAllowed(area, maxStep)) return;
    const f1 = compileSafeExpr(area.fn1, ['x', 'v', paramName]);
    const f2 = area.fn2 ? compileSafeExpr(area.fn2, ['x', 'v', paramName]) : () => 0;
    const col = resolveColor(area.color, pal, pal.B);
    const steps = 140;
    const dx = (area.to - area.from) / steps;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const x = area.from + i * dx;
      const y = f1(x, paramVal, paramVal);
      if (i === 0) ctx.moveTo(toSx(x), toSy(y));
      else ctx.lineTo(toSx(x), toSy(y));
    }
    for (let i = steps; i >= 0; i--) {
      const x = area.from + i * dx;
      const y = f2(x, paramVal, paramVal);
      ctx.lineTo(toSx(x), toSy(y));
    }
    ctx.closePath();
    ctx.fillStyle = hexAlpha(col, area.alpha ?? 0.22);
    ctx.fill();
  });

  // Function Curves (V3 + V4 safe AST)
  const compiledFns = (cfg.fns || []).map((spec) => ({
    spec,
    fn: compileSafeExpr(spec.expr, ['x', 'v', paramName]),
    color: resolveColor(spec.color ?? spec.col, pal, pal.B),
  }));

  compiledFns.forEach(({ spec, fn, color }) => {
    if (!stepAllowed(spec, maxStep)) return;
    const d0 = spec.domain ? Math.max(xmin, spec.domain[0]) : spec.a !== undefined ? evalCoord(spec.a, xmin) : xmin;
    const d1 = spec.domain ? Math.min(xmax, spec.domain[1]) : spec.b !== undefined ? evalCoord(spec.b, xmax) : xmax;
    const samples = Math.max(320, Math.round(plotW * 1.8));
    const dx = (d1 - d0) / samples;

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = spec.width ?? spec.w ?? 2.3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (spec.dashed || spec.dash) ctx.setLineDash([6, 4]);

    let penDown = false;
    let prevY = NaN;
    ctx.beginPath();
    for (let i = 0; i <= samples; i++) {
      const x = d0 + i * dx;
      const y = fn(x, paramVal, paramVal);
      if (!Number.isFinite(y) || Math.abs(y) > (ymax - ymin) * 4) {
        penDown = false;
        prevY = NaN;
        continue;
      }
      if (penDown && Number.isFinite(prevY) && Math.abs(y - prevY) > (ymax - ymin) * 0.85) {
        penDown = false;
      }
      const sx = toSx(x);
      const sy = toSy(y);
      if (!penDown) {
        ctx.moveTo(sx, sy);
        penDown = true;
      } else {
        ctx.lineTo(sx, sy);
      }
      prevY = y;
    }
    ctx.stroke();
    ctx.restore();

    if (spec.label) {
      const lx = spec.labelAt ?? (d0 + d1) * 0.68;
      const ly = fn(lx, paramVal, paramVal);
      if (Number.isFinite(ly) && ly >= ymin && ly <= ymax) {
        labels.push({ x: toSx(lx) + 12, y: toSy(ly) - 12, text: spec.label, color, isMath: true });
      }
    }
  });

  // Helper to draw both V3 (`pts`) and V4 (`x1,y1,x2,y2`) lines
  const drawPlotLine = (ln: NonNullable<PlotConfig['lines']>[number]) => {
    const col = resolveColor(ln.color ?? ln.col, pal, pal.R);
    const isDash = Boolean(ln.dashed ?? ln.dash);
    const lw = ln.width ?? ln.w ?? (isDash ? 1.55 : 1.9);

    let pts: Array<[number, number]> = [];
    if (Array.isArray(ln.pts) && ln.pts.length >= 2) {
      pts = ln.pts.map((p) => [toSx(evalCoord(p[0])), toSy(evalCoord(p[1]))]);
    } else if (ln.x1 !== undefined && ln.y1 !== undefined && ln.x2 !== undefined && ln.y2 !== undefined) {
      pts = [
        [toSx(evalCoord(ln.x1)), toSy(evalCoord(ln.y1))],
        [toSx(evalCoord(ln.x2)), toSy(evalCoord(ln.y2))],
      ];
    }
    if (pts.length < 2) return;

    let drawPts = pts;
    if (ln.arrow) {
      const prev = pts[pts.length - 2];
      const end = pts[pts.length - 1];
      const trimmed = drawStealthArrow(ctx, prev[0], prev[1], end[0], end[1], col, lw);
      drawPts = [...pts.slice(0, -1), trimmed];
    }

    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.lineCap = isDash ? 'butt' : 'round';
    ctx.lineJoin = 'round';
    if (isDash) ctx.setLineDash([6, 4]);
    ctx.beginPath();
    drawPts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.stroke();
    ctx.restore();

    if (ln.label) {
      const a = pts[0];
      const b = pts[pts.length - 1];
      labels.push({
        x: (a[0] + b[0]) / 2 + 8,
        y: (a[1] + b[1]) / 2 - 12,
        text: ln.label,
        color: col,
        isMath: true,
      });
    }
  };

  // Clipped lines (default)
  (cfg.lines || []).forEach((ln) => {
    if (!stepAllowed(ln, maxStep) || ln.clip === false) return;
    drawPlotLine(ln);
  });

  ctx.restore(); // end plot clip

  // 3. Textbook Coordinate Axes (Ox, Oy, Origin O, Stealth Arrowheads & Ticks)
  if (cfg.axes !== false) {
    ctx.save();
    ctx.strokeStyle = pal.ink;
    ctx.fillStyle = pal.ink;
    ctx.lineWidth = 1.5;

    const ox = Math.max(left, Math.min(right, toSx(0)));
    const oy = Math.max(top, Math.min(bottom, toSy(0)));

    // X-axis
    if (ymin <= 0 && ymax >= 0) {
      const xStart = left - 6;
      const xTip = right + 14;
      const [xEnd] = drawStealthArrow(ctx, xStart, oy, xTip, oy, pal.ink, 1.5);
      ctx.beginPath();
      ctx.moveTo(xStart, oy);
      ctx.lineTo(xEnd, oy);
      ctx.stroke();
      labels.push({ x: xTip - 2, y: oy + 15, text: cfg.lx || 'x', color: pal.ink, isMath: true });
    }

    // Y-axis
    if (xmin <= 0 && xmax >= 0) {
      const yStart = bottom + 6;
      const yTip = top - 14;
      const [, yEnd] = drawStealthArrow(ctx, ox, yStart, ox, yTip, pal.ink, 1.5);
      ctx.beginPath();
      ctx.moveTo(ox, yStart);
      ctx.lineTo(ox, yEnd);
      ctx.stroke();
      labels.push({ x: ox - 14, y: yTip + 4, text: cfg.ly || 'y', color: pal.ink, isMath: true });
    }

    // Origin dot + italic O
    if (xmin <= 0 && xmax >= 0 && ymin <= 0 && ymax >= 0) {
      ctx.beginPath();
      ctx.arc(ox, oy, 2.4, 0, Math.PI * 2);
      ctx.fill();
      const [olx, oly] = offsetByAngle(ox, oy, cfg.oAng ?? -135, 13);
      labels.push({ x: olx, y: oly, text: 'O', color: pal.ink, isMath: true });
    }

    // Ticks: use explicit textbook cfg.ticks if supplied, else clean auto integer ticks
    ctx.lineWidth = 1.25;
    if (cfg.ticks) {
      (cfg.ticks.x || []).forEach((t) => {
        const tv = Array.isArray(t) ? t[0] : t;
        const lb = Array.isArray(t) ? t[1] : String(tv).replace('.', '{,}');
        const ang = Array.isArray(t) && t[2] !== undefined ? t[2] : -90;
        const sx = toSx(tv);
        ctx.beginPath();
        ctx.moveTo(sx, oy - 3.5);
        ctx.lineTo(sx, oy + 3.5);
        ctx.stroke();
        const [lx, ly] = offsetByAngle(sx, oy, ang, 14);
        labels.push({ x: lx, y: ly, text: lb, color: pal.ink, isMath: true });
      });
      (cfg.ticks.y || []).forEach((t) => {
        const tv = Array.isArray(t) ? t[0] : t;
        const lb = Array.isArray(t) ? t[1] : String(tv).replace('.', '{,}');
        const ang = Array.isArray(t) && t[2] !== undefined ? t[2] : 180;
        const sy = toSy(tv);
        ctx.beginPath();
        ctx.moveTo(ox - 3.5, sy);
        ctx.lineTo(ox + 3.5, sy);
        ctx.stroke();
        const [lx, ly] = offsetByAngle(ox, sy, ang, 14);
        labels.push({ x: lx, y: ly, text: lb, color: pal.ink, isMath: true });
      });
    } else {
      const xStep = Math.max(1, Math.ceil((xmax - xmin) / 8));
      for (let x = Math.ceil(xmin); x <= Math.floor(xmax); x += xStep) {
        if (x === 0) continue;
        const sx = toSx(x);
        ctx.beginPath();
        ctx.moveTo(sx, oy - 3);
        ctx.lineTo(sx, oy + 3);
        ctx.stroke();
        labels.push({ x: sx, y: oy + 14, text: String(x), color: pal.ink, isMath: true });
      }
      const yStep = Math.max(1, Math.ceil((ymax - ymin) / 8));
      for (let y = Math.ceil(ymin); y <= Math.floor(ymax); y += yStep) {
        if (y === 0) continue;
        const sy = toSy(y);
        ctx.beginPath();
        ctx.moveTo(ox - 3, sy);
        ctx.lineTo(ox + 3, sy);
        ctx.stroke();
        labels.push({ x: ox - 14, y: sy, text: String(y), color: pal.ink, isMath: true });
      }
    }
    ctx.restore();
  }

  // Unclipped lines
  (cfg.lines || []).forEach((ln) => {
    if (!stepAllowed(ln, maxStep) || ln.clip !== false) return;
    drawPlotLine(ln);
  });

  // 4. Key Points (both V4 `points` and V3 `pts`) + Textbook Dashed Projections
  const allPoints = [...(cfg.points || []), ...(cfg.pts || [])];
  allPoints.forEach((pt) => {
    if (!stepAllowed(pt, maxStep)) return;
    const wx = evalCoord(pt.x);
    const wy = evalCoord(pt.y);
    const sx = toSx(wx);
    const sy = toSy(wy);
    const col = resolveColor(pt.color ?? pt.col, pal, pal.R);

    // Textbook dashed projection lines to axes (explicit `project` or highlighted non-axis point)
    const shouldProject =
      pt.project === true || (pt.project !== false && Boolean(pt.hi) && Math.abs(wx) > 1e-6 && Math.abs(wy) > 1e-6);
    if (shouldProject) {
      ctx.save();
      ctx.strokeStyle = hexAlpha(pal.X, 0.72);
      ctx.lineWidth = 1.1;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx, toSy(0));
      ctx.moveTo(sx, sy);
      ctx.lineTo(toSx(0), sy);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.beginPath();
    ctx.arc(sx, sy, pt.hi ? 4.4 : 3.4, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();
    ctx.strokeStyle = pal.bg;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    const lblText = pt.label ?? pt.lab;
    if (lblText) {
      let lx = sx;
      let ly = sy;
      if (pt.ang !== undefined) {
        [lx, ly] = offsetByAngle(sx, sy, pt.ang, 18);
      } else {
        lx = sx + (pt.pos?.includes('l') ? -18 : 18);
        ly = sy + (pt.pos?.includes('b') ? 16 : -16);
      }
      labels.push({ x: lx, y: ly, text: lblText, color: col, isMath: true });
    }
  });

  // 5. Standalone V3 Labels (`labs`)
  (cfg.labs || []).forEach((lb) => {
    if (!stepAllowed(lb, maxStep) || !lb.tex) return;
    const sx = toSx(evalCoord(lb.x));
    const sy = toSy(evalCoord(lb.y));
    const [lx, ly] = offsetByAngle(sx, sy, lb.ang ?? 45, lb.gap ?? 14);
    labels.push({
      x: lx,
      y: ly,
      text: lb.tex,
      color: resolveColor(lb.col, pal, pal.ink),
      isMath: true,
    });
  });

  // 6. Interactive Pointer Trace Probe
  const traceSpec = typeof cfg.trace === 'object' && cfg.trace !== null ? cfg.trace : null;
  const traceEnabled = cfg.trace !== false;
  if (traceEnabled && opts.pointerX !== null && opts.pointerX !== undefined && (compiledFns.length > 0 || traceSpec?.expr)) {
    const px = Math.max(left, Math.min(right, opts.pointerX));
    const wx = toWx(px);
    const traceMin = traceSpec?.a ?? xmin;
    const traceMax = traceSpec?.b ?? xmax;
    const clampedX = Math.max(traceMin, Math.min(traceMax, wx));
    const traceFn = traceSpec?.expr
      ? compileSafeExpr(traceSpec.expr, ['x', 'v', paramName])
      : compiledFns[0].fn;
    const traceColor = compiledFns[0]?.color || pal.O;
    const wy = traceFn(clampedX, paramVal, paramVal);

    if (Number.isFinite(wy) && wy >= ymin && wy <= ymax) {
      const txPx = toSx(clampedX);
      const py = toSy(wy);
      ctx.save();
      ctx.strokeStyle = hexAlpha(pal.O, 0.72);
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.moveTo(txPx, toSy(0));
      ctx.lineTo(txPx, py);
      ctx.lineTo(toSx(0), py);
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(txPx, py, 5, 0, Math.PI * 2);
      ctx.fillStyle = traceColor;
      ctx.fill();
      ctx.strokeStyle = pal.bg;
      ctx.lineWidth = 2;
      ctx.stroke();

      const tag = `(${fmtVi(clampedX)}; ${fmtVi(wy)})`;
      ctx.font = '700 11.5px "Be Vietnam Pro", sans-serif';
      const tw = ctx.measureText(tag).width + 14;
      const bx = txPx + 10 + tw > width - 4 ? txPx - tw - 10 : txPx + 10;
      const by = Math.max(6, Math.min(height - 28, py - 28));
      ctx.fillStyle = pal.ink;
      ctx.beginPath();
      ctx.roundRect(bx, by, tw, 22, 6);
      ctx.fill();
      ctx.fillStyle = pal.bg;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tag, bx + tw / 2, by + 11);
      ctx.restore();
    }
  }

  return { labels };
}

/**
 * Draw an interactive rotatable 3D Solid with automatic backface hidden-edge dashing
 * Full compatibility with V3 (`P`, `faces` map, `segs`, `fills`, `labs`) & V4 schemas.
 */
export function drawInteractiveSolid(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cfg: SolidConfig,
  opts: {
    dark?: boolean;
    yaw?: number;
    pitch?: number;
    activeStep?: number;
  } = {}
): PlotDrawResult {
  const pal = getFigurePalette(Boolean(opts.dark));
  const yaw = opts.yaw ?? cfg.yaw ?? 0.62;
  const pitch = opts.pitch ?? cfg.pitch ?? 0.34;
  const maxStep = opts.activeStep ?? 999;

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, width, height);

  // Normalize vertices from V4 `verts` OR V3 `P`
  const rawVerts = cfg.verts ?? cfg.P ?? {};
  const vertList: SolidVertexSpec[] = Array.isArray(rawVerts)
    ? rawVerts
    : Object.entries(rawVerts).map(([id, [x, y, z]]) => ({ id, x, y, z, label: id }));

  if (vertList.length === 0) return { labels: [] };

  // Compute centroid & bounding radius
  let cx = 0, cy = 0, cz = 0;
  vertList.forEach((v) => {
    cx += v.x;
    cy += v.y;
    cz += v.z;
  });
  cx /= vertList.length;
  cy /= vertList.length;
  cz /= vertList.length;

  let maxR = 1;
  vertList.forEach((v) => {
    const r = Math.hypot(v.x - cx, v.y - cy, v.z - cz);
    if (r > maxR) maxR = r;
  });

  const scale = (Math.min(width, height) * 0.36) / maxR;
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);

  const projMap = new Map<
    string,
    { sx: number; sy: number; depth: number; rx: number; ry: number; rz: number; v: SolidVertexSpec }
  >();
  vertList.forEach((v) => {
    const x = v.x - cx;
    const y = v.y - cy;
    const z = v.z - cz;
    const x1 = x * cosY - y * sinY;
    const y1 = x * sinY + y * cosY;
    const z1 = z;

    const y2 = y1 * cosP - z1 * sinP;
    const z2 = y1 * sinP + z1 * cosP;

    projMap.set(v.id, {
      sx: width / 2 + x1 * scale,
      sy: height / 2 - z2 * scale,
      depth: y2,
      rx: x1,
      ry: y2,
      rz: z2,
      v,
    });
  });

  // Normalize faces (V4 array OR V3 object map `{ bot: ['A','B','C'], ... }`)
  const faceVisibleByName = new Map<string, boolean>();
  const visibleEdges = new Set<string>();
  const edgeKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

  const parsedFaces: Array<{ name?: string; verts: string[]; color?: ColorKey; alpha?: number; step?: number }> = [];
  if (Array.isArray(cfg.faces)) {
    cfg.faces.forEach((f) => {
      if (Array.isArray(f)) parsedFaces.push({ verts: f, alpha: 0.07, step: 0 });
      else parsedFaces.push(f);
    });
  } else if (cfg.faces && typeof cfg.faces === 'object') {
    Object.entries(cfg.faces).forEach(([name, verts]) => {
      if (Array.isArray(verts)) parsedFaces.push({ name, verts, alpha: 0.04, step: 0 });
    });
  }

  // Compute front-facing status & depth for each face
  const faceDrawList = parsedFaces
    .filter((f) => stepAllowed(f, maxStep) && f.verts.length >= 3)
    .map((f) => {
      const pts = f.verts.map((id) => projMap.get(id)).filter(Boolean) as Array<{
        sx: number;
        sy: number;
        depth: number;
        rx: number;
        ry: number;
        rz: number;
      }>;
      if (pts.length < 3) return null;
      // 3D outward normal dot camera vector (or 2D signed area + centroid test)
      const p0 = pts[0], p1 = pts[1], p2 = pts[2];
      const ux1 = p1.rx - p0.rx, uy1 = p1.ry - p0.ry, uz1 = p1.rz - p0.rz;
      const ux2 = p2.rx - p0.rx, uy2 = p2.ry - p0.ry, uz2 = p2.rz - p0.rz;
      let nx = uy1 * uz2 - uz1 * uy2;
      let ny = uz1 * ux2 - ux1 * uz2;
      let nz = ux1 * uy2 - uy1 * ux2;
      // Orient normal outward from solid centroid (0,0,0 in rotated space)
      const fcx = pts.reduce((s, p) => s + p.rx, 0) / pts.length;
      const fcy = pts.reduce((s, p) => s + p.ry, 0) / pts.length;
      const fcz = pts.reduce((s, p) => s + p.rz, 0) / pts.length;
      if (nx * fcx + ny * fcy + nz * fcz < 0) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
      // Camera looks along +Y (or -Y depth); viewer is at y = -infinity looking toward +y -> front if ny < 0
      const frontFacing = ny < 0.04;
      const avgDepth = pts.reduce((s, p) => s + p.depth, 0) / pts.length;
      if (f.name) faceVisibleByName.set(f.name, frontFacing);
      if (frontFacing) {
        for (let i = 0; i < f.verts.length; i++) {
          visibleEdges.add(edgeKey(f.verts[i], f.verts[(i + 1) % f.verts.length]));
        }
      }
      return { f, pts, frontFacing, avgDepth };
    })
    .filter(Boolean) as Array<{
    f: { name?: string; verts: string[]; color?: ColorKey; alpha?: number };
    pts: Array<{ sx: number; sy: number; depth: number }>;
    frontFacing: boolean;
    avgDepth: number;
  }>;

  faceDrawList.sort((a, b) => b.avgDepth - a.avgDepth);

  // Draw V3 explicit fills
  (cfg.fills || []).forEach((fl) => {
    if (!stepAllowed(fl, maxStep) || !fl.pts?.length) return;
    const pts = fl.pts.map((id) => projMap.get(id)).filter(Boolean) as Array<{ sx: number; sy: number }>;
    if (pts.length < 3) return;
    const col = resolveColor(fl.col, pal, pal.X);
    ctx.beginPath();
    pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy)));
    ctx.closePath();
    ctx.fillStyle = hexAlpha(col, fl.op ?? 0.14);
    ctx.fill();
  });

  // Draw subtle shaded faces (only if explicit color/alpha was given in V4 array mode)
  if (Array.isArray(cfg.faces)) {
    faceDrawList.forEach(({ f, pts, frontFacing }) => {
      const col = resolveColor(f.color, pal, pal.B);
      ctx.beginPath();
      pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy)));
      ctx.closePath();
      ctx.fillStyle = hexAlpha(col, frontFacing ? (f.alpha ?? 0.1) : (f.alpha ?? 0.04));
      ctx.fill();
    });
  }

  // Normalize edges from V4 `edges` + V3 `segs`
  const hasFaces = parsedFaces.length > 0;
  const edges: SolidEdgeSpec[] = [
    ...(cfg.edges || []).map((e) => (Array.isArray(e) ? { from: e[0], to: e[1] } : e)),
    ...(cfg.segs || []),
  ];

  edges.forEach((e) => {
    if (!stepAllowed(e, maxStep)) return;
    const fromId = e.from ?? e.a;
    const toId = e.to ?? e.b;
    if (!fromId || !toId) return;
    const p1 = projMap.get(fromId);
    const p2 = projMap.get(toId);
    if (!p1 || !p2) return;

    const key = edgeKey(fromId, toId);
    let autoHidden = false;
    if (hasFaces && !e.forceSolid) {
      if (Array.isArray(e.f) && e.f.length > 0) {
        autoHidden = !e.f.some((fn) => faceVisibleByName.get(fn) === true);
      } else {
        autoHidden = !visibleEdges.has(key);
      }
    }
    const isDashed = e.dashed ?? e.dash ?? (e.arrow ? false : autoHidden);
    const col = resolveColor(e.color ?? e.col, pal, pal.ink);
    const lw = e.width ?? e.w ?? (isDashed ? 1.25 : 1.85);

    let endX = p2.sx;
    let endY = p2.sy;
    if (e.arrow) {
      [endX, endY] = drawStealthArrow(ctx, p1.sx, p1.sy, p2.sx, p2.sy, col, lw);
    }

    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.lineCap = isDashed ? 'butt' : 'round';
    ctx.globalAlpha = isDashed ? 0.65 : 1;
    if (isDashed) ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(p1.sx, p1.sy);
    ctx.lineTo(endX, endY);
    ctx.stroke();
    ctx.restore();
  });

  // Draw vertex dots & labels (respecting V3 `labs` angles when provided)
  const labels: PlotLabelOverlay[] = [];
  const customLabMap = new Map<string, { t?: string; ang?: number; col?: ColorKey }>();
  (cfg.labs || []).forEach((lb) => customLabMap.set(lb.n, lb));

  projMap.forEach((p) => {
    const custom = customLabMap.get(p.v.id);
    const col = resolveColor(custom?.col ?? p.v.color, pal, pal.ink);
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, 3.1, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();

    let lx: number;
    let ly: number;
    if (custom?.ang !== undefined) {
      [lx, ly] = offsetByAngle(p.sx, p.sy, custom.ang, 15);
    } else {
      const dx = p.sx - width / 2;
      const dy = p.sy - height / 2;
      const d = Math.hypot(dx, dy) || 1;
      lx = p.sx + (dx / d) * 16;
      ly = p.sy + (dy / d) * 16;
    }

    labels.push({
      x: lx,
      y: ly,
      text: custom?.t ?? p.v.label ?? p.v.id,
      color: col,
      isMath: true,
    });
  });

  return { labels };
}
