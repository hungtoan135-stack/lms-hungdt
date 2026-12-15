/**
 * =========================================================================
 * SAFE RECURSIVE-DESCENT MATH EXPRESSION AST COMPILER & EVALUATOR
 * =========================================================================
 * Zero `eval()` / zero `new Function()`. Eliminates code-injection / XSS
 * completely while supporting rich Vietnamese & LaTeX-adjacent math syntax:
 *   - Implicit multiplication: 2x, 3sin(x), (x+1)(x-1), 2pi
 *   - Power operator `^` (right-associative) and `**`
 *   - Vietnamese decimal comma normalization when safe
 *   - Full Math function library: sin, cos, tan, cot, asin, acos, atan,
 *     sinh, cosh, tanh, sqrt, cbrt, abs, ln, log, log10, log2, exp, floor,
 *     ceil, round, sign, min, max, pow
 * =========================================================================
 */

type TokenType = 'num' | 'id' | 'op' | 'lparen' | 'rparen' | 'comma' | 'eof';

interface Token {
  type: TokenType;
  value: string;
}

type ASTNode =
  | { kind: 'num'; value: number }
  | { kind: 'var'; name: string }
  | { kind: 'unary'; op: '+' | '-'; arg: ASTNode }
  | { kind: 'binary'; op: '+' | '-' | '*' | '/' | '^'; left: ASTNode; right: ASTNode }
  | { kind: 'call'; name: string; args: ASTNode[] };

const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  PI: Math.PI,
  e: Math.E,
  E: Math.E,
  inf: Infinity,
  infinity: Infinity,
};

const FUNCTIONS: Record<string, (...args: number[]) => number> = {
  sin: (x) => Math.sin(x),
  cos: (x) => Math.cos(x),
  tan: (x) => Math.tan(x),
  tg: (x) => Math.tan(x),
  cot: (x) => 1 / Math.tan(x),
  cotg: (x) => 1 / Math.tan(x),
  sec: (x) => 1 / Math.cos(x),
  csc: (x) => 1 / Math.sin(x),
  asin: (x) => Math.asin(x),
  acos: (x) => Math.acos(x),
  atan: (x) => Math.atan(x),
  atan2: (y, x) => Math.atan2(y, x),
  sinh: (x) => Math.sinh(x),
  cosh: (x) => Math.cosh(x),
  tanh: (x) => Math.tanh(x),
  sqrt: (x) => Math.sqrt(x),
  cbrt: (x) => Math.cbrt(x),
  abs: (x) => Math.abs(x),
  ln: (x) => Math.log(x),
  log: (x, base) => (base !== undefined ? Math.log(x) / Math.log(base) : Math.log(x)),
  log10: (x) => Math.log10(x),
  log2: (x) => Math.log2(x),
  exp: (x) => Math.exp(x),
  floor: (x) => Math.floor(x),
  ceil: (x) => Math.ceil(x),
  round: (x) => Math.round(x),
  sign: (x) => Math.sign(x),
  min: (...a) => Math.min(...a),
  max: (...a) => Math.max(...a),
  pow: (a, b) => Math.pow(a, b),
};

/**
 * Normalize common JS/LaTeX math notations into clean expression syntax
 */
export function preprocessMathExpr(raw: string): string {
  if (!raw || typeof raw !== 'string') return '';
  let s = raw.trim();
  // Strip outer $ delimiters if passed accidentally
  s = s.replace(/^\$+|\$+$/g, '').trim();
  // Convert Math.fn -> fn
  s = s.replace(/\bMath\./g, '');
  // Convert ** -> ^
  s = s.replace(/\*\*/g, '^');
  // Convert Unicode operators
  s = s
    .replace(/−|–|—/g, '-')
    .replace(/×|·/g, '*')
    .replace(/÷/g, '/')
    .replace(/π/g, 'pi')
    .replace(/√\s*\(/g, 'sqrt(')
    .replace(/√([0-9]+(?:\.[0-9]+)?)/g, 'sqrt($1)');

  // Convert simple LaTeX \frac{a}{b}, \dfrac{a}{b}, \sqrt{a}
  for (let guard = 0; guard < 8 && /\\d?frac\s*\{/.test(s); guard++) {
    s = s.replace(/\\d?frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, '(($1)/($2))');
  }
  for (let guard = 0; guard < 8 && /\\sqrt\s*\{/.test(s); guard++) {
    s = s.replace(/\\sqrt\s*\{([^{}]+)\}/g, 'sqrt($1)');
  }
  s = s
    .replace(/\\pi\b/g, 'pi')
    .replace(/\\cdot/g, '*')
    .replace(/\\times/g, '*')
    .replace(/\\left|\\right/g, '')
    .replace(/\\(sin|cos|tan|cot|ln|log|exp|abs)\b/g, '$1')
    .replace(/\{([^{}]+)\}/g, '($1)');

  // Replace Vietnamese comma decimal only when surrounded by digits and NOT inside multi-arg function calls like max(1,2)
  // For safety, replace `digit,digit` when not preceded by min/max/pow/log/atan2 context
  if (!/\b(min|max|pow|log|atan2)\s*\(/i.test(s)) {
    s = s.replace(/(\d),(\d)/g, '$1.$2');
  }

  return s;
}

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const len = input.length;

  while (i < len) {
    const ch = input[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    // Number literal (including scientific notation like 1e-3)
    if (/[0-9.]/.test(ch)) {
      let start = i;
      let hasDot = ch === '.';
      i++;
      while (i < len) {
        const c = input[i];
        if (/[0-9]/.test(c)) {
          i++;
        } else if (c === '.' && !hasDot) {
          hasDot = true;
          i++;
        } else if ((c === 'e' || c === 'E') && i + 1 < len && /[0-9+-]/.test(input[i + 1])) {
          i++;
          if (input[i] === '+' || input[i] === '-') i++;
        } else {
          break;
        }
      }
      tokens.push({ type: 'num', value: input.slice(start, i) });
      continue;
    }

    // Identifier (function, constant, or variable)
    if (/[a-zA-Z_]/.test(ch)) {
      let start = i;
      i++;
      while (i < len && /[a-zA-Z0-9_]/.test(input[i])) i++;
      tokens.push({ type: 'id', value: input.slice(start, i) });
      continue;
    }

    if ('+-*/^'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    if (ch === '(' || ch === '[') {
      tokens.push({ type: 'lparen', value: '(' });
      i++;
      continue;
    }
    if (ch === ')' || ch === ']') {
      tokens.push({ type: 'rparen', value: ')' });
      i++;
      continue;
    }
    if (ch === ',') {
      tokens.push({ type: 'comma', value: ',' });
      i++;
      continue;
    }

    throw new Error(`Ký tự không hợp lệ trong biểu thức: "${ch}"`);
  }

  tokens.push({ type: 'eof', value: '' });
  return tokens;
}

/**
 * Insert implicit `*` tokens where mathematically standard:
 *   2x -> 2 * x,  2(x+1) -> 2 * (x+1),  (x+1)(x-1) -> (x+1) * (x-1),  x sin(x) -> x * sin(x)
 * Also splits compact single-letter variable products like `mx` when `mx` is neither a known function nor a declared arg.
 */
function expandImplicitMultiplication(rawTokens: Token[], knownVars: Set<string>): Token[] {
  const splitTokens: Token[] = [];
  for (let i = 0; i < rawTokens.length; i++) {
    const t = rawTokens[i];
    const next = rawTokens[i + 1];
    if (
      t.type === 'id' &&
      t.value.length > 1 &&
      !FUNCTIONS[t.value.toLowerCase()] &&
      !CONSTANTS[t.value] &&
      !knownVars.has(t.value) &&
      next?.type !== 'lparen'
    ) {
      // Check if every char is a known variable or 'e'
      const chars = t.value.split('');
      if (chars.every((c) => knownVars.has(c) || c === 'e' || /^[a-z]$/.test(c))) {
        chars.forEach((c, idx) => {
          if (idx > 0) splitTokens.push({ type: 'op', value: '*' });
          splitTokens.push({ type: 'id', value: c });
        });
        continue;
      }
    }
    splitTokens.push(t);
  }

  const out: Token[] = [];
  for (let i = 0; i < splitTokens.length; i++) {
    const cur = splitTokens[i];
    out.push(cur);
    const nxt = splitTokens[i + 1];
    if (!nxt || nxt.type === 'eof') continue;

    const curIsValue =
      cur.type === 'num' ||
      cur.type === 'rparen' ||
      (cur.type === 'id' && !FUNCTIONS[cur.value.toLowerCase()]);

    const nxtStartsFactor = nxt.type === 'id' || nxt.type === 'lparen' || nxt.type === 'num';

    // Do NOT insert `*` between a function name and its `(`
    if (cur.type === 'id' && FUNCTIONS[cur.value.toLowerCase()] && nxt.type === 'lparen') {
      continue;
    }

    if (curIsValue && nxtStartsFactor) {
      out.push({ type: 'op', value: '*' });
    }
  }
  return out;
}

class ExprParser {
  private pos = 0;
  private tokens: Token[];
  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  private peek(): Token {
    return this.tokens[this.pos] || { type: 'eof', value: '' };
  }

  private consume(): Token {
    return this.tokens[this.pos++] || { type: 'eof', value: '' };
  }

  parse(): ASTNode {
    const node = this.parseAddSub();
    if (this.peek().type !== 'eof') {
      throw new Error(`Biểu thức thừa ký tự tại "${this.peek().value}"`);
    }
    return node;
  }

  private parseAddSub(): ASTNode {
    let left = this.parseMulDiv();
    while (this.peek().type === 'op' && (this.peek().value === '+' || this.peek().value === '-')) {
      const op = this.consume().value as '+' | '-';
      const right = this.parseMulDiv();
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  private parseMulDiv(): ASTNode {
    let left = this.parseUnary();
    while (this.peek().type === 'op' && (this.peek().value === '*' || this.peek().value === '/')) {
      const op = this.consume().value as '*' | '/';
      const right = this.parseUnary();
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  private parseUnary(): ASTNode {
    if (this.peek().type === 'op' && (this.peek().value === '+' || this.peek().value === '-')) {
      const op = this.consume().value as '+' | '-';
      const arg = this.parseUnary();
      return { kind: 'unary', op, arg };
    }
    return this.parsePower();
  }

  private parsePower(): ASTNode {
    const base = this.parsePrimary();
    if (this.peek().type === 'op' && this.peek().value === '^') {
      this.consume();
      const exp = this.parseUnary(); // right-associative, allows x^-2
      return { kind: 'binary', op: '^', left: base, right: exp };
    }
    return base;
  }

  private parsePrimary(): ASTNode {
    const t = this.peek();

    if (t.type === 'num') {
      this.consume();
      const val = Number(t.value);
      if (Number.isNaN(val)) throw new Error(`Số không hợp lệ: ${t.value}`);
      return { kind: 'num', value: val };
    }

    if (t.type === 'id') {
      this.consume();
      const lower = t.value.toLowerCase();
      if (this.peek().type === 'lparen') {
        this.consume(); // '('
        const args: ASTNode[] = [];
        if (this.peek().type !== 'rparen') {
          args.push(this.parseAddSub());
          while (this.peek().type === 'comma') {
            this.consume();
            args.push(this.parseAddSub());
          }
        }
        if (this.peek().type !== 'rparen') {
          throw new Error(`Thiếu dấu đóng ngoặc ")" cho hàm ${t.value}`);
        }
        this.consume();
        return { kind: 'call', name: lower, args };
      }
      if (CONSTANTS[t.value] !== undefined) {
        return { kind: 'num', value: CONSTANTS[t.value] };
      }
      if (CONSTANTS[lower] !== undefined) {
        return { kind: 'num', value: CONSTANTS[lower] };
      }
      return { kind: 'var', name: t.value };
    }

    if (t.type === 'lparen') {
      this.consume();
      const inner = this.parseAddSub();
      if (this.peek().type !== 'rparen') {
        throw new Error('Thiếu dấu đóng ngoặc ")"');
      }
      this.consume();
      return inner;
    }

    throw new Error(`Token không mong đợi: "${t.value || t.type}"`);
  }
}

function evalNode(node: ASTNode, scope: Record<string, number>): number {
  switch (node.kind) {
    case 'num':
      return node.value;
    case 'var': {
      const v = scope[node.name];
      return v !== undefined ? v : NaN;
    }
    case 'unary': {
      const v = evalNode(node.arg, scope);
      return node.op === '-' ? -v : +v;
    }
    case 'binary': {
      const l = evalNode(node.left, scope);
      const r = evalNode(node.right, scope);
      switch (node.op) {
        case '+':
          return l + r;
        case '-':
          return l - r;
        case '*':
          return l * r;
        case '/':
          return r === 0 ? NaN : l / r;
        case '^':
          return Math.pow(l, r);
      }
    }
    case 'call': {
      const fn = FUNCTIONS[node.name];
      if (!fn) return NaN;
      const args = node.args.map((a) => evalNode(a, scope));
      return fn(...args);
    }
  }
}

export type CompiledMathFn = (...args: number[]) => number;

/**
 * Compile a math expression string into a fast, 100% sandboxed numeric evaluator.
 * Never throws during evaluation; returns NaN on invalid input or domain error.
 */
export function compileSafeExpr(expr: string, argNames: string[] = ['x']): CompiledMathFn {
  try {
    const clean = preprocessMathExpr(expr);
    if (!clean) return () => NaN;
    const knownVars = new Set(argNames);
    const rawTokens = tokenize(clean);
    const expanded = expandImplicitMultiplication(rawTokens, knownVars);
    const ast = new ExprParser(expanded).parse();

    return (...args: number[]) => {
      try {
        const scope: Record<string, number> = {};
        for (let i = 0; i < argNames.length; i++) {
          scope[argNames[i]] = args[i] ?? 0;
        }
        const result = evalNode(ast, scope);
        return typeof result === 'number' ? result : NaN;
      } catch {
        return NaN;
      }
    };
  } catch {
    return () => NaN;
  }
}

/**
 * Evaluate a constant numeric math expression (fractions, roots, pi, powers, Vietnamese comma).
 */
export function evalSafeNumber(raw: string | number | null | undefined, fallback = NaN): number {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : fallback;
  if (raw === null || raw === undefined) return fallback;
  const s = String(raw).trim();
  if (!s) return fallback;
  const fn = compileSafeExpr(s, []);
  const val = fn();
  return Number.isFinite(val) ? val : fallback;
}

/**
 * Validate whether a math expression parses cleanly without runtime errors.
 */
export function validateSafeExpr(expr: string, argNames: string[] = ['x']): { valid: boolean; error?: string } {
  try {
    const clean = preprocessMathExpr(expr);
    if (!clean) return { valid: false, error: 'Biểu thức rỗng' };
    const rawTokens = tokenize(clean);
    const expanded = expandImplicitMultiplication(rawTokens, new Set(argNames));
    new ExprParser(expanded).parse();
    return { valid: true };
  } catch (err) {
    return { valid: false, error: err instanceof Error ? err.message : 'Lỗi cú pháp' };
  }
}

/**
 * Central-difference numerical derivative f'(x) for tangent lines & BBT synchronization
 */
export function numericDerivative(fn: (x: number) => number, x: number, h = 1e-5): number {
  const f1 = fn(x + h);
  const f2 = fn(x - h);
  if (!Number.isFinite(f1) || !Number.isFinite(f2)) return NaN;
  return (f1 - f2) / (2 * h);
}

/**
 * Find approximate local extrema of f(x) on [xmin, xmax] via sign change of f'(x) + bisection
 */
export function findLocalExtrema(
  fn: (x: number) => number,
  xmin: number,
  xmax: number,
  samples = 400
): Array<{ x: number; y: number; kind: 'max' | 'min' }> {
  const results: Array<{ x: number; y: number; kind: 'max' | 'min' }> = [];
  const dx = (xmax - xmin) / samples;
  let prevD = numericDerivative(fn, xmin);

  for (let i = 1; i <= samples; i++) {
    const x = xmin + i * dx;
    const d = numericDerivative(fn, x);
    if (Number.isFinite(prevD) && Number.isFinite(d) && prevD * d < 0) {
      // Bisect to locate critical point accurately
      let lo = x - dx;
      let hi = x;
      let dLo = prevD;
      for (let iter = 0; iter < 24; iter++) {
        const mid = (lo + hi) / 2;
        const dMid = numericDerivative(fn, mid);
        if (!Number.isFinite(dMid)) break;
        if (dLo * dMid <= 0) {
          hi = mid;
        } else {
          lo = mid;
          dLo = dMid;
        }
      }
      const xCrit = (lo + hi) / 2;
      const yCrit = fn(xCrit);
      if (Number.isFinite(yCrit) && Math.abs(yCrit) < 1e5) {
        const kind = prevD > 0 && d < 0 ? 'max' : 'min';
        results.push({
          x: Math.round(xCrit * 1000) / 1000,
          y: Math.round(yCrit * 1000) / 1000,
          kind,
        });
      }
    }
    prevD = d;
  }
  return results;
}
