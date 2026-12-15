import React from 'react';
import ReactDOM from 'react-dom/client';
import { UnifiedSubAppShell } from '@components/UnifiedSubAppShell';
import { ArenaApp } from '@modules/arena/ArenaApp';
import '../styles/index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <UnifiedSubAppShell activeApp="arena" title="Sân Chơi 14 Gameshow & MathForge 3D">
      <ArenaApp />
    </UnifiedSubAppShell>
  </React.StrictMode>
);
