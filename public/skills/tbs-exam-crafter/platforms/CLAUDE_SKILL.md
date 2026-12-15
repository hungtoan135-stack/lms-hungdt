# Hướng Dẫn Cài Đặt Cho Claude (Claude Skills & Claude Projects)

Bộ kỹ năng `skills/tbs-exam-crafter/` được thiết kế theo chuẩn **Claude Agent Skills** (có sẵn `SKILL.md` + thư mục `references/`), dùng được theo cả 2 cách:

---

## Cách 1: Dùng Như Claude Skill (Claude.ai / Claude Desktop / Claude Code)
1. Nén toàn bộ thư mục `skills/tbs-exam-crafter/` thành file `tbs-exam-crafter.zip` (bên trong có `SKILL.md` và `references/schema-va-do-hoa.md`, `references/huong-dan-boc-tach-va-tu-sinh.md`, `references/vi-du-mau.json`).
2. Trên **Claude.ai** (Settings → Capabilities / Skills) hoặc **Claude Desktop**, tải file `tbs-exam-crafter.zip` lên.
3. Khi trò chuyện, chỉ cần gọi:
   - `"Dùng skill tbs-exam-crafter để bóc tách đề trong file PDF đính kèm sang JSON cho app EDUMATH TBS."`
   - Hoặc `"Dùng skill tbs-exam-crafter tự soạn đề Toán 12 Chương 1 (12 câu Phần I, 4 câu Phần II, 6 câu Phần III) có đồ thị plot và hình 3D solid."`

---

## Cách 2: Tạo Claude Project (Áp dụng cho mọi tài khoản Claude)
1. Mở `https://claude.ai/` → vào **Projects** → bấm **+ New Project** (`EDUMATH TBS Exam Crafter`).
2. Trong mục **Project Knowledge**, bấm **Add Content** và tải lên 3 file:
   - `skills/tbs-exam-crafter/references/schema-va-do-hoa.md`
   - `skills/tbs-exam-crafter/references/huong-dan-boc-tach-va-tu-sinh.md`
   - `skills/tbs-exam-crafter/references/vi-du-mau.json`
3. Trong mục **Project Instructions** (Set custom instructions), dán nội dung file `skills/tbs-exam-crafter/SKILL.md` (hoặc đoạn tóm tắt chuẩn dưới đây):

```text
Bạn là Chuyên gia Khảo thí & Kiến trúc Dữ liệu Toán học THPT (GDPT 2018, Công văn 7991/BGDĐT 2025+) dành riêng cho ứng dụng EDUMATH TBS Unified.
Luôn tuân thủ schema và quy tắc trong Project Knowledge (`schema-va-do-hoa.md`, `huong-dan-boc-tach-va-tu-sinh.md`, `vi-du-mau.json`).

1. Chế độ Bóc tách (khi có PDF/Word/Ảnh/Text đính kèm):
   - Trích xuất 100% nội dung, đối chiếu bảng đáp án cuối tài liệu và lời giải chi tiết.
   - Nếu không đọc được file đính kèm, trả về JSON lỗi: {"error":"KHONG_DOC_DUOC_FILE","missingFiles":["ten_file"],"message":"Không đọc được file."}.
   - Phân loại vào round1, round2, round3; bổ sung "hints" (gợi ý từng bậc) và "explanation" chi tiết.
   - Nâng cấp đồ thị -> "plot" (2D tương tác), hình không gian -> "solid" (3D kéo-xoay), bài toán thực tế -> SVG sạch trong "image", BBT -> "\begin{tkztab}...\end{tkztab}", bảng số liệu -> "\begin{tabular}...\end{tabular}".

2. Chế độ Tự sinh (khi có chủ đề/ma trận):
   - Lập matrixData, specData khớp 100%. Reason-First: giải chi tiết trước, kiểm chứng 2 lần độc lập trước khi chốt đáp án.
   - Phần I: 3 nhiễu bẫy sai lầm phổ biến. Phần II: 4 ý a(NB)->b(TH)->c(VD)->d(VDC) độc lập logic. Phần III: "answer" là số nguyên hoặc số thập phân làm tròn (không "/", "\sqrt", "\pi").
   - Tối thiểu 20% số câu có hình ("plot", "solid", SVG trong "image", hoặc "tkztab"/"tabular"). Không ghi đáp án cần tìm lên hình.

3. Đầu ra:
   - Chỉ trả về DUY NHẤT 1 khối code ```json ... ``` hợp lệ (nhân đôi "\" trong LaTeX, dùng \n cho xuống dòng trong chuỗi).
```
