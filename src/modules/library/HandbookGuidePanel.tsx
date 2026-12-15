import React, { useMemo, useState } from 'react';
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
  BookOpen,
  BookOpenCheck,
  GraduationCap,
  Gamepad2,
  FileCode2,
  PenTool,
  Database,
  Search,
  Copy,
  Check,
  Download,
  Printer,
  Sparkles,
  ShieldAlert,
  Radio,
  Keyboard,
  HelpCircle,
  CheckSquare,
  Square,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Layers,
  Award,
  Lightbulb,
  QrCode,
  CloudUpload,
} from 'lucide-react';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { IllustratedRoleGuideSection } from './IllustratedRoleGuideSection';
import { SKILL_INSTRUCTIONS } from '@core/ai-prompt-engine';

type HandbookCategory =
  | 'all'
  | 'create-exam'
  | 'host-room'
  | 'student-exam'
  | 'ecosystem'
  | 'ai-skills'
  | 'shortcuts-faq';

interface GuideStep {
  title: string;
  detail: string;
  tip?: string;
}

interface GuideCard {
  id: string;
  category: Exclude<HandbookCategory, 'all'>;
  badge: string;
  title: string;
  subtitle: string;
  accent: string;
  keywords: string;
  steps: GuideStep[];
  ctaLabel?: string;
  ctaPath?: string;
  ctaAction?: 'whiteboard';
}

interface PromptTemplate {
  id: string;
  tag: string;
  title: string;
  when: string;
  prompt: string;
}

const CATEGORIES: Array<{ id: HandbookCategory; label: string; icon: React.ElementType }> = [
  { id: 'all', label: 'Tất cả', icon: Layers },
  { id: 'create-exam', label: '1. Tạo đề & Xuất bản', icon: BookOpenCheck },
  { id: 'host-room', label: '2. Mở phòng thi & Quản lý', icon: Radio },
  { id: 'student-exam', label: '3. Cách học sinh thi', icon: GraduationCap },
  { id: 'ecosystem', label: '4. Game, LaTeX & Bảng trắng', icon: Gamepad2 },
  { id: 'ai-skills', label: '5. Skill AI & Lệnh mẫu', icon: Sparkles },
  { id: 'shortcuts-faq', label: '6. Phím tắt, Điểm & FAQ', icon: Keyboard },
];

const GUIDE_CARDS: GuideCard[] = [
  {
    id: 'create-manual-matrix',
    category: 'create-exam',
    badge: 'GIÁO VIÊN • TẠO ĐỀ',
    title: 'Cách 1 & 2: Tạo đề mới thủ công hoặc rút tự động theo Ma trận GDPT 2018',
    subtitle: 'Soạn nhanh đủ 3 phần (Trắc nghiệm, Đúng/Sai, Trả lời ngắn) kèm kiểm lỗi & đồ họa 2D/3D.',
    accent: 'from-indigo-600 to-blue-600',
    keywords: 'tạo đề soạn đề thủ công ma trận ngân hàng câu hỏi phần I II III đồ thị 2D 3D BBT cloudinary',
    ctaLabel: 'Mở Studio Giáo Viên',
    ctaPath: '/teacher',
    steps: [
      {
        title: 'Đăng nhập & mở Studio Giáo Viên',
        detail:
          'Bấm nút Đăng nhập (góc phải trên cùng) bằng tài khoản Google Giáo viên hoặc Mã PIN, sau đó chọn tab Studio GV trên thanh điều hướng.',
      },
      {
        title: 'Thiết lập thông tin chung của đề',
        detail:
          'Trên thanh trên cùng của Studio GV: nhập Tên đề thi, chọn Khối (6–12) và chọn Chế độ (Tự luyện hoặc Thi nghiêm túc - Tách đáp án).',
      },
      {
        title: 'Cách A — Tự soạn từng câu (P.I / P.II / P.III)',
        detail:
          'Chọn tab P.I Trắc nghiệm, P.II Đúng/Sai hoặc P.III Trả lời ngắn → bấm "+ Thêm câu hỏi mới". Nhập nội dung dùng LaTeX ($...$), gắn Mã ID Toán 6–12, bổ sung Gợi ý từng bậc (hints) và Lời giải chi tiết.',
        tip: 'Bấm "Math Visual Studio (2D/3D/BBT)" để chèn đồ thị 2D có thanh trượt tham số m, hình không gian 3D kéo-xoay hoặc bảng biến thiên tkztab; bấm "Tải ảnh Cloudinary" để chèn ảnh đề bài.',
      },
      {
        title: 'Cách B — Rút đề tự động từ Ngân hàng & Ma trận',
        detail:
          'Mở tab "Ngân hàng & Ma trận" → lọc theo Khối / Dạng câu / Mức độ (hoặc bấm Đồng bộ Cloud) → cấu hình số câu Phần I (VD: 12), Phần II (VD: 4), Phần III (VD: 6) rồi bấm nút Rút Ma Trận.',
      },
      {
        title: 'Kiểm lỗi tự động trước khi dùng',
        detail:
          'Mở tab "Kiểm lỗi" (hiển thị ngay số lỗi trên thanh thống kê). Hệ thống sẽ báo câu thiếu đáp án, sai định dạng Phần II/III hoặc lỗi cú pháp để sửa triệt để.',
      },
    ],
  },
  {
    id: 'create-ai-import-export',
    category: 'create-exam',
    badge: 'GIÁO VIÊN • NHẬP AI & XUẤT CV 7991',
    title: 'Cách 3 & 4: Nhập đề từ AI / JSON / LaTeX & Xuất hồ sơ Công văn 7991',
    subtitle: 'Bóc tách từ PDF/Word/Ảnh bằng Gemini/GPT/Claude hoặc trộn đa mã đề xuất Word, PDF A4, ZIP LaTeX.',
    accent: 'from-violet-600 to-purple-600',
    keywords: 'nhập đề AI gemini json latex xuất word pdf a4 zip công văn 7991 trộn mã đề',
    ctaLabel: 'Vào Studio GV → Nhập / Xuất',
    ctaPath: '/teacher',
    steps: [
      {
        title: 'Nhập đề siêu tốc bằng nút "Nhập Đề / AI / LaTeX"',
        detail:
          'Tại thanh công cụ Studio GV, bấm nút tím "Nhập Đề / AI / LaTeX". Bạn có 3 lựa chọn: dán/nạp tệp JSON chuẩn (từ Skill AI), dán mã LaTeX \\begin{ex}...\\end{ex}, hoặc nhập Gemini API Key + chủ đề để AI sinh đề trực tiếp.',
      },
      {
        title: 'Xem trước như học sinh trước khi phát hành',
        detail:
          'Bấm nút "Thi thử" trên thanh công cụ Studio GV để kiểm tra trực tiếp hiển thị công thức KaTeX, đồ thị 2D/3D và bàn phím nhập đáp án.',
      },
      {
        title: 'Trộn đa mã đề & Xuất hồ sơ chuẩn Công văn 7991',
        detail:
          'Bấm "Xuất CV 7991 / Word / ZIP" → nhập Tên Sở, Tên Trường, Số lượng mã đề (VD: 4 mã đề bắt đầu từ 101) → tùy chọn kèm Ma trận & Bảng đáp án.',
        tip: 'Hỗ trợ xuất 3 định dạng 1 chạm: In PDF A4 trực tiếp, Xuất Word (.doc — nhúng cả hình SVG/ảnh), và Xuất gói ZIP LaTeX ex_test.sty (gồm từng mã đề .tex + ex_test.sty + BANG_DAP_AN.txt).',
      },
    ],
  },
  {
    id: 'host-exam-room',
    category: 'host-room',
    badge: 'GIÁO VIÊN • MỞ PHÒNG THI',
    title: 'Quy trình Mở Phòng Thi Online & Phát Mã Đề cho Học Sinh',
    subtitle: 'Xuất bản đề lên Cloud, tách khóa đáp án an toàn và gửi link / mã đề cho cả lớp làm bài.',
    accent: 'from-rose-600 to-orange-500',
    keywords: 'mở phòng thi xuất bản cloud mã đề link thi nghiêm túc tách đáp án quản lý điểm excel',
    ctaLabel: 'Mở Studio GV để Xuất bản',
    ctaPath: '/teacher',
    steps: [
      {
        title: 'Chọn đúng chế độ phòng thi trước khi xuất bản',
        detail:
          'Ở thanh trên cùng Studio GV, chọn "Thi nghiêm túc (Tách đáp án)" cho bài kiểm tra lấy điểm (bật chống chuyển tab 3 lần tự nộp, khóa 1 thiết bị, ẩn đáp án đến khi nộp) hoặc "Chế độ Tự luyện" cho bài tập về nhà.',
      },
      {
        title: 'Bấm "Xuất bản Cloud" để tạo Mã Đề duy nhất',
        detail:
          'Bấm nút "Xuất bản Cloud" (góc trên phải). Hệ thống tự động lưu đề thi lên Firestore, tách riêng bảng đáp án bảo mật và cấp một Mã Đề (VD: T12-XXXX) hiển thị ở góc trái.',
      },
      {
        title: 'Gửi Mã Đề hoặc đường link vào thẳng phòng thi cho học sinh',
        detail:
          'Mở tab "Kho Đề Lưu Cloud" trong Studio GV để xem lại mã đề, sao chép đường link trực tiếp dạng /student?code=MA_DE hoặc chiếu Mã Đề lên bảng. Học sinh cũng có thể chọn đề ngay trong mục "Kho Đề & Infographic" trên Trang chủ.',
        tip: 'Bạn có thể đăng thông báo lịch thi + mã đề lên tab "Bảng Tin" ở Trang chủ (nút Chỉnh sửa Bảng Tin) để học sinh mở app là thấy ngay.',
      },
      {
        title: 'Quản lý danh sách học sinh & theo dõi điểm sau giờ thi',
        detail:
          'Dùng tab "Học sinh & Lớp" để thêm học sinh hoặc nhập hàng loạt từ file Excel (.xlsx với cột MaHS/SBD, HoTen, Lop). Sau khi lớp nộp bài, mở tab "Quản Lý Điểm" để lọc theo Mã đề / Khối / Lớp, xem biểu đồ phổ điểm, top câu sai nhiều nhất và xuất bảng điểm Excel.',
      },
    ],
  },
  {
    id: 'host-game-live-room',
    category: 'host-room',
    badge: 'GIÁO VIÊN • PHÒNG ĐẤU LIVE PIN & QR',
    title: 'Mở Phòng Đấu Trò Chơi Trực Tuyến (Mã PIN 6 số & QR Code)',
    subtitle: 'Biến ngay đề thi vừa soạn thành sân chơi 14 Game tương tác cho cả lớp cùng thi đấu qua điện thoại/máy tính.',
    accent: 'from-emerald-600 to-teal-500',
    keywords: 'phòng đấu online PIN 6 số QR code RTDB khogame 14 game đưa sang game đua vịt',
    ctaLabel: 'Mở Sân Chơi KhoGame',
    ctaPath: '/games',
    steps: [
      {
        title: 'Chuyển đề từ Studio GV sang KhoGame chỉ với 1 chạm',
        detail:
          'Trong Studio GV bấm nút xanh "Đưa sang 14 Game" (hoặc mở KhoGame → mục Nguồn câu hỏi chọn "Đề từ Studio GV" / "Bộ mặc định 14 Game × 7 Khối" / "Ngân hàng Hợp nhất").',
      },
      {
        title: 'Chọn hình thức tổ chức trên lớp',
        detail:
          '• Chơi Lớp Học (máy chiếu): Nhập tên các đội (VD: Đội Xanh, Đội Đỏ) rồi bấm "Chơi Lớp Học" ở 1 trong 14 trò chơi.\n• Đấu Trực Tuyến (mỗi HS 1 máy): Bấm nút "Online" ở các game có nhãn LIVE RTDB.',
      },
      {
        title: 'Chiếu Mã PIN 6 số & Mã QR để học sinh tham gia',
        detail:
          'Hệ thống sinh tự động Mã PIN 6 chữ số + Mã QR. Học sinh quét QR hoặc vào KhoGame → "Nhập PIN Thi Đấu", nhập PIN + Tên rồi chờ. Khi thấy đủ danh sách thí sinh, Giáo viên bấm "Bắt Đầu Trận Đấu Ngay".',
      },
    ],
  },
  {
    id: 'student-join-and-do',
    category: 'student-exam',
    badge: 'HỌC SINH • CÁCH VÀO PHÒNG THI',
    title: 'Hướng Dẫn Học Sinh Vào Phòng Thi & Làm Bài 3 Phần GDPT 2018',
    subtitle: 'Từ lúc nhận Mã Đề đến khi làm bài, dùng công cụ hỗ trợ và nộp bài an toàn.',
    accent: 'from-sky-600 to-indigo-600',
    keywords: 'học sinh thi vào phòng thi mã đề SBD trắc nghiệm đúng sai trả lời ngắn bàn phím toán chống gian lận',
    ctaLabel: 'Vào Phòng Thi Học Sinh',
    ctaPath: '/student',
    steps: [
      {
        title: 'Bước 1 — Mở đúng đề thi (3 cách)',
        detail:
          '• Cách 1: Tại Trang chủ → thẻ "Phòng Thi Học Sinh", nhập Mã Đề giáo viên cung cấp (để trống = làm Đề mẫu) → bấm "Vào Phòng Thi Ngay".\n• Cách 2: Vào trực tiếp đường link giáo viên gửi (dạng .../student?code=MA_DE).\n• Cách 3: Trong Phòng Thi Học Sinh, chọn đề từ danh sách thả xuống "Chọn nhanh đề thi" hoặc nhập mã đề và bấm "Tải đề".',
      },
      {
        title: 'Bước 2 — Điền thông tin thí sinh & chọn chế độ',
        detail:
          'Điền Số báo danh / Mã HS, Họ và tên, Lớp (hệ thống tự nhận diện Khối từ tên lớp, VD: 12A1 → Khối 12). Chọn đúng chế độ Tự Luyện hoặc Thi Nghiêm Túc theo yêu cầu giáo viên rồi bấm "Bắt Đầu Làm Bài Ngay".',
      },
      {
        title: 'Bước 3 — Thao tác làm bài cho 3 phần thi',
        detail:
          '• Phần I (Trắc nghiệm 4 lựa chọn): Bấm trực tiếp thẻ đáp án A / B / C / D.\n• Phần II (Đúng / Sai — 4 ý a, b, c, d): Chọn Đúng hoặc Sai cho từng mệnh đề độc lập.\n• Phần III (Trả lời ngắn): Gõ số/biểu thức hoặc dùng Bàn phím Toán nhanh (−, dấu phẩy, phân số a/b, √, π, x²). Động cơ CAS chấp nhận các dạng tương đương (VD: 1/2 = 0.5 = 0,5).',
        tip: 'Với câu có đồ thị 2D, kéo thanh trượt tham số m hoặc di chuột dò tọa độ; với hình 3D, kéo giữ để xoay 360°; bấm nút "Bảng nháp" trên thanh trên cùng để nháp ngay mà không rời trang thi!',
      },
      {
        title: 'Bước 4 — Lưu ý quy chế khi ở Chế độ Thi Nghiêm Túc',
        detail:
          'Tuyệt đối KHÔNG chuyển sang tab khác, không bấm ra cửa sổ ứng dụng khác, không mở F12/DevTools và không đăng nhập cùng 1 SBD trên 2 máy. Hệ thống cảnh báo mỗi lần vi phạm và TỰ ĐỘNG NỘP BÀI ngay ở lần vi phạm thứ 3.',
      },
    ],
  },
  {
    id: 'student-practice-review',
    category: 'student-exam',
    badge: 'HỌC SINH • TỰ LUYỆN & XEM KẾT QUẢ',
    title: 'Quyền Trợ Giúp Tự Luyện, Đối Chiếu Đáp Án & In Phiếu Điểm A4',
    subtitle: 'Tận dụng tối đa tính năng tự học và xuất phiếu kết quả chuẩn sau khi nộp bài.',
    accent: 'from-cyan-600 to-emerald-600',
    keywords: 'tự luyện 50:50 đóng băng gợi ý hints nộp bài đối chiếu đáp án in phiếu điểm A4 4 mẫu xuất json',
    ctaLabel: 'Thử ngay với Đề Mẫu',
    ctaPath: '/student',
    steps: [
      {
        title: 'Sử dụng 3 công cụ hỗ trợ trong Chế độ Tự Luyện',
        detail:
          '• Gợi ý theo bậc (💡): Bấm mở từng gợi ý sư phạm trước khi xem đáp án.\n• Trợ giúp 50:50 (1 lần/đề): Loại bỏ 2 phương án nhiễu ở Phần I.\n• Đóng băng đồng hồ 60s (❄️, 1 lần/đề): Tạm dừng đồng hồ 60 giây để tính toán câu khó.',
      },
      {
        title: 'Nộp bài & chấm điểm tức thì (hỗ trợ cả khi mất mạng)',
        detail:
          'Bấm "Nộp Bài" khi hoàn tất (hoặc hệ thống tự nộp khi hết giờ). Nếu đột ngột mất Internet, bài làm vẫn được lưu an toàn vào IndexedDB trên máy và tự động đồng bộ lên máy chủ ngay khi có mạng trở lại.',
      },
      {
        title: 'Đối chiếu đáp án với 4 chế độ xem thông minh',
        detail:
          'Ngay màn hình kết quả, bạn xem được Tổng điểm (số & bằng chữ), Hạng, điểm từng phần P.I / P.II / P.III và chuyển qua lại 4 chế độ: Tổng hợp, Song song 2 cột, Bài làm HS, hoặc Đáp án chuẩn kèm lời giải chi tiết.',
      },
      {
        title: 'In Phiếu Điểm A4 (4 mẫu) hoặc Xuất tệp JSON bài làm',
        detail:
          'Bấm "In Phiếu A4 (4 Mẫu)" để chọn Mẫu Bộ GD&ĐT / Sở GD&ĐT / Cấp Trường / Phiếu Tự Luyện có sẵn khung chữ ký, hoặc bấm "Xuất JSON" để lưu hồ sơ bài làm gửi giáo viên.',
      },
    ],
  },
  {
    id: 'ecosystem-latex-pro',
    category: 'ecosystem',
    badge: 'TIỆN ÍCH • XƯỞNG LATEX PRO',
    title: 'Xưởng LaTeX Pro (CodeMirror 6 & ex_test.sty) liên thông 2 chiều',
    subtitle: 'Soạn, lọc trùng lặp, trộn mã đề ex_test.sty và chuyển qua lại với Studio GV & KhoGame.',
    accent: 'from-amber-500 to-orange-600',
    keywords: 'latex ex_test codemirror trộn đề zip khử trùng lặp overleaf',
    ctaLabel: 'Mở Xưởng LaTeX Pro',
    ctaPath: '/latex',
    steps: [
      {
        title: 'Đồng bộ 2 chiều với Studio GV',
        detail:
          'Bấm "Lấy từ Studio GV" để xuất toàn bộ đề đang soạn sang mã \\begin{ex}...\\end{ex}. Ngược lại, sau khi dán hoặc soạn mã LaTeX, bấm đồng bộ để đẩy ngược sang Studio GV hoặc sang thẳng 14 Game.',
      },
      {
        title: 'Khử câu hỏi trùng lặp & xem trước trực tiếp',
        detail:
          'Trình soạn thảo CodeMirror 6 tô màu cú pháp TeX, biên dịch xem trước ngay bên cạnh và có nút tự động loại bỏ câu trùng lặp nội dung.',
      },
      {
        title: 'Đóng gói ZIP đa mã đề để biên dịch Overleaf / TeX Live',
        detail:
          'Chọn số mã đề (VD: 4 mã từ 101), chọn kèm lời giải / chế độ in đen trắng rồi bấm xuất ZIP. Gói tải về đã đính kèm sẵn tệp ex_test.sty và bảng đáp án tổng hợp.',
      },
    ],
  },
  {
    id: 'ecosystem-whiteboard-cloud',
    category: 'ecosystem',
    badge: 'TIỆN ÍCH • BẢNG TRẮNG & CLOUD',
    title: 'Bảng Trắng Vô Cực 2D/3D & Trung Tâm Quản Trị Cloud',
    subtitle: 'Dạy học trực quan với hình không gian tự nét đứt, công thức KaTeX và quản trị hạ tầng dữ liệu.',
    accent: 'from-teal-600 to-cyan-600',
    keywords: 'bảng trắng vô cực nét đứt 3D Oxy Oxyz katex đồng hồ xúc xắc cloud firebase cấu hình',
    ctaLabel: 'Bật Bảng Nháp Ngay',
    ctaAction: 'whiteboard',
    steps: [
      {
        title: 'Dùng Bảng Trắng ở 2 chế độ: Toàn màn hình & Nháp phủ nổi',
        detail:
          'Mở tab "Bảng trắng" (/whiteboard) để dạy học toàn màn hình với nhiều trang bảng; hoặc bấm nút vàng "Bảng nháp" ở góc trên phải tại BẤT KỲ phân hệ nào (kể cả khi đang làm bài thi hoặc thuyết trình) để viết nháp đè lên màn hình.',
      },
      {
        title: 'Vẽ nhanh Hình học 2D, Trục Oxy/Oxyz, Hình 3D tự nét đứt & Công thức',
        detail:
          'Mở bảng công cụ Hình khối để vẽ chóp, lăng trụ, hình trụ/nón/cầu tự động kẻ nét đứt các cạnh khuất; chèn công thức KaTeX, giấy nhớ (Sticky Note), ảnh đề bài, đồng hồ bấm giờ và xúc xắc gọi ngẫu nhiên.',
      },
      {
        title: 'Quản trị Lưu trữ Cloud (/storage) & Phân quyền',
        detail:
          'Quản trị viên mở tab "Cloud" (xác thực SHA-256) để kiểm tra độ trễ 4 hạ tầng (Firestore, RTDB, Cloudinary, Apps Script), chuyển đổi hồ sơ lưu trữ hoặc sao lưu cấu hình. Trong Studio GV → tab "Phân quyền & PIN" để thêm email giáo viên Google và đổi Mã PIN.',
      },
    ],
  },
];

const AI_PROMPTS: PromptTemplate[] = [
  {
    id: 'extract-full',
    tag: 'Bóc tách PDF / Word / Ảnh',
    title: '1. Bóc tách trọn vẹn 1 đề thi đính kèm sang JSON chuẩn V4',
    when: 'Khi đã có file PDF/Word/Ảnh đề thi (có hoặc chưa có bảng đáp án cuối file).',
    prompt: `Hãy bóc tách toàn bộ đề thi trong tài liệu đính kèm thành DUY NHẤT 1 khối JSON chuẩn EDUMATH TBS (meta.author ghi "Math - IT DTH").
Yêu cầu:
1. Phân loại chính xác vào round1 (Phần I - MCQ), round2 (Phần II - Đúng/Sai 4 ý a,b,c,d), round3 (Phần III - Trả lời ngắn).
2. Tự đối chiếu bảng đáp án / lời giải cuối tài liệu; tự giải kiểm chứng 2 lần nếu chưa có lời giải chi tiết.
3. Điền đầy đủ hints (2 gợi ý từng bậc không lộ đáp số) cho các câu Thông hiểu trở lên và explanation từng bước dễ hiểu.
4. Nâng cấp đồ thị hàm số sang JSON "plot" (2D), hình không gian/Oxyz sang JSON "solid" (3D kéo-xoay), bảng biến thiên sang \\begin{tkztab}...\\end{tkztab}, bảng số liệu sang \\begin{tabular}...\\end{tabular}.
5. Kiểm tra kỹ escape "\\\\" trong JSON và chỉ trả về duy nhất 1 khối code json.`,
  },
  {
    id: 'generate-cv7991',
    tag: 'Tự sinh đề 12-4-6',
    title: '2. Tự sinh đề kiểm tra chuẩn Công văn 7991 (12 câu P.I • 4 câu P.II • 6 câu P.III)',
    when: 'Khi muốn AI tạo mới hoàn toàn 1 đề kiểm tra định kì theo chủ đề (thay nội dung trong [...]).',
    prompt: `Hãy tự sinh 1 đề kiểm tra môn Toán lớp [12] chủ đề "[Ứng dụng đạo hàm để khảo sát và vẽ đồ thị hàm số]" theo cấu trúc Công văn 7991 (12 câu Phần I, 4 câu Phần II, 6 câu Phần III), xuất ra DUY NHẤT 1 khối JSON chuẩn EDUMATH TBS (author: "Math - IT DTH").
Yêu cầu chất lượng:
1. Lập đầy đủ "matrixData" và "specData" khớp 100% số câu và mức độ (Nhận biết / Thông hiểu / Vận dụng).
2. REASON-FIRST: Tự giải chi tiết trong "explanation" và kiểm chứng độc lập 2 lần trước khi chốt đáp án.
3. Phần III (round3) đáp án là số nguyên hoặc số thập phân (ghi rõ quy tắc làm tròn trong đề).
4. Bắt buộc có ít nhất 2 câu dùng đồ thị 2D tương tác ("plot"), 2 câu dùng hình 3D kéo-xoay ("solid") hoặc SVG bài toán thực tế ("image"), và 2 câu dùng bảng biến thiên ("tkztab") hoặc bảng số liệu ("tabular").
5. Mọi câu Thông hiểu, Vận dụng phải có mảng "hints" (2-3 gợi ý từng bậc).`,
  },
  {
    id: 'quick-game-15p',
    tag: 'Đề 15 phút / KhoGame',
    title: '3. Sinh bộ câu hỏi nhanh 15 phút cho lớp học & 14 Game KhoGame',
    when: 'Cần 10 câu ôn tập nhanh (chỉ gồm Trắc nghiệm & Trả lời ngắn) để chiếu game ngay trên lớp.',
    prompt: `Tự sinh bộ câu hỏi ôn tập 15 phút môn Toán lớp [11], chuyên đề "[Quan hệ vuông góc trong không gian]", gồm 6 câu Phần I (round1) và 4 câu Phần III (round3), round2 để mảng rỗng [].
- Toàn bộ câu hình không gian có cấu hình "solid" (3D kéo-xoay) hoặc SVG rõ nét trong "image", KHÔNG ghi đáp số cần tìm lên hình.
- Thêm "hints" (2 bậc) cho từng câu và đảm bảo đáp số round3 là số nguyên hoặc thập phân gọn. Xuất 1 khối JSON chuẩn EDUMATH TBS.`,
  },
  {
    id: 'interactive-plot-solid',
    tag: 'Đồ thị 2D & Hình 3D',
    title: '4. Tạo câu hỏi chuyên sâu có Đồ thị 2D kéo tham số m hoặc Hình 3D xoay 360°',
    when: 'Khi dạy tương giao, cực trị chứa tham số m hoặc Hình học không gian / Oxyz trực quan.',
    prompt: `Hãy thiết kế [4] câu hỏi Toán [12] (2 câu round1, 1 câu round2, 1 câu round3) kết hợp đồ thị 2D tương tác "plot" (có slider tham số m, trace dò tọa độ, steps dựng hình từng bước) và mô hình 3D kéo-xoay "solid" (khai báo đỉnh P, faces đúng thứ tự vòng đỉnh để tự ẩn nét khuất, fills tô mặt phẳng, segs nổi bật đường cao/góc/khoảng cách).
Không để lộ đáp số trên nhãn hình vẽ. Tự giải kiểm chứng 2 lần và xuất 1 khối JSON chuẩn EDUMATH TBS.`,
  },
  {
    id: 'audit-upgrade-json',
    tag: 'Kiểm định & Nâng cấp',
    title: '5. Kiểm tra đáp án & nâng cấp file JSON cũ (thêm hints + đồ họa 2D/3D)',
    when: 'Đã có file JSON đề thi cũ nhưng muốn kiểm lỗi toán học và bổ sung tính năng tương tác V4.',
    prompt: `Tôi gửi kèm dữ liệu JSON đề thi hiện tại. Hãy kiểm định và nâng cấp thành phiên bản hoàn chỉnh cho EDUMATH TBS v4.0:
1. Giải kiểm chứng lại 100% đáp án (answer / isTrue) và sửa nếu phát hiện sai sót toán học.
2. Bổ sung "hints" (2-3 gợi ý sư phạm từng bậc) cho mọi câu chưa có hints.
3. Chuyển các câu khảo sát hàm số, BBT, hình không gian sang "plot", "solid", hoặc "\\begin{tkztab}...\\end{tkztab}" phù hợp.
4. Giữ nguyên nội dung cốt lõi các câu không cần sửa và xuất lại DUY NHẤT 1 khối JSON hoàn chỉnh.`,
  },
  {
    id: 'infographic-a4-kntt',
    tag: 'Infographic A4 KNTT',
    title: '6. Tạo Infographic Toán A4 chuẩn 4 phần KNTT (Lý thuyết + Phương pháp + 5 bài rèn + 5 bài thực tế)',
    when: 'Khi cần thiết kế tờ Infographic A4 in 2 mặt hoặc xuất ảnh PNG HD nạp vào Kho Infographic 6–12.',
    prompt: `Bạn là Chuyên gia SGK Toán Kết Nối Tri Thức (GDPT 2018) & Nhà thiết kế Infographic A4 của hệ thống EDUMATH TBS v4.0.
Hãy tạo 1 tệp HTML/CSS/SVG + KaTeX khổ A4 (2 trang in 2 mặt, có sẵn nút In PDF A4 và Tải PNG HD bằng html2canvas) cho bài: [Toán 12 KNTT — Bài 2: Giá trị lớn nhất và giá trị nhỏ nhất của hàm số].
Bắt buộc đủ 4 phần:
- PHẦN 1: Tóm tắt lý thuyết KNTT + Hộp Công Thức Vàng + Bẫy thường gặp + Hình vẽ SVG trực quan chuẩn SGK (đồ thị/BBT/hình không gian).
- PHẦN 2: Sơ đồ quy trình giải (B1→B2→B3→B4) + 2 Ví dụ có lời giải chi tiết + Mẹo Casio.
- PHẦN 3: Đúng 5 bài tập rèn từ thấp đến cao (NB → TH → TH+ → VD → VDC) + Đáp số kiểm chứng.
- PHẦN 4: Đúng 5 bài toán áp dụng thực tế (kinh tế, kiến trúc, vật lý, y tế, đời sống) + Gợi ý mô hình hóa & Đáp số đã kiểm tra 2 lần.`,
  },
];

const SHORTCUTS: Array<{ keys: string; scope: string; desc: string }> = [
  { keys: 'Ctrl + K', scope: 'Toàn hệ thống', desc: 'Mở Bảng Lệnh Nhanh: chuyển nhanh 7 phân hệ, bật bảng nháp, đổi Sáng/Tối, phóng to/nhỏ chữ.' },
  { keys: 'Esc', scope: 'Toàn hệ thống', desc: 'Đóng nhanh bảng lệnh, menu tùy chỉnh hoặc hộp thoại đang mở.' },
  { keys: 'Ctrl + Z / Ctrl + Y', scope: 'Bảng trắng vô cực', desc: 'Hoàn tác (Undo) / Làm lại (Redo) nét vẽ và thao tác đối tượng.' },
  { keys: 'Ctrl + D', scope: 'Bảng trắng vô cực', desc: 'Nhân bản nhanh hình khối, trục tọa độ, công thức hoặc giấy nhớ đang chọn.' },
  { keys: 'Delete / Backspace', scope: 'Bảng trắng vô cực', desc: 'Xóa đối tượng đang chọn trên bảng trắng.' },
  { keys: 'Ctrl + Enter', scope: 'Bảng trắng vô cực', desc: 'Chèn nhanh văn bản hoặc công thức LaTeX KaTeX lên bảng.' },
  { keys: 'Nhấp đúp (Double Click)', scope: 'Bảng trắng vô cực', desc: 'Mở sửa trực tiếp Chữ, Công thức Toán hoặc Giấy nhớ đã chèn.' },
];

const PRE_EXAM_CHECKLIST = [
  'Đã kiểm tra tab "Kiểm lỗi (0 lỗi)" trong Studio Giáo Viên.',
  'Đã chọn đúng chế độ "Thi nghiêm túc (Tách đáp án)" và thời gian làm bài (phút).',
  'Đã bấm "Thi thử" để rà soát hiển thị công thức KaTeX, đồ thị 2D/3D và đáp án Phần III.',
  'Đã bấm "Xuất bản Cloud" và sao chép đúng Mã Đề / đường link /student?code=...',
  'Đã nhắc học sinh KHÔNG chuyển tab, KHÔNG mở cửa sổ khác (3 lần vi phạm tự nộp bài).',
];

const FAQ_ITEMS: Array<{ q: string; a: string }> = [
  {
    q: 'Học sinh đang làm bài mà bị rớt mạng (mất Wi-Fi / 4G) thì có bị mất bài không?',
    a: 'Không! EDUMATH TBS v4.0 là ứng dụng PWA hỗ trợ ngoại tuyến: khi bấm Nộp bài lúc mất mạng, hệ thống lưu bài làm vào bộ nhớ IndexedDB trên máy và tự động đồng bộ lên máy chủ ngay khi có Internet trở lại (hoặc học sinh bấm "Xuất JSON" để gửi dự phòng).',
  },
  {
    q: 'Đáp án Phần III (Trả lời ngắn) học sinh nhập dấu chấm hay dấu phẩy, phân số hay số thập phân?',
    a: 'Động cơ Toán học CAS Engine v4.0 tự động chuẩn hóa cả dấu phẩy (0,5) lẫn dấu chấm (0.5) và kiểm tra tương đương đại số (VD: 1/2, 0.5, 0,5 hay biểu thức căn bậc hai tương đương đều được chấm chính xác trong sai số chuẩn).',
  },
  {
    q: 'Cách tính điểm 3 phần chuẩn GDPT 2018 trong app hoạt động như thế nào?',
    a: '• Phần I (Trắc nghiệm): 0,25 điểm / câu đúng (12 câu = 3,0đ).\n• Phần II (Đúng/Sai 4 ý a–d): chấm lũy thừa chuẩn Bộ GD&ĐT — đúng 1 ý: 0,10đ • 2 ý: 0,25đ • 3 ý: 0,50đ • 4 ý: 1,00đ (4 câu = 4,0đ).\n• Phần III (Trả lời ngắn): 0,50 điểm / câu đúng (6 câu = 3,0đ). Tổng = 10,00 điểm.',
  },
  {
    q: 'Làm sao đăng nhập quyền Giáo viên để chỉnh Bảng Tin, Liên Kết hoặc xuất bản đề?',
    a: 'Bấm nút "Đăng nhập" trên thanh trên cùng → chọn tab Giáo viên → đăng nhập bằng Google OAuth (email đã được cấp quyền trong tab Phân quyền & PIN) hoặc nhập Mã PIN Giáo viên.',
  },
  {
    q: 'Nhập Mã Đề báo "Không tìm thấy mã đề trên Cloud" thì xử lý thế nào?',
    a: 'Kiểm tra lại xem giáo viên đã bấm nút "Xuất bản Cloud" trong Studio GV chưa, kiểm tra chính tả mã đề (không thừa dấu cách), hoặc chọn trực tiếp đề từ hộp thả xuống "Chọn nhanh đề thi" trong Phòng Thi Học Sinh.',
  },
];

export const HandbookGuidePanel: React.FC = () => {
  const navigate = navigateLegacyRoute;
  const { setWhiteboardOverlayOpen, toast } = useWorkspaceStore();

  const [category, setCategory] = useState<HandbookCategory>('all');
  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [checkedItems, setCheckedItems] = useState<Record<number, boolean>>({});

  const normalizedQuery = query.trim().toLowerCase();

  const filteredCards = useMemo(() => {
    return GUIDE_CARDS.filter((c) => {
      if (category !== 'all' && c.category !== category) return false;
      if (!normalizedQuery) return true;
      const haystack = `${c.title} ${c.subtitle} ${c.badge} ${c.keywords} ${c.steps.map((s) => `${s.title} ${s.detail}`).join(' ')}`.toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [category, normalizedQuery]);

  const filteredPrompts = useMemo(() => {
    if (category !== 'all' && category !== 'ai-skills') return [];
    if (!normalizedQuery) return AI_PROMPTS;
    return AI_PROMPTS.filter((p) =>
      `${p.tag} ${p.title} ${p.when} ${p.prompt}`.toLowerCase().includes(normalizedQuery)
    );
  }, [category, normalizedQuery]);

  const showShortcutsFaq = category === 'all' || category === 'shortcuts-faq';
  const showAiDownloads = category === 'all' || category === 'ai-skills';

  const handleCopy = async (id: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      toast(`Đã sao chép "${label}" vào bộ nhớ tạm!`, 'success');
      window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 2000);
    } catch {
      toast('Trình duyệt chặn copy tự động — hãy bôi đen và nhấn Ctrl+C.', 'warning');
    }
  };

  const toggleCheck = (idx: number) => {
    setCheckedItems((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const checkedCount = PRE_EXAM_CHECKLIST.filter((_, i) => checkedItems[i]).length;

  const handlePrintHandbook = () => {
    const win = window.open('', '_blank', 'width=960,height=760');
    if (!win) {
      window.print();
      return;
    }
    const cardsHtml = GUIDE_CARDS.map(
      (c) => `
      <section style="margin-bottom:18px;page-break-inside:avoid;border:1px solid #cbd5e1;border-radius:10px;padding:12px 16px;">
        <div style="font-size:10pt;font-weight:bold;color:#4f46e5;text-transform:uppercase;">${c.badge}</div>
        <h2 style="margin:4px 0 6px;font-size:13pt;">${c.title}</h2>
        <p style="margin:0 0 8px;color:#475569;font-size:10.5pt;">${c.subtitle}</p>
        <ol style="margin:0;padding-left:20px;font-size:10.5pt;">
          ${c.steps
            .map(
              (s) =>
                `<li style="margin-bottom:6px;"><b>${s.title}:</b> ${s.detail.replace(/\n/g, '<br/>')}${
                  s.tip ? `<div style="margin-top:3px;color:#0f766e;"><i>Mẹo: ${s.tip}</i></div>` : ''
                }</li>`
            )
            .join('')}
        </ol>
      </section>`
    ).join('');

    const shortcutsHtml = SHORTCUTS.map(
      (s) => `<tr><td><b>${s.keys}</b></td><td>${s.scope}</td><td>${s.desc}</td></tr>`
    ).join('');

    win.document.write(`<!doctype html>
<html lang="vi"><head><meta charset="utf-8"><title>Sổ Tay Tiện Ích & Hướng Dẫn Sử Dụng — EDUMATH TBS Unified v4.0</title>
<style>
  body { font-family: "Segoe UI", Arial, sans-serif; margin: 16mm; color: #0f172a; line-height: 1.5; }
  h1 { font-size: 18pt; margin: 0 0 4px; color: #312e81; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 10pt; }
  th, td { border: 1px solid #94a3b8; padding: 6px 8px; text-align: left; }
  th { background: #eef2ff; }
</style></head><body>
  <h1>SỔ TAY TIỆN ÍCH &amp; HƯỚNG DẪN SỬ DỤNG — EDUMATH TBS UNIFIED v4.0</h1>
  <p style="margin:0 0 14px;color:#475569;font-size:10.5pt;">Hệ sinh thái Dạy học, Khảo thí GDPT 2018 (3 Phần), Công văn 7991, 14 Game Live RTDB, Xưởng LaTeX ex_test.sty &amp; Bảng Trắng Vô Cực.</p>
  ${cardsHtml}
  <section style="page-break-inside:avoid;margin-top:16px;">
    <h2 style="font-size:13pt;color:#312e81;">Bảng Phím Tắt &amp; Quy Đổi Điểm GDPT 2018</h2>
    <p style="font-size:10.5pt;"><b>Phần I:</b> 0,25đ/câu • <b>Phần II (4 ý Đ/S):</b> 1 ý = 0,10đ | 2 ý = 0,25đ | 3 ý = 0,50đ | 4 ý = 1,00đ • <b>Phần III:</b> 0,50đ/câu (chấm CAS Engine).</p>
    <table><thead><tr><th>Phím tắt</th><th>Phạm vi</th><th>Chức năng</th></tr></thead><tbody>${shortcutsHtml}</tbody></table>
  </section>
</body></html>`);
    win.document.close();
    win.focus();
    window.setTimeout(() => win.print(), 300);
  };

  return (
    <div className="space-y-6 tbs-fade-up">
      {/* Illustrated Introduction & 3-Role Visual Guide + Word/HTML/PDF Export */}
      <IllustratedRoleGuideSection />

      {/* Top Handbook Hero & Search Bar */}
      <div className="tbs-glass rounded-3xl p-5 sm:p-7 border-t-4 border-emerald-500 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-13 h-13 rounded-2xl bg-gradient-to-br from-emerald-500 via-teal-500 to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-emerald-500/25 shrink-0">
              <BookOpen className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                  Sổ Tay Tiện Ích &amp; Hướng Dẫn Sử Dụng V4_Unified
                </h2>
                <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                  Cập nhật v4.0
                </span>
              </div>
              <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-1">
                Hướng dẫn từng bước: <strong>Tạo đề</strong> → <strong>Mở phòng thi</strong> → <strong>Cách học sinh thi</strong> →{' '}
                <strong>14 Game PIN/QR</strong> → <strong>LaTeX Pro</strong> → <strong>Bảng trắng</strong> &amp; <strong>Skill AI</strong>.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handlePrintHandbook}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-extrabold tbs-btn-primary"
            >
              <Printer className="w-4 h-4" /> In Sổ Tay (A4)
            </button>
            <button
              type="button"
              onClick={() => navigate('/teacher')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold border border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/50"
            >
              <BookOpenCheck className="w-4 h-4" /> Studio GV
            </button>
            <button
              type="button"
              onClick={() => navigate('/student')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/50"
            >
              <GraduationCap className="w-4 h-4" /> Phòng Thi HS
            </button>
          </div>
        </div>

        {/* Search + Role/Topic Filter Pills */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {CATEGORIES.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setCategory(id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition ${
                  category === id
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-slate-100/90 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-indigo-50 dark:hover:bg-slate-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <div className="relative md:w-72 shrink-0">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm nhanh: tạo đề, PIN, 7991, CAS..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/90 text-xs font-semibold focus:border-indigo-500 outline-none"
            />
          </div>
        </div>

        {/* Quick 4-Step Lifecycle Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1">
          {[
            {
              step: 'BƯỚC 1',
              title: 'Soạn / Nhập Đề',
              desc: 'Studio GV • Ma trận • AI • LaTeX',
              icon: BookOpenCheck,
              color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 border-indigo-200/80 dark:border-indigo-800',
              onClick: () => setCategory('create-exam'),
            },
            {
              step: 'BƯỚC 2',
              title: 'Xuất Bản / Mở Phòng',
              desc: 'Mã Đề Cloud • Link • PIN/QR Live',
              icon: CloudUpload,
              color: 'text-rose-600 bg-rose-50 dark:bg-rose-950/60 border-rose-200/80 dark:border-rose-800',
              onClick: () => setCategory('host-room'),
            },
            {
              step: 'BƯỚC 3',
              title: 'Học Sinh Làm Bài',
              desc: '3 Phần GDPT • CAS • Chống gian lận',
              icon: GraduationCap,
              color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200/80 dark:border-emerald-800',
              onClick: () => setCategory('student-exam'),
            },
            {
              step: 'BƯỚC 4',
              title: 'Chấm, In & Thống Kê',
              desc: 'Phiếu A4 • Excel • Đưa sang 14 Game',
              icon: Award,
              color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/60 border-amber-200/80 dark:border-amber-800',
              onClick: () => setCategory('shortcuts-faq'),
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.step}
                type="button"
                onClick={item.onClick}
                className={`p-3 rounded-2xl border text-left transition hover:scale-[1.01] ${item.color}`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black tracking-wider opacity-80">{item.step}</span>
                  <Icon className="w-4 h-4 shrink-0" />
                </div>
                <div className="font-extrabold text-xs sm:text-[13px] text-slate-900 dark:text-white mt-1">
                  {item.title}
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 truncate">{item.desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Pre-Exam Teacher Checklist (visible in All & Host Room) */}
      {(category === 'all' || category === 'host-room') && !normalizedQuery && (
        <div className="tbs-glass rounded-3xl p-5 sm:p-6 border-l-4 border-amber-500 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-amber-500" />
              <h3 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white">
                Checklist Nhanh Cho Giáo Viên Trước Giờ Mở Phòng Thi
              </h3>
            </div>
            <span className="text-xs font-extrabold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200">
              Đã kiểm tra: {checkedCount}/{PRE_EXAM_CHECKLIST.length}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {PRE_EXAM_CHECKLIST.map((text, idx) => {
              const done = Boolean(checkedItems[idx]);
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => toggleCheck(idx)}
                  className={`flex items-start gap-2.5 p-2.5 rounded-xl border text-left text-xs transition ${
                    done
                      ? 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 line-through opacity-80'
                      : 'bg-white/80 dark:bg-slate-900/70 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-indigo-400'
                  }`}
                >
                  {done ? (
                    <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                  )}
                  <span className="font-medium leading-relaxed">{text}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Step-by-Step Guide Cards */}
      {filteredCards.length > 0 && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {filteredCards.map((card) => (
            <article
              key={card.id}
              className="tbs-glass rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-4 relative overflow-hidden"
            >
              <div className={`h-1.5 absolute top-0 left-0 right-0 bg-gradient-to-r ${card.accent}`} />

              <div className="space-y-4 pt-1">
                <div className="space-y-1">
                  <span className="inline-block text-[10px] font-black tracking-wider px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-indigo-700 dark:text-indigo-300">
                    {card.badge}
                  </span>
                  <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white leading-snug">
                    {card.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{card.subtitle}</p>
                </div>

                <ol className="space-y-3">
                  {card.steps.map((s, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-3 p-3 rounded-2xl bg-white/80 dark:bg-slate-900/65 border border-slate-200/80 dark:border-slate-800"
                    >
                      <span
                        className={`w-6 h-6 rounded-lg bg-gradient-to-br ${card.accent} text-white text-xs font-black flex items-center justify-center shrink-0 mt-0.5 shadow-sm`}
                      >
                        {idx + 1}
                      </span>
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="font-extrabold text-[13px] text-slate-900 dark:text-white">{s.title}</div>
                        <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                          {s.detail}
                        </div>
                        {s.tip && (
                          <div className="mt-1.5 p-2 rounded-xl bg-amber-50/90 dark:bg-amber-950/35 border border-amber-200/80 dark:border-amber-800/60 text-[11.5px] text-amber-900 dark:text-amber-200 flex items-start gap-1.5">
                            <Lightbulb className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                            <span>{s.tip}</span>
                          </div>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              </div>

              {card.ctaLabel && (
                <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      if (card.ctaAction === 'whiteboard') {
                        setWhiteboardOverlayOpen(true);
                      } else if (card.ctaPath) {
                        navigate(card.ctaPath);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold tbs-btn-primary"
                  >
                    {card.ctaLabel} <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {/* AI Skills Download + One-Click Copy Prompt Handbook */}
      {(showAiDownloads || filteredPrompts.length > 0) && (
        <div className="tbs-glass rounded-3xl p-5 sm:p-7 border-t-4 border-violet-500 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white flex items-center justify-center shadow-lg">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  Bộ Skill AI Chuẩn Hóa &amp; Sổ Tay Câu Lệnh Mẫu (Copy 1 Chạm)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Cài 1 lần cho Google Gemini Gem, ChatGPT Custom GPT / Project hoặc Claude Skill — xuất JSON nạp thẳng vào Studio GV.
                </p>
              </div>
            </div>
          </div>

          {/* 3 ZIP Skill Downloads */}
          {showAiDownloads && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-5 rounded-2xl border-2 border-indigo-200 dark:border-indigo-800 bg-gradient-to-br from-indigo-50/85 to-blue-50/60 dark:from-indigo-950/40 dark:to-slate-900/60 space-y-3 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="font-extrabold text-[15px] text-indigo-800 dark:text-indigo-200">
                    1. Bộ Skill AI Soạn &amp; Bóc Tách Đề Thi (TBS Exam Crafter)
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Bóc tách PDF/Word/Ảnh hoặc tự sinh đề chuẩn 3 phần Công văn 7991 có đủ <code>plot</code> 2D, <code>solid</code> 3D,{' '}
                    <code>tkztab</code> và gợi ý <code>hints</code>.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy('exam-allinone', SKILL_INSTRUCTIONS.allinone, 'Prompt Trọn Gói TBS Exam Crafter v2.0')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold tbs-btn-primary"
                  >
                    {copiedId === 'exam-allinone' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedId === 'exam-allinone' ? 'Đã chép Prompt' : 'Copy Prompt Trọn Gói'}
                  </button>
                  <a
                    href="/skills/tbs-exam-crafter.zip"
                    download
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/50"
                  >
                    <Download className="w-3.5 h-3.5" /> Tải .ZIP
                  </a>
                </div>
              </div>

              <div className="p-5 rounded-2xl border-2 border-emerald-200 dark:border-emerald-800 bg-gradient-to-br from-emerald-50/85 to-teal-50/60 dark:from-emerald-950/40 dark:to-slate-900/60 space-y-3 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="font-extrabold text-[15px] text-emerald-800 dark:text-emerald-200">
                    2. Bộ Skill AI Soạn Câu Hỏi Trò Chơi (TBS Game Crafter)
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Sinh nhanh bộ câu hỏi đấu trí cho đủ 14 trò chơi KhoGame (ô chữ, tăng tốc Olympia, triệu phú phân bậc khó) tương thích 100% bản v4.0.
                  </p>
                </div>
                <div>
                  <a
                    href="/skills/tbs-game-crafter.zip"
                    download
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold tbs-btn-emerald"
                  >
                    <Download className="w-4 h-4" /> Tải tbs-game-crafter.zip
                  </a>
                </div>
              </div>

              <div className="p-5 rounded-2xl border-2 border-fuchsia-200 dark:border-fuchsia-800 bg-gradient-to-br from-fuchsia-50/85 to-violet-50/60 dark:from-fuchsia-950/40 dark:to-slate-900/60 space-y-3 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="font-extrabold text-[15px] text-fuchsia-800 dark:text-fuchsia-200">
                    3. Bộ Skill AI Tạo Infographic A4 KNTT (TBS Infographic Crafter)
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Thiết kế Infographic khổ A4 chuẩn 4 phần KNTT (Lý thuyết trực quan SVG, Phương pháp + giải chi tiết, 5 bài rèn NB→VDC, 5 bài thực tế) cho Gemini / ChatGPT / Claude.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href="/skills/tbs-infographic-crafter.zip"
                    download
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-sm hover:opacity-95"
                  >
                    <Download className="w-4 h-4" /> Tải tbs-infographic-crafter.zip
                  </a>
                  <a
                    href="/skills/infographic-a4-mau-kntt.html"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold border border-fuchsia-300 dark:border-fuchsia-700 text-fuchsia-700 dark:text-fuchsia-300 hover:bg-fuchsia-50 dark:hover:bg-fuchsia-950/50"
                  >
                    Xem mẫu A4
                  </a>
                </div>
              </div>
            </div>
          )}

          {/* Copyable Prompts */}
          {filteredPrompts.length > 0 && (
            <div className="space-y-3">
              <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                {filteredPrompts.length} Câu Lệnh Mẫu Hay Dùng Nhất (Bấm Sao Chép &amp; Dán Vào Gemini / ChatGPT / Claude)
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {filteredPrompts.map((tpl) => {
                  const isCopied = copiedId === tpl.id;
                  return (
                    <div
                      key={tpl.id}
                      className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-900/80 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-200">
                            {tpl.tag}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopy(tpl.id, tpl.prompt, tpl.title)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition ${
                              isCopied
                                ? 'bg-emerald-600 text-white'
                                : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950 dark:text-indigo-200'
                            }`}
                          >
                            {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            {isCopied ? 'Đã chép' : 'Sao chép lệnh'}
                          </button>
                        </div>
                        <div className="font-extrabold text-[13px] text-slate-900 dark:text-white">{tpl.title}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">{tpl.when}</div>
                        <pre className="mt-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-950/90 border border-slate-200/80 dark:border-slate-800 text-[11px] font-mono text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed max-h-40 overflow-y-auto">
                          {tpl.prompt}
                        </pre>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Shortcuts, GDPT 2018 Grading Reference & FAQ */}
      {showShortcutsFaq && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Grading Table & Shortcuts */}
          <div className="lg:col-span-7 space-y-5">
            {/* GDPT 2018 Scoring Reference */}
            <div className="tbs-glass rounded-3xl p-5 sm:p-6 space-y-3">
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <Award className="w-5 h-5 text-indigo-600" /> Bảng Quy Đổi Điểm Chuẩn GDPT 2018 &amp; Động Cơ CAS
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3.5 rounded-2xl bg-sky-50/90 dark:bg-sky-950/35 border border-sky-200 dark:border-sky-800 space-y-1">
                  <div className="font-black text-sky-700 dark:text-sky-300">Phần I — Trắc Nghiệm</div>
                  <div className="font-extrabold text-slate-900 dark:text-white">0,25 điểm / câu đúng</div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300">Chuẩn đề 12 câu = 3,00 điểm.</div>
                </div>
                <div className="p-3.5 rounded-2xl bg-purple-50/90 dark:bg-purple-950/35 border border-purple-200 dark:border-purple-800 space-y-1">
                  <div className="font-black text-purple-700 dark:text-purple-300">Phần II — Đúng / Sai</div>
                  <div className="font-extrabold text-slate-900 dark:text-white">Lũy thừa 4 ý (a, b, c, d)</div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300">
                    1 ý: <strong>0,10</strong> • 2 ý: <strong>0,25</strong> • 3 ý: <strong>0,50</strong> • 4 ý: <strong>1,00đ</strong>.
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl bg-amber-50/90 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800 space-y-1">
                  <div className="font-black text-amber-700 dark:text-amber-300">Phần III — Trả Lời Ngắn</div>
                  <div className="font-extrabold text-slate-900 dark:text-white">0,50 điểm / câu đúng</div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300">
                    Chấm tương đương CAS (<code>1/2 = 0.5 = 0,5</code>).
                  </div>
                </div>
              </div>
            </div>

            {/* Keyboard Shortcuts Table */}
            <div className="tbs-glass rounded-3xl p-5 sm:p-6 space-y-3">
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <Keyboard className="w-5 h-5 text-emerald-600" /> Bảng Phím Tắt Tiện Ích Nhanh
              </h3>
              <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-slate-100/90 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300">
                    <tr>
                      <th className="py-2.5 px-3">Phím tắt</th>
                      <th className="py-2.5 px-3">Phạm vi</th>
                      <th className="py-2.5 px-3">Công dụng</th>
                    </tr>
                  </thead>
                  <tbody>
                    {SHORTCUTS.map((s) => (
                      <tr key={s.keys} className="border-t border-slate-100 dark:border-slate-800">
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <kbd className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono font-bold text-[11px]">
                            {s.keys}
                          </kbd>
                        </td>
                        <td className="py-2.5 px-3 font-bold text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                          {s.scope}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">{s.desc}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Right: FAQ & Quick Links */}
          <div className="lg:col-span-5 space-y-5">
            <div className="tbs-glass rounded-3xl p-5 sm:p-6 space-y-3">
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-rose-500" /> Câu Hỏi Thường Gặp &amp; Xử Lý Sự Cố
              </h3>
              <div className="space-y-2">
                {FAQ_ITEMS.map((item, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div
                      key={idx}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/70 overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => setOpenFaq(isOpen ? null : idx)}
                        className="w-full px-3.5 py-3 text-left flex items-center justify-between gap-2 text-xs font-extrabold text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800/60"
                      >
                        <span>{item.q}</span>
                        {isOpen ? (
                          <ChevronUp className="w-4 h-4 shrink-0 text-indigo-500" />
                        ) : (
                          <ChevronDown className="w-4 h-4 shrink-0 text-slate-400" />
                        )}
                      </button>
                      {isOpen && (
                        <div className="px-3.5 pb-3.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line border-t border-slate-100 dark:border-slate-800 pt-2.5">
                          {item.a}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Quick URL Reference Box */}
            <div className="tbs-glass rounded-3xl p-5 space-y-3">
              <div className="text-xs font-extrabold text-slate-800 dark:text-white flex items-center gap-2">
                <QrCode className="w-4 h-4 text-indigo-600" /> Đường Dẫn Mở Nhanh 7 Phân Hệ
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11.5px]">
                {[
                  { label: 'Phòng Thi HS', path: '/student', icon: GraduationCap },
                  { label: 'Studio Giáo Viên', path: '/teacher', icon: BookOpenCheck },
                  { label: 'KhoGame (14 Game)', path: '/games', icon: Gamepad2 },
                  { label: 'Nhập PIN Thi Đấu', path: '/games?mode=join', icon: Radio },
                  { label: 'Xưởng LaTeX Pro', path: '/latex', icon: FileCode2 },
                  { label: 'Bảng Trắng Full', path: '/whiteboard', icon: PenTool },
                  { label: 'Quản Trị Cloud', path: '/storage', icon: Database },
                ].map(({ label, path, icon: Icon }) => (
                  <button
                    key={path}
                    type="button"
                    onClick={() => navigate(path)}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/85 dark:bg-slate-900/75 hover:border-indigo-500 text-left font-bold text-slate-700 dark:text-slate-200 transition"
                  >
                    <Icon className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                    <span className="truncate">{label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Empty Search Fallback */}
      {filteredCards.length === 0 && filteredPrompts.length === 0 && !showShortcutsFaq && (
        <div className="tbs-glass rounded-3xl p-10 text-center space-y-2">
          <div className="text-sm font-bold text-slate-600 dark:text-slate-300">
            Không tìm thấy hướng dẫn phù hợp với từ khóa &ldquo;{query}&rdquo;.
          </div>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCategory('all');
            }}
            className="px-4 py-2 rounded-xl text-xs font-extrabold tbs-btn-primary"
          >
            Xem toàn bộ Sổ Tay
          </button>
        </div>
      )}
    </div>
  );
};
