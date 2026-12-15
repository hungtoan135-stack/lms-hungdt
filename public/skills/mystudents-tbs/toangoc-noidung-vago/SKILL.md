---
name: toangoc-noidung-vago
description: >-
  Soạn thẻ kiến thức hỗ trợ vá gốc Toán 5 phút (supportLessons) tương thích hoàn toàn với app
  MY STUDENTS TBS. Sử dụng khi giáo viên yêu cầu soạn mẹo nhớ nhanh, cảnh báo lỗi sai hoặc ví dụ
  giải mẫu kèm câu tự kiểm tra nhanh (quickCheck + quickCheckAnswer) để mở khóa Chặng 2.
---

# Soạn Thẻ Kiến thức Vá gốc 5 phút (`supportLessons`)

Skill chuyên sâu thiết kế mảng `supportLessons` trong gói JSON của **MY STUDENTS TBS**.

## Nguyên tắc Sư phạm (Dành cho HS yếu/mất gốc)
- **Mỗi thẻ chỉ 1 ý cốt lõi**, trình bày tối đa 4–5 gạch đầu dòng (`•`).
- Dùng **ẩn dụ đời sống** dễ nhớ (*"Nợ tiền"* cho số âm, *"Qua cầu đổi áo"* cho chuyển vế, *"3 hạng tử"* chống quên `2ab`).
- Luôn đi kèm 1 ví dụ số nhỏ có kết quả nguyên đẹp.
- Bắt buộc có `quickCheck` và `quickCheckAnswer` (1 giá trị duy nhất, không dùng LaTeX) để học sinh vượt qua được bước kiểm tra mở khóa Chặng 2 trong Phòng Học.

## Chuẩn Output & Kiểm định
1. Tham chiếu mã `S01`–`S16` và quy tắc Unicode tại [app-schema-and-taxonomy.md](../mystudents-tbs-content-studio/references/app-schema-and-taxonomy.md).
2. Xuất cấu trúc `{"packType": "toangoc-content-pack", "supportLessons": [...]}` với `type` thuộc `Mẹo nhớ nhanh`, `Cảnh báo lỗi sai`, hoặc `Ví dụ giải mẫu`.
3. Chạy kiểm tra tự động trước khi bàn giao:
   `python .agents/skills/mystudents-tbs-content-studio/scripts/validate_pack.py <file.json>`
