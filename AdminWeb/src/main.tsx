import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'flag-icons/css/flag-icons.min.css';
import 'maplibre-gl/dist/maplibre-gl.css';
import { App } from './app/App.tsx';
import './index.css';
import './shared/theme/useTheme.ts';
import './shared/i18n/index.ts';
import { applyGlobalTableDensity, readStoredTableDensity } from './shared/hooks/useTablePreferences.ts';

applyGlobalTableDensity(readStoredTableDensity());

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
