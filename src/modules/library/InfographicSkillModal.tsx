import React, { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Sparkles,
  X,
  Copy,
  Check,
  Download,
  ExternalLink,
  FileCode2,
  Image as ImageIcon,
  FileJson2,
  Eye,
  Code2,
  CloudUpload,
  Printer,
  Loader2,
  Wand2,
  Lock,
} from 'lucide-react';
import taxonomyRaw from '@data/datasets/math-id-taxonomy.json';
import { TBSDAL, uploadImageToCloudinary } from '@core/firebase-dal';
import type { InfographicItem } from '@core/types';
import { useAuthStore } from '@/stores/auth-store';
import { useWorkspaceStore } from '@/stores/workspace-store';

interface TaxonomyLesson {
  name: string;
  types?: Record<string, string>;
}
interface TaxonomyChapter {
  name: string;
  lessons?: Record<string, TaxonomyLesson>;
}
interface TaxonomyBranch {
  name: string;
  chapters?: Record<string, TaxonomyChapter>;
}
interface TaxonomyGrade {
  gradeName: string;
  code: string;
  branches?: Record<string, TaxonomyBranch>;
}

const TAXONOMY = taxonomyRaw as Record<string, TaxonomyGrade>;
const GRADES = ['12', '11', '10', '9', '8', '7', '6'] as const;
const GRADE_TO_TAX_KEY: Record<string, string> = {
  '10': '0',
  '11': '1',
  '12': '2',
  '9': '9',
  '8': '8',
  '7': '7',
  '6': '6',
};

type ModalTab = 'prompt' | 'paste-code';
type OutputMode = 'html-a4' | 'image-prompt' | 'theory-json';
type CaptureScope = 'all' | 'page1' | 'page2';

interface InfographicSkillModalProps {
  open: boolean;
  onClose: () => void;
  defaultGrade?: string;
  defaultLessonLabel?: string;
  infographics?: InfographicItem[];
  onInfographicsChange?: (next: InfographicItem[]) => void;
}

/**
 * Smartly extract runnable HTML even when AI wraps it in markdown fences or prose.
 */
function extractHtmlFromAiReply(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';

  // 1. Check fenced markdown block ```html ... ```
  const fenceMatch = trimmed.match(/```(?:html|htm)?\s*\n([\s\S]*?)```/i);
  const candidate = fenceMatch?.[1]?.trim() || trimmed;

  // 2. If full HTML document exists inside prose, slice from <!doctype or <html to </html>
  const docStart = candidate.search(/<!doctype\s+html|<html[\s>]/i);
  const docEnd = candidate.search(/<\/html>/i);
  if (docStart >= 0) {
    return docEnd > docStart ? candidate.slice(docStart, docEnd + 7) : candidate.slice(docStart);
  }

  // 3. Partial HTML fragment -> wrap inside a clean A4 KaTeX document
  return `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="UTF-8" />
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css" />
<script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js"></script>
<script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/contrib/auto-render.min.js"></script>
<style>
  @page { size: A4 portrait; margin: 10mm; }
  body { margin: 0; padding: 16px; background: #ffffff; font-family: "Segoe UI", Arial, sans-serif; color: #0f172a; }
</style>
</head>
<body>
${candidate}
<script>
document.addEventListener('DOMContentLoaded', function() {
  if (window.renderMathInElement) {
    renderMathInElement(document.body, {
      delimiters: [{left:'$$',right:'$$',display:true},{left:'$',right:'$',display:false}],
      throwOnError: false
    });
  }
});
</script>
</body>
</html>`;
}

async function ensureHtml2CanvasInIframe(win: Window & { html2canvas?: (el: HTMLElement, opts?: Record<string, unknown>) => Promise<HTMLCanvasElement> }, doc: Document): Promise<((el: HTMLElement, opts?: Record<string, unknown>) => Promise<HTMLCanvasElement>) | null> {
  if (typeof win.html2canvas === 'function') return win.html2canvas;
  return new Promise((resolve) => {
    const script = doc.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js';
    script.onload = () => resolve(typeof win.html2canvas === 'function' ? win.html2canvas : null);
    script.onerror = () => resolve(null);
    doc.head.appendChild(script);
  });
}

export const InfographicSkillModal: React.FC<InfographicSkillModalProps> = ({
  open,
  onClose,
  defaultGrade = '12',
  defaultLessonLabel = '',
  infographics = [],
  onInfographicsChange,
}) => {
  const { session, loginAsTeacherPin } = useAuthStore();
  const { toast } = useWorkspaceStore();
  const isTeacher = session?.role === 'teacher' || session?.role === 'superadmin';

  const [activeTab, setActiveTab] = useState<ModalTab>('prompt');
  const [grade, setGrade] = useState(defaultGrade === 'all' ? '12' : defaultGrade);
  const [selectedLesson, setSelectedLesson] = useState(defaultLessonLabel);
  const [customTopic, setCustomTopic] = useState('');
  const [mode, setMode] = useState<OutputMode>('html-a4');
  const [practiceCount, setPracticeCount] = useState(5);
  const [realWorldCount, setRealWorldCount] = useState(5);
  const [copied, setCopied] = useState(false);

  // Paste HTML Code -> Preview -> Capture PNG -> Save to Gallery state
  const [rawCode, setRawCode] = useState('');
  const [captureScope, setCaptureScope] = useState<CaptureScope>('all');
  const [saveTitle, setSaveTitle] = useState('');
  const [saveSummary, setSaveSummary] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [loadingSample, setLoadingSample] = useState(false);
  const [capturingAction, setCapturingAction] = useState<'download' | 'save-cloud' | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  React.useEffect(() => {
    if (open) {
      if (defaultGrade && defaultGrade !== 'all') setGrade(defaultGrade);
      if (defaultLessonLabel) setSelectedLesson(defaultLessonLabel);
    }
  }, [open, defaultGrade, defaultLessonLabel]);

  const lessonOptions = useMemo(() => {
    const key = GRADE_TO_TAX_KEY[grade] || '2';
    const g = TAXONOMY[key];
    const out: Array<{ code: string; label: string; nameOnly: string; chapter: string }> = [];
    if (!g?.branches) return out;
    Object.entries(g.branches).forEach(([bKey, bVal]) => {
      Object.entries(bVal.chapters || {}).forEach(([cKey, cVal]) => {
        Object.entries(cVal.lessons || {}).forEach(([lKey, lVal]) => {
          const code = `[${key}${bKey}${cKey}?${lKey}]`;
          out.push({
            code,
            chapter: cVal.name,
            nameOnly: `Bài ${lKey}: ${lVal.name}`,
            label: `${code} Bài ${lKey}: ${lVal.name}`,
          });
        });
      });
    });
    return out;
  }, [grade]);

  const selectedLessonObj = useMemo(
    () => lessonOptions.find((o) => o.label === selectedLesson) || null,
    [lessonOptions, selectedLesson]
  );

  const effectiveTopic = customTopic.trim() || selectedLesson || lessonOptions[0]?.label || `Toán ${grade} KNTT`;
  const previewHtml = useMemo(() => extractHtmlFromAiReply(rawCode), [rawCode]);

  const generatedPrompt = useMemo(() => {
    const headerBlock = `Bạn là Chuyên gia Sư phạm Toán học bộ sách Kết Nối Tri Thức với Cuộc Sống (KNTT — GDPT 2018) kiêm Nhà thiết kế Infographic khổ A4 của hệ thống EDUMATH TBS Unified v4.0.

CHỦ ĐỀ CẦN TẠO INFOGRAPHIC A4:
- Lớp & Bộ sách: Toán ${grade} — Kết Nối Tri Thức với Cuộc Sống (GDPT 2018)
- Bài học / Mã chuyên đề: ${effectiveTopic}`;

    const fourParts = `BỐ CỤC KHỔ A4 (210mm × 297mm) BẮT BUỘC GỒM ĐÚNG 4 PHẦN:
1. PHẦN 1 — TÓM TẮT LÝ THUYẾT (CÓ HỖ TRỢ TRỰC QUAN):
   • Định nghĩa, định lý cốt lõi đúng thuật ngữ & ký hiệu KNTT.
   • Hộp Công Thức Vàng (Golden Formula Box) + Hộp "⚠️ Lưu ý & Bẫy thường gặp".
   • BẮT BUỘC có hình minh họa trực quan chuẩn SGK (đồ thị 2D có mũi tên trục TikZ, bảng biến thiên, sơ đồ cây/Ven, hoặc hình không gian nét đứt).
2. PHẦN 2 — PHƯƠNG PHÁP CƠ BẢN & BÀI TẬP CÓ LỜI GIẢI CHI TIẾT:
   • Sơ đồ quy trình giải theo bước (Bước 1 → Bước 2 → Bước 3 → Bước 4).
   • 2 Ví dụ minh họa chuẩn dạng thi kèm lời giải chi tiết từng bước + Mẹo nhẩm nhanh / bấm Casio.
3. PHẦN 3 — BÀI TẬP RÈN LUYỆN TỪ THẤP ĐẾN CAO (${practiceCount} BÀI):
   • Phân tầng độ khó tăng dần: Bài 1 [Nhận biết] → Bài 2 [Thông hiểu] → Bài 3 [Thông hiểu+] → Bài 4 [Vận dụng] → Bài ${practiceCount} [Vận dụng cao].
   • Kèm dải "Đáp số kiểm chứng" gọn gàng ở chân Phần 3.
4. PHẦN 4 — ${realWorldCount} BÀI TOÁN ÁP DỤNG THỰC TẾ:
   • Đúng ${realWorldCount} bài toán mô hình hóa thực tế đa dạng bối cảnh (Kinh tế/Lợi nhuận, Kiến trúc/Xây dựng, Vật lý/Giao thông, Y tế/Dịch tễ, Nông nghiệp/Công nghệ) gắn trực tiếp kiến thức bài học theo định hướng GDPT 2018.
   • Mỗi bài kèm 1 dòng Gợi ý mô hình hóa + Đáp số chuẩn đã kiểm chứng phép tính 2 lần.`;

    if (mode === 'html-a4') {
      return `${headerBlock}

${fourParts}

YÊU CẦU ĐẦU RA (CHẾ ĐỘ 1 — HTML/CSS/SVG + KaTeX KHỔ A4 TỰ CHỨA):
- Xuất trọn vẹn 1 tệp HTML tự chứa chia cân đối thành 2 trang A4 in 2 mặt (Trang 1 = Header + Phần 1 & 2; Trang 2 = Phần 3 & 4; dùng @page { size: A4 portrait; margin: 0; }).
- Nhúng KaTeX CDN để mọi công thức Toán $...$ và $$...$$ sắc nét 100%, tuyệt đối không sai ký hiệu.
- Vẽ hình trực quan Phần 1 bằng mã SVG vector sạch đẹp, sắc nét chuẩn SGK.
- Gắn sẵn thanh công cụ nổi (class="no-print") gồm nút "🖨️ In / Lưu PDF A4" và "🖼️ Tải ảnh PNG HD" (dùng html2canvas CDN scale: 2).
- Kiểm chứng lại toàn bộ phép tính toán học 2 lần trước khi trả về DUY NHẤT 1 khối mã HTML để tôi dán thẳng vào App EDUMATH TBS v4.0.`;
    }

    if (mode === 'image-prompt') {
      return `${headerBlock}

${fourParts}

YÊU CẦU ĐẦU RA (CHẾ ĐỘ 2 — KỊCH BẢN & PROMPT VẼ ẢNH TRỰC TIẾP TRÊN GEMINI / CHATGPT / CANVA):
Hãy trả về 2 khối rõ ràng:
- KHỐI A: Nội dung chuẩn hóa cực kỳ súc tích cho đúng 4 phần A4 nêu trên (để giáo viên kiểm tra số liệu & copy vào Canva nếu cần).
- KHỐI B: 1 câu lệnh Prompt vẽ ảnh chi tiết (tỷ lệ dọc A4 3:4, phong cách vector infographic giáo dục hiện đại, 4 khung màu pastel xanh dương – xanh ngọc – tím – cam tách bạch, chữ tiếng Việt rõ ràng không lỗi dấu, có đồ thị/hình học minh họa ở Phần 1) tối ưu để tạo ảnh ngay trên Gemini Imagen / ChatGPT Image.`;
    }

    return `${headerBlock}

${fourParts}

YÊU CẦU ĐẦU RA (CHẾ ĐỘ 3 — JSON CHUẨN NẠP THẲNG STUDIO LÝ THUYẾT APP EDUMATH TBS v4.0):
Chỉ trả về duy nhất 1 khối JSON hợp lệ theo cấu trúc:
{
  "topic": "${effectiveTopic}",
  "grade": "${grade}",
  "summary": "Tóm tắt cốt lõi bài học KNTT...",
  "sections": [
    { "title": "1. Kiến thức cốt lõi", "content": "Nội dung dùng LaTeX $...$", "example": { "problem": "Ví dụ mẫu...", "solution": "Lời giải chi tiết..." } }
  ],
  "formulas": ["Công thức vàng 1...", "Công thức vàng 2..."],
  "methods": "Quy trình giải Bước 1 -> Bước 2 -> Bước 3...",
  "traps": "Các bẫy thường gặp...",
  "practice": [
    { "id": 1, "level": "Nhận biết", "question": "...", "answer": "...", "hint": "..." }
  ],
  "applications": [
    { "title": "Bài toán thực tế 1 (...)", "problem": "...", "solution": "Gợi ý mô hình hóa & lời giải chi tiết + đáp số" }
  ]
}
(Bắt buộc mảng "practice" có đúng ${practiceCount} bài từ thấp đến cao và "applications" có đúng ${realWorldCount} bài toán thực tế; thoát dấu \\\\ chuẩn JSON).`;
  }, [grade, effectiveTopic, mode, practiceCount, realWorldCount]);

  if (!open) return null;

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(generatedPrompt);
      setCopied(true);
      toast('Đã sao chép Prompt! Dán vào Gemini / ChatGPT / Claude rồi copy mã HTML quay lại Tab 2 để nạp thẳng vào Kho.', 'success');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast('Không thể sao chép tự động — hãy bôi đen sao chép trong khung.', 'warning');
    }
  };

  const handleLoadSampleHtml = async () => {
    setLoadingSample(true);
    try {
      const res = await fetch('/skills/infographic-a4-mau-kntt.html');
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const html = await res.text();
      setRawCode(html);
      if (!saveTitle.trim()) {
        setSaveTitle('Bài 2: Giá trị lớn nhất và giá trị nhỏ nhất của hàm số (A4 KNTT)');
      }
      if (!saveSummary.trim()) {
        setSaveSummary('Infographic A4 đủ 4 phần: Lý thuyết + Đồ thị SVG, Phương pháp 4 bước + 2 ví dụ, 5 bài rèn NB→VDC, 5 bài toán thực tế.');
      }
      toast('Đã nạp mã HTML mẫu A4 KNTT vào khung xem trước!', 'success');
    } catch {
      toast('Không tải được mã mẫu A4.', 'error');
    } finally {
      setLoadingSample(false);
    }
  };

  const sandboxedPreviewHtml = useMemo(() => {
    if (!previewHtml) return '';
    const bridgeScript = `<script>
(function(){
  function loadH2C(){
    return new Promise(function(res){
      if(window.html2canvas) return res(window.html2canvas);
      var s=document.createElement('script');
      s.src='https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js';
      s.onload=function(){res(window.html2canvas||null);};
      s.onerror=function(){res(null);};
      document.head.appendChild(s);
    });
  }
  window.addEventListener('message', async function(ev){
    if(!ev.data || typeof ev.data !== 'object') return;
    if(ev.data.type === 'TBS_PRINT'){ window.focus(); window.print(); return; }
    if(ev.data.type === 'TBS_CAPTURE'){
      var reqId = ev.data.reqId;
      var scope = ev.data.scope || 'all';
      try {
        var h2c = await loadH2C();
        if(!h2c) throw new Error('Không tải được html2canvas (cần Internet). Bạn vẫn có thể bấm In / Lưu PDF A4!');
        var hidden = Array.from(document.querySelectorAll('.no-print, .toolbar'));
        var prev = hidden.map(function(el){ var d=el.style.display; el.style.display='none'; return d; });
        try {
          var pages = Array.from(document.querySelectorAll('.a4-page'));
          var targets = pages.length ? (scope==='page1' ? [pages[0]] : scope==='page2' ? [pages[1]||pages[0]] : pages) : [document.body];
          var canvases = [];
          for(var i=0;i<targets.length;i++){
            canvases.push(await h2c(targets[i], { scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false }));
          }
          var outCanvas = canvases[0];
          if(canvases.length > 1){
            var gap = 24;
            var w = Math.max.apply(null, canvases.map(function(c){return c.width;}));
            var h = canvases.reduce(function(s,c){return s+c.height;},0) + gap*(canvases.length-1);
            outCanvas = document.createElement('canvas');
            outCanvas.width = w; outCanvas.height = h;
            var ctx = outCanvas.getContext('2d');
            ctx.fillStyle = '#e2e8f0'; ctx.fillRect(0,0,w,h);
            var y = 0;
            for(var j=0;j<canvases.length;j++){
              ctx.drawImage(canvases[j], Math.round((w-canvases[j].width)/2), y);
              y += canvases[j].height + gap;
            }
          }
          window.parent.postMessage({ type: 'TBS_CAPTURE_OK', reqId: reqId, dataUrl: outCanvas.toDataURL('image/png') }, '*');
        } finally {
          hidden.forEach(function(el,idx){ el.style.display = prev[idx]; });
        }
      } catch(err){
        window.parent.postMessage({ type: 'TBS_CAPTURE_ERR', reqId: reqId, message: err && err.message ? err.message : 'Lỗi chụp PNG.' }, '*');
      }
    }
  });
})();
</script>`;
    return previewHtml.includes('</body>')
      ? previewHtml.replace('</body>', `${bridgeScript}</body>`)
      : `${previewHtml}${bridgeScript}`;
  }, [previewHtml]);

  /**
   * Captures the sandboxed A4 HTML iframe safely over postMessage (opaque origin — zero parent storage access!)
   */
  const renderIframeToCanvas = async (): Promise<HTMLCanvasElement> => {
    const win = iframeRef.current?.contentWindow;
    if (!win) {
      throw new Error('Khung xem trước chưa sẵn sàng — vui lòng đợi 1 giây rồi thử lại.');
    }
    const reqId = `cap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const timer = window.setTimeout(() => {
        window.removeEventListener('message', onMsg);
        reject(new Error('Hết thời gian chụp PNG từ khung sandbox. Hãy thử lại hoặc bấm In / Lưu PDF A4.'));
      }, 25000);
      const onMsg = (ev: MessageEvent) => {
        if (ev.source !== win || !ev.data || ev.data.reqId !== reqId) return;
        window.clearTimeout(timer);
        window.removeEventListener('message', onMsg);
        if (ev.data.type === 'TBS_CAPTURE_OK' && typeof ev.data.dataUrl === 'string') {
          resolve(ev.data.dataUrl);
        } else {
          reject(new Error(String(ev.data.message || 'Lỗi chụp ảnh PNG từ mã HTML.')));
        }
      };
      window.addEventListener('message', onMsg);
      win.postMessage({ type: 'TBS_CAPTURE', reqId, scope: captureScope }, '*');
    });

    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Không giải mã được ảnh PNG chụp từ sandbox.'));
      el.src = dataUrl;
    });
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.drawImage(img, 0, 0);
    return canvas;
  };

  const handleDownloadPng = async () => {
    if (!previewHtml) {
      toast('Vui lòng dán mã HTML từ Gemini / ChatGPT / Claude trước!', 'warning');
      return;
    }
    setCapturingAction('download');
    try {
      const canvas = await renderIframeToCanvas();
      const safeName = (saveTitle.trim() || effectiveTopic || 'Infographic_A4_KNTT')
        .replace(/[^a-zA-Z0-9\u00C0-\u024F\u1E00-\u1EFF_-]+/g, '_')
        .slice(0, 50);
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = `${safeName}_${captureScope}.png`;
      a.click();
      toast('Đã xuất và tải ảnh Infographic PNG HD thành công!', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Lỗi chụp ảnh PNG từ mã HTML.', 'error');
    } finally {
      setCapturingAction(null);
    }
  };

  const handleCaptureAndSaveToGallery = async () => {
    if (!previewHtml) {
      toast('Vui lòng dán mã HTML từ Gemini / ChatGPT / Claude trước!', 'warning');
      return;
    }
    if (!isTeacher) {
      if (!pinInput.trim()) {
        toast('Vui lòng nhập Mã PIN Giáo viên (hoặc đăng nhập Giáo viên) để lưu vào Kho Cloud!', 'warning');
        return;
      }
      const ok = await loginAsTeacherPin(pinInput.trim());
      if (!ok) {
        toast('Mã PIN Giáo viên không chính xác!', 'error');
        return;
      }
    }

    setCapturingAction('save-cloud');
    try {
      const canvas = await renderIframeToCanvas();
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.92));
      let uploadedUrl = '';

      if (blob) {
        try {
          const file = new File([blob], `infographic_a4_${Date.now()}.webp`, { type: 'image/webp' });
          uploadedUrl = await uploadImageToCloudinary(file);
        } catch {
          uploadedUrl = canvas.toDataURL('image/jpeg', 0.86);
        }
      } else {
        uploadedUrl = canvas.toDataURL('image/jpeg', 0.86);
      }

      const finalTitle =
        saveTitle.trim() ||
        selectedLessonObj?.nameOnly ||
        customTopic.trim() ||
        `Infographic A4 — Toán ${grade} KNTT`;
      const finalLessonCode = selectedLessonObj?.code || (finalTitle.match(/\[[^\]]+\]/)?.[0] ?? '');

      const newItem: InfographicItem = {
        id: `info_${Date.now()}`,
        title: finalTitle,
        grade: String(grade),
        lessonCode: finalLessonCode,
        summary:
          saveSummary.trim() ||
          `Infographic A4 chuẩn 4 phần KNTT (${captureScope === 'all' ? 'Đủ 2 mặt A4' : captureScope === 'page1' ? 'Mặt 1: Lý thuyết & PP' : 'Mặt 2: 5 Bài rèn & 5 Bài thực tế'}).`,
        imageUrl: uploadedUrl,
        updatedAt: new Date().toISOString(),
      };

      const nextList = [newItem, ...infographics];
      onInfographicsChange?.(nextList);
      await TBSDAL.saveInfographics(nextList, session?.displayName || 'Giáo viên TBS');
      toast(`Đã chụp PNG HD & lưu "${finalTitle}" thẳng vào Kho Infographic Cloud!`, 'success');
      onClose();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Lỗi lưu Infographic lên Cloud.', 'error');
    } finally {
      setCapturingAction(null);
    }
  };

  const handlePrintPreview = () => {
    if (!previewHtml || !iframeRef.current?.contentWindow) {
      toast('Vui lòng dán mã HTML trước khi in!', 'warning');
      return;
    }
    iframeRef.current.contentWindow.postMessage({ type: 'TBS_PRINT' }, '*');
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[94vh] flex flex-col bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden tbs-fade-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-black text-base sm:text-lg truncate">
                Skill AI Tạo Infographic A4 — Chuẩn KNTT (GDPT 2018)
              </h3>
              <p className="text-[11.5px] text-white/90 truncate">
                Bước 1: Chép Prompt chạy trên Gemini / ChatGPT / Claude → Bước 2: Dán mã code HTML để nạp thẳng vào Kho!
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/15 hover:bg-white/25 transition shrink-0"
            title="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 2-Step Workflow Tabs */}
        <div className="px-5 pt-3 pb-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('prompt')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold transition ${
                activeTab === 'prompt'
                  ? 'tbs-btn-primary shadow-sm'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-indigo-400'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" /> 1. Tạo Prompt &amp; Tải Skill
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('paste-code')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold transition ${
                activeTab === 'paste-code'
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-sm'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-emerald-400'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" /> 2. Dán Mã Code HTML → Nạp Thẳng Vào Kho
            </button>
          </div>

          <div className="flex items-center gap-2">
            <a
              href="/skills/infographic-a4-mau-kntt.html"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/60"
            >
              <Eye className="w-3.5 h-3.5" /> Mẫu A4
            </a>
            <a
              href="/skills/tbs-infographic-crafter.zip"
              download
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-200 hover:bg-indigo-200"
            >
              <Download className="w-3.5 h-3.5" /> Tải Skill .ZIP
            </a>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {/* TAB 1: PROMPT GENERATOR & SKILL DOWNLOAD */}
          {activeTab === 'prompt' && (
            <>
              {/* Lesson & Mode Config */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                <div className="md:col-span-3">
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Khối lớp (KNTT)</label>
                  <select
                    value={grade}
                    onChange={(e) => {
                      setGrade(e.target.value);
                      setSelectedLesson('');
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-bold"
                  >
                    {GRADES.map((g) => (
                      <option key={g} value={g}>
                        Toán Lớp {g} (KNTT)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-9">
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Chọn Bài học từ Danh mục SGK KNTT (GDPT 2018)
                  </label>
                  <select
                    value={selectedLesson}
                    onChange={(e) => {
                      setSelectedLesson(e.target.value);
                      const found = lessonOptions.find((o) => o.label === e.target.value);
                      if (found) setSaveTitle(found.nameOnly);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold"
                  >
                    <option value="">-- Chọn bài học chuẩn KNTT Lớp {grade} --</option>
                    {lessonOptions.map((opt) => (
                      <option key={opt.code} value={opt.label}>
                        {opt.label} ({opt.chapter})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-8">
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Hoặc nhập tên chuyên đề tùy chỉnh (tùy chọn)
                  </label>
                  <input
                    type="text"
                    value={customTopic}
                    onChange={(e) => setCustomTopic(e.target.value)}
                    placeholder="VD: Ôn tập Chương I — Ứng dụng đạo hàm khảo sát hàm số..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">P.3 Bài rèn</label>
                  <input
                    type="number"
                    min={3}
                    max={10}
                    value={practiceCount}
                    onChange={(e) => setPracticeCount(Math.max(3, Math.min(10, Number(e.target.value) || 5)))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-bold text-center"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">P.4 Thực tế</label>
                  <input
                    type="number"
                    min={3}
                    max={10}
                    value={realWorldCount}
                    onChange={(e) => setRealWorldCount(Math.max(3, Math.min(10, Number(e.target.value) || 5)))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-bold text-center"
                  />
                </div>
              </div>

              {/* Output Mode Selector */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {(
                  [
                    [
                      'html-a4',
                      'HTML/SVG A4 chuẩn KaTeX',
                      'Sinh mã HTML → dán vào Tab 2 của App để chụp PNG & nạp Kho 1 chạm!',
                      FileCode2,
                    ],
                    [
                      'image-prompt',
                      'Prompt Vẽ Ảnh Trực Tiếp',
                      'Sinh kịch bản 4 phần + Prompt vẽ ảnh cho Gemini Imagen / ChatGPT / Canva',
                      ImageIcon,
                    ],
                    [
                      'theory-json',
                      'JSON Studio Lý Thuyết V4',
                      'Xuất dữ liệu cấu trúc nạp thẳng vào Tab Lý thuyết & Bài giảng (Studio GV)',
                      FileJson2,
                    ],
                  ] as Array<[OutputMode, string, string, React.ElementType]>
                ).map(([id, label, desc, Icon]) => {
                  const active = mode === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setMode(id)}
                      className={`p-3 rounded-2xl border text-left transition flex items-start gap-2.5 ${
                        active
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-md'
                          : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                      }`}
                    >
                      <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${active ? 'text-amber-300' : 'text-indigo-600 dark:text-indigo-400'}`} />
                      <div className="min-w-0">
                        <div className="font-extrabold text-xs">{label}</div>
                        <div className={`text-[10.5px] leading-snug mt-0.5 ${active ? 'text-white/85' : 'text-slate-500 dark:text-slate-400'}`}>
                          {desc}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Generated Prompt Preview */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-slate-700 dark:text-slate-200">
                    Câu lệnh chuẩn đã sinh sẵn (Copy &amp; dán vào trình duyệt AI):
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyPrompt}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition ${
                        copied ? 'bg-emerald-600 text-white' : 'tbs-btn-primary'
                      }`}
                    >
                      {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copied ? 'Đã sao chép Prompt!' : 'Sao chép Prompt'}
                    </button>
                    <a
                      href="https://gemini.google.com/app"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 hover:bg-sky-100"
                    >
                      Mở Gemini <ExternalLink className="w-3 h-3" />
                    </a>
                    <a
                      href="https://chatgpt.com/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100"
                    >
                      Mở ChatGPT <ExternalLink className="w-3 h-3" />
                    </a>
                    <a
                      href="https://claude.ai/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 hover:bg-amber-100"
                    >
                      Mở Claude <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
                <pre className="p-3.5 rounded-2xl bg-slate-950 text-emerald-300 text-[11.5px] font-mono whitespace-pre-wrap leading-relaxed max-h-56 overflow-y-auto border border-slate-800">
                  {generatedPrompt}
                </pre>

                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => setActiveTab('paste-code')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 hover:bg-emerald-100"
                  >
                    <Code2 className="w-3.5 h-3.5" /> Đã nhận mã HTML từ AI? Chuyển sang Bước 2: Dán Mã &amp; Nạp Kho →
                  </button>
                </div>
              </div>
            </>
          )}

          {/* TAB 2: PASTE HTML CODE -> LIVE A4 PREVIEW -> 1-CLICK CAPTURE & SAVE TO GALLERY */}
          {activeTab === 'paste-code' && (
            <div className="space-y-4">
              {/* Metadata Row for Saving into Gallery */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Khối lưu</label>
                  <select
                    value={grade}
                    onChange={(e) => {
                      setGrade(e.target.value);
                      setSelectedLesson('');
                    }}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                  >
                    {GRADES.map((g) => (
                      <option key={g} value={g}>
                        Lớp {g}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-4">
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Gắn Mã bài học KNTT
                  </label>
                  <select
                    value={selectedLesson}
                    onChange={(e) => {
                      setSelectedLesson(e.target.value);
                      const found = lessonOptions.find((o) => o.label === e.target.value);
                      if (found && !saveTitle.trim()) setSaveTitle(found.nameOnly);
                    }}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  >
                    <option value="">-- Chọn mã chuyên đề KNTT --</option>
                    {lessonOptions.map((opt) => (
                      <option key={opt.code} value={opt.label}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-6">
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Tên hiển thị trong Kho Infographic *
                  </label>
                  <input
                    type="text"
                    value={saveTitle}
                    onChange={(e) => setSaveTitle(e.target.value)}
                    placeholder="VD: Bài 2: Giá trị lớn nhất, nhỏ nhất của hàm số (4 phần A4)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                  />
                </div>

                <div className="md:col-span-7">
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Mô tả ngắn (tùy chọn)
                  </label>
                  <input
                    type="text"
                    value={saveSummary}
                    onChange={(e) => setSaveSummary(e.target.value)}
                    placeholder="Lý thuyết trực quan + Phương pháp + 5 bài rèn + 5 bài thực tế..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                </div>

                <div className="md:col-span-5">
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Phạm vi chụp ảnh PNG nạp vào Kho
                  </label>
                  <select
                    value={captureScope}
                    onChange={(e) => setCaptureScope(e.target.value as CaptureScope)}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                  >
                    <option value="all">Gộp liền mạch 1 ảnh HD (Đủ cả 4 phần / 2 mặt A4)</option>
                    <option value="page1">Chỉ chụp Mặt 1 (Phần 1 Lý thuyết &amp; Phần 2 Phương pháp)</option>
                    <option value="page2">Chỉ chụp Mặt 2 (Phần 3 — 5 bài rèn &amp; Phần 4 — 5 bài thực tế)</option>
                  </select>
                </div>
              </div>

              {/* Split View: Code Paste Area + Live A4 Iframe Preview */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-5 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-extrabold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                      <Code2 className="w-4 h-4 text-indigo-600" /> Dán mã HTML từ Gemini / ChatGPT / Claude:
                    </label>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleLoadSampleHtml}
                        disabled={loadingSample}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100"
                      >
                        <Wand2 className="w-3 h-3" /> {loadingSample ? 'Đang nạp...' : 'Nạp thử mẫu A4'}
                      </button>
                      {rawCode && (
                        <button
                          type="button"
                          onClick={() => setRawCode('')}
                          className="px-2 py-1 rounded-lg text-[11px] font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        >
                          Xóa
                        </button>
                      )}
                    </div>
                  </div>
                  <textarea
                    value={rawCode}
                    onChange={(e) => setRawCode(e.target.value)}
                    rows={15}
                    placeholder={'Dán trọn vẹn phản hồi hoặc đoạn mã <!DOCTYPE html>...</html> mà Gemini / ChatGPT / Claude vừa tạo vào đây (App tự lọc bỏ chữ thừa & khung ```html)...'}
                    className="w-full flex-1 p-3 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-950 text-emerald-300 font-mono text-[11px] leading-relaxed outline-none focus:border-indigo-500 resize-none"
                  />
                </div>

                <div className="lg:col-span-7 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                      <Eye className="w-4 h-4 text-emerald-600" /> Xem trước bản Infographic A4 trực tiếp:
                    </span>
                    {previewHtml && (
                      <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                        ✓ Đã nhận diện mã HTML hợp lệ ({previewHtml.length.toLocaleString('vi-VN')} ký tự)
                      </span>
                    )}
                  </div>
                  <div className="rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-950 overflow-hidden h-[360px] flex items-center justify-center">
                    {previewHtml ? (
                      <iframe
                        ref={iframeRef}
                        title="Xem trước Infographic A4"
                        sandbox="allow-scripts allow-modals"
                        srcDoc={sandboxedPreviewHtml}
                        className="w-full h-full bg-white"
                      />
                    ) : (
                      <div className="text-center p-6 max-w-sm space-y-2 text-slate-400">
                        <FileCode2 className="w-10 h-10 mx-auto opacity-50" />
                        <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
                          Chưa có mã HTML nào được dán
                        </div>
                        <p className="text-[11px] leading-relaxed">
                          Dán mã HTML từ Gemini / ChatGPT / Claude vào ô bên trái hoặc bấm <strong>Nạp thử mẫu A4</strong> để xem trước bản Infographic chuẩn KaTeX &amp; SVG ngay tại đây.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Action Footer for Paste-Code Tab */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePrintPreview}
                    disabled={!previewHtml}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                  >
                    <Printer className="w-3.5 h-3.5" /> In / Lưu PDF A4
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadPng}
                    disabled={!previewHtml || capturingAction !== null}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold tbs-btn-primary disabled:opacity-40"
                  >
                    {capturingAction === 'download' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Download className="w-3.5 h-3.5" />
                    )}
                    {capturingAction === 'download' ? 'Đang chụp PNG HD...' : 'Tải Ảnh PNG HD về máy'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!isTeacher && (
                    <div className="relative">
                      <Lock className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-amber-500" />
                      <input
                        type="password"
                        value={pinInput}
                        onChange={(e) => setPinInput(e.target.value)}
                        placeholder="Mã PIN Giáo viên..."
                        className="pl-8 pr-3 py-2 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50/70 dark:bg-amber-950/40 text-xs font-bold w-40"
                      />
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={handleCaptureAndSaveToGallery}
                    disabled={!previewHtml || capturingAction !== null}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-extrabold tbs-btn-emerald shadow-md disabled:opacity-40"
                  >
                    {capturingAction === 'save-cloud' ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <CloudUpload className="w-4 h-4" />
                    )}
                    {capturingAction === 'save-cloud'
                      ? 'Đang chụp & tải Cloud...'
                      : 'Chụp PNG HD & Nạp Thẳng Vào Kho Cloud'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
