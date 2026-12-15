/**
 * =========================================================================
 * UNIFIED VISUAL USER GUIDE MODAL — AVAILABLE ON EVERY SUB-APP (v5.0)
 * =========================================================================
 * Provides an instant, context-aware illustrated guide with real UI
 * screenshots (click to zoom), 4-step visual workflows, core action tips,
 * and quick links to the full printable Handbook in `library.html?tab=guide`.
 * =========================================================================
 */

import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpen,
  Box,
  Briefcase,
  CheckCircle2,
  Database,
  ExternalLink,
  FileCheck2,
  Gamepad2,
  GraduationCap,
  HelpCircle,
  Lightbulb,
  Sparkles,
  X,
  ZoomIn,
} from 'lucide-react';
import type { SubAppId } from '@core/types';

export type GuideAppKey = Exclude<SubAppId, 'portal'> | 'mathforge3d';

interface GuideStepItem {
  step: string;
  title: string;
  desc: string;
  tip?: string;
}

interface SubAppGuideContent {
  key: GuideAppKey;
  shortLabel: string;
  title: string;
  subtitle: string;
  accent: string;
  icon: React.FC<{ className?: string }>;
  corePillars: string[];
  steps: GuideStepItem[];
  images: Array<{ src: string; caption: string }>;
}

const GUIDE_DATA: Record<GuideAppKey, SubAppGuideContent> = {
  bankq: {
    key: 'bankq',
    shortLabel: 'BankQ & Soạn Đề',
    title: 'Hướng Dẫn Tạo Ngân Hàng Đề, Soạn Đề 4P & LaTeX Pro',
    subtitle: 'Quy trình chuẩn cho Giáo viên: Tạo BankQ → Soạn/Rút Ma trận 4 Phần → Trộn LaTeX/Word MathML CV 7991 → Phát hành.',
    accent: 'from-indigo-600 to-blue-600',
    icon: Database,
    corePillars: [
      'Ngân hàng BankQ Vault (IndexedDB + Google Sheet BankQ-Hung + Ngân hàng Tổ chia sẻ)',
      'Studio Soạn Đề 4 Phần (TN · Đ/S · TLN CAS · Tự luận) + Math Visual Studio 2D/3D',
      'Xưởng LaTeX Pro (ex_test.sty, Auto-Fix, Lọc trùng Jaccard, Trộn Mulberry32, Typst)',
      'Xuất Hồ sơ CV 7991 ra Word (.doc) MathML gốc + Bảng Trắng Vô Cực tích hợp PDF',
    ],
    steps: [
      {
        step: 'Bước 1',
        title: 'Tạo & Nạp Ngân Hàng Câu Hỏi (Tab 2: BankQ)',
        desc: 'Vào Tab 2 "BankQ, Tổ Dùng Chung & Duyệt" → chọn "Đồng bộ Google Sheet BankQ-Hung", "Nhập Excel (.xlsx)" hoặc dán trực tiếp mã LaTeX/JSON vào khung /nap-BankQ. Hệ thống tự gắn Mã ID GDPT 2018 và lọc câu trùng lặp.',
        tip: 'Bật "Ngân hàng Tổ dùng chung" để cả tổ Toán cùng góp câu hỏi và chia sẻ bằng Mã mời bảo mật.',
      },
      {
        step: 'Bước 2',
        title: 'Soạn Đề hoặc Rút Đề Tự Động Theo Ma Trận (Tab 1: Studio GV)',
        desc: 'Vào Tab 1 "Studio Soạn Đề 4P" → đặt Tên đề, Khối, Thời gian. Bấm "+ Thêm câu hỏi" ở từng phần P.I / P.II / P.III / P.IV, HOẶC mở tab "Ngân hàng & Ma trận" nhập số câu từng mức độ NB–TH–VD–VDC rồi bấm Rút Đề Tự Động.',
        tip: 'Bấm "Math Visual Studio (2D/3D/BBT)" để chèn đồ thị tham số m, hình không gian 3D xoay 360°, biểu đồ Boxplot/Bayes ngay trong đề.',
      },
      {
        step: 'Bước 3',
        title: 'Trộn Đa Mã Đề & Xuất Hồ Sơ CV 7991 Word MathML (Tab 3: LaTeX Pro)',
        desc: 'Từ Studio bấm "Xuất CV 7991 (Word MathML / ZIP)" để tải bản Word giữ nguyên công thức MathML chỉnh sửa được + hình 2D/3D. Hoặc sang Tab 3 "Xưởng LaTeX Pro" chạy Auto-Fix lỗi cú pháp, lọc gần trùng và trộn nhiều mã đề bằng hạt giống Mulberry32.',
      },
      {
        step: 'Bước 4',
        title: 'Phát Hành 1 Chạm Sang Phòng Thi, OMR & Game',
        desc: 'Bấm "Xuất bản Cloud" để lấy Mã Đề phát cho học sinh vào exam.html, hoặc bấm "Đưa sang 14 Gameshow" / "Chơi chặng MathForge 3D" để biến ngay đề vừa soạn thành trò chơi lớp học!',
      },
    ],
    images: [
      { src: './guide/05_studio_gv.png', caption: 'Studio Soạn Đề 4P, Ma trận GDPT 2018 & Đồ họa 2D/3D' },
      { src: './guide/08_latex_pro.png', caption: 'Xưởng LaTeX Pro: CodeMirror 6, Kiểm lỗi, Lọc trùng & Trộn Đa Mã' },
    ],
  },
  exam: {
    key: 'exam',
    shortLabel: 'Phòng Thi & OMR',
    title: 'Hướng Dẫn Phòng Thi 4 Phần, Phát Đề Offline & Quét OMR 3×3',
    subtitle: 'Dành cho cả Học sinh làm bài trực tuyến/ngoại tuyến và Giáo viên phát đề, quét phiếu OMR, chấm Tự luận.',
    accent: 'from-rose-600 to-pink-600',
    icon: FileCheck2,
    corePillars: [
      'Đủ 4 phần GDPT 2018: Trắc nghiệm · Đúng/Sai lũy tiến · Trả lời ngắn CAS · Tự luận chụp ảnh',
      '5 kênh phát đề: Mã Cloud · Link nén #examz= · QR Code · Tệp Offline .html · Phiếu giấy OMR',
      'Máy quét OMR biến đổi xạ ảnh 3×3 Homography chỉnh 4 góc chống nghiêng giấy',
      'Khép kín Closed-Loop: câu làm sai tự động chảy về Sổ Lỗi Sai trong App LMS Toán Gốc',
    ],
    steps: [
      {
        step: 'Bước 1',
        title: 'Học sinh vào thi (Nhập Mã Đề / Quét QR / Mở link #examz=)',
        desc: 'Chọn đề trong Kho Đề hoặc nhập Mã Đề giáo viên gửi, điền SBD – Họ tên – Lớp (tự điền nếu đã đăng nhập SSO). Bấm "Bắt đầu làm bài".',
        tip: 'Bài làm tự lưu nháp liên tục trong IndexedDB — lỡ tải lại trang hay rớt mạng vẫn làm tiếp không mất bài.',
      },
      {
        step: 'Bước 2',
        title: 'Làm bài 4 Phần & Nộp ảnh Tự luận (Phần IV)',
        desc: 'Phần III hỗ trợ nhập phân số/căn/dấu phẩy (0,5 = 1/2 đều tính đúng nhờ CAS). Phần IV cho phép gõ lời giải và chụp/tải ảnh bài giấy (tự nén nhẹ JPEG). Có thể mở Bảng Nháp phủ nổi bất kỳ lúc nào.',
      },
      {
        step: 'Bước 3',
        title: 'Giáo viên phát đề đa kênh & Quét phiếu OMR (Tab ExamHub GV)',
        desc: 'Giáo viên chuyển sang tab "ExamHub, OMR & Chấm Tự Luận" → xuất Link nén #examz=, tệp Offline .html (học sinh làm không cần mạng rồi gửi lại biên lai .tbsres.json), hoặc in Phiếu OMR THPT 2025 và dùng Máy quét OMR 3×3 kéo chỉnh 4 góc định vị.',
      },
      {
        step: 'Bước 4',
        title: 'Chấm Tự luận theo Rubric, Phân tích p/D & Ôn Vá Gốc LMS',
        desc: 'Chấm điểm bài chụp Tự luận, xem phân loại TT22 (Tốt/Khá/Đạt/Chưa đạt) và chỉ số độ khó p / độ phân biệt D. Câu lỗi có thể gắn cờ 1 chạm sang /duyet-BankQ; học sinh bấm "Ôn Vá Gốc LMS ngay" để phục thù các câu sai.',
      },
    ],
    images: [
      { src: './guide/03_phong_thi_hs.png', caption: 'Giao diện Phòng Thi Học Sinh 4 Phần, Đồng hồ, Sổ tay & Bảng nháp' },
      { src: './guide/04_bang_vang.png', caption: 'Bảng Vàng, Tra cứu điểm & Thống kê phân loại TT22' },
    ],
  },
  lms: {
    key: 'lms',
    shortLabel: 'LMS Toán Gốc',
    title: 'Hướng Dẫn Hệ Thống Học Tập LMS & Vá Gốc 16 Kỹ Năng',
    subtitle: 'Phát hiện lỗ hổng kiến thức nền (S01–S16), luyện tập 3 bậc thang, phục thù Sổ lỗi sai & học Lý thuyết 4 phần.',
    accent: 'from-blue-600 to-indigo-600',
    icon: GraduationCap,
    corePillars: [
      '16 kỹ năng nền tảng S01–S16 có đồ thị điều kiện tiên quyết tự truy vết nút thắt gốc',
      'Bộ sinh bài tập 3 bậc: Tìm lỗi sai → Điền khuyết có gợi ý theo từng ô → Giải độc lập',
      'Sổ Lỗi Sai phục thù 2 lần đúng liên tiếp (tự đồng bộ từ bài sai ở exam.html)',
      'Sổ Tay Lý Thuyết 4 Phần, Slide tương tác & In Phiếu Bài Tập Vá Gốc A4 cá nhân hóa',
    ],
    steps: [
      {
        step: 'Bước 1',
        title: 'Chọn hồ sơ Học sinh & xem Nút thắt gốc ưu tiên',
        desc: 'Chọn học sinh trên thanh trên cùng (hoặc tự đăng nhập SSO). Hệ thống tự tô màu đỏ/vàng/xanh 16 kỹ năng S01–S16 và đề xuất ngay kỹ năng gốc cần vá trước tiên.',
      },
      {
        step: 'Bước 2',
        title: 'Học bài giảng 3 cột & làm bài tập 3 bậc thang (Tab 1)',
        desc: 'Đọc nhanh khung 3 cột (Quy tắc cốt lõi · Bẫy hay sai · Mẹo nhớ nhanh), sau đó hoàn thành lần lượt: Bậc 1 Soi lỗi sai → Bậc 2 Điền khuyết dẫn dắt → Bậc 3 Tự giải 2 bài độc lập.',
      },
      {
        step: 'Bước 3',
        title: 'Phục thù Sổ Lỗi Sai (Tab 2) & In Phiếu A4 (Tab 3)',
        desc: 'Mọi câu làm sai trong LMS hoặc Phòng Thi `exam.html` đều hội tụ tại Sổ Lỗi Sai. Làm đúng 2 lần liên tiếp (2 streak) để "Đã làm chủ". Giáo viên vào Tab 3 in ngay Phiếu ôn A4 cá nhân hóa cho từng em.',
      },
      {
        step: 'Bước 4',
        title: 'Đọc Sổ Tay Lý Thuyết 4 Phần & Nạp Gói Học Liệu JSON (Tab 4–5)',
        desc: 'Mở Tab 4 xem bài giảng Lý thuyết KNTT kèm Slide trình chiếu; vào Tab 5 nạp gói JSON soạn bằng AI Skill `mystudents-tbs` hoặc bật Chế độ Khóa PIN học sinh.',
      },
    ],
    images: [
      { src: './guide/06_ly_thuyet_studio.png', caption: 'Sổ tay Lý thuyết 4 Phần, Ví dụ KaTeX & Slide trình chiếu' },
      { src: './guide/07_trinh_chieu_2d.png', caption: 'Trình chiếu trực quan đồ thị 2D/3D tương tác ngay trong giờ học' },
    ],
  },
  library: {
    key: 'library',
    shortLabel: 'Kho Học Liệu',
    title: 'Hướng Dẫn Kho Học Liệu, Infographic 6–12 & Trung Tâm AI Skills',
    subtitle: 'Truy cập Kho đề Cloud, Thư viện Infographic A4, Studio AI tạo Infographic, Kho tài liệu/ảnh & 6 gói AI Skills.',
    accent: 'from-emerald-600 to-teal-600',
    icon: BookOpen,
    corePillars: [
      'Kho Đề Thi Cloud phân lọc Khối 6–12: 1 chạm vào Phòng Thi hoặc Đấu 14 Gameshow',
      'Thư viện Infographic 6–12 phóng to HD + Studio AI tạo Infographic A4 (Sandbox an toàn)',
      'Kho Tài Liệu & Hình Ảnh Offline/Cloudinary/Drive (PDF, Word, Ảnh sơ đồ)',
      'Trung tâm tải 6 gói AI Skills chính thức (Exam, Game, Infographic, MathForge 3D, LMS)',
    ],
    steps: [
      {
        step: 'Bước 1',
        title: 'Chọn Đề Tự Luyện & Đưa Sang Game (Tab 1)',
        desc: 'Lọc đề theo Khối 6–12 hoặc gõ từ khóa. Bấm "Vào Phòng Thi" để luyện ngay, hoặc bấm nút "Game" màu vàng để đưa thẳng bộ câu hỏi của đề sang Đấu trường 14 Gameshow.',
      },
      {
        step: 'Bước 2',
        title: 'Xem Infographic 6–12 & Tạo Mới Bằng Studio AI A4 (Tab 2)',
        desc: 'Chọn khối lớp để xem sơ đồ tư duy kiến thức phóng to sắc nét. Giáo viên bấm "Studio Tạo Infographic AI A4" để dán mã HTML do Gemini/Claude tạo ra, xem trước an toàn và xuất ảnh PNG HD / In A4.',
      },
      {
        step: 'Bước 3',
        title: 'Quản lý Kho Tài Liệu, Ảnh & Đọc Lý Thuyết (Tab 3–4)',
        desc: 'Tải lên tệp PDF/DOCX/PNG lưu Offline (IndexedDB), tải ảnh lên Cloudinary hoặc gắn đường dẫn Google Drive ở Tab 3; tra cứu bài giảng Lý thuyết KNTT ở Tab 4.',
      },
      {
        step: 'Bước 4',
        title: 'Tải 6 Gói AI Skills & Sổ Tay 10 Ảnh (Tab 5)',
        desc: 'Vào Tab 5 tải trực tiếp 6 gói AI Skills (.zip / .md / .html) để nạp vào Gemini Gem, ChatGPT GPTs hoặc Claude, đồng thời tải bản Sổ Tay Hướng Dẫn Word/HTML/PDF đầy đủ 10 ảnh minh họa.',
      },
    ],
    images: [
      { src: './guide/02_kho_de_infographic.png', caption: 'Kho Đề Thi Cloud và Thư viện Infographic Toán 6–12' },
      { src: './guide/01_trang_chu.png', caption: 'Tổng quan Cổng Hệ Sinh Thái & Sổ Tay Trực Quan' },
    ],
  },
  arena: {
    key: 'arena',
    shortLabel: '14 Gameshow',
    title: 'Hướng Dẫn 14 Gameshow Lớp Học, Đua Vịt & Đấu Trường Live PIN',
    subtitle: 'Tổ chức trò chơi Toán học sôi nổi trên máy chiếu lớp học hoặc thi đấu trực tuyến thời gian thực qua Mã PIN 6 số & QR.',
    accent: 'from-amber-500 to-orange-600',
    icon: Gamepad2,
    corePillars: [
      '14 Gameshow đa thể loại (Olympia 4 vòng, Kahoot, Kéo Co, Triệu Phú, Đua Xe, Vòng Quay...)',
      '98 bộ đề Toán chuẩn sẵn cho cả 7 khối lớp 6–12 + Đua Vịt gọi tên học sinh',
      'Chế độ Live Online PIN 6 số / QR đồng bộ Realtime Firebase',
      'Nạp câu hỏi tùy biến từ BankQ, AI, tệp Excel/JSON hoặc bộ câu hỏi lưu sẵn (Presets)',
    ],
    steps: [
      {
        step: 'Bước 1',
        title: 'Chọn 1 trong 14 Gameshow hoặc Đua Vịt Gọi Tên',
        desc: 'Chọn trò chơi phù hợp mục tiêu tiết học (khởi động dùng Kahoot/Vòng quay, ôn chương dùng Olympia/Triệu Phú, thi đấu nhóm dùng Kéo Co/Đua Xe).',
      },
      {
        step: 'Bước 2',
        title: 'Chọn Nguồn Câu Hỏi & Cấu Hình Luật Chơi',
        desc: 'Chọn nhanh bộ đề có sẵn theo Khối 6–12, HOẶC chọn nguồn từ Ngân hàng BankQ / Đề vừa chuyển từ Studio GV / Nhập AI. Điều chỉnh số đội, thời gian mỗi câu và lưu Preset cho lần sau.',
      },
      {
        step: 'Bước 3',
        title: 'Chơi Trực Tiếp Trên Máy Chiếu hoặc Mở Phòng Live PIN/QR',
        desc: 'Chế độ Lớp học: chiếu toàn màn hình và điều khiển trực tiếp. Chế độ Trực tuyến: bấm "Tạo Phòng Live" để sinh Mã PIN 6 số & mã QR cho học sinh quét vào phòng từ điện thoại/máy tính.',
      },
      {
        step: 'Bước 4',
        title: 'Tổng Kết Bảng Vàng & Chuyển Sang Game 3D',
        desc: 'Kết quả mỗi trận tự lưu vào Bảng Vàng hợp nhất trong Tổ chuyên môn. Muốn chơi mô hình lắp ráp xe 3D cá nhân, bấm tab "Game 3D (MathForge 3D)" ngay trên thanh trên.',
      },
    ],
    images: [
      { src: './guide/09_khogame_live.png', caption: 'KhoGame 14 Trò Chơi & Đấu Trường Live PIN 6 số / QR' },
    ],
  },
  mathforge3d: {
    key: 'mathforge3d',
    shortLabel: 'Game 3D Mảnh Ghép',
    title: 'Hướng Dẫn Game 3D — Trò Chơi Hóa Học Tập Thu Thập Mảnh Ghép',
    subtitle: 'Giải Toán chuẩn GDPT 2018 qua Tháp Tri Thức 42 Tầng (Khối 6–12) để thu thập mảnh ghép Thép/Carbon/Hoàng Kim lắp 7 siêu xe 3D.',
    accent: 'from-cyan-600 to-teal-600',
    icon: Box,
    corePillars: [
      'Đầy đủ 42 Tầng Tri Thức (6 tầng × 7 khối lớp 6–12) ứng với 7 siêu phẩm 3D riêng biệt',
      'Thu thập 6 cụm linh kiện 3D (Khung gầm · Bánh xe · Động cơ · Thân vỏ · Buồng lái · Cánh gió)',
      'Phân hạng vật liệu theo độ chính xác: ≥70% Thép · ≥85% Carbon · ≥95% Hoàng Kim Titanium',
      'Lò Rèn 8 Kỹ Năng (mở Nitro/Halo/Overdrive), nạp mô hình .GLB, Bảo tàng 3D & quay Trailer .WebM',
    ],
    steps: [
      {
        step: 'Bước 1',
        title: 'Chọn Khối Lớp (6–12) & Quan Sát Mô Hình 3D Trong Xưởng',
        desc: 'Chọn khối lớp đang học ở thanh trên Xưởng 3D. Dùng chuột kéo xoay 360°, cuộn để thu phóng, bấm "Tách lớp 3D" xem cấu trúc 6 cụm linh kiện và tùy chỉnh màu sơn + biển số cá nhân.',
      },
      {
        step: 'Bước 2',
        title: 'Vượt Ải & Đấu Boss Tầng Để Thu Thập Mảnh Ghép',
        desc: 'Ở cột phải (Tháp Tri Thức 6 Tầng), bấm từng Ải luyện tập hoặc trận BOSS Tầng (có đồng hồ đếm ngược). Đạt từ 70% trở lên để hàn linh kiện thật lên siêu xe 3D (≥95% dát Hoàng Kim!).',
        tip: 'Có thể bật tùy chọn "Trọng số BGD 2025" ngay đầu cửa ải để chấm theo đúng thang điểm TN THPT 2025.',
      },
      {
        step: 'Bước 3',
        title: 'Vào Lò Rèn 8 Kỹ Năng (Tab 2) & Bảo Tàng 7 Siêu Xe (Tab 3)',
        desc: 'Hoàn thành 5 Kỹ năng Lõi và 3 Kỹ năng Nâng cao để thu thập 6 Cúp mùa giải và bật các mô-đun 3D đặc biệt (Động cơ Nitro, Vòng Halo LED, Cánh Overdrive).',
      },
      {
        step: 'Bước 4',
        title: 'Quay Trailer 3D (.WebM), Nạp .GLB & Chơi Đề Từ BankQ',
        desc: 'Bấm "Trailer 3D + Quay .WebM" để quay video giới thiệu siêu phẩm kèm giọng thuyết minh tiếng Việt. Giáo viên có thể nạp tệp .GLB xuất `meshmap.json` hoặc gửi đề BankQ sang thi đấu Boss 3D.',
      },
    ],
    images: [
      { src: './guide/09_khogame_live.png', caption: 'Đấu trường Sân Chơi Tri Thức & Chế độ Game 3D MathForge' },
    ],
  },
  dept: {
    key: 'dept',
    shortLabel: 'Tổ Chuyên Môn',
    title: 'Hướng Dẫn Quản Trị Tổ Chuyên Môn Toán – Tin & SuperAdmin Cloud',
    subtitle: 'Tháp Tổ trưởng theo dõi học sinh LMS, PPCT & Giáo án CV 5512, Đối soát SBD lớp, Bảng Vàng TT22 & Quản trị Cloud.',
    accent: 'from-violet-600 to-indigo-600',
    icon: Briefcase,
    corePillars: [
      'Tháp Tổ trưởng VCNV 4 tầng + Cảnh báo học sinh chậm >7 ngày + Tạo báo cáo Phụ huynh Zalo',
      'Quản lý PPCT KNTT 6–12, Soạn & Xuất Word Giáo án số CV 5512, Lịch kiểm tra CV 7991',
      'Quản lý Giáo viên (đồng bộ 2 chiều index.html), Sĩ số lớp & Đối soát SBD (nhập/xuất Excel)',
      'SuperAdmin Cloud: Chuyển nóng cosodulieutbs ↔ tpn123-cb59c & Sao lưu/Khôi phục JSON v5 (16 bảng)',
    ],
    steps: [
      {
        step: 'Bước 1',
        title: 'Theo Dõi Tiến Độ & Xuất Báo Cáo Phụ Huynh (Tab 1: Tháp Tổ Trưởng)',
        desc: 'Xem nhanh số học sinh ở từng tầng VCNV 1→4 và danh sách học sinh chưa học ≥7 ngày. Nhập "Chỉ đạo Tổ trưởng" (tự đồng bộ sang LMS) và bấm "Soạn Zalo/Thư" để copy gửi Phụ huynh trong 1 giây.',
      },
      {
        step: 'Bước 2',
        title: 'Cập Nhật PPCT, Giáo Án CV 5512 & Lịch Kiểm Tra (Tab 2)',
        desc: 'Đánh dấu tiến độ chương/bài PPCT KNTT, soạn Kế hoạch bài dạy 4 hoạt động chuẩn CV 5512 (xuất Word .doc / In A4) và lập Lịch kiểm tra định kỳ CV 7991 liên kết thẳng sang BankQ & ExamHub.',
      },
      {
        step: 'Bước 3',
        title: 'Quản Lý Lớp, Nhập Excel SBD & Xem Bảng Vàng (Tab 3–4)',
        desc: 'Tạo lớp, dán danh sách hoặc nhập Excel SBD để đối soát tự động học sinh đã/chưa nộp bài thi; theo dõi Bảng Vàng hợp nhất (Thi 4P + 14 Games + MathForge 3D) và Chốt Mùa Giải.',
      },
      {
        step: 'Bước 4',
        title: 'Quản Trị Cloud & Sao Lưu Toàn Hệ Thống (Tab 5: SuperAdmin)',
        desc: 'Đăng nhập bằng 1 trong 2 tài khoản Dual SuperAdmin để kiểm tra sức khỏe 5 hạ tầng Cloud, chuyển nóng giữa `cosodulieutbs` và `tpn123-cb59c`, hoặc xuất/khôi phục bản Sao lưu JSON v5 đầy đủ 16 bảng.',
      },
    ],
    images: [
      { src: './guide/10_admin_cloud.png', caption: 'Bảng Quản Trị Cloud Telemetry, Cấu hình đa hạ tầng & Sao lưu JSON' },
      { src: './guide/04_bang_vang.png', caption: 'Bảng Vàng Vinh Danh & Thống kê phân loại TT22 toàn trường' },
    ],
  },
};

const GUIDE_TABS: GuideAppKey[] = ['bankq', 'exam', 'lms', 'library', 'arena', 'mathforge3d', 'dept'];

interface SubAppGuideModalProps {
  open: boolean;
  initialApp: GuideAppKey;
  onClose: () => void;
}

export const SubAppGuideModal: React.FC<SubAppGuideModalProps> = ({ open, initialApp, onClose }) => {
  const [selectedKey, setSelectedKey] = useState<GuideAppKey>(initialApp);
  const [zoomImg, setZoomImg] = useState<{ src: string; caption: string } | null>(null);

  React.useEffect(() => {
    if (open) setSelectedKey(initialApp);
  }, [open, initialApp]);

  if (!open) return null;
  const guide = GUIDE_DATA[selectedKey] || GUIDE_DATA.bankq;
  const ActiveIcon = guide.icon;

  return createPortal(
    <div
      className="fixed inset-0 z-[9995] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-5"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 rounded-3xl max-w-5xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-700"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Banner */}
        <div className={`px-5 py-4 bg-gradient-to-r ${guide.accent} text-white flex items-start justify-between gap-3`}>
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-white/20 backdrop-blur flex items-center justify-center shrink-0">
              <ActiveIcon className="w-6 h-6" />
            </div>
            <div>
              <div className="text-[11px] font-black uppercase tracking-wider text-white/85 flex items-center gap-1.5">
                <HelpCircle className="w-3.5 h-3.5" /> Hướng Dẫn Sử Dụng Trực Quan • Hệ Sinh Thái ĐTH v5.0
              </div>
              <h2 className="text-base sm:text-xl font-black leading-snug mt-0.5">{guide.title}</h2>
              <p className="text-xs text-white/90 mt-0.5">{guide.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/15 hover:bg-white/25 shrink-0"
            aria-label="Đóng hướng dẫn"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-App Guide Selector Pills */}
        <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 flex flex-wrap gap-1.5 text-xs">
          {GUIDE_TABS.map((k) => {
            const item = GUIDE_DATA[k];
            const Icon = item.icon;
            const active = k === selectedKey;
            return (
              <button
                key={k}
                type="button"
                onClick={() => setSelectedKey(k)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-extrabold transition ${
                  active
                    ? `bg-gradient-to-r ${item.accent} text-white shadow-sm`
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-indigo-400'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs sm:text-sm">
          {/* Core Pillars Box */}
          <div className="rounded-2xl p-4 bg-indigo-50/70 dark:bg-indigo-950/35 border border-indigo-200/80 dark:border-indigo-800/60 space-y-2">
            <div className="font-black text-indigo-800 dark:text-indigo-200 text-xs uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-amber-500" /> Chức Năng Cốt Lõi Của Phân Hệ Này
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {guide.corePillars.map((p, idx) => (
                <div key={idx} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-200 font-semibold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  <span>{p}</span>
                </div>
              ))}
            </div>
          </div>

          {/* 4-Step Visual Workflow */}
          <div className="space-y-3">
            <h3 className="font-black text-sm text-slate-900 dark:text-white">
              Quy Trình Thao Tác Nhanh 4 Bước
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {guide.steps.map((st, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 space-y-2 shadow-sm"
                >
                  <div className="flex items-center gap-2">
                    <span className={`px-2.5 py-0.5 rounded-lg text-[11px] font-black text-white bg-gradient-to-r ${guide.accent}`}>
                      {st.step}
                    </span>
                    <h4 className="font-extrabold text-xs sm:text-sm text-slate-900 dark:text-white">
                      {st.title}
                    </h4>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{st.desc}</p>
                  {st.tip && (
                    <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-[11px] text-amber-900 dark:text-amber-200 flex items-start gap-1.5">
                      <Lightbulb className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                      <span><strong>Mẹo:</strong> {st.tip}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Real Illustrated Screenshots (Click to Zoom) */}
          {guide.images.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="font-black text-sm text-slate-900 dark:text-white">
                Hình Ảnh Minh Họa Trực Quan (Bấm vào ảnh để phóng to)
              </h3>
              <div className={`grid grid-cols-1 ${guide.images.length > 1 ? 'md:grid-cols-2' : ''} gap-3.5`}>
                {guide.images.map((img) => (
                  <button
                    key={img.src}
                    type="button"
                    onClick={() => setZoomImg(img)}
                    className="group relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-950 text-left shadow hover:shadow-xl transition"
                  >
                    <img
                      src={img.src}
                      alt={img.caption}
                      loading="lazy"
                      className="w-full h-52 object-cover object-top group-hover:scale-[1.02] transition-transform duration-300"
                    />
                    <span className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-slate-900/75 text-white text-[11px] font-bold inline-flex items-center gap-1">
                      <ZoomIn className="w-3.5 h-3.5" /> Phóng to
                    </span>
                    <div className="px-3.5 py-2.5 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200">
                      {img.caption}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-slate-500">
            Mẹo nhanh: Nhấn phím <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border dark:border-slate-700 font-mono">F1</kbd> ở bất kỳ phân hệ nào để mở bảng Hướng dẫn này.
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href="./huong-dan/00_Bo_Tai_Lieu_Quy_Trinh_EDUMATH_TBS.html"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold"
            >
              <BookOpen className="w-3.5 h-3.5" /> Bộ 4 Quy Trình Chuẩn (In A4 / Word)
            </a>
            <a
              href="./library.html?tab=guide"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold"
            >
              <ExternalLink className="w-3.5 h-3.5" /> Mở Sổ Tay Đầy Đủ (10 Ảnh &amp; Xuất Word/PDF)
            </a>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 font-bold"
            >
              Đóng
            </button>
          </div>
        </div>
      </div>

      {/* Fullscreen Lightbox */}
      {zoomImg && (
        <div
          className="fixed inset-0 z-[9999] bg-slate-950/90 flex items-center justify-center p-4"
          onClick={(e) => {
            e.stopPropagation();
            setZoomImg(null);
          }}
        >
          <div className="max-w-6xl w-full space-y-2 text-center" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center text-white text-xs font-bold px-2">
              <span>{zoomImg.caption}</span>
              <button type="button" onClick={() => setZoomImg(null)} className="px-3 py-1 rounded-lg bg-white/15 hover:bg-rose-600">
                Đóng ảnh ✕
              </button>
            </div>
            <img src={zoomImg.src} alt={zoomImg.caption} className="max-h-[85vh] mx-auto rounded-2xl shadow-2xl border border-white/20" />
          </div>
        </div>
      )}
    </div>,
    document.body
  );
};
