export type StrokeStyle = 'solid' | 'dashed' | 'dotted' | 'dashdot';
export type GridMode = 'dot' | 'grid' | 'lined' | 'none';
export type BoardTheme = 'light' | 'chalkboard' | 'dark';

export type Shape2DTool = 'rect' | 'ellipse' | 'triangle' | 'right_triangle' | 'parallelogram' | 'diamond';
export type Shape3DTool = 'cube' | 'pyramid' | 'cylinder' | 'cone' | 'sphere';
export type AxesTool = 'oxy' | 'oxyz';

export type ToolType =
  | 'select'
  | 'pan'
  | 'pen'
  | 'highlighter'
  | 'laser'
  | 'eraser'
  | 'line'
  | 'arrow'
  | 'double_arrow'
  | Shape2DTool
  | Shape3DTool
  | AxesTool
  | 'text'
  | 'formula'
  | 'sticky'
  | 'mindmap'
  | 'connector';

export type WBObjectType = Exclude<ToolType, 'select' | 'pan' | 'laser' | 'eraser'> | 'image';

export interface WBObject {
  id: string;
  type: WBObjectType;
  x: number;
  y: number;
  w?: number;
  h?: number;
  x2?: number;
  y2?: number;
  points?: Array<{ x: number; y: number }>;
  color: string;
  size: number;
  strokeStyle?: StrokeStyle;
  fill?: boolean;
  text?: string;
  dataUrl?: string;
  parentId?: string;
  fromId?: string;
  toId?: string;
}

export interface WBTab {
  id: string;
  title: string;
  objects: WBObject[];
  gridMode: GridMode;
  boardTheme: BoardTheme;
}

export interface Bounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type ResizeHandle = 'nw' | 'ne' | 'sw' | 'se' | 'start' | 'end';

export const GRID_STEP = 28;

export const BOARD_THEMES: Record<
  BoardTheme,
  {
    label: string;
    bg: string;
    dotColor: string;
    gridColor: string;
    defaultText: string;
  }
> = {
  light: {
    label: 'Bảng trắng',
    bg: '#fafafa',
    dotColor: '#cbd5e1',
    gridColor: '#e2e8f0',
    defaultText: '#0f172a',
  },
  chalkboard: {
    label: 'Bảng xanh lớp học',
    bg: '#133827',
    dotColor: 'rgba(255,255,255,0.22)',
    gridColor: 'rgba(255,255,255,0.10)',
    defaultText: '#ffffff',
  },
  dark: {
    label: 'Bảng tối',
    bg: '#0f172a',
    dotColor: 'rgba(148,163,184,0.28)',
    gridColor: 'rgba(148,163,184,0.12)',
    defaultText: '#f8fafc',
  },
};

export const PALETTE_COLORS = [
  '#0f172a',
  '#ffffff',
  '#2563eb',
  '#dc2626',
  '#059669',
  '#d97706',
  '#7c3aed',
  '#ec4899',
  '#06b6d4',
];

export const STROKE_STYLE_OPTIONS: Array<{ id: StrokeStyle; label: string; dashPreview: string }> = [
  { id: 'solid', label: 'Nét liền', dashPreview: '' },
  { id: 'dashed', label: 'Nét đứt (D)', dashPreview: '6,4' },
  { id: 'dotted', label: 'Nét chấm', dashPreview: '1.5,3.5' },
  { id: 'dashdot', label: 'Nét gạch chấm', dashPreview: '7,3,1.5,3' },
];

export const QUICK_MATH_SYMBOLS = [
  'α', 'β', 'γ', 'Δ', 'π', '∞', '±', '×', '÷',
  '≤', '≥', '≠', '≈', '≡', '√', '∫', '∑',
  '⊥', '∥', '∠', '°', '∈', '∉', '⊂', '∪', '∩', '⇒', '⇔', '→', '²', '³',
];

export const QUICK_LATEX_TEMPLATES: Array<{ label: string; latex: string }> = [
  { label: 'Phân số', latex: '\\frac{a}{b}' },
  { label: 'Căn bậc 2', latex: '\\sqrt{x^2 + 1}' },
  { label: 'Tích phân', latex: '\\int_{a}^{b} f(x)\\,dx' },
  { label: 'Giới hạn', latex: '\\lim_{x \\to +\\infty} f(x)' },
  { label: 'Vectơ', latex: '\\overrightarrow{AB} + \\overrightarrow{BC} = \\overrightarrow{AC}' },
  { label: 'Hệ PT', latex: '\\begin{cases} x + y = 5 \\\\ 2x - y = 1 \\end{cases}' },
  { label: 'Đạo hàm', latex: "f'(x) = 3x^2 - 6x + 2" },
  { label: 'Logarit', latex: '\\log_{a} b = \\frac{\\ln b}{\\ln a}' },
];

/**
 * Returns CanvasRenderingContext2D dash array scaled gently by stroke width.
 */
export function getLineDashPattern(style: StrokeStyle | undefined, strokeSize: number): number[] {
  const s = Math.max(1, strokeSize);
  switch (style) {
    case 'dashed':
      return [Math.max(8, s * 3.5), Math.max(5, s * 2.2)];
    case 'dotted':
      return [Math.max(1, s * 0.5), Math.max(5, s * 2.4)];
    case 'dashdot':
      return [Math.max(10, s * 4), Math.max(4, s * 1.8), Math.max(1.5, s * 0.6), Math.max(4, s * 1.8)];
    case 'solid':
    default:
      return [];
  }
}

export function snapToGridPoint(x: number, y: number, enabled: boolean, step = GRID_STEP): { x: number; y: number } {
  if (!enabled) return { x, y };
  return {
    x: Math.round(x / step) * step,
    y: Math.round(y / step) * step,
  };
}

/**
 * Locks a line/vector endpoint to the nearest 15-degree multiple when Shift is held.
 */
export function snapAngle(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  stepDeg = 15
): { x: number; y: number; angleDeg: number; length: number } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  if (dist < 1e-6) return { x: x2, y: y2, angleDeg: 0, length: 0 };
  const rawAngle = Math.atan2(dy, dx);
  const stepRad = (stepDeg * Math.PI) / 180;
  const snapped = Math.round(rawAngle / stepRad) * stepRad;
  const deg = Math.round(((-snapped * 180) / Math.PI + 360) % 360);
  return {
    x: x1 + dist * Math.cos(snapped),
    y: y1 + dist * Math.sin(snapped),
    angleDeg: deg,
    length: dist,
  };
}

export function isLineLike(type: WBObjectType): boolean {
  return type === 'line' || type === 'arrow' || type === 'double_arrow' || type === 'connector';
}

export function isConnectableType(type: WBObjectType): boolean {
  return (
    type === 'rect' ||
    type === 'ellipse' ||
    type === 'triangle' ||
    type === 'right_triangle' ||
    type === 'parallelogram' ||
    type === 'diamond' ||
    type === 'sticky' ||
    type === 'mindmap' ||
    type === 'text' ||
    type === 'formula'
  );
}

/**
 * Computes accurate world-space bounding box for any whiteboard object.
 */
export function getObjectBounds(o: WBObject, allObjects?: WBObject[]): Bounds {
  if (o.type === 'pen' || o.type === 'highlighter') {
    const pts = o.points || [];
    if (pts.length === 0) return { x: o.x, y: o.y, w: 10, h: 10 };
    let minX = pts[0].x;
    let maxX = pts[0].x;
    let minY = pts[0].y;
    let maxY = pts[0].y;
    for (const p of pts) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    return { x: minX, y: minY, w: Math.max(8, maxX - minX), h: Math.max(8, maxY - minY) };
  }

  if (isLineLike(o.type)) {
    const pts = o.type === 'connector' && allObjects ? resolveConnectorEndpoints(o, allObjects) : {
      x1: o.x,
      y1: o.y,
      x2: o.x2 ?? o.x,
      y2: o.y2 ?? o.y,
    };
    const minX = Math.min(pts.x1, pts.x2);
    const minY = Math.min(pts.y1, pts.y2);
    return {
      x: minX,
      y: minY,
      w: Math.max(4, Math.abs(pts.x2 - pts.x1)),
      h: Math.max(4, Math.abs(pts.y2 - pts.y1)),
    };
  }

  if (o.type === 'text') {
    const lines = (o.text || '').split('\n');
    const fontSize = Math.max(14, o.size * 5);
    const maxChars = Math.max(3, ...lines.map((l) => l.length));
    const estW = Math.max(60, maxChars * fontSize * 0.58);
    const estH = Math.max(fontSize + 8, lines.length * (fontSize * 1.35));
    return { x: o.x, y: o.y - fontSize * 0.85, w: o.w || estW, h: o.h || estH };
  }

  if (o.type === 'formula') {
    return { x: o.x, y: o.y, w: o.w || 180, h: o.h || 56 };
  }

  const rawW = o.w ?? (o.type === 'sticky' ? 180 : o.type === 'mindmap' ? 150 : 120);
  const rawH = o.h ?? (o.type === 'sticky' ? 110 : o.type === 'mindmap' ? 44 : 80);
  const x = rawW >= 0 ? o.x : o.x + rawW;
  const y = rawH >= 0 ? o.y : o.y + rawH;
  return { x, y, w: Math.abs(rawW), h: Math.abs(rawH) };
}

export function resolveConnectorEndpoints(
  conn: WBObject,
  allObjects: WBObject[]
): { x1: number; y1: number; x2: number; y2: number } {
  const fromObj = conn.fromId ? allObjects.find((o) => o.id === conn.fromId) : undefined;
  const toObj = conn.toId ? allObjects.find((o) => o.id === conn.toId) : undefined;

  let x1 = conn.x;
  let y1 = conn.y;
  let x2 = conn.x2 ?? conn.x + 100;
  let y2 = conn.y2 ?? conn.y;

  const anchorOnBox = (b: Bounds, towardX: number, towardY: number) => {
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    const dx = towardX - cx;
    const dy = towardY - cy;
    if (Math.abs(dx) * b.h > Math.abs(dy) * b.w) {
      return { x: dx >= 0 ? b.x + b.w : b.x, y: cy };
    }
    return { x: cx, y: dy >= 0 ? b.y + b.h : b.y };
  };

  if (fromObj && toObj) {
    const fb = getObjectBounds(fromObj);
    const tb = getObjectBounds(toObj);
    const a = anchorOnBox(fb, tb.x + tb.w / 2, tb.y + tb.h / 2);
    const b = anchorOnBox(tb, fb.x + fb.w / 2, fb.y + fb.h / 2);
    x1 = a.x;
    y1 = a.y;
    x2 = b.x;
    y2 = b.y;
  } else if (fromObj) {
    const fb = getObjectBounds(fromObj);
    const a = anchorOnBox(fb, x2, y2);
    x1 = a.x;
    y1 = a.y;
  } else if (toObj) {
    const tb = getObjectBounds(toObj);
    const b = anchorOnBox(tb, x1, y1);
    x2 = b.x;
    y2 = b.y;
  }

  return { x1, y1, x2, y2 };
}

function pointToSegmentDist(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export function hitTestObject(
  wx: number,
  wy: number,
  objects: WBObject[],
  tolerance = 12
): WBObject | undefined {
  for (let i = objects.length - 1; i >= 0; i--) {
    const o = objects[i];
    if (o.points?.length) {
      if (o.points.length === 1) {
        if (Math.hypot(o.points[0].x - wx, o.points[0].y - wy) <= tolerance + o.size) return o;
      } else {
        for (let k = 0; k < o.points.length - 1; k++) {
          const d = pointToSegmentDist(
            wx,
            wy,
            o.points[k].x,
            o.points[k].y,
            o.points[k + 1].x,
            o.points[k + 1].y
          );
          if (d <= tolerance + o.size) return o;
        }
      }
      continue;
    }

    if (isLineLike(o.type)) {
      const pts =
        o.type === 'connector'
          ? resolveConnectorEndpoints(o, objects)
          : { x1: o.x, y1: o.y, x2: o.x2 ?? o.x, y2: o.y2 ?? o.y };
      const d = pointToSegmentDist(wx, wy, pts.x1, pts.y1, pts.x2, pts.y2);
      if (d <= tolerance + o.size) return o;
      continue;
    }

    const b = getObjectBounds(o, objects);
    if (wx >= b.x - tolerance && wx <= b.x + b.w + tolerance && wy >= b.y - tolerance && wy <= b.y + b.h + tolerance) {
      return o;
    }
  }
  return undefined;
}

export function getHandlePositions(o: WBObject, allObjects: WBObject[]): Array<{ id: ResizeHandle; x: number; y: number }> {
  if (o.type === 'pen' || o.type === 'highlighter' || o.type === 'text' || o.type === 'connector') {
    return [];
  }
  if (o.type === 'line' || o.type === 'arrow' || o.type === 'double_arrow') {
    return [
      { id: 'start', x: o.x, y: o.y },
      { id: 'end', x: o.x2 ?? o.x, y: o.y2 ?? o.y },
    ];
  }
  const b = getObjectBounds(o, allObjects);
  return [
    { id: 'nw', x: b.x, y: b.y },
    { id: 'ne', x: b.x + b.w, y: b.y },
    { id: 'sw', x: b.x, y: b.y + b.h },
    { id: 'se', x: b.x + b.w, y: b.y + b.h },
  ];
}

export function hitTestHandle(
  wx: number,
  wy: number,
  o: WBObject,
  allObjects: WBObject[],
  zoom: number
): ResizeHandle | null {
  const handles = getHandlePositions(o, allObjects);
  const r = 10 / Math.max(0.25, zoom);
  for (const h of handles) {
    if (Math.hypot(h.x - wx, h.y - wy) <= r) return h.id;
  }
  return null;
}

function drawArrowhead(ctx: CanvasRenderingContext2D, fromX: number, fromY: number, toX: number, toY: number, size: number) {
  const ang = Math.atan2(toY - fromY, toX - fromX);
  const headLen = Math.max(10, size * 3.8);
  ctx.save();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(toX, toY);
  ctx.lineTo(toX - headLen * Math.cos(ang - 0.38), toY - headLen * Math.sin(ang - 0.38));
  ctx.lineTo(toX - headLen * Math.cos(ang + 0.38), toY - headLen * Math.sin(ang + 0.38));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawNormalizedBox(o: WBObject): { x: number; y: number; w: number; h: number } {
  const rawW = o.w || 0;
  const rawH = o.h || 0;
  return {
    x: rawW >= 0 ? o.x : o.x + rawW,
    y: rawH >= 0 ? o.y : o.y + rawH,
    w: Math.abs(rawW),
    h: Math.abs(rawH),
  };
}

/**
 * Draws an enhanced Oxy coordinate system with arrowheads and tick marks.
 */
export function drawOxyAxes(ctx: CanvasRenderingContext2D, o: WBObject) {
  const { x, y, w, h } = drawNormalizedBox({ ...o, w: o.w || 240, h: o.h || 190 });
  const mx = x + w / 2;
  const my = y + h / 2;
  const tickStep = 28;
  ctx.lineWidth = Math.max(1.8, o.size * 0.75);
  ctx.setLineDash(getLineDashPattern(o.strokeStyle, o.size));

  // X-axis
  ctx.beginPath();
  ctx.moveTo(x, my);
  ctx.lineTo(x + w, my);
  ctx.stroke();

  // Y-axis
  ctx.beginPath();
  ctx.moveTo(mx, y + h);
  ctx.lineTo(mx, y);
  ctx.stroke();

  // Tick marks
  ctx.save();
  ctx.setLineDash([]);
  ctx.lineWidth = Math.max(1.2, o.size * 0.5);
  for (let tx = mx + tickStep; tx < x + w - 16; tx += tickStep) {
    ctx.beginPath();
    ctx.moveTo(tx, my - 4);
    ctx.lineTo(tx, my + 4);
    ctx.stroke();
  }
  for (let tx = mx - tickStep; tx > x + 10; tx -= tickStep) {
    ctx.beginPath();
    ctx.moveTo(tx, my - 4);
    ctx.lineTo(tx, my + 4);
    ctx.stroke();
  }
  for (let ty = my - tickStep; ty > y + 16; ty -= tickStep) {
    ctx.beginPath();
    ctx.moveTo(mx - 4, ty);
    ctx.lineTo(mx + 4, ty);
    ctx.stroke();
  }
  for (let ty = my + tickStep; ty < y + h - 10; ty += tickStep) {
    ctx.beginPath();
    ctx.moveTo(mx - 4, ty);
    ctx.lineTo(mx + 4, ty);
    ctx.stroke();
  }

  // Arrowheads
  drawArrowhead(ctx, x, my, x + w, my, Math.max(2.6, o.size * 0.8));
  drawArrowhead(ctx, mx, y + h, mx, y, Math.max(2.6, o.size * 0.8));

  ctx.font = 'italic bold 16px "Times New Roman", serif';
  ctx.fillText('x', x + w - 12, my + 18);
  ctx.fillText('y', mx + 10, y + 14);
  ctx.fillText('O', mx - 18, my + 18);
  ctx.restore();
}

/**
 * Draws a 3D Oxyz coordinate system (standard oblique cabinet projection for Vietnamese Grade 12 Math).
 */
export function drawOxyzAxes(ctx: CanvasRenderingContext2D, o: WBObject) {
  const { x, y, w, h } = drawNormalizedBox({ ...o, w: o.w || 240, h: o.h || 220 });
  const ox = x + w * 0.36;
  const oy = y + h * 0.56;
  const yEndX = x + w - 8;
  const zEndY = y + 8;
  const xEndX = x + 12;
  const xEndY = y + h - 10;

  ctx.lineWidth = Math.max(1.8, o.size * 0.75);
  ctx.setLineDash(getLineDashPattern(o.strokeStyle, o.size));

  // Oz (vertical up)
  ctx.beginPath();
  ctx.moveTo(ox, oy);
  ctx.lineTo(ox, zEndY);
  ctx.stroke();

  // Oy (horizontal right)
  ctx.beginPath();
  ctx.moveTo(ox, oy);
  ctx.lineTo(yEndX, oy);
  ctx.stroke();

  // Ox (oblique down-left)
  ctx.beginPath();
  ctx.moveTo(ox, oy);
  ctx.lineTo(xEndX, xEndY);
  ctx.stroke();

  // Arrowheads & labels
  ctx.save();
  ctx.setLineDash([]);
  const ahSize = Math.max(2.6, o.size * 0.8);
  drawArrowhead(ctx, ox, oy, ox, zEndY, ahSize);
  drawArrowhead(ctx, ox, oy, yEndX, oy, ahSize);
  drawArrowhead(ctx, ox, oy, xEndX, xEndY, ahSize);

  ctx.font = 'italic bold 16px "Times New Roman", serif';
  ctx.fillText('z', ox + 10, zEndY + 12);
  ctx.fillText('y', yEndX - 10, oy + 18);
  ctx.fillText('x', xEndX - 4, xEndY - 12);
  ctx.fillText('O', ox - 18, oy - 6);
  ctx.restore();
}

/**
 * Draws spatial 3D geometry primitives with automatic hidden-edge dashed rendering.
 */
export function draw3DShape(ctx: CanvasRenderingContext2D, o: WBObject) {
  const { x, y, w, h } = drawNormalizedBox(o);
  if (w < 4 || h < 4) return;
  const hiddenDash = [Math.max(6, o.size * 2.6), Math.max(5, o.size * 2)];
  const mainDash = getLineDashPattern(o.strokeStyle, o.size);

  if (o.type === 'cube') {
    const dx = Math.min(w * 0.28, 60);
    const dy = Math.min(h * 0.25, 48);
    const fw = w - dx;
    const fh = h - dy;

    // Front face (x, y+dy, fw, fh) and Back face (x+dx, y, fw, fh)
    if (o.fill) {
      ctx.save();
      ctx.globalAlpha = 0.12;
      ctx.beginPath();
      ctx.moveTo(x, y + dy);
      ctx.lineTo(x + dx, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w, y + fh);
      ctx.lineTo(x + fw, y + h);
      ctx.lineTo(x, y + h);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Hidden edges (dashed)
    ctx.save();
    ctx.setLineDash(hiddenDash);
    ctx.beginPath();
    ctx.moveTo(x + dx, y);
    ctx.lineTo(x + dx, y + fh);
    ctx.lineTo(x + w, y + fh);
    ctx.moveTo(x + dx, y + fh);
    ctx.lineTo(x, y + h);
    ctx.stroke();
    ctx.restore();

    // Visible edges
    ctx.save();
    ctx.setLineDash(mainDash);
    ctx.strokeRect(x, y + dy, fw, fh);
    ctx.beginPath();
    ctx.moveTo(x, y + dy);
    ctx.lineTo(x + dx, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + fw, y + dy);
    ctx.moveTo(x + w, y);
    ctx.lineTo(x + w, y + fh);
    ctx.lineTo(x + fw, y + h);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (o.type === 'pyramid') {
    const sx = x + w * 0.45;
    const sy = y;
    const skew = w * 0.24;
    const baseTopY = y + h * 0.72;
    const baseBotY = y + h;
    // Base vertices: A (back-left), B (front-left), C (front-right), D (back-right)
    const A = { x: x + skew, y: baseTopY };
    const B = { x: x, y: baseBotY };
    const C = { x: x + w - skew, y: baseBotY };
    const D = { x: x + w, y: baseTopY };

    if (o.fill) {
      ctx.save();
      ctx.globalAlpha = 0.12;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(B.x, B.y);
      ctx.lineTo(C.x, C.y);
      ctx.lineTo(D.x, D.y);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Hidden edges: SA, AB, AD
    ctx.save();
    ctx.setLineDash(hiddenDash);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(A.x, A.y);
    ctx.moveTo(B.x, B.y);
    ctx.lineTo(A.x, A.y);
    ctx.lineTo(D.x, D.y);
    ctx.stroke();
    ctx.restore();

    // Visible edges: SB, SC, SD, BC, CD
    ctx.save();
    ctx.setLineDash(mainDash);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(B.x, B.y);
    ctx.lineTo(C.x, C.y);
    ctx.lineTo(D.x, D.y);
    ctx.lineTo(sx, sy);
    ctx.moveTo(sx, sy);
    ctx.lineTo(C.x, C.y);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (o.type === 'cylinder') {
    const rx = w / 2;
    const ry = Math.min(h * 0.18, rx * 0.42, 34);
    const cx = x + rx;
    const topY = y + ry;
    const botY = y + h - ry;

    if (o.fill) {
      ctx.save();
      ctx.globalAlpha = 0.12;
      ctx.beginPath();
      ctx.ellipse(cx, topY, rx, ry, 0, Math.PI, Math.PI * 2);
      ctx.lineTo(x + w, botY);
      ctx.ellipse(cx, botY, rx, ry, 0, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Bottom back arc (dashed)
    ctx.save();
    ctx.setLineDash(hiddenDash);
    ctx.beginPath();
    ctx.ellipse(cx, botY, rx, ry, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Top ellipse, sides, bottom front arc (solid / mainDash)
    ctx.save();
    ctx.setLineDash(mainDash);
    ctx.beginPath();
    ctx.ellipse(cx, topY, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, topY);
    ctx.lineTo(x, botY);
    ctx.moveTo(x + w, topY);
    ctx.lineTo(x + w, botY);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(cx, botY, rx, ry, 0, 0, Math.PI);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (o.type === 'cone') {
    const rx = w / 2;
    const ry = Math.min(h * 0.18, rx * 0.42, 34);
    const cx = x + rx;
    const botY = y + h - ry;

    if (o.fill) {
      ctx.save();
      ctx.globalAlpha = 0.12;
      ctx.beginPath();
      ctx.moveTo(cx, y);
      ctx.lineTo(x + w, botY);
      ctx.ellipse(cx, botY, rx, ry, 0, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Hidden back arc + height axis
    ctx.save();
    ctx.setLineDash(hiddenDash);
    ctx.beginPath();
    ctx.ellipse(cx, botY, rx, ry, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, y);
    ctx.lineTo(cx, botY);
    ctx.stroke();
    ctx.restore();

    // Visible sides + front base arc
    ctx.save();
    ctx.setLineDash(mainDash);
    ctx.beginPath();
    ctx.moveTo(cx, y);
    ctx.lineTo(x, botY);
    ctx.moveTo(cx, y);
    ctx.lineTo(x + w, botY);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(cx, botY, rx, ry, 0, 0, Math.PI);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (o.type === 'sphere') {
    const r = Math.min(w, h) / 2;
    const cx = x + w / 2;
    const cy = y + h / 2;
    const ry = r * 0.34;

    if (o.fill) {
      ctx.save();
      ctx.globalAlpha = 0.12;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Back equator arc (dashed)
    ctx.save();
    ctx.setLineDash(hiddenDash);
    ctx.beginPath();
    ctx.ellipse(cx, cy, r, ry, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Outer circle + front equator arc
    ctx.save();
    ctx.setLineDash(mainDash);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(cx, cy, r, ry, 0, 0, Math.PI);
    ctx.stroke();
    ctx.restore();
  }
}

/**
 * Draws a single whiteboard object on a 2D Canvas context (in world coordinates).
 */
export function drawWhiteboardObject(
  ctx: CanvasRenderingContext2D,
  o: WBObject,
  allObjects: WBObject[],
  imgCache: Map<string, HTMLImageElement>,
  onImageLoad: () => void
) {
  ctx.save();
  ctx.strokeStyle = o.color;
  ctx.fillStyle = o.color;
  ctx.lineWidth = o.size;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const dash = getLineDashPattern(o.strokeStyle, o.size);
  if (o.type !== 'highlighter' && o.type !== 'sticky' && o.type !== 'mindmap') {
    ctx.setLineDash(dash);
  }

  if (o.type === 'pen' || o.type === 'highlighter') {
    if (o.type === 'highlighter') {
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = o.size * 4;
      ctx.setLineDash([]);
    }
    const pts = o.points || [];
    if (pts.length === 1) {
      ctx.beginPath();
      ctx.arc(pts[0].x, pts[0].y, Math.max(1.2, o.size / 2), 0, Math.PI * 2);
      ctx.fill();
    } else if (pts.length > 1) {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length - 1; i++) {
        const mx = (pts[i].x + pts[i + 1].x) / 2;
        const my = (pts[i].y + pts[i + 1].y) / 2;
        ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
      }
      ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
      ctx.stroke();
    }
  } else if (o.type === 'rect') {
    const { x, y, w, h } = drawNormalizedBox(o);
    if (o.fill) {
      ctx.save();
      ctx.globalAlpha = 0.16;
      ctx.fillRect(x, y, w, h);
      ctx.restore();
    }
    ctx.strokeRect(x, y, w, h);
  } else if (o.type === 'ellipse') {
    const { x, y, w, h } = drawNormalizedBox(o);
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y + h / 2, Math.max(1, w / 2), Math.max(1, h / 2), 0, 0, Math.PI * 2);
    if (o.fill) {
      ctx.save();
      ctx.globalAlpha = 0.16;
      ctx.fill();
      ctx.restore();
    }
    ctx.stroke();
  } else if (o.type === 'triangle') {
    const { x, y, w, h } = drawNormalizedBox(o);
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y);
    ctx.lineTo(x, y + h);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
    if (o.fill) {
      ctx.save();
      ctx.globalAlpha = 0.16;
      ctx.fill();
      ctx.restore();
    }
    ctx.stroke();
  } else if (o.type === 'right_triangle') {
    const { x, y, w, h } = drawNormalizedBox(o);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + h);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
    if (o.fill) {
      ctx.save();
      ctx.globalAlpha = 0.16;
      ctx.fill();
      ctx.restore();
    }
    ctx.stroke();
    // Right angle square marker
    const sq = Math.min(16, w * 0.2, h * 0.2);
    if (sq >= 5) {
      ctx.save();
      ctx.setLineDash([]);
      ctx.lineWidth = Math.max(1.2, o.size * 0.6);
      ctx.beginPath();
      ctx.moveTo(x, y + h - sq);
      ctx.lineTo(x + sq, y + h - sq);
      ctx.lineTo(x + sq, y + h);
      ctx.stroke();
      ctx.restore();
    }
  } else if (o.type === 'parallelogram') {
    const { x, y, w, h } = drawNormalizedBox(o);
    const skew = w * 0.22;
    ctx.beginPath();
    ctx.moveTo(x + skew, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w - skew, y + h);
    ctx.lineTo(x, y + h);
    ctx.closePath();
    if (o.fill) {
      ctx.save();
      ctx.globalAlpha = 0.16;
      ctx.fill();
      ctx.restore();
    }
    ctx.stroke();
  } else if (o.type === 'diamond') {
    const { x, y, w, h } = drawNormalizedBox(o);
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y);
    ctx.lineTo(x + w, y + h / 2);
    ctx.lineTo(x + w / 2, y + h);
    ctx.lineTo(x, y + h / 2);
    ctx.closePath();
    if (o.fill) {
      ctx.save();
      ctx.globalAlpha = 0.16;
      ctx.fill();
      ctx.restore();
    }
    ctx.stroke();
  } else if (o.type === 'oxy') {
    drawOxyAxes(ctx, o);
  } else if (o.type === 'oxyz') {
    drawOxyzAxes(ctx, o);
  } else if (
    o.type === 'cube' ||
    o.type === 'pyramid' ||
    o.type === 'cylinder' ||
    o.type === 'cone' ||
    o.type === 'sphere'
  ) {
    draw3DShape(ctx, o);
  } else if (o.type === 'line' || o.type === 'arrow' || o.type === 'double_arrow') {
    const x2 = o.x2 ?? o.x;
    const y2 = o.y2 ?? o.y;
    ctx.beginPath();
    ctx.moveTo(o.x, o.y);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    if (o.type === 'arrow' || o.type === 'double_arrow') {
      drawArrowhead(ctx, o.x, o.y, x2, y2, o.size);
    }
    if (o.type === 'double_arrow') {
      drawArrowhead(ctx, x2, y2, o.x, o.y, o.size);
    }
  } else if (o.type === 'connector') {
    const { x1, y1, x2, y2 } = resolveConnectorEndpoints(o, allObjects);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    drawArrowhead(ctx, x1, y1, x2, y2, o.size);
  } else if (o.type === 'text') {
    const fontSize = Math.max(14, o.size * 5);
    ctx.font = `600 ${fontSize}px "Be Vietnam Pro", sans-serif`;
    (o.text || '').split('\n').forEach((ln, idx) => {
      ctx.fillText(ln, o.x, o.y + idx * (fontSize * 1.35));
    });
  } else if (o.type === 'sticky') {
    const w = o.w || 180;
    const h = o.h || 110;
    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(o.x, o.y, w, h, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1e293b';
    ctx.font = '600 13px "Be Vietnam Pro", sans-serif';
    const lines = (o.text || 'Ghi chú').split('\n');
    lines.forEach((ln, idx) => {
      if (28 + idx * 19 < h - 8) {
        ctx.fillText(ln, o.x + 12, o.y + 28 + idx * 19, w - 24);
      }
    });
  } else if (o.type === 'mindmap') {
    const w = o.w || 150;
    const h = o.h || 44;
    ctx.fillStyle = '#eef2ff';
    ctx.strokeStyle = o.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(o.x, o.y, w, h, 22);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1e293b';
    ctx.font = '700 13px "Be Vietnam Pro", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(o.text || 'Ý chính', o.x + w / 2, o.y + h / 2, w - 16);
  } else if (o.type === 'formula') {
    // Formula cards are rendered cleanly via KaTeX DOM overlay for crispness; draw subtle fallback for PNG export
    const w = o.w || 180;
    const h = o.h || 56;
    ctx.save();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.strokeStyle = o.color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(o.x, o.y, w, h, 10);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (o.type === 'image' && o.dataUrl) {
    let img = imgCache.get(o.id);
    if (!img) {
      img = new Image();
      img.src = o.dataUrl;
      img.onload = onImageLoad;
      imgCache.set(o.id, img);
    }
    if (img.complete) {
      ctx.drawImage(img, o.x, o.y, o.w || 320, o.h || 220);
    }
  }

  ctx.restore();
}
