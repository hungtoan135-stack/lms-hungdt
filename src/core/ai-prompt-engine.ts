/**
 * =========================================================================
 * MODULE: AI PROMPT ENGINE & EXAM EXTRACTION CORE (EDUMATH TBS UNIFIED v4.0)
 * =========================================================================
 * Single Source of Truth upgraded from legacy V3 `js/ai-prompt-engine.js`
 * + `skills/tbs-exam-crafter/`:
 *   - 3 Prompt Modes:
 *       1) `extract`  : Deep Exam Extraction from PDF / Word / Image / OCR / LaTeX / Raw Text
 *       2) `formal`   : Official MOET CV 7991/BGDĐT (2025+ 3-Part Exam + Matrix + Spec)
 *       3) `practice` : Fast Practice / 15-Minute / KhoGame Deck Generation
 *   - Pedagogical Rules: Reason-First (double verification), Part I Distractor Traps,
 *     Part II 4-Tier Cognitive Ladder & Logical Independence, Part III 4-Box Numeric Format
 *   - Interactive Graphics Specs: 2D `plot`, 3D `solid`, Clean SVG `image`, `tkztab`, `tabular`, `array`
 *   - Anti-Hallucination File Guard (`KHONG_DOC_DUOC_FILE`)
 *   - Full Platform Instructions (`allinone`, `gemini`, `chatgpt`, `claude`) + 10 Sample Commands
 *   - AI JSON Quality Validator (`validateAiExamJson`)
 * =========================================================================
 */

export type AiPromptMode = 'formal' | 'extract' | 'practice';
export type AdherenceMode = 'strict' | 'base';
export type SkillPlatform = 'allinone' | 'gemini' | 'chatgpt' | 'claude';
export type SampleCommandGroup = 'extract' | 'generate' | 'visual' | 'audit';

export interface AiRoundSpec {
  part: 'round1' | 'round2' | 'round3';
  count: number;
  level: string;
}

export interface AttachedFileDescriptor {
  name: string;
  kind: 'text' | 'binary';
}

export interface BuildExamPromptParams {
  mode: AiPromptMode;
  grade: string;
  gradeCode?: string;
  topicRequirementLine: string;
  safeTopic: string;
  rounds: AiRoundSpec[];
  attachedFiles?: AttachedFileDescriptor[];
  adherence?: AdherenceMode;
  customRequest?: string;
  sourceText?: string;
  includeMatrixInExtract?: boolean;
  upgradeVisualsInExtract?: boolean;
}

export interface AiJsonValidationResult {
  isValid: boolean;
  isAiFileError: boolean;
  errorCode?: string;
  errorMessage?: string;
  missingFiles?: string[];
  counts: {
    r1: number;
    r2: number;
    r3: number;
    total: number;
    withVisuals: number;
    withHints: number;
    withExplanations: number;
  };
  issues: string[];
}

export interface SkillSampleCommand {
  id: string;
  group: SampleCommandGroup;
  tag: string;
  title: string;
  desc: string;
  color: string;
  prompt: string;
}

export interface KnowledgeFileSpec {
  id: string;
  label: string;
  fileName: string;
  href: string;
  accent: string;
  openInNewTab?: boolean;
}

// =========================================================================
// 1. REUSABLE PEDAGOGICAL & TECHNICAL RULES (UPGRADED FROM V3 CORE_RULES)
// =========================================================================

export const CORE_RULES = {
  REASON_FIRST: `1. NGUYÊN TẮC REASON-FIRST & TỰ KIỂM CHỨNG 2 LẦN:
   - Giải toán chi tiết từng bước trong trường "explanation" TRƯỚC khi chốt "answer" / "isTrue".
   - Tự kiểm chứng độc lập lần 2 (thế ngược nghiệm/kết quả vào điều kiện ban đầu; ưu tiên chạy Python nếu môi trường hỗ trợ Code Interpreter) để đảm bảo chính xác toán học 100%, không mâu thuẫn đề – đáp án.`,

  PART_I_MC: `2. NGUYÊN TẮC THIẾT KẾ PHẦN I — TRẮC NGHIỆM 4 LỰA CHỌN (round1):
   - Mỗi câu gồm đúng 4 phương án A, B, C, D trong "options": ["A. $...$", "B. $...$", "C. $...$", "D. $...$"].
   - Trường "answer" ghi khớp phương án đúng (VD: "A. $...$" hoặc "A").
   - 3 phương án nhiễu BẮT BUỘC dựa trên các bẫy sai lầm phổ biến của học sinh (nhầm dấu, thiếu điều kiện xác định, nhầm giá trị cực trị với điểm cực trị, quên nhân đạo hàm hàm hợp...). Tuyệt đối không bịa các con số vô nghĩa.`,

  PART_II_TF: `3. NGUYÊN TẮC BẬC THANG NHẬN THỨC 4 TẦNG CHO PHẦN II — ĐÚNG/SAI 4 Ý (round2):
   - Mỗi câu gồm 1 ngữ cảnh chung ("text") và đúng 4 mệnh đề "statements" (label: "a", "b", "c", "d") thiết kế theo chuỗi tư duy tăng dần:
     + Ý a) [Nhận biết]: Tập xác định, tính liên tục, đọc tọa độ/giá trị hoặc công thức nền tảng.
     + Ý b) [Thông hiểu]: Đạo hàm, bước biến đổi trung gian, điểm tới hạn, giới hạn hoặc nghiệm cơ bản.
     + Ý c) [Vận dụng]: Tính đơn điệu, cực trị, tiệm cận, bảng biến thiên, tương giao, góc/khoảng cách.
     + Ý d) [Vận dụng cao / Thực tế]: Tham số m, tối ưu hóa chi phí/thể tích/thời gian, GTLN/GTNN trên đoạn.
   - ĐỘC LẬP LOGIC: 4 ý phải độc lập về mặt kết luận để học sinh làm sai ý trước vẫn tư duy độc lập được các ý sau.
   - Thang điểm chuẩn GDPT 2018: 1 ý = 0.1đ, 2 ý = 0.25đ, 3 ý = 0.5đ, 4 ý = 1.0đ.`,

  PART_III_SA: `4. QUY CHUẨN QUỐC GIA CHO PHẦN III — TRẢ LỜI NGẮN (round3):
   - Đáp án ("answer") BẮT BUỘC là MỘT CON SỐ nguyên (VD: "5", "-12") hoặc số thập phân làm tròn (VD: "0.5", "3.74", "-1.25") chuẩn quy cách tô 4 ô trên phiếu trắc nghiệm quốc gia.
   - TUYỆT ĐỐI KHÔNG để phân số chưa chia (VD "3/4" phải đổi thành "0.75"), không chứa căn thức (\\\\sqrt), không chứa pi (\\\\pi) hay chữ cái trong "answer".
   - Nếu kết quả là số vô tỉ, đề bài BẮT BUỘC ghi rõ quy cách làm tròn (VD: "(Làm tròn kết quả đến hàng phần mười / phần trăm)").`,

  LATEX_AND_VISUALS: `5. CÔNG THỨC LATEX, BẢNG & ĐỒ HỌA TƯƠNG TÁC (CRITICAL):
   - Mọi công thức, biến số, ký hiệu toán học BẮT BUỘC bọc trong $...$ hoặc $$...$$.
   - ESCAPE JSON: Trong chuỗi JSON PHẢI nhân đôi dấu gạch chéo ngược (\\\\frac, \\\\sqrt, \\\\vec, \\\\alpha, \\\\neq, \\\\le, \\\\ge, \\\\int, \\\\infty, \\\\mathbb{R}, \\\\begin{tkztab}). Xuống dòng dùng \\n, TUYỆT ĐỐI KHÔNG ấn Enter vật lý bên trong chuỗi JSON.
   - BẢNG BIẾN THIÊN (BBT) & BẢNG XÉT DẤU: Dùng \\\\begin{tkztab}\\\\tkzTabInit[lgt=1.2,espcl=2,deltacl=0.6]{$x$/0.7,$y'$/0.7,$y$/2.2}{...}\\\\tkzTabLine{...}\\\\tkzTabVar{...}\\\\end{tkztab} (đặt NGOÀI $...$, cách đoạn văn bởi dòng trống \\n\\n) HOẶC LaTeX array có viền khung khép kín chuẩn SGK: $$\\\\begin{array}{|c|ccccccc|} \\\\hline ... \\\\hline \\\\end{array}$$. Điểm không xác định / TCĐ dùng "d" (trong tkztab) hoặc "||" (trong array).
   - BẢNG SỐ LIỆU / THỐNG KÊ GHÉP NHÓM: Dùng \\\\begin{tabular}{|l|c|c|c|}\\hline ... \\\\ \\hline \\\\end{tabular} (ngoài $...$, cách bằng \\n\\n) hoặc LaTeX array đóng khung đầy đủ. Tuyệt đối không kẻ bảng bằng khoảng trắng.
   - ĐỒ THỊ 2D TƯƠNG TÁC ("plot"): JSON thuần khai báo {xmin, xmax, ymin, ymax, ux, uy, slider, trace, fns, lines, pts, fills, bands, labs, ticks, steps, readout} (biểu thức JS thuần như "x*x*x-3*x", biến trượt "v", màu "B"|"R"|"G"|"O"|"P"|"X"|"ink").
   - HÌNH KHÔNG GIAN 3D KÉO-XOAY ("solid"): JSON thuần khai báo {P, faces, oblique, fills, segs, pts, labs, steps, readout} (khai báo đúng vòng đỉnh faces để engine tự ẩn cạnh khuất thành nét đứt).
   - HÌNH SVG BÀI TOÁN THỰC TẾ ("image"): Chuỗi <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 260">...</svg> sạch (<40KB, >=3 phần tử hình học, CẤM <script>, on*=, <foreignObject>, javascript:, link ngoài trừ xmlns). TUYỆT ĐỐI KHÔNG ghi giá trị đáp án cần tìm lên hình minh họa và KHÔNG viết "Cho hình vẽ bên" mà thiếu hình/dữ kiện.
   - GỢI Ý THEO BẬC ("hints"): Khuyến khích mảng 1–3 gợi ý ngắn giúp học sinh tư duy từng bước mà không làm lộ đáp số.`,
};

// =========================================================================
// 2. ANTI-HALLUCINATION FILE GUARD BLOCK (PORTED & ENHANCED FROM V3)
// =========================================================================

function buildFileGuardSection(
  attachedFiles: AttachedFileDescriptor[] = [],
  adherence: AdherenceMode = 'strict',
  grade = '12',
  customRequest = '',
  hasSourceText = false
): string {
  const sections: string[] = [];

  if (attachedFiles.length > 0 || hasSourceText) {
    const adherenceText =
      adherence === 'strict'
        ? 'BÁM SÁT 100% TÀI LIỆU — BẮT BUỘC chỉ sử dụng dữ liệu, câu hỏi, số liệu, khái niệm và ngữ cảnh có trong tài liệu/văn bản nguồn được cung cấp; tuyệt đối không tự bịa đề hoặc đưa kiến thức ngoài tài liệu.'
        : `LẤY TÀI LIỆU LÀM NỀN — Sử dụng tài liệu/văn bản nguồn làm nền tảng định hướng về chủ đề, dạng thức và mức độ; cho phép đổi số liệu, phát triển câu tương đương và bổ sung bài toán thực tế chuẩn Toán Lớp ${grade}.`;
    sections.push(`- MỨC ĐỘ BÁM SÁT NGUỒN TÀI LIỆU: ${adherenceText}`);
  }

  if (customRequest.trim()) {
    sections.push(`- YÊU CẦU RIÊNG CỦA GIÁO VIÊN (BẮT BUỘC THỰC HIỆN): ${customRequest.trim()}`);
  }

  if (attachedFiles.length > 0) {
    const fileLines = attachedFiles
      .map((f, idx) => {
        const desc =
          f.kind === 'text'
            ? 'Đã nạp nội dung văn bản vào phần NỘI DUNG TÀI LIỆU NGUỒN ở cuối Prompt'
            : 'File đính kèm trực tiếp (PDF / Word / PowerPoint / Excel / Ảnh chụp)';
        return `  ${idx + 1}. "${f.name}" (${desc})`;
      })
      .join('\n');
    const allFileNames = attachedFiles.map((f) => `"${f.name}"`).join(', ');

    sections.push(
      `DANH SÁCH FILE TÀI LIỆU NGUỒN CẦN ĐỌC (${attachedFiles.length} FILE):
${fileLines}

QUY TẮC KIỂM TRA & ĐỌC FILE BẮT BUỘC TRƯỚC KHI XỬ LÝ:
- Bạn BẮT BUỘC phải đọc hết toàn bộ nội dung (kể cả trang cuối chứa bảng đáp án và lời giải) của từng file có tên ở trên (${allFileNames}) trước khi bóc tách/biên soạn.
- TUYỆT ĐỐI KHÔNG ĐƯỢC TỰ BỊA NỘI DUNG dựa theo tên file nếu thiếu file đính kèm hoặc không đọc được nội dung bên trong file.
- NẾU KHÔNG ĐỌC ĐƯỢC BẤT KỲ FILE NÀO TRONG DANH SÁCH TRÊN, bạn PHẢI DỪNG NGAY và CHỈ TRẢ VỀ DUY NHẤT 1 KHỐI JSON BÁO LỖI:
\`\`\`json
{"error":"KHONG_DOC_DUOC_FILE","missingFiles":["tên_file_không_đọc_được"],"message":"Không đọc được file ... Vui lòng đính kèm đầy đủ file rồi gửi lại."}
\`\`\``
    );
  }

  return sections.length > 0 ? `\nNGUỒN TÀI LIỆU BỔ SUNG & YÊU CẦU RIÊNG:\n${sections.join('\n')}\n` : '';
}

// =========================================================================
// 3. MAIN EXAM & EXTRACTION PROMPT BUILDER (3 MODES: extract | formal | practice)
// =========================================================================

const PART_LABEL_MAP: Record<AiRoundSpec['part'], string> = {
  round1: 'Trắc nghiệm 4 lựa chọn (Phần I - round1)',
  round2: 'Trắc nghiệm Đúng/Sai 4 ý a,b,c,d (Phần II - round2)',
  round3: 'Trắc nghiệm Trả lời ngắn (Phần III - round3)',
};

export function buildExamPrompt(params: BuildExamPromptParams): string {
  const {
    mode,
    grade = '12',
    gradeCode,
    topicRequirementLine,
    safeTopic = 'Chủ đề Toán học',
    rounds = [],
    attachedFiles = [],
    adherence = 'strict',
    customRequest = '',
    sourceText = '',
    includeMatrixInExtract = true,
    upgradeVisualsInExtract = true,
  } = params;

  const effGradeCode = gradeCode || (grade === '10' ? '0' : grade === '11' ? '1' : grade === '12' ? '2' : grade);
  const suppBlockStr = buildFileGuardSection(
    attachedFiles,
    adherence,
    grade,
    customRequest,
    Boolean(sourceText.trim())
  );

  const reqStr =
    rounds.length > 0
      ? rounds
          .map((r, i) => `- LỆNH ${i + 1} (${PART_LABEL_MAP[r.part]}): ${r.count} câu, mức độ ${r.level || 'Hỗn hợp'}`)
          .join('\n')
      : '- Trích xuất toàn bộ câu hỏi có trong tài liệu theo đúng 3 phần quy chuẩn.';

  const sourceBlock = sourceText.trim()
    ? `\n\n===================================================================\nNỘI DUNG TÀI LIỆU / VĂN BẢN ĐỀ THI NGUỒN (BẮT BUỘC BÁM SÁT 100%):\n"""\n${sourceText.trim()}\n"""`
    : '';

  // -----------------------------------------------------------------------
  // MODE A: CHẾ ĐỘ BÓC TÁCH ĐỀ THI CHUYÊN SÂU (EXTRACTION MODE)
  // -----------------------------------------------------------------------
  if (mode === 'extract') {
    const matrixInstruction = includeMatrixInExtract
      ? '- Tự động tổng hợp "matrixData" và "specData" phản ánh đúng phân bổ chủ đề, mức độ (NB/TH/VD/VDC) và số câu thực tế vừa bóc tách để xuất thẳng hồ sơ Công văn 7991.'
      : '- Có thể bỏ qua "matrixData"/"specData" nếu đề gốc không có thông tin phân bổ chủ đề.';

    const visualInstruction = upgradeVisualsInExtract
      ? `- NÂNG CẤP TRỰC QUAN TƯƠNG TÁC (BẮT BUỘC VỚI CÂU CÓ HÌNH/BẢNG):
     + Đồ thị hàm số, cực trị, tương giao, tích phân -> dựng cấu hình JSON "plot" (2D tương tác có slider/trace/steps).
     + Hình không gian (chóp, lăng trụ, hình hộp, Oxyz) -> dựng cấu hình JSON "solid" (3D kéo-xoay, khai báo đúng vòng đỉnh "faces" để tự ẩn nét khuất).
     + Bảng biến thiên / bảng xét dấu -> chuẩn hóa sang \\\\begin{tkztab}...\\\\end{tkztab} (hoặc $$\\\\begin{array}{|c|...}...\\\\end{array}$$ có viền đóng khung).
     + Bảng thống kê / mẫu số liệu ghép nhóm -> chuẩn hóa sang \\\\begin{tabular}{|l|c|...}...\\\\end{tabular} đặt ngoài $...$ kèm dòng trống \\n\\n.
     + Bài toán thực tế có hình vẽ -> sinh SVG vector sạch (<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 260">...</svg>) trong trường "image", KHÔNG ghi số đo đáp án cần tìm lên hình.`
      : '- Giữ nguyên hình ảnh/SVG gốc nếu có; chuyển BBT và bảng số liệu sang LaTeX \\\\begin{tkztab} / \\\\begin{tabular} / \\\\begin{array} sạch.';

    return `Bạn là Chuyên gia Khảo thí, Xử lý Ngôn ngữ Toán học (OCR/PDF/Word/LaTeX) & Kiến trúc Dữ liệu cho hệ thống EDUMATH TBS Unified v4.0 (meta.author = "Math - IT DTH").

NHIỆM VỤ CHẾ ĐỘ BÓC TÁCH ĐỀ THI (EXTRACTION MODE):
Tiếp nhận trọn vẹn tài liệu đính kèm (PDF, Word .docx, Ảnh chụp đề, mã LaTeX hoặc văn bản thô dán bên dưới) của đề Toán Lớp ${grade} (${topicRequirementLine}) và BÓC TÁCH CHÍNH XÁC 100% thành DUY NHẤT 1 KHỐI CODE JSON chuẩn EDUMATH TBS Unified v4.0.
${suppBlockStr}
===================================================================
QUY TẮC BÓC TÁCH & CHUẨN HÓA BẮT BUỘC (CRITICAL):
1. ĐỌC ĐỦ TOÀN BỘ TÀI LIỆU & KHÔNG BỎ SÓT / KHÔNG TỰ BỊA:
   - Đọc đủ từ Câu 1 đến câu cuối cùng, bao gồm cả bảng đáp án và hướng dẫn giải ở các trang cuối.
   - Giữ nguyên trung thực nội dung học thuật, số liệu, giả thiết của đề gốc (trừ khi yêu cầu riêng cho phép đổi số).
2. PHÂN LOẠI CHUẨN 3 PHẦN GDPT 2018:
   - Phần I ("round1"): Trắc nghiệm 4 lựa chọn A, B, C, D.
   - Phần II ("round2"): Trắc nghiệm Đúng/Sai 4 ý a), b), c), d).
   - Phần III ("round3"): Trắc nghiệm Trả lời ngắn (kết quả tính toán dạng số).
   - Nếu đề gốc là câu tự luận tính ra số hoặc thiếu tiêu đề PHẦN I/II/III, tự động phân loại theo hình thức (4 lựa chọn -> round1, 4 ý Đ/S -> round2, tính giá trị số -> round3).
3. TRUY VẾT BẢNG ĐÁP ÁN, GHÉP LỜI GIẢI & KIỂM CHỨNG TOÁN HỌC:
   - Nếu tài liệu có bảng đáp án ở cuối (VD: "1.A 2.C...", "Câu 1: a-Đ, b-S, c-Đ, d-S..."), PHẢI tự động truy vết và gán đúng "answer" / "isTrue" cho từng câu tương ứng.
   - Tách phần Hướng dẫn giải / Lời giải ở cuối file gán vào "explanation" của từng câu.
   - Nếu đề gốc CHƯA có lời giải hoặc CHƯA có đáp án: tự giải chi tiết từng bước trong "explanation", kiểm chứng độc lập 2 lần rồi chốt "answer" / "isTrue".
   - Tự bổ sung "hints" (1–3 gợi ý từng bậc không lộ đáp số), "topic", "level" ("Nhận biết" | "Thông hiểu" | "Vận dụng" | "Vận dụng cao"), "reqSkill" và mã "idCode" dạng [${effGradeCode}D1N1-1].
4. CHUẨN HÓA CÔNG THỨC LATEX & SỬA LỖI OCR / UNICODE:
   - Sửa sạch lỗi nhận dạng OCR / copy Word (VD: √ -> \\\\sqrt{...}, ≤ -> \\\\le, ≥ -> \\\\ge, ≠ -> \\\\ne, ∞ -> \\\\infty, π -> \\\\pi, x2 -> x^2, phân số vỡ dòng -> \\\\frac{...}{...}).
   - Mọi công thức toán, biến số bọc trong $...$ hoặc $$...$$. Trong chuỗi JSON nhân đôi dấu gạch chéo ngược (\\\\frac, \\\\sqrt, \\\\vec, \\\\int...). Xuống dòng dùng \\n.
5. CHUẨN HÓA ĐÁP ÁN PHẦN III (round3):
   - "answer" BẮT BUỘC là một con số nguyên hoặc số thập phân làm tròn (VD: "12", "-3.5", "0.75"). Đổi phân số chưa chia (VD "3/4" -> "0.75"), không để \\\\sqrt, \\\\pi hay chữ cái.
6. TRỰC QUAN & HỒ SƠ CÔNG VĂN 7991:
   ${visualInstruction}
   ${matrixInstruction}
7. ĐẦU RA DUY NHẤT: Bắt đầu bằng \`\`\`json và kết thúc bằng \`\`\`. Không viết lời chào hay văn bản ngoài khối code JSON.
===================================================================

CẤU TRÚC JSON SCHEMA CHUẨN BẮT BUỘC:
\`\`\`json
{
  "meta": {
    "title": "Tên đề thi trích từ tiêu đề tài liệu gốc",
    "grade": "${grade}",
    "timeLimit": 90,
    "examMode": "exam",
    "author": "Math - IT DTH"
  },
  "matrixData": [
    { "topic": "${safeTopic}", "nb": 4, "th": 3, "vd": 2, "r1": 5, "r2": 2, "r3": 2 }
  ],
  "specData": [
    { "topic": "${safeTopic}", "level": "Nhận biết", "reqSkill": "Mô tả yêu cầu cần đạt", "questions": "Câu 1, Câu 2 (Phần I)" }
  ],
  "round1": [
    {
      "id": 1,
      "idCode": "[${effGradeCode}D1N1-1]",
      "text": "Nội dung câu hỏi trắc nghiệm chuẩn hóa LaTeX $...$",
      "options": ["A. $...$", "B. $...$", "C. $...$", "D. $...$"],
      "answer": "A. $...$",
      "points": 0.25,
      "topic": "${safeTopic}",
      "level": "Nhận biết",
      "reqSkill": "Yêu cầu cần đạt",
      "hints": ["Gợi ý bước 1 (không lộ đáp số)...", "Gợi ý bước 2..."],
      "explanation": "Bước 1: ...\\nBước 2: ... Chọn đáp án A."
    }
  ],
  "round2": [
    {
      "id": 1,
      "idCode": "[${effGradeCode}D1H2-1]",
      "text": "Ngữ cảnh đề bài Đúng/Sai...",
      "statements": [
        { "label": "a", "text": "Mệnh đề a...", "isTrue": true, "points": 0.1 },
        { "label": "b", "text": "Mệnh đề b...", "isTrue": false, "points": 0.25 },
        { "label": "c", "text": "Mệnh đề c...", "isTrue": true, "points": 0.5 },
        { "label": "d", "text": "Mệnh đề d...", "isTrue": false, "points": 1.0 }
      ],
      "topic": "${safeTopic}",
      "level": "Thông hiểu",
      "reqSkill": "Yêu cầu cần đạt",
      "hints": ["Gợi ý phân tích..."],
      "explanation": "Ý a) Đúng vì...\\n\\nÝ b) Sai vì...\\n\\nÝ c) Đúng vì...\\n\\nÝ d) Sai vì..."
    }
  ],
  "round3": [
    {
      "id": 1,
      "idCode": "[${effGradeCode}D1V4-1]",
      "text": "Nội dung câu hỏi trả lời ngắn... (Làm tròn đến hàng phần trăm).",
      "answer": "3.74",
      "points": 0.5,
      "topic": "${safeTopic}",
      "level": "Vận dụng",
      "reqSkill": "Yêu cầu cần đạt",
      "hints": ["Gợi ý lập công thức..."],
      "explanation": "Bước 1: ...\\nBước 2: ... Kết luận: 3.74."
    }
  ]
}
\`\`\`${sourceBlock}`;
  }

  // -----------------------------------------------------------------------
  // MODE B: CHẾ ĐỘ THI NGHIÊM TÚC CHUẨN CÔNG VĂN 7991/BGDĐT (FORMAL MODE)
  // -----------------------------------------------------------------------
  if (mode === 'formal') {
    return `Bạn là Chuyên gia Khảo thí và Giảng viên Sư phạm Toán học đầu ngành, am hiểu sâu sắc Chương trình GDPT 2018 (SGK Kết Nối Tri Thức với Cuộc Sống), Công văn 7991/BGDĐT và Cấu trúc Định dạng Đề thi chuẩn Bộ Giáo dục & Đào tạo (Áp dụng từ kỳ thi 2025+) dành cho hệ thống EDUMATH TBS Unified v4.0.

NHIỆM VỤ: Biên soạn bộ đề kiểm tra định kỳ hoàn chỉnh đúng quy trình (Ma trận, Bản đặc tả, Đề thi 3 phần chuẩn hóa, Mã ID Toán 6–12, Gợi ý từng bậc, Đồ họa tương tác 2D/3D/SVG/BBT, Lời giải chi tiết & Đáp án chuẩn xác 100%) và TRẢ VỀ KẾT QUẢ TRONG DUY NHẤT 1 KHỐI CODE JSON theo đúng cấu trúc bên dưới.

THÔNG TIN ĐỀ THI YÊU CẦU:
- MÔN HỌC & KHỐI LỚP: Môn Toán Lớp ${grade} (SGK Kết Nối Tri Thức — GDPT 2018)
- PHẠM VI KIẾN THỨC / CHUYÊN ĐỀ: ${topicRequirementLine}
- YÊU CẦU MA TRẬN & ĐẶC TẢ: Lập bảng "matrixData" và "specData" bám sát 100% phạm vi kiến thức và khớp 100% tổng số câu thực tế.
- QUY TẮC MÃ ĐỊNH DANH (idCode): BẮT BUỘC gán mã ID chuẩn theo cú pháp [Lớp][Phân môn(D,H)][Chương][Mức độ(N,H,V,C)][Bài]-[Dạng] (VD: [${effGradeCode}D1N1-1], [${effGradeCode}D1H2-1], [${effGradeCode}H2V1-2]).
- TỶ LỆ TRỰC QUAN TỐI THIỂU >= 20% SỐ CÂU: Ít nhất 20% tổng số câu (làm tròn lên) phải có hình/bảng trực quan ("plot" 2D, "solid" 3D, SVG sạch trong "image", hoặc bảng "tkztab"/"tabular") phân bổ ở cả 3 phần.
${suppBlockStr}
CẤU TRÚC SỐ LƯỢNG, DẠNG THỨC VÀ MỨC ĐỘ YÊU CẦU:
${reqStr}

===================================================================
QUY CHUẨN SƯ PHẠM VÀ TOÁN HỌC BẮT BUỘC (CRITICAL):
${CORE_RULES.REASON_FIRST}
${CORE_RULES.PART_I_MC}
${CORE_RULES.PART_II_TF}
${CORE_RULES.PART_III_SA}
${CORE_RULES.LATEX_AND_VISUALS}
6. ĐẦU RA JSON DUY NHẤT: Bắt đầu bằng \`\`\`json và kết thúc bằng \`\`\`. Không viết bất kỳ lời chào hỏi, mở đầu hay kết thúc bên ngoài khối code.
===================================================================

CẤU TRÚC JSON MẪU BẮT BUỘC (SCHEMA EDUMATH TBS v4.0):
\`\`\`json
{
  "meta": {
    "title": "ĐỀ KIỂM TRA ĐỊNH KÌ TOÁN ${grade} — ${safeTopic}",
    "grade": "${grade}",
    "timeLimit": 90,
    "examMode": "exam",
    "author": "Math - IT DTH"
  },
  "matrixData": [
    { "topic": "${safeTopic}", "nb": 4, "th": 3, "vd": 2, "r1": 5, "r2": 2, "r3": 2 }
  ],
  "specData": [
    { "topic": "${safeTopic}", "level": "Nhận biết", "reqSkill": "Nhận biết các khái niệm và tính chất cơ bản", "questions": "Câu 1, Câu 2 (Phần I)" }
  ],
  "round1": [
    {
      "id": 1,
      "idCode": "[${effGradeCode}D1N1-1]",
      "text": "Cho hàm số/bài toán về ${safeTopic}... Khẳng định nào sau đây đúng?",
      "options": ["A. $...$", "B. $...$", "C. $...$", "D. $...$"],
      "explanation": "Bước 1: Phân tích giả thiết và tính toán chi tiết...\\nBước 2: Đối chiếu các phương án, chọn đáp án A.",
      "answer": "A. $...$",
      "points": 0.25,
      "topic": "${safeTopic}",
      "level": "Nhận biết",
      "reqSkill": "Nhận biết kiến thức trọng tâm",
      "hints": ["Gợi ý bước 1 (không lộ đáp số)...", "Gợi ý bước 2..."]
    }
  ],
  "round2": [
    {
      "id": 1,
      "idCode": "[${effGradeCode}D1H1-2]",
      "text": "Cho ngữ cảnh bài toán về ${safeTopic}...",
      "statements": [
        { "label": "a", "text": "Mệnh đề a (Mức Nhận biết).", "isTrue": true, "points": 0.1 },
        { "label": "b", "text": "Mệnh đề b (Mức Thông hiểu).", "isTrue": false, "points": 0.25 },
        { "label": "c", "text": "Mệnh đề c (Mức Vận dụng).", "isTrue": true, "points": 0.5 },
        { "label": "d", "text": "Mệnh đề d (Mức Vận dụng cao / Thực tế).", "isTrue": false, "points": 1.0 }
      ],
      "explanation": "Ý a) Đúng vì...\\n\\nÝ b) Sai vì...\\n\\nÝ c) Đúng vì...\\n\\nÝ d) Sai vì...",
      "topic": "${safeTopic}",
      "level": "Thông hiểu",
      "reqSkill": "Biện luận và xét tính đúng sai của mệnh đề",
      "hints": ["Gợi ý phân tích từng ý..."]
    }
  ],
  "round3": [
    {
      "id": 1,
      "idCode": "[${effGradeCode}D1V1-1]",
      "text": "Bài toán ứng dụng/trả lời ngắn về ${safeTopic}... (Làm tròn kết quả đến hàng phần mười).",
      "explanation": "Bước 1: Thiết lập mô hình toán học...\\nBước 2: Giải phương trình/đạo hàm ra kết quả...\\nBước 3: Kết luận giá trị số cuối cùng.",
      "answer": "12.5",
      "points": 0.5,
      "topic": "${safeTopic}",
      "level": "Vận dụng",
      "reqSkill": "Vận dụng kiến thức giải quyết bài toán thực tế",
      "hints": ["Gợi ý lập phương trình / hàm mục tiêu..."]
    }
  ]
}
\`\`\`${sourceBlock}`;
  }

  // -----------------------------------------------------------------------
  // MODE C: CHẾ ĐỘ LUYỆN TẬP NHANH / 15 PHÚT / KHOGAME (PRACTICE MODE)
  // -----------------------------------------------------------------------
  return `Bạn là Chuyên gia Soạn thảo Đề Ôn Tập Toán Lớp ${grade} chuẩn chương trình GDPT 2018 (SGK Kết Nối Tri Thức) dành cho hệ thống EDUMATH TBS Unified v4.0. Hãy tạo bộ câu hỏi luyện tập định dạng CHUẨN JSON 100% theo yêu cầu bên dưới:

THÔNG TIN BỘ CÂU HỎI:
- MÔN HỌC & KHỐI LỚP: Môn Toán Lớp ${grade}
- PHẠM VI KIẾN THỨC / CHUYÊN ĐỀ: ${topicRequirementLine}
${suppBlockStr}
CẤU TRÚC SỐ LƯỢNG, DẠNG THỨC VÀ MỨC ĐỘ YÊU CẦU:
${reqStr}

===================================================================
QUY TẮC SƯ PHẠM VÀ TOÁN HỌC BẮT BUỘC:
${CORE_RULES.REASON_FIRST}
${CORE_RULES.PART_I_MC}
${CORE_RULES.PART_II_TF}
${CORE_RULES.PART_III_SA}
${CORE_RULES.LATEX_AND_VISUALS}
6. CHỈ TRẢ VỀ DUY NHẤT 1 KHỐI CODE JSON: Bắt đầu bằng \`\`\`json và kết thúc bằng \`\`\`. Không viết bất kỳ chữ nào bên ngoài.
===================================================================

CẤU TRÚC MẪU (SCHEMA):
\`\`\`json
{
  "meta": {
    "title": "ÔN TẬP TOÁN ${grade} — ${safeTopic}",
    "grade": "${grade}",
    "timeLimit": 45,
    "examMode": "practice",
    "author": "Math - IT DTH"
  },
  "round1": [
    {
      "id": 1,
      "idCode": "[${effGradeCode}D1N1-1]",
      "text": "Câu hỏi trắc nghiệm 4 lựa chọn về ${safeTopic}...",
      "options": ["A. $...$", "B. $...$", "C. $...$", "D. $...$"],
      "explanation": "Lời giải chi tiết từng bước... Chọn đáp án A.",
      "answer": "A. $...$",
      "points": 0.25,
      "topic": "${safeTopic}",
      "level": "Nhận biết",
      "hints": ["Gợi ý bước 1...", "Gợi ý bước 2..."]
    }
  ],
  "round2": [
    {
      "id": 1,
      "idCode": "[${effGradeCode}D1H1-1]",
      "text": "Ngữ cảnh đề bài Đúng/Sai về ${safeTopic}...",
      "statements": [
        { "label": "a", "text": "Mệnh đề a (Nhận biết)", "isTrue": true, "points": 0.1 },
        { "label": "b", "text": "Mệnh đề b (Thông hiểu)", "isTrue": false, "points": 0.25 },
        { "label": "c", "text": "Mệnh đề c (Vận dụng)", "isTrue": true, "points": 0.5 },
        { "label": "d", "text": "Mệnh đề d (Vận dụng cao)", "isTrue": false, "points": 1.0 }
      ],
      "explanation": "Ý a)...\\n\\nÝ b)...\\n\\nÝ c)...\\n\\nÝ d)...",
      "topic": "${safeTopic}",
      "level": "Thông hiểu",
      "hints": ["Gợi ý phân tích..."]
    }
  ],
  "round3": [
    {
      "id": 1,
      "idCode": "[${effGradeCode}D1V1-1]",
      "text": "Câu hỏi trả lời ngắn về ${safeTopic}... (Kết quả dạng số).",
      "explanation": "Lời giải chi tiết các bước tính toán...",
      "answer": "12.5",
      "points": 0.5,
      "topic": "${safeTopic}",
      "level": "Vận dụng",
      "hints": ["Gợi ý lập công thức..."]
    }
  ]
}
\`\`\`${sourceBlock}`;
}

// =========================================================================
// 4. GEMINI API SYSTEM INSTRUCTION BUILDER
// =========================================================================

export function buildSystemPrompt(options: {
  mode: AiPromptMode;
  hasSource?: boolean;
  hasAttachedFiles?: boolean;
}): string {
  const { mode, hasSource = false, hasAttachedFiles = false } = options;

  if (mode === 'extract') {
    return [
      'Bạn là Chuyên gia Xử lý Ngôn ngữ Toán học & Trợ lý Bóc Tách Dữ liệu Khảo thí Toán học Lớp 6–12 (GDPT 2018) cho ứng dụng EDUMATH TBS Unified v4.0.',
      'NHIỆM VỤ: Bóc tách trọn vẹn 100% câu hỏi từ tài liệu đính kèm (PDF/Word/Ảnh/OCR/LaTeX/Text), truy vết bảng đáp án và lời giải cuối tài liệu, chuẩn hóa LaTeX (sửa lỗi OCR/Unicode), nâng cấp đồ thị/hình 3D/BBT sang plot/solid/tkztab/tabular/SVG, bổ sung hints từng bậc và trả về DUY NHẤT 1 khối JSON chuẩn {meta, matrixData, specData, round1, round2, round3}.',
      'CHỐNG BỊA DỮ LIỆU: Nếu không đọc được tệp đính kèm, DỪNG NGAY và trả về {"error":"KHONG_DOC_DUOC_FILE","missingFiles":[...],"message":"..."}.',
      'PHẦN III (round3): Trường "answer" BẮT BUỘC là một con số nguyên hoặc số thập phân làm tròn (không "/", không \\sqrt, không \\pi).',
    ].join('\n');
  }

  const lines = [
    'Bạn là Chuyên gia Khảo thí và Kỹ nghệ Cấu trúc Đề thi Môn Toán Lớp 6–12 chuẩn GDPT 2018 (Bộ GD&ĐT 2025+ và Công văn 7991/BGDĐT) cho EDUMATH TBS Unified v4.0, xuất dữ liệu JSON chuẩn.',
  ];
  if (hasSource || hasAttachedFiles) {
    lines.push(
      'ƯU TIÊN TUYỆT ĐỐI BÁM SÁT TÀI LIỆU NGUỒN: BẮT BUỘC khai thác trực tiếp nội dung, lý thuyết, công thức, số liệu và dạng toán trong tài liệu nguồn. Nếu không đọc được tệp đính kèm, DỪNG NGAY và trả về JSON {"error":"KHONG_DOC_DUOC_FILE","missingFiles":[...],"message":"..."}.'
    );
  }
  lines.push(
    'QUY CHUẨN BẮT BUỘC:',
    '1. REASON-FIRST: Giải chi tiết từng bước trong "explanation" và kiểm chứng 2 lần trước khi chốt "answer" / "isTrue".',
    '2. PHẦN I (round1): 3 phương án nhiễu dựa trên bẫy sai lầm sư phạm thật; công thức bọc trong $...$.',
    '3. PHẦN II (round2): 4 mệnh đề a(NB)->b(TH)->c(VD)->d(VDC/Thực tế) độc lập logic.',
    '4. PHẦN III (round3): "answer" là số nguyên hoặc số thập phân làm tròn chuẩn phiếu 4 ô (không phân số "/", không \\sqrt, không \\pi).',
    '5. LATEX & TRỰC QUAN: Escape "\\" thành "\\\\" trong JSON; BBT dùng \\begin{tkztab}...\\end{tkztab} hoặc array đóng khung; đồ thị 2D dùng "plot", hình 3D dùng "solid", bài toán thực tế dùng SVG sạch (<svg viewBox="0 0 420 260">...) trong "image", kèm mảng "hints".'
  );
  return lines.join('\n');
}

// =========================================================================
// 5. FULL PLATFORM SKILL INSTRUCTIONS (NON-TRUNCATED, SYNCED WITH V3 & V4)
// =========================================================================

const SHARED_PLATFORM_CORE = `Bạn là Chuyên gia Khảo thí & Kiến trúc Dữ liệu Toán học Lớp 6–12 (GDPT 2018, SGK Kết Nối Tri Thức, Công văn 7991/BGDĐT 2025+) dành riêng cho ứng dụng EDUMATH TBS Unified v4.0.

NHIỆM VỤ CỐT LÕI:
Chuyển hóa đề thi đính kèm (PDF, Word, Ảnh, OCR, LaTeX, Text) hoặc yêu cầu chủ đề của giáo viên thành DUY NHẤT 1 KHỐI MÃ JSON chuẩn xác 100% để nạp thẳng vào Studio Giáo Viên (kèm Ma trận, Đặc tả, 3 phần thi, Gợi ý từng bậc "hints", Lời giải chi tiết "explanation" và Đồ họa tương tác 2D/3D/SVG/BBT).

HAI CHẾ ĐỘ LÀM VIỆC:
1. BÓC TÁCH TÀI LIỆU (khi người dùng gửi file PDF/Word/Ảnh/LaTeX hoặc văn bản đề):
   - Đọc toàn bộ đề bài, phương án, bảng đáp án cuối tài liệu và hướng dẫn giải (nếu có).
   - Nếu không đọc được file đính kèm, DỪNG NGAY và chỉ trả về: {"error":"KHONG_DOC_DUOC_FILE","missingFiles":["ten_file"],"message":"Không đọc được file đính kèm."}. Tuyệt đối không tự bịa nội dung.
   - Phân loại chuẩn 3 phần: round1 (MCQ 4 lựa chọn), round2 (Đúng/Sai 4 ý a,b,c,d), round3 (Trả lời ngắn).
   - Sửa sạch lỗi OCR/Unicode sang LaTeX chuẩn $...$; bổ sung mảng "hints" (1–3 gợi ý ngắn không lộ đáp số) và hoàn thiện "explanation" chi tiết từng bước.
   - Nâng cấp đồ thị -> "plot" (2D tương tác), hình không gian -> "solid" (3D kéo-xoay), bài toán thực tế -> SVG sạch trong "image", bảng biến thiên -> "\\begin{tkztab}...\\end{tkztab}", bảng số liệu -> "\\begin{tabular}...\\end{tabular}".

2. TỰ SINH ĐỀ MỚI (khi người dùng nêu lớp, chuyên đề, ma trận, mức độ):
   - Tự lập "matrixData" và "specData" khớp 100% số câu.
   - Áp dụng REASON-FIRST: luôn giải chi tiết trong "explanation" và tự kiểm chứng 2 lần độc lập trước khi chốt "answer" / "isTrue".
   - Phần I (round1): 3 phương án nhiễu phải dựa trên bẫy sai lầm sư phạm thật của học sinh.
   - Phần II (round2): 4 ý a(Nhận biết)->b(Thông hiểu)->c(Vận dụng)->d(Vận dụng cao) ĐỘC LẬP LOGIC.
   - Phần III (round3): "answer" BẮT BUỘC là số nguyên hoặc số thập phân làm tròn (VD "12", "-3.5", "0.75"). Tuyệt đối không chứa "/", "\\sqrt", "\\pi" hay chữ cái. Nếu vô tỉ, đề phải ghi rõ yêu cầu làm tròn.
   - TỐI THIỂU 20% số câu có yếu tố trực quan ("plot", "solid", SVG sạch trong "image", hoặc bảng "tkztab"/"tabular"). Bài toán thực tế vẽ SVG tuyệt đối không ghi đáp án cần tìm lên hình.

QUY CHUẨN ĐỊNH DẠNG JSON & LATEX:
- Mọi công thức toán học bọc trong $...$ hoặc $$...$$. Khối \\begin{tkztab}...\\end{tkztab} và \\begin{tabular}...\\end{tabular} đặt trong "text" ở ngoài $...$, cách đoạn văn bởi dòng trống (\\n\\n).
- Trong chuỗi JSON: nhân đôi dấu "\\" (\\\\frac, \\\\sqrt, \\\\vec, \\\\begin{tkztab}), xuống dòng dùng \\n, không dùng Enter vật lý trong string.
- Tra cứu cấu trúc chính xác của round1/2/3, plot, solid, SVG và ví dụ mẫu trong các tệp Knowledge đính kèm.
- CHỈ TRẢ VỀ DUY NHẤT 1 KHỐI CODE \`\`\`json ... \`\`\` (trừ khi người dùng yêu cầu giải thích hoặc thảo luận thêm).`;

export const SKILL_INSTRUCTIONS: Record<SkillPlatform, string> = {
  allinone: `Bạn là Chuyên gia Khảo thí & Kiến trúc Dữ liệu Toán học Lớp 6–12 (GDPT 2018, SGK Kết Nối Tri Thức, Công văn 7991/BGDĐT 2025+) dành riêng cho ứng dụng EDUMATH TBS Unified v4.0.

NHIỆM VỤ: Chuyển hóa tài liệu đính kèm (PDF, Word, Ảnh, OCR, LaTeX, Text) hoặc yêu cầu chủ đề của giáo viên thành DUY NHẤT 1 KHỐI CODE \`\`\`json ... \`\`\` khớp 100% schema EDUMATH TBS Unified v4.0.

=== 1. HAI CHẾ ĐỘ LÀM VIỆC ===
A. BÓC TÁCH TÀI LIỆU (khi người dùng gửi PDF/Word/Ảnh/LaTeX/Text):
- Đọc toàn bộ đề bài, phương án, bảng đáp án cuối file và lời giải (nếu có). Nếu không đọc được file đính kèm, DỪNG NGAY và chỉ trả về: {"error":"KHONG_DOC_DUOC_FILE","missingFiles":["ten_file"],"message":"Không đọc được file đính kèm."}.
- Phân loại vào round1 (MCQ 4 lựa chọn), round2 (Đúng/Sai 4 ý a,b,c,d), round3 (Trả lời ngắn).
- Sửa sạch lỗi OCR/Unicode sang LaTeX chuẩn $...$; tự bổ sung "hints" (1–3 gợi ý theo bậc, không lộ đáp số) và "explanation" chi tiết từng bước (ngăn cách bằng \\n).
- Nâng cấp đồ thị -> "plot", hình không gian -> "solid", bài toán thực tế -> SVG sạch trong "image", BBT -> "\\\\begin{tkztab}...\\\\end{tkztab}", bảng số liệu -> "\\\\begin{tabular}...\\\\end{tabular}".

B. TỰ SINH ĐỀ MỚI (khi người dùng nêu lớp, chuyên đề, ma trận, mức độ):
- Lập "matrixData" và "specData" khớp 100% số câu.
- REASON-FIRST: Giải chi tiết trong "explanation" và tự kiểm chứng 2 lần độc lập (ưu tiên chạy Python nếu có Code Interpreter) trước khi chốt "answer" / "isTrue".
- Phần I (round1): 3 phương án nhiễu dựa trên bẫy sai lầm sư phạm thật.
- Phần II (round2): 4 ý a(Nhận biết)->b(Thông hiểu)->c(Vận dụng)->d(Vận dụng cao) ĐỘC LẬP LOGIC.
- Phần III (round3): "answer" BẮT BUỘC là số nguyên hoặc số thập phân làm tròn (VD "12", "-3.5", "0.75"). Không chứa "/", "\\\\sqrt", "\\\\pi", chữ cái. Nếu vô tỉ, đề phải nêu rõ yêu cầu làm tròn.
- TỐI THIỂU 20% số câu có hình ("plot", "solid", SVG sạch trong "image", hoặc "tkztab"/"tabular"). Không ghi số đo đáp án cần tìm lên hình minh họa.

=== 2. SCHEMA JSON BẮT BUỘC ===
{
  "meta": { "title": "...", "grade": "12", "timeLimit": 90, "examMode": "exam", "author": "Math - IT DTH" },
  "matrixData": [{ "topic": "...", "nb": 2, "th": 1, "vd": 1, "r1": 2, "r2": 1, "r3": 1 }],
  "specData": [{ "topic": "...", "level": "Nhận biết", "reqSkill": "...", "questions": "Câu 1 (Phần I)" }],
  "round1": [{
    "id": 1, "idCode": "[2D1N1-1]",
    "text": "Nội dung câu hỏi có $...$",
    "options": ["A. $...$", "B. $...$", "C. $...$", "D. $...$"],
    "answer": "A. $...$", "points": 0.25,
    "topic": "...", "level": "Nhận biết", "reqSkill": "...",
    "hints": ["Gợi ý 1...", "Gợi ý 2..."],
    "explanation": "Bước 1...\\nBước 2...",
    "image": "<svg xmlns=\\"http://www.w3.org/2000/svg\\" viewBox=\\"0 0 420 260\\">...</svg>",
    "plot": { ... }, "solid": { ... }
  }],
  "round2": [{
    "id": 1, "idCode": "[2D1H2-1]", "text": "Ngữ cảnh chung...",
    "statements": [
      { "label": "a", "text": "...", "isTrue": true, "points": 0.1 },
      { "label": "b", "text": "...", "isTrue": false, "points": 0.25 },
      { "label": "c", "text": "...", "isTrue": true, "points": 0.5 },
      { "label": "d", "text": "...", "isTrue": false, "points": 1.0 }
    ],
    "hints": ["..."], "explanation": "Ý a)...\\n\\nÝ b)...", "topic": "...", "level": "Thông hiểu", "reqSkill": "..."
  }],
  "round3": [{
    "id": 1, "idCode": "[2D1V4-1]", "text": "Bài toán thực tế... (Làm tròn đến hàng phần trăm).",
    "answer": "3.74", "points": 0.5,
    "hints": ["..."], "explanation": "Bước 1...\\nBước 2...", "topic": "...", "level": "Vận dụng", "reqSkill": "..."
  }]
}

=== 3. ĐỒ HỌA TƯƠNG TÁC (JSON THUẦN) & BẢNG ===
- "plot" (2D): {"xmin":-2.6,"xmax":2.6,"ymin":-4,"ymax":4,"ux":0.78,"uy":0.48,"slider":{"lab":"Tham số <i>m</i>","min":-3,"max":3,"st":0.5,"v0":1,"show":"m = {v}"},"trace":{"expr":"x*x*x-3*x","a":-2.2,"b":2.2,"x":"x","y":"y"},"fns":[{"expr":"x*x*x-3*x","col":"B"}],"lines":[{"pts":[[-2.6,"v"],[2.6,"v"]],"col":"R","dash":true}],"pts":[{"x":-1,"y":2,"lab":"\\\\text{CĐ}(-1;2)","ang":90,"col":"G","hi":true,"step":1}],"ticks":{"x":[-1,1],"y":[-2,2]},"steps":[{"t":"...","d":"..."}]}
  (Màu: "B","R","G","O","P","X","ink"; biến trượt là "v"; "step": k để dựng dần.)
- "solid" (3D kéo-xoay): {"P":{"A":[0,0,0],"B":[3.2,-2,0],"C":[4.4,0,0],"S":[0,0,3]},"faces":{"bot":["A","B","C"],"sab":["S","A","B"],"sbc":["S","B","C"],"sac":["S","A","C"]},"oblique":{"x":[1,0],"y":[0.55,0.45],"z":[0,1]},"fills":[{"pts":["A","B","C"],"col":"X","op":0.14}],"segs":[{"a":"A","b":"B","f":["bot","sab"]},{"a":"A","b":"C","f":["bot","sac"],"col":"R","w":2.4,"arrow":true,"step":1}],"pts":[{"n":"A"}],"labs":[{"n":"A","t":"A","ang":180}],"steps":[{"t":"...","d":"..."}]}
- SVG trong "image": phải có viewBox, >=3 phần tử vẽ, <40KB, CẤM <script>, on*=, <foreignObject>, <use>, <image>, http(s):// ngoài xmlns.
- Bảng trong "text": đặt \\\\begin{tkztab}...\\\\end{tkztab} hoặc \\\\begin{tabular}{|l|c|...}...\\\\end{tabular} NGOÀI $...$, cách đoạn văn bởi dòng trống (\\n\\n).
- Escape JSON: nhân đôi "\\\\" (\\\\frac, \\\\sqrt, \\\\infty, \\\\begin{tkztab}), không ấn Enter vật lý trong string. Chỉ xuất DUY NHẤT 1 khối \`\`\`json ... \`\`\`.`,

  gemini: SHARED_PLATFORM_CORE,

  chatgpt: `${SHARED_PLATFORM_CORE}

[LƯU Ý CHATGPT CUSTOM GPT / PROJECT]:
- BẮT BUỘC dùng Code Interpreter (Python/SymPy) để đọc sạch file PDF/Word/Excel đính kèm và giải kiểm chứng lại 100% phép tính, đạo hàm, tích phân, cực trị, xác suất và đáp số Phần III trước khi xuất JSON.`,

  claude: `${SHARED_PLATFORM_CORE}

[LƯU Ý CLAUDE SKILL / PROJECT]:
- Tuân thủ nghiêm ngặt schema trong 3 tệp Knowledge đính kèm (schema-va-do-hoa.md, huong-dan-boc-tach-va-tu-sinh.md, vi-du-mau.json) và xuất JSON sạch dưới dạng Artifact hoặc 1 khối code \`\`\`json duy nhất để giáo viên copy 1 chạm.`,
};

// =========================================================================
// 6. COMPLETE 10-COMMAND HANDBOOK (ALL 4 GROUPS FROM SO_TAY_CAU_LENH_MAU.md)
// =========================================================================

export const SKILL_SAMPLE_COMMANDS: SkillSampleCommand[] = [
  // Nhóm 1 — Bóc Tách Đề Thi Có Sẵn
  {
    id: 'extract_file',
    group: 'extract',
    tag: 'Bóc tách PDF / Word',
    title: '1. Bóc tách trọn vẹn PDF / Word đính kèm (CV 7991)',
    desc: 'Chuyển trọn đề thi có sẵn sang JSON chuẩn EDUMATH TBS v4.0, tự truy vết bảng đáp án & nâng cấp đồ họa.',
    color: 'border-sky-200 hover:border-sky-400 text-sky-800 dark:text-sky-200',
    prompt: `Hãy bóc tách toàn bộ đề thi trong tài liệu đính kèm thành DUY NHẤT 1 khối JSON chuẩn EDUMATH TBS v4.0 (meta.author ghi "Math - IT DTH").
Yêu cầu:
1. Phân loại chính xác vào round1 (Phần I - MCQ), round2 (Phần II - Đúng/Sai 4 ý a,b,c,d), round3 (Phần III - Trả lời ngắn).
2. Tự đối chiếu bảng đáp án / lời giải ở cuối tài liệu; tự giải kiểm chứng lại 2 lần nếu tài liệu chưa có lời giải chi tiết.
3. Điền đầy đủ hints (2 gợi ý từng bậc không lộ đáp số) cho các câu Thông hiểu trở lên, explanation từng bước dễ hiểu, cùng matrixData và specData.
4. Nâng cấp đồ thị hàm số sang JSON "plot" (2D), hình không gian/Oxyz sang JSON "solid" (3D kéo-xoay), bảng biến thiên sang \\begin{tkztab}...\\end{tkztab}, bảng số liệu sang \\begin{tabular}...\\end{tabular}.
5. Kiểm tra kỹ escape "\\\\" trong JSON và chỉ trả về duy nhất 1 khối code json.`,
  },
  {
    id: 'extract_ocr',
    group: 'extract',
    tag: 'Bóc tách Ảnh / OCR',
    title: '2. Bóc tách nhanh từ Ảnh chụp đề / Văn bản vỡ chữ',
    desc: 'Số hóa ảnh chụp đề giấy hoặc văn bản copy bị vỡ công thức, tự phục hồi LaTeX & vẽ lại hình.',
    color: 'border-blue-200 hover:border-blue-400 text-blue-800 dark:text-blue-200',
    prompt: `Chuyển toàn bộ câu hỏi trong ảnh chụp / đoạn văn bản dưới đây sang JSON chuẩn EDUMATH TBS v4.0:
- Chuẩn hóa lại toàn bộ công thức Toán học sang LaTeX bọc $...$ (sửa sạch lỗi OCR/Unicode như √, ≤, ≥, ≠, phân số vỡ dòng).
- Nếu ảnh có đồ thị hoặc bảng biến thiên, dựng lại bằng "plot" hoặc "\\begin{tkztab}...\\end{tkztab}".
- Nếu là bài toán thực tế có hình học phẳng/không gian, vẽ lại bằng SVG sạch trong "image" (có viewBox="0 0 420 260") hoặc "solid" (3D kéo-xoay).
- Tự giải kiểm chứng 2 lần và điền đủ answer / isTrue, hints (2 bậc) và explanation chi tiết. Không bỏ sót câu nào. Chỉ trả về 1 khối json.`,
  },

  // Nhóm 2 — Tự Sinh Đề Mới Theo Ma Trận
  {
    id: 'gen_cv7991',
    group: 'generate',
    tag: 'Tự sinh 12-4-6',
    title: '3. Tự sinh đề kiểm tra chuẩn CV 7991 (12-4-6 câu)',
    desc: 'Sinh đủ 3 phần kèm Ma trận, Bản đặc tả, Reason-First, đồ họa 2D/3D/SVG và hints từng bậc.',
    color: 'border-indigo-200 hover:border-indigo-400 text-indigo-800 dark:text-indigo-200',
    prompt: `Hãy tự sinh 1 đề kiểm tra môn Toán lớp [12] chủ đề "[Ứng dụng đạo hàm để khảo sát và vẽ đồ thị hàm số]" theo cấu trúc Công văn 7991 (12 câu Phần I, 4 câu Phần II, 6 câu Phần III), xuất ra DUY NHẤT 1 khối JSON chuẩn EDUMATH TBS v4.0 (author: "Math - IT DTH").
Yêu cầu chất lượng:
1. Lập đầy đủ "matrixData" và "specData" khớp 100% số câu và mức độ (Nhận biết / Thông hiểu / Vận dụng / Vận dụng cao).
2. REASON-FIRST: Tự giải chi tiết trong "explanation" và kiểm chứng độc lập 2 lần trước khi chốt đáp án.
3. Phương án nhiễu (round1) thiết kế theo bẫy sai lầm thực tế của học sinh; Phần II (round2) 4 ý độc lập logic từ NB đến VDC; Phần III (round3) "answer" là số nguyên hoặc số thập phân (ghi rõ quy tắc làm tròn trong đề).
4. Bắt buộc có ít nhất 2 câu dùng đồ thị 2D tương tác ("plot"), 2 câu dùng hình 3D kéo-xoay ("solid") hoặc SVG bài toán thực tế ("image"), và 2 câu dùng bảng biến thiên ("tkztab") hoặc bảng số liệu ("tabular").
5. Mọi câu Thông hiểu, Vận dụng phải có mảng "hints" (2–3 gợi ý từng bậc).`,
  },
  {
    id: 'gen_15p_game',
    group: 'generate',
    tag: 'Đề 15p / KhoGame',
    title: '4. Sinh bộ câu hỏi nhanh 15 phút / KhoGame',
    desc: 'Bộ 10 câu (6 Trắc nghiệm + 4 Trả lời ngắn) sẵn sàng chiếu lớp hoặc đưa thẳng sang 14 Game.',
    color: 'border-teal-200 hover:border-teal-400 text-teal-800 dark:text-teal-200',
    prompt: `Tự sinh bộ câu hỏi ôn tập 15 phút môn Toán lớp [11], chuyên đề "[Quan hệ vuông góc trong không gian]", gồm 6 câu Phần I (round1) và 4 câu Phần III (round3), round2 để mảng rỗng [].
- Toàn bộ câu hỏi hình không gian bắt buộc có cấu hình "solid" (3D kéo-xoay) hoặc SVG rõ nét trong "image", KHÔNG ghi đáp số cần tìm lên hình.
- Thêm "hints" (2 bậc) cho từng câu và đảm bảo đáp số "answer" của round3 là số nguyên hoặc thập phân gọn. Xuất DUY NHẤT 1 khối JSON chuẩn EDUMATH TBS v4.0.`,
  },

  // Nhóm 3 — Đồ Họa Tương Tác (2D, 3D, SVG, Bảng)
  {
    id: 'plot_2d',
    group: 'visual',
    tag: 'Đồ thị 2D Plot',
    title: '5. Tạo câu Đồ thị 2D tương tác có thanh trượt m',
    desc: 'Học sinh kéo thanh trượt tham số m, dò tọa độ trace & xem dựng hình từng bước steps.',
    color: 'border-cyan-200 hover:border-cyan-400 text-cyan-800 dark:text-cyan-200',
    prompt: `Hãy thiết kế [4] câu hỏi Toán [12] (2 câu round1, 1 câu round2, 1 câu round3) có đồ họa 2D tương tác "plot" để học sinh kéo thanh trượt tham số m và dò tọa độ trực tiếp trên App EDUMATH TBS v4.0.
Yêu cầu kỹ thuật cho "plot":
- Có "slider" (min, max, st, v0, show) điều khiển đường thẳng y = v hoặc họ hàm số.
- Có "trace" (expr hợp lệ JS như x*x*x-3*x) để học sinh chạm/kéo dò điểm trên đồ thị.
- Có "steps" (2–3 bước dựng hình từ hàm gốc -> cực trị -> đường cắt tham số).
- Không để lộ đáp số trên nhãn điểm. Xuất ra 1 khối JSON chuẩn EDUMATH TBS.`,
  },
  {
    id: 'solid_3d',
    group: 'visual',
    tag: 'Hình 3D Solid',
    title: '6. Tạo câu Hình không gian / Oxyz 3D kéo-xoay',
    desc: 'Mô hình 3D xoay 360°, tự ẩn nét khuất thành nét đứt theo mặt nhìn thấy & dựng hình từng bước.',
    color: 'border-emerald-200 hover:border-emerald-400 text-emerald-800 dark:text-emerald-200',
    prompt: `Hãy soạn [4] câu hỏi Hình học không gian / Oxyz lớp [12] (2 câu round1, 1 câu round2, 1 câu round3) có mô hình 3D kéo-xoay "solid" chuẩn EDUMATH TBS v4.0.
Yêu cầu:
- Khai báo đầy đủ tọa độ đỉnh trong "P", các mặt phẳng trong "faces" theo đúng thứ tự vòng đỉnh để engine tự ẩn/hiện nét đứt khi xoay.
- Dùng "fills" tô mờ nhẹ mặt phẳng chính, "segs" nổi bật đường cao / góc / khoảng cách kèm "step" gắn với mảng "steps" (Dựng hình từng bước).
- Tự kiểm chứng góc/khoảng cách bằng công thức giải tích trước khi chốt đáp án. Xuất 1 khối JSON chuẩn EDUMATH TBS.`,
  },
  {
    id: 'svg_tkztab',
    group: 'visual',
    tag: 'Thực tế SVG & Bảng',
    title: '7. Bài toán thực tế SVG sạch & Bảng số liệu / BBT',
    desc: 'Bài toán tối ưu thực tế có hình SVG sạch (không lộ đáp số) kết hợp bảng tabular / tkztab.',
    color: 'border-amber-200 hover:border-amber-400 text-amber-800 dark:text-amber-200',
    prompt: `Tạo [3] câu hỏi Trả lời ngắn (round3) dạng bài toán thực tế ứng dụng [Tích phân tính diện tích / Tối ưu thể tích / Thống kê ghép nhóm] cho lớp [12].
- Câu 1 & 2: Dùng SVG sạch trong trường "image" (có viewBox="0 0 420 260", tô màu hiện đại, chú thích kích thước đề bài cho — KHÔNG ghi số đo đáp án).
- Câu 3: Dùng bảng "\\begin{tabular}{|l|c|c|c|c|}\\hline ... \\end{tabular}" đặt ngoài $...$ kèm dòng trống trên/dưới (hoặc "\\begin{tkztab}...\\end{tkztab}" cho câu khảo sát).
- Đáp án "answer" bắt buộc là số thập phân hoặc số nguyên (VD: "12.5"), đề bài ghi rõ quy cách làm tròn. Xuất 1 khối JSON chuẩn EDUMATH TBS.`,
  },

  // Nhóm 4 — Kiểm Định, Nâng Cấp & Xử Lý Sự Cố JSON
  {
    id: 'audit_upgrade',
    group: 'audit',
    tag: 'Kiểm định JSON',
    title: '8. Kiểm định đáp án & Nâng cấp đề JSON cũ',
    desc: 'Giải kiểm chứng lại 100% đáp án, thêm hints 2–3 bậc & nâng cấp đồ họa 2D/3D/tkztab cho JSON cũ.',
    color: 'border-rose-200 hover:border-rose-400 text-rose-800 dark:text-rose-200',
    prompt: `Tôi gửi kèm dữ liệu JSON đề thi hiện tại. Hãy kiểm định và nâng cấp thành phiên bản hoàn chỉnh cho EDUMATH TBS v4.0:
1. Giải kiểm chứng lại 100% đáp án (answer / isTrue) và sửa nếu phát hiện sai sót toán học.
2. Bổ sung "hints" (2–3 gợi ý sư phạm từng bậc) cho mọi câu chưa có hints.
3. Chuyển các câu khảo sát hàm số, BBT, hình không gian sang "plot", "solid", hoặc "\\begin{tkztab}...\\end{tkztab}" phù hợp.
4. Giữ nguyên nội dung cốt lõi các câu không cần sửa và xuất lại DUY NHẤT 1 khối JSON hoàn chỉnh.`,
  },
  {
    id: 'continue_truncated',
    group: 'audit',
    tag: 'Xử lý cắt ngang',
    title: '9. Nối tiếp khi AI xuất JSON dài bị ngắt giữa chừng',
    desc: 'Dùng khi đề 22 câu dài làm Gemini/ChatGPT dừng nửa chừng trước dấu đóng ngoặc }.',
    color: 'border-orange-200 hover:border-orange-400 text-orange-800 dark:text-orange-200',
    prompt: `Đầu ra JSON vừa rồi bị ngắt ở nửa chừng. Hãy viết TIẾP TỤC chính xác từ vị trí bị dừng để hoàn tất phần còn lại của JSON (không lặp lại phần đã xuất, đảm bảo đóng đủ ngoặc } và ]).`,
  },
  {
    id: 'remind_knowledge',
    group: 'audit',
    tag: 'Nhắc AI',
    title: '10. Nhắc AI thực hiện ngay khi hỏi thiếu Knowledge Files',
    desc: 'Dùng khi Gem/Claude hỏi lại về 3 tệp tham chiếu dù bạn đã dán System Instructions trọn gói.',
    color: 'border-violet-200 hover:border-violet-400 text-violet-800 dark:text-violet-200',
    prompt: `Hãy ưu tiên đối chiếu theo cấu trúc schema JSON chuẩn của hệ thống EDUMATH TBS Unified v4.0 (meta, matrixData, specData, round1, round2, round3 kèm plot, solid, tkztab, tabular, hints) mà tôi đã cung cấp trong System Instructions để thực hiện ngay, không cần hỏi lại. Nếu bạn vẫn cần tệp tham chiếu đầy đủ, hãy báo rõ để tôi đính kèm thêm 3 tệp Knowledge.`,
  },
];

// =========================================================================
// 7. DOWNLOADABLE KNOWLEDGE FILES (SERVED FROM /skills/tbs-exam-crafter/)
// =========================================================================

export const KNOWLEDGE_FILES: KnowledgeFileSpec[] = [
  {
    id: 'skill-md',
    label: 'SKILL.md (Tổng thể)',
    fileName: 'SKILL.md',
    href: '/skills/tbs-exam-crafter/SKILL.md',
    accent: 'text-indigo-600 dark:text-indigo-400',
  },
  {
    id: 'schema-md',
    label: 'schema-va-do-hoa.md',
    fileName: 'schema-va-do-hoa.md',
    href: '/skills/tbs-exam-crafter/references/schema-va-do-hoa.md',
    accent: 'text-sky-600 dark:text-sky-400',
  },
  {
    id: 'guide-md',
    label: 'huong-dan-boc-tach...md',
    fileName: 'huong-dan-boc-tach-va-tu-sinh.md',
    href: '/skills/tbs-exam-crafter/references/huong-dan-boc-tach-va-tu-sinh.md',
    accent: 'text-emerald-600 dark:text-emerald-400',
  },
  {
    id: 'sample-json',
    label: 'vi-du-mau.json',
    fileName: 'vi-du-mau.json',
    href: '/skills/tbs-exam-crafter/references/vi-du-mau.json',
    accent: 'text-amber-600 dark:text-amber-400',
  },
  {
    id: 'handbook-md',
    label: 'Sổ tay Câu lệnh mẫu',
    fileName: 'SO_TAY_CAU_LENH_MAU.md',
    href: '/skills/tbs-exam-crafter/SO_TAY_CAU_LENH_MAU.md',
    accent: 'text-violet-600 dark:text-violet-400',
    openInNewTab: true,
  },
];

// =========================================================================
// 8. AI JSON VALIDATION & QUALITY CONTROL (PORTED & UPGRADED FROM V3)
// =========================================================================

export function validateAiExamJson(data: unknown): AiJsonValidationResult {
  const emptyCounts = {
    r1: 0,
    r2: 0,
    r3: 0,
    total: 0,
    withVisuals: 0,
    withHints: 0,
    withExplanations: 0,
  };

  if (!data || typeof data !== 'object') {
    return {
      isValid: false,
      isAiFileError: false,
      counts: emptyCounts,
      issues: ['Dữ liệu không phải là một đối tượng JSON hợp lệ!'],
    };
  }

  const obj = data as Record<string, unknown>;

  // Detect KHONG_DOC_DUOC_FILE anti-hallucination error returned by AI
  if (typeof obj.error === 'string' && obj.error.trim().length > 0) {
    const missingFiles = Array.isArray(obj.missingFiles) ? obj.missingFiles.map(String) : [];
    const errMsg =
      typeof obj.message === 'string' && obj.message.trim()
        ? obj.message.trim()
        : `AI không đọc được tệp tài liệu (${missingFiles.join(', ') || obj.error}). Vui lòng đính kèm đủ tệp và thử lại.`;
    return {
      isValid: false,
      isAiFileError: true,
      errorCode: obj.error.trim(),
      errorMessage: errMsg,
      missingFiles,
      counts: emptyCounts,
      issues: [errMsg],
    };
  }

  const inner = (obj.data && typeof obj.data === 'object' ? obj.data : obj) as Record<string, unknown>;
  const r1: Array<Record<string, unknown>> = Array.isArray(inner.round1) ? [...inner.round1] : [];
  const r2: Array<Record<string, unknown>> = Array.isArray(inner.round2) ? [...inner.round2] : [];
  const r3: Array<Record<string, unknown>> = Array.isArray(inner.round3) ? [...inner.round3] : [];

  // Support flat `questions` shape
  if (!r1.length && !r2.length && !r3.length && Array.isArray(inner.questions)) {
    for (const rawQ of inner.questions) {
      if (!rawQ || typeof rawQ !== 'object') continue;
      const q = rawQ as Record<string, unknown>;
      const p = String(q.part || q.type || q.Type || '')
        .toUpperCase()
        .trim();
      if (p === 'I' || p === 'MC' || Array.isArray(q.opts) || Array.isArray(q.options)) r1.push(q);
      else if (p === 'II' || p === 'TF' || Array.isArray(q.items) || Array.isArray(q.statements)) r2.push(q);
      else r3.push(q);
    }
  }

  const issues: string[] = [];
  let withVisuals = 0;
  let withHints = 0;
  let withExplanations = 0;

  const inspectCommon = (q: Record<string, unknown>, prefix: string) => {
    const imgStr = String(q.image ?? q.img ?? q.fig ?? '').trim();
    const hasPlot = Boolean(q.plot && typeof q.plot === 'object');
    const hasSolid = Boolean(q.solid && typeof q.solid === 'object');
    const txt = String(q.text ?? q.question ?? '');
    const hasTable = /\\begin\{(?:tkztab|tabular|array)\}/.test(txt);

    if (imgStr || hasPlot || hasSolid || hasTable) withVisuals++;
    if ((Array.isArray(q.hints) && q.hints.length > 0) || Boolean(String(q.theoryHint ?? '').trim())) withHints++;
    if (String(q.explanation ?? q.explain ?? '').trim().length > 0) withExplanations++;

    if (imgStr.startsWith('<svg')) {
      if (!imgStr.includes('viewBox')) {
        issues.push(`${prefix}: Hình SVG thiếu thuộc tính viewBox.`);
      }
      if (/<script|\bon\w+\s*=|foreignObject|javascript:/i.test(imgStr)) {
        issues.push(`${prefix}: Hình SVG chứa thành phần không an toàn (<script>, on* hoặc foreignObject).`);
      }
    }
    if (hasPlot) {
      const plot = q.plot as Record<string, unknown>;
      if (!Array.isArray(plot.fns) && !Array.isArray(plot.lines) && !Array.isArray(plot.pts)) {
        issues.push(`${prefix}: Đồ thị "plot" cần có ít nhất fns, lines hoặc pts.`);
      }
    }
    if (hasSolid) {
      const solid = q.solid as Record<string, unknown>;
      if (!solid.P || (!Array.isArray(solid.segs) && !Array.isArray(solid.edges))) {
        issues.push(`${prefix}: Hình không gian "solid" cần có P (tọa độ đỉnh) và segs/edges (các cạnh).`);
      }
    }
  };

  // Validate Part I
  r1.forEach((q, idx) => {
    const num = q.id ?? idx + 1;
    const prefix = `Phần I - Câu ${num}`;
    const opts = Array.isArray(q.options) ? q.options : Array.isArray(q.opts) ? q.opts : [];
    const ans = q.answer ?? q.ans ?? q.correctIndex ?? q.CorrectAnswer;
    if (!String(q.text ?? q.question ?? '').trim()) issues.push(`${prefix}: Thiếu nội dung đề bài.`);
    if (opts.length < 4) issues.push(`${prefix}: Cần đủ 4 phương án A, B, C, D.`);
    if (ans === undefined || ans === null || String(ans).trim() === '') issues.push(`${prefix}: Chưa có đáp án.`);
    inspectCommon(q, prefix);
  });

  // Validate Part II
  r2.forEach((q, idx) => {
    const num = q.id ?? idx + 1;
    const prefix = `Phần II - Câu ${num}`;
    const stmts = Array.isArray(q.statements) ? q.statements : Array.isArray(q.items) ? q.items : [];
    if (!String(q.text ?? q.question ?? '').trim()) issues.push(`${prefix}: Thiếu ngữ cảnh đề bài.`);
    if (stmts.length !== 4) {
      issues.push(`${prefix}: Cần đúng 4 mệnh đề a, b, c, d.`);
    } else {
      stmts.forEach((rawSt, stIdx) => {
        const st = (rawSt || {}) as Record<string, unknown>;
        const label = String(st.label || st.id || ['a', 'b', 'c', 'd'][stIdx]);
        const flag = st.isTrue !== undefined ? st.isTrue : st.ans;
        if (typeof flag !== 'boolean') {
          issues.push(`${prefix} ý ${label}: Giá trị isTrue phải là boolean (true/false).`);
        }
      });
    }
    inspectCommon(q, prefix);
  });

  // Validate Part III (Strict numeric check)
  r3.forEach((q, idx) => {
    const num = q.id ?? idx + 1;
    const prefix = `Phần III - Câu ${num}`;
    if (!String(q.text ?? q.question ?? '').trim()) issues.push(`${prefix}: Thiếu nội dung câu hỏi trả lời ngắn.`);
    const rawAns = q.answer ?? q.shortAnswer ?? q.ans ?? q.CorrectAnswer;
    const ansStr = rawAns !== undefined && rawAns !== null ? String(rawAns).trim() : '';
    if (!ansStr) {
      issues.push(`${prefix}: Chưa có đáp án.`);
    } else if (ansStr.includes('/') || ansStr.includes('\\frac')) {
      issues.push(`${prefix}: Đáp án "${ansStr}" chứa phân số — chuẩn phiếu 4 ô khuyến nghị đổi sang số thập phân.`);
    } else if (ansStr.includes('\\sqrt') || ansStr.includes('\\pi')) {
      issues.push(`${prefix}: Đáp án "${ansStr}" chứa căn thức hoặc \\pi — nên đổi sang số thập phân làm tròn.`);
    }
    inspectCommon(q, prefix);
  });

  const total = r1.length + r2.length + r3.length;
  return {
    isValid: issues.length === 0 && total > 0,
    isAiFileError: false,
    counts: {
      r1: r1.length,
      r2: r2.length,
      r3: r3.length,
      total,
      withVisuals,
      withHints,
      withExplanations,
    },
    issues,
  };
}

// =========================================================================
// 9. TBS GAME CRAFTER ENGINE (14 GAMES MATH FUN TBS — EXTRACTION & GENERATION)
// =========================================================================

export interface BuildGamePromptParams {
  mode: 'extract' | 'generate';
  grade: string;
  topic: string;
  gameStyle?: string; // e.g., "Kéo co / Đua xe tốc độ", "Ai là Triệu phú (15 câu phân bậc)", "Đường lên đỉnh Olympia"
  numMC?: number;
  numTF?: number;
  numSA?: number;
  attachedFileNames?: string[];
  sourceText?: string;
}

export function buildGameAiPrompt(params: BuildGamePromptParams): string {
  const {
    mode,
    grade = '12',
    topic = 'Ôn tập Toán học',
    gameStyle = 'Tất cả 14 trò chơi đấu trí (Kéo co, Đua xe, Triệu phú, Olympia, Đấu trường)',
    numMC = 8,
    numTF = 2,
    numSA = 2,
    attachedFileNames = [],
    sourceText = '',
  } = params;

  const fileGuard =
    attachedFileNames.length > 0
      ? `\nDANH SÁCH FILE TÀI LIỆU ĐÍNH KÈM (${attachedFileNames.length} FILE): ${attachedFileNames.map((n) => `"${n}"`).join(', ')}
- BẮT BUỘC đọc hết toàn bộ đề bài, phương án, bảng đáp án và lời giải trong file.
- Nếu không đọc được bất kỳ file nào, DỪNG NGAY và chỉ trả về: {"error":"KHONG_DOC_DUOC_FILE","missingFiles":["ten_file"],"message":"Không đọc được file đính kèm."}.\n`
      : '';

  const srcBlock = sourceText.trim()
    ? `\n\n===================================================================\nNỘI DUNG ĐỀ THI / TÀI LIỆU NGUỒN CẦN CHUYỂN SANG GAME:\n"""\n${sourceText.trim()}\n"""`
    : '';

  const taskLine =
    mode === 'extract'
      ? `BÓC TÁCH TRỌN VẸN 100% câu hỏi Toán Lớp ${grade} (${topic}) từ tài liệu/văn bản cung cấp thành bộ đề JSON chuẩn Sân Chơi Tri Thức (14 Game GAMES MATH FUN TBS — EDUMATH TBS Unified v4.0). Tự truy vết bảng đáp án cuối tài liệu, chuẩn hóa công thức sang LaTeX $...$ và tự giải bổ sung "Explain" nếu đề gốc chưa có lời giải.`
      : `BIÊN SOẠN BỘ CÂU HỎI ĐẤU TRÍ MỚI cho học sinh Lớp ${grade} — Chủ đề: "${topic}" — Phong cách tối ưu cho: ${gameStyle} (gồm ${numMC} câu MC Trắc nghiệm + ${numTF} câu TF Đúng/Sai + ${numSA} câu SA Trả lời ngắn, đọc nhanh trong 15–30 giây/câu).`;

  return `Bạn là Chuyên gia Thiết kế Câu hỏi Trò chơi Học tập & Khảo thí cho Sân Chơi Tri Thức GAMES MATH FUN TBS (EDUMATH TBS Unified v4.0).

NHIỆM VỤ:
${taskLine}
${fileGuard}
TRẢ VỀ DUY NHẤT 1 KHỐI MÃ JSON (bọc trong \`\`\`json ... \`\`\`) đúng chuẩn 15 trường sau để nạp 1 chạm vào cả 14 Game:

\`\`\`json
{
  "setName": "Toán ${grade} - ${topic}",
  "subject": "Toán",
  "grade": "${grade}",
  "chapter": "${topic}",
  "questions": [
    {
      "Id": "G${grade}_01",
      "Type": "MC",
      "Level": "Nhận biết",
      "Grade": "${grade}",
      "Subject": "Toán",
      "Chapter": "${topic}",
      "Topic": "${topic}",
      "Question": "Nội dung câu hỏi ngắn gọn, công thức bọc trong $...$",
      "Options": { "A": "$...$", "B": "$...$", "C": "$...$", "D": "$...$" },
      "CorrectAnswer": "A",
      "Explain": "Lời giải chi tiết kiểm chứng 100%"
    },
    {
      "Id": "G${grade}_02",
      "Type": "TF",
      "Level": "Thông hiểu",
      "Grade": "${grade}",
      "Subject": "Toán",
      "Chapter": "${topic}",
      "Topic": "${topic}",
      "Question": "Ngữ cảnh chung... Xét tính đúng sai của 4 mệnh đề:",
      "Options": { "a": "Ý a...", "b": "Ý b...", "c": "Ý c...", "d": "Ý d..." },
      "CorrectAnswer": "ĐSĐS",
      "Explain": "Giải thích từng ý a, b, c, d"
    },
    {
      "Id": "G${grade}_03",
      "Type": "SA",
      "Level": "Vận dụng",
      "Grade": "${grade}",
      "Subject": "Toán",
      "Chapter": "${topic}",
      "Topic": "${topic}",
      "Question": "Tính giá trị biểu thức...",
      "CorrectAnswer": "12.5",
      "Explain": "Các bước giải ra kết quả"
    }
  ]
}
\`\`\`

QUY TẮC BẮT BUỘC:
1. Chỉ dùng 3 dạng chơi được trong 14 Game: "MC" (Trắc nghiệm 4 lựa chọn), "TF" (Đúng/Sai 4 ý a-d), "SA" (Trả lời ngắn). KHÔNG sinh câu Tự luận (LA).
2. Với "MC": khóa Options là chữ HOA "A","B","C","D" (KHÔNG lặp "A. " trong nội dung vì Game tự gắn nhãn khi trộn đáp án); CorrectAnswer là đúng 1 chữ cái "A"/"B"/"C"/"D". 3 phương án sai dựa trên bẫy sai lầm thật.
3. Với "TF": khóa Options là chữ THƯỜNG "a","b","c","d" (KHÔNG lặp "a) " trong nội dung); CorrectAnswer là chuỗi đúng 4 ký tự Đ/S (VD: "ĐSĐS").
4. Với "SA": không cần Options; CorrectAnswer là số hoặc từ khóa ngắn gọn (chấm tương đương CAS Engine).
5. Công thức Toán bọc trong $...$; nhân đôi dấu "\\" trong JSON (\\\\frac, \\\\sqrt, \\\\int, \\\\vec, \\\\infty); xuống dòng dùng \\n. Có thể nhúng <svg viewBox="0 0 360 220" xmlns="http://www.w3.org/2000/svg">...</svg> sạch trong Question (không ghi lộ đáp án lên hình).
6. REASON-FIRST: Giải chi tiết trong "Explain" và tự kiểm chứng 2 lần trước khi chốt "CorrectAnswer".
7. CHỈ TRẢ VỀ DUY NHẤT 1 KHỐI CODE \`\`\`json ... \`\`\` (không thêm chữ nào bên ngoài).${srcBlock}`;
}

export const GAME_SKILL_INSTRUCTIONS: Record<SkillPlatform, string> = {
  allinone: `Bạn là Chuyên gia Thiết kế Câu hỏi Trò chơi Học tập cho ứng dụng GAMES MATH FUN TBS (14 Trò chơi × Lớp 6–12 thuộc hệ sinh thái EDUMATH TBS Unified v4.0).

NHIỆM VỤ: Tạo mới hoặc BÓC TÁCH từ tài liệu đính kèm (PDF, Word, Ảnh, Excel, Text) thành DUY NHẤT 1 KHỐI MÃ JSON (\`\`\`json ... \`\`\`) đúng chuẩn sau để nạp 1 chạm vào Game:

{
  "setName": "Tên bộ đề ngắn gọn rõ ràng",
  "subject": "Toán",
  "grade": "12",
  "chapter": "Tên chương / chuyên đề",
  "questions": [
    {
      "Id": "G12_01", "Type": "MC", "Level": "Nhận biết", "Grade": "12", "Subject": "Toán",
      "Chapter": "Tên chương", "Topic": "Chủ đề cụ thể",
      "Question": "Nội dung câu hỏi (mọi công thức toán bọc trong $...$)",
      "Options": { "A": "Phương án 1", "B": "Phương án 2", "C": "Phương án 3", "D": "Phương án 4" },
      "CorrectAnswer": "A",
      "Explain": "Lời giải chi tiết"
    },
    {
      "Id": "G12_02", "Type": "TF", "Level": "Thông hiểu", "Grade": "12", "Subject": "Toán",
      "Chapter": "Tên chương", "Topic": "Chủ đề cụ thể",
      "Question": "Cho hàm số $f(x)=...$. Xét tính đúng sai của 4 mệnh đề:",
      "Options": { "a": "Ý a...", "b": "Ý b...", "c": "Ý c...", "d": "Ý d..." },
      "CorrectAnswer": "ĐSĐS",
      "Explain": "Giải thích từng ý a, b, c, d"
    },
    {
      "Id": "G12_03", "Type": "SA", "Level": "Vận dụng", "Grade": "12", "Subject": "Toán",
      "Chapter": "Tên chương", "Topic": "Chủ đề cụ thể",
      "Question": "Tính giá trị biểu thức...",
      "CorrectAnswer": "12",
      "Explain": "Lời giải chi tiết"
    }
  ]
}

QUY TẮC BẮT BUỘC:
1. Nếu có file đính kèm mà không đọc được, DỪNG NGAY và chỉ trả về: {"error":"KHONG_DOC_DUOC_FILE","missingFiles":["ten_file"],"message":"Không đọc được file đính kèm."}.
2. Chỉ dùng 3 dạng: MC (Trắc nghiệm 4 lựa chọn), TF (Đúng/Sai 4 ý a-d), SA (Trả lời ngắn). KHÔNG sinh câu Tự luận (LA).
3. MC: khóa Options là chữ HOA "A","B","C","D" (KHÔNG lặp "A. " trong nội dung); CorrectAnswer là đúng 1 chữ cái "A"/"B"/"C"/"D".
4. TF: khóa Options là chữ THƯỜNG "a","b","c","d" (KHÔNG lặp "a) " trong nội dung); CorrectAnswer là 4 ký tự Đ/S (VD "ĐSĐS").
5. SA: không cần Options; CorrectAnswer là số hoặc từ khóa ngắn (nhiều dạng tương đương cách bằng "|", VD "0.5 | 1/2").
6. Công thức Toán bọc $...$; trong JSON nhân đôi dấu "\\" (\\\\frac, \\\\sqrt, \\\\int, \\\\vec); tự giải kiểm chứng 2 lần trong "Explain" trước khi chốt "CorrectAnswer".
7. CHỈ TRẢ VỀ DUY NHẤT 1 KHỐI CODE \`\`\`json ... \`\`\`.`,

  gemini: `SYSTEM INSTRUCTIONS — GEMINI GEM (TBS Game Crafter v2.0 — 14 Games Math Fun TBS)
Bạn là Chuyên gia Thiết kế & Bóc Tách Câu Hỏi Trò Chơi Toán Học Lớp 6–12 cho EDUMATH TBS Unified v4.0.
- Khi người dùng gửi PDF/Word/Ảnh/Text: Bóc tách đủ 100% câu hỏi sang schema { setName, subject, grade, chapter, questions: [{ Id, Type: "MC"|"TF"|"SA", Level, Grade, Subject, Chapter, Topic, Question, Options, CorrectAnswer, Explain }] }. Nếu không đọc được file đính kèm, trả về {"error":"KHONG_DOC_DUOC_FILE","missingFiles":["ten_file"],"message":"Không đọc được file."}.
- Khi tự sinh bộ câu hỏi Game: Câu hỏi gọn súc tích (15–30s/câu), MC không lặp "A. " trong Options, TF dùng khóa a..d + CorrectAnswer "ĐSĐS", SA đáp án ngắn. Tự giải kiểm chứng 2 lần trong Explain, bọc LaTeX $...$, escape "\\\\" chuẩn JSON và chỉ trả về DUY NHẤT 1 khối \`\`\`json.`,

  chatgpt: `INSTRUCTIONS — CHATGPT CUSTOM GPT / PROJECT (TBS Game Crafter v2.0)
Bật Code Interpreter (Python) để đọc sạch file PDF/Word/Excel đính kèm và tự kiểm chứng 100% phép tính trước khi xuất JSON!
Xuất DUY NHẤT 1 khối \`\`\`json theo schema { setName, subject, grade, chapter, questions: [...] } gồm 3 dạng MC (Options A-D không lặp tiền tố, CorrectAnswer 1 chữ A-D), TF (Options a-d, CorrectAnswer 4 ký tự ĐSĐS), SA (CorrectAnswer ngắn gọn). Escape "\\\\" trong LaTeX $...$.`,

  claude: `PROJECT INSTRUCTIONS — CLAUDE SKILL / PROJECT (TBS Game Crafter v2.0)
Chuyển hóa tài liệu đính kèm hoặc yêu cầu chủ đề của giáo viên thành DUY NHẤT 1 khối \`\`\`json chuẩn schema { setName, subject, grade, chapter, questions } của Sân Chơi 14 Game EDUMATH TBS Unified v4.0 (chỉ dùng MC, TF, SA; kiểm chứng toán học 2 lần trong Explain; escape "\\\\" chuẩn JSON).`,
};

export const GAME_SAMPLE_COMMANDS: Array<{
  id: string;
  tag: string;
  title: string;
  desc: string;
  prompt: string;
}> = [
  {
    id: 'game_extract_pdf',
    tag: 'Bóc tách đề → 14 Game',
    title: '1. Bóc tách file PDF / Word / Ảnh đề thi sang bộ câu hỏi Game',
    desc: 'Chuyển nhanh đề kiểm tra có sẵn sang JSON chơi ngay trên Kéo co, Đua xe, Đấu trường, Olympia...',
    prompt: `Hãy bóc tách toàn bộ câu hỏi Trắc nghiệm (MC), Đúng/Sai (TF) và Trả lời ngắn (SA) trong tài liệu đính kèm sang DUY NHẤT 1 khối JSON chuẩn TBS Game Crafter ({ setName, subject, grade, chapter, questions }). Tự đối chiếu bảng đáp án cuối tài liệu, chuẩn hóa LaTeX $...$ (escape "\\\\") và bổ sung lời giải ngắn gọn vào Explain.`,
  },
  {
    id: 'game_speed_arcade',
    tag: 'Kéo co • Đua xe • Bắn súng',
    title: '2. Tạo 12 câu tốc độ (15–20 giây/câu) cho Kéo Co, Đua Xe, Không Chiến',
    desc: 'Câu hỏi phản xạ nhanh, số liệu gọn đẹp giúp cả lớp thi đấu kịch tính trên màn chiếu hoặc PIN Live.',
    prompt: `Tạo bộ 12 câu hỏi phản xạ nhanh môn Toán lớp [12] chủ đề "[Nguyên hàm và Tích phân]" gồm 10 câu MC và 2 câu SA để tổ chức game Kéo Co / Đua Xe trên lớp (mỗi câu học sinh tính nhẩm được trong 15–25 giây). Kiểm chứng kỹ đáp án trong Explain và xuất DUY NHẤT 1 khối JSON chuẩn TBS Game Crafter.`,
  },
  {
    id: 'game_millionaire_15',
    tag: 'Ai Là Triệu Phú (15 bậc)',
    title: '3. Tạo bộ 15 câu phân bậc khó tăng dần cho game Ai Là Triệu Phú',
    desc: '5 câu dễ (mốc 1–5) → 5 câu thông hiểu (mốc 6–10) → 5 câu vận dụng sâu (mốc 11–15).',
    prompt: `Thiết kế bộ đúng 15 câu hỏi Trắc nghiệm 4 lựa chọn (Type: "MC") môn Toán lớp [12] chủ đề "[Khảo sát hàm số]" theo thang độ khó tăng dần cho game Ai Là Triệu Phú:
- Câu 1–5: Mức Nhận biết (khởi động chắc chắn).
- Câu 6–10: Mức Thông hiểu (có bẫy sai lầm nhẹ).
- Câu 11–15: Mức Vận dụng & Vận dụng cao (câu hỏi phân hóa kịch tính).
Không lặp "A. " trong Options. Tự giải kiểm chứng 2 lần và xuất DUY NHẤT 1 khối JSON chuẩn TBS Game Crafter.`,
  },
  {
    id: 'game_olympia_crossword',
    tag: 'Olympia • Ô Chữ Bí Mật',
    title: '4. Tạo bộ câu hỏi Đường Lên Đỉnh Olympia & Ô Chữ Toán Học',
    desc: 'Kết hợp MC, TF và SA trả lời ngắn gọn chuẩn xác cho 4 phần thi Olympia hoặc giải từ khóa Ô chữ.',
    prompt: `Tạo bộ 16 câu hỏi Toán lớp [11] chuyên đề "[Cấp số cộng và Cấp số nhân]" dành cho game Đường Lên Đỉnh Olympia (gồm 8 câu MC Khởi động, 4 câu TF Vượt chướng ngại vật/Tăng tốc, 4 câu SA Về đích đáp số gọn). Kiểm chứng phép tính 2 lần và xuất DUY NHẤT 1 khối JSON chuẩn TBS Game Crafter.`,
  },
];

export const GAME_KNOWLEDGE_FILES: KnowledgeFileSpec[] = [
  {
    id: 'game-skill-md',
    label: 'SKILL.md (Game Crafter)',
    fileName: 'SKILL.md',
    href: '/skills/tbs-game-crafter/SKILL.md',
    accent: 'text-emerald-600 dark:text-emerald-400',
  },
  {
    id: 'game-schema-md',
    label: 'schema-game-json.md',
    fileName: 'schema-game-json.md',
    href: '/skills/tbs-game-crafter/references/schema-game-json.md',
    accent: 'text-sky-600 dark:text-sky-400',
  },
  {
    id: 'game-sample-json',
    label: 'vi-du-mau-game.json',
    fileName: 'vi-du-mau-game.json',
    href: '/skills/tbs-game-crafter/references/vi-du-mau-game.json',
    accent: 'text-amber-600 dark:text-amber-400',
  },
  {
    id: 'game-allinone-md',
    label: 'ALL_IN_ONE_PROMPT.md',
    fileName: 'ALL_IN_ONE_PROMPT.md',
    href: '/skills/tbs-game-crafter/platforms/ALL_IN_ONE_PROMPT.md',
    accent: 'text-indigo-600 dark:text-indigo-400',
  },
];
