import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { navigateToSubApp } from '@core/sync-bus';

function navigateLegacyRoute(path: string): void {
  if (path.startsWith('/teacher')) return navigateToSubApp('bankq', { tab: 'studio' });
  if (path.startsWith('/latex')) return navigateToSubApp('bankq', { tab: 'latex' });
  if (path.startsWith('/whiteboard')) return navigateToSubApp('bankq', { tab: 'whiteboard' });
  if (path.startsWith('/student')) return navigateToSubApp('exam');
  if (path.startsWith('/games?mode=join')) return navigateToSubApp('arena', { mode: 'join' });
  if (path.startsWith('/games')) return navigateToSubApp('arena');
  if (path.startsWith('/storage')) return navigateToSubApp('dept', { tab: 'storage' });
  if (path.startsWith('/lms')) return navigateToSubApp('lms');
  navigateToSubApp('portal');
}
import {
  Sparkles,
  GraduationCap,
  BookOpenCheck,
  ShieldCheck,
  FileText,
  Globe,
  Printer,
  Copy,
  Check,
  ZoomIn,
  X,
  ArrowRight,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { useWorkspaceStore } from '@/stores/workspace-store';

type RoleView = 'intro' | 'student' | 'teacher' | 'admin';

interface GuideVisualBlock {
  step: string;
  title: string;
  bullets: string[];
  tip?: string;
  image?: string;
  imageCaption?: string;
}

const INTRO_HIGHLIGHTS = [
  {
    num: '01',
    title: 'Chuẩn 100% Khảo Thí GDPT 2018 & CV 7991',
    desc: 'Hỗ trợ đầy đủ 3 phần (Trắc nghiệm, Đúng/Sai 4 ý chấm lũy tiến 0.1→0.25→0.5→1.0, Trả lời ngắn) cùng Động cơ Đại số Máy tính (CAS Engine) chấm chính xác các dạng toán tương đương (0.5 = 1/2 = 0,5).',
  },
  {
    num: '02',
    title: 'Đồ Thị 2D/3D Chuẩn SGK & KaTeX Siêu Tốc',
    desc: 'Hiển thị công thức Toán, bảng biến thiên (tkztab), đồ thị hàm số 2D có thanh trượt tham số và hình học không gian 3D xoay trực tiếp 360° ngay trong câu hỏi và bài giảng.',
  },
  {
    num: '03',
    title: 'Liên Thông 1 Chạm Giữa 7 Phân Hệ',
    desc: 'Soạn đề 1 lần duy nhất (thủ công, AI Gemini, Word/PDF hay LaTeX ex_test.sty) → phát hành Phòng thi, Trình chiếu lớp học, Xuất Word/PDF/ZIP hoặc Đưa sang 14 Trò chơi trong 1 giây.',
  },
  {
    num: '04',
    title: 'KhoGame 14 Trò Chơi + Đấu Trường Live PIN/QR',
    desc: 'Olympia 4 vòng, Đấu trường Kahoot, Kéo Co, Đua Xe, Triệu Phú, Vòng Quay, Đua Vịt gọi tên — hỗ trợ cả trình chiếu lớp học lẫn thi đấu thời gian thực qua Mã PIN 6 số & QR Code.',
  },
  {
    num: '05',
    title: 'Xưởng LaTeX Pro (ex_test.sty) Không Cần MiKTeX',
    desc: 'Trình soạn thảo CodeMirror 6 IDE, kiểm định báo lỗi theo từng dòng, lọc câu trùng, Ma trận đề BGD theo chương KNTT và trộn đa mã giữ nguyên mức độ NB→TH→VD→VDC.',
  },
  {
    num: '06',
    title: 'Offline-First (PWA + IndexedDB) & Telemetry Cloud',
    desc: 'Tự động lưu nháp bài thi chống F5/mất mạng, Bảng Trắng Vô Cực mở ở mọi nơi, hỗ trợ Light/Dark Mode và bảng quản trị Telemetry Cloud + Sao lưu toàn hệ thống JSON v4.0.',
  },
];

const INTRO_SHARE_TEXT = `🎓 GIỚI THIỆU HỆ SINH THÁI TOÁN HỌC HỢP NHẤT EDUMATH TBS UNIFIED v4.0
(Trường TH-THCS-THPT Thanh Bình — Math-IT DTH)

EDUMATH TBS Unified v4.0 là nền tảng dạy học, khảo thí và đấu trí Toán học "Tất cả trong một" chuẩn Chương trình GDPT 2018 & Công văn 7991:
✅ Phòng Thi Học Sinh 3 Phần (TN • Đúng/Sai lũy tiến • Trả lời ngắn CAS), tự lưu nháp chống mất bài khi F5/rớt mạng, Sổ tay Lý thuyết & Bảng trắng nháp tức thì.
✅ Studio Giáo Viên 13 Tab: Soạn đề AI Gemini / Ma trận / LaTeX, Đồ thị 2D/3D chuẩn SGK, Lý thuyết Micro-Learning, Trình chiếu có vòng quay đội & âm thanh, Xuất hồ sơ Word/PDF/ZIP CV 7991.
✅ Xưởng LaTeX Pro (CodeMirror 6 + ex_test.sty): Linter báo lỗi từng dòng, bốc đề theo ma trận chương KNTT, trộn đa mã giữ nguyên mức độ mà không cần cài MiKTeX.
✅ KhoGame 14 Trò Chơi & Đấu Trường Trực Tuyến (Live RTDB PIN 6 số / QR): Biến mọi giờ ôn tập thành sân chơi tri thức sôi động.
✅ Bảng Vàng Vinh Danh 4 Phạm Vi (Toàn trường / Khối / Lớp / Cá nhân) & Quản Trị Cloud Telemetry thời gian thực.`;

const STUDENT_BLOCKS: GuideVisualBlock[] = [
  {
    step: 'Bước 1',
    title: 'Đăng nhập (tùy chọn) & Ôn tập Kho Đề + Infographic 6–12',
    bullets: [
      'Bấm nút Đăng nhập (góc phải trên cùng) → tab Học sinh → nhập Mã HS / SBD và Mật khẩu do giáo viên cấp (hoặc bấm trực tiếp vào Kho Đề để tự luyện ngay không cần đăng nhập).',
      'Mở tab Kho Đề & Infographic trên Trang chủ: lọc theo Khối lớp (Toán 6–12) để chọn đề tự luyện hoặc bấm sang tab Infographic 6–12 xem sơ đồ tư duy HD phóng to.',
    ],
    image: '/guide/02_kho_de_infographic.png',
    imageCaption: 'Kho Đề Tự Luyện (58+ đề) và Thư viện Infographic Sơ đồ tư duy Toán 6–12',
  },
  {
    step: 'Bước 2',
    title: 'Vào Phòng Thi & Làm Bài Chuẩn 3 Phần GDPT 2018 (/student)',
    bullets: [
      'Nhập Mã đề từ giáo viên (hoặc bấm Vào Làm Bài từ Kho đề), xác nhận SBD – Họ tên – Lớp và Mật khẩu phòng thi (nếu có).',
      'Chế độ Tự luyện: Có Gợi ý từng bậc, quyền trợ giúp 50:50, Đóng băng đồng hồ 60s và mở Sổ tay Lý thuyết ngay trong bài.',
      'Chế độ Thi nghiêm túc: Khóa đơn phiên, tắt Sổ tay Lý thuyết và cảnh báo chuyển tab (3 lần tự nộp bài).',
      'Bấm nút Bảng nháp màu cam để vẽ/tính nháp trên Bảng Trắng Vô Cực. Hệ thống tự lưu nháp liên tục — lỡ bấm F5 vẫn khôi phục làm tiếp được ngay!',
    ],
    tip: 'Ở Phần III (Trả lời ngắn), Động cơ CAS chấm tương đương tự động: 0.5, 0,5 hay 1/2 đều được tính đúng.',
    image: '/guide/03_phong_thi_hs.png',
    imageCaption: 'Phòng Thi Học Sinh với Phiếu 3 phần, Đồng hồ đếm ngược, 50:50, Sổ tay Lý thuyết & Bảng nháp',
  },
  {
    step: 'Bước 3',
    title: 'Tra Cứu Điểm, Bảng Vàng 4 Phạm Vi & Đấu Trường Live PIN',
    bullets: [
      'Sau khi nộp bài, xem ngay Tổng điểm, điểm từng phần và Lời giải chi tiết chuẩn KaTeX (hoặc In Phiếu Điểm A4 4 mẫu).',
      'Mở tab Tra cứu & Bảng Vàng trên Trang chủ: tra cứu theo 4 phạm vi Toàn trường • Theo Khối • Theo Lớp • Tra cứu Cá nhân và lọc theo Mã đề thi.',
      'Tham gia trò chơi lớp học: Vào KhoGame → bấm Nhập PIN Thi Đấu (hoặc quét QR trên màn chiếu giáo viên) → nhập Mã PIN 6 số, chọn Avatar và thi đấu trực tuyến!',
    ],
    image: '/guide/04_bang_vang.png',
    imageCaption: 'Bảng Vàng Vinh Danh 3D & Tra cứu điểm 4 phạm vi đồng bộ Cloud',
  },
];

const TEACHER_BLOCKS: GuideVisualBlock[] = [
  {
    step: 'Bước 1',
    title: 'Đăng nhập & Làm chủ Studio Giáo Viên 13 Tab (/teacher)',
    bullets: [
      'Bấm Đăng nhập → tab Giáo viên → dùng tài khoản Google đã được phân quyền hoặc Mã PIN Giáo viên.',
      'Thanh công cụ trên cùng hỗ trợ 1 chạm: Nhập Đề / AI / LaTeX (từ PDF/Word/Ảnh/JSON/.tex) • Xuất CV 7991 / Word / ZIP • Đưa sang 14 Game • LaTeX Pro • Thi thử • Xuất bản Cloud.',
      'Soạn câu hỏi trực quan tại 3 tab P.I / P.II / P.III kèm khung Xem trước trực tiếp <1ms (KaTeX + Đồ thị 2D/3D chuẩn SGK) và nút Math Visual Studio / Tải ảnh Cloudinary.',
    ],
    tip: 'Luôn kiểm tra tab Kiểm lỗi (0 lỗi) và bấm Thi thử trước khi bấm Xuất bản Cloud để cấp Mã đề 6 ký tự cho học sinh.',
    image: '/guide/05_studio_gv.png',
    imageCaption: 'Studio Giáo Viên 13 Tab với xem trước KaTeX & Đồ thị 2D chuẩn SGK tức thì',
  },
  {
    step: 'Bước 2',
    title: 'Soạn Lý Thuyết Micro-Learning (Chia đôi Xem trước SGK)',
    bullets: [
      'Tab Lý thuyết & Bài giảng: Soạn chuyên đề 4 phần (Kiến thức trọng tâm + Ví dụ, Công thức & Mẹo giải, Bài toán thực tế, Tự luyện), tạo Slide giảng dạy từng bước và đồng bộ thẳng với kho 20+ chuyên đề trên Cloud.',
      'Tích hợp Trợ lý AI Gemini biên soạn chuyên đề 1 chạm và trình chiếu Slide từng bước ngay trên lớp.',
    ],
    image: '/guide/06_ly_thuyet_studio.png',
    imageCaption: 'Studio Soạn Lý Thuyết & Micro-Learning chia đôi màn hình xem trước chuẩn SGK',
  },
  {
    step: 'Bước 3',
    title: 'Trình Chiếu Giảng Bài, Vòng Quay Đội & Đồ Thị 2D/3D Chuẩn SGK',
    bullets: [
      'Tab Trình chiếu: Phóng to câu hỏi giảng trên bảng với 4 thẻ đáp án 3D pastel dễ nhìn, đếm ngược 30s/60s, trợ giúp 50:50 và Vòng quay chọn đội có âm thanh hồi hộp tùy chỉnh.',
      'Đồ thị 2D/3D chuẩn SGK hỗ trợ kéo thanh trượt tham số, xoay hình không gian 360°, bật/tắt lưới và mở Bảng Trắng Vô Cực viết đè ngay khi giảng.',
    ],
    image: '/guide/07_trinh_chieu_2d.png',
    imageCaption: 'Trình Chiếu Giảng Bài trên lớp với Đồ thị 2D chuẩn SGK tương tác',
  },
  {
    step: 'Bước 4',
    title: 'Xưởng LaTeX Pro 5 Tab — CodeMirror 6 IDE & Ma Trận CV 7991 (/latex)',
    bullets: [
      'Mở Xưởng LaTeX Pro để soạn mã ex_test.sty bằng CodeMirror 6 IDE (nền tối One Dark Pro / sáng), dán ảnh Ctrl+V tự đẩy lên Cloudinary và dùng AI Chuyển PDF/Word → LaTeX.',
      'Dùng Tab Ma Trận Đề BGD (CV 7991) chọn số câu NB/TH/VD/VDC theo từng chương KNTT rồi bấm 1 chạm: Bốc vào LaTeX, Bốc sang Studio GV hoặc Bốc thẳng sang 14 Games.',
      'Tab Trộn Đề Đa Mã & In A4 / ZIP: Giữ nguyên mức độ NB→TH→VD→VDC, in 1 hoặc 2 cột A4, xuất gói ZIP ex_test.sty và Excel bảng đáp án.',
    ],
    image: '/guide/08_latex_pro.png',
    imageCaption: 'Xưởng LaTeX Pro 5 Tab tích hợp CodeMirror 6 IDE, Ma trận 7991 và Trộn đa mã',
  },
  {
    step: 'Bước 5',
    title: 'Tổ Chức 14 Trò Chơi & Đấu Trường Live RTDB PIN/QR (/games)',
    bullets: [
      'Chọn 1 trong 5 nguồn câu hỏi ngay tại Sảnh KhoGame (bao gồm Kho Đề Lưu Cloud 58+ đề, Đề từ Studio GV, Ngân hàng, File JSON/TeX hoặc Bộ mẫu).',
      'Bấm Thiết lập & Chơi để chơi chia đội trên máy chiếu (hoặc dùng Đua Vịt Gọi Tên để gọi học sinh ngẫu nhiên).',
      'Bấm nút ✨ PIN để mở Đấu Trường Trực Tuyến: chiếu Mã PIN 6 số & QR Code → điều khiển từng câu hỏi → xem Biểu đồ đáp án A/B/C/D Live và vinh danh Top 3!',
    ],
    image: '/guide/09_khogame_live.png',
    imageCaption: 'Sân Chơi Tri Thức KhoGame 14 Trò chơi & Đấu trường Trực tuyến Live RTDB PIN/QR',
  },
];

const ADMIN_BLOCKS: GuideVisualBlock[] = [
  {
    step: 'Bước 1',
    title: 'Mở khóa SuperAdmin (SHA-256 / SSO) & Giám sát Telemetry Cloud (/storage)',
    bullets: [
      'Mở mục Admin Cloud (/storage) trên thanh điều hướng. Đăng nhập tài khoản SuperAdmin (mặc định tailieutoantbs@gmail.com — tự động mở khóa SSO nếu đã đăng nhập SuperAdmin trên Header).',
      'Tab Tổng quan & Telemetry Cloud hiển thị thời gian thực 6 chỉ số Firestore (Đề xuất bản, Bài giảng Lý thuyết, Infographic 6–12, Học sinh, Lượt nộp bài, GV phân quyền) và 7 bảng IndexedDB cục bộ.',
      'Theo dõi thanh dung lượng trình duyệt, bấm Đồng bộ ngoại tuyến để đẩy các bài nộp bị kẹt khi rớt mạng lên Firestore, hoặc Dọn cache Đề cục bộ khi cần.',
    ],
    image: '/guide/10_admin_cloud.png',
    imageCaption: 'Bảng Điều Khiển Admin Cloud với Telemetry Firestore thời gian thực & Quản trị hạ tầng',
  },
  {
    step: 'Bước 2',
    title: 'Kiểm Tra Kết Nối 5 Hạ Tầng & Cấu Hình Địa Chỉ Lưu Trữ Online',
    bullets: [
      'Bấm nút Kiểm tra kết nối để đo tốc độ phản hồi (ms) và trạng thái của 5 dịch vụ: Firebase, Google (GAS/Drive/Sheet), Supabase, Cloudinary và LaTeX RTDB.',
      'Vào tab Địa chỉ Lưu trữ Online để đổi dự án Firebase (chỉ cần dán đoạn firebaseConfig rồi bấm Tách tự động), dán link thư mục Google Drive hoặc link Google Sheet (hệ thống tự tách ID) → bấm Lưu & Áp dụng ngay.',
      'Dùng tab Hồ sơ Môi trường để lưu nhiều bộ cấu hình (VD: Năm học 2026–2027, Server Dự phòng) và chuyển đổi trong 1 chạm.',
    ],
  },
  {
    step: 'Bước 3',
    title: 'Sao Lưu & Khôi Phục Toàn Hệ Thống JSON v4.0, Bảo Mật & Phân Quyền',
    bullets: [
      'Tab Sao lưu & Khôi phục JSON (Mục 1): Bấm Xuất Full System Backup (.json) định kỳ để đóng gói trọn bộ 7 bảng IndexedDB, Infographic và Cấu hình Cloud; bấm Khôi phục từ Full Backup (.json) để phục hồi nguyên vẹn trên máy mới.',
      'Tab Tài khoản & Mật Khẩu Admin: Đổi mật khẩu SuperAdmin (băm SHA-256 có muối) và theo dõi 30 thao tác quản trị gần nhất tại tab Nhật ký thay đổi.',
      'Phân quyền Giáo viên: Mở Studio GV → tab Phân quyền & PIN để thêm/gỡ email Google Giáo viên và quản lý mã PIN chung của tổ Toán.',
    ],
  },
];

const EXPORT_IMAGE_LIST: Array<{ key: string; url: string; caption: string }> = [
  { key: '01', url: '/guide/01_trang_chu.png', caption: 'Hình 1: Trang chủ Hệ sinh thái Toán học Hợp nhất EDUMATH TBS Unified v4.0' },
  { key: '02', url: '/guide/02_kho_de_infographic.png', caption: 'Hình 2: Kho Đề Tự Luyện (58+ đề) & Thư viện Infographic Sơ đồ tư duy Toán 6–12' },
  { key: '03', url: '/guide/03_phong_thi_hs.png', caption: 'Hình 3: Phòng Thi Học Sinh chuẩn 3 phần GDPT 2018 tích hợp Sổ tay & Bảng nháp' },
  { key: '04', url: '/guide/04_bang_vang.png', caption: 'Hình 4: Bảng Vàng Vinh Danh 3D & Tra cứu điểm 4 phạm vi đồng bộ Cloud' },
  { key: '05', url: '/guide/05_studio_gv.png', caption: 'Hình 5: Studio Giáo Viên 13 Tab với xem trước KaTeX & Đồ thị 2D chuẩn SGK' },
  { key: '06', url: '/guide/06_ly_thuyet_studio.png', caption: 'Hình 6: Studio Soạn Lý Thuyết & Micro-Learning chia đôi màn hình xem trước' },
  { key: '07', url: '/guide/07_trinh_chieu_2d.png', caption: 'Hình 7: Trình Chiếu Giảng Bài với Đồ thị 2D chuẩn SGK tương tác' },
  { key: '08', url: '/guide/08_latex_pro.png', caption: 'Hình 8: Xưởng LaTeX Pro 5 Tab tích hợp CodeMirror 6 IDE & Ma trận CV 7991' },
  { key: '09', url: '/guide/09_khogame_live.png', caption: 'Hình 9: Sân Chơi Tri Thức KhoGame 14 Trò chơi & Đấu trường Live RTDB PIN/QR' },
  { key: '10', url: '/guide/10_admin_cloud.png', caption: 'Hình 10: Quản Trị Admin Cloud với Telemetry Firestore thời gian thực & Full Backup JSON' },
];

async function fetchImageAsDataUrl(url: string): Promise<string> {
  try {
    const res = await fetch(url);
    if (!res.ok) return url;
    const blob = await res.blob();
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : url);
      reader.onerror = () => resolve(url);
      reader.readAsDataURL(blob);
    });
  } catch {
    return url;
  }
}

function buildStandaloneGuideHtml(imgMap: Record<string, string>, isWordDoc: boolean): string {
  const fig = (key: string, caption: string) => {
    const src = imgMap[key] || `/guide/${key}.png`;
    return `<figure class="fig"><img src="${src}" alt="${caption}" ${isWordDoc ? 'width="610"' : ''} /><figcaption>${caption}</figcaption></figure>`;
  };

  const renderBlocks = (blocks: GuideVisualBlock[]) =>
    blocks
      .map((b) => {
        const key = b.image ? b.image.replace('/guide/', '').slice(0, 2) : '';
        return `<div class="card">
          <h3><span class="step">${b.step}</span> ${b.title}</h3>
          <ul>${b.bullets.map((x) => `<li>${x}</li>`).join('')}</ul>
          ${b.tip ? `<div class="tip"><b>Mẹo nhanh:</b> ${b.tip}</div>` : ''}
          ${key && b.imageCaption ? fig(key, b.imageCaption) : ''}
        </div>`;
      })
      .join('');

  return `<!DOCTYPE html>
<html lang="vi" ${isWordDoc ? 'xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"' : ''}>
<head>
<meta charset="utf-8" />
<title>Giới Thiệu &amp; Hướng Dẫn Sử Dụng — EDUMATH TBS Unified v4.0</title>
<style>
  @page { size: A4; margin: 15mm 14mm; }
  body { font-family: "Segoe UI", Arial, sans-serif; color: #0f172a; line-height: 1.55; max-width: 860px; margin: 0 auto; padding: 20px; background: #ffffff; }
  .hero { background: #1e1b4b; color: #ffffff; padding: 24px 26px; border-radius: 16px; margin-bottom: 18px; }
  .hero h1 { margin: 0 0 6px; font-size: 20pt; color: #ffffff; }
  .hero p { margin: 0; font-size: 10.5pt; color: #e0e7ff; }
  .badge { display: inline-block; background: #4f46e5; color: #fff; font-size: 9pt; font-weight: 700; padding: 3px 10px; border-radius: 99px; margin-bottom: 8px; }
  h2 { font-size: 15pt; color: #1e3a8a; border-bottom: 2px solid #4f46e5; padding-bottom: 5px; margin-top: 26px; page-break-after: avoid; }
  h3 { font-size: 11.5pt; color: #0f172a; margin: 0 0 8px; }
  .step { display: inline-block; background: #4f46e5; color: #fff; font-size: 9pt; padding: 2px 8px; border-radius: 6px; margin-right: 6px; }
  .grid { width: 100%; border-collapse: collapse; margin: 12px 0; font-size: 10pt; }
  .grid th, .grid td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; vertical-align: top; }
  .grid th { background: #eef2ff; color: #1e1b4b; }
  .card { border: 1px solid #cbd5e1; border-left: 4px solid #4f46e5; border-radius: 10px; padding: 14px 16px; margin: 14px 0; background: #f8fafc; page-break-inside: avoid; }
  .card ul { margin: 6px 0 6px 18px; padding: 0; font-size: 10.2pt; }
  .card li { margin-bottom: 5px; }
  .tip { background: #fef3c7; border: 1px solid #f59e0b; border-radius: 8px; padding: 8px 10px; font-size: 9.8pt; color: #78350f; margin-top: 8px; }
  .fig { margin: 12px 0 4px; text-align: center; page-break-inside: avoid; }
  .fig img { max-width: 100%; height: auto; border: 1px solid #cbd5e1; border-radius: 8px; }
  .fig figcaption { font-size: 9.2pt; color: #475569; font-style: italic; margin-top: 5px; }
  .footer { margin-top: 28px; padding-top: 12px; border-top: 1px solid #cbd5e1; font-size: 9.5pt; color: #64748b; text-align: center; }
  @media print { body { padding: 0; } .no-print { display: none; } }
</style>
</head>
<body>
  <div class="hero">
    <div class="badge">TRƯỜNG TH–THCS–THPT THANH BÌNH • MATH-IT DTH</div>
    <h1>EDUMATH TBS UNIFIED v4.0</h1>
    <p>Bài Giới Thiệu Nền Tảng &amp; Cẩm Nang Hướng Dẫn Sử Dụng Chi Tiết Theo 3 Vai Trò: Học Sinh • Giáo Viên • Admin</p>
  </div>

  <h2>PHẦN 1: GIỚI THIỆU HỆ SINH THÁI TOÁN HỌC HỢP NHẤT EDUMATH TBS v4.0</h2>
  <p><b>EDUMATH TBS Unified v4.0</b> là hệ sinh thái dạy học, khảo thí chuẩn <b>Chương trình GDPT 2018 &amp; Công văn 7991</b>, sân chơi tri thức <b>14 trò chơi đấu trí trực tuyến</b>, <b>Xưởng LaTeX Pro (ex_test.sty)</b> và <b>Bảng Trắng Vô Cực</b> được hợp nhất trên một nền tảng duy nhất — liên thông dữ liệu chỉ bằng 1 chạm.</p>
  ${fig('01', 'Hình 1: Trang chủ Hệ sinh thái Toán học Hợp nhất EDUMATH TBS Unified v4.0')}

  <table class="grid">
    <thead><tr><th style="width:28%;">Điểm Đột Phá Công Nghệ</th><th>Giá Trị Thực Tiễn Trong Giảng Dạy &amp; Học Tập</th></tr></thead>
    <tbody>
      ${INTRO_HIGHLIGHTS.map((h) => `<tr><td><b>${h.num}. ${h.title}</b></td><td>${h.desc}</td></tr>`).join('')}
    </tbody>
  </table>

  <table class="grid">
    <thead><tr><th>Vai trò</th><th>Cách đăng nhập</th><th>Không gian &amp; Quyền hạn chính</th></tr></thead>
    <tbody>
      <tr><td><b>👨‍🎓 Học sinh</b></td><td>Mã HS (SBD) + Mật khẩu <i>(hoặc tự luyện trực tiếp)</i></td><td>Kho Đề &amp; Infographic 6–12, Phòng Thi 3 phần CAS, Bảng Vàng 4 phạm vi, Đấu trường Live PIN, Bảng trắng</td></tr>
      <tr><td><b>👩‍🏫 Giáo viên</b></td><td>Google Giáo viên (đã phân quyền) hoặc Mã PIN GV</td><td>Studio GV 13 Tab, Xưởng LaTeX Pro, Ma trận 7991, Lý thuyết Micro-Learning, Trình chiếu, Host 14 Game Live</td></tr>
      <tr><td><b>🛡️ Admin</b></td><td>Email SuperAdmin (SHA-256) / tự mở khóa SSO</td><td>Telemetry Cloud Firestore &amp; IndexedDB, Kiểm tra 5 hạ tầng, Đổi Firebase/Drive/Sheet, Full System Backup JSON, Phân quyền GV</td></tr>
    </tbody>
  </table>

  <h2>PHẦN 2: HƯỚNG DẪN SỬ DỤNG DÀNH CHO HỌC SINH</h2>
  ${renderBlocks(STUDENT_BLOCKS)}

  <h2>PHẦN 3: HƯỚNG DẪN SỬ DỤNG DÀNH CHO GIÁO VIÊN</h2>
  ${renderBlocks(TEACHER_BLOCKS)}

  <h2>PHẦN 4: HƯỚNG DẪN SỬ DỤNG DÀNH CHO ADMIN (QUẢN TRỊ HỆ THỐNG)</h2>
  ${renderBlocks(ADMIN_BLOCKS)}

  <h2>PHẦN 5: PHÍM TẮT &amp; BẢNG QUY ĐỔI ĐIỂM CHUẨN GDPT 2018</h2>
  <table class="grid">
    <thead><tr><th>Tiện ích / Quy tắc</th><th>Mô tả nhanh</th></tr></thead>
    <tbody>
      <tr><td><b>Ctrl + K</b></td><td>Mở thanh Tìm kiếm &amp; Chuyển nhanh giữa 7 phân hệ ở mọi trang</td></tr>
      <tr><td><b>Nút Bảng Trắng (Header)</b></td><td>Mở Bảng Trắng Vô Cực (nét đứt, hình 2D/3D, lưới ô ly, xuất PNG) phủ nổi ngay trên đề thi/bài giảng</td></tr>
      <tr><td><b>Light / Dark Mode &amp; A-/A+</b></td><td>Chuyển chế độ Sáng/Tối dịu mắt và phóng to cỡ chữ khi chiếu lớp học</td></tr>
      <tr><td><b>Thang điểm chuẩn 3 Phần</b></td><td><b>Phần I:</b> 0,25đ/câu • <b>Phần II (4 ý Đ/S):</b> 1 ý = 0,10 | 2 ý = 0,25 | 3 ý = 0,50 | 4 ý = 1,00đ • <b>Phần III:</b> 0,50đ/câu (CAS Engine)</td></tr>
    </tbody>
  </table>

  <div class="footer">
    EDUMATH TBS Unified v4.0 • Trường TH–THCS–THPT Thanh Bình (Math-IT DTH) • Tài liệu hướng dẫn kèm hình minh họa tự chứa 100%
  </div>
</body>
</html>`;
}

function buildWordMhtmlDocument(htmlBody: string, base64ImgMap: Record<string, string>): string {
  const boundary = '----=_NextPart_EDUMATH_TBS_V4_GUIDE';
  let bodyWithRefs = htmlBody;
  const parts: string[] = [];

  for (const [key, dataUrl] of Object.entries(base64ImgMap)) {
    const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (!match) continue;
    const mime = match[1];
    const b64 = match[2];
    const loc = `file:///C:/edumath_guide/img_${key}.png`;
    bodyWithRefs = bodyWithRefs.split(dataUrl).join(loc);
    const wrapped = b64.replace(/.{1,76}/g, '$&\r\n');
    parts.push(
      `--${boundary}\r\nContent-Location: ${loc}\r\nContent-Transfer-Encoding: base64\r\nContent-Type: ${mime}\r\n\r\n${wrapped}\r\n`
    );
  }

  return [
    'MIME-Version: 1.0',
    `Content-Type: multipart/related; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Location: file:///C:/edumath_guide/index.htm',
    'Content-Transfer-Encoding: 8bit',
    'Content-Type: text/html; charset="utf-8"',
    '',
    bodyWithRefs,
    '',
    ...parts,
    `--${boundary}--`,
  ].join('\r\n');
}

export const IllustratedRoleGuideSection: React.FC = () => {
  const navigate = navigateLegacyRoute;
  const { toast } = useWorkspaceStore();

  const [roleView, setRoleView] = useState<RoleView>('intro');
  const [copiedIntro, setCopiedIntro] = useState(false);
  const [exportingType, setExportingType] = useState<'doc' | 'html' | 'print' | null>(null);
  const [lightbox, setLightbox] = useState<{ src: string; caption: string } | null>(null);

  const handleCopyIntro = async () => {
    try {
      await navigator.clipboard.writeText(INTRO_SHARE_TEXT);
      setCopiedIntro(true);
      toast('Đã sao chép bài giới thiệu chuẩn để dán lên Website / Fanpage / Zalo!', 'success');
      setTimeout(() => setCopiedIntro(false), 2500);
    } catch {
      toast('Không thể sao chép tự động — hãy thử lại.', 'warning');
    }
  };

  const handleExport = async (mode: 'doc' | 'html' | 'print') => {
    setExportingType(mode);
    try {
      const entries = await Promise.all(
        EXPORT_IMAGE_LIST.map(async (item) => [item.key, await fetchImageAsDataUrl(item.url)] as const)
      );
      const imgMap = Object.fromEntries(entries);
      const html = buildStandaloneGuideHtml(imgMap, mode === 'doc');

      if (mode === 'print') {
        const win = window.open('', '_blank', 'width=980,height=760');
        if (!win) {
          toast('Trình duyệt đang chặn cửa sổ bật lên — hãy cho phép để in PDF A4.', 'warning');
          return;
        }
        win.document.write(html);
        win.document.close();
        win.focus();
        setTimeout(() => win.print(), 400);
        return;
      }

      const content = mode === 'doc' ? buildWordMhtmlDocument(html, imgMap) : '\uFEFF' + html;
      const mime = mode === 'doc' ? 'application/msword;charset=utf-8' : 'text/html;charset=utf-8';
      const ext = mode === 'doc' ? 'doc' : 'html';
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Gioi_Thieu_Va_Huong_Dan_EDUMATH_TBS_v4.${ext}`;
      a.click();
      URL.revokeObjectURL(url);
      toast(
        mode === 'doc'
          ? 'Đã tải tệp Word (.doc) chuẩn MHTML kèm đầy đủ 10 ảnh minh họa!'
          : 'Đã tải tệp HTML kèm đầy đủ 10 ảnh minh họa (mở bất kỳ máy nào & bấm Ctrl+P in PDF)!',
        'success'
      );
    } catch {
      toast('Có lỗi khi đóng gói tài liệu xuất bản.', 'error');
    } finally {
      setExportingType(null);
    }
  };

  const renderVisualBlocks = (blocks: GuideVisualBlock[], accent: string, cta?: { label: string; path: string }) => (
    <div className="space-y-4">
      {blocks.map((block) => (
        <div
          key={block.step + block.title}
          className="rounded-2xl bg-white/90 dark:bg-slate-900/75 border border-slate-200/90 dark:border-slate-800 p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center"
        >
          <div className={block.image ? 'lg:col-span-6 space-y-3' : 'lg:col-span-12 space-y-3'}>
            <div className="flex items-center gap-2.5">
              <span className={`px-2.5 py-1 rounded-lg text-[11px] font-black text-white bg-gradient-to-r ${accent} shadow-sm`}>
                {block.step}
              </span>
              <h4 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white leading-snug">
                {block.title}
              </h4>
            </div>
            <ul className="space-y-2 text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed">
              {block.bullets.map((b, i) => (
                <li key={i} className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
            {block.tip && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 text-xs text-amber-900 dark:text-amber-200">
                <strong>💡 Mẹo nhanh:</strong> {block.tip}
              </div>
            )}
          </div>

          {block.image && (
            <div className="lg:col-span-6">
              <button
                type="button"
                onClick={() => setLightbox({ src: block.image!, caption: block.imageCaption || block.title })}
                className="group relative block w-full rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 shadow-md hover:shadow-xl transition text-left bg-slate-100 dark:bg-slate-950"
              >
                <img
                  src={block.image}
                  alt={block.imageCaption || block.title}
                  loading="lazy"
                  className="w-full h-auto object-cover group-hover:scale-[1.015] transition-transform duration-300"
                />
                <div className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-slate-900/75 text-white text-[11px] font-bold inline-flex items-center gap-1 opacity-90 group-hover:opacity-100">
                  <ZoomIn className="w-3.5 h-3.5" /> Phóng to
                </div>
                {block.imageCaption && (
                  <div className="px-3 py-2 bg-white/95 dark:bg-slate-900/95 border-t border-slate-200 dark:border-slate-800 text-[11.5px] font-semibold text-slate-600 dark:text-slate-300">
                    {block.imageCaption}
                  </div>
                )}
              </button>
            </div>
          )}
        </div>
      ))}

      {cta && (
        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={() => navigate(cta.path)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-extrabold tbs-btn-primary"
          >
            {cta.label} <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="tbs-glass rounded-3xl p-5 sm:p-7 border-t-4 border-indigo-600 space-y-5">
      {/* Top Bar: Title + Word / HTML / PDF Export Buttons */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800 pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-200">
              <Sparkles className="w-3.5 h-3.5" /> GIỚI THIỆU &amp; CẨM NANG CÓ ẢNH MINH HỌA (10 HÌNH THỰC TẾ)
            </span>
          </div>
          <h3 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
            Giới Thiệu EDUMATH TBS v4.0 &amp; Hướng Dẫn Theo 3 Vai Trò
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Chọn đúng vai trò của bạn để xem từng bước kèm ảnh chụp thực tế, hoặc tải bản Word (.doc) / HTML để in phát cho giáo viên, phụ huynh &amp; học sinh.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopyIntro}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {copiedIntro ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedIntro ? 'Đã chép bài GT' : 'Sao chép bài giới thiệu'}
          </button>
          <button
            type="button"
            disabled={exportingType !== null}
            onClick={() => handleExport('doc')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold tbs-btn-primary disabled:opacity-50"
          >
            {exportingType === 'doc' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileText className="w-3.5 h-3.5" />}
            Tải Word (.doc)
          </button>
          <button
            type="button"
            disabled={exportingType !== null}
            onClick={() => handleExport('html')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold tbs-btn-emerald disabled:opacity-50"
          >
            {exportingType === 'html' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Globe className="w-3.5 h-3.5" />}
            Tải HTML tự chứa
          </button>
          <button
            type="button"
            disabled={exportingType !== null}
            onClick={() => handleExport('print')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 disabled:opacity-50"
          >
            <Printer className="w-3.5 h-3.5" /> In PDF A4
          </button>
        </div>
      </div>

      {/* Role Switcher Pills */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {(
          [
            ['intro', 'Giới thiệu Hệ sinh thái', 'Tổng quan & 6 điểm đột phá', Sparkles, 'from-indigo-600 to-violet-600'],
            ['student', 'Vai trò Học sinh', 'Thi 3 phần • Infographic • Bảng Vàng', GraduationCap, 'from-emerald-600 to-teal-600'],
            ['teacher', 'Vai trò Giáo viên', 'Studio 13 Tab • LaTeX • 14 Games', BookOpenCheck, 'from-blue-600 to-cyan-600'],
            ['admin', 'Vai trò Admin (Quản trị)', 'Telemetry Cloud • Backup JSON', ShieldCheck, 'from-amber-500 to-orange-600'],
          ] as Array<[RoleView, string, string, React.ElementType, string]>
        ).map(([id, title, sub, Icon, grad]) => {
          const active = roleView === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setRoleView(id)}
              className={`p-3.5 rounded-2xl border text-left transition flex items-start gap-3 ${
                active
                  ? `bg-gradient-to-br ${grad} text-white border-transparent shadow-lg`
                  : 'bg-white/85 dark:bg-slate-900/70 border-slate-200 dark:border-slate-800 hover:border-indigo-400 text-slate-800 dark:text-slate-100'
              }`}
            >
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  active ? 'bg-white/20 text-white' : 'bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-300'
                }`}
              >
                <Icon className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <div className="font-extrabold text-xs sm:text-[13px] truncate">{title}</div>
                <div className={`text-[11px] truncate mt-0.5 ${active ? 'text-white/85' : 'text-slate-500 dark:text-slate-400'}`}>
                  {sub}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* VIEW 1: APP INTRODUCTION */}
      {roleView === 'intro' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
            <div className="lg:col-span-6 space-y-3">
              <h4 className="text-base sm:text-lg font-black text-slate-900 dark:text-white leading-snug">
                Hệ Sinh Thái Toán Học Hợp Nhất &ldquo;Tất Cả Trong Một&rdquo; Chuẩn GDPT 2018
              </h4>
              <p className="text-xs sm:text-[13.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
                <strong>EDUMATH TBS Unified v4.0</strong> (<em>Trường TH–THCS–THPT Thanh Bình — Math-IT DTH</em>) kết nối trọn vẹn{' '}
                <strong>Soạn đề AI/LaTeX</strong>, <strong>Giảng bài tương tác 2D/3D chuẩn SGK</strong>,{' '}
                <strong>Khảo thí 3 phần tự chấm bằng động cơ CAS</strong>, <strong>Sân chơi 14 Trò chơi Live PIN/QR</strong>,{' '}
                <strong>Bảng Trắng Vô Cực</strong> và <strong>Quản trị Cloud Telemetry</strong> trên cùng một giao diện hiện đại.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                {INTRO_HIGHLIGHTS.map((h) => (
                  <div
                    key={h.num}
                    className="p-3 rounded-2xl bg-white/90 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-800 space-y-1"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                        {h.num}
                      </span>
                      <span className="font-extrabold text-xs text-slate-900 dark:text-white">{h.title}</span>
                    </div>
                    <p className="text-[11.5px] text-slate-600 dark:text-slate-400 leading-relaxed">{h.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6 space-y-3">
              <button
                type="button"
                onClick={() =>
                  setLightbox({
                    src: '/guide/01_trang_chu.png',
                    caption: 'Trang chủ Hệ sinh thái Toán học Hợp nhất EDUMATH TBS Unified v4.0',
                  })
                }
                className="group relative block w-full rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 shadow-lg hover:shadow-xl transition text-left"
              >
                <img
                  src="/guide/01_trang_chu.png"
                  alt="Trang chủ EDUMATH TBS Unified v4.0"
                  className="w-full h-auto object-cover group-hover:scale-[1.01] transition-transform duration-300"
                />
                <div className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-slate-900/75 text-white text-[11px] font-bold inline-flex items-center gap-1">
                  <ZoomIn className="w-3.5 h-3.5" /> Phóng to
                </div>
                <div className="px-3.5 py-2.5 bg-white/95 dark:bg-slate-900/95 border-t border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Giao diện Trang chủ hợp nhất 7 phân hệ — hỗ trợ Light/Dark Mode &amp; Cài đặt PWA Offline
                </div>
              </button>

              {/* Quick 3-Role Comparison Strip */}
              <div className="grid grid-cols-3 gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => setRoleView('student')}
                  className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-left hover:border-emerald-400"
                >
                  <div className="font-black text-emerald-700 dark:text-emerald-300">👨‍🎓 Học sinh →</div>
                  <div className="text-slate-600 dark:text-slate-300 mt-0.5">Thi 3 phần, Infographic, Live PIN</div>
                </button>
                <button
                  type="button"
                  onClick={() => setRoleView('teacher')}
                  className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-left hover:border-indigo-400"
                >
                  <div className="font-black text-indigo-700 dark:text-indigo-300">👩‍🏫 Giáo viên →</div>
                  <div className="text-slate-600 dark:text-slate-300 mt-0.5">Studio 13 Tab, LaTeX, 14 Games</div>
                </button>
                <button
                  type="button"
                  onClick={() => setRoleView('admin')}
                  className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-left hover:border-amber-400"
                >
                  <div className="font-black text-amber-700 dark:text-amber-300">🛡️ Admin →</div>
                  <div className="text-slate-600 dark:text-slate-300 mt-0.5">Telemetry Cloud, Full Backup</div>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 2: STUDENT ILLUSTRATED GUIDE */}
      {roleView === 'student' &&
        renderVisualBlocks(STUDENT_BLOCKS, 'from-emerald-600 to-teal-600', {
          label: 'Mở Phòng Thi Học Sinh Ngay',
          path: '/student',
        })}

      {/* VIEW 3: TEACHER ILLUSTRATED GUIDE */}
      {roleView === 'teacher' &&
        renderVisualBlocks(TEACHER_BLOCKS, 'from-indigo-600 to-blue-600', {
          label: 'Mở Studio Giáo Viên (13 Tab)',
          path: '/teacher',
        })}

      {/* VIEW 4: ADMIN ILLUSTRATED GUIDE */}
      {roleView === 'admin' &&
        renderVisualBlocks(ADMIN_BLOCKS, 'from-amber-500 to-orange-600', {
          label: 'Mở Bảng Quản Trị Admin Cloud',
          path: '/storage',
        })}

      {/* PORTALED LIGHTBOX (z-[9999]) */}
      {lightbox &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setLightbox(null)}
          >
            <div
              className="relative max-w-5xl w-full bg-white dark:bg-slate-900 rounded-3xl overflow-hidden shadow-2xl border border-slate-700"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3 px-5 py-3 border-b border-slate-200 dark:border-slate-800">
                <span className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">
                  {lightbox.caption}
                </span>
                <button
                  type="button"
                  onClick={() => setLightbox(null)}
                  className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-rose-100 hover:text-rose-600 transition"
                  title="Đóng xem ảnh"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-3 bg-slate-100 dark:bg-slate-950 max-h-[82vh] overflow-auto flex justify-center">
                <img src={lightbox.src} alt={lightbox.caption} className="max-w-full h-auto rounded-xl shadow-md" />
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
