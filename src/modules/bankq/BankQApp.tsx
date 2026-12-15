import React, { useEffect, useState } from 'react';
import {
  FileEdit,
  Database,
  FileCode2,
  PenTool,
  Sparkles,
} from 'lucide-react';
import { TeacherStudioPage } from './TeacherStudioPage';
import { LaTeXProPage } from './LaTeXProPage';
import { BankQUnifiedBankTab } from './BankQUnifiedBankTab';
import { BankQVisualWorkflowBar } from './BankQVisualWorkflowBar';
import { WhiteboardWorkspace } from '@modules/whiteboard/WhiteboardWorkspace';
import { TBSDAL } from '@core/firebase-dal';
import { useWorkspaceStore } from '@/stores/workspace-store';

type BankQSection = 'studio' | 'bankq' | 'latex' | 'whiteboard';

function getInitialSection(): BankQSection {
  try {
    const params = new URLSearchParams(window.location.search);
    const t = params.get('tab');
    if (t === 'studio' || t === 'bankq' || t === 'latex' || t === 'whiteboard') return t;
  } catch {
    // ignore
  }
  return 'studio';
}

export const BankQApp: React.FC = () => {
  const [section, setSection] = useState<BankQSection>(getInitialSection);
  const { addBankQuestions, bankQuestions } = useWorkspaceStore();

  useEffect(() => {
    TBSDAL.listBankQuestions()
      .then((qs) => {
        if (qs.length > 0) addBankQuestions(qs);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectSection = (next: BankQSection) => {
    setSection(next);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', next);
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore
    }
  };

  return (
    <div className="max-w-[1600px] mx-auto px-3 sm:px-5 py-4 space-y-4">
      {/* Core-First Visual 4-Step Exam & BankQ Workflow Bar */}
      <BankQVisualWorkflowBar
        activeSection={section}
        bankCount={bankQuestions.length}
        onSelectSection={handleSelectSection}
      />

      {/* Unified App 5 Section Switcher (Core BankQ & Studio First!) */}
      <div className="tbs-glass rounded-2xl p-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ['bankq', `1. Tạo Ngân Hàng BankQ & Tổ Chia Sẻ (${bankQuestions.length})`, Database],
              ['studio', '2. Studio Soạn Đề 4P & Ma Trận CV 7991', FileEdit],
              ['latex', '3. Xưởng LaTeX Pro, Typst & Trộn Đa Mã', FileCode2],
              ['whiteboard', '4. Bảng Trắng Vô Cực & PDF', PenTool],
            ] as Array<[BankQSection, string, React.ElementType]>
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => handleSelectSection(id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition ${
                section === id
                  ? 'tbs-btn-primary shadow-md'
                  : 'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
            </button>
          ))}
        </div>
        <div className="hidden xl:flex items-center gap-1.5 text-[11px] font-bold text-slate-500 px-2">
          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
          Hợp nhất 100% BankQ + ExTest Studio + CV 7991 MathML + Math Visual Studio v5
        </div>
      </div>

      {/* Active Workspace */}
      {section === 'studio' && (
        <TeacherStudioPage onSwitchToLatex={() => handleSelectSection('latex')} />
      )}

      {section === 'bankq' && (
        <BankQUnifiedBankTab
          onSendToStudio={() => handleSelectSection('studio')}
          onSendToLatex={() => handleSelectSection('latex')}
        />
      )}

      {section === 'latex' && (
        <LaTeXProPage onSwitchToStudio={() => handleSelectSection('studio')} />
      )}

      {section === 'whiteboard' && (
        <div className="h-[calc(100vh-175px)] min-h-[580px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-lg">
          <WhiteboardWorkspace />
        </div>
      )}
    </div>
  );
};
