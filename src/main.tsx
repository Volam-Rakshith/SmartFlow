import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { BRAND } from './config/branding';
import { cleanReloadParam, installPreloadErrorHandler } from './lib/chunkReload';

document.title = BRAND.name;
cleanReloadParam();
installPreloadErrorHandler();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
