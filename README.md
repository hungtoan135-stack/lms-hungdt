# Cổng Học Tập & Thi Trực Tuyến EDUMATH TBS v5.0 (ĐTH)

Hệ sinh thái giáo dục Toán – Tin hợp nhất dành cho **Trường TH - THCS - THPT Thanh Bình (TP. Hồ Chí Minh)** — xây dựng theo kiến trúc **Vite Multi-Page App (MPA) + React 19 + TypeScript + Tailwind CSS v4 + Firebase + PWA**.

## 7 Phân Hệ Thống Nhất
| Trang | Phân hệ | Tính năng cốt lõi |
|---|---|---|
| `index.html` | **Cổng Chính (Master Portal)** | Logo 3D ĐTH, Hào quang Thanh Bình & 5 Giá trị cốt lõi, SSO 3 vai trò, Quản trị viên & cấp tài khoản GV qua Excel/CSV |
| `lms.html` | **LMS & Toán Gốc (S01–S16)** | Chuẩn hóa 16 kỹ năng gốc, vá lỗ hổng tự động từ bài thi, Theory Studio |
| `exam.html` | **Phòng Thi 4 Phần & ExamHub** | Thi GDPT 2018 (P.I–P.IV), chống gian lận, phóng to cỡ chữ `A−/A/A+/A++`, Quét OMR Homography 3×3, Phiếu điểm chuẩn Sở GD&ĐT TP.HCM, **Phát đề trực tiếp qua Zalo & Email** |
| `library.html` | **Kho Học Liệu & Infographic 6–12** | Thư viện học liệu, Infographic trực quan, Role Guide & AI Skills |
| `arena.html` | **14 Gameshow & MathForge 3D** | 14 trò chơi lớp học, Live PIN Arena & Game 3D thu thập mảnh ghép 42 tầng (Khối 6–12) |
| `bankq.html` | **BankQ & LaTeX / ExTest Pro** | Soạn đề, Ngân hàng câu hỏi Cloud, Ma trận CV 7991, Trộn đề LaTeX/Typst, Bảng trắng, quản lý HS (SHA-256) & **Phát đề Zalo/Email** |
| `dept.html` | **Quản Trị Tổ Toán – Tin** | PPCT, Kế hoạch CV 5512, Quản lý Lớp/HS/GV (nhập Excel/CSV đa lớp), Bảng Vàng TT22 & Cấu hình Cloud |

## Tệp Mẫu Cấp Tài Khoản (Upload Excel / CSV)
Nằm sẵn trong `public/templates/`:
- `Mau_Cap_Tai_Khoan_Hoc_Sinh_TBS.xlsx` / `.csv` (mật khẩu tự động băm SHA-256)
- `Mau_Cap_Tai_Khoan_Giao_Vien_TBS.xlsx` / `.csv`

## Chạy & Triển Khai Cục Bộ
```bash
npm install
npm run dev        # Chạy phát triển cục bộ
npm run test       # Chạy bộ kiểm thử Vitest (41 tests)
npm run build      # Kiểm tra TypeScript + Build sản phẩm ra dist/
```

## Triển Khai Web & Bảo Mật Cloud
- **Netlify / Vercel:** Đã cấu hình sẵn `netlify.toml` và `vercel.json` (Build command: `npm run build`, Publish directory: `dist`).
- **Firebase Hosting / Firestore / Functions:** Cấu hình sẵn trong `firebase.json`, `firestore.rules`, `database.rules.json` và `functions/`.
