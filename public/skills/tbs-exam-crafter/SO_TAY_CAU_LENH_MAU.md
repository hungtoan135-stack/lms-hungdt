# Sổ Tay Tiện Ích: Bộ Câu Lệnh Mẫu Sử Dụng Skill AI (Gemini / ChatGPT / Claude)

Tài liệu tiện ích dành riêng cho giáo viên sử dụng hệ thống **EDUMATH TBS** (*Math - IT DTH — Trường TH-THCS-THPT Thanh Bình*).  
Các câu lệnh dưới đây được thiết kế chuẩn xác cho bộ kỹ năng **TBS Exam Crafter (`tbs-exam-crafter`)** để xuất ra JSON nạp thẳng vào **Studio Giáo viên (`teacher.html`) → Nhập Đề / AI → Dán / Nạp File JSON**.

---

## Mẹo Dùng Nhanh Theo Từng Nền Tảng

- **Google Gemini (Gem):** Chọn mô hình **Gemini Thinking / Pro** nếu có; đính kèm file PDF/Word/Ảnh rồi dán câu lệnh mẫu bên dưới.
  - *Mẹo:* Nếu Gem hỏi *"chưa thấy 3 tệp Knowledge"*, hãy vào tab **Bộ Skill AI** trong App bấm **Copy Prompt Trọn Gói (1 File)** dán đè vào *Instructions*, hoặc tải 3 tệp trong `references/` lên mục *Knowledge* của Gem.
- **ChatGPT (Custom GPT / Project):** Bật **Code Interpreter & Data Analysis** và thêm vào cuối câu lệnh: *"Hãy chạy Python kiểm chứng lại toàn bộ phép tính trước khi xuất JSON"* để đảm bảo đáp án chính xác 100%.
- **Claude (Claude Project / Skill):** Có thể nén thư mục `skills/tbs-exam-crafter/` thành `tbs-exam-crafter.zip` tải lên mục **Skills**, hoặc tạo **Claude Project** + upload 3 tệp trong `references/`. Nên nhắc Claude xuất JSON dưới dạng Artifact hoặc 1 khối `json` duy nhất để copy nhanh.

---

## Nhóm 1 — Bóc Tách Đề Thi Có Sẵn (PDF, Word, Ảnh, Văn Bản)

### 1.1. Bóc tách trọn vẹn 1 đề thi đính kèm (chuẩn CV 7991)
> **Khi dùng:** Đã có file PDF/Word đề thi gồm Phần I, II, III (có thể kèm bảng đáp án hoặc lời giải ở cuối file).

```text
Hãy bóc tách toàn bộ đề thi trong tài liệu đính kèm thành DUY NHẤT 1 khối JSON chuẩn EDUMATH TBS (meta.author ghi "Math - IT DTH").
Yêu cầu:
1. Phân loại chính xác vào round1 (Phần I - MCQ), round2 (Phần II - Đúng/Sai 4 ý a,b,c,d), round3 (Phần III - Trả lời ngắn).
2. Tự đối chiếu bảng đáp án / lời giải ở cuối tài liệu; tự giải kiểm chứng lại 2 lần nếu tài liệu chưa có lời giải chi tiết.
3. Điền đầy đủ hints (2 gợi ý từng bậc không lộ đáp số) cho các câu Thông hiểu trở lên và explanation từng bước dễ hiểu.
4. Nâng cấp đồ thị hàm số sang JSON "plot" (2D), hình không gian/Oxyz sang JSON "solid" (3D kéo-xoay), bảng biến thiên sang \begin{tkztab}...\end{tkztab}, bảng số liệu sang \begin{tabular}...\end{tabular}.
5. Kiểm tra kỹ escape "\\" trong JSON và chỉ trả về duy nhất 1 khối code json.
```

### 1.2. Bóc tách nhanh từ ảnh chụp đề hoặc văn bản copy-paste thô
> **Khi dùng:** Chụp ảnh đề kiểm tra / đề cương giấy hoặc copy văn bản bị vỡ định dạng.

```text
Chuyển toàn bộ câu hỏi trong ảnh chụp / đoạn văn bản dưới đây sang JSON chuẩn EDUMATH TBS:
- Chuẩn hóa lại toàn bộ công thức Toán học sang LaTeX bọc $...$.
- Nếu ảnh có đồ thị hoặc bảng biến thiên, dựng lại bằng "plot" hoặc "\begin{tkztab}...\end{tkztab}".
- Nếu là bài toán thực tế có hình học phẳng/không gian, vẽ lại bằng SVG sạch trong "image" (có viewBox) hoặc "solid".
- Tự giải và điền đủ answer / isTrue, hints (2 bậc) và explanation chi tiết. Không bỏ sót câu nào.
```

---

## Nhóm 2 — Tự Sinh Đề Mới Theo Ma Trận Công Văn 7991

### 2.1. Sinh đề chuẩn cấu trúc 12-4-6 (45 phút / Kiểm tra định kì)
> **Khi dùng:** Cần soạn mới hoàn toàn một đề thi thử hoặc đề kiểm tra định kì. *(Thay nội dung trong `[...]` theo nhu cầu).*

```text
Hãy tự sinh 1 đề kiểm tra môn Toán lớp [12] chủ đề "[Ứng dụng đạo hàm để khảo sát và vẽ đồ thị hàm số]" theo cấu trúc Công văn 7991 (12 câu Phần I, 4 câu Phần II, 6 câu Phần III), xuất ra DUY NHẤT 1 khối JSON chuẩn EDUMATH TBS (author: "Math - IT DTH").
Yêu cầu chất lượng:
1. Lập đầy đủ "matrixData" và "specData" khớp 100% số câu và mức độ (Nhận biết / Thông hiểu / Vận dụng).
2. REASON-FIRST: Tự giải chi tiết trong "explanation" và kiểm chứng độc lập 2 lần trước khi chốt đáp án.
3. Phương án nhiễu (round1) thiết kế theo bẫy sai lầm thực tế của học sinh; Phần II (round2) 4 ý độc lập logic từ Nhận biết đến Vận dụng cao; Phần III (round3) đáp án là số nguyên hoặc số thập phân (ghi rõ quy tắc làm tròn trong đề).
4. Bắt buộc có ít nhất 2 câu dùng đồ thị 2D tương tác ("plot"), 2 câu dùng hình 3D kéo-xoay ("solid") hoặc SVG bài toán thực tế ("image"), và 2 câu dùng bảng biến thiên ("tkztab") hoặc bảng số liệu ("tabular").
5. Mọi câu Thông hiểu, Vận dụng phải có mảng "hints" (2-3 gợi ý từng bậc).
```

### 2.2. Sinh đề luyện tập nhanh 15 phút / Game Show (chỉ Trắc nghiệm & Trả lời ngắn)
> **Khi dùng:** Cần bộ đề ngắn 10 câu dùng cho ôn tập trên lớp hoặc game đấu trí.

```text
Tự sinh bộ câu hỏi ôn tập 15 phút môn Toán lớp [11], chuyên đề "[Quan hệ vuông góc trong không gian]", gồm 6 câu Phần I (round1) và 4 câu Phần III (round3), round2 để mảng rỗng [].
- Toàn bộ câu hỏi hình không gian bắt buộc có cấu hình "solid" (3D kéo-xoay) hoặc SVG rõ nét trong "image", KHÔNG ghi đáp số cần tìm lên hình.
- Thêm "hints" (2 bậc) cho từng câu và đảm bảo đáp số round3 là số nguyên hoặc thập phân gọn. Xuất 1 khối JSON chuẩn EDUMATH TBS.
```

---

## Nhóm 3 — Tạo Câu Hỏi Có Đồ Họa Tương Tác (2D, 3D, SVG, Bảng)

### 3.1. Tạo câu hỏi Đồ thị 2D tương tác có thanh trượt tham số `m` (`plot`)
> **Khi dùng:** Dạy tương giao, cực trị chứa tham số $m$, giá trị lớn nhất / nhỏ nhất.

```text
Hãy thiết kế [4] câu hỏi Toán [12] (2 câu round1, 1 câu round2, 1 câu round3) có đồ họa 2D tương tác "plot" để học sinh kéo thanh trượt tham số m và dò tọa độ trực tiếp trên App EDUMATH TBS.
Yêu cầu kỹ thuật cho "plot":
- Có "slider" (min, max, st, v0, show) điều khiển đường thẳng y = v hoặc họ hàm số.
- Có "trace" (expr hợp lệ JS như x*x*x-3*x) để học sinh chạm/kéo dò điểm trên đồ thị.
- Có "steps" (2-3 bước dựng hình từ hàm gốc -> cực trị -> đường cắt tham số).
- Cẩn thận không để lộ đáp số trên nhãn điểm. Xuất ra 1 khối JSON chuẩn EDUMATH TBS.
```

### 3.2. Tạo câu hỏi Hình không gian / Oxyz 3D kéo-xoay (`solid`)
> **Khi dùng:** Hình chóp, lăng trụ, góc giữa đường và mặt, khoảng cách, tọa độ $Oxyz$.

```text
Hãy soạn [4] câu hỏi Hình học không gian / Oxyz lớp [12] (2 câu round1, 1 câu round2, 1 câu round3) có mô hình 3D kéo-xoay "solid" chuẩn EDUMATH TBS.
Yêu cầu:
- Khai báo đầy đủ tọa độ đỉnh trong "P", các mặt phẳng trong "faces" theo đúng thứ tự vòng đỉnh để engine tự ẩn/hiện nét đứt khi xoay.
- Dùng "fills" tô mờ nhẹ mặt phẳng chính, "segs" nổi bật đường cao / góc / khoảng cách kèm "step" gắn với mảng "steps" (Dựng hình từng bước).
- Đảm bảo tính đúng góc/khoảng cách bằng công thức giải tích trước khi chốt đáp án. Xuất 1 khối JSON chuẩn EDUMATH TBS.
```

### 3.3. Tạo bài toán thực tế có hình vẽ SVG + Bảng số liệu ghép nhóm (`image` & `tabular`)
> **Khi dùng:** Bài toán tối ưu hình học, cổng parabol, mái vòm, mẫu số liệu ghép nhóm / xác suất có bảng.

```text
Tạo [3] câu hỏi Trả lời ngắn (round3) dạng bài toán thực tế ứng dụng [Tích phân tính diện tích / Tối ưu thể tích / Thống kê ghép nhóm] cho lớp [12].
- Câu 1 & 2: Dùng SVG sạch trong trường "image" (có viewBox="0 0 420 260", tô màu hiện đại, chú thích kích thước đề bài cho — KHÔNG ghi số đo đáp án).
- Câu 3: Dùng bảng "\begin{tabular}...\end{tabular}" đặt ngoài $...$ kèm dòng trống trên/dưới.
- Đáp án "answer" bắt buộc là số thập phân hoặc số nguyên (VD: "12.5"), đề bài ghi rõ quy cách làm tròn. Xuất 1 khối JSON chuẩn EDUMATH TBS.
```

---

## Nhóm 4 — Kiểm Định, Nâng Cấp & Xử Lý Sự Cố JSON

### 4.1. Nâng cấp đề JSON cũ (thêm Gợi ý theo bậc, Đồ họa 2D/3D & Kiểm tra đáp án)
> **Khi dùng:** Đã có sẵn file `.json` xuất từ App nhưng chưa có `hints`, chưa có hình tương tác hoặc nghi ngờ sai đáp án.

```text
Tôi gửi kèm dữ liệu JSON đề thi hiện tại. Hãy kiểm định và nâng cấp thành phiên bản hoàn chỉnh cho EDUMATH TBS:
1. Giải kiểm chứng lại 100% đáp án (answer / isTrue) và sửa nếu phát hiện sai sót toán học.
2. Bổ sung "hints" (2-3 gợi ý sư phạm từng bậc) cho mọi câu chưa có hints.
3. Chuyển các câu khảo sát hàm số, BBT, hình không gian sang "plot", "solid", hoặc "\begin{tkztab}...\end{tkztab}" phù hợp.
4. Giữ nguyên nội dung cốt lõi các câu không cần sửa và xuất lại DUY NHẤT 1 khối JSON hoàn chỉnh.
```

### 4.2. Câu lệnh nối tiếp khi AI xuất JSON quá dài bị cắt giữa chừng
> **Khi dùng:** Đề 22 câu dài khiến Gemini/ChatGPT dừng nửa chừng trước dấu `}`.

```text
Đầu ra JSON vừa rồi bị ngắt ở nửa chừng. Hãy viết TIẾP TỤC chính xác từ vị trí bị dừng để hoàn tất phần còn lại của JSON (không lặp lại phần đã xuất, đảm bảo đóng đủ ngoặc } và ]).
```

### 4.3. Câu lệnh nhắc AI khi hỏi lại về các tệp Knowledge (`references/`)
> **Khi dùng:** Gemini/Claude báo thiếu tệp `schema-va-do-hoa.md`, `huong-dan-boc-tach-va-tu-sinh.md`, `vi-du-mau.json` (khi chưa upload đủ 3 file).

```text
Hãy ưu tiên đối chiếu theo cấu trúc schema JSON chuẩn của hệ thống EDUMATH TBS Unified (meta, matrixData, specData, round1, round2, round3 kèm plot, solid, tkztab, tabular, hints) mà tôi đã cung cấp trong System Instructions để thực hiện ngay, không cần hỏi lại. Nếu bạn vẫn cần tệp tham chiếu đầy đủ, hãy báo rõ để tôi đính kèm thêm 3 tệp Knowledge.
```
