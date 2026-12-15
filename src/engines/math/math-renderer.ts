/**
 * =========================================================================
 * UNIFIED HYBRID MATH, MARKDOWN, BBT, TKZTAB & TABULAR RENDERING ENGINE
 * =========================================================================
 * Replaces the fragmented MathJax/KaTeX/config.js overwrites from v3 with
 * one single, ultra-fast (<1ms/formula), XSS-safe (DOMPurify) pipeline:
 *   1. JSON LaTeX control-char healer (\x0c->\frac, \x08->\beta, \t->\tan...)
 *   2. Native textbook-quality SVG compilers:
 *      - compileTkzTabToSVG (\begin{tkztab})
 *      - compileBBTLatexToSVG (\begin{array} variation & sign tables)
 *      - compileBBTDataToSVG (structured BBT data)
 *      - compileTabularToHTML (non-BBT \begin{tabular})
 *   3. Bundled KaTeX renderer with Vietnamese high-school math macros
 *      (\hoac, \heva, \R, \N, \Z, \Q, \C, \tg, \cotg, \overrightarrow...)
 *   4. Markdown parser (marked) with math & SVG placeholder protection
 *      and ==highlight== support
 *   5. Mandatory DOMPurify HTML/SVG sanitization
 * =========================================================================
 */

import katex from 'katex';
import DOMPurify from 'dompurify';
import { marked } from 'marked';
import type { BBTData } from './types';

export const VIET_MATH_MACROS: Record<string, string> = {
  '\\R': '\\mathbb{R}',
  '\\N': '\\mathbb{N}',
  '\\Z': '\\mathbb{Z}',
  '\\Q': '\\mathbb{Q}',
  '\\C': '\\mathbb{C}',
  '\\tg': '\\operatorname{tg}',
  '\\cotg': '\\operatorname{cotg}',
  '\\arctg': '\\operatorname{arctg}',
  '\\arccotg': '\\operatorname{arccotg}',
  '\\heva': '\\left\\{\\begin{aligned}#1\\end{aligned}\\right.',
  '\\hoac': '\\left[\\begin{aligned}#1\\end{aligned}\\right.',
};

/**
 * Heal ASCII control characters corrupted when AI outputs single-backslash JSON
 */
export function healCorruptedControlChars(text: string): string {
  if (!text || typeof text !== 'string') return '';
  let s = text;
  s = s.replace(/\x0crac\b/g, '\\frac');
  s = s.replace(/\x0corall\b/g, '\\forall');
  s = s.replace(/\x0c/g, '');

  s = s.replace(/\x08eta\b/g, '\\beta');
  s = s.replace(/\x08egin\b/g, '\\begin');
  s = s.replace(/\x08ar\b/g, '\\bar');
  s = s.replace(/\x08inom\b/g, '\\binom');
  s = s.replace(/\x08/g, '');

  s = s.replace(/\t(an|imes|heta|ext|o|au|anh|op|riangle|ilde)\b/g, '\\t$1');
  s = s.replace(/\r(ight|ho|angle|ceil|floor)\b/g, '\\r$1');
  s = s.replace(/(?<=[\$])\n(eq|otin|abla|u)\b/g, '\\n$1');
  s = s.replace(/([a-zA-Z0-9_\)\]\}])\s*\n(eq|otin|abla|u)\b/g, '$1 \\n$2');
  return s;
}

export function escHtml(s: string): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Optimize Cloudinary & Google Drive image URLs for fast web delivery
 */
export function optimizeMediaUrl(url: string): string {
  if (!url || typeof url !== 'string') return '';
  const u = url.trim();
  // Google Drive share link -> direct fast thumbnail
  const driveMatch = u.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?.*id=)([a-zA-Z0-9_-]{20,})/);
  if (driveMatch) {
    return `https://lh3.googleusercontent.com/d/${driveMatch[1]}=s1200`;
  }
  // Cloudinary optimization
  if (u.includes('res.cloudinary.com') && u.includes('/upload/') && !u.includes('f_auto')) {
    return u.replace('/upload/', '/upload/f_auto,q_auto,w_1200,c_limit/');
  }
  return u;
}

/**
 * Normalize raw SVG, fenced SVG, escaped SVG, data URI, or URL
 */
export function normalizeQuestionImage(imgVal: string | null | undefined): string {
  if (!imgVal || typeof imgVal !== 'string') return '';
  let s = imgVal.trim();
  if (!s) return '';
  const fence = s.match(/^```(?:xml|svg|html)?\s*(<svg[\s\S]*?<\/svg>)\s*```$/i);
  if (fence) s = fence[1].trim();
  if (s.startsWith('&lt;svg') && s.endsWith('&gt;')) {
    s = s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  }
  return s;
}

/**
 * Mandatory DOMPurify sanitization preserving safe SVG & KaTeX MathML markup
 */
export function sanitizeHtmlSafe(html: string): string {
  if (!html) return '';
  return DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true, svg: true, svgFilters: true, mathMl: true },
    ADD_TAGS: ['math-field', 'mark'],
    ADD_ATTR: [
      'class', 'style', 'viewBox', 'preserveAspectRatio', 'xmlns', 'd', 'x', 'y', 'x1', 'y1', 'x2', 'y2',
      'cx', 'cy', 'r', 'rx', 'ry', 'width', 'height', 'fill', 'stroke', 'stroke-width',
      'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'fill-opacity',
      'text-anchor', 'dominant-baseline', 'font-size', 'font-weight', 'font-style', 'font-family',
      'marker-end', 'marker-start', 'transform', 'points', 'id', 'colspan', 'rowspan',
      'target', 'rel', 'aria-hidden', 'focusable', 'role',
    ],
    FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form'],
    FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onfocus', 'onblur'],
  });
}

/**
 * Format clean Unicode math text for SVG text nodes (BBT / tkztab)
 */
export function formatBBTMathText(tex: string): string {
  if (!tex) return '';
  let s = tex.trim().replace(/^\$+|\$+$/g, '').trim();
  s = s.replace(/\\text\{([^}]+)\}/g, '$1');
  s = s.replace(/\\mathrm\{([^}]+)\}/g, '$1');
  s = s.replace(/\\left|\\right|\\displaystyle|\\limits|\\,|\\quad|\\qquad/g, '');
  s = s.replace(/\\infty/g, '∞');
  s = s.replace(/\+\s*∞/g, '+∞').replace(/-\s*∞/g, '−∞');
  s = s.replace(/\\pi\b/g, 'π').replace(/\\alpha\b/g, 'α').replace(/\\beta\b/g, 'β');
  s = s.replace(/\\d?frac\{([^{}]+)\}\{([^{}]+)\}/g, '$1/$2');
  s = s.replace(/\\sqrt\{([^{}]+)\}/g, '√$1');
  s = s.replace(/\^\{([^{}]+)\}/g, '^$1').replace(/_\{([^{}]+)\}/g, '_$1');
  s = s.replace(/\{,\}/g, ',').replace(/[{}]/g, '');
  return s.trim();
}

/**
 * Compile structured BBT data (x row, optional y' row, optional y row with arrows & ||) into textbook SVG
 */
export function compileBBTDataToSVG(data: BBTData): string {
  const xVals = data.xVals || [];
  const yPrimeSigns = data.yPrimeSigns || [];
  const yVals = data.yVals || [];
  const showYPrime = data.showYPrime !== false && yPrimeSigns.length > 0;
  const hasYRow = yVals.length > 0;

  const n = Math.max(xVals.length, 3);
  const labelW = 68;
  const colW = Math.max(76, Math.min(108, Math.floor(540 / Math.max(n - 1, 2))));
  const padR = 36;
  const totalW = labelW + (n - 1) * colW + padR * 2;
  const rowXH = 42;
  const rowYpH = showYPrime ? 42 : 0;
  const rowYH = hasYRow ? 98 : 0;
  const totalH = rowXH + rowYpH + rowYH + 4;

  const colX = (i: number) => labelW + padR + i * colW;
  const uid = `bbt_${Math.abs(xVals.join('').split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7)) % 100000}`;

  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} ${totalH}" width="${totalW}" height="${totalH}" class="tbs-bbt-svg" role="img" aria-label="Bảng biến thiên">`
  );
  parts.push(
    `<defs><marker id="${uid}_arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse"><path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="currentColor"/></marker></defs>`
  );

  // Outer frame + row dividers + label column divider
  parts.push(`<rect x="1" y="1" width="${totalW - 2}" height="${totalH - 2}" rx="6" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.85"/>`);
  parts.push(`<line x1="${labelW}" y1="1" x2="${labelW}" y2="${totalH - 1}" stroke="currentColor" stroke-width="1.3" opacity="0.85"/>`);
  parts.push(`<line x1="1" y1="${rowXH}" x2="${totalW - 1}" y2="${rowXH}" stroke="currentColor" stroke-width="1.2" opacity="0.85"/>`);
  if (showYPrime && hasYRow) {
    parts.push(`<line x1="1" y1="${rowXH + rowYpH}" x2="${totalW - 1}" y2="${rowXH + rowYpH}" stroke="currentColor" stroke-width="1.2" opacity="0.85"/>`);
  }

  // Row labels
  parts.push(`<text x="${labelW / 2}" y="${rowXH / 2 + 5}" text-anchor="middle" font-size="16" font-style="italic" font-family="Times New Roman, serif" fill="currentColor">x</text>`);
  if (showYPrime) {
    parts.push(`<text x="${labelW / 2}" y="${rowXH + rowYpH / 2 + 5}" text-anchor="middle" font-size="16" font-style="italic" font-family="Times New Roman, serif" fill="currentColor">${escHtml(formatBBTMathText(data.yPrimeLabel || "y'"))}</text>`);
  }
  if (hasYRow) {
    parts.push(`<text x="${labelW / 2}" y="${rowXH + rowYpH + rowYH / 2 + 5}" text-anchor="middle" font-size="16" font-style="italic" font-family="Times New Roman, serif" fill="currentColor">${escHtml(formatBBTMathText(data.yLabel || 'y'))}</text>`);
  }

  // Row 1: x values
  xVals.forEach((xv, i) => {
    parts.push(`<text x="${colX(i)}" y="${rowXH / 2 + 5}" text-anchor="middle" font-size="15" font-family="Times New Roman, serif" fill="currentColor">${escHtml(formatBBTMathText(xv))}</text>`);
  });

  // Row 2: y' signs and markers (0, ||, |)
  if (showYPrime) {
    const ypMid = rowXH + rowYpH / 2;
    // Detect whether yPrimeSigns is interleaved [sign, marker, sign, ...] or per-interval
    const isInterleaved = yPrimeSigns.length >= 2 * n - 3;
    if (isInterleaved) {
      yPrimeSigns.forEach((tok, idx) => {
        const t = tok.trim();
        if (!t) return;
        const isNode = idx % 2 === 1;
        const px = isNode ? colX((idx + 1) / 2) : (colX(idx / 2) + colX(idx / 2 + 1)) / 2;
        if (t === '||' || t === 'd') {
          parts.push(`<line x1="${px - 2.5}" y1="${rowXH + 2}" x2="${px - 2.5}" y2="${rowXH + rowYpH - 2}" stroke="currentColor" stroke-width="1.3"/>`);
          parts.push(`<line x1="${px + 2.5}" y1="${rowXH + 2}" x2="${px + 2.5}" y2="${rowXH + rowYpH - 2}" stroke="currentColor" stroke-width="1.3"/>`);
        } else if (t === '|') {
          parts.push(`<line x1="${px}" y1="${rowXH + 2}" x2="${px}" y2="${rowXH + rowYpH - 2}" stroke="currentColor" stroke-width="1.2"/>`);
        } else {
          parts.push(`<text x="${px}" y="${ypMid + 5}" text-anchor="middle" font-size="${t === '+' || t === '-' ? 18 : 15}" font-weight="${t === '+' || t === '-' ? 700 : 400}" font-family="Times New Roman, serif" fill="currentColor">${escHtml(t === '-' ? '−' : t)}</text>`);
        }
      });
    } else {
      // Interval-only signs
      for (let i = 0; i < n - 1; i++) {
        const sgn = (yPrimeSigns[i] || '').trim();
        if (!sgn) continue;
        const mx = (colX(i) + colX(i + 1)) / 2;
        parts.push(`<text x="${mx}" y="${ypMid + 5}" text-anchor="middle" font-size="18" font-weight="700" fill="currentColor">${escHtml(sgn === '-' ? '−' : sgn)}</text>`);
      }
      for (let i = 1; i < n - 1; i++) {
        const yv = (yVals[i] || '').trim();
        const px = colX(i);
        if (yv.includes('||')) {
          parts.push(`<line x1="${px - 2.5}" y1="${rowXH + 2}" x2="${px - 2.5}" y2="${rowXH + rowYpH - 2}" stroke="currentColor" stroke-width="1.3"/>`);
          parts.push(`<line x1="${px + 2.5}" y1="${rowXH + 2}" x2="${px + 2.5}" y2="${rowXH + rowYpH - 2}" stroke="currentColor" stroke-width="1.3"/>`);
        } else {
          parts.push(`<text x="${px}" y="${ypMid + 5}" text-anchor="middle" font-size="15" font-family="Times New Roman, serif" fill="currentColor">0</text>`);
        }
      }
    }
  }

  // Row 3: y variation arrows & values
  if (hasYRow) {
    const yTop = rowXH + rowYpH + 22;
    const yBot = rowXH + rowYpH + rowYH - 16;
    const yMid = (yTop + yBot) / 2;

    // Extract interval signs to position high/low endpoints
    const intervalSigns: string[] = [];
    if (showYPrime) {
      const isInterleaved = yPrimeSigns.length >= 2 * n - 3;
      for (let i = 0; i < n - 1; i++) {
        intervalSigns.push((isInterleaved ? yPrimeSigns[i * 2] : yPrimeSigns[i]) || '+');
      }
    }

    interface YNodePos {
      leftVal?: string;
      rightVal?: string;
      isDouble: boolean;
      leftY: number;
      rightY: number;
    }

    const nodes: YNodePos[] = [];
    for (let i = 0; i < n; i++) {
      const raw = (yVals[i] || '').trim();
      const prevSign = i > 0 ? intervalSigns[i - 1] : '';
      const nextSign = i < n - 1 ? intervalSigns[i] : '';

      if (raw.includes('||')) {
        const [lv, rv] = raw.split('||').map((p) => formatBBTMathText(p));
        const leftY = lv.includes('+∞') ? yTop : lv.includes('−∞') || lv.includes('-∞') ? yBot : prevSign === '+' ? yTop : yBot;
        const rightY = rv.includes('+∞') ? yTop : rv.includes('−∞') || rv.includes('-∞') ? yBot : nextSign === '+' ? yBot : yTop;
        nodes.push({ leftVal: lv, rightVal: rv, isDouble: true, leftY, rightY });
      } else {
        const val = formatBBTMathText(raw);
        let py = yMid;
        if (val.includes('+∞')) py = yTop;
        else if (val.includes('−∞') || val.includes('-∞')) py = yBot;
        else if (prevSign === '+' && nextSign === '-') py = yTop;
        else if (prevSign === '-' && nextSign === '+') py = yBot;
        else if (i === 0) py = nextSign === '+' ? yBot : yTop;
        else if (i === n - 1) py = prevSign === '+' ? yTop : yBot;
        nodes.push({ leftVal: val, rightVal: val, isDouble: false, leftY: py, rightY: py });
      }
    }

    // Draw nodes and double bars
    nodes.forEach((nd, i) => {
      const px = colX(i);
      if (nd.isDouble) {
        parts.push(`<line x1="${px - 2.5}" y1="${rowXH + rowYpH + 2}" x2="${px - 2.5}" y2="${totalH - 2}" stroke="currentColor" stroke-width="1.3"/>`);
        parts.push(`<line x1="${px + 2.5}" y1="${rowXH + rowYpH + 2}" x2="${px + 2.5}" y2="${totalH - 2}" stroke="currentColor" stroke-width="1.3"/>`);
        if (nd.leftVal) {
          parts.push(`<text x="${px - 8}" y="${nd.leftY + 5}" text-anchor="end" font-size="14" font-family="Times New Roman, serif" fill="currentColor">${escHtml(nd.leftVal)}</text>`);
        }
        if (nd.rightVal) {
          parts.push(`<text x="${px + 8}" y="${nd.rightY + 5}" text-anchor="start" font-size="14" font-family="Times New Roman, serif" fill="currentColor">${escHtml(nd.rightVal)}</text>`);
        }
      } else if (nd.leftVal) {
        parts.push(`<text x="${px}" y="${nd.leftY + 5}" text-anchor="middle" font-size="15" font-family="Times New Roman, serif" fill="currentColor">${escHtml(nd.leftVal)}</text>`);
      }
    });

    // Draw arrows between consecutive nodes
    for (let i = 0; i < n - 1; i++) {
      const a = nodes[i];
      const b = nodes[i + 1];
      const x1 = colX(i) + (a.isDouble ? 24 : 20);
      const x2 = colX(i + 1) - (b.isDouble ? 24 : 20);
      const y1 = a.rightY;
      const y2 = b.leftY;
      if (x2 > x1 + 6) {
        parts.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="currentColor" stroke-width="1.4" marker-end="url(#${uid}_arr)"/>`);
      }
    }
  }

  parts.push('</svg>');
  return parts.join('');
}

/**
 * Compile LaTeX \begin{tkztab}...\end{tkztab} directly into textbook SVG
 */
export function compileTkzTabToSVG(latexBlock: string): string | null {
  if (!latexBlock || !/\\begin\{tkztab\}/i.test(latexBlock)) return null;
  const initMatch = latexBlock.match(/\\tkzTabInit(?:\[[^\]]*\])?\{([\s\S]*?)\}\{([\s\S]*?)\}/);
  if (!initMatch) return null;

  const rowSpecs = initMatch[1].split(',').map((s) => s.split('/')[0].trim()).filter(Boolean);
  const xVals = initMatch[2].split(',').map((s) => s.trim()).filter(Boolean);

  const lineMatch = latexBlock.match(/\\tkzTabLine(?:\[[^\]]*\])?\{([\s\S]*?)\}/);
  let yPrimeSigns = lineMatch
    ? lineMatch[1].split(',').map((s) => {
        const t = s.trim();
        if (t === 'd') return '||';
        if (t === 'z') return '0';
        if (t === 't') return '|';
        return t;
      })
    : [];
  // Standard tkz-tab syntax wraps interior tokens with leading/trailing commas: {,+,0,-,0,+,}
  if (yPrimeSigns.length >= 2 && yPrimeSigns[0] === '') yPrimeSigns = yPrimeSigns.slice(1);
  if (yPrimeSigns.length >= 1 && yPrimeSigns[yPrimeSigns.length - 1] === '') yPrimeSigns = yPrimeSigns.slice(0, -1);

  const varMatch = latexBlock.match(/\\tkzTabVar(?:\[[^\]]*\])?\{([\s\S]*?)\}/);
  const yVals: string[] = [];
  if (varMatch) {
    const tokens = varMatch[1].split(',').map((s) => s.trim());
    for (const tok of tokens) {
      if (tok.includes('D')) {
        // e.g. +D-/+∞/-∞ or -D+/-∞/+∞
        const slashParts = tok.split('/').slice(1);
        yVals.push(`${slashParts[0] || ''}||${slashParts[1] || ''}`);
      } else {
        const slashIdx = tok.indexOf('/');
        yVals.push(slashIdx >= 0 ? tok.slice(slashIdx + 1).trim() : tok.replace(/^[+-]+/, ''));
      }
    }
  }

  return compileBBTDataToSVG({
    xVals,
    yPrimeSigns,
    yVals,
    yPrimeLabel: rowSpecs[1] || "y'",
    yLabel: rowSpecs[2] || 'y',
    showYPrime: yPrimeSigns.length > 0,
  });
}

/**
 * Compile LaTeX BBT \begin{array}...\end{array} into textbook SVG (returns null for normal matrices)
 */
export function compileBBTLatexToSVG(arrayBlock: string): string | null {
  if (!arrayBlock) return null;
  const hasBbtHints = /(\\infty|\\nearrow|\\searrow|\\text\{Bảng\}|f'|y'|\\hline)/i.test(arrayBlock);
  const rows = arrayBlock
    .replace(/^[\s\S]*?\\begin\{(?:array|tabular)\}\{[^}]*\}/i, '')
    .replace(/\\end\{(?:array|tabular)\}[\s\S]*$/i, '')
    .replace(/\\hline/g, '')
    .split(/\\\\/)
    .map((r) => r.trim())
    .filter(Boolean);

  if (!hasBbtHints || rows.length < 2 || rows.length > 4) return null;

  const firstCells = rows[0].split('&').map((c) => c.trim());
  const firstLabel = firstCells[0].replace(/\$|\s/g, '').toLowerCase();
  if (firstLabel !== 'x') return null;

  const xVals = firstCells.slice(1).filter(Boolean);
  if (xVals.length < 2) return null;

  const secondCells = rows[1].split('&').map((c) => c.trim());
  const yPrimeLabel = formatBBTMathText(secondCells[0]) || "y'";
  const yPrimeSigns = secondCells.slice(1).map((c) => c.replace(/\$|\s/g, ''));

  let yLabel = 'y';
  let yVals: string[] = [];
  if (rows.length >= 3) {
    const thirdCells = rows[2].split('&').map((c) => c.trim());
    yLabel = formatBBTMathText(thirdCells[0]) || 'y';
    yVals = thirdCells.slice(1).filter((c) => !/^\\(nearrow|searrow|rightarrow)$/.test(c.trim()));
  }

  return compileBBTDataToSVG({
    xVals,
    yPrimeSigns,
    yVals,
    yPrimeLabel,
    yLabel,
    showYPrime: yPrimeSigns.length > 0,
  });
}

/**
 * Compile non-BBT \begin{tabular}{...}...\end{tabular} into clean HTML table preserving math
 */
export function compileTabularToHTML(tabularBlock: string): string | null {
  const m = tabularBlock.match(/\\begin\{tabular\}\{([^}]*)\}([\s\S]*?)\\end\{tabular\}/i);
  if (!m) return null;
  const body = m[2].trim();
  const rawRows = body
    .split(/\\\\/)
    .map((r) => r.replace(/\\hline|\\cline\{[^}]*\}/g, '').trim())
    .filter(Boolean);

  if (rawRows.length === 0) return null;

  const htmlRows = rawRows.map((row, rIdx) => {
    const cells = row.split('&').map((c) => c.trim());
    const tag = rIdx === 0 ? 'th' : 'td';
    const tds = cells.map((cell) => {
      const mc = cell.match(/^\\multicolumn\{(\d+)\}\{[^}]*\}\{([\s\S]*)\}$/);
      if (mc) {
        return `<${tag} colspan="${mc[1]}">${renderInlineMath(mc[2])}</${tag}>`;
      }
      return `<${tag}>${renderInlineMath(cell)}</${tag}>`;
    });
    return `<tr>${tds.join('')}</tr>`;
  });

  return `<div class="overflow-x-auto my-3"><table class="tbs-latex-table">${htmlRows.join('')}</table></div>`;
}

/**
 * Render a single LaTeX expression via bundled KaTeX (with Vietnamese macros & safe fallback)
 */
export function renderKatexExpr(tex: string, displayMode = false): string {
  try {
    return katex.renderToString(tex.trim(), {
      displayMode,
      throwOnError: false,
      strict: false,
      trust: false,
      macros: { ...VIET_MATH_MACROS },
    });
  } catch {
    return `<code class="text-rose-600">${escHtml(tex)}</code>`;
  }
}

/**
 * Render inline & display math delimiters ($$...$$, \[...\], $...$, \(...\)) using KaTeX
 */
export function renderInlineMath(input: string): string {
  if (!input) return '';
  let s = input;
  // Display math $$...$$ and \[...\]
  s = s.replace(/\$\$([\s\S]+?)\$\$/g, (_, tex) => `<div class="my-2 overflow-x-auto">${renderKatexExpr(tex, true)}</div>`);
  s = s.replace(/\\\[([\s\S]+?)\\\]/g, (_, tex) => `<div class="my-2 overflow-x-auto">${renderKatexExpr(tex, true)}</div>`);
  // Inline math \(...\) and $...$
  s = s.replace(/\\\(([\s\S]+?)\\\)/g, (_, tex) => renderKatexExpr(tex, false));
  s = s.replace(/(?<!\\)\$([^$\n]+?)(?<!\\)\$/g, (_, tex) => renderKatexExpr(tex, false));
  return s;
}

/**
 * Strip leading option prefixes like "A.", "B)", "$A.$" cleanly
 */
export function stripOptionPrefix(text: string): string {
  if (!text) return '';
  const trimmed = String(text).trim();
  // Case 1: prefix itself wrapped in $...$, e.g. "$A.$ $0$" or "$\textbf{A}.$ x"
  if (/^\$\s*(?:\\textbf\{)?[A-Da-d](?:\})?\s*[.):]\s*\$/.test(trimmed)) {
    return trimmed.replace(/^\$\s*(?:\\textbf\{)?[A-Da-d](?:\})?\s*[.):]\s*\$\s*/, '').trim();
  }
  // Case 2: standard prefix "A. $0$", "B) ...", "**C.** ..." (never consume the answer's opening $)
  return trimmed
    .replace(/^(?:\*\*)?(?:\\textbf\{)?[A-Da-d](?:\})?(?:\*\*)?\s*[.):]\s*/, '')
    .trim();
}

export function stripQuestionPrefix(text: string): string {
  if (!text) return '';
  return String(text)
    .trim()
    .replace(/^(?:Câu|Bài|Question)\s*\d+\s*[.:]?\s*/i, '')
    .trim();
}

/**
 * Auto-wrap bare LaTeX option strings in $...$ if missing delimiters
 */
export function ensureMathDelimiters(text: string): string {
  if (!text) return '';
  const s = text.trim();
  if (!s.includes('$') && /\\(frac|dfrac|sqrt|int|sum|lim|infty|pi|sin|cos|tan|log|ln|vec|overrightarrow|le|ge|ne|in|cup|cap|subset)\b/.test(s)) {
    return `$${s}$`;
  }
  return s;
}

/**
 * Master Rich-Text & Math Renderer (replaces parseMarkdownSafe + Quiz.rich + formatLatexForPreview)
 * Pipeline: Heal control chars -> Protect SVGs, tkztab, BBT arrays, tabular, math -> Markdown -> KaTeX -> DOMPurify
 */
export function renderMathMarkdown(raw: string | null | undefined, options: { inline?: boolean } = {}): string {
  if (!raw) return '';
  let text = healCorruptedControlChars(String(raw));

  const placeholders: string[] = [];
  const hold = (html: string): string => {
    const idx = placeholders.length;
    placeholders.push(html);
    return `@@TBS_PH_${idx}@@`;
  };

  // Trusted KaTeX outputs (rendered with trust:false) are restored AFTER DOMPurify
  // so browser DOMPurify never strips KaTeX stretchy SVGs (\overrightarrow, \sqrt, \widehat...)
  const katexPlaceholders: string[] = [];
  const holdKatex = (html: string): string => {
    const idx = katexPlaceholders.length;
    katexPlaceholders.push(html);
    return `@@TBS_KX_${idx}@@`;
  };

  // 1. Protect fenced or raw inline <svg>...</svg>
  text = text.replace(/```(?:xml|svg|html)?\s*(<svg[\s\S]*?<\/svg>)\s*```/gi, (_, svg) => hold(`<div class="my-2 flex justify-center">${svg}</div>`));
  text = text.replace(/<svg[\s\S]*?<\/svg>/gi, (svg) => hold(`<div class="my-2 flex justify-center">${svg}</div>`));

  // 2. Compile \begin{tkztab}...\end{tkztab}
  text = text.replace(/\\begin\{tkztab\}[\s\S]*?\\end\{tkztab\}/gi, (blk) => {
    const svg = compileTkzTabToSVG(blk);
    return svg ? hold(`<div class="my-3 overflow-x-auto flex justify-center">${svg}</div>`) : blk;
  });

  // 3. Compile BBT \begin{array}...\end{array}
  text = text.replace(/\$?\s*\\begin\{array\}\{[^}]*\}[\s\S]*?\\end\{array\}\s*\$?/gi, (blk) => {
    const svg = compileBBTLatexToSVG(blk);
    return svg ? hold(`<div class="my-3 overflow-x-auto flex justify-center">${svg}</div>`) : blk;
  });

  // 4. Compile non-BBT \begin{tabular}...\end{tabular}
  text = text.replace(/\\begin\{tabular\}\{[^}]*\}[\s\S]*?\\end\{tabular\}/gi, (blk) => {
    const tbl = compileTabularToHTML(blk);
    return tbl ? hold(tbl) : blk;
  });

  // 5. Render & protect math blocks BEFORE Markdown so underscores/backslashes aren't mangled
  text = text.replace(/\$\$([\s\S]+?)\$\$/g, (_, tex) => holdKatex(`<div class="my-2 overflow-x-auto">${renderKatexExpr(tex, true)}</div>`));
  text = text.replace(/\\\[([\s\S]+?)\\\]/g, (_, tex) => holdKatex(`<div class="my-2 overflow-x-auto">${renderKatexExpr(tex, true)}</div>`));
  text = text.replace(/\\\(([\s\S]+?)\\\)/g, (_, tex) => holdKatex(renderKatexExpr(tex, false)));
  text = text.replace(/(?<!\\)\$([^$\n]+?)(?<!\\)\$/g, (_, tex) => holdKatex(renderKatexExpr(tex, false)));

  // 6. Highlight syntax ==text== & common LaTeX text formatting macros (outside math)
  text = text.replace(/==([^=\n]+)==/g, '<mark class="tbs-hl">$1</mark>');
  text = text.replace(/\\includegraphics(?:\[[^\]]*\])?\{([^}]+)\}/g, (_, url) => {
    const optUrl = optimizeMediaUrl(url.trim());
    return hold(
      `<div class="my-2 flex justify-center"><img src="${escHtml(optUrl)}" alt="Hình minh họa LaTeX" class="max-h-72 max-w-full rounded-xl border border-slate-200 dark:border-slate-700 object-contain shadow-sm" loading="lazy" /></div>`
    );
  });
  text = text.replace(/\\textbf\{([^{}]+)\}/g, '<strong>$1</strong>');
  text = text.replace(/\\textit\{([^{}]+)\}/g, '<em>$1</em>');
  text = text.replace(/\\underline\{([^{}]+)\}/g, '<u>$1</u>');
  text = text.replace(/\\textcolor\{([a-zA-Z0-9#]+)\}\{([^{}]+)\}/g, '<span style="color:$1">$2</span>');
  text = text.replace(/\\begin\{center\}([\s\S]*?)\\end\{center\}/g, '<div class="text-center my-2">$1</div>');

  // 7. Optimize Markdown image URLs ![alt](url)
  text = text.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_, alt, url) => {
    const optUrl = optimizeMediaUrl(url);
    return hold(`<div class="my-2 flex justify-center"><img src="${escHtml(optUrl)}" alt="${escHtml(alt)}" class="max-h-80 max-w-full rounded-xl border border-slate-200 dark:border-slate-700 object-contain shadow-sm" loading="lazy" /></div>`);
  });

  // 8. Parse Markdown safely
  let html = options.inline
    ? (marked.parseInline(text, { breaks: true }) as string)
    : (marked.parse(text, { breaks: true }) as string);

  // 9. Restore non-KaTeX placeholders & run mandatory DOMPurify pass on all user HTML/SVG/Markdown
  html = html.replace(/@@TBS_PH_(\d+)@@/g, (_, idx) => placeholders[Number(idx)] ?? '');
  html = sanitizeHtmlSafe(html);

  // 10. Restore trusted KaTeX (trust:false) HTML+SVG math blocks intact
  html = html.replace(/@@TBS_KX_(\d+)@@/g, (_, idx) => katexPlaceholders[Number(idx)] ?? '');

  return html;
}

/**
 * Render question image field (raw SVG, data URI, or web URL) safely
 */
export function renderQuestionImageHtml(imgVal: string | null | undefined): string {
  const clean = normalizeQuestionImage(imgVal);
  if (!clean) return '';
  if (clean.includes('<svg') && clean.includes('</svg>')) {
    return sanitizeHtmlSafe(`<div class="my-3 flex justify-center overflow-x-auto">${clean}</div>`);
  }
  const url = optimizeMediaUrl(clean);
  return sanitizeHtmlSafe(
    `<div class="my-3 flex justify-center"><img src="${escHtml(url)}" alt="Hình minh họa câu hỏi" class="max-h-80 max-w-full rounded-xl border border-slate-200 dark:border-slate-700 object-contain shadow-sm" loading="lazy" /></div>`
  );
}
