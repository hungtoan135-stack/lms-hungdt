---
name: toangoc-baitap-bacthang
description: >-
  Thiết kế bộ bài tập thực hành Toán chia 3 tầng bậc thang (Tầng A Bắt lỗi sai, Tầng B Điền khuyết
  từng bước có errorHint chẩn đoán, Tầng C Tự luyện chuẩn hóa) đồng bộ với Chặng 2 app MY STUDENTS TBS.
---

# Thiết kế Bộ Bài tập Thực hành 3 Tầng (`practiceDrills`)

Skill chuyên thiết kế mảng `practiceDrills` giúp học sinh yếu vượt tâm lý sợ bài trắng bằng khung điền từng bước.

## Cấu trúc 3 Tầng Bắt buộc
1. **Tầng A - Bắt lỗi sai**: Đưa bài giải sai điển hình của học sinh (như `-(x - 5) = -x - 5`, `(-3)² = -9`, `-2x = 6 ⇒ x = 8`), hỏi kết quả đúng hoặc chỗ sai cụ thể.
2. **Tầng B - Điền khuyết từng bước**: Bắt buộc dùng mảng `blanks`:
   `[{ "before": "...", "answer": "...", "after": "...", "errorHint": "Gợi ý sửa đúng lỗi sai ở bước này" }]`
   để App tô màu từng ô đúng/sai và lưu đúng bước sai vào **Sổ tay Phục thù Lỗi sai**.
3. **Tầng C - Tự luyện chuẩn hóa**: 2–3 câu số đẹp (nguyên hoặc phân số tối giản `a/b`) vừa sức để HS đạt `passScore: 7.0` mở khóa Chặng 3.

## Kiểm định Schema
- Tham chiếu quy tắc `isMathAnswerMatch` tại [app-schema-and-taxonomy.md](../mystudents-tbs-content-studio/references/app-schema-and-taxonomy.md) (mỗi ô 1 đáp số gọn, không dùng LaTeX `\frac`).
- Chạy trình kiểm định:
  `python .agents/skills/mystudents-tbs-content-studio/scripts/validate_pack.py <file.json>`
