import React from 'react';
import ReactDOM from 'react-dom/client';
import { UnifiedSubAppShell } from '@components/UnifiedSubAppShell';
import { BankQApp } from '@modules/bankq/BankQApp';
import '../styles/index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <UnifiedSubAppShell activeApp="bankq" title="BankQ, LaTeX Pro & Studio GV" requireTeacher>
      <BankQApp />
    </UnifiedSubAppShell>
  </React.StrictMode>
);
