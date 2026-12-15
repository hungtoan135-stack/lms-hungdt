import React, { useState } from 'react';
import { ClipboardCheck, ScanLine } from 'lucide-react';
import { StudentExamPage } from './StudentExamPage';
import { ExamHubTeacherPanel } from './ExamHubTeacherPanel';
import { isTeacherOrAbove, useAuthStore } from '@/stores/auth-store';

type ExamModeTab = 'student' | 'hub';

function getInitialExamTab(): ExamModeTab {
  try {
    const t = new URLSearchParams(window.location.search).get('tab');
    if (t === 'hub' || t === 'omr' || t === 'essay') return 'hub';
  } catch {
    // ignore
  }
  return 'student';
}

export const ExamApp: React.FC = () => {
  const { session } = useAuthStore();
  const canUseHub = isTeacherOrAbove(session?.role);
  const [mode, setMode] = useState<ExamModeTab>(getInitialExamTab);

  return (
    <div className="max-w-[1440px] mx-auto px-3 sm:px-5 py-4 space-y-4">
      {canUseHub && (
        <div className="tbs-glass rounded-2xl p-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setMode('student')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition ${
                mode === 'student' ? 'tbs-btn-primary shadow' : 'bg-slate-100 dark:bg-slate-800'
              }`}
            >
              <ClipboardCheck className="w-4 h-4" /> Phòng Thi Học Sinh (4 Phần · CAS · Chống Gian Lận)
            </button>
            <button
              type="button"
              onClick={() => setMode('hub')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition ${
                mode === 'hub' ? 'tbs-btn-primary shadow' : 'bg-slate-100 dark:bg-slate-800'
              }`}
            >
              <ScanLine className="w-4 h-4" /> ExamHub Giáo Viên (Phát Đề 5 Kênh · Quét OMR 3×3 · Chấm Tự Luận · TT22)
            </button>
          </div>
          <span className="text-[11px] font-bold text-slate-500 px-2 hidden lg:inline">
            Chế độ Giáo viên đang mở — Chuyển nhanh giữa Thi thử và ExamHub OMR
          </span>
        </div>
      )}

      {mode === 'hub' && canUseHub ? <ExamHubTeacherPanel /> : <StudentExamPage />}
    </div>
  );
};
