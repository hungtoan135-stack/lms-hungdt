/**
 * =========================================================================
 * OMR SCANNER WITH TRUE 3x3 PROJECTIVE HOMOGRAPHY (DLT) — THPT 2025 STANDARD
 * =========================================================================
 * Upgrades legacy bilinear warp (which distorts inner bubbles on perspective-
 * tilted phone photos) to an exact 3x3 projective homography solved via
 * Direct Linear Transform (8x8 Gaussian elimination with partial pivoting),
 * paired with adaptive local paper-ring contrast subtraction.
 * =========================================================================
 */

import { gradeExamSubmission, resolveCorrectOptionIndex } from './grading-engine';
import type { GradingResult, TBSExamPackage } from './types';

export interface Point2D {
  x: number;
  y: number;
}

export interface OmrCorners {
  tl: Point2D;
  tr: Point2D;
  bl: Point2D;
  br: Point2D;
}

export interface BubbleSpec {
  x: number;
  y: number;
  r: number;
}

export interface OmrGridLayout {
  width: number;
  height: number;
  fiducialCenters: OmrCorners;
  sbd: BubbleSpec[][]; // [6 cols][10 digits 0..9]
  examCode: BubbleSpec[][]; // [3 cols][10 digits 0..9]
  mcq: Array<{ questionNum: number; bubbles: BubbleSpec[] }>;
  tf: Array<{ questionNum: number; rows: Array<{ trueBubble: BubbleSpec; falseBubble: BubbleSpec }> }>;
  short: Array<{ questionNum: number; cols: Array<{ bubbles: Array<BubbleSpec & { symbol: string }> }> }>;
}

/** Row-major 3x3 homography matrix [h0,h1,h2, h3,h4,h5, h6,h7,1] */
export type HomographyMatrix = [
  number, number, number,
  number, number, number,
  number, number, number,
];

const SHEET_W = 794;
const SHEET_H = 1040;
const SHORT_SYMBOLS = ['-', ',', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

/** Exact bubble coordinate layout matching `generateOmrSheetSvg`. */
export function getOmrLayout(mcqCount: number, tfCount: number, shortCount: number): OmrGridLayout {
  const mcqN = Math.max(4, Math.min(40, mcqCount));
  const tfN = Math.max(0, Math.min(8, tfCount));
  const shortN = Math.max(0, Math.min(6, shortCount));

  const buildDigitGrid = (x0: number, y0: number, cols: number): BubbleSpec[][] => {
    const cw = 21;
    const ch = 12;
    const res: BubbleSpec[][] = [];
    for (let c = 0; c < cols; c++) {
      const cx = x0 + 14 + c * cw;
      const colBubbles: BubbleSpec[] = [];
      for (let d = 0; d <= 9; d++) {
        colBubbles.push({ x: cx, y: y0 + 40 + d * ch - 3, r: 4.3 });
      }
      res.push(colBubbles);
    }
    return res;
  };

  const sbd = buildDigitGrid(490, 92, 6);
  const examCode = buildDigitGrid(644, 92, 3);

  let curY = 270;
  const cols = mcqN <= 12 ? 2 : mcqN <= 24 ? 3 : 4;
  const perCol = Math.ceil(mcqN / cols);
  const colSpan = (SHEET_W - 88) / cols;

  const mcq: OmrGridLayout['mcq'] = [];
  for (let i = 0; i < mcqN; i++) {
    const col = Math.floor(i / perCol);
    const row = i % perCol;
    const bx = 54 + col * colSpan;
    const by = curY + 14 + row * 22;
    const bubbles: BubbleSpec[] = [];
    for (let li = 0; li < 4; li++) {
      bubbles.push({ x: bx + 36 + li * 28, y: by, r: 7.5 });
    }
    mcq.push({ questionNum: i + 1, bubbles });
  }

  curY += perCol * 22 + 34;

  const tf: OmrGridLayout['tf'] = [];
  if (tfN > 0) {
    curY += 14;
    const tfCols = Math.min(4, tfN);
    const tfBoxW = (SHEET_W - 88 - (tfCols - 1) * 12) / tfCols;
    for (let i = 0; i < tfN; i++) {
      const c = i % tfCols;
      const r = Math.floor(i / tfCols);
      const x0 = 44 + c * (tfBoxW + 12);
      const y0 = curY + r * 116;
      const rows: Array<{ trueBubble: BubbleSpec; falseBubble: BubbleSpec }> = [];
      for (let li = 0; li < 4; li++) {
        const ry = y0 + 38 + li * 19;
        rows.push({
          trueBubble: { x: x0 + tfBoxW - 46, y: ry, r: 6.5 },
          falseBubble: { x: x0 + tfBoxW - 16, y: ry, r: 6.5 },
        });
      }
      tf.push({ questionNum: i + 1, rows });
    }
    curY += Math.ceil(tfN / tfCols) * 116 + 22;
  }

  const short: OmrGridLayout['short'] = [];
  if (shortN > 0) {
    curY += 14;
    const sCols = Math.min(6, shortN);
    const sBoxW = (SHEET_W - 88 - (sCols - 1) * 10) / sCols;
    for (let i = 0; i < shortN; i++) {
      const x0 = 44 + i * (sBoxW + 10);
      const y0 = curY;
      const cellSpacing = (sBoxW - 18) / 4;
      const qCols: Array<{ bubbles: Array<BubbleSpec & { symbol: string }> }> = [];
      for (let c = 0; c < 4; c++) {
        const cx = x0 + 9 + (c + 0.5) * cellSpacing;
        const bubbles = SHORT_SYMBOLS.map((symbol, si) => ({
          x: cx,
          y: y0 + 48 + si * 14.2,
          r: 5.1,
          symbol,
        }));
        qCols.push({ bubbles });
      }
      short.push({ questionNum: i + 1, cols: qCols });
    }
  }

  return {
    width: SHEET_W,
    height: SHEET_H,
    fiducialCenters: {
      tl: { x: 36, y: 36 },
      tr: { x: SHEET_W - 36, y: 36 },
      bl: { x: 36, y: SHEET_H - 36 },
      br: { x: SHEET_W - 36, y: SHEET_H - 36 },
    },
    sbd,
    examCode,
    mcq,
    tf,
    short,
  };
}

/**
 * Solve 8x8 linear system A * h = b via Gaussian elimination with partial pivoting
 * to obtain the exact 3x3 projective homography H mapping 4 source points -> 4 destination points.
 */
export function computeProjectiveHomography(
  src: [Point2D, Point2D, Point2D, Point2D],
  dst: [Point2D, Point2D, Point2D, Point2D]
): HomographyMatrix {
  const A: number[][] = [];
  const b: number[] = [];

  for (let i = 0; i < 4; i++) {
    const { x, y } = src[i];
    const { x: u, y: v } = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }

  const n = 8;
  for (let col = 0; col < n; col++) {
    // Partial pivot selection
    let maxRow = col;
    let maxVal = Math.abs(A[col][col]);
    for (let r = col + 1; r < n; r++) {
      const val = Math.abs(A[r][col]);
      if (val > maxVal) {
        maxVal = val;
        maxRow = r;
      }
    }
    if (maxVal < 1e-12) {
      // Degenerate corners fallback -> identity
      return [1, 0, 0, 0, 1, 0, 0, 0, 1];
    }
    if (maxRow !== col) {
      [A[col], A[maxRow]] = [A[maxRow], A[col]];
      [b[col], b[maxRow]] = [b[maxRow], b[col]];
    }
    const pivot = A[col][col];
    for (let c = col; c < n; c++) A[col][c] /= pivot;
    b[col] /= pivot;

    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = A[r][col];
      if (Math.abs(factor) < 1e-15) continue;
      for (let c = col; c < n; c++) A[r][c] -= factor * A[col][c];
      b[r] -= factor * b[col];
    }
  }

  return [b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7], 1];
}

/** Apply 3x3 projective homography to a canonical sheet point (x, y). */
export function applyHomography(H: HomographyMatrix, p: Point2D): Point2D {
  const w = H[6] * p.x + H[7] * p.y + H[8];
  const safeW = Math.abs(w) < 1e-12 ? 1e-12 : w;
  return {
    x: (H[0] * p.x + H[1] * p.y + H[2]) / safeW,
    y: (H[3] * p.x + H[4] * p.y + H[5]) / safeW,
  };
}

/** Build homography from canonical OMR fiducials to detected photo corners. */
export function buildSheetHomography(layout: OmrGridLayout, corners: OmrCorners): HomographyMatrix {
  const f = layout.fiducialCenters;
  return computeProjectiveHomography(
    [f.tl, f.tr, f.br, f.bl],
    [corners.tl, corners.tr, corners.br, corners.bl]
  );
}

/** Auto-detect the 4 black fiducial square centers in outer corner regions. */
export function detectFiducialCorners(data: Uint8ClampedArray, width: number, height: number): OmrCorners {
  const findDarkCenter = (x0: number, y0: number, x1: number, y1: number, fallback: Point2D): Point2D => {
    let sumX = 0;
    let sumY = 0;
    let count = 0;
    const minX = Math.max(0, Math.floor(x0));
    const maxX = Math.min(width - 1, Math.floor(x1));
    const minY = Math.max(0, Math.floor(y0));
    const maxY = Math.min(height - 1, Math.floor(y1));

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const idx = (y * width + x) * 4;
        const luma = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
        if (luma < 92) {
          sumX += x;
          sumY += y;
          count++;
        }
      }
    }
    return count >= 16 ? { x: sumX / count, y: sumY / count } : fallback;
  };

  // Tightened corner windows (rx=11%, ry=8%) stay strictly above the y=92 MÃ ĐỀ box
  const rx = width * 0.11;
  const ry = height * 0.08;
  const mx = width * 0.026;
  const my = height * 0.02;

  return {
    tl: findDarkCenter(mx, my, rx, ry, { x: (36 / SHEET_W) * width, y: (36 / SHEET_H) * height }),
    tr: findDarkCenter(width - rx, my, width - mx, ry, {
      x: ((SHEET_W - 36) / SHEET_W) * width,
      y: (36 / SHEET_H) * height,
    }),
    bl: findDarkCenter(mx, height - ry, rx, height - my, {
      x: (36 / SHEET_W) * width,
      y: ((SHEET_H - 36) / SHEET_H) * height,
    }),
    br: findDarkCenter(width - rx, height - ry, width - mx, height - my, {
      x: ((SHEET_W - 36) / SHEET_W) * width,
      y: ((SHEET_H - 36) / SHEET_H) * height,
    }),
  };
}

/** Adaptive local paper-ring contrast bubble darkness sampler. */
export function sampleBubbleDarkness(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  center: Point2D,
  radiusPx: number
): number {
  const rInner = Math.max(2, radiusPx * 0.72);
  const rInner2 = rInner * rInner;
  const rRingMin = Math.max(rInner + 2, radiusPx * 1.15);
  const rRingMax = Math.max(rRingMin + 2, radiusPx * 1.6);
  const rRingMin2 = rRingMin * rRingMin;
  const rRingMax2 = rRingMax * rRingMax;

  const minX = Math.max(0, Math.floor(center.x - rRingMax));
  const maxX = Math.min(width - 1, Math.ceil(center.x + rRingMax));
  const minY = Math.max(0, Math.floor(center.y - rRingMax));
  const maxY = Math.min(height - 1, Math.ceil(center.y + rRingMax));

  let innerDark = 0;
  let innerPx = 0;
  let ringDark = 0;
  let ringPx = 0;

  for (let y = minY; y <= maxY; y++) {
    const dy = y - center.y;
    for (let x = minX; x <= maxX; x++) {
      const dx = x - center.x;
      const d2 = dx * dx + dy * dy;
      if (d2 > rRingMax2) continue;
      const idx = (y * width + x) * 4;
      const dark = 1 - (0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]) / 255;
      if (d2 <= rInner2) {
        innerDark += dark;
        innerPx++;
      } else if (d2 >= rRingMin2) {
        ringDark += dark;
        ringPx++;
      }
    }
  }
  if (innerPx === 0) return 0;
  const absInner = innerDark / innerPx;
  const localBg = ringPx > 0 ? ringDark / ringPx : 0;
  if (localBg > 0.08 && localBg < 0.72) {
    return Math.max(0, absInner - localBg * 0.65);
  }
  return absInner;
}

export interface OmrScanResult {
  sbd: string;
  examCode: string;
  userChoices: Record<string, unknown>;
  graded: GradingResult;
  corners: OmrCorners;
  homography: HomographyMatrix;
  warnings: string[];
  overlays: Array<{ point: Point2D; radius: number; status: 'filled' | 'ambiguous' }>;
}

/**
 * Scan an ImageData buffer of a THPT 2025 OMR sheet using true 3x3 Projective Homography,
 * returning SBD, exam code, canonical TBS `choices` map, and instant GDPT 2018 grade breakdown!
 */
export function scanOmrWithHomography(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  exam: TBSExamPackage,
  opts: { fillThreshold?: number; overrideCorners?: OmrCorners } = {}
): OmrScanResult {
  const mcqN = Math.max(4, exam.round1.length);
  const tfN = exam.round2.length;
  const shortN = exam.round3.length;
  const fillThreshold = opts.fillThreshold ?? 0.4;

  const layout = getOmrLayout(mcqN, tfN, shortN);
  const corners = opts.overrideCorners ?? detectFiducialCorners(data, width, height);
  const H = buildSheetHomography(layout, corners);

  // Estimate local scale using average of top & bottom widths
  const topW = Math.hypot(corners.tr.x - corners.tl.x, corners.tr.y - corners.tl.y);
  const botW = Math.hypot(corners.br.x - corners.bl.x, corners.br.y - corners.bl.y);
  const scale = Math.max(0.25, ((topW + botW) / 2) / (SHEET_W - 72));

  const warnings: string[] = [];
  const overlays: OmrScanResult['overlays'] = [];

  const readDigitCols = (cols: BubbleSpec[][]): string =>
    cols
      .map((col) => {
        let bestIdx = -1;
        let bestVal = 0;
        col.forEach((b, idx) => {
          const pt = applyHomography(H, b);
          const d = sampleBubbleDarkness(data, width, height, pt, b.r * scale);
          if (d > bestVal) {
            bestVal = d;
            bestIdx = idx;
          }
        });
        if (bestVal >= fillThreshold && bestIdx >= 0) {
          const pt = applyHomography(H, col[bestIdx]);
          overlays.push({ point: pt, radius: col[bestIdx].r * scale, status: 'filled' });
          return String(bestIdx);
        }
        return '0';
      })
      .join('');

  const sbd = readDigitCols(layout.sbd);
  const examCode = readDigitCols(layout.examCode);

  const userChoices: Record<string, unknown> = {};

  // Part I: MCQ (round1_${q.id})
  layout.mcq.forEach((item, idx) => {
    const q = exam.round1[idx];
    if (!q) return;
    const scores = item.bubbles.map((b) => {
      const pt = applyHomography(H, b);
      return { pt, r: b.r * scale, dark: sampleBubbleDarkness(data, width, height, pt, b.r * scale) };
    });
    const filled = scores
      .map((s, i) => ({ ...s, i }))
      .filter((s) => s.dark >= fillThreshold)
      .sort((a, b) => b.dark - a.dark);

    if (filled.length === 1) {
      userChoices[`round1_${q.id}`] = filled[0].i;
      overlays.push({ point: filled[0].pt, radius: filled[0].r, status: 'filled' });
    } else if (filled.length > 1) {
      if (filled[0].dark - filled[1].dark > 0.16) {
        userChoices[`round1_${q.id}`] = filled[0].i;
        overlays.push({ point: filled[0].pt, radius: filled[0].r, status: 'filled' });
      } else {
        warnings.push(`Phần I - Câu ${item.questionNum}: tô trùng nhiều đáp án`);
        filled.forEach((f) => overlays.push({ point: f.pt, radius: f.r, status: 'ambiguous' }));
      }
    }
  });

  // Part II: True/False (round2_${q.id}_${rIdx})
  layout.tf.forEach((item, idx) => {
    const q = exam.round2[idx];
    if (!q) return;
    item.rows.forEach((row, rIdx) => {
      const ptT = applyHomography(H, row.trueBubble);
      const ptF = applyHomography(H, row.falseBubble);
      const dT = sampleBubbleDarkness(data, width, height, ptT, row.trueBubble.r * scale);
      const dF = sampleBubbleDarkness(data, width, height, ptF, row.falseBubble.r * scale);
      if (dT >= fillThreshold && dF >= fillThreshold) {
        warnings.push(`Phần II - Câu ${item.questionNum} ý ${['a', 'b', 'c', 'd'][rIdx]}: tô cả Đúng & Sai`);
        overlays.push({ point: ptT, radius: row.trueBubble.r * scale, status: 'ambiguous' });
        overlays.push({ point: ptF, radius: row.falseBubble.r * scale, status: 'ambiguous' });
      } else if (dT >= fillThreshold) {
        userChoices[`round2_${q.id}_${rIdx}`] = true;
        overlays.push({ point: ptT, radius: row.trueBubble.r * scale, status: 'filled' });
      } else if (dF >= fillThreshold) {
        userChoices[`round2_${q.id}_${rIdx}`] = false;
        overlays.push({ point: ptF, radius: row.falseBubble.r * scale, status: 'filled' });
      }
    });
  });

  // Part III: Short Answer (round3_${q.id})
  layout.short.forEach((item, idx) => {
    const q = exam.round3[idx];
    if (!q) return;
    let str = '';
    for (const col of item.cols) {
      let bestSym = '';
      let bestDark = 0;
      let bestBubble: (BubbleSpec & { symbol: string }) | null = null;
      for (const b of col.bubbles) {
        const pt = applyHomography(H, b);
        const d = sampleBubbleDarkness(data, width, height, pt, b.r * scale);
        if (d > bestDark) {
          bestDark = d;
          bestSym = b.symbol;
          bestBubble = b;
        }
      }
      if (bestDark >= fillThreshold && bestBubble) {
        str += bestSym;
        overlays.push({ point: applyHomography(H, bestBubble), radius: bestBubble.r * scale, status: 'filled' });
      }
    }
    userChoices[`round3_${q.id}`] = str;
  });

  const graded = gradeExamSubmission({ answerKey: exam, userChoices });
  return { sbd, examCode, userChoices, graded, corners, homography: H, warnings, overlays };
}

/** Generate printable THPT 2025 SVG OMR sheet matching exact coordinate geometry. */
export function generateOmrSheetSvg(cfg: {
  examTitle: string;
  mcqCount: number;
  tfCount: number;
  shortCount: number;
}): string {
  const mcqN = Math.max(4, Math.min(40, cfg.mcqCount));
  const tfN = Math.max(0, Math.min(8, cfg.tfCount));
  const shortN = Math.max(0, Math.min(6, cfg.shortCount));
  const W = SHEET_W;
  const H = SHEET_H;
  const parts: string[] = [];

  parts.push(`<rect x="18" y="18" width="${W - 36}" height="${H - 36}" fill="#ffffff" stroke="#0f172a" stroke-width="1.5"/>`);
  for (const [fx, fy] of [[28, 28], [W - 44, 28], [28, H - 44], [W - 44, H - 44]]) {
    parts.push(`<rect x="${fx}" y="${fy}" width="16" height="16" fill="#0f172a"/>`);
  }
  const safeTitle = (cfg.examTitle || 'Kỳ thi đánh giá môn Toán').replace(/[<>&]/g, '');
  parts.push(`<text x="${W / 2}" y="52" text-anchor="middle" font-size="16" font-weight="800" fill="#0f172a">PHIẾU TRẢ LỜI TRẮC NGHIỆM (CHUẨN THPT 2025)</text>`);
  parts.push(`<text x="${W / 2}" y="72" text-anchor="middle" font-size="12" fill="#475569">${safeTitle}</text>`);

  parts.push(`<rect x="44" y="92" width="430" height="145" rx="6" fill="none" stroke="#94a3b8" stroke-width="1"/>`);
  parts.push(`<text x="58" y="118" font-size="12" fill="#0f172a">Họ và tên thí sinh: ..........................................................................</text>`);
  parts.push(`<text x="58" y="148" font-size="12" fill="#0f172a">Ngày sinh: ........ / ........ / ..............   Lớp / Phòng thi: ....................</text>`);
  parts.push(`<text x="58" y="178" font-size="12" fill="#0f172a">Chữ ký thí sinh: ............................   Chữ ký CBCT: ......................</text>`);
  parts.push(`<text x="58" y="214" font-size="10.5" fill="#64748b">Lưu ý: Tô kín bằng bút chì đen, giữ 4 ô vuông đen ở 4 góc không bị che khuất.</text>`);

  const drawDigitGrid = (x0: number, y0: number, cols: number, title: string) => {
    const cw = 21;
    const ch = 12;
    const w = cols * cw + 14;
    parts.push(`<rect x="${x0}" y="${y0}" width="${w}" height="145" rx="5" fill="none" stroke="#475569" stroke-width="1"/>`);
    parts.push(`<text x="${x0 + w / 2}" y="${y0 + 14}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#0f172a">${title}</text>`);
    for (let c = 0; c < cols; c++) {
      const cx = x0 + 14 + c * cw;
      parts.push(`<rect x="${cx - 7}" y="${y0 + 18}" width="14" height="14" fill="none" stroke="#334155" stroke-width="1"/>`);
      for (let d = 0; d <= 9; d++) {
        const cy = y0 + 40 + d * ch - 3;
        parts.push(`<circle cx="${cx}" cy="${cy}" r="4.3" fill="none" stroke="#475569" stroke-width="0.9"/>`);
        parts.push(`<text x="${cx}" y="${cy + 2.6}" text-anchor="middle" font-size="6.8" fill="#475569">${d}</text>`);
      }
    }
  };
  drawDigitGrid(490, 92, 6, 'SỐ BÁO DANH');
  drawDigitGrid(644, 92, 3, 'MÃ ĐỀ');

  let curY = 258;
  parts.push(`<text x="44" y="${curY}" font-size="12.5" font-weight="800" fill="#0f172a">PHẦN I. Câu trắc nghiệm nhiều phương án lựa chọn (${mcqN} câu)</text>`);
  curY += 12;
  const cols = mcqN <= 12 ? 2 : mcqN <= 24 ? 3 : 4;
  const perCol = Math.ceil(mcqN / cols);
  const colSpan = (W - 88) / cols;

  for (let i = 0; i < mcqN; i++) {
    const col = Math.floor(i / perCol);
    const row = i % perCol;
    const bx = 54 + col * colSpan;
    const by = curY + 14 + row * 22;
    parts.push(`<text x="${bx}" y="${by + 4}" font-size="11" font-weight="700" fill="#0f172a">${String(i + 1).padStart(2, '0')}.</text>`);
    ['A', 'B', 'C', 'D'].forEach((ltr, li) => {
      const cx = bx + 36 + li * 28;
      parts.push(`<circle cx="${cx}" cy="${by}" r="7.5" fill="none" stroke="#334155" stroke-width="1.1"/>`);
      parts.push(`<text x="${cx}" y="${by + 3.5}" text-anchor="middle" font-size="9" fill="#334155">${ltr}</text>`);
    });
  }
  curY += perCol * 22 + 34;

  if (tfN > 0) {
    parts.push(`<text x="44" y="${curY}" font-size="12.5" font-weight="800" fill="#0f172a">PHẦN II. Câu trắc nghiệm đúng sai (${tfN} câu)</text>`);
    curY += 14;
    const tfCols = Math.min(4, tfN);
    const tfBoxW = (W - 88 - (tfCols - 1) * 12) / tfCols;
    for (let i = 0; i < tfN; i++) {
      const c = i % tfCols;
      const r = Math.floor(i / tfCols);
      const x0 = 44 + c * (tfBoxW + 12);
      const y0 = curY + r * 116;
      parts.push(`<rect x="${x0}" y="${y0}" width="${tfBoxW}" height="106" rx="6" fill="none" stroke="#94a3b8" stroke-width="1"/>`);
      parts.push(`<text x="${x0 + 10}" y="${y0 + 18}" font-size="11.5" font-weight="700" fill="#0f172a">Câu ${i + 1}</text>`);
      parts.push(`<text x="${x0 + tfBoxW - 58}" y="${y0 + 18}" font-size="10" font-weight="700" fill="#059669">Đúng</text>`);
      parts.push(`<text x="${x0 + tfBoxW - 24}" y="${y0 + 18}" font-size="10" font-weight="700" fill="#dc2626">Sai</text>`);
      ['a)', 'b)', 'c)', 'd)'].forEach((lbl, li) => {
        const ry = y0 + 38 + li * 19;
        parts.push(`<text x="${x0 + 14}" y="${ry + 3}" font-size="11" fill="#334155">${lbl}</text>`);
        parts.push(`<circle cx="${x0 + tfBoxW - 46}" cy="${ry}" r="6.5" fill="none" stroke="#334155" stroke-width="1.1"/>`);
        parts.push(`<circle cx="${x0 + tfBoxW - 16}" cy="${ry}" r="6.5" fill="none" stroke="#334155" stroke-width="1.1"/>`);
      });
    }
    curY += Math.ceil(tfN / tfCols) * 116 + 22;
  }

  if (shortN > 0) {
    parts.push(`<text x="44" y="${curY}" font-size="12.5" font-weight="800" fill="#0f172a">PHẦN III. Câu trắc nghiệm trả lời ngắn (${shortN} câu · Tối đa 4 ô ký tự)</text>`);
    curY += 14;
    const sCols = Math.min(6, shortN);
    const sBoxW = (W - 88 - (sCols - 1) * 10) / sCols;
    for (let i = 0; i < shortN; i++) {
      const x0 = 44 + i * (sBoxW + 10);
      const y0 = curY;
      parts.push(`<rect x="${x0}" y="${y0}" width="${sBoxW}" height="218" rx="6" fill="none" stroke="#94a3b8" stroke-width="1"/>`);
      parts.push(`<text x="${x0 + sBoxW / 2}" y="${y0 + 16}" text-anchor="middle" font-size="11" font-weight="700" fill="#0f172a">Câu ${i + 1}</text>`);
      const cellSpacing = (sBoxW - 18) / 4;
      for (let c = 0; c < 4; c++) {
        const cx = x0 + 9 + (c + 0.5) * cellSpacing;
        parts.push(`<rect x="${cx - 8}" y="${y0 + 22}" width="16" height="16" fill="none" stroke="#0f172a" stroke-width="1"/>`);
        SHORT_SYMBOLS.forEach((sym, si) => {
          const cy = y0 + 48 + si * 14.2;
          parts.push(`<circle cx="${cx}" cy="${cy}" r="5.1" fill="none" stroke="#475569" stroke-width="0.9"/>`);
          parts.push(`<text x="${cx}" y="${cy + 2.8}" text-anchor="middle" font-size="7.2" fill="#475569">${sym}</text>`);
        });
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" height="auto">${parts.join('\n')}</svg>`;
}

/** Draw a synthetic filled THPT 2025 OMR sheet onto a 2D canvas for instant testing. */
export function drawSyntheticFilledOmr(
  ctx: CanvasRenderingContext2D,
  exam: TBSExamPackage,
  sbd = '120456',
  examCode = '101'
): void {
  const layout = getOmrLayout(Math.max(4, exam.round1.length), exam.round2.length, exam.round3.length);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, layout.width, layout.height);

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(18, 18, layout.width - 36, layout.height - 36);

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(28, 28, 16, 16);
  ctx.fillRect(layout.width - 44, 28, 16, 16);
  ctx.fillRect(28, layout.height - 44, 16, 16);
  ctx.fillRect(layout.width - 44, layout.height - 44, 16, 16);

  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PHIẾU OMR MẪU KIỂM THỬ (HOMOGRAPHY 3×3)', layout.width / 2, 54);

  const drawBubble = (b: BubbleSpec, filled: boolean) => {
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    if (filled) {
      ctx.fillStyle = '#1e293b';
      ctx.fill();
    } else {
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  };

  layout.sbd.forEach((col, ci) => {
    const target = Number(sbd[ci] ?? '0');
    col.forEach((b, di) => drawBubble(b, di === target));
  });
  layout.examCode.forEach((col, ci) => {
    const target = Number(examCode[ci] ?? '0');
    col.forEach((b, di) => drawBubble(b, di === target));
  });

  layout.mcq.forEach((item, idx) => {
    const q = exam.round1[idx];
    const correctIdx = q ? resolveCorrectOptionIndex(q) : 0;
    const picked = idx === 1 && exam.round1.length > 2 ? (correctIdx + 1) % 4 : Math.max(0, correctIdx);
    item.bubbles.forEach((b, bi) => drawBubble(b, bi === picked));
  });

  layout.tf.forEach((item, idx) => {
    const q = exam.round2[idx];
    item.rows.forEach((row, rIdx) => {
      const truth = q?.statements?.[rIdx]?.isTrue ?? rIdx % 2 === 0;
      drawBubble(row.trueBubble, truth === true);
      drawBubble(row.falseBubble, truth === false);
    });
  });

  layout.short.forEach((item, idx) => {
    const q = exam.round3[idx];
    const ans = String(q?.answer ?? '12')
      .split('|')[0]
      .replace(/\$/g, '')
      .replace(/\s+/g, '')
      .replace(/\./g, ',')
      .slice(0, 4);
    item.cols.forEach((col, ci) => {
      const targetChar = ans[ci] ?? '';
      col.bubbles.forEach((b) => drawBubble(b, b.symbol === targetChar));
    });
  });
}
