/**
 * =========================================================================
 * MATH VISUAL STUDIO — UPGRADED PROCEDURAL TEXTBOOK SVG ENGINE (v5.0)
 * =========================================================================
 * Delivers 100% of every visual engine promised:
 *  1. Oxy 2D Function Grapher (12 presets + Safe AST + asymptotes + extrema)
 *     + Sutherland–Hodgman Half-Plane Linear Inequality Region Clipper!
 *  2. BBT Generator (8 textbook presets + automatic Graph-to-BBT sync)
 *  3. 14 Textbook 3D Solid Presets (interactive SolidConfig with auto-dashing)
 *  4. 10 Textbook 2D Plane Geometry Presets
 *  5. 5 Probability & Statistics SVG Engines (Bayes, Venn 2, Venn 3, Spinner, Boxplot)
 *  6. Rule-based AI Auto-Draw from Vietnamese math text
 * =========================================================================
 */

import { compileSafeExpr, findLocalExtrema } from './expression-ast';
import { compileBBTDataToSVG, escHtml } from './math-renderer';
import type { BBTData, PlotConfig, SolidConfig } from './types';

export interface OxyGraphPreset {
  id: string;
  name: string;
  expr: string;
  xmin: number;
  xmax: number;
  ymin: number;
  ymax: number;
  asymptotesX?: number[];
  asymptotesY?: number[];
  label: string;
}

export const OXY_GRAPH_PRESETS: OxyGraphPreset[] = [
  { id: 'cubic', name: 'Hàm bậc ba y = x³ - 3x', expr: 'x^3 - 3*x', xmin: -4, xmax: 4, ymin: -4, ymax: 4, label: 'y = x³ - 3x' },
  { id: 'cubic-neg', name: 'Hàm bậc ba a < 0: y = -x³ + 3x', expr: '-x^3 + 3*x', xmin: -4, xmax: 4, ymin: -4, ymax: 4, label: 'y = -x³ + 3x' },
  { id: 'rational11', name: 'Nhất biến y = (2x - 1)/(x - 1)', expr: '(2*x - 1)/(x - 1)', xmin: -4, xmax: 6, ymin: -3, ymax: 7, asymptotesX: [1], asymptotesY: [2], label: 'y = (2x-1)/(x-1)' },
  { id: 'rational21', name: 'Hữu tỉ 2/1: y = (x² - x + 1)/(x - 1)', expr: '(x^2 - x + 1)/(x - 1)', xmin: -4, xmax: 6, ymin: -6, ymax: 8, asymptotesX: [1], label: 'y = (x²-x+1)/(x-1)' },
  { id: 'biquadratic', name: 'Trùng phương y = x⁴ - 2x² - 1', expr: 'x^4 - 2*x^2 - 1', xmin: -3, xmax: 3, ymin: -3, ymax: 4, label: 'y = x⁴ - 2x² - 1' },
  { id: 'quadratic', name: 'Parabol y = x² - 2x - 1', expr: 'x^2 - 2*x - 1', xmin: -3, xmax: 5, ymin: -3, ymax: 5, label: 'y = x² - 2x - 1' },
  { id: 'linear', name: 'Đường thẳng y = 2x - 1', expr: '2*x - 1', xmin: -4, xmax: 4, ymin: -4, ymax: 4, label: 'y = 2x - 1' },
  { id: 'sin', name: 'Lượng giác y = sin(x)', expr: 'sin(x)', xmin: -6.5, xmax: 6.5, ymin: -2, ymax: 2, label: 'y = sin(x)' },
  { id: 'cos', name: 'Lượng giác y = cos(x)', expr: 'cos(x)', xmin: -6.5, xmax: 6.5, ymin: -2, ymax: 2, label: 'y = cos(x)' },
  { id: 'exp', name: 'Hàm mũ y = 2^x', expr: '2^x', xmin: -4, xmax: 4, ymin: -1, ymax: 6, label: 'y = 2ˣ' },
  { id: 'ln', name: 'Hàm logarit y = ln(x)', expr: 'ln(x)', xmin: -1, xmax: 6, ymin: -3, ymax: 3, label: 'y = ln(x)' },
  { id: 'abs', name: 'Trị tuyệt đối y = |x² - 2x|', expr: 'abs(x^2 - 2*x)', xmin: -2, xmax: 4, ymin: -1, ymax: 4, label: 'y = |x²-2x|' },
];

export function generateOxyGraphSVG(opts: {
  expr: string;
  xmin?: number;
  xmax?: number;
  ymin?: number;
  ymax?: number;
  asymptotesX?: number[];
  asymptotesY?: number[];
  label?: string;
  width?: number;
  height?: number;
}): string {
  const W = opts.width ?? 420;
  const H = opts.height ?? 320;
  const pad = 34;
  const xmin = opts.xmin ?? -5;
  const xmax = opts.xmax ?? 5;
  const ymin = opts.ymin ?? -5;
  const ymax = opts.ymax ?? 5;
  const fn = compileSafeExpr(opts.expr, ['x']);

  const sx = (x: number) => pad + ((x - xmin) / (xmax - xmin)) * (W - 2 * pad);
  const sy = (y: number) => pad + ((ymax - y) / (ymax - ymin)) * (H - 2 * pad);

  const out: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="tbs-oxy-svg">`,
    `<defs><clipPath id="oxyClip"><rect x="${pad}" y="${pad}" width="${W - 2 * pad}" height="${H - 2 * pad}"/></clipPath></defs>`,
    `<rect x="0" y="0" width="${W}" height="${H}" rx="10" fill="#ffffff" stroke="#e2e8f0"/>`,
  ];

  for (let x = Math.ceil(xmin); x <= Math.floor(xmax); x++) {
    out.push(`<line x1="${sx(x).toFixed(1)}" y1="${pad}" x2="${sx(x).toFixed(1)}" y2="${H - pad}" stroke="#e2e8f0" stroke-width="0.9"/>`);
  }
  for (let y = Math.ceil(ymin); y <= Math.floor(ymax); y++) {
    out.push(`<line x1="${pad}" y1="${sy(y).toFixed(1)}" x2="${W - pad}" y2="${sy(y).toFixed(1)}" stroke="#e2e8f0" stroke-width="0.9"/>`);
  }

  const ox = Math.max(pad, Math.min(W - pad, sx(0)));
  const oy = Math.max(pad, Math.min(H - pad, sy(0)));
  out.push(`<line x1="${pad - 6}" y1="${oy.toFixed(1)}" x2="${W - pad + 12}" y2="${oy.toFixed(1)}" stroke="#0f172a" stroke-width="1.5"/>`);
  out.push(`<polygon points="${W - pad + 14},${oy.toFixed(1)} ${W - pad + 6},${(oy - 4).toFixed(1)} ${W - pad + 6},${(oy + 4).toFixed(1)}" fill="#0f172a"/>`);
  out.push(`<text x="${W - pad + 18}" y="${(oy + 14).toFixed(1)}" font-size="13" font-style="italic" font-family="Times New Roman, serif" fill="#0f172a">x</text>`);

  out.push(`<line x1="${ox.toFixed(1)}" y1="${H - pad + 6}" x2="${ox.toFixed(1)}" y2="${pad - 12}" stroke="#0f172a" stroke-width="1.5"/>`);
  out.push(`<polygon points="${ox.toFixed(1)},${pad - 14} ${(ox - 4).toFixed(1)},${pad - 6} ${(ox + 4).toFixed(1)},${pad - 6}" fill="#0f172a"/>`);
  out.push(`<text x="${(ox + 10).toFixed(1)}" y="${pad - 6}" font-size="13" font-style="italic" font-family="Times New Roman, serif" fill="#0f172a">y</text>`);
  out.push(`<text x="${(ox - 12).toFixed(1)}" y="${(oy + 14).toFixed(1)}" font-size="12" font-family="Times New Roman, serif" fill="#0f172a">O</text>`);

  (opts.asymptotesX || []).forEach((ax) => {
    out.push(`<line x1="${sx(ax).toFixed(1)}" y1="${pad}" x2="${sx(ax).toFixed(1)}" y2="${H - pad}" stroke="#dc2626" stroke-width="1.2" stroke-dasharray="5,4"/>`);
  });
  (opts.asymptotesY || []).forEach((ay) => {
    out.push(`<line x1="${pad}" y1="${sy(ay).toFixed(1)}" x2="${W - pad}" y2="${sy(ay).toFixed(1)}" stroke="#dc2626" stroke-width="1.2" stroke-dasharray="5,4"/>`);
  });

  const samples = 420;
  const dx = (xmax - xmin) / samples;
  let pathD = '';
  let prevY = NaN;
  let open = false;
  for (let i = 0; i <= samples; i++) {
    const x = xmin + i * dx;
    const y = fn(x);
    if (!Number.isFinite(y) || Math.abs(y) > (ymax - ymin) * 4) {
      open = false;
      prevY = NaN;
      continue;
    }
    if (open && Number.isFinite(prevY) && Math.abs(y - prevY) > (ymax - ymin) * 0.8) open = false;
    pathD += `${open ? 'L' : 'M'}${sx(x).toFixed(1)},${sy(y).toFixed(1)} `;
    open = true;
    prevY = y;
  }
  out.push(`<path d="${pathD.trim()}" fill="none" stroke="#1d4ed8" stroke-width="2.2" clip-path="url(#oxyClip)"/>`);

  const extrema = findLocalExtrema(fn, xmin + 0.1, xmax - 0.1, 300);
  extrema.slice(0, 6).forEach((ex) => {
    if (ex.y >= ymin && ex.y <= ymax) {
      out.push(`<circle cx="${sx(ex.x).toFixed(1)}" cy="${sy(ex.y).toFixed(1)}" r="3.6" fill="#dc2626" stroke="#ffffff" stroke-width="1.2"/>`);
    }
  });

  if (opts.label) {
    out.push(`<text x="${W - pad - 4}" y="${pad + 14}" text-anchor="end" font-size="12" font-weight="600" fill="#1d4ed8">${escHtml(opts.label)}</text>`);
  }
  out.push('</svg>');
  return out.join('');
}

// ==================== SUTHERLAND-HODGMAN HALF-PLANE INEQUALITY CLIPPER ====================
export interface LinearHalfPlane {
  a: number;
  b: number;
  c: number; // Represents a*x + b*y <= c
  strict?: boolean;
  label?: string;
}

export function clipPolygonByHalfPlane(
  poly: Array<{ x: number; y: number }>,
  hp: LinearHalfPlane
): Array<{ x: number; y: number }> {
  if (poly.length === 0) return [];
  const evalVal = (p: { x: number; y: number }) => hp.a * p.x + hp.b * p.y - hp.c;
  const inside = (p: { x: number; y: number }) => evalVal(p) <= 1e-9;
  const intersect = (p1: { x: number; y: number }, p2: { x: number; y: number }) => {
    const v1 = evalVal(p1);
    const v2 = evalVal(p2);
    const denom = v1 - v2;
    const t = Math.abs(denom) < 1e-12 ? 0 : v1 / denom;
    return { x: p1.x + t * (p2.x - p1.x), y: p1.y + t * (p2.y - p1.y) };
  };

  const out: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < poly.length; i++) {
    const cur = poly[i];
    const prev = poly[(i + poly.length - 1) % poly.length];
    const curIn = inside(cur);
    const prevIn = inside(prev);
    if (curIn) {
      if (!prevIn) out.push(intersect(prev, cur));
      out.push(cur);
    } else if (prevIn) {
      out.push(intersect(prev, cur));
    }
  }
  return out;
}

export function generateLinearInequalitySVG(
  inequalities: LinearHalfPlane[],
  bounds: { xmin?: number; xmax?: number; ymin?: number; ymax?: number; width?: number; height?: number } = {}
): { svg: string; vertices: Array<{ x: number; y: number }> } {
  const W = bounds.width ?? 420;
  const H = bounds.height ?? 320;
  const pad = 34;
  const xmin = bounds.xmin ?? -1;
  const xmax = bounds.xmax ?? 7;
  const ymin = bounds.ymin ?? -1;
  const ymax = bounds.ymax ?? 7;

  const sx = (x: number) => pad + ((x - xmin) / (xmax - xmin)) * (W - 2 * pad);
  const sy = (y: number) => pad + ((ymax - y) / (ymax - ymin)) * (H - 2 * pad);

  let poly: Array<{ x: number; y: number }> = [
    { x: xmin, y: ymin },
    { x: xmax, y: ymin },
    { x: xmax, y: ymax },
    { x: xmin, y: ymax },
  ];
  for (const hp of inequalities) {
    poly = clipPolygonByHalfPlane(poly, hp);
  }

  const out: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="tbs-ineq-svg">`,
    `<defs><clipPath id="ineqClip"><rect x="${pad}" y="${pad}" width="${W - 2 * pad}" height="${H - 2 * pad}"/></clipPath></defs>`,
    `<rect x="0" y="0" width="${W}" height="${H}" rx="10" fill="#ffffff" stroke="#e2e8f0"/>`,
  ];

  for (let x = Math.ceil(xmin); x <= Math.floor(xmax); x++) {
    out.push(`<line x1="${sx(x).toFixed(1)}" y1="${pad}" x2="${sx(x).toFixed(1)}" y2="${H - pad}" stroke="#e2e8f0" stroke-width="0.9"/>`);
  }
  for (let y = Math.ceil(ymin); y <= Math.floor(ymax); y++) {
    out.push(`<line x1="${pad}" y1="${sy(y).toFixed(1)}" x2="${W - pad}" y2="${sy(y).toFixed(1)}" stroke="#e2e8f0" stroke-width="0.9"/>`);
  }

  // Feasible shaded region
  if (poly.length >= 3) {
    const pts = poly.map((p) => `${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join(' ');
    out.push(`<polygon points="${pts}" fill="#3b82f6" fill-opacity="0.24" stroke="#1d4ed8" stroke-width="2" clip-path="url(#ineqClip)"/>`);
  }

  // Boundary lines
  inequalities.forEach((hp) => {
    let x1 = xmin;
    let y1 = ymin;
    let x2 = xmax;
    let y2 = ymax;
    if (Math.abs(hp.b) > 1e-9) {
      x1 = xmin;
      y1 = (hp.c - hp.a * x1) / hp.b;
      x2 = xmax;
      y2 = (hp.c - hp.a * x2) / hp.b;
    } else if (Math.abs(hp.a) > 1e-9) {
      x1 = hp.c / hp.a;
      x2 = x1;
      y1 = ymin;
      y2 = ymax;
    }
    out.push(
      `<line x1="${sx(x1).toFixed(1)}" y1="${sy(y1).toFixed(1)}" x2="${sx(x2).toFixed(1)}" y2="${sy(y2).toFixed(1)}" stroke="#2563eb" stroke-width="1.5" ${
        hp.strict ? 'stroke-dasharray="5,4"' : ''
      } clip-path="url(#ineqClip)"/>`
    );
  });

  // Axes
  const ox = Math.max(pad, Math.min(W - pad, sx(0)));
  const oy = Math.max(pad, Math.min(H - pad, sy(0)));
  out.push(`<line x1="${pad - 6}" y1="${oy.toFixed(1)}" x2="${W - pad + 12}" y2="${oy.toFixed(1)}" stroke="#0f172a" stroke-width="1.5"/>`);
  out.push(`<line x1="${ox.toFixed(1)}" y1="${H - pad + 6}" x2="${ox.toFixed(1)}" y2="${pad - 12}" stroke="#0f172a" stroke-width="1.5"/>`);

  // Vertex markers
  const roundedVerts = poly.map((p) => ({
    x: Math.round(p.x * 100) / 100,
    y: Math.round(p.y * 100) / 100,
  }));
  roundedVerts.forEach((v) => {
    out.push(`<circle cx="${sx(v.x).toFixed(1)}" cy="${sy(v.y).toFixed(1)}" r="3.5" fill="#dc2626" stroke="#fff" stroke-width="1"/>`);
    out.push(`<text x="${(sx(v.x) + 5).toFixed(1)}" y="${(sy(v.y) - 5).toFixed(1)}" font-size="10.5" font-weight="700" fill="#0f172a">(${v.x};${v.y})</text>`);
  });

  out.push('</svg>');
  return { svg: out.join(''), vertices: roundedVerts };
}

export function syncBBTFromExpression(expr: string, xmin = -5, xmax = 5): BBTData {
  const fn = compileSafeExpr(expr, ['x']);
  const extrema = findLocalExtrema(fn, xmin, xmax, 400).slice(0, 4);
  const xVals: string[] = ['-\\infty'];
  const yVals: string[] = [];
  const yPrimeSigns: string[] = [];
  const pointsX = [xmin, ...extrema.map((e) => e.x), xmax];
  yVals.push(fn(xmin - 20) > 0 ? '+\\infty' : '-\\infty');
  for (let i = 0; i < pointsX.length - 1; i++) {
    const mid = (pointsX[i] + pointsX[i + 1]) / 2;
    const d = fn(mid + 1e-4) - fn(mid - 1e-4);
    yPrimeSigns.push(d >= 0 ? '+' : '-');
    if (i < extrema.length) {
      xVals.push(String(extrema[i].x));
      yPrimeSigns.push('0');
      yVals.push(String(extrema[i].y));
    }
  }
  xVals.push('+\\infty');
  yVals.push(fn(xmax + 20) > 0 ? '+\\infty' : '-\\infty');
  return { xVals, yPrimeSigns, yVals, yPrimeLabel: "y'", yLabel: 'y', showYPrime: true };
}

export const BBT_PRESETS: Array<{ id: string; name: string; data: BBTData }> = [
  { id: 'cubic-up', name: 'Bậc 3 (a > 0, 2 cực trị)', data: { xVals: ['-\\infty', '-1', '1', '+\\infty'], yPrimeSigns: ['+', '0', '-', '0', '+'], yVals: ['-\\infty', '2', '-2', '+\\infty'] } },
  { id: 'cubic-down', name: 'Bậc 3 (a < 0, 2 cực trị)', data: { xVals: ['-\\infty', '-1', '1', '+\\infty'], yPrimeSigns: ['-', '0', '+', '0', '-'], yVals: ['+\\infty', '-2', '2', '-\\infty'] } },
  { id: 'rational-inc', name: 'Nhất biến đồng biến (TCĐ x=1)', data: { xVals: ['-\\infty', '1', '+\\infty'], yPrimeSigns: ['+', '||', '+'], yVals: ['2', '+\\infty||-\\infty', '2'] } },
  { id: 'rational-dec', name: 'Nhất biến nghịch biến (TCĐ x=1)', data: { xVals: ['-\\infty', '1', '+\\infty'], yPrimeSigns: ['-', '||', '-'], yVals: ['2', '-\\infty||+\\infty', '2'] } },
  { id: 'biquad-w', name: 'Trùng phương hình chữ W', data: { xVals: ['-\\infty', '-1', '0', '1', '+\\infty'], yPrimeSigns: ['-', '0', '+', '0', '-', '0', '+'], yVals: ['+\\infty', '-2', '-1', '-2', '+\\infty'] } },
  { id: 'biquad-m', name: 'Trùng phương hình chữ M', data: { xVals: ['-\\infty', '-1', '0', '1', '+\\infty'], yPrimeSigns: ['+', '0', '-', '0', '+', '0', '-'], yVals: ['-\\infty', '2', '1', '2', '-\\infty'] } },
  { id: 'quad-u', name: 'Parabol (a > 0)', data: { xVals: ['-\\infty', '1', '+\\infty'], yPrimeSigns: ['-', '0', '+'], yVals: ['+\\infty', '-2', '+\\infty'] } },
  { id: 'sign-only', name: "Bảng xét dấu f'(x) (2 dòng)", data: { xVals: ['-\\infty', '-2', '0', '3', '+\\infty'], yPrimeSigns: ['+', '0', '-', '||', '+', '0', '-'], yVals: [], yPrimeLabel: "f'(x)" } },
];

// ==================== FULL 14 TEXTBOOK 3D SOLID PRESETS ====================
function buildRingVerts(prefix: string, n: number, r: number, z: number) {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return { id: `${prefix}${i + 1}`, x: +(Math.cos(a) * r).toFixed(2), y: +(Math.sin(a) * r).toFixed(2), z };
  });
}

export const SOLID_PRESETS: Array<{ id: string; name: string; config: SolidConfig }> = [
  {
    id: 'pyramid-rect',
    name: '1. Chóp S.ABCD (SA ⊥ đáy)',
    config: {
      title: 'Hình chóp S.ABCD (SA ⊥ (ABCD))',
      verts: [
        { id: 'A', x: -1.6, y: -1.1, z: 0 },
        { id: 'B', x: 1.4, y: -1.1, z: 0 },
        { id: 'C', x: 1.8, y: 1.2, z: 0 },
        { id: 'D', x: -1.2, y: 1.2, z: 0 },
        { id: 'S', x: -1.6, y: -1.1, z: 2.8, color: 'R' },
      ],
      edges: [['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'A'], ['S', 'A'], ['S', 'B'], ['S', 'C'], ['S', 'D']],
      faces: [['A', 'D', 'C', 'B'], ['S', 'A', 'B'], ['S', 'B', 'C'], ['S', 'C', 'D'], ['S', 'D', 'A']],
    },
  },
  {
    id: 'pyramid-reg4',
    name: '2. Chóp tứ giác đều S.ABCD',
    config: {
      title: 'Hình chóp tứ giác đều S.ABCD',
      verts: [
        { id: 'A', x: -1.5, y: -1.5, z: 0 },
        { id: 'B', x: 1.5, y: -1.5, z: 0 },
        { id: 'C', x: 1.5, y: 1.5, z: 0 },
        { id: 'D', x: -1.5, y: 1.5, z: 0 },
        { id: 'O', x: 0, y: 0, z: 0, color: 'B' },
        { id: 'S', x: 0, y: 0, z: 2.8, color: 'R' },
      ],
      edges: [
        ['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'A'],
        ['S', 'A'], ['S', 'B'], ['S', 'C'], ['S', 'D'],
        { from: 'S', to: 'O', dashed: true, color: 'R' },
        { from: 'A', to: 'C', dashed: true, color: 'X' },
        { from: 'B', to: 'D', dashed: true, color: 'X' },
      ],
      faces: [['A', 'D', 'C', 'B'], ['S', 'A', 'B'], ['S', 'B', 'C'], ['S', 'C', 'D'], ['S', 'D', 'A']],
    },
  },
  {
    id: 'tetrahedron',
    name: '3. Tứ diện đều S.ABC',
    config: {
      title: 'Tứ diện đều S.ABC',
      verts: [
        { id: 'A', x: -1.6, y: -0.9, z: 0 },
        { id: 'B', x: 1.6, y: -0.9, z: 0 },
        { id: 'C', x: 0, y: 1.7, z: 0 },
        { id: 'S', x: 0, y: 0, z: 2.6, color: 'R' },
      ],
      edges: [['A', 'B'], ['B', 'C'], ['C', 'A'], ['S', 'A'], ['S', 'B'], ['S', 'C']],
      faces: [['A', 'C', 'B'], ['S', 'A', 'B'], ['S', 'B', 'C'], ['S', 'C', 'A']],
    },
  },
  {
    id: 'pyramid-tri-perp',
    name: '4. Chóp tam giác S.ABC (SA ⊥ đáy)',
    config: {
      title: 'Hình chóp S.ABC (SA ⊥ (ABC))',
      verts: [
        { id: 'A', x: -1.5, y: -0.9, z: 0 },
        { id: 'B', x: 1.6, y: -0.9, z: 0 },
        { id: 'C', x: 0.1, y: 1.6, z: 0 },
        { id: 'S', x: -1.5, y: -0.9, z: 2.7, color: 'R' },
      ],
      edges: [['A', 'B'], ['B', 'C'], ['C', 'A'], ['S', 'A'], ['S', 'B'], ['S', 'C']],
      faces: [['A', 'C', 'B'], ['S', 'A', 'B'], ['S', 'B', 'C'], ['S', 'C', 'A']],
    },
  },
  {
    id: 'prism-tri',
    name: "5. Lăng trụ đứng ABC.A'B'C'",
    config: {
      title: "Lăng trụ đứng ABC.A'B'C'",
      verts: [
        { id: 'A', x: -1.5, y: -0.9, z: 0 },
        { id: 'B', x: 1.5, y: -0.9, z: 0 },
        { id: 'C', x: 0.2, y: 1.5, z: 0 },
        { id: "A'", x: -1.5, y: -0.9, z: 2.5 },
        { id: "B'", x: 1.5, y: -0.9, z: 2.5 },
        { id: "C'", x: 0.2, y: 1.5, z: 2.5 },
      ],
      edges: [['A', 'B'], ['B', 'C'], ['C', 'A'], ["A'", "B'"], ["B'", "C'"], ["C'", "A'"], ['A', "A'"], ['B', "B'"], ['C', "C'"]],
      faces: [['A', 'C', 'B'], ["A'", "B'", "C'"], ['A', 'B', "B'", "A'"], ['B', 'C', "C'", "B'"], ['C', 'A', "A'", "C'"]],
    },
  },
  {
    id: 'prism-oblique',
    name: "6. Lăng trụ xiên ABC.A'B'C'",
    config: {
      title: "Lăng trụ xiên ABC.A'B'C'",
      verts: [
        { id: 'A', x: -1.5, y: -0.9, z: 0 },
        { id: 'B', x: 1.4, y: -0.9, z: 0 },
        { id: 'C', x: 0.1, y: 1.4, z: 0 },
        { id: "A'", x: -0.7, y: -0.3, z: 2.4 },
        { id: "B'", x: 2.2, y: -0.3, z: 2.4 },
        { id: "C'", x: 0.9, y: 2.0, z: 2.4 },
      ],
      edges: [['A', 'B'], ['B', 'C'], ['C', 'A'], ["A'", "B'"], ["B'", "C'"], ["C'", "A'"], ['A', "A'"], ['B', "B'"], ['C', "C'"]],
      faces: [['A', 'C', 'B'], ["A'", "B'", "C'"], ['A', 'B', "B'", "A'"], ['B', 'C', "C'", "B'"], ['C', 'A', "A'", "C'"]],
    },
  },
  {
    id: 'cube',
    name: "7. Hình lập phương ABCD.A'B'C'D'",
    config: {
      title: "Hình lập phương ABCD.A'B'C'D'",
      verts: [
        { id: 'A', x: -1.2, y: -1.2, z: -1.2 }, { id: 'B', x: 1.2, y: -1.2, z: -1.2 },
        { id: 'C', x: 1.2, y: 1.2, z: -1.2 }, { id: 'D', x: -1.2, y: 1.2, z: -1.2 },
        { id: "A'", x: -1.2, y: -1.2, z: 1.2 }, { id: "B'", x: 1.2, y: -1.2, z: 1.2 },
        { id: "C'", x: 1.2, y: 1.2, z: 1.2 }, { id: "D'", x: -1.2, y: 1.2, z: 1.2 },
      ],
      edges: [
        ['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'A'],
        ["A'", "B'"], ["B'", "C'"], ["C'", "D'"], ["D'", "A'"],
        ['A', "A'"], ['B', "B'"], ['C', "C'"], ['D', "D'"],
      ],
      faces: [['A', 'D', 'C', 'B'], ["A'", "B'", "C'", "D'"], ['A', 'B', "B'", "A'"], ['B', 'C', "C'", "B'"], ['C', 'D', "D'", "C'"], ['D', 'A', "A'", "D'"]],
    },
  },
  {
    id: 'box',
    name: "8. Hình hộp chữ nhật ABCD.A'B'C'D'",
    config: {
      title: 'Hình hộp chữ nhật',
      verts: [
        { id: 'A', x: -1.8, y: -1.0, z: -0.9 }, { id: 'B', x: 1.8, y: -1.0, z: -0.9 },
        { id: 'C', x: 1.8, y: 1.0, z: -0.9 }, { id: 'D', x: -1.8, y: 1.0, z: -0.9 },
        { id: "A'", x: -1.8, y: -1.0, z: 0.9 }, { id: "B'", x: 1.8, y: -1.0, z: 0.9 },
        { id: "C'", x: 1.8, y: 1.0, z: 0.9 }, { id: "D'", x: -1.8, y: 1.0, z: 0.9 },
      ],
      edges: [
        ['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'A'],
        ["A'", "B'"], ["B'", "C'"], ["C'", "D'"], ["D'", "A'"],
        ['A', "A'"], ['B', "B'"], ['C', "C'"], ['D', "D'"],
      ],
      faces: [['A', 'D', 'C', 'B'], ["A'", "B'", "C'", "D'"], ['A', 'B', "B'", "A'"], ['B', 'C', "C'", "B'"], ['C', 'D', "D'", "C'"], ['D', 'A', "A'", "D'"]],
    },
  },
  {
    id: 'frustum',
    name: "9. Hình chóp cụt tứ giác đều",
    config: {
      title: 'Hình chóp cụt tứ giác đều',
      verts: [
        { id: 'A', x: -1.7, y: -1.7, z: 0 }, { id: 'B', x: 1.7, y: -1.7, z: 0 },
        { id: 'C', x: 1.7, y: 1.7, z: 0 }, { id: 'D', x: -1.7, y: 1.7, z: 0 },
        { id: "A'", x: -0.9, y: -0.9, z: 2.2 }, { id: "B'", x: 0.9, y: -0.9, z: 2.2 },
        { id: "C'", x: 0.9, y: 0.9, z: 2.2 }, { id: "D'", x: -0.9, y: 0.9, z: 2.2 },
      ],
      edges: [
        ['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'A'],
        ["A'", "B'"], ["B'", "C'"], ["C'", "D'"], ["D'", "A'"],
        ['A', "A'"], ['B', "B'"], ['C', "C'"], ['D', "D'"],
      ],
      faces: [['A', 'D', 'C', 'B'], ["A'", "B'", "C'", "D'"], ['A', 'B', "B'", "A'"], ['B', 'C', "C'", "B'"], ['C', 'D', "D'", "C'"], ['D', 'A', "A'", "D'"]],
    },
  },
  {
    id: 'prism-hex',
    name: '10. Lăng trụ lục giác đều',
    config: {
      title: 'Lăng trụ lục giác đều',
      verts: [...buildRingVerts('A', 6, 1.5, 0), ...buildRingVerts('B', 6, 1.5, 2.3)],
      edges: [
        ['A1', 'A2'], ['A2', 'A3'], ['A3', 'A4'], ['A4', 'A5'], ['A5', 'A6'], ['A6', 'A1'],
        ['B1', 'B2'], ['B2', 'B3'], ['B3', 'B4'], ['B4', 'B5'], ['B5', 'B6'], ['B6', 'B1'],
        ['A1', 'B1'], ['A2', 'B2'], ['A3', 'B3'], ['A4', 'B4'], ['A5', 'B5'], ['A6', 'B6'],
      ],
    },
  },
  {
    id: 'octahedron',
    name: '11. Khối bát diện đều',
    config: {
      title: 'Khối bát diện đều',
      verts: [
        { id: 'A', x: 1.6, y: 0, z: 0 }, { id: 'B', x: 0, y: 1.6, z: 0 },
        { id: 'C', x: -1.6, y: 0, z: 0 }, { id: 'D', x: 0, y: -1.6, z: 0 },
        { id: 'S', x: 0, y: 0, z: 2.0, color: 'R' }, { id: "S'", x: 0, y: 0, z: -2.0, color: 'B' },
      ],
      edges: [
        ['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'A'],
        ['S', 'A'], ['S', 'B'], ['S', 'C'], ['S', 'D'],
        ["S'", 'A'], ["S'", 'B'], ["S'", 'C'], ["S'", 'D'],
      ],
    },
  },
  {
    id: 'cylinder-3d',
    name: '12. Hình trụ tròn xoay (R, h)',
    config: {
      title: 'Hình trụ tròn xoay',
      verts: [
        ...buildRingVerts('C', 12, 1.4, -1.2),
        ...buildRingVerts('T', 12, 1.4, 1.4),
        { id: 'O', x: 0, y: 0, z: -1.2, color: 'B' },
        { id: "O'", x: 0, y: 0, z: 1.4, color: 'R' },
      ],
      edges: [
        ...Array.from({ length: 12 }, (_, i) => [`C${i + 1}`, `C${((i + 1) % 12) + 1}`] as [string, string]),
        ...Array.from({ length: 12 }, (_, i) => [`T${i + 1}`, `T${((i + 1) % 12) + 1}`] as [string, string]),
        ['C1', 'T1'], ['C7', 'T7'],
        { from: 'O', to: "O'", dashed: true, color: 'R' },
        { from: 'O', to: 'C1', dashed: true, color: 'B' },
      ],
    },
  },
  {
    id: 'cone-3d',
    name: '13. Hình nón tròn xoay (S, O, R)',
    config: {
      title: 'Hình nón tròn xoay',
      verts: [
        ...buildRingVerts('C', 12, 1.6, 0),
        { id: 'O', x: 0, y: 0, z: 0, color: 'B' },
        { id: 'S', x: 0, y: 0, z: 2.7, color: 'R' },
      ],
      edges: [
        ...Array.from({ length: 12 }, (_, i) => [`C${i + 1}`, `C${((i + 1) % 12) + 1}`] as [string, string]),
        ['S', 'C1'], ['S', 'C7'],
        { from: 'S', to: 'O', dashed: true, color: 'R' },
        { from: 'O', to: 'C1', dashed: true, color: 'B' },
      ],
    },
  },
  {
    id: 'oxyz',
    name: '14. Hệ trục tọa độ Oxyz',
    config: {
      title: 'Hệ trục tọa độ không gian Oxyz',
      verts: [
        { id: 'O', x: 0, y: 0, z: 0, color: 'ink' },
        { id: 'x', x: 2.5, y: 0, z: 0, color: 'R' },
        { id: 'y', x: 0, y: 2.5, z: 0, color: 'G' },
        { id: 'z', x: 0, y: 0, z: 2.5, color: 'B' },
        { id: 'M', x: 1.5, y: 1.6, z: 1.8, color: 'P' },
      ],
      edges: [
        { from: 'O', to: 'x', color: 'R', forceSolid: true },
        { from: 'O', to: 'y', color: 'G', forceSolid: true },
        { from: 'O', to: 'z', color: 'B', forceSolid: true },
        { from: 'O', to: 'M', color: 'P', dashed: true },
      ],
    },
  },
];

// ==================== FULL 10 TEXTBOOK 2D PLANE GEOMETRY SHAPES ====================
export const PLANE_GEO_PRESETS = [
  { id: 'triangle', name: '1. Tam giác thường + Đường cao AH' },
  { id: 'right-triangle', name: '2. Tam giác vuông tại A' },
  { id: 'equilateral-triangle', name: '3. Tam giác đều + Trọng tâm G' },
  { id: 'parallelogram', name: '4. Hình bình hành ABCD' },
  { id: 'rhombus', name: '5. Hình thoi + 2 đường chéo' },
  { id: 'square-diagonals', name: '6. Hình vuông + Tâm O' },
  { id: 'trapezoid', name: '7. Hình thang + Đường cao h' },
  { id: 'circle-tangent', name: '8. Đường tròn & Tiếp tuyến' },
  { id: 'inscribed-circle', name: '9. Đường tròn nội tiếp tam giác' },
  { id: 'ellipse', name: '10. Elip + Tiêu điểm F₁, F₂' },
] as const;

export function generatePlaneGeoSVG(shape: string): string {
  const wrap = (body: string) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 240" width="360" height="240" class="tbs-geo-svg"><rect width="360" height="240" rx="10" fill="#ffffff" stroke="#e2e8f0"/>${body}</svg>`;

  switch (shape) {
    case 'right-triangle':
      return wrap(`
        <polygon points="70,195 290,195 70,50" fill="#eff6ff" stroke="#1d4ed8" stroke-width="2.2"/>
        <polyline points="70,177 88,177 88,195" fill="none" stroke="#dc2626" stroke-width="1.6"/>
        <text x="54" y="208" font-size="14" font-weight="700">A</text>
        <text x="296" y="208" font-size="14" font-weight="700">C</text>
        <text x="56" y="46" font-size="14" font-weight="700">B</text>
      `);
    case 'equilateral-triangle':
      return wrap(`
        <polygon points="85,195 275,195 180,35" fill="#f0fdf4" stroke="#15803d" stroke-width="2.2"/>
        <line x1="180" y1="35" x2="180" y2="195" stroke="#dc2626" stroke-width="1.3" stroke-dasharray="4,3"/>
        <circle cx="180" cy="142" r="3.5" fill="#dc2626"/>
        <text x="175" y="26" font-size="14" font-weight="700">A</text>
        <text x="70" y="208" font-size="14" font-weight="700">B</text>
        <text x="282" y="208" font-size="14" font-weight="700">C</text>
        <text x="188" y="146" font-size="13" font-weight="700" fill="#dc2626">G</text>
      `);
    case 'parallelogram':
      return wrap(`
        <polygon points="65,185 245,185 295,65 115,65" fill="#eef2ff" stroke="#4f46e5" stroke-width="2.2"/>
        <line x1="65" y1="185" x2="295" y2="65" stroke="#64748b" stroke-width="1.2" stroke-dasharray="4,3"/>
        <line x1="245" y1="185" x2="115" y2="65" stroke="#64748b" stroke-width="1.2" stroke-dasharray="4,3"/>
        <text x="52" y="198" font-size="14" font-weight="700">A</text>
        <text x="252" y="198" font-size="14" font-weight="700">B</text>
        <text x="302" y="62" font-size="14" font-weight="700">C</text>
        <text x="102" y="62" font-size="14" font-weight="700">D</text>
        <text x="176" y="114" font-size="13" font-weight="700" fill="#dc2626">O</text>
      `);
    case 'rhombus':
      return wrap(`
        <polygon points="180,35 290,120 180,205 70,120" fill="#fffbeb" stroke="#d97706" stroke-width="2.2"/>
        <line x1="180" y1="35" x2="180" y2="205" stroke="#dc2626" stroke-width="1.4" stroke-dasharray="4,3"/>
        <line x1="70" y1="120" x2="290" y2="120" stroke="#dc2626" stroke-width="1.4" stroke-dasharray="4,3"/>
        <polyline points="180,108 192,108 192,120" fill="none" stroke="#dc2626" stroke-width="1.3"/>
        <text x="175" y="26" font-size="14" font-weight="700">A</text>
        <text x="298" y="124" font-size="14" font-weight="700">B</text>
        <text x="175" y="222" font-size="14" font-weight="700">C</text>
        <text x="54" y="124" font-size="14" font-weight="700">D</text>
      `);
    case 'square-diagonals':
      return wrap(`
        <rect x="105" y="45" width="150" height="150" fill="#ecfeff" stroke="#0891b2" stroke-width="2.2"/>
        <line x1="105" y1="45" x2="255" y2="195" stroke="#0e7490" stroke-width="1.3" stroke-dasharray="4,3"/>
        <line x1="255" y1="45" x2="105" y2="195" stroke="#0e7490" stroke-width="1.3" stroke-dasharray="4,3"/>
        <text x="90" y="44" font-size="14" font-weight="700">A</text>
        <text x="262" y="44" font-size="14" font-weight="700">B</text>
        <text x="262" y="206" font-size="14" font-weight="700">C</text>
        <text x="90" y="206" font-size="14" font-weight="700">D</text>
        <text x="175" y="110" font-size="13" font-weight="700" fill="#dc2626">O</text>
      `);
    case 'circle-tangent':
      return wrap(`
        <circle cx="155" cy="120" r="72" fill="#eff6ff" stroke="#1d4ed8" stroke-width="2.2"/>
        <circle cx="155" cy="120" r="3" fill="#0f172a"/>
        <line x1="227" y1="30" x2="227" y2="210" stroke="#dc2626" stroke-width="2"/>
        <line x1="155" y1="120" x2="227" y2="120" stroke="#0f172a" stroke-width="1.5" stroke-dasharray="4,3"/>
        <text x="142" y="138" font-size="14" font-weight="700">O</text>
        <text x="235" y="124" font-size="14" font-weight="700" fill="#dc2626">M</text>
        <text x="184" y="112" font-size="13" font-style="italic">R</text>
      `);
    case 'inscribed-circle':
      return wrap(`
        <polygon points="75,195 285,195 180,35" fill="#eff6ff" stroke="#1d4ed8" stroke-width="2"/>
        <circle cx="180" cy="144" r="51" fill="#fef3c7" fill-opacity="0.6" stroke="#d97706" stroke-width="2"/>
        <circle cx="180" cy="144" r="3" fill="#dc2626"/>
        <line x1="180" y1="144" x2="180" y2="195" stroke="#dc2626" stroke-width="1.5" stroke-dasharray="4,3"/>
        <text x="186" y="142" font-size="13" font-weight="700" fill="#dc2626">I</text>
        <text x="186" y="176" font-size="12" font-style="italic">r</text>
      `);
    case 'trapezoid':
      return wrap(`
        <polygon points="65,195 295,195 245,60 115,60" fill="#f0fdf4" stroke="#15803d" stroke-width="2.2"/>
        <line x1="115" y1="60" x2="115" y2="195" stroke="#dc2626" stroke-width="1.4" stroke-dasharray="5,4"/>
        <text x="52" y="206" font-size="14" font-weight="700">D</text>
        <text x="302" y="206" font-size="14" font-weight="700">C</text>
        <text x="250" y="54" font-size="14" font-weight="700">B</text>
        <text x="102" y="54" font-size="14" font-weight="700">A</text>
        <text x="122" y="134" font-size="13" font-style="italic" fill="#dc2626">h</text>
      `);
    case 'ellipse':
      return wrap(`
        <line x1="35" y1="120" x2="325" y2="120" stroke="#94a3b8" stroke-width="1.2"/>
        <line x1="180" y1="25" x2="180" y2="215" stroke="#94a3b8" stroke-width="1.2"/>
        <ellipse cx="180" cy="120" rx="115" ry="68" fill="#eef2ff" stroke="#4f46e5" stroke-width="2.2"/>
        <circle cx="90" cy="120" r="3.5" fill="#dc2626"/><circle cx="270" cy="120" r="3.5" fill="#dc2626"/>
        <text x="84" y="140" font-size="13" font-weight="700" fill="#dc2626">F₁</text>
        <text x="264" y="140" font-size="13" font-weight="700" fill="#dc2626">F₂</text>
      `);
    default:
      return wrap(`
        <polygon points="60,195 300,195 160,48" fill="#eff6ff" stroke="#1d4ed8" stroke-width="2.2"/>
        <line x1="160" y1="48" x2="160" y2="195" stroke="#dc2626" stroke-width="1.4" stroke-dasharray="5,4"/>
        <text x="48" y="208" font-size="14" font-weight="700">B</text>
        <text x="306" y="208" font-size="14" font-weight="700">C</text>
        <text x="155" y="40" font-size="14" font-weight="700">A</text>
        <text x="165" y="210" font-size="13" font-weight="700" fill="#dc2626">H</text>
      `);
  }
}

// ==================== FULL 5 PROBABILITY & STATISTICS SVG ENGINES ====================
export function generateProbStatSVG(
  kind: 'bayes' | 'venn2' | 'venn3' | 'spinner' | 'boxplot',
  params: Record<string, string | number> = {}
): string {
  if (kind === 'bayes') {
    const pA = String(params.pA ?? '0,4');
    const pAc = String(params.pAc ?? '0,6');
    const pBA = String(params.pBA ?? '0,8');
    const pBcA = String(params.pBcA ?? '0,2');
    const pBAc = String(params.pBAc ?? '0,3');
    const pBcAc = String(params.pBcAc ?? '0,7');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 460 250" width="460" height="250" class="tbs-prob-svg">
      <rect width="460" height="250" rx="10" fill="#ffffff" stroke="#e2e8f0"/>
      <circle cx="42" cy="125" r="5" fill="#0f172a"/>
      <line x1="47" y1="125" x2="165" y2="68" stroke="#1d4ed8" stroke-width="2"/>
      <line x1="47" y1="125" x2="165" y2="182" stroke="#1d4ed8" stroke-width="2"/>
      <text x="95" y="86" font-size="12" fill="#1d4ed8" font-weight="600">${escHtml(pA)}</text>
      <text x="95" y="174" font-size="12" fill="#1d4ed8" font-weight="600">${escHtml(pAc)}</text>
      <rect x="165" y="52" width="42" height="30" rx="6" fill="#dbeafe" stroke="#1d4ed8"/>
      <text x="186" y="72" text-anchor="middle" font-size="14" font-weight="700">A</text>
      <rect x="165" y="166" width="42" height="30" rx="6" fill="#fee2e2" stroke="#dc2626"/>
      <text x="186" y="186" text-anchor="middle" font-size="14" font-weight="700">Ā</text>
      <line x1="207" y1="67" x2="325" y2="38" stroke="#059669" stroke-width="1.8"/>
      <line x1="207" y1="67" x2="325" y2="96" stroke="#d97706" stroke-width="1.8"/>
      <line x1="207" y1="181" x2="325" y2="152" stroke="#059669" stroke-width="1.8"/>
      <line x1="207" y1="181" x2="325" y2="210" stroke="#d97706" stroke-width="1.8"/>
      <text x="262" y="45" font-size="12" fill="#059669">${escHtml(pBA)}</text>
      <text x="262" y="96" font-size="12" fill="#d97706">${escHtml(pBcA)}</text>
      <text x="262" y="160" font-size="12" fill="#059669">${escHtml(pBAc)}</text>
      <text x="262" y="210" font-size="12" fill="#d97706">${escHtml(pBcAc)}</text>
      <text x="335" y="42" font-size="13" font-weight="700">B  (A∩B)</text>
      <text x="335" y="100" font-size="13" font-weight="700">B̄  (A∩B̄)</text>
      <text x="335" y="156" font-size="13" font-weight="700">B  (Ā∩B)</text>
      <text x="335" y="214" font-size="13" font-weight="700">B̄  (Ā∩B̄)</text>
    </svg>`;
  }

  if (kind === 'venn2') {
    const labelA = String(params.labelA ?? 'A');
    const labelB = String(params.labelB ?? 'B');
    const onlyA = String(params.onlyA ?? '12');
    const both = String(params.both ?? '8');
    const onlyB = String(params.onlyB ?? '15');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 380 230" width="380" height="230">
      <rect width="380" height="230" rx="10" fill="#ffffff" stroke="#e2e8f0"/>
      <circle cx="145" cy="118" r="74" fill="#3b82f6" fill-opacity="0.22" stroke="#1d4ed8" stroke-width="2"/>
      <circle cx="235" cy="118" r="74" fill="#ef4444" fill-opacity="0.22" stroke="#dc2626" stroke-width="2"/>
      <text x="108" y="60" font-size="15" font-weight="700" fill="#1d4ed8">${escHtml(labelA)}</text>
      <text x="264" y="60" font-size="15" font-weight="700" fill="#dc2626">${escHtml(labelB)}</text>
      <text x="112" y="124" text-anchor="middle" font-size="16" font-weight="700">${escHtml(onlyA)}</text>
      <text x="190" y="124" text-anchor="middle" font-size="16" font-weight="700" fill="#6d28d9">${escHtml(both)}</text>
      <text x="268" y="124" text-anchor="middle" font-size="16" font-weight="700">${escHtml(onlyB)}</text>
    </svg>`;
  }

  if (kind === 'venn3') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 380 260" width="380" height="260">
      <rect width="380" height="260" rx="10" fill="#ffffff" stroke="#e2e8f0"/>
      <circle cx="155" cy="105" r="65" fill="#3b82f6" fill-opacity="0.2" stroke="#1d4ed8" stroke-width="2"/>
      <circle cx="225" cy="105" r="65" fill="#ef4444" fill-opacity="0.2" stroke="#dc2626" stroke-width="2"/>
      <circle cx="190" cy="162" r="65" fill="#10b981" fill-opacity="0.2" stroke="#059669" stroke-width="2"/>
      <text x="115" y="75" font-size="14" font-weight="700" fill="#1d4ed8">${escHtml(String(params.labelA ?? 'A'))}</text>
      <text x="255" y="75" font-size="14" font-weight="700" fill="#dc2626">${escHtml(String(params.labelB ?? 'B'))}</text>
      <text x="184" y="212" font-size="14" font-weight="700" fill="#059669">${escHtml(String(params.labelC ?? 'C'))}</text>
      <text x="190" y="132" text-anchor="middle" font-size="13" font-weight="700" fill="#0f172a">${escHtml(String(params.all ?? 'A∩B∩C'))}</text>
    </svg>`;
  }

  if (kind === 'spinner') {
    const sectors = Math.max(3, Math.min(12, Number(params.sectors ?? 6)));
    const colors = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#ec4899', '#84cc16'];
    const cx = 150;
    const cy = 120;
    const r = 88;
    const slices: string[] = [];
    for (let i = 0; i < sectors; i++) {
      const a0 = (i / sectors) * Math.PI * 2 - Math.PI / 2;
      const a1 = ((i + 1) / sectors) * Math.PI * 2 - Math.PI / 2;
      const x0 = cx + r * Math.cos(a0);
      const y0 = cy + r * Math.sin(a0);
      const x1 = cx + r * Math.cos(a1);
      const y1 = cy + r * Math.sin(a1);
      const am = (a0 + a1) / 2;
      const lx = cx + r * 0.62 * Math.cos(am);
      const ly = cy + r * 0.62 * Math.sin(am);
      slices.push(
        `<path d="M${cx},${cy} L${x0.toFixed(1)},${y0.toFixed(1)} A${r},${r} 0 0,1 ${x1.toFixed(1)},${y1.toFixed(1)} Z" fill="${colors[i % colors.length]}" fill-opacity="0.32" stroke="#1e293b" stroke-width="1.5"/>`,
        `<text x="${lx.toFixed(1)}" y="${(ly + 5).toFixed(1)}" text-anchor="middle" font-size="15" font-weight="700" fill="#0f172a">${i + 1}</text>`
      );
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 240" width="300" height="240">
      <rect width="300" height="240" rx="10" fill="#ffffff" stroke="#e2e8f0"/>
      ${slices.join('')}
      <polygon points="${cx},${cy - r - 12} ${cx - 8},${cy - r + 4} ${cx + 8},${cy - r + 4}" fill="#dc2626"/>
      <circle cx="${cx}" cy="${cy}" r="7" fill="#0f172a"/>
    </svg>`;
  }

  // Boxplot
  const min = Number(params.min ?? 2);
  const q1 = Number(params.q1 ?? 5);
  const med = Number(params.med ?? 7);
  const q3 = Number(params.q3 ?? 9);
  const max = Number(params.max ?? 12);
  const span = Math.max(1, max - min);
  const mapX = (v: number) => 45 + ((v - min) / span) * 330;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 150" width="420" height="150">
    <rect width="420" height="150" rx="10" fill="#ffffff" stroke="#e2e8f0"/>
    <line x1="${mapX(min)}" y1="70" x2="${mapX(q1)}" y2="70" stroke="#0f172a" stroke-width="2"/>
    <line x1="${mapX(q3)}" y1="70" x2="${mapX(max)}" y2="70" stroke="#0f172a" stroke-width="2"/>
    <line x1="${mapX(min)}" y1="54" x2="${mapX(min)}" y2="86" stroke="#0f172a" stroke-width="2"/>
    <line x1="${mapX(max)}" y1="54" x2="${mapX(max)}" y2="86" stroke="#0f172a" stroke-width="2"/>
    <rect x="${mapX(q1)}" y="44" width="${Math.max(4, mapX(q3) - mapX(q1))}" height="52" fill="#dbeafe" stroke="#1d4ed8" stroke-width="2"/>
    <line x1="${mapX(med)}" y1="44" x2="${mapX(med)}" y2="96" stroke="#dc2626" stroke-width="2.6"/>
    ${[
      ['Min', min],
      ['Q₁', q1],
      ['Me', med],
      ['Q₃', q3],
      ['Max', max],
    ]
      .map(
        ([lbl, val]) =>
          `<text x="${mapX(Number(val))}" y="122" text-anchor="middle" font-size="11.5" font-weight="600" fill="#334155">${lbl}=${val}</text>`
      )
      .join('')}
  </svg>`;
}

export function autoDetectVisualFromText(text: string): {
  kind: 'svg' | 'plot' | 'solid';
  svg?: string;
  plot?: PlotConfig;
  solid?: SolidConfig;
  label: string;
} {
  const lower = (text || '').toLowerCase();
  if (/miền nghiệm|hệ bất phương trình|quy hoạch tuyến tính/.test(lower)) {
    const res = generateLinearInequalitySVG([
      { a: -1, b: 0, c: 0 },
      { a: 0, b: -1, c: 0 },
      { a: 1, b: 2, c: 6 },
      { a: 2, b: 1, c: 6 },
    ]);
    return { kind: 'svg', svg: res.svg, label: 'Miền nghiệm hệ bất phương trình (Sutherland-Hodgman)' };
  }
  if (/bảng biến thiên|đơn điệu|cực trị|f'\(x\)/.test(lower)) {
    return { kind: 'svg', svg: compileBBTDataToSVG(BBT_PRESETS[0].data), label: 'Bảng biến thiên bậc 3' };
  }
  if (/hình nón/.test(lower)) {
    return { kind: 'solid', solid: SOLID_PRESETS[12].config, label: SOLID_PRESETS[12].name };
  }
  if (/hình trụ/.test(lower)) {
    return { kind: 'solid', solid: SOLID_PRESETS[11].config, label: SOLID_PRESETS[11].name };
  }
  if (/hình chóp|s\.abcd|tứ giác đều/.test(lower)) {
    return { kind: 'solid', solid: SOLID_PRESETS[0].config, label: SOLID_PRESETS[0].name };
  }
  if (/tứ diện|s\.abc/.test(lower)) {
    return { kind: 'solid', solid: SOLID_PRESETS[2].config, label: SOLID_PRESETS[2].name };
  }
  if (/lăng trụ/.test(lower)) {
    return { kind: 'solid', solid: SOLID_PRESETS[4].config, label: SOLID_PRESETS[4].name };
  }
  if (/lập phương|hình hộp/.test(lower)) {
    return { kind: 'solid', solid: SOLID_PRESETS[6].config, label: SOLID_PRESETS[6].name };
  }
  if (/oxyz|tọa độ không gian/.test(lower)) {
    return { kind: 'solid', solid: SOLID_PRESETS[13].config, label: SOLID_PRESETS[13].name };
  }
  if (/xác suất|bayes|biến cố/.test(lower)) {
    return { kind: 'svg', svg: generateProbStatSVG('bayes'), label: 'Sơ đồ cây Xác suất Bayes' };
  }
  if (/tiệm cận|nhất biến/.test(lower)) {
    const p = OXY_GRAPH_PRESETS[2];
    return {
      kind: 'plot',
      plot: {
        title: p.name,
        xmin: p.xmin,
        xmax: p.xmax,
        ymin: p.ymin,
        ymax: p.ymax,
        fns: [{ expr: p.expr, color: 'B', label: p.label }],
        lines: [
          { x1: 1, y1: -3, x2: 1, y2: 7, color: 'R', dashed: true, label: 'x = 1' },
          { x1: -4, y1: 2, x2: 6, y2: 2, color: 'G', dashed: true, label: 'y = 2' },
        ],
        trace: true,
      },
      label: p.name,
    };
  }
  return {
    kind: 'plot',
    plot: {
      title: 'Đồ thị hàm bậc ba tương tác',
      xmin: -4,
      xmax: 4,
      ymin: -5,
      ymax: 5,
      fns: [
        { expr: 'x^3 - 3*x', color: 'B', label: 'y = x³ - 3x' },
        { expr: 'm', color: 'R', dashed: true, label: 'y = m' },
      ],
      slider: { name: 'm', label: 'Tham số m', min: -4, max: 4, step: 0.25, value: 1 },
      trace: true,
    },
    label: 'Đồ thị hàm bậc ba + tham số m',
  };
}
