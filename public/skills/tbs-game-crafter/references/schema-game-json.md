# Đặc Tả Schema JSON Chuẩn Sân Chơi Tri Thức (GAMES MATH FUN TBS)

Tài liệu này mô tả chính xác cấu trúc JSON mà bộ nhập (`assets/js/core/importer.js`) và bộ máy câu hỏi (`assets/js/core/quiz.js`) của **GAMES MATH FUN TBS** sử dụng.

---

## 1. Cấu trúc Object gốc (Khuyên dùng)

```json
{
  "setName": "Tên bộ đề hiển thị trong Game (VD: Toán 12 - Đạo hàm - 15 câu)",
  "subject": "Toán",
  "grade": "12",
  "chapter": "Ứng dụng đạo hàm",
  "questions": [ ... ]
}
```

- `setName` *(tuỳ chọn nhưng rất nên có)*: Khi giáo viên dán JSON vào Game, ô **Tự động tạo Bộ đề** sẽ điền sẵn tên này để lưu ngay thành 1 bộ đề riêng biệt.
- `subject`, `grade`, `chapter` *(tuỳ chọn)*: Giá trị mặc định tự động gán cho các câu hỏi bên trong nếu câu đó để trống.
- `questions` *(bắt buộc)*: Mảng các đối tượng câu hỏi.

*(Lưu ý: Hệ thống cũng chấp nhận mảng JSON thuần `[ { ... }, { ... } ]` không bọc object ngoài.)*

---

## 2. Cấu trúc từng câu hỏi (15 trường chuẩn)

| Trường | Bắt buộc | Kiểu | Mô tả & Quy tắc |
|---|---|---|---|
| `Id` | Khuyên dùng | `string` | Mã duy nhất của câu (VD: `"G12_DH_01"`). Nếu trùng `Id` cũ sẽ ghi đè khi bật tùy chọn ghi đè. |
| `Type` | **Có** | `string` | Một trong 3 giá trị chơi được: `"MC"` (Trắc nghiệm), `"TF"` (Đúng/Sai), `"SA"` (Trả lời ngắn). |
| `Level` | Khuyên dùng | `string` | `"Nhận biết"`, `"Thông hiểu"`, `"Vận dụng"`, hoặc `"Vận dụng cao"`. |
| `Grade` | Khuyên dùng | `string` | Khối lớp, VD: `"10"`, `"11"`, `"12"`, `"9"`, ... |
| `Subject` | Khuyên dùng | `string` | Môn học, VD: `"Toán"`, `"Vật lí"`, `"Hóa học"`, `"Tin học"`, ... |
| `Chapter` | Khuyên dùng | `string` | Tên chương / chuyên đề lớn. |
| `Topic` | Tuỳ chọn | `string` | Tên bài học / dạng toán cụ thể. |
| `Question` | **Có** | `string` | Nội dung câu hỏi. Hỗ trợ KaTeX (`$...$`, `$$...$$`), xuống dòng (`\n`), ảnh URL hoặc `<svg ...>...</svg>` inline. |
| `Options` | Có với `MC`/`TF` | `object` | Với `MC`: `{ "A": "...", "B": "...", "C": "...", "D": "..." }`.<br>Với `TF`: `{ "a": "...", "b": "...", "c": "...", "d": "..." }`.<br>Với `SA`: bỏ trống hoặc `{}`. |
| `CorrectAnswer` | **Có** | `string` | Với `MC`: `"A"` / `"B"` / `"C"` / `"D"`.<br>Với `TF`: chuỗi 4 ký tự `"ĐSĐS"` (`Đ` = Đúng, `S` = Sai).<br>Với `SA`: đáp án ngắn (nhiều đáp án tương đương ngăn cách bằng `\|`, VD `"0.5 \| 1/2"`). |
| `Explain` | Khuyên dùng | `string` | Lời giải chi tiết (hiện khi giáo viên bật "Hiện lời giải"). Hỗ trợ KaTeX và `\n`. |

---

## 3. Các lỗi thường gặp cần tránh

1. **Quên nhân đôi dấu `\` trong LaTeX**:
   - ❌ Sai: `"\frac{1}{2}"` (JSON hiểu `\f` là ký tự form-feed!)
   - ✅ Đúng: `"\\frac{1}{2}"`
2. **Lặp nhãn `A.` / `a)` trong `Options`**:
   - ❌ Sai: `"Options": { "A": "A. $x = 1$" }` (khi Game trộn phương án sẽ hiện thành `B. A. x = 1`)
   - ✅ Đúng: `"Options": { "A": "$x = 1$" }`
3. **Ghi cả nội dung vào `CorrectAnswer` của `MC`**:
   - ❌ Sai: `"CorrectAnswer": "A. $x = 1$"`
   - ✅ Đúng: `"CorrectAnswer": "A"`
4. **Dùng dạng `LA` (Tự luận)**:
   - Game chỉ chấm tự động `MC`, `TF`, `SA`. Không sinh câu `LA`.
5. **Chèn mã độc / script trong SVG**:
   - Chỉ dùng SVG thuần (`<svg viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg">...</svg>`), không `<script>`, không `onload`/`onclick`.
