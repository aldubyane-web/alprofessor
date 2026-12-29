import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', async () => {
    try {
      const check = await fetch('/sw.js', { cache: 'no-store', redirect: 'manual' });
      const contentType = check.headers.get('content-type') || '';
      if (
        check.type === 'opaqueredirect' ||
        check.redirected ||
        !check.ok ||
        !contentType.includes('javascript')
      ) {
        return;
      }
      await navigator.serviceWorker.register('/sw.js');
    } catch (err: any) {
      if (err?.name === 'SecurityError') return;
      console.warn('Service worker registration skipped:', err);
    }
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

registerServiceWorker();
