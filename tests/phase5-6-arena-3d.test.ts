import { describe, expect, it } from 'vitest';
import { INITIAL_CURRICULUM } from '@modules/arena/mathforge3d/core/curriculum';
import { GRADE_IDS, PART_KEYS } from '@modules/arena/mathforge3d/core/schema';
import { evalMathExpr, renderPlotSVG, renderBBTSVG, BBT_PRESETS } from '@modules/arena/mathforge3d/core/svg-renderers';
import { scoreQuestion, computeMaterialTier } from '@modules/arena/mathforge3d/core/scoring';
import { convertBankQQuestionsTo3DStage } from '@modules/arena/mathforge3d/core/bankq-bridge';
import { exportMeshMapJson, type LoadedGlbAsset } from '@modules/arena/mathforge3d/garage/glb-loader';
import { GAME_CATALOG, getDefaultMathDeck } from '@modules/arena/games/game-registry';
import type { TBSQuestion } from '@core/types';
import * as THREE from 'three';

describe('Phase 5 & 6 — Arena 14 Classroom Games & MathForge 3D (42 Floors)', () => {
  it('covers all 14 classroom games across all 7 grades (6..12) with valid decks', () => {
    expect(GAME_CATALOG.length).toBe(14);
    for (const game of GAME_CATALOG) {
      for (const grade of ['6', '7', '8', '9', '10', '11', '12']) {
        const deck = getDefaultMathDeck(game.id, grade);
        expect(deck.length).toBeGreaterThanOrEqual(3);
        expect(deck[0].text.length).toBeGreaterThan(0);
      }
    }
  });

  it('provides full 6 playable floors per grade across Grades 6..12 (42 floors total) covering all 6 vehicle parts', () => {
    let totalFloors = 0;
    for (const grade of GRADE_IDS) {
      const cur = INITIAL_CURRICULUM[grade];
      expect(cur).toBeDefined();
      expect(cur.floors.length).toBe(6);
      totalFloors += cur.floors.length;

      const partKeys = new Set(cur.floors.map((f) => f.partKey));
      for (const pk of PART_KEYS) {
        expect(partKeys.has(pk)).toBe(true);
      }

      for (const fl of cur.floors) {
        expect(fl.stages.length).toBeGreaterThanOrEqual(1);
        expect(fl.bossStage.isBoss).toBe(true);
        expect(fl.bossStage.questions.length).toBeGreaterThanOrEqual(1);
      }
    }
    expect(totalFloors).toBe(42);

    // Grade 12 preserves full 30 stages + 6 bosses (114 questions)
    const g12Stages = INITIAL_CURRICULUM[12].floors.reduce((s, f) => s + f.stages.length, 0);
    const g12Qs = INITIAL_CURRICULUM[12].floors.reduce(
      (s, f) =>
        s +
        f.stages.reduce((sq, st) => sq + st.questions.length, 0) +
        f.bossStage.questions.length,
      0
    );
    expect(g12Stages).toBe(30);
    expect(g12Qs).toBe(114);
  });

  it('evaluates plot expressions via Safe AST and blocks code injection', () => {
    expect(evalMathExpr('x^3 - 3*x + 2', 2)).toBeCloseTo(4, 6);
    expect(evalMathExpr('sin(x)', Math.PI / 2)).toBeCloseTo(1, 6);
    expect(Number.isNaN(evalMathExpr('process.exit(1)', 1))).toBe(true);
    expect(Number.isNaN(evalMathExpr('(() => 999)()', 1))).toBe(true);

    const svg = renderPlotSVG({ expr: 'x^2 - 1', xMin: -2, xMax: 2, yMin: -2, yMax: 4 });
    expect(svg).toContain('<svg');
    expect(svg).toContain('<path');

    const bbt = renderBBTSVG(BBT_PRESETS.cubic);
    expect(bbt).toContain('<svg');
  });

  it('supports CAS symbolic short answers and BGD 2025 weighted scoring mode', () => {
    const shortQ = {
      phase: 'finish' as const,
      level: 'V' as const,
      type: 'short' as const,
      stem: 'Tính $\\frac{1}{2}$.',
      answer: '0.5',
      hint: '0.5',
    };
    const casRes = scoreQuestion(shortQ, '1/2', { bgdWeighted: true });
    expect(casRes.isPass).toBe(true);
    expect(casRes.points).toBe(0.5);
    expect(casRes.maxPoints).toBe(0.5);

    const mcQ = {
      phase: 'warmup' as const,
      level: 'N' as const,
      type: 'mcq' as const,
      stem: '1+1=?',
      options: ['1', '2', '3', '4'],
      correct: 1,
      hint: '2',
    };
    const mcWeighted = scoreQuestion(mcQ, 1, { bgdWeighted: true });
    expect(mcWeighted.points).toBe(0.25);
    expect(mcWeighted.maxPoints).toBe(0.25);

    const tfQ = {
      phase: 'skill' as const,
      level: 'H' as const,
      type: 'tf4' as const,
      stem: 'Đ/S',
      statements: [
        { text: 'a', answer: true },
        { text: 'b', answer: false },
        { text: 'c', answer: true },
        { text: 'd', answer: false },
      ],
      hint: '',
    };
    expect(scoreQuestion(tfQ, [true, false, true, true], { bgdWeighted: true }).points).toBe(0.5);
    expect(scoreQuestion(tfQ, [true, false, true, false], { bgdWeighted: true }).points).toBe(1.0);
    expect(computeMaterialTier(95)).toBe('gold');
    expect(computeMaterialTier(85)).toBe('carbon');
    expect(computeMaterialTier(70)).toBe('steel');
    expect(computeMaterialTier(69)).toBeNull();
  });

  it('bridges BankQ TBSQuestion[] into timed MathForge 3D stages preserving imageUrl', () => {
    const sampleQs: TBSQuestion[] = [
      {
        id: 'bq-1',
        type: 'MC',
        grade: '12',
        level: 'Thông hiểu',
        text: 'Đọc đồ thị sau:',
        image: 'https://example.com/graph.png',
        options: ['A. 1', 'B. 2', 'C. 3', 'D. 4'],
        answer: 'B',
      },
      {
        id: 'bq-2',
        type: 'SA',
        grade: '12',
        level: 'Vận dụng',
        text: 'Tính $\\int_0^2 2x dx$:',
        answer: '4',
      },
    ];
    const stage = convertBankQQuestionsTo3DStage({
      title: 'Đề ôn tập BankQ 12',
      grade: '12',
      questions: sampleQs,
    });
    expect(stage.isBoss).toBe(true);
    expect(stage.timeLimitSec).toBeGreaterThanOrEqual(120);
    expect(stage.questions.length).toBe(2);
    expect(stage.questions[0].imageUrl).toBe('https://example.com/graph.png');
    expect(stage.questions[0].options?.[1]).toBe('2');
  });

  it('exports standardized meshmap.json for custom GLB assets', () => {
    const dummyMesh = new THREE.Mesh();
    const asset: LoadedGlbAsset = {
      filename: 'hypercar_custom.glb',
      fileBytes: 512000,
      sceneRoot: new THREE.Group(),
      meshes: [
        {
          id: 'm-0',
          name: 'Wheel_FL',
          mesh: dummyMesh,
          triangles: 1200,
          partKey: 'wheels',
          origMat: dummyMesh.material,
          origPos: new THREE.Vector3(),
          explodeVec: new THREE.Vector3(0, 1, 0),
        },
      ],
      totalTriangles: 1200,
      budgetPassed: true,
      budgetWarnings: [],
    };
    const json = exportMeshMapJson(asset);
    const parsed = JSON.parse(json) as { schema: string; meshes: Array<{ partKey: string }> };
    expect(parsed.schema).toBe('mathforge-meshmap/v1');
    expect(parsed.meshes[0].partKey).toBe('wheels');
  });
});
