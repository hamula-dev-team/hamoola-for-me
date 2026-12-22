import { useTranslation } from 'react-i18next';
import { AppIcon } from '../components/icons/AppIcon.tsx';
import type { AppIconName } from '../components/icons/iconNames.ts';
import { ShipperShell } from '../components/layout/ShipperShell.tsx';
import { EmptyState } from '../components/ui/EmptyState.tsx';
import { useNavigate } from 'react-router-dom';

export interface PlannedFeaturePageProps {
  titleKey: string;
  icon: AppIconName;
}

export function PlannedFeaturePage({ titleKey, icon }: PlannedFeaturePageProps) {
  const { t } = useTranslation('common');
  const navigate = useNavigate();

  return (
    <ShipperShell breadcrumb={[t(titleKey)]}>
      <EmptyState
        icon={icon}
        title={t('shell.plannedTitle')}
        description={t('shell.plannedDescription')}
        actionLabel={t('shell.backToDrafts')}
        onAction={() => navigate('/loads/drafts')}
      />
      <div className="sr-only">
        <AppIcon name={icon} size="xs" />
      </div>
    </ShipperShell>
  );
}
