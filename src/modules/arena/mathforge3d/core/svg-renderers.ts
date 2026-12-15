import { compileSafeExpr, type CompiledMathFn } from '@math/expression-ast';
import type { BBTSpec, PlotSpec } from './schema';

const MATH_SERIF = "'STIX Two Text', 'Times New Roman', Georgia, serif";
const EXPR_CACHE = new Map<string, CompiledMathFn>();

/**
 * Upgraded: evaluates expressions via Safe Recursive-Descent AST (zero `eval`/`new Function`!).
 */
export function evalMathExpr(expr: string, x: number): number {
  const key = String(expr || '').trim();
  if (!key) return Number.NaN;
  let fn = EXPR_CACHE.get(key);
  if (!fn) {
    fn = compileSafeExpr(key, ['x']);
    if (EXPR_CACHE.size > 120) EXPR_CACHE.clear();
    EXPR_CACHE.set(key, fn);
  }
  const val = fn(x);
  return typeof val === 'number' && Number.isFinite(val) ? val : Number.NaN;
}

function formatMathMinus(val: string | number): string {
  return String(val).replace(/-/g, '−');
}

/**
 * Pure SVG Mathematical Function Plotter styled strictly to Vietnamese SGK / LaTeX TikZ standards:
 * - Pure textbook paper background (#ffffff) with fine coordinate grid
 * - Stealth TikZ arrowheads on Ox, Oy with italic serif labels (x, y, O) and unit tick marks
 * - 45-degree diagonal hatched pattern for integral area shading (chuẩn SGK Giải tích 12)
 * - Dashed perpendicular projections from key points to coordinate axes
 */
export function renderPlotSVG(plot: PlotSpec): string {
  if (!plot || !plot.expr) return '';
  const W = 440;
  const H = 250;
  const pad = 34;
  const xMin = plot.xMin ?? -3.5;
  const xMax = plot.xMax ?? 3.5;
  const yMin = plot.yMin ?? -3;
  const yMax = plot.yMax ?? 6;
  const toX = (x: number) => pad + ((x - xMin) / (xMax - xMin)) * (W - 2 * pad);
  const toY = (y: number) => H - pad - ((y - yMin) / (yMax - yMin)) * (H - 2 * pad);

  const ox = toX(0);
  const oy = toY(0);
  const oxInView = ox >= pad && ox <= W - pad;
  const oyInView = oy >= pad && oy <= H - pad;

  const uid = Math.abs(
    plot.expr.split('').reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) | 0, 7) +
      Math.round(xMin * 13 + yMax * 17)
  );
  const clipId = `tikz-clip-${uid}`;
  const hatchId = `tikz-hatch-${uid}`;

  // Fine textbook coordinate grid + axis tick marks
  let grid = '';
  let ticks = '';
  const xStep = xMax - xMin > 10 ? 2 : 1;
  for (let gx = Math.ceil(xMin); gx <= Math.floor(xMax); gx += xStep) {
    const px = toX(gx);
    grid += `<line x1="${px.toFixed(1)}" y1="${pad}" x2="${px.toFixed(1)}" y2="${H - pad}" stroke="#e2e8f0" stroke-width="0.8"/>`;
    if (gx !== 0) {
      if (oyInView) {
        ticks += `<line x1="${px.toFixed(1)}" y1="${(oy - 3).toFixed(1)}" x2="${px.toFixed(1)}" y2="${(oy + 3).toFixed(1)}" stroke="#0f172a" stroke-width="1.1"/>`;
      }
      const ly = Math.min(H - 9, Math.max(pad + 14, oy + 15));
      ticks += `<text x="${px.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" font-size="11" font-family="${MATH_SERIF}" fill="#1e293b">${formatMathMinus(gx)}</text>`;
    }
  }

  const yStep = yMax - yMin > 10 ? 2 : 1;
  for (let gy = Math.ceil(yMin); gy <= Math.floor(yMax); gy += yStep) {
    const py = toY(gy);
    grid += `<line x1="${pad}" y1="${py.toFixed(1)}" x2="${W - pad}" y2="${py.toFixed(1)}" stroke="#e2e8f0" stroke-width="0.8"/>`;
    if (gy !== 0) {
      if (oxInView) {
        ticks += `<line x1="${(ox - 3).toFixed(1)}" y1="${py.toFixed(1)}" x2="${(ox + 3).toFixed(1)}" y2="${py.toFixed(1)}" stroke="#0f172a" stroke-width="1.1"/>`;
      }
      const lx = Math.max(16, Math.min(W - 14, ox - 8));
      ticks += `<text x="${lx.toFixed(1)}" y="${(py + 3.8).toFixed(1)}" text-anchor="end" font-size="11" font-family="${MATH_SERIF}" fill="#1e293b">${formatMathMinus(gy)}</text>`;
    }
  }

  // TikZ Stealth Axes Ox, Oy
  let axes = '';
  if (oyInView) {
    axes += `<line x1="${pad - 6}" y1="${oy.toFixed(1)}" x2="${W - pad + 11}" y2="${oy.toFixed(1)}" stroke="#0f172a" stroke-width="1.45"/>`;
    axes += `<polygon points="${W - pad + 15},${oy.toFixed(1)} ${W - pad + 6},${(oy - 3.6).toFixed(1)} ${W - pad + 8.4},${oy.toFixed(1)} ${W - pad + 6},${(oy + 3.6).toFixed(1)}" fill="#0f172a"/>`;
    axes += `<text x="${W - pad + 14}" y="${(oy + 14).toFixed(1)}" text-anchor="middle" font-size="14" font-style="italic" font-family="${MATH_SERIF}" fill="#0f172a">x</text>`;
  }
  if (oxInView) {
    axes += `<line x1="${ox.toFixed(1)}" y1="${H - pad + 6}" x2="${ox.toFixed(1)}" y2="${pad - 11}" stroke="#0f172a" stroke-width="1.45"/>`;
    axes += `<polygon points="${ox.toFixed(1)},${pad - 15} ${(ox - 3.6).toFixed(1)},${pad - 6} ${ox.toFixed(1)},${pad - 8.4} ${(ox + 3.6).toFixed(1)},${pad - 6}" fill="#0f172a"/>`;
    axes += `<text x="${(ox - 12).toFixed(1)}" y="${pad - 6}" text-anchor="middle" font-size="14" font-style="italic" font-family="${MATH_SERIF}" fill="#0f172a">y</text>`;
  }
  if (oxInView && oyInView) {
    axes += `<text x="${(ox - 7).toFixed(1)}" y="${(oy + 14).toFixed(1)}" text-anchor="end" font-size="12.5" font-style="italic" font-family="${MATH_SERIF}" fill="#0f172a">O</text>`;
  }

  // Asymptotes (dashed crimson textbook style)
  let asymSvg = '';
  (plot.asymptotesX ?? []).forEach((ax) => {
    const px = toX(ax);
    asymSvg += `<line x1="${px.toFixed(1)}" y1="${pad}" x2="${px.toFixed(1)}" y2="${H - pad}" stroke="#b91c1c" stroke-width="1.25" stroke-dasharray="5,4"/>`;
  });
  (plot.asymptotesY ?? []).forEach((ay) => {
    const py = toY(ay);
    asymSvg += `<line x1="${pad}" y1="${py.toFixed(1)}" x2="${W - pad}" y2="${py.toFixed(1)}" stroke="#b91c1c" stroke-width="1.25" stroke-dasharray="5,4"/>`;
  });

  // Shaded Integral Area with classic 45° SGK hatch + soft blue tint
  let shadePath = '';
  if (plot.shade && plot.shade.length === 2) {
    const [a, b] = plot.shade;
    const pts: string[] = [`${toX(a).toFixed(1)},${toY(0).toFixed(1)}`];
    for (let i = 0; i <= 75; i++) {
      const xv = a + (b - a) * (i / 75);
      const yv = evalMathExpr(plot.expr, xv);
      if (Number.isFinite(yv)) {
        pts.push(`${toX(xv).toFixed(1)},${toY(yv).toFixed(1)}`);
      }
    }
    pts.push(`${toX(b).toFixed(1)},${toY(0).toFixed(1)}`);
    const poly = pts.join(' ');
    shadePath = `
      <polygon points="${poly}" fill="rgba(29, 78, 216, 0.12)" stroke="none"/>
      <polygon points="${poly}" fill="url(#${hatchId})" stroke="#1d4ed8" stroke-width="0.9" stroke-dasharray="3,2"/>
    `;
  }

  // Smooth Function Curve (deep mathematical cobalt ink #1d4ed8)
  const steps = 260;
  let d = '';
  let penDown = false;
  let prevY = 0;
  for (let i = 0; i <= steps; i++) {
    const xv = xMin + (xMax - xMin) * (i / steps);
    const yv = evalMathExpr(plot.expr, xv);
    if (
      !Number.isFinite(yv) ||
      yv < yMin - 2 ||
      yv > yMax + 2 ||
      (penDown && Math.abs(yv - prevY) > (yMax - yMin) * 0.6)
    ) {
      penDown = false;
      continue;
    }
    const px = toX(xv).toFixed(1);
    const py = toY(yv).toFixed(1);
    d += penDown ? `L${px},${py}` : `M${px},${py}`;
    penDown = true;
    prevY = yv;
  }

  // Highlighted Extrema / Special Points + TikZ Dashed Projections
  let ptsSvg = '';
  (plot.points ?? []).forEach((pt) => {
    const px = toX(pt.x);
    const py = toY(pt.y);
    if (oxInView && oyInView) {
      ptsSvg += `<line x1="${px.toFixed(1)}" y1="${py.toFixed(1)}" x2="${px.toFixed(1)}" y2="${oy.toFixed(1)}" stroke="#475569" stroke-width="1" stroke-dasharray="3.5,3"/>`;
      ptsSvg += `<line x1="${px.toFixed(1)}" y1="${py.toFixed(1)}" x2="${ox.toFixed(1)}" y2="${py.toFixed(1)}" stroke="#475569" stroke-width="1" stroke-dasharray="3.5,3"/>`;
    }
    ptsSvg += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="3.4" fill="#1d4ed8" stroke="#ffffff" stroke-width="1.3"/>`;
    if (pt.label) {
      ptsSvg += `<text x="${(px + 6).toFixed(1)}" y="${(py - 7).toFixed(1)}" font-size="11.5" font-style="italic" font-weight="600" font-family="${MATH_SERIF}" fill="#0f172a">${formatMathMinus(pt.label)}</text>`;
    }
  });

  const titleLabel = plot.label
    ? `<text x="${W - pad}" y="${pad - 12}" text-anchor="end" font-size="12" font-style="italic" font-weight="600" font-family="${MATH_SERIF}" fill="#1d4ed8">${formatMathMinus(plot.label)}</text>`
    : '';

  return `<svg viewBox="0 0 ${W} ${H}" class="w-full max-w-[440px] h-auto rounded-lg border border-slate-300 bg-white shadow-sm" role="img" aria-label="Đồ thị hàm số chuẩn toán học">
    <defs>
      <clipPath id="${clipId}"><rect x="${pad}" y="${pad}" width="${W - 2 * pad}" height="${H - 2 * pad}"/></clipPath>
      <pattern id="${hatchId}" width="7" height="7" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
        <line x1="0" y1="0" x2="0" y2="7" stroke="#1d4ed8" stroke-width="1.15" stroke-opacity="0.45"/>
      </pattern>
    </defs>
    <rect x="0" y="0" width="${W}" height="${H}" rx="8" fill="#ffffff"/>
    ${grid}${axes}${ticks}
    <g clip-path="url(#${clipId})">${shadePath}${asymSvg}<path d="${d}" fill="none" stroke="#1d4ed8" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></g>
    ${ptsSvg}${titleLabel}
  </svg>`;
}

/**
 * Pure SVG Variation Table (Bảng biến thiên) strictly styled to Vietnamese LaTeX `tkz-tab`:
 * - White textbook paper (#ffffff), crisp black frame and dividers (#0f172a)
 * - Authentic italic serif row labels (x, y', y), true minus sign (−), crisp double vertical bar (||)
 * - Sharp black TikZ stealth variation arrows
 */
export function renderBBTSVG(bbt: BBTSpec): string {
  if (!bbt || !Array.isArray(bbt.nodes) || bbt.nodes.length < 2) return '';
  const { nodes, intervals } = bbt;
  const n = nodes.length;
  const W = 440;
  const H = 206;
  const col0 = 52;
  const r1 = 36;
  const r2 = 34;
  const r3 = 108;
  const topY = 22;
  const yRow1 = topY;
  const yRow2 = topY + r1;
  const yRow3 = topY + r1 + r2;
  const botY = yRow3 + r3;

  const padL = 26;
  const padR = 26;
  const usableW = W - col0 - padL - padR;
  const xPos = (i: number) => col0 + padL + (i / (n - 1)) * usableW;
  const yPosFromTag = (tag?: 'top' | 'mid' | 'bot') => {
    if (tag === 'top') return yRow3 + 23;
    if (tag === 'bot') return botY - 16;
    return yRow3 + r3 / 2 + 4;
  };

  let out = `<defs>
    <marker id="tkz-arrow" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto">
      <path d="M 0 1.2 L 10 5 L 0 8.8 L 2.5 5 z" fill="#0f172a"/>
    </marker>
  </defs>`;

  // Pure white textbook background & crisp tkz-tab black borders
  out += `<rect x="0" y="0" width="${W}" height="${H}" rx="8" fill="#ffffff"/>`;
  out += `<rect x="6" y="${topY}" width="${W - 12}" height="${botY - topY}" fill="#ffffff" stroke="#0f172a" stroke-width="1.35"/>`;
  out += `<line x1="${col0}" y1="${topY}" x2="${col0}" y2="${botY}" stroke="#0f172a" stroke-width="1.25"/>`;
  out += `<line x1="6" y1="${yRow2}" x2="${W - 6}" y2="${yRow2}" stroke="#0f172a" stroke-width="1.15"/>`;
  out += `<line x1="6" y1="${yRow3}" x2="${W - 6}" y2="${yRow3}" stroke="#0f172a" stroke-width="1.15"/>`;

  // Row labels: x, y', y in classic mathematical serif italic
  out += `<text x="${col0 / 2 + 3}" y="${yRow1 + 23}" text-anchor="middle" font-size="15.5" font-style="italic" font-family="${MATH_SERIF}" fill="#0f172a">x</text>`;
  out += `<text x="${col0 / 2 + 3}" y="${yRow2 + 23}" text-anchor="middle" font-size="15.5" font-style="italic" font-family="${MATH_SERIF}" fill="#0f172a">y'</text>`;
  out += `<text x="${col0 / 2 + 3}" y="${yRow3 + r3 / 2 + 5}" text-anchor="middle" font-size="15.5" font-style="italic" font-family="${MATH_SERIF}" fill="#0f172a">y</text>`;

  if (bbt.title) {
    out += `<text x="${W - 8}" y="${topY - 6}" text-anchor="end" font-size="11.5" font-style="italic" font-weight="600" font-family="${MATH_SERIF}" fill="#1d4ed8">${formatMathMinus(bbt.title)}</text>`;
  }

  nodes.forEach((nd, i) => {
    const cx = xPos(i);
    out += `<text x="${cx.toFixed(1)}" y="${yRow1 + 23}" text-anchor="middle" font-size="13.5" font-family="${MATH_SERIF}" fill="#0f172a">${formatMathMinus(nd.x)}</text>`;
    if (nd.yp === '||') {
      // Authentic tkz-tab double vertical bar for discontinuity / vertical asymptote
      out += `<line x1="${(cx - 2.3).toFixed(1)}" y1="${yRow2}" x2="${(cx - 2.3).toFixed(1)}" y2="${botY}" stroke="#0f172a" stroke-width="1.2"/>`;
      out += `<line x1="${(cx + 2.3).toFixed(1)}" y1="${yRow2}" x2="${(cx + 2.3).toFixed(1)}" y2="${botY}" stroke="#0f172a" stroke-width="1.2"/>`;
      if (nd.yLeft !== undefined) {
        out += `<text x="${(cx - 8).toFixed(1)}" y="${yPosFromTag(nd.posLeft ?? 'bot').toFixed(1)}" text-anchor="end" font-size="13" font-family="${MATH_SERIF}" fill="#0f172a">${formatMathMinus(nd.yLeft)}</text>`;
      }
      if (nd.yRight !== undefined) {
        out += `<text x="${(cx + 8).toFixed(1)}" y="${yPosFromTag(nd.posRight ?? 'top').toFixed(1)}" text-anchor="start" font-size="13" font-family="${MATH_SERIF}" fill="#0f172a">${formatMathMinus(nd.yRight)}</text>`;
      }
    } else {
      if (nd.yp === '0' || nd.yp === '|') {
        out += `<text x="${cx.toFixed(1)}" y="${yRow2 + 23}" text-anchor="middle" font-size="13.5" font-family="${MATH_SERIF}" fill="#0f172a">${nd.yp}</text>`;
      }
      if (nd.y !== undefined) {
        out += `<text x="${cx.toFixed(1)}" y="${yPosFromTag(nd.pos ?? 'mid').toFixed(1)}" text-anchor="middle" font-size="13.5" font-weight="600" font-family="${MATH_SERIF}" fill="#0f172a">${formatMathMinus(nd.y)}</text>`;
      }
    }
  });

  for (let i = 0; i < n - 1; i++) {
    const sign = intervals[i] ?? '+';
    const x1 = xPos(i);
    const x2 = xPos(i + 1);
    const midX = (x1 + x2) / 2;
    const displaySign = sign === '-' ? '−' : '+';
    const signColor = sign === '+' ? '#1d4ed8' : '#b91c1c';
    out += `<text x="${midX.toFixed(1)}" y="${yRow2 + 23}" text-anchor="middle" font-size="15.5" font-weight="700" font-family="${MATH_SERIF}" fill="${signColor}">${displaySign}</text>`;

    const leftNode = nodes[i];
    const rightNode = nodes[i + 1];
    const startTag = leftNode.yp === '||' ? (leftNode.posRight ?? 'top') : (leftNode.pos ?? 'mid');
    const endTag = rightNode.yp === '||' ? (rightNode.posLeft ?? 'bot') : (rightNode.pos ?? 'mid');

    const ax1 = x1 + (leftNode.yp === '||' ? 28 : 20);
    const ax2 = x2 - (rightNode.yp === '||' ? 28 : 20);
    const ay1 = yPosFromTag(startTag) - 4;
    const ay2 = yPosFromTag(endTag) - 4;
    if (ax2 > ax1 + 6) {
      out += `<line x1="${ax1.toFixed(1)}" y1="${ay1.toFixed(1)}" x2="${ax2.toFixed(1)}" y2="${ay2.toFixed(1)}" stroke="#0f172a" stroke-width="1.45" marker-end="url(#tkz-arrow)"/>`;
    }
  }

  return `<svg viewBox="0 0 ${W} ${H}" class="w-full max-w-[440px] h-auto rounded-lg border border-slate-300 bg-white shadow-sm" role="img" aria-label="Bảng biến thiên chuẩn tkz-tab">${out}</svg>`;
}

export const BBT_PRESETS: Record<'cubic' | 'asymptote' | 'quartic', BBTSpec> = {
  cubic: {
    title: 'y = x³ − 3x + 2',
    nodes: [
      { x: '-∞', y: '-∞', pos: 'bot' },
      { x: '-1', yp: '0', y: '4', pos: 'top' },
      { x: '1', yp: '0', y: '0', pos: 'bot' },
      { x: '+∞', y: '+∞', pos: 'top' },
    ],
    intervals: ['+', '-', '+'],
  },
  asymptote: {
    title: 'y = (2x − 1)/(x − 1)',
    nodes: [
      { x: '-∞', y: '2', pos: 'top' },
      { x: '1', yp: '||', yLeft: '-∞', posLeft: 'bot', yRight: '+∞', posRight: 'top' },
      { x: '+∞', y: '2', pos: 'bot' },
    ],
    intervals: ['-', '-'],
  },
  quartic: {
    title: 'y = x⁴ − 2x² + 5',
    nodes: [
      { x: '-∞', y: '+∞', pos: 'top' },
      { x: '-1', yp: '0', y: '4', pos: 'bot' },
      { x: '0', yp: '0', y: '5', pos: 'top' },
      { x: '1', yp: '0', y: '4', pos: 'bot' },
      { x: '+∞', y: '+∞', pos: 'top' },
    ],
    intervals: ['-', '+', '-', '+'],
  },
};
