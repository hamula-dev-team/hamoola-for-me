import { createContext, useContext } from 'react';

export type AdminPortalRole = 'SuperAdmin' | 'Admin' | 'FinanceAdmin';

export interface AdminSessionContextValue {
  role: AdminPortalRole;
  setRole: (role: AdminPortalRole) => void;
}

export const AdminSessionContext =
  createContext<AdminSessionContextValue | null>(null);

export function useAdminSession(): AdminSessionContextValue {
  const ctx = useContext(AdminSessionContext);
  if (!ctx) {
    throw new Error('useAdminSession must be used inside AdminSessionProvider');
  }
  return ctx;
}
