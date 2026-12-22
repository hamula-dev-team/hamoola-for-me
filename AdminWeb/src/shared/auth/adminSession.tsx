import { type ReactNode, useMemo, useState } from 'react';
import {
  type AdminPortalRole,
  AdminSessionContext,
} from './adminSessionContext.ts';

const STORAGE_KEY = 'hamoola.adminweb.activeRole';

function readInitialRole(): AdminPortalRole {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (
      saved === 'SuperAdmin' ||
      saved === 'Admin' ||
      saved === 'FinanceAdmin'
    ) {
      return saved;
    }
  } catch {
    // Ignore storage unavailability in restricted contexts.
  }
  return 'Admin';
}

export function AdminSessionProvider({ children }: { children: ReactNode }) {
  const [role, setRoleState] = useState<AdminPortalRole>(readInitialRole);

  const setRole = (nextRole: AdminPortalRole) => {
    setRoleState(nextRole);
    try {
      window.localStorage.setItem(STORAGE_KEY, nextRole);
    } catch {
      // Ignore storage unavailability.
    }
  };

  const value = useMemo(() => ({ role, setRole }), [role]);

  return (
    <AdminSessionContext.Provider value={value}>
      {children}
    </AdminSessionContext.Provider>
  );
}
