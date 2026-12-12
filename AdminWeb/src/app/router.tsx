import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AdminLoginPage } from '../features/auth/index.ts';
import { VerificationQueuePage } from '../features/verification-queue/index.ts';

/** Root router defaulting to /login for unauthenticated AdminWeb entry. */
export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<AdminLoginPage />} />
        <Route
          path="/verification-queue"
          element={<VerificationQueuePage />}
        />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
