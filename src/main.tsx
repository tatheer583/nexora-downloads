import React from 'react';
import { createRoot } from 'react-dom/client';
const Page = location.search === '?mobile' ? React.lazy(()=>import('./Mobile')) : React.lazy(()=>import('./App').then(m=>({default:m.App})));
import './index.css';

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <React.StrictMode>
      <React.Suspense fallback={<p>Loading…</p>}><Page /></React.Suspense>
    </React.StrictMode>,
  );
}
