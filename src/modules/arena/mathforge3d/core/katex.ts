import katex from 'katex';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Render prose mixed with $$...$$ (display) and $...$ (inline) KaTeX to safe HTML.
 * Automatically applies \displaystyle to inline fractions, integrals, limits, and sums
 * matching the standard Vietnamese LaTeX (\everymath{\displaystyle}) textbook convention.
 */
export function renderLatexToHtml(text: string): string {
  if (!text) return '';
  const regex = /(\$\$[\s\S]+?\$\$|\$(?:\\.|[^$\\])+\$)/g;
  let lastIndex = 0;
  let result = '';
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      result += escapeHtml(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    const isDisplay = token.startsWith('$$');
    let expr = isDisplay ? token.slice(2, -2).trim() : token.slice(1, -1).trim();

    if (!isDisplay && /\\(?:frac|dfrac|int|sum|lim|prod)\b/.test(expr) && !expr.startsWith('\\displaystyle')) {
      expr = `\\displaystyle ${expr}`;
    }

    try {
      result += katex.renderToString(expr, {
        displayMode: isDisplay,
        throwOnError: false,
        strict: false,
      });
    } catch {
      result += `<code class="text-rose-700">${escapeHtml(token)}</code>`;
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    result += escapeHtml(text.slice(lastIndex));
  }
  return result;
}

/**
 * Validate all $...$ and $$...$$ segments in a string before CMS publish
 */
export function validateKaTeXSyntax(text: string): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!text) return { valid: true, errors };

  const strippedDisplay = text.replace(/\$\$[\s\S]*?\$\$/g, '');
  const singleDollars = (strippedDisplay.match(/(?<!\\)\$/g) ?? []).length;
  if (singleDollars % 2 !== 0) {
    errors.push('Thiếu dấu đóng/mở $ trong biểu thức KaTeX.');
  }

  const regex = /(\$\$[\s\S]+?\$\$|\$(?:\\.|[^$\\])+\$)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const token = match[0];
    const isDisplay = token.startsWith('$$');
    const expr = isDisplay ? token.slice(2, -2).trim() : token.slice(1, -1).trim();
    try {
      katex.renderToString(expr, {
        displayMode: isDisplay,
        throwOnError: true,
        strict: false,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lỗi cú pháp KaTeX';
      errors.push(`Lỗi tại "${token}": ${msg}`);
    }
  }

  return { valid: errors.length === 0, errors };
}
