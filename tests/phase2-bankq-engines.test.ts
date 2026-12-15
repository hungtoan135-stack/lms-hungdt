import { describe, expect, it } from 'vitest';
import {
  autoFixExTestSource,
  convertTrigToTikzDeg,
  exportExamToTypst,
  findNearDuplicateQuestions,
  formatExTestSource,
  generateDeterministicExamVariants,
  latexMathToTypst,
} from '../src/core/extest-advanced';
import {
  PLANE_GEO_PRESETS,
  SOLID_PRESETS,
  clipPolygonByHalfPlane,
  generateLinearInequalitySVG,
  generatePlaneGeoSVG,
  generateProbStatSVG,
} from '../src/engines/math/math-visual-svg';
import { solidConfigToStaticSVG, textToWordMathML } from '../src/core/word-mathml-export';
import type { TBSExamPackage, TBSQuestion } from '../src/core/types';

describe('Phase 2: BankQ, ExTest Advanced, Math Visual & Word MathML Engines', () => {
  it('detects near-duplicate questions via 4-shingle Jaccard + Cosine', () => {
    const q1: TBSQuestion = {
      id: 'q1',
      type: 'MC',
      grade: '12',
      level: 'Nhận biết',
      text: 'Cho hàm số y = x^3 - 3x + 2. Tìm số điểm cực trị của hàm số đã cho trên tập số thực.',
      options: ['0', '1', '2', '3'],
      answer: 'C',
    };
    const q2: TBSQuestion = {
      id: 'q2',
      type: 'MC',
      grade: '12',
      level: 'Nhận biết',
      text: 'Cho hàm số y = x^3 - 3x + 2. Hỏi số điểm cực trị của hàm số đã cho trên tập số thực là bao nhiêu?',
      options: ['0', '1', '2', '3'],
      answer: 'C',
    };
    const q3: TBSQuestion = {
      id: 'q3',
      type: 'SA',
      grade: '10',
      level: 'Vận dụng',
      text: 'Tính độ dài bán kính đường tròn ngoại tiếp tam giác đều cạnh bằng 6.',
      answer: '2sqrt(3)',
    };
    const pairs = findNearDuplicateQuestions([q1, q2, q3], { threshold: 0.65 });
    expect(pairs.length).toBeGreaterThanOrEqual(1);
    expect(pairs[0].indexA).toBe(1);
    expect(pairs[0].indexB).toBe(2);
    expect(pairs[0].score).toBeGreaterThan(0.65);
  });

  it('produces 100% deterministic exam variants with Mulberry32 seed', () => {
    const exam: TBSExamPackage = {
      meta: { title: 'Test Seed', grade: '12', subject: 'Toán', timeLimit: 45, examMode: 'exam' },
      round1: [1, 2, 3, 4].map((n) => ({
        id: `m${n}`,
        type: 'MC',
        grade: '12',
        level: 'Thông hiểu',
        text: `Câu hỏi số ${n}`,
        options: [`A${n}`, `B${n}`, `C${n}`, `D${n}`],
        correctIndex: 0,
        answer: 'A',
      })),
      round2: [],
      round3: [],
    };
    const run1 = generateDeterministicExamVariants(exam, {
      seed: 2026,
      examCodes: ['101', '102'],
      shuffleQuestions: true,
      shuffleMcqOptions: true,
    });
    const run2 = generateDeterministicExamVariants(exam, {
      seed: 2026,
      examCodes: ['101', '102'],
      shuffleQuestions: true,
      shuffleMcqOptions: true,
    });
    expect(run1.map((x) => x.exam.round1.map((q) => q.id))).toEqual(
      run2.map((x) => x.exam.round1.map((q) => q.id))
    );
    expect(run1[0].exam.round1[0].options).toEqual(run2[0].exam.round1[0].options);
  });

  it('fixes Typst \\displaystyle unmatched parenthesis bug and exports valid Typst', () => {
    const out = latexMathToTypst('\\displaystyle \\int_0^1 \\frac{x^2}{2}\\,dx + \\sqrt{x+1}');
    const opens = (out.match(/\(/g) || []).length;
    const closes = (out.match(/\)/g) || []).length;
    expect(opens).toBe(closes);
    expect(out).not.toContain('\\displaystyle');

    const exam: TBSExamPackage = {
      meta: { title: 'Đề Typst', grade: '12', subject: 'Toán', timeLimit: 90, examMode: 'exam' },
      round1: [{ id: '1', type: 'MC', grade: '12', level: 'Nhận biết', text: 'Tính $\\displaystyle \\frac{1}{2}$', options: ['1', '2', '3', '4'], correctIndex: 0 }],
      round2: [],
      round3: [],
    };
    const doc = exportExamToTypst(exam, { examCode: '101' });
    expect(doc).toContain('#set page(paper: "a4"');
    expect(doc).toContain('Mã đề: 101');
  });

  it('fixes TikZ trig conversion with balanced nested parentheses', () => {
    const res = convertTrigToTikzDeg('sin(2*x + cos(x)) + tan(x/2)');
    expect(res).toContain('sin(deg(2*x + cos(deg(x))))');
    expect(res).toContain('tan(deg(x/2))');
    const opens = (res.match(/\(/g) || []).length;
    const closes = (res.match(/\)/g) || []).length;
    expect(opens).toBe(closes);
  });

  it('auto-fixes & formats ExTest LaTeX source cleanly', () => {
    const dirty = '\\begin{ex}\nCâu 1: $\\frac{1}{2}$ \\choice {\\true $1$} {$2$} {$3$} {$4$}\n\\end{ex}';
    const fixed = autoFixExTestSource(dirty);
    expect(fixed.fixed).toContain('\\True');
    const fmt = formatExTestSource(fixed.fixed);
    expect(fmt.formatted).toContain('\\begin{ex}');
  });

  it('clips Linear Inequality feasible region accurately via Sutherland-Hodgman', () => {
    // 0 <= x <= 4, 0 <= y <= 4, x + y <= 5 -> polygon vertices: (0,0), (4,0), (4,1), (1,4), (0,4)
    const { svg, vertices } = generateLinearInequalitySVG(
      [
        { a: -1, b: 0, c: 0 },
        { a: 0, b: -1, c: 0 },
        { a: 1, b: 0, c: 4 },
        { a: 0, b: 1, c: 4 },
        { a: 1, b: 1, c: 5 },
      ],
      { xmin: -1, xmax: 6, ymin: -1, ymax: 6 }
    );
    expect(vertices.length).toBe(5);
    expect(svg).toContain('<polygon');

    const empty = clipPolygonByHalfPlane(
      [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }],
      { a: 1, b: 0, c: -5 }
    );
    expect(empty.length).toBe(0);
  });

  it('provides full 14 3D solids, 10 2D plane shapes, and 5 Prob/Stat SVG engines', () => {
    expect(SOLID_PRESETS.length).toBe(14);
    expect(PLANE_GEO_PRESETS.length).toBe(10);
    PLANE_GEO_PRESETS.forEach((p) => {
      expect(generatePlaneGeoSVG(p.id)).toContain('<svg');
    });
    (['bayes', 'venn2', 'venn3', 'spinner', 'boxplot'] as const).forEach((k) => {
      expect(generateProbStatSVG(k)).toContain('<svg');
    });
  });

  it('converts LaTeX to Native Word MathML and projects 3D solids to static SVG', () => {
    const ml = textToWordMathML('Tính $x^2 + \\frac{1}{2}$ trên $\\mathbb{R}$.');
    expect(ml).toContain('<math xmlns="http://www.w3.org/1998/Math/MathML"');
    const solidSvg = solidConfigToStaticSVG(SOLID_PRESETS[0].config);
    expect(solidSvg).toContain('<svg');
    expect(solidSvg).toContain('<line');
  });
});
