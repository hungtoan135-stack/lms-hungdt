---
name: mystudents-tbs-content-studio
description: >-
  Thiết kế trọn bộ học liệu sư phạm cho học sinh yếu Toán trung học (lớp 6-12) đồng bộ 100%
  với ứng dụng MY STUDENTS TBS (hotrohocsinh.html). Kích hoạt khi giáo viên/Admin muốn tạo
  gói Skill (.json) gồm Thẻ Vá gốc 5 phút, Bộ Thực hành 3 tầng có bước điền khuyết chẩn đoán,
  Đề Khảo sát cuối tháng/đầu vào, hoặc lập kế hoạch can thiệp nhiều tháng vượt chướng ngại.
---

# MY STUDENTS TBS Content & Pedagogy Studio

Skill chuyên gia dành cho Tổ Toán Thanh Bình School (`MY STUDENTS TBS`) nhằm sản xuất nội dung **đánh trúng gốc rễ lỗ hổng học sinh yếu** và **nhập thẳng không lỗi vào app** qua nút `Nạp Skill (.json)`.

## Triết lý Sư phạm cho Học sinh Mất gốc
1. **Đi từ gốc rễ (`S01` -> `S16`)**: Luôn kiểm tra kỹ năng tiên quyết trong [app-schema-and-taxonomy.md](./references/app-schema-and-taxonomy.md) trước khi dạy kiến thức lớp trên (VD: HS yếu `S10` PT bậc hai thường đứt ở `S01` dấu trừ và `S03` bình phương số âm).
2. **Giảm tải nhận thức — 1 thẻ 1 quy tắc**: Thẻ kiến thức ngắn ≤ 5 dòng, có ẩn dụ trực quan (*"Nợ tiền"*, *"Qua cầu đổi áo"*) và ví dụ số nhỏ dễ nhẩm.
3. **Bắc cầu tự tin theo 3 tầng**:
   - **Tầng A**: Bắt bệnh lỗi sai kinh điển (HS đóng vai "thầy cô" chấm bài bạn để vượt sợ hãi).
   - **Tầng B**: Điền khuyết từng bước (`blanks`) có `errorHint` chỉ đúng chỗ vấp ở từng ô.
   - **Tầng C**: Tự luyện chuẩn hóa với số đẹp trước khi vào đề khảo sát Chặng 3.
4. **Theo dõi tiến trình dài hạn nhiều tháng (`09/2026`–`05/2027`)**: Mỗi gói nội dung nên gắn rõ `targetMonth` và `period` (VD: `"Cuối Tháng 12/2026"`) để khớp sổ chốt báo cáo tháng và 4 Chặng vượt chướng ngại.

## Quy trình Tạo Gói Nội dung Chuẩn App

1. **Xác định mục tiêu**: Hỏi hoặc xác định khối lớp (`8–12`), mã kỹ năng trọng tâm (`S01`–`S16`), chặng hiện tại (`1–4`), và kỳ tháng (`MM/YYYY`).
2. **Đọc tài liệu chuẩn**: Tham khảo [app-schema-and-taxonomy.md](./references/app-schema-and-taxonomy.md) và ví dụ mẫu [sample-tbs-pack.json](./examples/sample-tbs-pack.json) để dùng đúng Unicode toán học (`x²`, `√`, `≤`, `a/b`), tránh LaTeX thô (`\frac`, `\sqrt`).
3. **Soạn đủ 3 thành phần đồng bộ trong `toangoc-content-pack`**:
   - `supportLessons`: mỗi thẻ bắt buộc có `quickCheck` và `quickCheckAnswer` (1 giá trị duy nhất) để học sinh mở khóa được Chặng 2.
   - `practiceDrills`: `passScore` mặc định `7.0`; có đủ Tầng A, Tầng B (`blanks` kèm `errorHint` cụ thể cho từng ô) và Tầng C.
   - `assessments`: câu `mcq` có 4 lựa chọn trong đó đáp án sai phản ánh đúng các bẫy lỗi sai hay gặp của HS yếu; câu `short` chỉ nhập 1 giá trị gọn; **không chèn thẻ HTML** trong `q` và `options`.
4. **Kiểm định tự động trước khi giao giáo viên** (BẮT BUỘC):
   - Lưu file JSON vào workspace (hoặc scratch) và chạy trình kiểm tra:
     ```bash
     python .agents/skills/mystudents-tbs-content-studio/scripts/validate_pack.py <duong-dan-file.json>
     ```
   - Chỉ bàn giao file JSON khi lệnh trả về `VALIDATION_PASSED` (0 error).
5. **Hướng dẫn nhập vào App**: Nhắc giáo viên bấm nút **Nạp Skill** trên thanh tiêu đề **MY STUDENTS TBS** (hoặc trong tab `Quản lý Học sinh` / `Nội dung & KT`), chọn tệp `.json` vừa tạo, rồi đẩy **Cloud Sync** nếu muốn đồng bộ cho cả Tổ Toán.
