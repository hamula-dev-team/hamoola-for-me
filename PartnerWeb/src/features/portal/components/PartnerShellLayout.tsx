import { type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import { PartnerShell } from '../../../shared/components/layout/PartnerShell.tsx';

export function PartnerShellLayout({ children }: { children: ReactNode }) {
  const { t } = useTranslation(['portal', 'common']);
  const location = useLocation();

  const breadcrumbLabel = location.pathname.startsWith('/account/security')
    ? t('common:nav.items.accountSecurity')
    : location.pathname.startsWith('/account/profile')
      ? t('common:nav.items.profile')
      : location.pathname.startsWith('/notifications')
        ? t('common:nav.items.notifications')
        : location.pathname.startsWith('/verify-partner')
          ? t('portal:screens.PartnerShell.navVerification')
          : t('common:nav.items.dashboard');

  return <PartnerShell breadcrumb={[breadcrumbLabel]}>{children}</PartnerShell>;
}
