/**
 * =========================================================================
 * SYMBOLIC & NUMERIC CAS ENGINE (@cortex-js/compute-engine)
 * =========================================================================
 * Powers:
 *  - Exact symbolic & numerical mathematical equivalence for Part III Short Answers
 *    (e.g., \frac{1}{2} == 0,5 == 0.50 == \sin(\pi/6); \sqrt{8} == 2\sqrt{2})
 *  - Multi-variant answer matching ("3; 5", "3 | 5", "3 hoặc 5")
 *  - Optional variable-prefix stripping ("x = 3" -> "3", "S = 12,5" -> "12.5")
 *  - Symbolic simplification & differentiation for Teacher Math Visual Studio
 * =========================================================================
 */

import { ComputeEngine } from '@cortex-js/compute-engine';
import { evalSafeNumber } from './expression-ast';
import type { CASCheckResult, CASEquivalenceOptions } from './types';

let ceSingleton: ComputeEngine | null = null;

export function getComputeEngine(): ComputeEngine {
  if (!ceSingleton) {
    ceSingleton = new ComputeEngine();
  }
  return ceSingleton;
}

/**
 * Clean a raw student or official short answer string for mathematical parsing.
 */
export function cleanShortAnswer(raw: string | number | null | undefined, stripVarPrefix = true): string {
  if (raw === null || raw === undefined) return '';
  let s = String(raw).trim();
  // Strip surrounding LaTeX delimiters
  s = s.replace(/^\$+|\$+$/g, '').trim();
  // Strip trailing unit punctuation
  s = s.replace(/\.$/, '').trim();
  // Strip common Vietnamese variable prefixes like "x =", "m =", "S =", "V =", "k ="
  if (stripVarPrefix) {
    s = s.replace(/^[a-zA-Z]\s*=\s*/i, '').trim();
  }
  // Convert Vietnamese decimal comma between digits (e.g., 1,25 -> 1.25) when not coordinate (1;2) or tuple
  if (!s.includes('(') && !s.includes('[')) {
    s = s.replace(/(\d),(\d)/g, '$1.$2');
  }
  // Normalize minus signs
  s = s.replace(/−|–|—/g, '-');
  return s;
}

/**
 * Normalize short mathematical answer into canonical string (compatible with v3 GDPT 2018 tests)
 */
export function normalizeMathAnswer(val: string | number | null | undefined): string {
  if (val === null || val === undefined) return '';
  let s = cleanShortAnswer(val, false).toLowerCase().replace(/\s+/g, '');
  if (!s) return '';

  // Try safe numeric / fraction evaluation first
  const numVal = evalSafeNumber(s, NaN);
  if (Number.isFinite(numVal) && /^[0-9.+\-*/()^,eE\\a-zA-Z{}]+$/.test(s) && !/^[a-z]+$/.test(s)) {
    // Only collapse purely numerical/fraction/radical expressions (not coordinates or text)
    if (!/[;,[\]]/.test(s) && !/[a-df-hj-z]/i.test(s.replace(/\\(frac|dfrac|sqrt|pi|sin|cos|tan|ln|log)/gi, ''))) {
      const rounded = Math.round(numVal * 10000) / 10000;
      return Object.is(rounded, -0) ? '0' : String(rounded);
    }
  }

  return s;
}

/**
 * Split multi-variant official answers like "3; 5", "1/2 | 0,5", "2 hoặc -2"
 */
export function splitAnswerVariants(raw: string): string[] {
  if (!raw) return [];
  return String(raw)
    .split(/\s*(?:\||;|\bhoặc\b|\bor\b)\s*/i)
    .map((p) => p.trim())
    .filter(Boolean);
}

/**
 * Check mathematical equivalence between a student response and an official answer key
 * using a 4-tier cascade:
 *   1. Exact normalized string match
 *   2. Safe AST numeric evaluation (fast path, <0.05ms)
 *   3. Compute Engine CAS symbolic equality (`isEqual` / `isSame`)
 *   4. Compute Engine CAS numeric evaluation (`N().valueOf()`)
 */
export function checkMathEquivalence(
  userRaw: string | number | null | undefined,
  officialRaw: string | number | null | undefined,
  options: CASEquivalenceOptions = {}
): CASCheckResult {
  const tolerance = options.tolerance ?? 1e-4;
  const allowPrefix = options.allowVariablePrefix ?? true;

  const userClean = cleanShortAnswer(userRaw, allowPrefix);
  const officialStr = officialRaw !== null && officialRaw !== undefined ? String(officialRaw).trim() : '';

  if (!userClean || !officialStr) {
    return {
      isMatch: false,
      method: 'none',
      normalizedUser: userClean,
      normalizedOfficial: officialStr,
    };
  }

  const variants = splitAnswerVariants(officialStr);

  for (const variant of variants) {
    const offClean = cleanShortAnswer(variant, allowPrefix);

    // Tier 1: Exact normalized string comparison
    const normU = normalizeMathAnswer(userClean);
    const normO = normalizeMathAnswer(offClean);
    if (normU && normO && normU === normO) {
      return {
        isMatch: true,
        method: 'exact',
        normalizedUser: normU,
        normalizedOfficial: normO,
      };
    }

    // Tier 2: Fast AST numeric comparison (supports fractions, roots, trig, pi)
    const astU = evalSafeNumber(userClean, NaN);
    const astO = evalSafeNumber(offClean, NaN);
    if (Number.isFinite(astU) && Number.isFinite(astO)) {
      if (Math.abs(astU - astO) <= tolerance) {
        return {
          isMatch: true,
          method: 'ast-numeric',
          normalizedUser: String(Math.round(astU * 10000) / 10000),
          normalizedOfficial: String(Math.round(astO * 10000) / 10000),
        };
      }
    }

    // Tier 3 & 4: Compute Engine CAS symbolic & high-precision numeric comparison
    try {
      const ce = getComputeEngine();
      const exprU = ce.parse(userClean);
      const exprO = ce.parse(offClean);

      if (exprU.isValid && exprO.isValid) {
        if (exprU.isEqual(exprO) === true) {
          return {
            isMatch: true,
            method: 'cas-symbolic',
            normalizedUser: exprU.simplify().latex,
            normalizedOfficial: exprO.simplify().latex,
          };
        }

        const numU = Number(exprU.N().valueOf());
        const numO = Number(exprO.N().valueOf());
        if (Number.isFinite(numU) && Number.isFinite(numO) && Math.abs(numU - numO) <= tolerance) {
          return {
            isMatch: true,
            method: 'numeric',
            normalizedUser: String(Math.round(numU * 10000) / 10000),
            normalizedOfficial: String(Math.round(numO * 10000) / 10000),
          };
        }
      }
    } catch {
      // Fallback gracefully if expression isn't CAS-parseable
    }
  }

  return {
    isMatch: false,
    method: 'none',
    normalizedUser: normalizeMathAnswer(userClean),
    normalizedOfficial: normalizeMathAnswer(officialStr),
  };
}

/**
 * CAS helper for Teacher Studio: simplify a LaTeX expression
 */
export function simplifyLatex(latex: string): string {
  try {
    const ce = getComputeEngine();
    const expr = ce.parse(latex);
    return expr.simplify().latex;
  } catch {
    return latex;
  }
}

/**
 * CAS helper for Teacher Studio: compute symbolic derivative d/dx in LaTeX
 */
export function differentiateLatex(latex: string, variable = 'x'): string {
  try {
    const ce = getComputeEngine();
    const expr = ce.parse(latex);
    const d = ce.box(['D', expr, variable]).evaluate();
    return d.simplify().latex;
  } catch {
    return '';
  }
}
