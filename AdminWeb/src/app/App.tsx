import { AdminStoreProvider } from '../shared/admin/AdminStoreContext.tsx';
import { AppRouter } from './router.tsx';

export function App() {
  return (
    <AdminStoreProvider>
      <AppRouter />
    </AdminStoreProvider>
  );
}
