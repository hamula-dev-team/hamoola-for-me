import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import type { AppIconName } from '../components/icons/iconNames.ts';
import { PartnerShell } from '../components/layout/PartnerShell.tsx';
import { EmptyState } from '../components/ui/EmptyState.tsx';

export interface PlannedFeaturePageProps {
  titleKey: string;
  icon: AppIconName;
}

export function PlannedFeaturePage({ titleKey, icon }: PlannedFeaturePageProps) {
  const { t } = useTranslation('common');
  const navigate = useNavigate();

  return (
    <PartnerShell breadcrumb={[t(titleKey)]}>
      <EmptyState
        icon={icon}
        title={t('shell.plannedTitle')}
        description={t('shell.plannedDescription')}
        actionLabel={t('shell.backToMarketplace')}
        onAction={() => navigate('/marketplace/loads')}
      />
    </PartnerShell>
  );
}
