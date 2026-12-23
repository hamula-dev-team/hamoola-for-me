import { useTranslation } from 'react-i18next';
import { AppIcon } from '../components/icons/AppIcon.tsx';
import { useConnectivityOffline } from './connectivityState.ts';

export function ConnectivityBanner() {
  const { t } = useTranslation('common');
  const offline = useConnectivityOffline();

  if (!offline) return null;

  return (
    <div
      role="status"
      className="flex items-center justify-center gap-2 border-b border-amber-300 bg-amber-50 px-4 py-2 text-[12px] font-bold text-amber-900 dark:border-amber-800 dark:bg-amber-950/90 dark:text-amber-100"
    >
      <AppIcon name="wifi-off" size="sm" />
      <span>{t('session.offlineBanner')}</span>
    </div>
  );
}
