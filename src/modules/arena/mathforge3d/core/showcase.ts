import type { GradeId, MaterialTier } from './schema';

export interface ProductVideoScene {
  id: string;
  heading: string;
  caption: string;
  durationSec: number;
  cameraPreset: 'hero' | 'exploded' | 'launch' | 'gold';
  narration: string;
}

export interface GradeProductShowcase {
  grade: GradeId;
  modelName: string;
  honorTitle: string;
  honorBadge: string;
  tagline: string;
  summary: string;
  rewardMeaning: string;
  coreValuesReflection: string;
  keyCompetencies: string[];
  narrationScript: string;
  videoScenes: ProductVideoScene[];
  customVideoFilename: string;
  customAudioFilename: string;
}

export const TIER_PHILOSOPHY: Record<
  MaterialTier,
  {
    title: string;
    threshold: string;
    symbolism: string;
    coreValueLink: string;
  }
> = {
  steel: {
    title: 'Hạng Thép — Bản lĩnh Vượt chuẩn',
    threshold: '70% – 84%',
    symbolism:
      'Khẳng định nền tảng kiến thức vững chắc, không bỏ cuộc trước bài toán khó và hoàn thành đúng trách nhiệm học tập.',
    coreValueLink: 'Kỷ luật & Trách nhiệm',
  },
  carbon: {
    title: 'Hạng Carbon — Tư duy Sắc bén',
    threshold: '85% – 94%',
    symbolism:
      'Thể hiện khả năng phân tích nhanh, lập luận mạch lạc, làm chủ câu hỏi Thông hiểu – Vận dụng và ít sai sót kỹ thuật.',
    coreValueLink: 'Trách nhiệm & Tiến bộ mỗi ngày',
  },
  gold: {
    title: 'Hạng Hoàng kim Titanium — Đỉnh cao Tinh hoa',
    threshold: '95% – 100%',
    symbolism:
      'Ghi nhận sự chuẩn xác gần như tuyệt đối, tinh thần tự giác không đoán bừa và khát vọng vươn tới xuất sắc.',
    coreValueLink: 'Trung Thực & Tiến bộ mỗi ngày',
  },
};

export const GRADE_PRODUCT_SHOWCASES: Record<GradeId, GradeProductShowcase> = {
  6: {
    grade: 6,
    modelName: 'Off-Road Rover 3D — Xe Địa Hình Thám Hiểm',
    honorTitle: 'Nhà Thám Hiểm Khai Phá',
    honorBadge: 'TBS EXPLORER · KHỐI 6',
    tagline: 'Khởi đầu hành trình Trung học bằng sự tò mò, vững vàng vượt mọi địa hình số học.',
    summary:
      'Chiếc Off-Road Rover 3D với khung thép chống lật, 4 bánh gai lớn và đèn pha LED cảm biến là minh chứng cho bước chuyển mình đầy tự tin từ Tiểu học lên THCS. Mỗi chi tiết khung gầm được rèn nên từ 42 cửa ải Số tự nhiên, Số nguyên, Phân số và Hình học trực quan.',
    rewardMeaning:
      'Hoàn thành Off-Road Rover khẳng định học sinh đã xây dựng được nền móng tính toán chính xác, biết quan sát tính đối xứng trong tự nhiên và hình thành thói quen tự học có kỷ luật.',
    coreValuesReflection:
      'Từng phép tính tự tay giải đúng mà không nhìn đáp án nuôi dưỡng đức tính Trung Thực; vượt qua 9 tầng thử thách rèn nên tinh thần Kỷ luật và Tiến bộ mỗi ngày.',
    keyCompetencies: [
      'Làm chủ Số tự nhiên, Tính chia hết, ƯCLN – BCNN và Số nguyên',
      'Tính toán thành thạo Phân số, Số thập phân & Tỉ số phần trăm thực tiễn',
      'Nhận diện Hình phẳng trực quan, Tính đối xứng & Đo lường hình học cơ bản',
    ],
    narrationScript:
      'Chúc mừng tân Nhà Thám Hiểm Khai Phá Khối 6 Trường Thanh Bình! Chiếc Xe Địa Hình Off-Road Rover 3D trước mắt bạn không chỉ là một mô hình mạnh mẽ, mà là kết tinh của bốn mươi hai cửa ải tri thức Toán học. Từ khung thép chống lật của Số tự nhiên đến hệ bánh gai vững chắc của Số nguyên và Hình học trực quan, phần thưởng này khẳng định bạn đã bước vào bậc Trung học với nền tảng vững vàng, tinh thần trung thực, kỷ luật và tiến bộ mỗi ngày.',
    videoScenes: [
      {
        id: 'g6-1',
        heading: 'Khởi hành Hành trình Trung học',
        caption: 'TRƯỜNG TH - THCS - THPT THANH BÌNH · KHỐI 6',
        durationSec: 6,
        cameraPreset: 'hero',
        narration:
          'Chào mừng Nhà Thám Hiểm Khai Phá Khối 6 Trường Thanh Bình đến với lễ vinh danh Xe Địa Hình Off-Road Rover 3D.',
      },
      {
        id: 'g6-2',
        heading: 'Giải mã Cấu trúc 9 Tầng Tri thức',
        caption: 'Bung X-Quang 3D · 42 Cửa ải Số học & Hình học trực quan',
        durationSec: 7,
        cameraPreset: 'exploded',
        narration:
          'Mỗi mảnh ghép khung thép, bộ giảm xóc và giá nóc cảm biến đều được rèn giũa từ tư duy tính toán chính xác về số nguyên, phân số và tính đối xứng.',
      },
      {
        id: 'g6-3',
        heading: 'Ý nghĩa Danh hiệu & 5 Giá trị Cốt lõi',
        caption: 'Trung Thực · Trách nhiệm · Tôn trọng · Kỷ luật · Tiến bộ mỗi ngày',
        durationSec: 7,
        cameraPreset: 'gold',
        narration:
          'Hoàn thiện siêu phẩm này chứng minh bạn đã hình thành thói quen học tập trung thực, kiên trì sửa sai và sẵn sàng chinh phục những đỉnh cao mới.',
      },
      {
        id: 'g6-4',
        heading: 'Kích hoạt Chạy thử Off-Road Rover!',
        caption: 'Danh hiệu: NHÀ THÁM HIỂM KHAI PHÁ — LƯU VÀO BẢO TÀNG 3D',
        durationSec: 6,
        cameraPreset: 'launch',
        narration:
          'Động cơ đã khởi động! Chúc bạn luôn giữ vững ngọn lửa đam mê khám phá trên hành trình chinh phục Toán học Thanh Bình.',
      },
    ],
    customVideoFilename: 'khoi-6.mp4',
    customAudioFilename: 'khoi-6.mp3',
  },

  7: {
    grade: 7,
    modelName: 'Cyber E-Bike 3D — Mô tô Điện Tương Lai',
    honorTitle: 'Kỹ Sư Xung Nhịp Tương Lai',
    honorBadge: 'TBS CYBER RIDER · KHỐI 7',
    tagline: 'Tốc độ tư duy logic, cân bằng hoàn hảo giữa Đại số tỉ lệ và Chứng minh Hình học.',
    summary:
      'Cyber E-Bike 3D mang thiết kế khí động học thanh thoát với cặp mâm không trục phát sáng và lõi pin năng lượng cao. Đây là phần thưởng dành cho học sinh chinh phục trọn vẹn 10 tầng, 45 cửa ải từ Số hữu tỉ, Tỉ lệ thức, Đa thức đến Tam giác bằng nhau và Hình khối thực tiễn.',
    rewardMeaning:
      'Sở hữu Cyber E-Bike chứng tỏ học sinh đã chuyển từ tính toán trực quan sang tư duy suy luận chặt chẽ, biết dùng tỉ lệ thức và đa thức để mô hình hóa các quy luật thực tế.',
    coreValuesReflection:
      'Mỗi lập luận chứng minh hình học rành mạch phản ánh sự Tôn trọng chân lý khoa học và Trách nhiệm với từng bước giải chuẩn mực.',
    keyCompetencies: [
      'Thành thạo Số hữu tỉ, Số thực, Tỉ lệ thức và Đại lượng tỉ lệ',
      'Xây dựng tư duy chứng minh với Góc, Đường thẳng song song & Tam giác bằng nhau',
      'Làm chủ Biểu thức đại số, Đa thức một biến và Xác suất sơ cấp',
    ],
    narrationScript:
      'Xin chúc mừng Kỹ Sư Xung Nhịp Tương Lai Khối 7 Trường Thanh Bình! Siêu phẩm Mô tô Điện Cyber E-Bike 3D là thành quả của mười tầng tri thức và bốn mươi lăm cửa ải đầy thử thách. Từ khối pin năng lượng của Số hữu tỉ đến cặp mâm không trục của Hình học tam giác, danh hiệu này ghi nhận bước trưởng thành vượt bậc về tư duy suy luận logic, tinh thần trách nhiệm và sự tiến bộ bền bỉ của bạn mỗi ngày.',
    videoScenes: [
      {
        id: 'g7-1',
        heading: 'Khởi nguồn Năng lượng Xanh',
        caption: 'TRƯỜNG TH - THCS - THPT THANH BÌNH · KHỐI 7',
        durationSec: 6,
        cameraPreset: 'hero',
        narration:
          'Chào đón Kỹ Sư Xung Nhịp Tương Lai Khối 7 với siêu phẩm Mô tô Điện Cyber E-Bike 3D.',
      },
      {
        id: 'g7-2',
        heading: 'Cơ cấu Khí động & Suy luận Hình học',
        caption: 'Bung X-Quang 3D · 10 Tầng · 45 Cửa ải GDPT 2018',
        durationSec: 7,
        cameraPreset: 'exploded',
        narration:
          'Từng đường nét khung hợp kim và kính chắn gió HUD là thành quả của những bài chứng minh tam giác bằng nhau và tỉ lệ thức chuẩn xác.',
      },
      {
        id: 'g7-3',
        heading: 'Bản lĩnh của Người làm chủ Công nghệ',
        caption: 'Hạng Vật liệu phản ánh độ chuẩn xác & tinh thần Trung Thực',
        durationSec: 7,
        cameraPreset: 'gold',
        narration:
          'Danh hiệu hôm nay nói lên năng lực tư duy mạch lạc, biết tự kiểm chứng kết quả và không ngừng hoàn thiện bản thân.',
      },
      {
        id: 'g7-4',
        heading: 'Tăng tốc cùng Cyber E-Bike!',
        caption: 'Danh hiệu: KỸ SƯ XUNG NHỊP TƯƠNG LAI',
        durationSec: 6,
        cameraPreset: 'launch',
        narration:
          'Hệ thống lõi pin đã sẵn sàng! Hãy tiếp tục bứt phá với tinh thần Thanh Bình trên chặng đường sắp tới.',
      },
    ],
    customVideoFilename: 'khoi-7.mp4',
    customAudioFilename: 'khoi-7.mp3',
  },

  8: {
    grade: 8,
    modelName: 'STEM Explorer Mech 3D — Robot Mecha Khám Phá',
    honorTitle: 'Kiến Trúc Sư Cơ Khí STEM',
    honorBadge: 'TBS MECHA ARCHITECT · KHỐI 8',
    tagline: 'Lắp ghép trí tuệ đại số và cấu trúc đồng dạng thành cỗ máy khám phá đa năng.',
    summary:
      'STEM Explorer Mech 3D là chú Robot chiến lược với thân giáp trung tâm, lõi xử lý AI phát sáng, đôi tay cơ khí đa khớp và radar vệ tinh. Học sinh kiến tạo nên Mecha bằng cách chinh phục 10 tầng, 46 cửa ải Đa thức, Hằng đẳng thức, Định lí Thalès, Hàm số bậc nhất và Tam giác đồng dạng.',
    rewardMeaning:
      'Hoàn thiện Robot Mecha chứng minh học sinh đã nắm vững nghệ thuật biến đổi đại số tinh gọn và tư duy tỉ lệ đồng dạng — hai chìa khóa vàng của kỹ thuật và khoa học máy tính.',
    coreValuesReflection:
      'Lắp ráp một cỗ máy phức tạp đòi hỏi Kỷ luật thép trong từng phép biến đổi hằng đẳng thức và tinh thần Trách nhiệm hoàn thiện đến chi tiết cuối cùng.',
    keyCompetencies: [
      'Biến đổi linh hoạt Đa thức, 7 Hằng đẳng thức đáng nhớ và Phân thức đại số',
      'Làm chủ Định lí Thalès, Tam giác đồng dạng và Hình chóp đều',
      'Kết nối Phương trình – Hàm số bậc nhất với Dữ liệu & Biểu đồ thực tiễn',
    ],
    narrationScript:
      'Chào mừng Kiến Trúc Sư Cơ Khí STEM Khối 8 Trường Thanh Bình! Robot Mecha Khám Phá 3D là biểu tượng cho sức mạnh biến đổi đại số và tư duy hình học đồng dạng qua bốn mươi sáu cửa ải tri thức. Từng khớp cánh tay cơ khí và lõi AI phát sáng minh chứng cho sự kiên trì, tính kỷ luật và khả năng giải quyết bài toán phức tạp một cách hệ thống của bạn.',
    videoScenes: [
      {
        id: 'g8-1',
        heading: 'Kích hoạt Lõi Robot Mecha',
        caption: 'TRƯỜNG TH - THCS - THPT THANH BÌNH · KHỐI 8',
        durationSec: 6,
        cameraPreset: 'hero',
        narration:
          'Xin chúc mừng Kiến Trúc Sư Cơ Khí STEM Khối 8 đã hoàn thiện Robot Mecha Khám Phá 3D.',
      },
      {
        id: 'g8-2',
        heading: 'Bản thiết kế Hằng đẳng thức & Đồng dạng',
        caption: 'Bung X-Quang 3D · 10 Tầng · 46 Cửa ải STEM',
        durationSec: 7,
        cameraPreset: 'exploded',
        narration:
          'Từ định lí Thalès, tam giác đồng dạng đến phân thức đại số và hàm số bậc nhất, mọi mô-đun đều khớp nối chính xác tuyệt đối.',
      },
      {
        id: 'g8-3',
        heading: 'Tư duy Hệ thống & Kỷ luật Sáng tạo',
        caption: 'Trung Thực · Trách nhiệm · Tôn trọng · Kỷ luật · Tiến bộ mỗi ngày',
        durationSec: 7,
        cameraPreset: 'gold',
        narration:
          'Phần thưởng này khẳng định bạn không chỉ giải đúng bài toán mà còn biết tổ chức tư duy khoa học như một kỹ sư thực thụ.',
      },
      {
        id: 'g8-4',
        heading: 'Mecha Sẵn sàng Thám hiểm!',
        caption: 'Danh hiệu: KIẾN TRÚC SƯ CƠ KHÍ STEM',
        durationSec: 6,
        cameraPreset: 'launch',
        narration:
          'Radar vệ tinh đã bật sáng! Chúc mừng bạn lưu danh siêu phẩm Khối 8 vào Bảo tàng 3D cá nhân.',
      },
    ],
    customVideoFilename: 'khoi-8.mp4',
    customAudioFilename: 'khoi-8.mp3',
  },

  9: {
    grade: 9,
    modelName: 'Aero-Hydro Yacht 3D — Du Thuyền Cao Tốc Tự Hành',
    honorTitle: 'Thuyền Trưởng Vượt Sóng Cấp 2',
    honorBadge: 'TBS CAPTAIN · KHỐI 9',
    tagline: 'Chốt hạ xuất sắc bậc THCS, vững tay lái vượt kỳ thi tuyển sinh lớp 10.',
    summary:
      'Aero-Hydro Yacht 3D kết hợp thân vỏ composite thủy động lực, khoang lái kính toàn cảnh và cặp tua-bin phản lực nước. Siêu phẩm ghi dấu trọn vẹn 10 tầng, 45 cửa ải trọng điểm Lớp 9: Hệ phương trình, Căn thức, Hệ thức lượng, Đường tròn, Phương trình bậc hai – Vi-ét và Hình Trụ – Nón – Cầu.',
    rewardMeaning:
      'Chiếc Du thuyền Cao tốc là lời khẳng định học sinh đã tổng hợp vững chắc toàn bộ kiến thức Toán THCS, sẵn sàng tâm thế bản lĩnh và tự tin chinh phục kỳ thi vào lớp 10.',
    coreValuesReflection:
      'Bản lĩnh vượt qua các bài toán tổng hợp Vi-ét và Đường tròn thể hiện sự Trách nhiệm với tương lai bản thân và nhịp độ Tiến bộ mỗi ngày không ngừng nghỉ.',
    keyCompetencies: [
      'Giải thành thạo Hệ phương trình, Căn bậc hai – bậc ba và Hệ thức Vi-ét',
      'Làm chủ Hệ thức lượng tam giác vuông, Đường tròn và Góc nội tiếp',
      'Vận dụng Hình học không gian Trụ – Nón – Cầu & Thống kê – Xác suất',
    ],
    narrationScript:
      'Nhiệt liệt chúc mừng Thuyền Trưởng Vượt Sóng Khối 9 Trường Thanh Bình! Du Thuyền Cao Tốc Tự Hành Aero-Hydro Yacht 3D đánh dấu cột mốc chinh phục trọn vẹn chương trình Toán Trung học cơ sở. Qua bốn mươi lăm cửa ải từ Hệ phương trình, Định lí Vi-ét đến Đường tròn và Hình học không gian, bạn đã chứng minh bản lĩnh vững vàng, trung thực và sẵn sàng bứt phá trong kỳ thi chuyển cấp.',
    videoScenes: [
      {
        id: 'g9-1',
        heading: 'Hạ thủy Du Thuyền Cao Tốc 3D',
        caption: 'TRƯỜNG TH - THCS - THPT THANH BÌNH · KHỐI 9',
        durationSec: 6,
        cameraPreset: 'hero',
        narration:
          'Chào mừng Thuyền Trưởng Vượt Sóng Khối 9 đến với lễ hạ thủy Du Thuyền Cao Tốc Aero-Hydro Yacht 3D.',
      },
      {
        id: 'g9-2',
        heading: '10 Tầng Kiến thức Chốt hạ THCS',
        caption: 'Bung X-Quang 3D · 45 Cửa ải Luyện thi Lớp 10',
        durationSec: 7,
        cameraPreset: 'exploded',
        narration:
          'Thân vỏ thủy động lực, tua-bin phản lực và cột định vị GPS được tạo nên từ những bài toán Vi-ét, đường tròn và hình trụ nón cầu xuất sắc.',
      },
      {
        id: 'g9-3',
        heading: 'Bản lĩnh Vượt sóng Chuyển cấp',
        caption: 'Vững vàng tri thức — Sáng ngời 5 Giá trị Cốt lõi Thanh Bình',
        durationSec: 7,
        cameraPreset: 'gold',
        narration:
          'Thành quả hôm nay chứng minh bạn đã đủ hành trang tư duy và kỷ luật để tự tin bước vào chặng đường Trung học phổ thông.',
      },
      {
        id: 'g9-4',
        heading: 'Vươn ra Biển lớn THPT!',
        caption: 'Danh hiệu: THUYỀN TRƯỞNG VƯỢT SÓNG CẤP 2',
        durationSec: 6,
        cameraPreset: 'launch',
        narration:
          'Tua-bin đã khởi động hết công suất! Chúc Thuyền Trưởng luôn vững tay lái hướng tới những chân trời mới.',
      },
    ],
    customVideoFilename: 'khoi-9.mp4',
    customAudioFilename: 'khoi-9.mp3',
  },

  10: {
    grade: 10,
    modelName: 'Apex GT Supercar 3D — Siêu Xe Thể Thao GT',
    honorTitle: 'Tay Đua Khí Động Tiên Phong',
    honorBadge: 'TBS APEX GT · KHỐI 10',
    tagline: 'Bứt tốc vào bậc THPT bằng tư duy Vectơ, Tọa độ Oxy và Đại số Tổ hợp hiện đại.',
    summary:
      'Apex GT Supercar 3D sở hữu khung gầm liền khối carbon, động cơ tăng áp kép và khoang lái chuẩn F1. Phần thưởng vinh danh học sinh vượt qua 9 tầng, 38 cửa ải nền tảng THPT: Mệnh đề – Tập hợp, Hệ thức lượng, Vectơ, Hàm bậc hai Parabol, Tọa độ mặt phẳng Oxy và Tổ hợp – Xác suất.',
    rewardMeaning:
      'Hoàn thiện Siêu xe GT nói lên khả năng tiếp cận nhanh ngôn ngữ toán học hiện đại của cấp THPT — nơi đại số, hình học giải tích và xác suất hòa quyện làm một.',
    coreValuesReflection:
      'Sự chính xác trong từng tọa độ Oxy và phép đếm tổ hợp rèn luyện thái độ Trung Thực với dữ liệu, Tôn trọng quy luật logic và Kỷ luật luyện tập.',
    keyCompetencies: [
      'Tư duy chặt chẽ về Mệnh đề, Tập hợp và Bất phương trình bậc nhất hai ẩn',
      'Làm chủ Vectơ, Hệ thức lượng tam giác và Phương pháp tọa độ mặt phẳng Oxy',
      'Vận dụng Hàm bậc hai Parabol, Đại số tổ hợp và Xác suất cổ điển',
    ],
    narrationScript:
      'Chúc mừng Tay Đua Khí Động Tiên Phong Khối 10 Trường Thanh Bình! Siêu Xe Thể Thao Apex GT 3D là dấu ấn rực rỡ mở đầu hành trình Trung học phổ thông. Chinh phục chín tầng tri thức từ Mệnh đề, Vectơ, Tọa độ Oxy đến Đại số tổ hợp đã chứng tỏ tốc độ thích nghi, tư duy giải tích sắc bén và tinh thần tiến bộ mỗi ngày của bạn.',
    videoScenes: [
      {
        id: 'g10-1',
        heading: 'Ra mắt Siêu Xe Apex GT',
        caption: 'TRƯỜNG TH - THCS - THPT THANH BÌNH · KHỐI 10',
        durationSec: 6,
        cameraPreset: 'hero',
        narration:
          'Chào mừng Tay Đua Khí Động Tiên Phong Khối 10 cùng siêu phẩm Apex GT Supercar 3D.',
      },
      {
        id: 'g10-2',
        heading: 'Khung gầm Carbon của Tọa độ & Vectơ',
        caption: 'Bung X-Quang 3D · 9 Tầng · 38 Cửa ải THPT',
        durationSec: 7,
        cameraPreset: 'exploded',
        narration:
          'Động cơ tăng áp kép và hệ phanh gốm hội tụ trọn vẹn kiến thức về vectơ, parabol, phương trình đường thẳng, đường tròn và tổ hợp xác suất.',
      },
      {
        id: 'g10-3',
        heading: 'Dấu ấn Bản lĩnh THPT',
        caption: 'Tư duy Hiện đại · Kỷ luật · Bứt phá',
        durationSec: 7,
        cameraPreset: 'gold',
        narration:
          'Danh hiệu này ghi nhận bước nhảy vọt về tư duy trừu tượng và khả năng vận dụng toán học vào các bài toán tối ưu thực tế.',
      },
      {
        id: 'g10-4',
        heading: 'Bứt tốc trên Đường đua Tri thức!',
        caption: 'Danh hiệu: TAY ĐUA KHÍ ĐỘNG TIÊN PHONG',
        durationSec: 6,
        cameraPreset: 'launch',
        narration:
          'Động cơ GT gầm vang! Hẹn gặp bạn ở bầu trời tốc độ siêu thanh của Khối 11.',
      },
    ],
    customVideoFilename: 'khoi-10.mp4',
    customAudioFilename: 'khoi-10.mp3',
  },

  11: {
    grade: 11,
    modelName: 'Stealth Jet 3D — Chiến Cơ Phản Lực Tàng Hình',
    honorTitle: 'Phi Công Siêu Thanh Không Gian',
    honorBadge: 'TBS STEALTH PILOT · KHỐI 11',
    tagline: 'Làm chủ không gian 3 chiều, chinh phục Giới hạn, Mũ – Lôgarit và Đạo hàm.',
    summary:
      'Stealth Jet 3D với cánh tam giác tàng hình, động cơ phản lực vector đẩy và buồng lái kính tán xạ đại diện cho độ cao mới của tư duy Toán học Lớp 11. Học sinh chế tạo Chiến cơ qua 9 tầng, 40 cửa ải Lượng giác, Dãy số, Quan hệ song song – vuông góc không gian, Giới hạn, Mũ – Lôgarit và Đạo hàm.',
    rewardMeaning:
      'Chiến cơ Tàng hình khẳng định học sinh đã làm chủ trí tưởng tượng không gian 3D và nắm trong tay công cụ Giải tích (Giới hạn – Đạo hàm) — bệ phóng trực tiếp cho năm cuối cấp 12.',
    coreValuesReflection:
      'Từng bài toán hình học không gian và đạo hàm đòi hỏi sự Kỷ luật tập trung cao độ, Trách nhiệm kiểm soát sai số và khát vọng Tiến bộ mỗi ngày.',
    keyCompetencies: [
      'Thành thạo Hàm số Lượng giác, Cấp số cộng – Cấp số nhân và Hàm Mũ – Lôgarit',
      'Xây dựng tư duy không gian vững chắc về Quan hệ song song & vuông góc',
      'Đặt nền móng Giải tích với Giới hạn, Liên tục và Đạo hàm – Tiếp tuyến',
    ],
    narrationScript:
      'Xin vinh danh Phi Công Siêu Thanh Không Gian Khối 11 Trường Thanh Bình! Chiến Cơ Phản Lực Tàng Hình Stealth Jet 3D là biểu tượng cho tầm cao tư duy không gian ba chiều và sức mạnh giải tích. Hoàn thành bốn mươi cửa ải từ Lượng giác, Hình học không gian đến Mũ Lôgarit và Đạo hàm chứng tỏ bạn đã sẵn sàng cất cánh hướng thẳng tới đỉnh cao Khối 12.',
    videoScenes: [
      {
        id: 'g11-1',
        heading: 'Cất cánh Chiến Cơ Tàng Hình',
        caption: 'TRƯỜNG TH - THCS - THPT THANH BÌNH · KHỐI 11',
        durationSec: 6,
        cameraPreset: 'hero',
        narration:
          'Chúc mừng Phi Công Siêu Thanh Không Gian Khối 11 đã hoàn thiện Chiến Cơ Phản Lực Stealth Jet 3D.',
      },
      {
        id: 'g11-2',
        heading: 'Cánh Tam giác Không gian & Động cơ Giải tích',
        caption: 'Bung X-Quang 3D · 9 Tầng · 40 Cửa ải Nền tảng Đại học',
        durationSec: 7,
        cameraPreset: 'exploded',
        narration:
          'Hệ thống phản lực vector đẩy và cánh tàng hình kết tinh từ lượng giác, dãy số, quan hệ vuông góc trong không gian và đạo hàm.',
      },
      {
        id: 'g11-3',
        heading: 'Bệ phóng Vững chắc vào Năm Cuối cấp',
        caption: 'Tôn trọng Chân lý · Kỷ luật Thép · Chinh phục Giới hạn',
        durationSec: 7,
        cameraPreset: 'gold',
        narration:
          'Siêu phẩm này nói lên bản lĩnh vượt qua những khái niệm trừu tượng bậc cao nhất của Toán phổ thông bằng sự trung thực và bền bỉ.',
      },
      {
        id: 'g11-4',
        heading: 'Bật Đốt sau — Hướng tới Đỉnh cao Lớp 12!',
        caption: 'Danh hiệu: PHI CÔNG SIÊU THANH KHÔNG GIAN',
        durationSec: 6,
        cameraPreset: 'launch',
        narration:
          'Chiến cơ đã vươn lên bầu trời! Chúc bạn chinh phục trọn vẹn siêu phẩm cuối cùng Hyperion Quantum Hypercar ở Khối 12.',
      },
    ],
    customVideoFilename: 'khoi-11.mp4',
    customAudioFilename: 'khoi-11.mp3',
  },

  12: {
    grade: 12,
    modelName: 'Hyperion Quantum Hypercar 3D — Siêu Xe Vũ Trụ',
    honorTitle: 'Bậc Thầy Chế Tạo Lượng Tử',
    honorBadge: 'TBS QUANTUM MASTER · KHỐI 12',
    tagline: 'Đỉnh cao Trí tuệ Phổ thông — Hội tụ Giải tích, Oxyz, Thống kê & Xác suất Bayes.',
    summary:
      'Hyperion Quantum Hypercar 3D là kiệt tác tối thượng của hệ sinh thái MathForge 3D Trường Thanh Bình: khung gầm siêu nhẹ hợp kim Titan, hệ truyền động phanh gốm, lõi phản ứng Plasma xanh cobalt, thân vỏ khí động liền khối, buồng lái AI cửa cánh chim và cánh gió chủ động bộ tăng tốc lượng tử — kết tinh từ trọn bộ 6 Tầng, 30 Cửa ải và 6 Boss Tầng chuẩn đề thi TN THPT 2025.',
    rewardMeaning:
      'Sở hữu Hyperion Quantum Hypercar (đặc biệt ở hạng Carbon và Hoàng kim Titanium) là chứng nhận năng lực Toán học toàn diện cấp THPT: thành thạo khảo sát hàm số, tích phân ứng dụng, hình học giải tích không gian Oxyz, phân tích dữ liệu ghép nhóm và xác suất điều kiện Bayes — hành trang vững vàng bước vào cánh cổng Đại học.',
    coreValuesReflection:
      'Hoàn tất 30 cửa ải và 6 trận Boss Tầng là minh chứng sống động nhất cho 5 giá trị cốt lõi Trường Thanh Bình: Trung Thực trong từng câu Đúng/Sai và Trả lời ngắn, Trách nhiệm với mục tiêu tương lai, Tôn trọng phương pháp khoa học, Kỷ luật vượt áp lực thời gian và Tiến bộ mỗi ngày để chạm tới phiên bản xuất sắc nhất của chính mình.',
    keyCompetencies: [
      'Khảo sát & tối ưu thực tế bằng Đạo hàm, Đồ thị và Bảng biến thiên',
      'Làm chủ Nguyên hàm – Tích phân tính diện tích, thể tích và chuyển động',
      'Thành thạo Vectơ, Mặt phẳng, Đường thẳng & Mặt cầu trong không gian Oxyz',
      'Phân tích Mẫu số liệu ghép nhóm và lập luận Xác suất có điều kiện – Bayes',
    ],
    narrationScript:
      'Trân trọng vinh danh Bậc Thầy Chế Tạo Lượng Tử Khối 12 Trường Tiểu học, Trung học cơ sở và Trung học phổ thông Thanh Bình! Siêu phẩm Hyperion Quantum Hypercar 3D trước mắt bạn là đỉnh cao của bảy năm rèn luyện Toán học. Sáu cụm công nghệ đỉnh cao từ khung gầm Titan, lõi phản ứng Plasma đến cánh gió lượng tử đã được hàn nối hoàn chỉnh qua ba mươi cửa ải và sáu trận Boss Tầng chuẩn kỳ thi tốt nghiệp trung học phổ thông. Phần thưởng này không chỉ là một siêu xe ba chiều rực rỡ, mà còn là lời khẳng định cho bản lĩnh Trung Thực, Trách nhiệm, Tôn trọng, Kỷ luật và tinh thần Tiến bộ mỗi ngày — sẵn sàng cùng bạn chinh phục cánh cổng Đại học và tương lai rộng mở!',
    videoScenes: [
      {
        id: 'g12-1',
        heading: 'Lễ Vinh danh Siêu phẩm Tối thượng',
        caption: 'TRƯỜNG TH - THCS - THPT THANH BÌNH · KHỐI 12 MVP',
        durationSec: 7,
        cameraPreset: 'hero',
        narration:
          'Trân trọng chào đón Bậc Thầy Chế Tạo Lượng Tử Khối 12 Trường Thanh Bình tại lễ ra mắt kiệt tác Hyperion Quantum Hypercar 3D.',
      },
      {
        id: 'g12-2',
        heading: 'Bung X-Quang 6 Tầng · 30 Cửa ải · 6 Boss',
        caption: 'Đạo hàm · Oxyz · Thống kê ghép nhóm · Tích phân · Hình không gian · Bayes',
        durationSec: 8,
        cameraPreset: 'exploded',
        narration:
          'Sáu cụm công nghệ đỉnh cao hội tụ trọn vẹn tinh hoa Toán lớp mười hai: khảo sát hàm số, nguyên hàm tích phân, hệ tọa độ không gian Oxyz và công thức xác suất Bayes.',
      },
      {
        id: 'g12-3',
        heading: 'Ý nghĩa Danh hiệu & 5 Giá trị Cốt lõi Thanh Bình',
        caption: 'Trung Thực · Trách nhiệm · Tôn trọng · Kỷ luật · Tiến bộ mỗi ngày',
        durationSec: 8,
        cameraPreset: 'gold',
        narration:
          'Từng linh kiện hạng Thép, Carbon và Hoàng kim Titanium khẳng định tư duy sắc bén, tinh thần tự học trung thực và kỷ luật vững vàng trước kỳ thi tốt nghiệp.',
      },
      {
        id: 'g12-4',
        heading: 'Kích hoạt Bộ Tăng tốc Lượng tử!',
        caption: 'Danh hiệu: BẬC THẦY CHẾ TẠO LƯỢNG TỬ · CHINH PHỤC TƯƠNG LAI',
        durationSec: 7,
        cameraPreset: 'launch',
        narration:
          'Bộ tăng tốc lượng tử đã kích hoạt! Chúc bạn tự tin tỏa sáng và đạt thành tích cao nhất trên hành trình bước vào Đại học!',
      },
    ],
    customVideoFilename: 'khoi-12.mp4',
    customAudioFilename: 'khoi-12.mp3',
  },
};
