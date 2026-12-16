import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import type { AdminPortalRole } from '../auth/adminSessionContext.ts';
import { AdminShell } from '../components/layout/AdminShell.tsx';
import { EmptyState } from '../components/ui/EmptyState.tsx';

export interface PlannedModulePageProps {
  titleKey: string;
  groupKey: string;
  allowedRoles: AdminPortalRole[];
}

/** Clean placeholder inside AdminShell for planned sequential screens. */
export function PlannedModulePage({
  titleKey,
  groupKey,
  allowedRoles,
}: PlannedModulePageProps) {
  const { t } = useTranslation('common');
  const navigate = useNavigate();
  const canOpenCargo = allowedRoles.includes('Admin') || allowedRoles.includes('SuperAdmin');

  return (
    <AdminShell
      breadcrumb={[t(groupKey), t(titleKey)]}
      allowedRoles={allowedRoles}
    >
      <div className="space-y-5">
        <header>
          <h1 className="text-[24px] font-bold text-ink">
            {t(titleKey)}
          </h1>
        </header>

        <EmptyState
          icon="layers"
          title={t('shell.plannedPageTitle')}
          description={t('shell.plannedPageDescription')}
          actionLabel={canOpenCargo ? t('shell.backToCatalogs') : undefined}
          onAction={
            canOpenCargo ? () => navigate('/catalogs/cargo-specs') : undefined
          }
        />
      </div>
    </AdminShell>
  );
}
