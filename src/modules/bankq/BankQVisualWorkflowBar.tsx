/**
 * =========================================================================
 * BANKQ CORE-FIRST VISUAL WORKFLOW BAR (bankq.html)
 * =========================================================================
 * Brings the 4 core teacher workflows (Tạo Ngân Hàng -> Soạn Đề & Ma Trận
 * -> Trộn Đa Mã LaTeX & Word CV 7991 -> Phát Hành Phòng Thi/OMR/Game)
 * right to the top with illustrated thumbnails (click to zoom) & 1-click
 * direct navigation!
 * =========================================================================
 */

import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Database,
  FileCheck2,
  FileCode2,
  FileEdit,
  HelpCircle,
  Sparkles,
  ZoomIn,
} from 'lucide-react';
import { navigateToSubApp } from '@core/sync-bus';

export type BankQCoreSection = 'studio' | 'bankq' | 'latex' | 'whiteboard';

interface BankQVisualWorkflowBarProps {
  activeSection: BankQCoreSection;
  bankCount: number;
  onSelectSection: (next: BankQCoreSection) => void;
}

const STORAGE_COLLAPSE_KEY = 'tbs_bankq_visual_workflow_collapsed_v5';

export const BankQVisualWorkflowBar: React.FC<BankQVisualWorkflowBarProps> = ({
  activeSection,
  bankCount,
  onSelectSection,
}) => {
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_COLLAPSE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [zoomImg, setZoomImg] = useState<{ src: string; caption: string } | null>(null);

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem(STORAGE_COLLAPSE_KEY, next ? '1' : '0');
    } catch {}
  };

  const openGuideModal = () => {
    window.dispatchEvent(new CustomEvent('tbs-open-subapp-guide', { detail: 'bankq' }));
  };

  const steps = [
    {
      num: '01',
      title: 'Tạo Ngân Hàng Đề (BankQ)',
      badge: `${bankCount} câu sẵn có`,
      desc: 'Nạp từ LaTeX (/nap-BankQ), đồng bộ Google Sheet BankQ-Hung, nhập Excel hoặc dùng chung Tổ Toán — tự gắn Mã ID & lọc trùng.',
      img: './guide/05_studio_gv.png',
      imgCaption: 'Kho Ngân hàng câu hỏi BankQ, lọc theo Khối/Mức độ & Chia sẻ Tổ',
      accent: 'from-cyan-600 to-blue-600',
      borderActive: 'ring-2 ring-cyan-500 border-cyan-400',
      isActive: activeSection === 'bankq',
      cta: 'Vào Kho BankQ',
      icon: Database,
      onClick: () => onSelectSection('bankq'),
    },
    {
      num: '02',
      title: 'Soạn Đề 4P & Rút Ma Trận',
      badge: 'Cốt lõi • GDPT 2018',
      desc: 'Soạn P.I–P.IV, chèn đồ thị 2D/3D (Math Visual Studio), dùng AI Gemini bóc PDF/Ảnh hoặc Rút đề tự động theo Ma trận.',
      img: './guide/07_trinh_chieu_2d.png',
      imgCaption: 'Soạn câu hỏi kèm Đồ thị 2D/3D tương tác, Bảng biến thiên & AI',
      accent: 'from-indigo-600 to-violet-600',
      borderActive: 'ring-2 ring-indigo-500 border-indigo-400',
      isActive: activeSection === 'studio',
      cta: 'Mở Studio Soạn Đề',
      icon: FileEdit,
      onClick: () => onSelectSection('studio'),
    },
    {
      num: '03',
      title: 'Trộn Đa Mã & Xuất CV 7991',
      badge: 'Word MathML • LaTeX',
      desc: 'Auto-Fix lỗi cú pháp LaTeX, lọc gần trùng Jaccard, trộn đa mã đề Mulberry32, xuất Word MathML gốc & Typst/PDF.',
      img: './guide/08_latex_pro.png',
      imgCaption: 'Xưởng LaTeX Pro CodeMirror 6, Kiểm lỗi & Trộn đa mã đề',
      accent: 'from-emerald-600 to-teal-600',
      borderActive: 'ring-2 ring-emerald-500 border-emerald-400',
      isActive: activeSection === 'latex',
      cta: 'Mở Xưởng LaTeX',
      icon: FileCode2,
      onClick: () => onSelectSection('latex'),
    },
    {
      num: '04',
      title: 'Phát Đề Thi / OMR / Game',
      badge: '1 chạm liên thông',
      desc: 'Xuất bản Cloud lấy Mã Đề, tạo link nén #examz= / đề Offline HTML, quét phiếu OMR 3×3 hoặc đưa sang 14 Gameshow & Game 3D.',
      img: './guide/03_phong_thi_hs.png',
      imgCaption: 'Phòng Thi Học Sinh 4 Phần, Quét phiếu OMR 3×3 & Đấu trường Game',
      accent: 'from-amber-500 to-rose-600',
      borderActive: 'ring-2 ring-amber-500 border-amber-400',
      isActive: false,
      cta: 'Mở ExamHub & OMR',
      icon: FileCheck2,
      onClick: () => navigateToSubApp('exam', { tab: 'hub' }),
    },
  ];

  return (
    <div className="tbs-glass rounded-3xl p-3.5 sm:p-4 border-t-4 border-indigo-600 space-y-3">
      {/* Header Row: Core Title + Quick Toggle + Guide */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-600 to-cyan-500 text-white flex items-center justify-center shadow">
            <Sparkles className="w-4 h-4" />
          </span>
          <div>
            <h2 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white leading-tight">
              Quy Trình Cốt Lõi: Tạo Ngân Hàng Đề → Soạn Đề 4P → Trộn Mã CV 7991 → Phát Hành
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Chọn trực tiếp 1 trong 4 bước bên dưới để thao tác ngay (bấm vào ảnh để phóng to minh họa)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={openGuideModal}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-extrabold hover:bg-emerald-100"
          >
            <HelpCircle className="w-3.5 h-3.5" /> Hướng dẫn chi tiết
          </button>
          <button
            type="button"
            onClick={toggleCollapsed}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 font-bold"
          >
            {collapsed ? (
              <>
                <ChevronDown className="w-3.5 h-3.5" /> Hiện sơ đồ trực quan
              </>
            ) : (
              <>
                <ChevronUp className="w-3.5 h-3.5" /> Thu gọn sơ đồ
              </>
            )}
          </button>
        </div>
      </div>

      {/* Illustrated 4-Step Workflow Cards */}
      {!collapsed && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 pt-1">
          {steps.map((st, idx) => {
            const Icon = st.icon;
            return (
              <div
                key={st.num}
                className={`relative rounded-2xl border bg-white/95 dark:bg-slate-900/85 overflow-hidden flex flex-col justify-between transition hover:shadow-lg ${
                  st.isActive
                    ? st.borderActive
                    : 'border-slate-200/90 dark:border-slate-800'
                }`}
              >
                <div>
                  {/* Clickable Visual Preview Thumbnail */}
                  <button
                    type="button"
                    onClick={() => setZoomImg({ src: st.img, caption: st.imgCaption })}
                    className="group relative block w-full h-28 bg-slate-100 dark:bg-slate-950 overflow-hidden text-left"
                    title="Bấm để phóng to ảnh minh họa"
                  >
                    <img
                      src={st.img}
                      alt={st.imgCaption}
                      loading="lazy"
                      className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-transparent to-transparent" />
                    <span className={`absolute top-2 left-2 px-2 py-0.5 rounded-lg text-[10px] font-black text-white bg-gradient-to-r ${st.accent} shadow`}>
                      BƯỚC {st.num}
                    </span>
                    <span className="absolute top-2 right-2 px-2 py-0.5 rounded-lg bg-slate-950/75 text-white text-[10px] font-bold inline-flex items-center gap-1">
                      <ZoomIn className="w-3 h-3" /> Xem ảnh
                    </span>
                    <span className="absolute bottom-2 left-2 right-2 text-[10px] font-extrabold text-amber-200 truncate">
                      {st.badge}
                    </span>
                  </button>

                  <div className="p-3 space-y-1">
                    <div className="font-black text-xs text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Icon className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                      <span>{st.title}</span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                      {st.desc}
                    </p>
                  </div>
                </div>

                <div className="px-3 pb-3 pt-1 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={st.onClick}
                    className={`w-full py-2 px-3 rounded-xl text-[11px] font-extrabold inline-flex items-center justify-center gap-1 transition ${
                      st.isActive
                        ? `bg-gradient-to-r ${st.accent} text-white shadow`
                        : 'bg-slate-100 dark:bg-slate-800 hover:bg-indigo-600 hover:text-white text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    <span>{st.isActive ? `Đang mở · ${st.cta}` : st.cta}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Flow Connector Badge on xl screens */}
                {idx < steps.length - 1 && (
                  <div className="hidden xl:flex absolute -right-2 top-12 z-10 w-5 h-5 rounded-full bg-indigo-600 text-white items-center justify-center shadow text-[10px] font-black pointer-events-none">
                    →
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Lightbox for Enlarged Workflow Screenshot */}
      {zoomImg &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] bg-slate-950/90 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setZoomImg(null)}
          >
            <div className="max-w-5xl w-full space-y-2" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between text-white text-xs font-bold px-2">
                <span>{zoomImg.caption}</span>
                <button
                  type="button"
                  onClick={() => setZoomImg(null)}
                  className="px-3 py-1 rounded-lg bg-white/15 hover:bg-rose-600"
                >
                  Đóng ảnh ✕
                </button>
              </div>
              <img
                src={zoomImg.src}
                alt={zoomImg.caption}
                className="max-h-[85vh] mx-auto rounded-2xl shadow-2xl border border-white/20"
              />
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
