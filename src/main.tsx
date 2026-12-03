import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { registerServiceWorker } from './pwa';

const root = createRoot(document.getElementById('root')!);

function render(updateReady = false) {
  root.render(
    <StrictMode>
      <App updateReady={updateReady} />
    </StrictMode>,
  );
}

render();

// Đăng ký service worker: cài được ra màn hình chính + mở được khi mất mạng.
// Có bản mới thì vẽ lại app để hiện thanh "Tải lại".
registerServiceWorker(() => render(true));
