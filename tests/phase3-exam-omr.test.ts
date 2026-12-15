import { describe, expect, it } from 'vitest';
import {
  applyHomography,
  computeProjectiveHomography,
  generateOmrSheetSvg,
  getOmrLayout,
  scanOmrWithHomography,
  type Point2D,
} from '../src/core/omr-homography';
import {
  decodeExamFromHashLink,
  encodeExamToHashLink,
  generateOfflineExamHtml,
  parseReceiptJsonText,
} from '../src/core/exam-offline-codec';
import { computeExamPsychometrics, gradeExamSubmission } from '../src/core/grading-engine';
import { recordExamAttemptToLmsBridge } from '../src/core/exam-lms-bridge';
import type { SubmissionRecord, TBSExamPackage } from '../src/core/types';

const SAMPLE_EXAM: TBSExamPackage = {
  meta: {
    code: 'TEST25',
    title: 'Đề kiểm tra thử 4 phần <script>alert(1)</script>',
    grade: '12',
    subject: 'Toán',
    timeLimit: 45,
    examMode: 'exam',
  },
  round1: [
    {
      id: 'mc1',
      type: 'MC',
      grade: '12',
      level: 'Nhận biết',
      skillId: 'S11',
      text: 'Đạo hàm của $y = x^2$ là',
      options: ['A. $2x$', 'B. $x$', 'C. $x^2$', 'D. $2$'],
      correctIndex: 0,
      answer: 'A',
    },
    {
      id: 'mc2',
      type: 'MC',
      grade: '12',
      level: 'Thông hiểu',
      skillId: 'S12',
      text: 'Giá trị $\\log_2 8$ bằng',
      options: ['A. $2$', 'B. $3$', 'C. $4$', 'D. $8$'],
      correctIndex: 1,
      answer: 'B',
    },
  ],
  round2: [
    {
      id: 'tf1',
      type: 'TF',
      grade: '12',
      level: 'Thông hiểu',
      text: 'Xét hàm số $y = x^3 - 3x$',
      statements: [
        { id: 'a', text: '$y\' = 3x^2 - 3$', isTrue: true },
        { id: 'b', text: 'Có 2 cực trị', isTrue: true },
        { id: 'c', text: 'Đồng biến trên $\\mathbb{R}$', isTrue: false },
        { id: 'd', text: 'Đi qua gốc tọa độ', isTrue: true },
      ],
    },
  ],
  round3: [
    {
      id: 'sa1',
      type: 'SA',
      grade: '12',
      level: 'Vận dụng',
      skillId: 'S13',
      text: 'Tính $\\int_0^2 2x\\,dx$',
      answer: '4',
    },
  ],
  round4: [
    {
      id: 'la1',
      type: 'LA',
      grade: '12',
      level: 'Vận dụng',
      text: 'Giải phương trình $x^2 - 5x + 6 = 0$.',
      maxScore: 2,
      points: 2,
      rubric: 'Tìm đúng $x=2$ (1đ), $x=3$ (1đ).',
    },
  ],
};

describe('Phase 3: Exam 4P, True 3x3 Projective Homography OMR & Offline Codec', () => {
  it('solves exact 3x3 projective homography under strong perspective skew', () => {
    const src: [Point2D, Point2D, Point2D, Point2D] = [
      { x: 36, y: 36 },
      { x: 758, y: 36 },
      { x: 758, y: 1004 },
      { x: 36, y: 1004 },
    ];
    // Ground-truth projective camera transform with perspective tilt (h6, h7 != 0)
    const trueH = [0.92, 0.08, 42, -0.05, 0.88, 35, 0.00025, 0.00035, 1] as const;
    const projectTrue = (p: Point2D): Point2D => {
      const w = trueH[6] * p.x + trueH[7] * p.y + trueH[8];
      return {
        x: (trueH[0] * p.x + trueH[1] * p.y + trueH[2]) / w,
        y: (trueH[3] * p.x + trueH[4] * p.y + trueH[5]) / w,
      };
    };
    const dst = src.map(projectTrue) as [Point2D, Point2D, Point2D, Point2D];

    const solvedH = computeProjectiveHomography(src, dst);
    // Check an interior bubble near the center of the sheet!
    const testPt = { x: 412, y: 615 };
    const expected = projectTrue(testPt);
    const actual = applyHomography(solvedH, testPt);

    expect(Math.abs(actual.x - expected.x)).toBeLessThan(1e-5);
    expect(Math.abs(actual.y - expected.y)).toBeLessThan(1e-5);
  });

  it('scans a synthetic RGBA buffer OMR sheet accurately with 3x3 homography', () => {
    const layout = getOmrLayout(4, 1, 1);
    const W = layout.width;
    const H = layout.height;
    const rgba = new Uint8ClampedArray(W * H * 4);
    rgba.fill(255); // bright white paper

    const paintDisk = (cx: number, cy: number, r: number) => {
      for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
        for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
          if (x < 0 || x >= W || y < 0 || y >= H) continue;
          if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) {
            const idx = (y * W + x) * 4;
            rgba[idx] = 20;
            rgba[idx + 1] = 20;
            rgba[idx + 2] = 20;
            rgba[idx + 3] = 255;
          }
        }
      }
    };

    // Paint 4 fiducial squares
    for (const f of Object.values(layout.fiducialCenters)) {
      paintDisk(f.x, f.y, 8);
    }
    // Paint SBD = 123456
    '123456'.split('').forEach((d, ci) => {
      const b = layout.sbd[ci][Number(d)];
      paintDisk(b.x, b.y, b.r);
    });
    // Paint Exam Code = 205
    '205'.split('').forEach((d, ci) => {
      const b = layout.examCode[ci][Number(d)];
      paintDisk(b.x, b.y, b.r);
    });
    // Paint MC answers: Q1 -> A (0), Q2 -> B (1)
    paintDisk(layout.mcq[0].bubbles[0].x, layout.mcq[0].bubbles[0].y, layout.mcq[0].bubbles[0].r);
    paintDisk(layout.mcq[1].bubbles[1].x, layout.mcq[1].bubbles[1].y, layout.mcq[1].bubbles[1].r);
    // Paint TF Q1: Đ, Đ, S, Đ (all 4 correct!)
    paintDisk(layout.tf[0].rows[0].trueBubble.x, layout.tf[0].rows[0].trueBubble.y, layout.tf[0].rows[0].trueBubble.r);
    paintDisk(layout.tf[0].rows[1].trueBubble.x, layout.tf[0].rows[1].trueBubble.y, layout.tf[0].rows[1].trueBubble.r);
    paintDisk(layout.tf[0].rows[2].falseBubble.x, layout.tf[0].rows[2].falseBubble.y, layout.tf[0].rows[2].falseBubble.r);
    paintDisk(layout.tf[0].rows[3].trueBubble.x, layout.tf[0].rows[3].trueBubble.y, layout.tf[0].rows[3].trueBubble.r);
    // Paint SA Q1: "4"
    const sym4 = layout.short[0].cols[0].bubbles.find((b) => b.symbol === '4')!;
    paintDisk(sym4.x, sym4.y, sym4.r);

    const res = scanOmrWithHomography(rgba, W, H, SAMPLE_EXAM);
    expect(res.sbd).toBe('123456');
    expect(res.examCode).toBe('205');
    expect(res.graded.scoreR1).toBe(0.5);
    expect(res.graded.scoreR2).toBe(1.0);
    expect(res.graded.scoreR3).toBe(0.5);
    expect(res.graded.totalScore).toBe(2.0);
    expect(generateOmrSheetSvg({ examTitle: 'Toán 12', mcqCount: 12, tfCount: 4, shortCount: 6 })).toContain('<svg');
  });

  it('round-trips #examz= hash link, escapes Offline HTML XSS & parses .tbsres.json', async () => {
    const { prefix, token } = await encodeExamToHashLink(SAMPLE_EXAM, 'ROOM12');
    const decoded = await decodeExamFromHashLink(`${prefix}${token}`);
    expect(decoded).not.toBeNull();
    expect(decoded?.exam.meta.code).toBe('TEST25');
    expect(decoded?.exam.round4?.length).toBe(1);

    const html = generateOfflineExamHtml(SAMPLE_EXAM);
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('PHẦN IV. Tự luận');

    const receipts = parseReceiptJsonText(
      JSON.stringify({
        studentId: '120009',
        studentName: 'Lê Minh',
        studentClass: '12A1',
        score: 8.5,
        s1: 3,
        s2: 3.5,
        s3: 2,
        essays: [{ questionId: 'la1', textAnswer: 'x=2, x=3', imageDataUrls: [] }],
      })
    );
    expect(receipts.length).toBe(1);
    expect(receipts[0].tt22Tier).toBe('Tốt');
    expect(receipts[0].essayItems?.[0].text).toBe('x=2, x=3');
  });

  it('logs wrong questions to Closed-Loop LMS bridge & computes psychometrics', async () => {
    const userChoices = { round1_mc1: 0, round1_mc2: 3, round3_sa1: '99' };
    const graded = gradeExamSubmission({ answerKey: SAMPLE_EXAM, userChoices });
    const bridge = await recordExamAttemptToLmsBridge({
      studentId: 'HS01',
      exam: SAMPLE_EXAM,
      userChoices,
      graded,
    });
    expect(bridge.wrongLogged).toBe(3); // mc2, tf1, sa1
    expect(bridge.skillsUpdated).toContain('S11');
    expect(bridge.skillsUpdated).toContain('S12');
    expect(bridge.skillsUpdated).toContain('S13');

    const subs: SubmissionRecord[] = [
      {
        id: 's1',
        examCode: 'TEST25',
        examTitle: 'Test',
        studentId: 'A',
        studentName: 'A',
        studentClass: '12A1',
        grade: '12',
        examMode: 'exam',
        attempt: 1,
        score: 9,
        scoreR1: 0.5,
        scoreR2: 1,
        scoreR3: 0.5,
        violations: 0,
        submittedAt: new Date().toISOString(),
        userChoices: {},
        breakdown: gradeExamSubmission({
          answerKey: SAMPLE_EXAM,
          userChoices: { round1_mc1: 0, round1_mc2: 1, round3_sa1: '4' },
        }).breakdown,
      },
      {
        id: 's2',
        examCode: 'TEST25',
        examTitle: 'Test',
        studentId: 'B',
        studentName: 'B',
        studentClass: '12A1',
        grade: '12',
        examMode: 'exam',
        attempt: 1,
        score: 2,
        scoreR1: 0.25,
        scoreR2: 0,
        scoreR3: 0,
        violations: 0,
        submittedAt: new Date().toISOString(),
        userChoices: {},
        breakdown: graded.breakdown,
      },
    ];
    const stats = computeExamPsychometrics(subs);
    expect(stats.length).toBeGreaterThanOrEqual(4);
    const mc2Stat = stats.find((x) => x.questionId === 'mc2');
    expect(mc2Stat?.difficultyP).toBe(0.5);
    expect(mc2Stat?.discriminationD).toBe(1);
  });
});
