import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { AppErrorBoundary } from './components/AppErrorBoundary.tsx';
import {
  disableBrowserScrollRestoration,
  forceScrollToTop,
} from './utils/scrollToTop';
import './index.css';

disableBrowserScrollRestoration();
forceScrollToTop();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </StrictMode>
);
