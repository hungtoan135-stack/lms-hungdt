# Chuẩn Kiến thức, Sư phạm & JSON Schema cho MY STUDENTS TBS

## 1. Bản đồ 16 Vi kỹ năng Nền tảng (`S01` – `S16`)

| Mã | Tầng | Mảng kiến thức | Tên kỹ năng | Điều kiện tiên quyết | Lỗi sai kinh điển của HS yếu | Mẹo sư phạm chốt nhanh |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| `S01` | 0 | Số học & Dấu | Cộng trừ số nguyên & Quy tắc dấu ngoặc | — | `-5 - 3 = -2`; phá ngoặc `-(x - 4) = -x - 4` | Quy tắc **"Nợ tiền"**; trước ngoặc dấu `-` phải **đổi dấu tất cả** số bên trong |
| `S02` | 0 | Số học & Dấu | Phân số: Quy đồng, rút gọn & Cộng trừ | `S01` | Cộng tử + tử, mẫu + mẫu; gạch rút gọn tổng `(2x+4)/2 = x+4` | Cộng trừ **phải cùng mẫu**; chỉ rút gọn khi đã viết thành **TÍCH** |
| `S03` | 0 | Số học & Dấu | Lũy thừa & Thứ tự thực hiện phép tính | `S01` | `(-3)² = -9`; cộng trước nhân sau `3 + 2·5 = 25` | Ngoặc → Lũy thừa → Nhân/Chia → Cộng/Trừ; số âm mũ chẵn trong ngoặc luôn dương |
| `S04` | 1 | Phương trình | Chuyển vế đổi dấu & Giải PT bậc nhất `ax + b = c` | `S01, S02` | Chuyển vế quên đổi dấu; `-2x = 6 ⇒ x = 8` | **"Qua cầu đổi áo"**; bước cuối chia cho hệ số đứng trước `x` (giữ nguyên dấu) |
| `S05` | 1 | Đại số | Nhân đơn thức, đa thức & Thu gọn đồng dạng | `S01, S03` | Nhân phân phối quên hạng tử sau `2(x - 3) = 2x - 3` | Kẻ mũi tên từ số ngoài ngoặc tới **từng** hạng tử bên trong |
| `S06` | 1 | Đại số | 3 Hằng đẳng thức cốt lõi `(a±b)²`, `a² - b²` | `S05` | Quên `2ab`: `(x + 3)² = x² + 9` | Đếm đủ 3 hạng tử: `[Đầu²] ± [2·Đầu·Cuối] + [Cuối²]` |
| `S07` | 1 | Đại số | Phân tích đa thức thành nhân tử (NTC & HĐT) | `S05, S06` | Rút `x² + x = x(x + 0)` | Khi rút hết cả hạng tử, trong ngoặc còn số **1** |
| `S08` | 2 | Đại số | Căn bậc hai & Đưa thừa số ra ngoài dấu căn | `S03, S01` | Tách căn của tổng `√(9 + 16) = 3 + 4 = 7` | Chỉ tách được căn của **TÍCH** hoặc **THƯƠNG**; không tách tổng/hiệu |
| `S09` | 2 | Phương trình | Giải Hệ PT bậc nhất 2 ẩn (Thế / Cộng đại số) | `S04, S01` | Nhân 1 phương trình nhưng quên nhân vế phải | Hệ số cùng dấu thì **TRỪ**, trái dấu thì **CỘNG** |
| `S10` | 2 | Phương trình | Giải Phương trình bậc hai & Công thức `Δ` | `S01, S03, S08` | Tính `b²` với `b = -5` ra `-25` | Luôn đóng ngoặc khi bình phương số âm: `(-5)² = 25` |
| `S11` | 2 | Hàm số | Hàm số bậc nhất `y = ax + b` & Vẽ đồ thị | `S04` | Nhầm giao `Ox` (`y = 0`) với `Oy` (`x = 0`) | Tọa độ luôn viết `(x trước ; y sau)`; cắt `Oy` thì `x = 0` |
| `S12` | 3 | Hình học | Góc, Đường thẳng song song & Tổng góc tam giác | `S01` | Nhầm tổng 3 góc tam giác = `360°` | Tổng 3 góc tam giác bằng `180°`; chữ `Z` là So le trong |
| `S13` | 3 | Hình học | Định lý Pytago & Tam giác đồng dạng (g.g) | `S02, S08, S12` | Nhầm cạnh huyền với cạnh góc vuông | `huyền² = vuông1² + vuông2²` |
| `S14` | 3 | Hình học | Tỉ số lượng giác (`sin, cos, tan`) tam giác vuông | `S13` | Nhầm cạnh đối và cạnh kề khi đổi góc nhọn | *"Sin Đối/Huyền, Cos Kề/Huyền, Tan Đối/Kề"* |
| `S15` | 3 | Phương trình | Bất phương trình bậc nhất & Xét dấu nhị thức | `S04` | Chia 2 vế cho số âm quên đổi chiều | Chia/nhân cho **SỐ ÂM** bắt buộc **QUAY NGƯỢC CHIỀU** dấu |
| `S16` | 3 | Hàm số | Hàm số bậc hai `y = ax² + bx + c` & Đỉnh Parabol | `S10, S11` | Quên dấu trừ trong `x_I = -b/(2a)` | Tính `x_I = -b/(2a)` trước, rồi thay `x_I` vào hàm số tìm `y_I` |

---

## 2. Quy tắc Định dạng Toán & Chấm Tự động (`isMathAnswerMatch`)

App `MY STUDENTS TBS` dùng hàm `normalizeMathStr()` + `isMathAnswerMatch(userRaw, expectedRaw, exactOnly)`:
1. **Không dùng LaTeX thô** (`\frac`, `\sqrt`, `$...$`): luôn dùng Unicode sạch (`²`, `³`, `√`, `−`, `≤`, `≥`, `×`, `·`, `⇒`, `a/b`).
2. **Đáp án nhập tay (`quickCheckAnswer`, `blanks[].answer`, `item.answer`, `short` answer)**:
   - Mỗi ô input chỉ hỏi **1 giá trị duy nhất** (ví dụ `-5`, `3`, `5/6`, `2x`, `-x+5`). Tuyệt đối tránh đáp án kiểu `"2 và 3"` trong ô đơn.
   - Với phân số cần giữ nguyên dạng tối giản hoặc biểu thức chữ (ví dụ `2x+3`), có thể đặt `"exactOnly": true` nếu cần so khớp chính xác chuỗi chuẩn hóa.
   - Học sinh nhập `x = 3` hoặc `3` đều tự khớp nếu đáp án chuẩn là `"3"`. Dấu phẩy thập phân `1,5` tự đổi thành `1.5`.
3. **HTML vs Plain Text**:
   - `supportLessons[].title/body/quickCheck` → App tự động escape HTML (`escapeHtml`), do đó dùng plain text + xuống dòng `\n` và dấu đầu dòng `•`.
   - `practiceDrills[].items[]` → hỗ trợ cả `promptHtml` (`<span class="math-expr">...</span>`) hoặc `prompt` (plain text). Nếu dùng `blanks`, mỗi ô có `{ "before": "...", "answer": "...", "after": "...", "errorHint": "..." }`.
   - `assessments[].questions[]` → App escape HTML cho `q` và `options`, nên luôn viết **plain text + Unicode Toán**, KHÔNG chèn thẻ HTML vào câu hỏi/đáp án đề thi.

---

## 3. Schema chuẩn `toangoc-content-pack` (Tương thích 100% `importSkillPackJson`)

```json
{
  "packType": "toangoc-content-pack",
  "packName": "Goi_VaGoc_Thang12_Lop9",
  "version": "2.0",
  "targetMonth": "12/2026",
  "targetStage": 2,
  "supportLessons": [
    {
      "id": "ls-pack-1",
      "skillId": "S01",
      "type": "Mẹo nhớ nhanh",
      "title": "Tiêu đề ngắn gọn tập trung 1 quy tắc cốt lõi",
      "body": "• Điểm chốt 1 (ẩn dụ dễ nhớ)\n• Điểm chốt 2 (tránh bẫy)\n• Ví dụ mẫu: 5 - (5 - 2) = 5 - 5 + 2 = 2.",
      "quickCheck": "Tính nhanh: 6 - (6 + 3) = ?",
      "quickCheckAnswer": "-3"
    }
  ],
  "practiceDrills": [
    {
      "id": "dr-pack-1",
      "title": "Thực hành 3 tầng: ...",
      "skillId": "S04",
      "grade": "9",
      "passScore": 7.0,
      "items": [
        {
          "tier": "Tầng A - Bắt lỗi sai",
          "prompt": "Bạn An giải 2x - 6 = 0 ⇒ 2x = -6 ⇒ x = -3. Kết quả đúng của x là:",
          "hint": "Chuyển -6 sang vế phải phải đổi thành +6.",
          "answer": "3"
        },
        {
          "tier": "Tầng B - Điền khuyết từng bước",
          "promptHtml": "Giải từng bước PT: <span class=\"math-expr\">-3x + 12 = 0</span>",
          "hint": "Chuyển +12 thành -12 rồi chia hai vế cho -3.",
          "blanks": [
            { "before": "-3x = ", "answer": "-12", "after": "", "errorHint": "Chuyển +12 qua dấu '=' phải đổi thành -12." },
            { "before": "⇒ x = ", "answer": "4", "after": "", "errorHint": "Lấy -12 chia cho -3 (âm chia âm ra dương)." }
          ],
          "answer": "4"
        },
        {
          "tier": "Tầng C - Tự luyện chuẩn hóa",
          "prompt": "Tìm x biết: 4x - 20 = 0",
          "hint": "4x = 20 ⇒ x = 20 : 4.",
          "answer": "5"
        }
      ]
    }
  ],
  "assessments": [
    {
      "id": "as-pack-1",
      "title": "Đề Khảo sát Cuối Tháng 12/2026 — Chuyên đề ...",
      "period": "Cuối Tháng 12/2026",
      "grade": "9",
      "skillId": "S04",
      "duration": "15 phút",
      "durationMinutes": 15,
      "questions": [
        { "q": "Câu 1...", "type": "mcq", "options": ["A1", "A2", "A3", "A4"], "answer": "A1" },
        { "q": "Câu 2...", "type": "short", "options": [], "answer": "3" }
      ]
    }
  ]
}
```
