import React from 'react';
import ReactDOM from 'react-dom/client';
import { UnifiedSubAppShell } from '@components/UnifiedSubAppShell';
import { LmsApp } from '@modules/lms/LmsApp';
import '../styles/index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <UnifiedSubAppShell activeApp="lms" title="Hệ Thống Học Tập LMS & Vá Gốc 16 Kỹ Năng">
      <LmsApp />
    </UnifiedSubAppShell>
  </React.StrictMode>
);
