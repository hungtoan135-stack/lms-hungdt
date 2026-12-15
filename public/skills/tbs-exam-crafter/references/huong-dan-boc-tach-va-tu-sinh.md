# Quy Trình Bóc Tách Tài Liệu & Tự Sinh Đề Chuẩn Xác

## 1. Quy Trình Bóc Tách Đề Thi (Chế độ A)

Áp dụng khi giáo viên dán văn bản đề thi hoặc tải lên file PDF / Word / Ảnh / HTML:

1. **Kiểm tra khả năng đọc tài liệu**:
   - Đọc toàn bộ các trang của tài liệu đính kèm (kể cả phần bảng đáp án và hướng dẫn giải ở cuối).
   - Nếu có tên file được yêu cầu nhưng file không đính kèm hoặc không đọc được nội dung -> trả về JSON báo lỗi `KHONG_DOC_DUOC_FILE` ngay, tuyệt đối không bịa đề.
2. **Phân tách & Ánh xạ đúng 3 phần**:
   - Nhận diện các tiêu đề `PHẦN I` (MCQ 4 lựa chọn) -> `round1`; `PHẦN II` (Đúng/Sai 4 ý a, b, c, d) -> `round2`; `PHẦN III` (Trả lời ngắn) -> `round3`.
   - Nếu đề gốc có câu tự luận hoặc thiếu phân mục rõ ràng, phân loại theo hình thức câu hỏi (4 phương án -> `round1`, 4 mệnh đề Đúng/Sai -> `round2`, yêu cầu tính ra số -> `round3`).
3. **Truy vết Đáp án & Lời giải**:
   - Đối chiếu bảng đáp án ở cuối tài liệu để điền đúng `answer` (Phần I, III) và `isTrue` cho từng ý `a, b, c, d` (Phần II).
   - Trích xuất phần hướng dẫn giải tương ứng vào `explanation`. Nếu đề gốc chỉ có đáp án mà chưa có lời giải, tự giải chi tiết từng bước vào `explanation` và thêm 1–2 `hints` định hướng.
4. **Chuẩn hóa công thức & Đáp số**:
   - Mọi công thức toán học đưa vào `$...$` hoặc `$$...$$`, sửa các lỗi mất dấu gạch chéo hoặc ký tự Unicode lỗi (`√` -> `\sqrt{...}`, `≤` -> `\le`, `≥` -> `\ge`, `≠` -> `\ne`).
   - Đáp án Phần III quy về số nguyên hoặc số thập phân làm tròn (VD `"0.75"` thay vì `"3/4"`).
5. **Nâng cấp hình minh họa**:
   - Giữ lại hình gốc nếu đã có SVG/ảnh rõ nét, HOẶC nâng cấp đồ thị hàm số thành `"plot"` (2D tương tác), hình không gian thành `"solid"` (3D kéo-xoay), bảng biến thiên thành `\begin{tkztab}...\end{tkztab}` (hoặc `\begin{array}`), bảng số liệu thành `\begin{tabular}...\end{tabular}`.
   - Nếu bài toán có bối cảnh thực tế nhưng đề thô bị thiếu hình, tự vẽ SVG minh họa sạch (tuân thủ bảo mật & không lộ đáp số) đưa vào `"image"`.

---

## 2. Quy Trình Tự Sinh Đề Thi (Chế độ B)

Áp dụng khi giáo viên chỉ cung cấp môn, khối lớp, chuyên đề, ma trận hoặc mục tiêu bài ôn:

### Bước 1: Thiết kế Ma trận & Dàn ý Trực quan
- Xác định số câu từng phần (`round1`, `round2`, `round3`) và mức độ nhận thức (`Nhận biết`, `Thông hiểu`, `Vận dụng`, `Vận dụng cao`).
- Đánh dấu ngay ít nhất **20% tổng số câu** sẽ có hình minh họa/tương tác:
  - Hàm số / Tương giao / Tích phân / Tham số $m$ -> ưu tiên `"plot"` (có `slider`, `trace`, `steps`).
  - Hình không gian / Vectơ / $Oxyz$ -> ưu tiên `"solid"` (kéo-xoay 3D + `steps`).
  - Bài toán thực tế (tối ưu vỏ lon, phễu, cổng parabol, bể chứa, đường chạy, thang, vòng đu quay) -> vẽ SVG vector sạch trong `"image"`.
  - Câu hỏi đọc bảng biến thiên / thống kê ghép nhóm -> dùng `\begin{tkztab}...\end{tkztab}` hoặc `\begin{tabular}...\end{tabular}`.

### Bước 2: Biên soạn Reason-First & Tự giải kiểm chứng 2 lần
- Với mỗi câu hỏi:
  1. Lập đề bài rõ ràng, số liệu đẹp, đúng chuẩn thuật ngữ SGK GDPT 2018.
  2. Viết lời giải chi tiết từng bước trong `explanation` trước khi chốt `answer` / `isTrue`.
  3. **Kiểm chứng độc lập lần 2**: Thế ngược nghiệm/kết quả vào điều kiện ban đầu, kiểm tra đạo hàm/tích phân/biên độ; nếu có Python/Code Interpreter, viết đoạn kiểm tra nhanh để xác nhận 100% không sai số.
  4. Kiểm tra các phương án nhiễu Phần I: mỗi phương án sai phải phản ánh 1 lỗi sai thực tế của học sinh, không trùng lặp giá trị.
  5. Kiểm tra 4 ý Phần II: đi đúng bậc thang a (NB) -> b (TH) -> c (VD) -> d (VDC), độc lập logic, có đủ ý Đúng và ý Sai.
  6. Kiểm tra đáp án Phần III: chỉ là số nguyên hoặc số thập phân làm tròn, đề bài nêu rõ hàng làm tròn nếu là số vô tỉ.

### Bước 3: Bổ sung Gợi ý theo bậc (`hints`)
- Với các câu từ mức Thông hiểu trở lên (và toàn bộ câu Vận dụng / Thực tế), thêm mảng `"hints"` gồm 1–3 câu gợi ý ngắn:
  - Gợi ý 1: Nhắc công thức hoặc mô hình toán học cần lập.
  - Gợi ý 2: Gợi ý bước biến đổi trung gian hoặc lưu ý điều kiện/bẫy sai lầm.
  - Tuyệt đối không ghi thẳng kết quả cuối cùng trong `hints`.

### Bước 4: Tự Kiểm Định JSON Trước Khi Xuất
Checklist tự rà soát trước khi trả về khối ```` ```json ````:
- [ ] Chuỗi JSON parse hợp lệ (`\` nhân đôi thành `\\`, không xuống dòng vật lý trong string, không dấu phẩy thừa).
- [ ] Có đủ `round1`, `round2`, `round3` (mỗi phần đúng cấu trúc trường).
- [ ] `matrixData` và `specData` khớp số lượng câu thực tế.
- [ ] Tối thiểu 20% số câu có `plot`, `solid`, `image`, hoặc bảng `tkztab`/`tabular` (nếu là đề tự sinh).
- [ ] Tất cả SVG trong `image` có `viewBox`, ≥ 3 phần tử vẽ, không có `<script>`, `on*=`, hay chữ số đáp án bị lộ.
- [ ] Tất cả `answer` của `round3` là số nguyên hoặc số thập phân (không chứa `/`, `\frac`, `\sqrt`, `\pi`).
