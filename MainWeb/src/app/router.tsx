import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MainLandingPage } from '../features/landing/index.ts';

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<MainLandingPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
