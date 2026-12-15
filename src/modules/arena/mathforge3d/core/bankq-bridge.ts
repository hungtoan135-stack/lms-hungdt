/**
 * =========================================================================
 * BANKQ -> MATHFORGE 3D BRIDGE (Preserves imageUrl + Supports Timed Stages!)
 * =========================================================================
 */

import { resolveCorrectOptionIndex } from '@core/grading-engine';
import { stripOptionPrefix } from '@math/math-renderer';
import type { TBSQuestion } from '@core/types';
import type { PartKey, Question, Stage } from './schema';

export function convertBankQQuestionsTo3DStage(params: {
  title: string;
  grade: string;
  partKey?: PartKey;
  questions: TBSQuestion[];
  timeLimitSec?: number;
}): Stage {
  const converted: Question[] = params.questions
    .filter((q) => q.type !== 'LA')
    .slice(0, 20)
    .map((q, idx): Question => {
      const levelChar =
        q.level === 'Nhận biết'
          ? 'N'
          : q.level === 'Thông hiểu'
            ? 'H'
            : q.level === 'Vận dụng cao'
              ? 'C'
              : 'V';

      if (q.type === 'MC' && q.options && q.options.length >= 4) {
        const ci = resolveCorrectOptionIndex(q);
        return {
          id: q.id || `bq_${idx}`,
          phase: idx === 0 ? 'warmup' : 'skill',
          level: levelChar,
          type: 'mcq',
          stem: q.text,
          imageUrl: q.image, // Preserves BankQ image (fixes legacy drop bug!)
          options: q.options.slice(0, 4).map((o) => stripOptionPrefix(o)),
          correct: ci >= 0 && ci <= 3 ? ci : 0,
          hint: q.hints?.[0] || q.explanation || 'Áp dụng công thức chuẩn SGK KNTT.',
        };
      }

      if (q.type === 'TF' && q.statements && q.statements.length >= 4) {
        return {
          id: q.id || `bq_${idx}`,
          phase: 'skill',
          level: levelChar,
          type: 'tf4',
          stem: q.text,
          imageUrl: q.image,
          statements: q.statements.slice(0, 4).map((s) => ({
            text: s.text,
            answer: Boolean(s.isTrue),
          })),
          hint: q.hints?.[0] || q.explanation || 'Kiểm tra từng mệnh đề a, b, c, d.',
        };
      }

      if (q.type === 'MATCH' && q.pairs && q.pairs.length >= 2) {
        return {
          id: q.id || `bq_${idx}`,
          phase: 'skill',
          level: levelChar,
          type: 'match',
          stem: q.text,
          imageUrl: q.image,
          pairs: q.pairs.slice(0, 4),
          hint: q.hints?.[0] || q.explanation || 'Ghép đúng các cặp tương ứng.',
        };
      }

      return {
        id: q.id || `bq_${idx}`,
        phase: 'finish',
        level: levelChar,
        type: 'short',
        stem: q.text,
        imageUrl: q.image,
        answer: String(q.answer ?? '0').split('|')[0].trim(),
        tolerance: q.tolerance ?? 1e-3,
        hint: q.hints?.[0] || q.explanation || 'Tính chính xác và nhập kết quả.',
      };
    });

  return {
    id: `bankq_stage_${Date.now().toString(36)}`,
    idCode: `${params.grade || '12'}BQ1-1`,
    title: params.title || 'Chặng Đấu 3D Từ Ngân Hàng BankQ',
    subPartName: 'Linh kiện tùy biến BankQ',
    status: 'Published',
    isBoss: true,
    timeLimitSec: params.timeLimitSec ?? Math.max(120, converted.length * 45),
    questions: converted.length
      ? converted
      : [
          {
            phase: 'warmup',
            level: 'N',
            type: 'short',
            stem: 'Tính đạo hàm của $y = x^2$ tại $x = 3$:',
            answer: '6',
            hint: '$y\' = 2x \\Rightarrow y\'(3) = 6$.',
          },
        ],
  };
}
