import React from 'react';
import ReactDOM from 'react-dom/client';
import { MasterPortalApp } from '@modules/portal/MasterPortalApp';
import '../styles/index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <MasterPortalApp />
  </React.StrictMode>
);
