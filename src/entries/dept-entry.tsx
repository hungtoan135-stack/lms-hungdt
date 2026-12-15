import React from 'react';
import ReactDOM from 'react-dom/client';
import { UnifiedSubAppShell } from '@components/UnifiedSubAppShell';
import { DeptApp } from '@modules/dept/DeptApp';
import '../styles/index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <UnifiedSubAppShell activeApp="dept" title="Quản Trị Tổ Chuyên Môn & Cloud Admin" requireTeacher>
      <DeptApp />
    </UnifiedSubAppShell>
  </React.StrictMode>
);
