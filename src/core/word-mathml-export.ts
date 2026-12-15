import katex from 'katex';
import { generateOxyGraphSVG } from '@math/math-visual-svg';
import { normalizeQuestionImage } from '@math/math-renderer';
import type { PlotConfig, SolidConfig } from '@math/types';

function escapeXml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Converts inline/display LaTeX formulas into Native MathML (<math xmlns="...">)
 * using KaTeX `output: 'mathml'` so Microsoft Word parses them directly into editable OMML equations!
 */
export function textToWordMathML(raw: string): string {
  const input = (raw || '').normalize('NFC');
  if (!input) return '';

  // Tokenize $$...$$, \[...\], $...$, \(...\)
  const tokenRe = /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\$(?:\\.|[^$\\])+\$|\\\([\s\S]+?\\\))/g;
  let lastIdx = 0;
  const parts: string[] = [];
  let m: RegExpExecArray | null;

  while ((m = tokenRe.exec(input)) !== null) {
    if (m.index > lastIdx) {
      parts.push(escapeXml(input.slice(lastIdx, m.index)).replace(/\n/g, '<br/>'));
    }
    const token = m[0];
    let isDisplay = false;
    let body = '';
    if (token.startsWith('$$') && token.endsWith('$$')) {
      isDisplay = true;
      body = token.slice(2, -2);
    } else if (token.startsWith('\\[') && token.endsWith('\\]')) {
      isDisplay = true;
      body = token.slice(2, -2);
    } else if (token.startsWith('\\(') && token.endsWith('\\)')) {
      body = token.slice(2, -2);
    } else {
      body = token.slice(1, -1);
    }

    try {
      const rendered = katex.renderToString(body.trim(), {
        displayMode: isDisplay,
        output: 'mathml',
        throwOnError: false,
        strict: false,
      });
      const mathMatch = rendered.match(/<math[\s\S]*?<\/math>/i);
      if (mathMatch) {
        parts.push(isDisplay ? `<div style="text-align:center;margin:4pt 0;">${mathMatch[0]}</div>` : mathMatch[0]);
      } else {
        parts.push(escapeXml(token));
      }
    } catch {
      parts.push(escapeXml(token));
    }

    lastIdx = tokenRe.lastIndex;
  }

  if (lastIdx < input.length) {
    parts.push(escapeXml(input.slice(lastIdx)).replace(/\n/g, '<br/>'));
  }

  return parts.join('');
}

/**
 * Projects a SolidConfig 3D model into a crisp static SVG wireframe
 * so Word (.doc) exports preserve 3D interactive figures instead of dropping them.
 */
export function solidConfigToStaticSVG(solid: SolidConfig, width = 340, height = 240): string {
  const vertsMap: Record<string, [number, number, number]> = {};
  if (solid.P) {
    Object.entries(solid.P).forEach(([k, v]) => {
      vertsMap[k] = v;
    });
  }
  if (Array.isArray(solid.verts)) {
    solid.verts.forEach((v) => {
      vertsMap[v.id] = [v.x, v.y, v.z];
    });
  } else if (solid.verts && typeof solid.verts === 'object') {
    Object.entries(solid.verts).forEach(([k, v]) => {
      vertsMap[k] = v;
    });
  }

  const names = Object.keys(vertsMap);
  if (names.length === 0) return '';

  const yaw = ((solid.yaw ?? -32) * Math.PI) / 180;
  const pitch = ((solid.pitch ?? 20) * Math.PI) / 180;
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);

  const projected: Record<string, { x: number; y: number }> = {};
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const name of names) {
    const [vx, vy, vz] = vertsMap[name];
    const rx = vx * cy - vy * sy;
    const ry = vx * sy + vy * cy;
    const px = rx;
    const py = vz * cp - ry * sp;
    projected[name] = { x: px, y: py };
    if (px < minX) minX = px;
    if (px > maxX) maxX = px;
    if (py < minY) minY = py;
    if (py > maxY) maxY = py;
  }

  const pad = 34;
  const spanX = Math.max(0.01, maxX - minX);
  const spanY = Math.max(0.01, maxY - minY);
  const scale = Math.min((width - 2 * pad) / spanX, (height - 2 * pad) / spanY);
  const cx = width / 2;
  const cyPos = height / 2;
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;

  const toScreen = (p: { x: number; y: number }) => ({
    x: cx + (p.x - midX) * scale,
    y: cyPos - (p.y - midY) * scale,
  });

  const allEdges = [...(solid.edges || []), ...(solid.segs || [])];
  const edgeLines: string[] = [];
  for (const e of allEdges) {
    let u = '';
    let v = '';
    let dashed = false;
    let color = '#1e293b';
    if (Array.isArray(e)) {
      u = e[0];
      v = e[1];
    } else {
      u = e.from || e.a || '';
      v = e.to || e.b || '';
      dashed = Boolean(e.dashed || e.dash);
      const c = e.color || e.col;
      if (c === 'R' || c === 'red') color = '#dc2626';
      else if (c === 'B' || c === 'blue') color = '#1d4ed8';
      else if (c === 'G' || c === 'green') color = '#15803d';
    }
    const a = projected[u];
    const b = projected[v];
    if (!a || !b) continue;
    const pa = toScreen(a);
    const pb = toScreen(b);
    edgeLines.push(
      `<line x1="${pa.x.toFixed(1)}" y1="${pa.y.toFixed(1)}" x2="${pb.x.toFixed(1)}" y2="${pb.y.toFixed(1)}" stroke="${color}" stroke-width="${dashed ? '1.3' : '2'}" ${dashed ? 'stroke-dasharray="5,4"' : ''} />`
    );
  }

  const labelEls: string[] = [];
  for (const name of names) {
    const p = toScreen(projected[name]);
    labelEls.push(
      `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="2.6" fill="#0f172a"/>` +
        `<text x="${(p.x + 6).toFixed(1)}" y="${(p.y - 5).toFixed(1)}" font-family="Times New Roman, serif" font-size="13" font-weight="700" fill="#0f172a">${escapeXml(name)}</text>`
    );
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
    <rect width="${width}" height="${height}" rx="8" fill="#ffffff" stroke="#e2e8f0"/>
    ${edgeLines.join('')}
    ${labelEls.join('')}
  </svg>`;
}

/**
 * Generates embedded HTML (<img> with base64 SVG or URL) for any visual attached to a question:
 * `image`, `plot` (2D interactive graph -> static SVG), or `solid` (3D wireframe -> static SVG).
 */
export function questionVisualToWordHtml(q: {
  image?: string;
  plot?: PlotConfig;
  solid?: SolidConfig;
}): string {
  const blocks: string[] = [];

  const embedSvg = (svg: string, widthPx = 350) => {
    const b64 =
      typeof btoa === 'function'
        ? btoa(unescape(encodeURIComponent(svg)))
        : Buffer.from(svg, 'utf8').toString('base64');
    blocks.push(
      `<p style="text-align:center;margin:6pt 0;"><img src="data:image/svg+xml;base64,${b64}" width="${widthPx}" /></p>`
    );
  };

  const clean = normalizeQuestionImage(q.image);
  if (clean) {
    if (clean.includes('<svg')) {
      embedSvg(clean, 360);
    } else {
      blocks.push(`<p style="text-align:center;margin:6pt 0;"><img src="${clean}" width="360" /></p>`);
    }
  }

  if (q.plot && q.plot.fns && q.plot.fns.length > 0) {
    const mainFn = q.plot.fns[0];
    const svg = generateOxyGraphSVG({
      expr: mainFn.expr,
      xmin: q.plot.xmin ?? -5,
      xmax: q.plot.xmax ?? 5,
      ymin: q.plot.ymin ?? -5,
      ymax: q.plot.ymax ?? 5,
      label: mainFn.label || q.plot.title || `y = ${mainFn.expr}`,
    });
    embedSvg(svg, 360);
  }

  if (q.solid && (q.solid.verts || q.solid.P)) {
    const svg = solidConfigToStaticSVG(q.solid);
    if (svg) embedSvg(svg, 320);
  }

  return blocks.join('');
}
