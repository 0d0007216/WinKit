import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { ToastProvider } from './components/ui/Toast';
import { isTauriRuntime } from './lib/winkitApi';
import './styles/index.css';

// Keep the root transparent inside Tauri so the Mica material shows through.
document.documentElement.classList.toggle('is-tauri', isTauriRuntime());

const container = document.getElementById('root');
if (!container) {
  throw new Error('WinKit: #root container was not found in index.html');
}

createRoot(container).render(
  <StrictMode>
    <ToastProvider>
      <App />
    </ToastProvider>
  </StrictMode>,
);
