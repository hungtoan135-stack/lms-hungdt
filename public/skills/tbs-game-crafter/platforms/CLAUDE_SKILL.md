# Hướng Dẫn Cài Đặt Trên Claude (Claude Skills / Claude Projects)

## Cách 1: Cài trực tiếp gói Skill (.zip) trên Claude.ai / Claude Desktop
1. Tải file nén **`skills/tbs-game-crafter.zip`** (đã đóng gói sẵn đầy đủ `SKILL.md` và thư mục `references/`).
2. Trên **Claude.ai** (hoặc **Claude Desktop**), vào **Settings → Capabilities → Skills** → bấm **Upload skill** và chọn `tbs-game-crafter.zip`.
3. Bật skill `tbs-game-crafter` và nhắn yêu cầu tạo/bóc tách đề Game.

## Cách 2: Tạo Claude Project
1. Vào **Claude.ai → Projects → New Project**, đặt tên **`Soạn Đề Game GAMES MATH FUN TBS`**.
2. Dán toàn bộ nội dung file `skills/tbs-game-crafter/SKILL.md` vào mục **Project Instructions**.
3. Tải 2 tệp trong `skills/tbs-game-crafter/references/` vào **Project Knowledge**:
   - `schema-game-json.md`
   - `vi-du-mau-game.json`

## Cách nạp vào Sân chơi Game sau khi Claude xuất JSON
1. Bấm nút **Copy** khối JSON từ Claude.
2. Mở **Sân chơi Game (`game.html`) → Quản trị → Ngân hàng câu hỏi → 📥 Nhập file → tab 🤖 Dán JSON từ AI**.
3. Bấm **📋 Dán từ Clipboard & Phân tích ngay** → tích sẵn **🧩 Tự động tạo Bộ đề** → bấm **Nhập vào ngân hàng** là chơi ngay!
