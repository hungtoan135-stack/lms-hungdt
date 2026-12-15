import React from 'react';
import ReactDOM from 'react-dom/client';
import { UnifiedSubAppShell } from '@components/UnifiedSubAppShell';
import { LibraryApp } from '@modules/library/LibraryApp';
import '../styles/index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <UnifiedSubAppShell activeApp="library" title="Kho Học Liệu, Infographic & AI Skills">
      <LibraryApp />
    </UnifiedSubAppShell>
  </React.StrictMode>
);
