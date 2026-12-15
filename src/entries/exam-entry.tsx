import React from 'react';
import ReactDOM from 'react-dom/client';
import { UnifiedSubAppShell } from '@components/UnifiedSubAppShell';
import { ExamApp } from '@modules/exam/ExamApp';
import '../styles/index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <UnifiedSubAppShell activeApp="exam" title="Phòng Thi 4P, Offline & Quét OMR">
      <ExamApp />
    </UnifiedSubAppShell>
  </React.StrictMode>
);
