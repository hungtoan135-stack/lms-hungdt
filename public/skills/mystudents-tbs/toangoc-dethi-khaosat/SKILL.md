---
name: toangoc-dethi-khaosat
description: >-
  Soạn đề thi khảo sát đánh giá đầu vào, giữa đợt và cuối tháng (assessments) đồng bộ Chặng 3 và
  Báo cáo Tháng trong app MY STUDENTS TBS. Sử dụng khi giáo viên cần tạo đề kiểm tra 10-15 phút có
  câu hỏi chống bẫy và chấm tự động chính xác.
---

# Soạn Đề Thi Khảo sát & Chấm Tự động (`assessments`)

Skill thiết kế mảng `assessments` phục vụ **Chặng 3 (Thi Khảo sát Nghiêm túc)** và ghi điểm tự động vào **Báo cáo Nhiều Tháng** của `MY STUDENTS TBS`.

## Nguyên tắc Ra đề Giúp Học sinh Yếu Tiến bộ
- **Câu 1 tạo đà tâm lý**: Luôn đặt câu nhận biết mức nền tảng ở đầu đề để HS yếu có cảm giác làm được bài ngay.
- **Phương án nhiễu MCQ phản ánh bẫy thực tế**: 3 đáp án sai tương ứng đúng 3 lỗi sai thường gặp của kỹ năng `S01`–`S16` (quên đổi dấu, quên `2ab`, quên đổi chiều BPT khi chia số âm...).
- **Kết hợp câu `short` nhập tay số gọn**: Kiểm tra thực chất khả năng tự tính mà không đoán mò trắc nghiệm.
- **Không chèn thẻ HTML** vào `q` hay `options` (App tự escape HTML ở Chặng 3); dùng Unicode sạch (`x²`, `√`, `≤`, `≥`, `a/b`).
- Gắn rõ `period` theo định dạng chuẩn App (VD: `"Cuối Tháng 12/2026"`) và `durationMinutes` (10 hoặc 15).

## Kiểm định Schema
- Tham chiếu [app-schema-and-taxonomy.md](../mystudents-tbs-content-studio/references/app-schema-and-taxonomy.md).
- Chạy trình kiểm định trước khi giao đề:
  `python .agents/skills/mystudents-tbs-content-studio/scripts/validate_pack.py <file.json>`
