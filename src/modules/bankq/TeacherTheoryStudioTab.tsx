import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpen,
  BookMarked,
  Sparkles,
  Presentation,
  Cloud,
  Plus,
  Trash2,
  Eye,
  EyeOff,
  Copy,
  Check,
  Wand2,
  RefreshCw,
  Save,
  Download,
  Upload,
  Printer,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Search,
  AlertTriangle,
  Globe2,
  GraduationCap,
  Zap,
  ListChecks,
  Lightbulb,
  PenTool,
  X,
  AlignLeft,
  AlignCenter,
  AlignJustify,
  Play,
  FileJson,
  FolderOpen,
} from 'lucide-react';
import { MathContent } from '@/components/MathContent';
import { TBSDAL } from '@core/firebase-dal';
import { MATH_ID_TAXONOMY, gradeToCode, removeVietnameseTones } from '@core/math-id-bridge';
import { useWorkspaceStore } from '@/stores/workspace-store';
import type {
  CognitiveLevel,
  TheoryApplicationItem,
  TheoryDoc,
  TheoryPracticeItem,
  TheorySection,
  TheorySlideItem,
  TheoryStyleConfig,
} from '@core/types';

type TheorySubTab = 'editor' | 'slides' | 'ai' | 'archive';
type SectionAiKey = 'summary' | 'sections' | 'formulas' | 'methods' | 'traps' | 'applications' | 'practice';

const THEME_PALETTES: Record<
  NonNullable<TheoryStyleConfig['theme']>,
  { label: string; dot: string; headerBg: string; border: string; accent: string; badge: string }
> = {
  teal: {
    label: 'Ngọc lam',
    dot: '#0d9488',
    headerBg: 'from-teal-600 via-cyan-600 to-emerald-500',
    border: 'border-teal-200 dark:border-teal-800',
    accent: 'text-teal-700 dark:text-teal-300',
    badge: 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-200',
  },
  indigo: {
    label: 'Xanh dương',
    dot: '#4f46e5',
    headerBg: 'from-indigo-600 via-blue-600 to-sky-500',
    border: 'border-indigo-200 dark:border-indigo-800',
    accent: 'text-indigo-700 dark:text-indigo-300',
    badge: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200',
  },
  emerald: {
    label: 'Xanh lá',
    dot: '#059669',
    headerBg: 'from-emerald-600 via-green-600 to-teal-500',
    border: 'border-emerald-200 dark:border-emerald-800',
    accent: 'text-emerald-700 dark:text-emerald-300',
    badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200',
  },
  violet: {
    label: 'Tím hiện đại',
    dot: '#7c3aed',
    headerBg: 'from-violet-600 via-purple-600 to-fuchsia-500',
    border: 'border-violet-200 dark:border-violet-800',
    accent: 'text-violet-700 dark:text-violet-300',
    badge: 'bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200',
  },
  amber: {
    label: 'Hổ phách',
    dot: '#d97706',
    headerBg: 'from-amber-500 via-orange-500 to-rose-500',
    border: 'border-amber-200 dark:border-amber-800',
    accent: 'text-amber-700 dark:text-amber-300',
    badge: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
  },
};

const PRACTICE_LEVELS: CognitiveLevel[] = ['Nhận biết', 'Thông hiểu', 'Vận dụng', 'Vận dụng cao'];

function createDefaultTheory(grade: string): TheoryDoc {
  return {
    id: `TH_${Date.now()}`,
    topic: '',
    grade: grade || '12',
    summary: '',
    sections: [],
    formulas: [],
    methods: '',
    traps: '',
    applications: [],
    practice: [],
    slides: [],
    style: { theme: 'teal', fontSize: 'base', align: 'left' },
    updatedAt: new Date().toISOString(),
  };
}

function createSampleTheory(grade = '12'): TheoryDoc {
  const sample: TheoryDoc = {
    id: `TH_SAMPLE_${grade}_${Date.now()}`,
    topic: '[2D1?2] Bài 2: Giá trị lớn nhất, giá trị nhỏ nhất và Cực trị hàm số',
    grade,
    lessonCode: '[2D1?2]',
    summary:
      'Cực trị của hàm số phản ánh các **điểm đổi chiều biến thiên** (từ đồng biến sang nghịch biến hoặc ngược lại). Nắm vững quy tắc xét dấu đạo hàm $y\'$ và bảng biến thiên là chìa khóa giải quyết mọi bài toán **biện luận nghiệm** và **tối ưu hóa thực tế** trong đề thi GDPT 2018.',
    sections: [
      {
        id: 1,
        title: '1. Điều kiện cần và đủ để hàm số đạt cực trị',
        content:
          '- Nếu hàm số $y = f(x)$ đạt cực trị tại $x_0$ và có đạo hàm tại $x_0$ thì $f\'(x_0) = 0$.\n- **Dấu hiệu đổi dấu:** Nếu $f\'(x)$ đổi dấu từ **dương sang âm** khi qua $x_0$ thì $x_0$ là **điểm cực đại**; ngược lại từ **âm sang dương** thì $x_0$ là **điểm cực tiểu**.\n- **Dấu hiệu đạo hàm cấp hai:** Nếu $f\'(x_0) = 0$ và $f\'\'(x_0) < 0$ thì $x_0$ là điểm cực đại; nếu $f\'\'(x_0) > 0$ thì $x_0$ là điểm cực tiểu.',
        example: {
          question: 'Tìm các điểm cực trị và giá trị cực trị của hàm số $y = x^3 - 3x + 2$.',
          solution:
            '**Lời giải chi tiết:**\n- **Bước 1:** Tập xác định $D = \\mathbb{R}$. Đạo hàm $y\' = 3x^2 - 3$.\n- **Bước 2:** Giải $y\' = 0 \\Leftrightarrow x = \\pm 1$.\n- **Bước 3:** Ta có $y\'\' = 6x$.\n  + Tại $x = -1$: $y\'\'(-1) = -6 < 0 \\Rightarrow$ hàm số đạt cực đại tại $x_{\\text{CĐ}} = -1$, $y_{\\text{CĐ}} = 4$.\n  + Tại $x = 1$: $y\'\'(1) = 6 > 0 \\Rightarrow$ hàm số đạt cực tiểu tại $x_{\\text{CT}} = 1$, $y_{\\text{CT}} = 0$.',
        },
      },
      {
        id: 2,
        title: '2. Đọc bảng biến thiên suy ra cực trị & số giao điểm',
        content:
          'Từ bảng biến thiên của hàm số $y = f(x)$, đường thẳng nằm ngang $y = m$ cắt đồ thị tại bao nhiêu điểm thì phương trình $f(x) = m$ có bấy nhiêu nghiệm thực phân biệt.\n\n\\begin{tkztab}\\tkzTabInit[lgt=1.2,espcl=2,deltacl=0.6]{$x$/0.7,$y\'$/0.7,$y$/2.0}{$-\\infty$,$-1$,$1$,$+\\infty$}\\tkzTabLine{,+,0,-,0,+,}\\tkzTabVar{-/$-\\infty$,+/$2$,-/$-2$,+/$+\\infty$}\\end{tkztab}',
        example: {
          question: 'Dựa vào bảng biến thiên trên, tìm $m$ để phương trình $f(x) = m$ có đúng $3$ nghiệm thực phân biệt.',
          solution:
            '**Lời giải:** Đường thẳng $y = m$ cắt đồ thị hàm số tại $3$ điểm phân biệt khi và chỉ khi $m$ nằm nghiêm ngặt giữa giá trị cực tiểu và giá trị cực đại: $$-2 < m < 2.$$',
        },
      },
    ],
    formulas: [
      '$$y = ax^3 + bx^2 + cx + d \\ (a \\neq 0) \\text{ có 2 cực trị} \\iff \\Delta_{y\'} = b^2 - 3ac > 0$$',
      '$$y = ax^4 + bx^2 + c \\ (a \\neq 0) \\text{ có 3 cực trị} \\iff ab < 0$$',
      '$$\\text{Độ dài đoạn nối 2 cực trị bậc 3: } AB = \\sqrt{(x_1 - x_2)^2 + (y_1 - y_2)^2}$$',
    ],
    methods:
      '**Bước 1:** Tìm tập xác định $D$ của hàm số.\n**Bước 2:** Tính đạo hàm $y\'$, tìm các điểm $x_i \\in D$ mà tại đó $y\' = 0$ hoặc $y\'$ không xác định.\n**Bước 3:** Lập bảng biến thiên (hoặc tính $y\'\'(x_i)$) để xác định sự đổi dấu của $y\'$.\n**Bước 4:** Kết luận rõ **điểm cực trị của hàm số** ($x_0$), **giá trị cực trị** ($y_0$) và **điểm cực trị của đồ thị** $M(x_0; y_0)$.',
    traps:
      '- **Nhầm lẫn ngôn từ kinh điển:** *Điểm cực trị của hàm số* là $x_0$; *Giá trị cực trị* là $y_0$; *Điểm cực trị của đồ thị hàm số* là tọa độ cặp $(x_0; y_0)$.\n- **Nghiệm kép của $y\' = 0$:** Nếu $x_0$ là nghiệm bội chẵn (VD: $y\' = (x-1)^2$) thì $y\'$ **không đổi dấu** qua $x_0$ nên $x_0$ **không phải** điểm cực trị!\n- **Hàm không có đạo hàm tại $x_0$:** Hàm liên tục tại $x_0$ nhưng không khả vi (VD: $y = |x|$ tại $x = 0$) **vẫn có thể đạt cực trị** nếu $y\'$ đổi dấu qua $x_0$.',
    applications: [
      {
        title: 'Bài toán tối ưu vỏ lon nước ngọt hình trụ ($V = 330\\text{ cm}^3$)',
        problem:
          'Một doanh nghiệp sản xuất vỏ lon nước ngọt dạng hình trụ kín hai đáy có thể tích $V = 330\\text{ cm}^3$. Tìm bán kính đáy $r$ (làm tròn đến hàng phần trăm) để tiết kiệm vật liệu làm vỏ lon nhất.',
        solution:
          '**Mô hình hóa & Lời giải:**\n1. Thể tích hình trụ: $V = \\pi r^2 h = 330 \\Rightarrow h = \\dfrac{330}{\\pi r^2}$ ($r > 0$).\n2. Diện tích toàn phần: $S(r) = 2\\pi r^2 + 2\\pi rh = 2\\pi r^2 + \\dfrac{660}{r}$.\n3. Đạo hàm: $S\'(r) = 4\\pi r - \\dfrac{660}{r^2} = 0 \\Leftrightarrow r^3 = \\dfrac{165}{\\pi} \\Rightarrow r = \\sqrt[3]{\\dfrac{165}{\\pi}} \\approx 3{,}74\\text{ cm}$.',
      },
    ],
    practice: [
      {
        id: 1,
        level: 'Thông hiểu',
        question: 'Tìm tất cả các giá trị thực của tham số $m$ để hàm số $y = x^3 - 3x^2 + mx + 1$ có hai điểm cực trị.',
        answer: '$m < 3$',
        hint: 'Tính $y\' = 3x^2 - 6x + m$ và yêu cầu $\\Delta\' = 9 - 3m > 0 \\Leftrightarrow m < 3$.',
      },
      {
        id: 2,
        level: 'Vận dụng',
        question: 'Cho hàm số $y = x^3 - 3mx^2 + 3(m^2 - 1)x$. Tìm $m$ để hàm số đạt cực đại tại $x = 1$.',
        answer: '$m = 2$',
        hint: 'Giải hệ điều kiện $y\'(1) = 0$ và $y\'\'(1) < 0$. Chú ý thử lại để loại nghiệm cực tiểu!',
      },
    ],
    slides: [],
    style: { theme: 'teal', fontSize: 'base', align: 'left' },
    updatedAt: new Date().toISOString(),
  };
  sample.slides = buildSlidesFromTheoryDoc(sample);
  return sample;
}

function buildSlidesFromTheoryDoc(t: TheoryDoc): TheorySlideItem[] {
  const slides: TheorySlideItem[] = [];
  if (t.topic || t.summary) {
    slides.push({
      id: 1,
      title: `1. Trọng Tâm: ${t.topic || 'Bài Học Toán Học'}`,
      content: `### 📌 Bức Tranh Tổng Quan\n${t.summary || 'Giới thiệu định nghĩa và mục tiêu bài học.'}`,
      note: t.traps ? `Lưu ý nhấn mạnh bẫy chính: ${t.traps.slice(0, 120)}` : 'Khởi động bài học và nêu mục tiêu cần đạt.',
      steps: ['Nắm vững bản chất khái niệm cốt lõi.', 'Nhận diện dạng toán trọng tâm trong đề thi GDPT 2018.'],
    });
  }
  (t.sections || []).forEach((sec, idx) => {
    const exQ = sec.example?.question || sec.example?.problem || '';
    const exSol = sec.example?.solution || '';
    const steps = exSol
      ? exSol.split('\n').map((l) => l.trim()).filter(Boolean)
      : ['Đọc kỹ định lý & điều kiện áp dụng.', 'Thực hành ví dụ minh họa tại lớp.'];
    slides.push({
      id: slides.length + 1,
      title: `${slides.length + 1}. ${sec.title || `Mục kiến thức ${idx + 1}`}`,
      content: `${sec.content || ''}${exQ ? `\n\n**💡 Ví dụ áp dụng ngay:**\n${exQ}` : ''}`,
      note: exSol ? 'Hé lộ từng bước lời giải sau khi học sinh phát biểu hướng làm.' : 'Giảng giải chậm phần định lý.',
      steps,
    });
  });
  if ((t.formulas && t.formulas.length > 0) || t.methods) {
    const fBlock = (t.formulas || []).map((f, i) => `**(${i + 1})** ${f}`).join('\n\n');
    slides.push({
      id: slides.length + 1,
      title: `${slides.length + 1}. Bảng Công Thức & Thuật Toán Giải`,
      content: `${fBlock ? `### ⚡ Công Thức Bỏ Túi\n${fBlock}\n\n` : ''}${t.methods ? `### 🛠️ Quy Trình Giải Theo Bước\n${t.methods}` : ''}`,
      note: 'Cho học sinh đóng khung các công thức trọng tâm vào vở.',
      steps: t.methods
        ? t.methods.split('\n').map((l) => l.trim()).filter(Boolean)
        : ['Ghi nhớ công thức chuẩn.', 'Áp dụng đúng thứ tự từng bước.'],
    });
  }
  if (t.traps || (t.applications && t.applications.length > 0)) {
    const appText = (t.applications || [])
      .map((a, i) => `**Bài toán thực tế ${i + 1}: ${a.title}**\n${a.problem}`)
      .join('\n\n');
    slides.push({
      id: slides.length + 1,
      title: `${slides.length + 1}. Bẫy Phòng Thi & Mô Hình Hóa Thực Tế`,
      content: `${t.traps ? `### ⚠️ Bẫy Sai Lầm Cần Tránh\n${t.traps}\n\n` : ''}${appText ? `### 🌍 Ứng Dụng Thực Tiễn\n${appText}` : ''}`,
      note: 'Hỏi học sinh chỉ ra lỗi sai hay gặp trước khi chốt đáp án.',
      steps: [
        'Nhận diện các điều kiện xác định & trường hợp suy biến.',
        ...(t.applications || []).map((a) => `Hướng giải ${a.title}: ${a.solution.split('\n')[0] || ''}`),
      ],
    });
  }
  if (t.practice && t.practice.length > 0) {
    const pText = t.practice
      .map((p, i) => `**Bài ${i + 1} (${p.level || 'Vận dụng'}):** ${p.question}`)
      .join('\n\n');
    slides.push({
      id: slides.length + 1,
      title: `${slides.length + 1}. Luyện Tập & Chốt Kiến Thức`,
      content: `### 🎓 Hệ Thống Bài Tập Tự Luyện\n${pText}`,
      note: 'Chia nhóm thảo luận 3 phút, sau đó hé lộ từng đáp số & gợi ý.',
      steps: t.practice.map(
        (p, i) => `**Bài ${i + 1}:** Đáp số ${p.answer || '—'}${p.hint ? ` — *Gợi ý:* ${p.hint}` : ''}`
      ),
    });
  }
  if (slides.length === 0) {
    slides.push({
      id: 1,
      title: 'Slide 1: Bài giảng tương tác',
      content: 'Nhập nội dung lý thuyết hoặc bấm **Đồng bộ Slide** để tự động sinh bài giảng.',
      note: 'Ghi chú giáo viên...',
      steps: ['Bước 1: Khởi động', 'Bước 2: Hình thành kiến thức'],
    });
  }
  return slides;
}

/**
 * Smart JSON + LaTeX escape repair parser (V3 parity)
 */
function parseAndRepairTheoryJson(rawInput: string): Record<string, unknown> {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) throw new Error('Nội dung trống. Hãy dán JSON trả về từ AI!');

  let text = trimmed;
  const codeBlock = /```(?:json)?\s*([\s\S]*?)\s*```/i.exec(text);
  if (codeBlock && codeBlock[1] && (codeBlock[1].includes('{') || codeBlock[1].includes('['))) {
    text = codeBlock[1].trim();
  } else {
    const first = text.indexOf('{');
    const last = text.lastIndexOf('}');
    if (first !== -1 && last > first) text = text.slice(first, last + 1);
  }

  const cleanTrailing = (s: string) => s.replace(/,\s*([\]}])/g, '$1');

  try {
    const obj = JSON.parse(cleanTrailing(text));
    if (obj && typeof obj === 'object') return obj as Record<string, unknown>;
  } catch {}

  // Repair unescaped LaTeX backslashes inside JSON strings
  const repaired = cleanTrailing(
    text.replace(/\\(?:([^"\\/bfnrtu])|u(?![0-9a-fA-F]{4}))/g, (_m, p1) => (p1 ? `\\\\${p1}` : '\\\\'))
  );
  try {
    const obj = JSON.parse(repaired);
    if (obj && typeof obj === 'object') return obj as Record<string, unknown>;
  } catch {}

  throw new Error('Không phân tích được JSON. Hãy kiểm tra lại khối JSON đã dán!');
}

function buildFullTheoryPrompt(topic: string, grade: string, extra: string): string {
  return `Bạn là Chuyên gia Sư phạm Toán học và Tác giả SGK Chương trình GDPT 2018 (Bộ GD&ĐT). Hãy biên soạn trọn bộ SỔ TAY LÝ THUYẾT & SLIDE BÀI GIẢNG CHUYÊN SÂU cho bài học: "${topic}" (Toán Lớp ${grade}).

BẮT BUỘC ĐỦ 4 PHẦN + SLIDE BÀI GIẢNG:
1. Tổng quan (summary) + Phần 1 (sections): 2–4 mục kiến thức trọng tâm, mỗi mục gồm title, content (có LaTeX $...$, bảng biến thiên \\begin{tkztab}...\\end{tkztab} nếu phù hợp), và 1 ví dụ minh họa áp dụng ngay (example: { question, solution }).
2. Phần 2: Bảng công thức bỏ túi (formulas: mảng chuỗi $$...$$), Phương pháp giải theo bước (methods: **Bước 1:** ...), Bẫy sai lầm phòng thi (traps).
3. Phần 3: 1–2 bài toán Áp dụng thực tế / STEM (applications: [{ title, problem, solution }]).
4. Phần 4: 3–4 bài tập Tự luyện phân hóa (practice: [{ level, question, answer, hint }]).
5. Slide bài giảng (slides): 4–5 slide micro-learning gồm title, content, note (ghi chú GV), steps (mảng 2–4 bước hé lộ dần).

LƯU Ý KỸ THUẬT:
- Trả về DUY NHẤT 1 khối JSON hợp lệ trong \`\`\`json ... \`\`\`.
- Escape kép mọi dấu gạch chéo ngược LaTeX (VD: \\\\frac{a}{b}, \\\\sqrt{x}, \\\\overrightarrow{AB}).
${extra ? `- Yêu cầu bổ sung của giáo viên: ${extra}` : ''}

Mẫu JSON:
{
  "theory": {
    "topic": "${topic}",
    "grade": "${grade}",
    "summary": "Tóm tắt bức tranh tổng quan...",
    "sections": [
      { "title": "1. Khái niệm trọng tâm", "content": "...", "example": { "question": "...", "solution": "**Lời giải:**\\n- Bước 1: ..." } }
    ],
    "formulas": ["$$...$$"],
    "methods": "**Bước 1:** ...\\n**Bước 2:** ...",
    "traps": "- Lỗi sai 1...",
    "applications": [{ "title": "...", "problem": "...", "solution": "..." }],
    "practice": [{ "level": "Thông hiểu", "question": "...", "answer": "$...$", "hint": "..." }]
  },
  "slides": [
    { "title": "Slide 1: ...", "content": "...", "note": "...", "steps": ["Bước 1: ...", "Bước 2: ..."] }
  ]
}`;
}

function buildSectionPrompt(key: SectionAiKey, topic: string, grade: string): string {
  const map: Record<SectionAiKey, string> = {
    summary: `Soạn phần "Tóm tắt khái niệm & Bức tranh tổng quan" (3-4 câu sâu sắc, có LaTeX $...$) cho Toán lớp ${grade}: "${topic}". Trả về DUY NHẤT JSON: {"summary": "..."}`,
    sections: `Soạn 2-3 "Mục kiến thức trọng tâm kèm Ví dụ minh họa áp dụng ngay" cho Toán lớp ${grade}: "${topic}". Trả về DUY NHẤT JSON: {"sections": [{"title": "...", "content": "...", "example": {"question": "...", "solution": "..."}}]}`,
    formulas: `Soạn 4-6 công thức bỏ túi dạng LaTeX block $$...$$ cho Toán lớp ${grade}: "${topic}". Trả về DUY NHẤT JSON: {"formulas": ["$$...$$"]}`,
    methods: `Soạn "Thuật toán / Phương pháp giải theo bước" (**Bước 1:** ..., **Bước 2:** ...) cho Toán lớp ${grade}: "${topic}". Trả về DUY NHẤT JSON: {"methods": "..."}`,
    traps: `Soạn "Bẫy sai lầm kinh điển & Lưu ý phòng thi" cho Toán lớp ${grade}: "${topic}". Trả về DUY NHẤT JSON: {"traps": "..."}`,
    applications: `Soạn 1-2 bài toán "Áp dụng thực tế / STEM" cho Toán lớp ${grade}: "${topic}". Trả về DUY NHẤT JSON: {"applications": [{"title": "...", "problem": "...", "solution": "..."}]}`,
    practice: `Soạn 3-4 bài tập tự luyện phân hóa (Thông hiểu, Vận dụng, Vận dụng cao) cho Toán lớp ${grade}: "${topic}". Trả về DUY NHẤT JSON: {"practice": [{"level": "Vận dụng", "question": "...", "answer": "...", "hint": "..."}]}`,
  };
  return `${map[key]}\nEscape kép mọi backslash LaTeX (\\\\frac, \\\\sqrt...). Không thêm lời giải thích ngoài khối JSON.`;
}

interface TeacherTheoryStudioTabProps {
  theory?: TheoryDoc | null;
  grade: string;
  onChange: (next: TheoryDoc) => void;
}

export const TeacherTheoryStudioTab: React.FC<TeacherTheoryStudioTabProps> = ({ theory, grade, onChange }) => {
  const { setWhiteboardOverlayOpen, toast } = useWorkspaceStore();

  const docData: TheoryDoc = useMemo(() => {
    const base = createDefaultTheory(grade);
    if (!theory) return base;
    return {
      ...base,
      ...theory,
      grade: theory.grade || grade || '12',
      sections: Array.isArray(theory.sections) ? theory.sections : [],
      formulas: Array.isArray(theory.formulas) ? theory.formulas : [],
      applications: Array.isArray(theory.applications) ? theory.applications : [],
      practice: Array.isArray(theory.practice) ? theory.practice : [],
      slides: Array.isArray(theory.slides) ? theory.slides : [],
      style: {
        theme: theory.style?.theme || 'teal',
        fontSize: theory.style?.fontSize || 'base',
        align: theory.style?.align || 'left',
      },
    };
  }, [theory, grade]);

  const [subTab, setSubTab] = useState<TheorySubTab>('editor');
  const [revealedApps, setRevealedApps] = useState<Record<number, boolean>>({});
  const [revealedPractice, setRevealedPractice] = useState<Record<number, boolean>>({});

  // Curriculum Lesson Selector Modal
  const [lessonModalOpen, setLessonModalOpen] = useState(false);
  const [lessonGrade, setLessonGrade] = useState(docData.grade || '12');
  const [lessonSearch, setLessonSearch] = useState('');

  // Slide Presentation Mode (Fullscreen Portal)
  const [slideIdx, setSlideIdx] = useState(0);
  const [slideShowOpen, setSlideShowOpen] = useState(false);
  const [slideStepCount, setSlideStepCount] = useState(0);
  const [showTeacherNote, setShowTeacherNote] = useState(false);

  // AI Assistant State
  const [aiGrade, setAiGrade] = useState(docData.grade || '12');
  const [aiTopic, setAiTopic] = useState(docData.topic || 'Ứng dụng đạo hàm khảo sát hàm số');
  const [aiExtra, setAiExtra] = useState('');
  const [geminiKey, setGeminiKey] = useState(() => localStorage.getItem('gemini_api_key') || '');
  const [aiBusy, setAiBusy] = useState<string | null>(null);
  const [aiPasteRaw, setAiPasteRaw] = useState('');
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  // Cloud Archive State
  const [archives, setArchives] = useState<TheoryDoc[]>([]);
  const [loadingArchives, setLoadingArchives] = useState(false);
  const [savingCloud, setSavingCloud] = useState(false);
  const [archiveSearch, setArchiveSearch] = useState('');
  const [archiveGradeFilter, setArchiveGradeFilter] = useState('ALL');

  const updateTheory = useCallback(
    (patch: Partial<TheoryDoc>) => {
      onChange({
        ...docData,
        ...patch,
        updatedAt: new Date().toISOString(),
      });
    },
    [docData, onChange]
  );

  const updateStyle = (patch: Partial<TheoryStyleConfig>) => {
    updateTheory({ style: { ...docData.style, ...patch } });
  };

  // Load archives when entering archive sub-tab
  const refreshArchives = useCallback(async () => {
    setLoadingArchives(true);
    try {
      const list = await TBSDAL.listTheoryArchives();
      setArchives(list);
    } catch {
      toast('Không tải được Kho Lý thuyết Cloud.', 'warning');
    } finally {
      setLoadingArchives(false);
    }
  }, [toast]);

  useEffect(() => {
    if (subTab === 'archive' && archives.length === 0) {
      refreshArchives();
    }
  }, [subTab, archives.length, refreshArchives]);

  // Keyboard shortcuts during Slide Show fullscreen
  const slides = docData.slides || [];
  const activeSlide = slides[Math.min(slideIdx, Math.max(0, slides.length - 1))];

  useEffect(() => {
    if (!slideShowOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSlideShowOpen(false);
      else if (e.key === 'ArrowRight') {
        setSlideIdx((i) => {
          const next = Math.min(slides.length - 1, i + 1);
          setSlideStepCount(0);
          return next;
        });
      } else if (e.key === 'ArrowLeft') {
        setSlideIdx((i) => {
          const prev = Math.max(0, i - 1);
          setSlideStepCount(0);
          return prev;
        });
      } else if (e.key === ' ') {
        e.preventDefault();
        setSlideStepCount((c) => c + 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [slideShowOpen, slides.length]);

  // Helper: sync slides from theory
  const handleSyncSlides = () => {
    const generated = buildSlidesFromTheoryDoc(docData);
    updateTheory({ slides: generated });
    setSlideIdx(0);
    setSlideStepCount(0);
    toast(`⚡ Đã đồng bộ tự động ${generated.length} Slide Bài Giảng từ Sổ Tay Lý Thuyết!`, 'success');
  };

  // Helper: save to Firestore + IndexedDB
  const handleSaveArchive = async () => {
    if (!docData.topic.trim()) {
      toast('Vui lòng nhập Tên chuyên đề / Bài học trước khi lưu kho!', 'warning');
      return;
    }
    setSavingCloud(true);
    try {
      const toSave: TheoryDoc = {
        ...docData,
        id: docData.id || `TH_${Date.now()}`,
        slides: docData.slides?.length ? docData.slides : buildSlidesFromTheoryDoc(docData),
        updatedAt: new Date().toISOString(),
      };
      await TBSDAL.saveTheory(toSave);
      onChange(toSave);
      setArchives((prev) => [toSave, ...prev.filter((x) => x.id !== toSave.id)]);
      toast(`💾 Đã lưu "${toSave.topic}" lên Kho Lý Thuyết Cloud & Offline!`, 'success');
    } catch {
      toast('Đã lưu cục bộ (chưa đồng bộ được Cloud — kiểm tra quyền đăng nhập).', 'warning');
    } finally {
      setSavingCloud(false);
    }
  };

  // Helper: import parsed AI JSON (supports both V3 & V4 shapes)
  const applyParsedTheoryPayload = (rawText: string, singleSection?: SectionAiKey) => {
    try {
      const parsed = parseAndRepairTheoryJson(rawText);
      if (singleSection) {
        const inner = (parsed.theory as Record<string, unknown>) || parsed;
        const val =
          inner[singleSection] ??
          (singleSection === 'practice' ? inner.practiceExercises : undefined);
        if (val === undefined) throw new Error(`JSON trả về không có trường "${singleSection}".`);
        updateTheory({ [singleSection]: val } as Partial<TheoryDoc>);
        toast(`✨ Đã cập nhật mục "${singleSection}" thành công!`, 'success');
        return;
      }

      const tRaw = ((parsed.theory as Record<string, unknown>) || parsed) as Record<string, unknown>;
      const slidesRaw = (parsed.slides || parsed.lectures || tRaw.slides) as Array<Record<string, unknown>> | undefined;

      const nextSections: TheorySection[] = Array.isArray(tRaw.sections)
        ? (tRaw.sections as Array<Record<string, unknown>>).map((s, idx) => {
            const ex = s.example as Record<string, unknown> | undefined;
            return {
              id: (s.id as string | number) ?? idx + 1,
              title: String(s.title || `Mục ${idx + 1}`),
              content: String(s.content || ''),
              example: ex
                ? {
                    question: String(ex.question || ex.problem || ''),
                    solution: String(ex.solution || ''),
                  }
                : null,
            };
          })
        : docData.sections;

      const nextApps: TheoryApplicationItem[] = Array.isArray(tRaw.applications)
        ? (tRaw.applications as Array<Record<string, unknown>>).map((a, idx) => ({
            title: String(a.title || `Bài toán thực tế ${idx + 1}`),
            problem: String(a.problem || a.question || ''),
            solution: String(a.solution || ''),
          }))
        : docData.applications || [];

      const rawPractice = (tRaw.practice || tRaw.practiceExercises) as Array<Record<string, unknown>> | undefined;
      const nextPractice: TheoryPracticeItem[] = Array.isArray(rawPractice)
        ? rawPractice.map((p, idx) => ({
            id: (p.id as string | number) ?? idx + 1,
            level: String(p.level || 'Vận dụng'),
            question: String(p.question || ''),
            answer: String(p.answer || p.shortAnswer || ''),
            hint: String(p.hint || p.solution || ''),
          }))
        : docData.practice || [];

      const nextDoc: TheoryDoc = {
        ...docData,
        topic: String(tRaw.topic || tRaw.title || docData.topic || aiTopic),
        grade: String(tRaw.grade || aiGrade || docData.grade),
        summary: String(tRaw.summary ?? docData.summary),
        sections: nextSections,
        formulas: Array.isArray(tRaw.formulas) ? tRaw.formulas.map(String) : docData.formulas || [],
        methods: typeof tRaw.methods === 'string' ? tRaw.methods : docData.methods || '',
        traps: typeof tRaw.traps === 'string' ? tRaw.traps : docData.traps || '',
        applications: nextApps,
        practice: nextPractice,
        slides: Array.isArray(slidesRaw) && slidesRaw.length > 0
          ? slidesRaw.map((sl, idx) => ({
              id: (sl.id as string | number) ?? idx + 1,
              title: String(sl.title || `Slide ${idx + 1}`),
              content: String(sl.content || ''),
              note: String(sl.note || sl.teacherNote || ''),
              steps: Array.isArray(sl.steps) ? sl.steps.map(String) : [],
            }))
          : [],
        updatedAt: new Date().toISOString(),
      };
      if (!nextDoc.slides || nextDoc.slides.length === 0) {
        nextDoc.slides = buildSlidesFromTheoryDoc(nextDoc);
      }
      onChange(nextDoc);
      setSubTab('editor');
      toast(`🎉 Đã nạp trọn bộ Sổ tay Lý thuyết (${nextDoc.sections.length} mục) & ${nextDoc.slides.length} Slide!`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Lỗi phân tích JSON lý thuyết.', 'error');
    }
  };

  // Direct Gemini API call (full or single section)
  const callGeminiTheory = async (singleSection?: SectionAiKey) => {
    const topicUse = (singleSection ? docData.topic : aiTopic).trim();
    if (!topicUse) {
      toast('Vui lòng nhập Tên chuyên đề / Bài học trước khi gọi AI!', 'warning');
      return;
    }
    if (!geminiKey.trim()) {
      setSubTab('ai');
      toast('Nhập Gemini API Key (hoặc dùng Copy Prompt miễn phí ở tab Trợ lý AI).', 'info');
      return;
    }
    localStorage.setItem('gemini_api_key', geminiKey.trim());
    setAiBusy(singleSection || 'full');
    try {
      const prompt = singleSection
        ? buildSectionPrompt(singleSection, topicUse, docData.grade)
        : buildFullTheoryPrompt(topicUse, aiGrade, aiExtra);
      const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKey.trim() },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      });
      if (!res.ok) throw new Error(`Gemini API HTTP ${res.status}`);
      const json = await res.json();
      const textOut = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      if (!textOut) throw new Error('Gemini không trả về nội dung.');
      if (!singleSection) setAiPasteRaw(textOut);
      applyParsedTheoryPayload(textOut, singleSection);
    } catch (err) {
      toast(`Lỗi gọi Gemini AI: ${err instanceof Error ? err.message : 'Kiểm tra lại API Key'}`, 'error');
    } finally {
      setAiBusy(null);
    }
  };

  // Print clean A4 Theory handout
  const handlePrintHandout = () => {
    const previewEl = document.getElementById('tbs-theory-live-preview');
    if (!previewEl) {
      window.print();
      return;
    }
    const w = window.open('', '_blank', 'width=960,height=800');
    if (!w) {
      window.print();
      return;
    }
    const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
      .map((el) => el.outerHTML)
      .join('\n');
    w.document.write(`<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>${docData.topic || 'Sổ Tay Lý Thuyết EDUMATH TBS'}</title>${styles}<style>body{background:#fff!important;padding:24px;font-family:"Be Vietnam Pro",sans-serif;}button{display:none!important;}</style></head><body><div style="max-width:820px;margin:0 auto;">${previewEl.innerHTML}</div><script>setTimeout(()=>window.print(),450);</script></body></html>`);
    w.document.close();
  };

  // Export Theory JSON file
  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify({ theory: docData, slides: docData.slides || [] }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `LyThuyet_${(docData.topic || 'TBS').replace(/[^\w\u00C0-\u024F-]+/g, '_').slice(0, 40)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Curriculum Lesson Tree for modal
  const lessonTreeData = useMemo(() => {
    const gCode = gradeToCode(lessonGrade);
    return MATH_ID_TAXONOMY[gCode] || null;
  }, [lessonGrade]);

  const normalizedLessonQuery = removeVietnameseTones(lessonSearch);

  // Preview styling classes
  const themeStyle = THEME_PALETTES[docData.style?.theme || 'teal'];
  const previewFontCls =
    docData.style?.fontSize === 'sm'
      ? 'text-xs'
      : docData.style?.fontSize === 'lg'
        ? 'text-base'
        : docData.style?.fontSize === 'xl'
          ? 'text-lg'
          : 'text-sm';
  const previewAlignCls =
    docData.style?.align === 'center'
      ? 'text-center'
      : docData.style?.align === 'justify'
        ? 'text-justify'
        : 'text-left';

  const generatedFullPrompt = useMemo(
    () => buildFullTheoryPrompt(aiTopic || docData.topic || 'Cực trị hàm số Toán 12', aiGrade, aiExtra),
    [aiTopic, docData.topic, aiGrade, aiExtra]
  );

  const filteredArchives = useMemo(() => {
    const q = removeVietnameseTones(archiveSearch);
    return archives.filter((a) => {
      if (archiveGradeFilter !== 'ALL' && String(a.grade) !== archiveGradeFilter) return false;
      if (q && !removeVietnameseTones(`${a.topic} ${a.summary} ${a.lessonCode || ''}`).includes(q)) return false;
      return true;
    });
  }, [archives, archiveSearch, archiveGradeFilter]);

  return (
    <div className="space-y-4">
      {/* HERO HEADER & QUICK ECOSYSTEM ACTIONS */}
      <div className="tbs-glass rounded-3xl p-4 sm:p-5 space-y-4 border border-teal-200/70 dark:border-teal-800/60">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${themeStyle.headerBg} text-white flex items-center justify-center shadow-lg shrink-0`}>
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-black text-base sm:text-lg text-slate-900 dark:text-white leading-tight">
                Xưởng Sổ Tay Lý Thuyết & Slide Bài Giảng Chuyên Sâu
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Chuẩn 4 phần sư phạm GDPT 2018 • LaTeX / Bảng biến thiên tức thì • Tự động đồng bộ Slide Micro-Learning
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setLessonGrade(docData.grade || '12');
                setLessonModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold bg-teal-600 hover:bg-teal-700 text-white shadow-sm transition"
            >
              <BookMarked className="w-3.5 h-3.5" /> Chọn bài GDPT 2018
            </button>
            <button
              type="button"
              onClick={() => {
                const sample = createSampleTheory(docData.grade || '12');
                onChange(sample);
                setAiTopic(sample.topic);
                toast('✨ Đã nạp bài giảng mẫu chuẩn 4 phần + 5 Slide Toán 12!', 'success');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-100 hover:bg-amber-200 text-amber-900 dark:bg-amber-950 dark:text-amber-200 transition"
            >
              <Sparkles className="w-3.5 h-3.5" /> Nạp mẫu chuẩn
            </button>
            <button
              type="button"
              onClick={handleSyncSlides}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold bg-violet-600 hover:bg-violet-700 text-white shadow-sm transition"
            >
              <Zap className="w-3.5 h-3.5" /> Đồng bộ Slide ({slides.length})
            </button>
            <button
              type="button"
              onClick={handlePrintHandout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
              title="In hoặc lưu PDF A4 phát cho học sinh"
            >
              <Printer className="w-3.5 h-3.5 text-sky-600" /> In / PDF
            </button>
            <button
              type="button"
              disabled={savingCloud}
              onClick={handleSaveArchive}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-extrabold tbs-btn-primary disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" /> {savingCloud ? 'Đang lưu...' : 'Lưu Kho Lý Thuyết'}
            </button>
          </div>
        </div>

        {/* 4 SUB-TABS NAVIGATION */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/80 dark:border-slate-800">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['editor', `Sổ Tay 4 Phần (${docData.sections.length} mục)`, BookOpen],
                ['slides', `Slide Bài Giảng (${slides.length})`, Presentation],
                ['ai', 'Trợ Lý AI Soạn Bài', Wand2],
                ['archive', `Kho Lý Thuyết (${archives.length})`, Cloud],
              ] as Array<[TheorySubTab, string, React.ElementType]>
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSubTab(id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition ${
                  subTab === id
                    ? `bg-gradient-to-r ${themeStyle.headerBg} text-white shadow-md`
                    : 'bg-slate-100/90 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {label}
              </button>
            ))}
          </div>

          {/* Quick JSON Export / Import */}
          <div className="flex items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Download className="w-3.5 h-3.5" /> Xuất JSON
            </button>
            <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
              <Upload className="w-3.5 h-3.5" /> Nhập JSON
              <input
                type="file"
                accept=".json,.txt"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) f.text().then((txt) => applyParsedTheoryPayload(txt));
                  e.target.value = '';
                }}
              />
            </label>
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* SUB-TAB 1: 4-PART THEORY EDITOR + LIVE STYLED KATEX PREVIEW           */}
      {/* ===================================================================== */}
      {subTab === 'editor' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* LEFT: STRUCTURED 4-PART EDITOR */}
          <div className="xl:col-span-6 space-y-4">
            {/* Title + Summary Card */}
            <div className="tbs-glass rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-black uppercase tracking-wide text-teal-700 dark:text-teal-300 flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4" /> Tiêu đề chuyên đề & Bức tranh tổng quan
                </span>
                <button
                  type="button"
                  disabled={aiBusy === 'summary'}
                  onClick={() => callGeminiTheory('summary')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-100 hover:bg-amber-200 text-amber-900 disabled:opacity-50"
                >
                  <Sparkles className="w-3 h-3" /> {aiBusy === 'summary' ? 'Đang sinh...' : 'AI Tóm tắt'}
                </button>
              </div>
              <div className="flex gap-2">
                <select
                  value={docData.grade}
                  onChange={(e) => updateTheory({ grade: e.target.value })}
                  className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-extrabold"
                >
                  {['12', '11', '10', '9', '8', '7', '6'].map((g) => (
                    <option key={g} value={g}>Toán {g}</option>
                  ))}
                </select>
                <input
                  value={docData.topic}
                  onChange={(e) => {
                    updateTheory({ topic: e.target.value });
                    setAiTopic(e.target.value);
                  }}
                  placeholder="Tên bài học / Chuyên đề (VD: [2D1?2] Cực trị & GTLN-GTNN hàm số)..."
                  className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-bold outline-none focus:border-teal-500"
                />
              </div>
              <textarea
                rows={3}
                value={docData.summary}
                onChange={(e) => updateTheory({ summary: e.target.value })}
                placeholder="Tóm tắt bản chất khái niệm & bức tranh tổng quan (hỗ trợ Markdown **đậm**, công thức $...$, ==highlight==)..."
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs leading-relaxed outline-none focus:border-teal-500"
              />
            </div>

            {/* PART 1: KNOWLEDGE SECTIONS + INLINE EXAMPLES */}
            <div className="tbs-glass rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-black uppercase tracking-wide text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5">
                  <BookMarked className="w-4 h-4" /> Phần 1: Các mục kiến thức & Ví dụ áp dụng ({docData.sections.length})
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={aiBusy === 'sections'}
                    onClick={() => callGeminiTheory('sections')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-100 hover:bg-amber-200 text-amber-900 disabled:opacity-50"
                  >
                    <Sparkles className="w-3 h-3" /> {aiBusy === 'sections' ? 'Đang sinh...' : 'AI Sinh mục'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateTheory({
                        sections: [
                          ...docData.sections,
                          {
                            id: Date.now(),
                            title: `${docData.sections.length + 1}. Khái niệm / Định lý trọng tâm`,
                            content: 'Nội dung kiến thức cốt lõi với công thức $...$',
                            example: { question: 'Ví dụ minh họa áp dụng ngay...', solution: '**Lời giải:**\n- Bước 1: ...' },
                          },
                        ],
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-extrabold tbs-btn-primary"
                  >
                    <Plus className="w-3 h-3" /> Thêm mục
                  </button>
                </div>
              </div>

              {docData.sections.length === 0 ? (
                <div className="p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center text-xs text-slate-400">
                  Chưa có mục kiến thức nào. Bấm <strong>+ Thêm mục</strong> hoặc <strong>Nạp mẫu chuẩn</strong> ở trên!
                </div>
              ) : (
                <div className="space-y-3">
                  {docData.sections.map((sec, idx) => (
                    <div
                      key={sec.id ?? idx}
                      className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/75 dark:bg-slate-900/60 space-y-2.5"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="w-6 h-6 rounded-lg bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-xs font-black flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <input
                          value={sec.title}
                          onChange={(e) => {
                            const next = docData.sections.map((s, i) => (i === idx ? { ...s, title: e.target.value } : s));
                            updateTheory({ sections: next });
                          }}
                          className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-bold"
                        />
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => {
                            const next = [...docData.sections];
                            [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                            updateTheory({ sections: next });
                          }}
                          className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-30"
                          title="Chuyển lên"
                        >
                          <ChevronUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === docData.sections.length - 1}
                          onClick={() => {
                            const next = [...docData.sections];
                            [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                            updateTheory({ sections: next });
                          }}
                          className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-30"
                          title="Chuyển xuống"
                        >
                          <ChevronDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => updateTheory({ sections: docData.sections.filter((_, i) => i !== idx) })}
                          className="p-1 rounded text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950"
                          title="Xóa mục"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <textarea
                        rows={3}
                        value={sec.content}
                        onChange={(e) => {
                          const next = docData.sections.map((s, i) => (i === idx ? { ...s, content: e.target.value } : s));
                          updateTheory({ sections: next });
                        }}
                        placeholder="Nội dung định nghĩa, định lý (hỗ trợ $...$, \begin{tkztab}...\end{tkztab})..."
                        className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs"
                      />

                      {/* Inline Example per Section */}
                      <div className="p-2.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/35 border border-indigo-200/70 dark:border-indigo-800/60 space-y-2">
                        <div className="flex items-center justify-between text-[11px] font-extrabold text-indigo-800 dark:text-indigo-200">
                          <span className="flex items-center gap-1">
                            <Lightbulb className="w-3.5 h-3.5 text-amber-500" /> Ví dụ minh họa áp dụng ngay
                          </span>
                          {!sec.example ? (
                            <button
                              type="button"
                              onClick={() => {
                                const next = docData.sections.map((s, i) =>
                                  i === idx ? { ...s, example: { question: '', solution: '' } } : s
                                );
                                updateTheory({ sections: next });
                              }}
                              className="text-indigo-600 hover:underline"
                            >
                              + Thêm ví dụ
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                const next = docData.sections.map((s, i) => (i === idx ? { ...s, example: null } : s));
                                updateTheory({ sections: next });
                              }}
                              className="text-rose-600 hover:underline"
                            >
                              Bỏ ví dụ
                            </button>
                          )}
                        </div>
                        {sec.example && (
                          <div className="space-y-1.5">
                            <textarea
                              rows={2}
                              value={sec.example.question ?? sec.example.problem ?? ''}
                              onChange={(e) => {
                                const next = docData.sections.map((s, i) =>
                                  i === idx ? { ...s, example: { ...s.example!, question: e.target.value } } : s
                                );
                                updateTheory({ sections: next });
                              }}
                              placeholder="Đề bài ví dụ áp dụng..."
                              className="w-full p-2 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-950 font-mono text-xs"
                            />
                            <textarea
                              rows={2}
                              value={sec.example.solution || ''}
                              onChange={(e) => {
                                const next = docData.sections.map((s, i) =>
                                  i === idx ? { ...s, example: { ...s.example!, solution: e.target.value } } : s
                                );
                                updateTheory({ sections: next });
                              }}
                              placeholder="Lời giải chi tiết từng bước..."
                              className="w-full p-2 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-950 font-mono text-xs"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* PART 2: FORMULAS + METHODS + TRAPS */}
            <div className="tbs-glass rounded-2xl p-4 sm:p-5 space-y-4">
              {/* 2A. Formulas */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-black uppercase tracking-wide text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                    <Zap className="w-4 h-4 text-amber-500" /> Phần 2A: Bảng công thức bỏ túi ({(docData.formulas || []).length})
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      disabled={aiBusy === 'formulas'}
                      onClick={() => callGeminiTheory('formulas')}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-amber-100 hover:bg-amber-200 text-amber-900 disabled:opacity-50"
                    >
                      <Sparkles className="w-3 h-3" /> AI Công thức
                    </button>
                    <button
                      type="button"
                      onClick={() => updateTheory({ formulas: [...(docData.formulas || []), '$$y\' = 0$$'] })}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-200 dark:bg-slate-800 hover:bg-slate-300"
                    >
                      <Plus className="w-3 h-3" /> Công thức
                    </button>
                  </div>
                </div>
                {(docData.formulas || []).map((f, fi) => (
                  <div key={fi} className="flex items-center gap-1.5">
                    <input
                      value={f}
                      onChange={(e) => {
                        const next = (docData.formulas || []).map((x, i) => (i === fi ? e.target.value : x));
                        updateTheory({ formulas: next });
                      }}
                      placeholder="$$...$$"
                      className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => updateTheory({ formulas: (docData.formulas || []).filter((_, i) => i !== fi) })}
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              {/* 2B. Methods */}
              <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wide text-sky-700 dark:text-sky-300 flex items-center gap-1.5">
                    <ListChecks className="w-4 h-4" /> Phần 2B: Phương pháp giải theo bước
                  </span>
                  <button
                    type="button"
                    disabled={aiBusy === 'methods'}
                    onClick={() => callGeminiTheory('methods')}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-amber-100 hover:bg-amber-200 text-amber-900 disabled:opacity-50"
                  >
                    <Sparkles className="w-3 h-3" /> AI Thuật toán
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={docData.methods || ''}
                  onChange={(e) => updateTheory({ methods: e.target.value })}
                  placeholder="**Bước 1:** Tìm tập xác định...&#10;**Bước 2:** Tính đạo hàm..."
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs"
                />
              </div>

              {/* 2C. Traps */}
              <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wide text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" /> Phần 2C: Bẫy sai lầm & Lưu ý phòng thi
                  </span>
                  <button
                    type="button"
                    disabled={aiBusy === 'traps'}
                    onClick={() => callGeminiTheory('traps')}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-amber-100 hover:bg-amber-200 text-amber-900 disabled:opacity-50"
                  >
                    <Sparkles className="w-3 h-3" /> AI Bẫy thi
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={docData.traps || ''}
                  onChange={(e) => updateTheory({ traps: e.target.value })}
                  placeholder="Các lỗi sai kinh điển học sinh hay mắc phải..."
                  className="w-full p-2.5 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50/40 dark:bg-rose-950/20 font-mono text-xs"
                />
              </div>
            </div>

            {/* PART 3: REAL-WORLD APPLICATIONS */}
            <div className="tbs-glass rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-black uppercase tracking-wide text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                  <Globe2 className="w-4 h-4" /> Phần 3: Bài toán Áp dụng thực tế & STEM ({(docData.applications || []).length})
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    disabled={aiBusy === 'applications'}
                    onClick={() => callGeminiTheory('applications')}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-amber-100 hover:bg-amber-200 text-amber-900 disabled:opacity-50"
                  >
                    <Sparkles className="w-3 h-3" /> AI Thực tế
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateTheory({
                        applications: [
                          ...(docData.applications || []),
                          {
                            title: `Bài toán thực tế ${(docData.applications || []).length + 1}`,
                            problem: 'Nội dung bài toán ứng dụng đời sống / kinh tế / kỹ thuật...',
                            solution: '**Lời giải:**\n1. Mô hình hóa...\n2. Kết luận.',
                          },
                        ],
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-600 text-white hover:bg-emerald-700"
                  >
                    <Plus className="w-3 h-3" /> Thêm bài
                  </button>
                </div>
              </div>
              {(docData.applications || []).map((app, ai) => (
                <div key={ai} className="p-3 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/40 dark:bg-emerald-950/20 space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      value={app.title}
                      onChange={(e) => {
                        const next = (docData.applications || []).map((x, i) => (i === ai ? { ...x, title: e.target.value } : x));
                        updateTheory({ applications: next });
                      }}
                      className="flex-1 px-2.5 py-1 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-950 text-xs font-bold"
                    />
                    <button
                      type="button"
                      onClick={() => updateTheory({ applications: (docData.applications || []).filter((_, i) => i !== ai) })}
                      className="p-1 rounded text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={app.problem}
                    onChange={(e) => {
                      const next = (docData.applications || []).map((x, i) => (i === ai ? { ...x, problem: e.target.value } : x));
                      updateTheory({ applications: next });
                    }}
                    placeholder="Đề bài toán thực tế..."
                    className="w-full p-2 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-950 font-mono text-xs"
                  />
                  <textarea
                    rows={2}
                    value={app.solution}
                    onChange={(e) => {
                      const next = (docData.applications || []).map((x, i) => (i === ai ? { ...x, solution: e.target.value } : x));
                      updateTheory({ applications: next });
                    }}
                    placeholder="Lời giải chi tiết..."
                    className="w-full p-2 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-950 font-mono text-xs"
                  />
                </div>
              ))}
            </div>

            {/* PART 4: DIFFERENTIATED PRACTICE EXERCISES */}
            <div className="tbs-glass rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-black uppercase tracking-wide text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                  <GraduationCap className="w-4 h-4" /> Phần 4: Bài tập Tự luyện phân hóa ({(docData.practice || []).length})
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    disabled={aiBusy === 'practice'}
                    onClick={() => callGeminiTheory('practice')}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-amber-100 hover:bg-amber-200 text-amber-900 disabled:opacity-50"
                  >
                    <Sparkles className="w-3 h-3" /> AI Tự luyện
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateTheory({
                        practice: [
                          ...(docData.practice || []),
                          { id: Date.now(), level: 'Vận dụng', question: 'Đề bài tập tự luyện...', answer: '$...$', hint: 'Gợi ý hướng giải...' },
                        ],
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-600 text-white hover:bg-amber-700"
                  >
                    <Plus className="w-3 h-3" /> Thêm bài
                  </button>
                </div>
              </div>
              {(docData.practice || []).map((pr, pi) => (
                <div key={pr.id ?? pi} className="p-3 rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50/40 dark:bg-amber-950/20 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black text-amber-900 dark:text-amber-200">Bài {pi + 1}</span>
                      <select
                        value={pr.level || 'Vận dụng'}
                        onChange={(e) => {
                          const next = (docData.practice || []).map((x, i) => (i === pi ? { ...x, level: e.target.value } : x));
                          updateTheory({ practice: next });
                        }}
                        className="px-2 py-0.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 text-[11px] font-bold"
                      >
                        {PRACTICE_LEVELS.map((lv) => (
                          <option key={lv} value={lv}>{lv}</option>
                        ))}
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={() => updateTheory({ practice: (docData.practice || []).filter((_, i) => i !== pi) })}
                      className="p-1 rounded text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={pr.question}
                    onChange={(e) => {
                      const next = (docData.practice || []).map((x, i) => (i === pi ? { ...x, question: e.target.value } : x));
                      updateTheory({ practice: next });
                    }}
                    placeholder="Nội dung câu hỏi tự luyện..."
                    className="w-full p-2 rounded-lg border border-amber-200 dark:border-amber-800 bg-white dark:bg-slate-950 font-mono text-xs"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      value={pr.answer || ''}
                      onChange={(e) => {
                        const next = (docData.practice || []).map((x, i) => (i === pi ? { ...x, answer: e.target.value } : x));
                        updateTheory({ practice: next });
                      }}
                      placeholder="Đáp số ngắn (VD: $m < 3$)"
                      className="px-2.5 py-1.5 rounded-lg border border-amber-200 dark:border-amber-800 bg-white dark:bg-slate-950 font-mono text-xs"
                    />
                    <input
                      value={pr.hint || ''}
                      onChange={(e) => {
                        const next = (docData.practice || []).map((x, i) => (i === pi ? { ...x, hint: e.target.value } : x));
                        updateTheory({ practice: next });
                      }}
                      placeholder="Gợi ý phương pháp giải..."
                      className="px-2.5 py-1.5 rounded-lg border border-amber-200 dark:border-amber-800 bg-white dark:bg-slate-950 font-mono text-xs"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* RIGHT: LIVE STYLED HANDBOOK PREVIEW (STICKY) */}
          <div className="xl:col-span-6 xl:sticky xl:top-20 space-y-3">
            {/* Live Style Customizer Bar */}
            <div className="tbs-glass rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-extrabold text-slate-500 mr-1">Màu thẻ:</span>
                {(Object.keys(THEME_PALETTES) as Array<NonNullable<TheoryStyleConfig['theme']>>).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => updateStyle({ theme: k })}
                    className={`w-5 h-5 rounded-full transition ${
                      (docData.style?.theme || 'teal') === k ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white scale-110' : 'opacity-70 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: THEME_PALETTES[k].dot }}
                    title={THEME_PALETTES[k].label}
                  />
                ))}
              </div>

              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden bg-white dark:bg-slate-900">
                  {(['sm', 'base', 'lg', 'xl'] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => updateStyle({ fontSize: sz })}
                      className={`px-2 py-1 text-[11px] font-extrabold uppercase ${
                        (docData.style?.fontSize || 'base') === sz ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {sz === 'sm' ? 'A-' : sz === 'base' ? 'A' : sz === 'lg' ? 'A+' : 'XL'}
                    </button>
                  ))}
                </div>
                <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden bg-white dark:bg-slate-900">
                  {(
                    [
                      ['left', AlignLeft],
                      ['justify', AlignJustify],
                      ['center', AlignCenter],
                    ] as Array<[NonNullable<TheoryStyleConfig['align']>, React.ElementType]>
                  ).map(([al, Icon]) => (
                    <button
                      key={al}
                      type="button"
                      onClick={() => updateStyle({ align: al })}
                      className={`p-1.5 ${(docData.style?.align || 'left') === al ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300'}`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Live Rendered Textbook Handbook */}
            <div
              id="tbs-theory-live-preview"
              className={`rounded-3xl border-2 ${themeStyle.border} bg-white dark:bg-slate-950 shadow-xl overflow-hidden max-h-[78vh] overflow-y-auto`}
            >
              {/* Gradient Banner */}
              <div className={`bg-gradient-to-r ${themeStyle.headerBg} p-5 text-white space-y-2`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur text-[11px] font-extrabold uppercase tracking-wide">
                    Sổ Tay Lý Thuyết • Toán {docData.grade}
                  </span>
                  {docData.lessonCode && (
                    <span className="font-mono text-xs font-bold bg-black/20 px-2.5 py-0.5 rounded-full">
                      {docData.lessonCode}
                    </span>
                  )}
                </div>
                <h3 className="text-lg sm:text-xl font-black leading-snug">
                  {docData.topic || 'Chưa đặt tên chuyên đề lý thuyết...'}
                </h3>
                {docData.summary && (
                  <div className={`${previewFontCls} ${previewAlignCls} text-white/95 bg-white/10 rounded-2xl p-3.5 backdrop-blur-xs`}>
                    <MathContent content={docData.summary} />
                  </div>
                )}
              </div>

              <div className={`p-5 space-y-5 ${previewFontCls} ${previewAlignCls}`}>
                {/* Sections */}
                {docData.sections.length > 0 && (
                  <div className="space-y-3">
                    <div className={`text-xs font-black uppercase tracking-wider flex items-center gap-1.5 ${themeStyle.accent}`}>
                      <BookMarked className="w-4 h-4" /> Phần 1: Kiến thức trọng tâm & Ví dụ minh họa ({docData.sections.length} mục)
                    </div>
                    {docData.sections.map((sec, idx) => (
                      <div key={sec.id ?? idx} className={`rounded-2xl border ${themeStyle.border} p-4 space-y-3 bg-slate-50/50 dark:bg-slate-900/50`}>
                        <div className="font-black text-slate-900 dark:text-white flex items-center gap-2">
                          <span className={`w-6 h-6 rounded-lg ${themeStyle.badge} text-xs font-black flex items-center justify-center shrink-0`}>
                            {idx + 1}
                          </span>
                          <span>{sec.title}</span>
                        </div>
                        <div className="text-slate-800 dark:text-slate-200 leading-relaxed">
                          <MathContent content={sec.content} />
                        </div>
                        {sec.example && (sec.example.question || sec.example.problem || sec.example.solution) && (
                          <div className="rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/60 dark:bg-indigo-950/35 p-3.5 space-y-2">
                            <div className="text-xs font-black text-indigo-800 dark:text-indigo-200 flex items-center gap-1.5">
                              <Lightbulb className="w-4 h-4 text-amber-500" /> Ví dụ minh họa áp dụng ngay
                            </div>
                            <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-indigo-100 dark:border-indigo-900">
                              <MathContent content={sec.example.question ?? sec.example.problem} />
                            </div>
                            {sec.example.solution && (
                              <div className="p-2.5 rounded-lg bg-indigo-100/50 dark:bg-indigo-900/40 text-indigo-950 dark:text-indigo-100">
                                <MathContent content={sec.example.solution} />
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Formulas */}
                {docData.formulas && docData.formulas.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="text-xs font-black uppercase tracking-wider text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                      <Zap className="w-4 h-4 text-amber-500" /> Bảng công thức bỏ túi ({docData.formulas.length})
                    </div>
                    <div className="space-y-2">
                      {docData.formulas.map((f, i) => (
                        <div
                          key={i}
                          className="p-3.5 rounded-2xl border-2 border-amber-200/80 dark:border-amber-800/70 bg-gradient-to-r from-amber-50/80 to-yellow-50/60 dark:from-amber-950/30 dark:to-yellow-950/20 text-center overflow-x-auto"
                        >
                          <MathContent content={f} />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Methods */}
                {docData.methods && (
                  <div className="rounded-2xl border border-sky-200 dark:border-sky-800 bg-sky-50/50 dark:bg-sky-950/25 p-4 space-y-2">
                    <div className="text-xs font-black uppercase tracking-wider text-sky-800 dark:text-sky-300 flex items-center gap-1.5">
                      <ListChecks className="w-4 h-4" /> Thuật toán & Phương pháp giải theo bước
                    </div>
                    <MathContent content={docData.methods} />
                  </div>
                )}

                {/* Traps */}
                {docData.traps && (
                  <div className="rounded-2xl border-2 border-rose-200 dark:border-rose-900 bg-rose-50/75 dark:bg-rose-950/30 p-4 space-y-2">
                    <div className="text-xs font-black uppercase tracking-wider text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4" /> Bẫy sai lầm & Lưu ý phòng thi
                    </div>
                    <div className="text-rose-950 dark:text-rose-100">
                      <MathContent content={docData.traps} />
                    </div>
                  </div>
                )}

                {/* Real-world Applications */}
                {docData.applications && docData.applications.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="text-xs font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                      <Globe2 className="w-4 h-4" /> Phần 3: Áp dụng thực tế & STEM ({docData.applications.length})
                    </div>
                    {docData.applications.map((app, i) => (
                      <div key={i} className="rounded-2xl border border-emerald-200 dark:border-emerald-800 p-4 space-y-2.5 bg-emerald-50/35 dark:bg-emerald-950/20">
                        <div className="flex items-center justify-between gap-2">
                          <strong className="text-emerald-900 dark:text-emerald-200">
                            <MathContent content={app.title} inline />
                          </strong>
                          <button
                            type="button"
                            onClick={() => setRevealedApps((p) => ({ ...p, [i]: !p[i] }))}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-600 text-white hover:bg-emerald-700 shrink-0"
                          >
                            {revealedApps[i] ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                            {revealedApps[i] ? 'Ẩn lời giải' : 'Xem lời giải'}
                          </button>
                        </div>
                        <MathContent content={app.problem} />
                        {revealedApps[i] && (
                          <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800">
                            <MathContent content={app.solution} />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Practice Exercises */}
                {docData.practice && docData.practice.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="text-xs font-black uppercase tracking-wider text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                      <GraduationCap className="w-4 h-4" /> Phần 4: Bài tập Tự luyện phân hóa ({docData.practice.length})
                    </div>
                    {docData.practice.map((pr, i) => (
                      <div key={pr.id ?? i} className="rounded-2xl border border-amber-200 dark:border-amber-800 p-4 space-y-2 bg-amber-50/35 dark:bg-amber-950/20">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <strong className="text-amber-950 dark:text-amber-200">Bài {i + 1}</strong>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-200/80 text-amber-950 dark:bg-amber-900 dark:text-amber-100">
                              {pr.level || 'Vận dụng'}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setRevealedPractice((p) => ({ ...p, [i]: !p[i] }))}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-600 text-white hover:bg-amber-700 shrink-0"
                          >
                            <Lightbulb className="w-3 h-3" /> {revealedPractice[i] ? 'Ẩn gợi ý' : 'Đáp số & Gợi ý'}
                          </button>
                        </div>
                        <MathContent content={pr.question} />
                        {revealedPractice[i] && (
                          <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800 space-y-1.5">
                            {pr.answer && (
                              <div className="font-extrabold text-emerald-700 dark:text-emerald-300">
                                🎯 Đáp số: <MathContent content={pr.answer} inline />
                              </div>
                            )}
                            {pr.hint && <MathContent content={pr.hint} />}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {!docData.summary && docData.sections.length === 0 && (!docData.formulas || docData.formulas.length === 0) && (
                  <div className="py-14 text-center space-y-3 text-slate-400">
                    <BookOpen className="w-10 h-10 mx-auto opacity-40" />
                    <div className="text-sm font-bold text-slate-500">Sổ tay lý thuyết đang trống</div>
                    <p className="text-xs max-w-sm mx-auto">
                      Thầy/Cô có thể bấm <strong>Chọn bài GDPT 2018</strong>, <strong>Nạp mẫu chuẩn</strong>, hoặc sang tab{' '}
                      <strong>Trợ Lý AI Soạn Bài</strong> để tạo trọn bộ bài giảng 4 phần trong 10 giây!
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 2: MICRO-LEARNING SLIDE EDITOR & INTERACTIVE SLIDESHOW        */}
      {/* ===================================================================== */}
      {subTab === 'slides' && (
        <div className="tbs-glass rounded-3xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-black text-base flex items-center gap-2">
                <Presentation className="w-5 h-5 text-violet-600" /> Trình Soạn & Chiếu Slide Bài Giảng Micro-Learning
              </h3>
              <p className="text-xs text-slate-500">Hỗ trợ hé lộ từng bước lập luận (`Space`), ghi chú giáo viên và viết Bảng Trắng trực tiếp</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSyncSlides}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold bg-violet-100 text-violet-800 hover:bg-violet-200 dark:bg-violet-950 dark:text-violet-200"
              >
                <Zap className="w-3.5 h-3.5" /> Tự động tạo Slide từ Sổ Tay
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = [
                    ...slides,
                    {
                      id: Date.now(),
                      title: `Slide ${slides.length + 1}: Nội dung giảng bài`,
                      content: 'Nội dung trọng tâm với công thức $...$',
                      note: 'Ghi chú sư phạm cho giáo viên...',
                      steps: ['Bước 1: Đặt vấn đề', 'Bước 2: Phân tích lời giải'],
                    },
                  ];
                  updateTheory({ slides: next });
                  setSlideIdx(next.length - 1);
                }}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <Plus className="w-3.5 h-3.5" /> Thêm Slide
              </button>
              <button
                type="button"
                disabled={slides.length === 0}
                onClick={() => {
                  setSlideStepCount(0);
                  setSlideShowOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black tbs-btn-primary disabled:opacity-40"
              >
                <Play className="w-3.5 h-3.5" /> Trình chiếu Toàn màn hình
              </button>
            </div>
          </div>

          {slides.length === 0 ? (
            <div className="p-12 text-center rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 space-y-3">
              <Presentation className="w-10 h-10 mx-auto text-slate-400" />
              <div className="text-sm font-bold text-slate-500">Chưa có Slide bài giảng nào</div>
              <button
                type="button"
                onClick={handleSyncSlides}
                className="px-4 py-2 rounded-xl text-xs font-extrabold tbs-btn-primary"
              >
                ⚡ Tự động đồng bộ Slide từ Sổ Tay Lý Thuyết
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Slide Deck Sidebar */}
              <div className="lg:col-span-3 space-y-2 max-h-[62vh] overflow-y-auto pr-1">
                {slides.map((sl, idx) => (
                  <button
                    key={sl.id ?? idx}
                    type="button"
                    onClick={() => {
                      setSlideIdx(idx);
                      setSlideStepCount(0);
                    }}
                    className={`w-full text-left p-3 rounded-2xl border-2 transition ${
                      idx === slideIdx
                        ? 'border-violet-600 bg-violet-50/80 dark:bg-violet-950/50 shadow-sm'
                        : 'border-slate-200 dark:border-slate-800 hover:border-violet-300'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-black text-violet-600 mb-1">
                      <span>SLIDE {idx + 1}</span>
                      <span>{(sl.steps || []).length} bước</span>
                    </div>
                    <div className="text-xs font-bold line-clamp-2 text-slate-800 dark:text-slate-100">{sl.title}</div>
                  </button>
                ))}
              </div>

              {/* Active Slide Editor + Preview */}
              {activeSlide && (
                <div className="lg:col-span-9 grid grid-cols-1 xl:grid-cols-2 gap-4">
                  <div className="space-y-3 text-xs p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/60">
                    <div className="flex items-center justify-between">
                      <span className="font-black text-violet-700 dark:text-violet-300 uppercase">Chỉnh sửa Slide {slideIdx + 1}</span>
                      <button
                        type="button"
                        onClick={() => {
                          const next = slides.filter((_, i) => i !== slideIdx);
                          updateTheory({ slides: next });
                          setSlideIdx(Math.max(0, slideIdx - 1));
                        }}
                        className="inline-flex items-center gap-1 text-rose-600 font-bold hover:underline"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Xóa slide
                      </button>
                    </div>
                    <input
                      value={activeSlide.title}
                      onChange={(e) => {
                        const next = slides.map((s, i) => (i === slideIdx ? { ...s, title: e.target.value } : s));
                        updateTheory({ slides: next });
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold"
                    />
                    <textarea
                      rows={6}
                      value={activeSlide.content}
                      onChange={(e) => {
                        const next = slides.map((s, i) => (i === slideIdx ? { ...s, content: e.target.value } : s));
                        updateTheory({ slides: next });
                      }}
                      placeholder="Nội dung chiếu lên bảng (Markdown + LaTeX)..."
                      className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                    />
                    <div>
                      <label className="font-bold block mb-1">Các bước hé lộ từng dòng (mỗi dòng 1 bước):</label>
                      <textarea
                        rows={4}
                        value={(activeSlide.steps || []).join('\n')}
                        onChange={(e) => {
                          const steps = e.target.value.split('\n');
                          const next = slides.map((s, i) => (i === slideIdx ? { ...s, steps } : s));
                          updateTheory({ slides: next });
                        }}
                        className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                      />
                    </div>
                    <div>
                      <label className="font-bold block mb-1">Ghi chú giáo viên (chỉ GV thấy khi bật):</label>
                      <input
                        value={activeSlide.note || ''}
                        onChange={(e) => {
                          const next = slides.map((s, i) => (i === slideIdx ? { ...s, note: e.target.value } : s));
                          updateTheory({ slides: next });
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                    </div>
                  </div>

                  {/* Mini Slide Stage Preview */}
                  <div className="rounded-2xl border-2 border-violet-200 dark:border-violet-800 bg-gradient-to-br from-white via-violet-50/30 to-indigo-50/40 dark:from-slate-950 dark:to-indigo-950/40 p-5 flex flex-col justify-between space-y-4 shadow-md">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="px-2.5 py-0.5 rounded-full bg-violet-600 text-white text-[11px] font-black">
                          SLIDE {slideIdx + 1} / {slides.length}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setSlideStepCount(0);
                            setSlideShowOpen(true);
                          }}
                          className="text-xs font-extrabold text-violet-700 hover:underline"
                        >
                          Phóng to trình chiếu →
                        </button>
                      </div>
                      <h4 className="text-lg font-black text-slate-900 dark:text-white">{activeSlide.title}</h4>
                      <div className="text-sm text-slate-800 dark:text-slate-200">
                        <MathContent content={activeSlide.content} />
                      </div>
                      {(activeSlide.steps || []).filter((s) => s.trim()).length > 0 && (
                        <div className="space-y-1.5 pt-2 border-t border-violet-200/70 dark:border-violet-800">
                          <div className="text-[11px] font-extrabold uppercase text-violet-600">Các bước hé lộ trên lớp:</div>
                          {(activeSlide.steps || [])
                            .filter((s) => s.trim())
                            .map((st, si) => (
                              <div key={si} className="p-2.5 rounded-xl bg-white/90 dark:bg-slate-900 border border-violet-100 dark:border-violet-900 text-xs flex items-start gap-2">
                                <span className="w-5 h-5 rounded-full bg-violet-100 text-violet-700 font-black flex items-center justify-center shrink-0">
                                  {si + 1}
                                </span>
                                <MathContent content={st} inline />
                              </div>
                            ))}
                        </div>
                      )}
                    </div>
                    {activeSlide.note && (
                      <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-900 dark:text-amber-200">
                        <strong>📝 Ghi chú GV:</strong> {activeSlide.note}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 3: AI ASSISTANT (GEMINI 1-CLICK + FREE PROMPT + SMART PARSER) */}
      {/* ===================================================================== */}
      {subTab === 'ai' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Topic + Direct Gemini API */}
          <div className="lg:col-span-5 tbs-glass rounded-3xl p-5 space-y-4">
            <h3 className="font-black text-base flex items-center gap-2 text-violet-700 dark:text-violet-300">
              <Wand2 className="w-5 h-5" /> Trợ Lý AI Soạn Sổ Tay & Slide 4 Phần
            </h3>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="font-bold block mb-1">Khối lớp</label>
                  <select
                    value={aiGrade}
                    onChange={(e) => setAiGrade(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
                  >
                    {['12', '11', '10', '9', '8', '7', '6'].map((g) => (
                      <option key={g} value={g}>Toán {g}</option>
                    ))}
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="font-bold block mb-1">Hoặc chọn bài chuẩn GDPT 2018</label>
                  <button
                    type="button"
                    onClick={() => {
                      setLessonGrade(aiGrade);
                      setLessonModalOpen(true);
                    }}
                    className="w-full py-2 px-3 rounded-xl font-bold bg-teal-50 text-teal-800 border border-teal-200 hover:bg-teal-100 text-left truncate"
                  >
                    📚 Mở cây chương trình Toán {aiGrade}...
                  </button>
                </div>
              </div>

              <div>
                <label className="font-bold block mb-1">Chủ đề / Tên bài học</label>
                <input
                  value={aiTopic}
                  onChange={(e) => setAiTopic(e.target.value)}
                  placeholder="VD: Cực trị hàm số và bài toán tối ưu Toán 12..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
                />
              </div>

              <div>
                <label className="font-bold block mb-1">Yêu cầu sư phạm bổ sung (tuỳ chọn)</label>
                <textarea
                  rows={2}
                  value={aiExtra}
                  onChange={(e) => setAiExtra(e.target.value)}
                  placeholder="VD: Bổ sung bảng biến thiên tkztab, nhấn mạnh bẫy nghiệm kép và bài toán thực tế kinh tế..."
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>

              {/* Way 1: Direct Gemini API */}
              <div className="p-4 rounded-2xl bg-gradient-to-br from-violet-50 to-indigo-50 dark:from-violet-950/40 dark:to-indigo-950/30 border border-violet-200 dark:border-violet-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-black text-violet-900 dark:text-violet-200">⚡ Cách 1: Sinh 1-Click bằng Gemini API</span>
                  <a
                    href="https://aistudio.google.com/app/apikey"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] font-bold text-indigo-600 hover:underline"
                  >
                    Lấy Key miễn phí ↗
                  </a>
                </div>
                <input
                  type="password"
                  value={geminiKey}
                  onChange={(e) => setGeminiKey(e.target.value)}
                  placeholder="Dán Gemini API Key (lưu an toàn tại máy bạn)..."
                  className="w-full px-3 py-2 rounded-xl border border-violet-200 dark:border-violet-700 bg-white dark:bg-slate-900 font-mono"
                />
                <button
                  type="button"
                  disabled={aiBusy === 'full'}
                  onClick={() => callGeminiTheory()}
                  className="w-full py-2.5 rounded-xl font-black text-white bg-gradient-to-r from-violet-600 to-indigo-600 hover:brightness-110 shadow-md disabled:opacity-50"
                >
                  {aiBusy === 'full' ? '⏳ Gemini đang soạn 4 phần + Slide...' : '✨ AI Sinh Trọn Bộ 4 Phần & Slide Ngay'}
                </button>
              </div>
            </div>
          </div>

          {/* Right: Way 2 Free Prompt + Smart Repair Paste */}
          <div className="lg:col-span-7 tbs-glass rounded-3xl p-5 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-black text-sm text-slate-800 dark:text-white">
                📋 Cách 2: Dùng Gemini / ChatGPT / Claude Miễn Phí (Copy Prompt → Dán JSON)
              </h4>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(generatedFullPrompt);
                  setCopiedPrompt(true);
                  toast('📋 Đã copy Prompt chuẩn GDPT 2018! Hãy dán sang Gemini / ChatGPT.', 'success');
                  window.setTimeout(() => setCopiedPrompt(false), 2000);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-extrabold bg-teal-600 hover:bg-teal-700 text-white"
              >
                {copiedPrompt ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedPrompt ? 'Đã copy Prompt!' : 'Copy Prompt Chuẩn Sư Phạm'}
              </button>
            </div>

            <textarea
              readOnly
              rows={7}
              value={generatedFullPrompt}
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-[11px] text-slate-600 dark:text-slate-300"
            />

            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <label className="font-extrabold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <FileJson className="w-4 h-4 text-indigo-600" /> Dán nguyên văn câu trả lời JSON từ AI (tự sửa lỗi escape LaTeX):
              </label>
              <textarea
                rows={6}
                value={aiPasteRaw}
                onChange={(e) => setAiPasteRaw(e.target.value)}
                placeholder='Dán khối ```json { "theory": { ... }, "slides": [...] } ``` trả về từ AI vào đây...'
                className="w-full p-3 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-950 font-mono text-xs"
              />
              <button
                type="button"
                onClick={() => applyParsedTheoryPayload(aiPasteRaw)}
                className="w-full py-2.5 rounded-xl font-black tbs-btn-primary"
              >
                ⚡ Phân Tích & Nạp Trọn Bộ Vào Sổ Tay + Slide
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 4: CLOUD & OFFLINE THEORY ARCHIVES                            */}
      {/* ===================================================================== */}
      {subTab === 'archive' && (
        <div className="tbs-glass rounded-3xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-black text-base flex items-center gap-2">
                <FolderOpen className="w-5 h-5 text-teal-600" /> Kho Lý Thuyết & Bài Giảng Đã Lưu ({archives.length})
              </h3>
              <p className="text-xs text-slate-500">Đồng bộ hai chiều giữa Firestore `TheoryArchives` và bộ nhớ IndexedDB ngoại tuyến</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  value={archiveSearch}
                  onChange={(e) => setArchiveSearch(e.target.value)}
                  placeholder="Tìm tên bài, mã ID..."
                  className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 w-52"
                />
              </div>
              <select
                value={archiveGradeFilter}
                onChange={(e) => setArchiveGradeFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
              >
                <option value="ALL">Mọi khối</option>
                {['12', '11', '10', '9', '8', '7', '6'].map((g) => (
                  <option key={g} value={g}>Khối {g}</option>
                ))}
              </select>
              <button
                type="button"
                disabled={loadingArchives}
                onClick={refreshArchives}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl font-bold border border-slate-300 dark:border-slate-700"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingArchives ? 'animate-spin' : ''}`} /> Tải lại
              </button>
            </div>
          </div>

          {filteredArchives.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
              {loadingArchives
                ? 'Đang tải Kho Lý Thuyết từ Cloud...'
                : 'Chưa có bài giảng nào trong Kho. Hãy soạn bài rồi bấm "Lưu Kho Lý Thuyết"!'}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredArchives.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/85 dark:bg-slate-900/70 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="px-2 py-0.5 rounded-full font-extrabold bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-200">
                        Toán {item.grade}
                      </span>
                      <span className="text-slate-400 font-semibold">
                        {item.sections.length} mục • {(item.slides || []).length} slide
                      </span>
                    </div>
                    <h4 className="font-extrabold text-sm text-slate-900 dark:text-white line-clamp-2">{item.topic}</h4>
                    {item.summary && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{item.summary}</p>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => {
                        onChange(item);
                        setAiTopic(item.topic);
                        setSubTab('editor');
                        toast(`📂 Đã nạp "${item.topic}" vào Xưởng Lý Thuyết!`, 'success');
                      }}
                      className="flex-1 py-1.5 rounded-xl text-xs font-extrabold tbs-btn-primary"
                    >
                      Mở để sửa / chiếu
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!window.confirm(`Xóa bài giảng "${item.topic}" khỏi Kho Lý Thuyết?`)) return;
                        await TBSDAL.deleteTheory(item.id);
                        setArchives((prev) => prev.filter((x) => x.id !== item.id));
                        toast('Đã xóa bài giảng khỏi Kho.', 'info');
                      }}
                      className="p-1.5 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950"
                      title="Xóa bài giảng"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* PORTAL MODAL 1: GDPT 2018 CURRICULUM LESSON PICKER (GRADES 6–12)      */}
      {/* ===================================================================== */}
      {lessonModalOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setLessonModalOpen(false)}
          >
            <div
              className="bg-white dark:bg-slate-900 rounded-3xl max-w-2xl w-full p-5 sm:p-6 shadow-2xl border-2 border-teal-300 dark:border-teal-700 flex flex-col max-h-[86vh] space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-teal-100 dark:bg-teal-950 text-teal-700 dark:text-teal-300 flex items-center justify-center">
                    <BookMarked className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-black text-base">Chọn Bài Học Từ Chương Trình GDPT 2018 (6–12)</h3>
                    <p className="text-xs text-slate-500">Tự động gắn tiêu đề chuẩn & mã định danh tra cứu</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setLessonModalOpen(false)}
                  className="p-2 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-rose-100 hover:text-rose-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select
                  value={lessonGrade}
                  onChange={(e) => setLessonGrade(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-extrabold"
                >
                  {['12', '11', '10', '9', '8', '7', '6'].map((g) => (
                    <option key={g} value={g}>Toán Lớp {g}</option>
                  ))}
                </select>
                <div className="sm:col-span-2 relative">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    value={lessonSearch}
                    onChange={(e) => setLessonSearch(e.target.value)}
                    placeholder="Tìm theo tên chương, bài học (VD: cực trị, tích phân, Oxyz)..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                  />
                </div>
              </div>

              <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                {!lessonTreeData ? (
                  <div className="py-10 text-center text-xs text-slate-400">Không có cây bài học cho khối này.</div>
                ) : (
                  Object.entries(lessonTreeData.branches).map(([bKey, bData]) => (
                    <div key={bKey} className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-2.5">
                      <div className="text-xs font-black uppercase text-teal-800 dark:text-teal-300">
                        Phân môn: {bData.name}
                      </div>
                      {Object.entries(bData.chapters).map(([cKey, cData]) => {
                        const gCode = gradeToCode(lessonGrade);
                        const chCode = `[${gCode}${bKey}${cKey}]`;
                        const chTitle = `${chCode} Chương ${cKey}: ${cData.name}`;
                        const lessons = Object.entries(cData.lessons || {}).filter(([lKey, lData]) => {
                          if (!normalizedLessonQuery) return true;
                          return removeVietnameseTones(`${chTitle} Bài ${lKey} ${lData.name}`).includes(normalizedLessonQuery);
                        });
                        if (normalizedLessonQuery && lessons.length === 0 && !removeVietnameseTones(chTitle).includes(normalizedLessonQuery)) {
                          return null;
                        }
                        return (
                          <div key={cKey} className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                            <div className="flex items-center justify-between gap-2 pb-1 border-b border-slate-100 dark:border-slate-800">
                              <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100">{chTitle}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  updateTheory({ topic: chTitle, grade: lessonGrade, lessonCode: chCode });
                                  setAiGrade(lessonGrade);
                                  setAiTopic(chTitle);
                                  setLessonModalOpen(false);
                                  toast(`✅ Đã chọn: ${chTitle}`, 'success');
                                }}
                                className="px-2 py-0.5 rounded-lg bg-teal-50 hover:bg-teal-600 hover:text-white text-teal-700 text-[10px] font-bold border border-teal-200 shrink-0"
                              >
                                Chọn Chương
                              </button>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                              {lessons.map(([lKey, lData]) => {
                                const lsCode = `[${gCode}${bKey}${cKey}?${lKey}]`;
                                const lsTitle = `${lsCode} Bài ${lKey}: ${lData.name}`;
                                return (
                                  <button
                                    key={lKey}
                                    type="button"
                                    onClick={() => {
                                      updateTheory({ topic: lsTitle, grade: lessonGrade, lessonCode: lsCode });
                                      setAiGrade(lessonGrade);
                                      setAiTopic(lsTitle);
                                      setLessonModalOpen(false);
                                      toast(`✅ Đã chọn: ${lsTitle}`, 'success');
                                    }}
                                    className="text-left p-2 rounded-lg bg-slate-50 dark:bg-slate-950 hover:bg-teal-50 dark:hover:bg-teal-950/60 border border-slate-200 dark:border-slate-800 hover:border-teal-400 text-[11px] font-bold text-slate-800 dark:text-slate-200 transition"
                                  >
                                    {lsTitle}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* ===================================================================== */}
      {/* PORTAL MODAL 2: FULLSCREEN MICRO-LEARNING SLIDESHOW                   */}
      {/* ===================================================================== */}
      {slideShowOpen &&
        activeSlide &&
        createPortal(
          <div className="fixed inset-0 z-[9999] bg-slate-950/95 backdrop-blur-md text-white flex flex-col">
            {/* Top Presentation Bar */}
            <div className="px-5 py-3.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className={`px-3 py-1 rounded-full text-xs font-black bg-gradient-to-r ${themeStyle.headerBg}`}>
                  SLIDE {slideIdx + 1} / {slides.length}
                </span>
                <span className="text-sm font-bold text-slate-300 truncate max-w-md">{docData.topic}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowTeacherNote((v) => !v)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                    showTeacherNote ? 'bg-amber-500 text-slate-950 border-amber-400' : 'border-white/20 text-slate-200 hover:bg-white/10'
                  }`}
                >
                  📝 Ghi chú GV
                </button>
                <button
                  type="button"
                  onClick={() => setWhiteboardOverlayOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold tbs-btn-gold"
                >
                  <PenTool className="w-3.5 h-3.5" /> Bảng Trắng
                </button>
                <button
                  type="button"
                  onClick={() => setSlideShowOpen(false)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white"
                >
                  <X className="w-4 h-4" /> Thoát chiếu (Esc)
                </button>
              </div>
            </div>

            {/* Slide Main Stage */}
            <div className="flex-1 overflow-y-auto px-6 sm:px-12 py-8 flex flex-col items-center justify-center">
              <div className="max-w-4xl w-full rounded-3xl bg-white text-slate-900 p-7 sm:p-10 shadow-2xl space-y-6">
                <div className={`h-2 -mx-7 sm:-mx-10 -mt-7 sm:-mt-10 rounded-t-3xl bg-gradient-to-r ${themeStyle.headerBg}`} />
                <h2 className="text-2xl sm:text-3xl font-black text-slate-900 leading-tight">{activeSlide.title}</h2>
                <div className="text-base sm:text-lg leading-relaxed text-slate-800">
                  <MathContent content={activeSlide.content} />
                </div>

                {/* Step-by-step Reveal Section */}
                {(activeSlide.steps || []).filter((s) => s.trim()).length > 0 && (
                  <div className="space-y-2.5 pt-4 border-t border-slate-200">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black uppercase tracking-wider text-indigo-600">
                        Tiến trình phân tích ({Math.min(slideStepCount, (activeSlide.steps || []).filter((s) => s.trim()).length)} /{' '}
                        {(activeSlide.steps || []).filter((s) => s.trim()).length} bước)
                      </span>
                      <button
                        type="button"
                        onClick={() => setSlideStepCount((c) => c + 1)}
                        className="px-3 py-1 rounded-xl text-xs font-extrabold bg-indigo-600 hover:bg-indigo-700 text-white"
                      >
                        + Hé lộ bước tiếp (Space)
                      </button>
                    </div>
                    {(activeSlide.steps || [])
                      .filter((s) => s.trim())
                      .slice(0, slideStepCount)
                      .map((stepText, si) => (
                        <div
                          key={si}
                          className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-200 text-base font-semibold text-indigo-950 flex items-start gap-3"
                        >
                          <span className="w-7 h-7 rounded-xl bg-indigo-600 text-white font-black text-sm flex items-center justify-center shrink-0">
                            {si + 1}
                          </span>
                          <MathContent content={stepText} inline />
                        </div>
                      ))}
                  </div>
                )}

                {showTeacherNote && activeSlide.note && (
                  <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-300 text-sm text-amber-950">
                    <strong>📝 Ghi chú sư phạm:</strong> {activeSlide.note}
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Navigation */}
            <div className="px-6 py-4 border-t border-white/10 flex items-center justify-between">
              <button
                type="button"
                disabled={slideIdx === 0}
                onClick={() => {
                  setSlideIdx((i) => Math.max(0, i - 1));
                  setSlideStepCount(0);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold bg-white/10 hover:bg-white/20 disabled:opacity-30"
              >
                <ChevronLeft className="w-4 h-4" /> Slide trước
              </button>
              <div className="flex items-center gap-1.5">
                {slides.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => {
                      setSlideIdx(i);
                      setSlideStepCount(0);
                    }}
                    className={`w-8 h-2.5 rounded-full transition ${i === slideIdx ? 'bg-teal-400 w-12' : 'bg-white/25 hover:bg-white/40'}`}
                  />
                ))}
              </div>
              <button
                type="button"
                disabled={slideIdx >= slides.length - 1}
                onClick={() => {
                  setSlideIdx((i) => Math.min(slides.length - 1, i + 1));
                  setSlideStepCount(0);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold bg-teal-500 hover:bg-teal-400 text-slate-950 disabled:opacity-30"
              >
                Slide tiếp <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
