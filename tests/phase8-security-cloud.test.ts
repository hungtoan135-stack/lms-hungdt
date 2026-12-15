import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

function walkFiles(dir: string, exts: string[]): string[] {
  const out: string[] = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full, exts));
    } else if (exts.some((e) => entry.name.endsWith(e))) {
      out.push(full);
    }
  }
  return out;
}

describe('Phase 8 — Security Hygiene, Cloud Rules & MPA Integrity Audit', () => {
  it('ensures zero eval(), zero new Function(), and zero hardcoded phone PIN backdoor across src/ and functions/', () => {
    const files = [
      ...walkFiles(path.resolve('src'), ['.ts', '.tsx']),
      ...walkFiles(path.resolve('functions'), ['.js']),
    ];
    expect(files.length).toBeGreaterThan(40);

    for (const f of files) {
      const raw = fs.readFileSync(f, 'utf8');
      // Strip block & line comments so JSDoc notes like "Zero eval() / new Function()" don't false-positive
      const codeOnly = raw
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/(^|\s)\/\/.*$/gm, '');
      expect(codeOnly, `Forbidden new Function in ${f}`).not.toMatch(/\bnew\s+Function\s*\(/);
      expect(codeOnly, `Forbidden eval() in ${f}`).not.toMatch(/(?<![a-zA-Z0-9_.])eval\s*\(/);
      // Auth/core/functions must NEVER hardcode teacher's phone number as a PIN backdoor
      const normalizedPath = f.replace(/\\/g, '/');
      if (
        normalizedPath.includes('/src/stores/') ||
        normalizedPath.includes('/src/core/') ||
        normalizedPath.includes('/functions/')
      ) {
        expect(raw, `Forbidden hardcoded PIN backdoor in ${f}`).not.toContain('0919022202');
      }
    }
  });

  it('verifies all 7 MPA HTML entrypoints exist and legacy reference folders remain untouched', () => {
    const htmlEntries = [
      'index.html',
      'lms.html',
      'exam.html',
      'library.html',
      'arena.html',
      'bankq.html',
      'dept.html',
    ];
    for (const h of htmlEntries) {
      expect(fs.existsSync(path.resolve(h)), `Missing ${h}`).toBe(true);
    }
    expect(fs.existsSync(path.resolve('index.original.html'))).toBe(true);
    expect(fs.existsSync(path.resolve('v4-unified'))).toBe(true);
    expect(fs.existsSync(path.resolve('BANKQ-HUNGDT'))).toBe(true);
    expect(fs.existsSync(path.resolve('GAME 3D'))).toBe(true);
  });

  it('validates hardened database.rules.json, firestore.indexes.json, firestore.rules, and functions/index.js', () => {
    const rtdb = JSON.parse(fs.readFileSync(path.resolve('database.rules.json'), 'utf8')) as {
      rules: Record<string, unknown>;
    };
    expect(rtdb.rules).toHaveProperty('rooms');
    expect(rtdb.rules).toHaveProperty('extest_rooms');
    const rtdbStr = JSON.stringify(rtdb);
    expect(rtdbStr).toContain('hungtoan135@gmail.com');
    expect(rtdbStr).toContain('tailieutoantbs@gmail.com');

    const idx = JSON.parse(fs.readFileSync(path.resolve('firestore.indexes.json'), 'utf8')) as {
      indexes: unknown[];
    };
    expect(idx.indexes.length).toBeGreaterThanOrEqual(4);

    const fnSrc = fs.readFileSync(path.resolve('functions/index.js'), 'utf8');
    expect(fnSrc).toContain('hungtoan135@gmail.com');
    expect(fnSrc).toContain('tailieutoantbs@gmail.com');
    expect(fnSrc).toContain('evalSafeConstant');
    expect(fnSrc).toContain('submitAndGradeExam');

    const rulesPath = path.resolve('firestore.rules');
    expect(fs.existsSync(rulesPath)).toBe(true);
    const rulesSrc = fs.readFileSync(rulesPath, 'utf8');
    expect(rulesSrc).toContain('hungtoan135@gmail.com');
    expect(rulesSrc).toContain('tailieutoantbs@gmail.com');
    expect(rulesSrc).toContain('shared_banks');
    expect(rulesSrc).toContain('ExamAnswerKeys');
    expect(rulesSrc).toContain('allow read, write: if false');
  });
});
