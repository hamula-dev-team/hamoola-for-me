import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../components/icons/AppIcon.tsx';
import { useToast } from '../toast/toastContext.ts';
import {
  getConnectivityOnline,
  subscribeConnectivity,
} from './connectivityState.ts';

/**
 * Floating non-layout-shifting connectivity banner that surfaces offline state
 * without disturbing open forms or blocking navigation exits.
 */
export function ConnectivityBanner() {
  const { t, i18n } = useTranslation('common');
  const { showToast } = useToast();
  const [isOnline, setIsOnline] = useState<boolean>(() => getConnectivityOnline());
  const prevOnlineRef = useRef<boolean>(isOnline);

  useEffect(() => {
    return subscribeConnectivity((nextOnline) => {
      setIsOnline(nextOnline);
      if (prevOnlineRef.current !== nextOnline) {
        prevOnlineRef.current = nextOnline;
        showToast(
          t(nextOnline ? 'connectivity.restoredToast' : 'connectivity.offlineToast'),
          nextOnline ? 'success' : 'warning',
        );
      }
    });
  }, [showToast, t]);

  if (isOnline) {
    return null;
  }

  const isAr = !i18n.language.toLowerCase().startsWith('en');

  return (
    <div
      role="status"
      aria-live="polite"
      dir={isAr ? 'rtl' : 'ltr'}
      className="pointer-events-none fixed inset-x-0 top-3 z-[85] flex justify-center px-4"
    >
      <div className="pointer-events-auto flex items-center gap-2.5 rounded-[12px] border border-[#FDE68A] bg-[#FFFBEB] px-4 py-2 text-[12.5px] font-bold text-[#92400E] shadow-md dark:border-[#F59E0B]/40 dark:bg-[#1E293B] dark:text-[#FCD34D]">
        <AppIcon name="shieldWarning" size="sm" className="shrink-0 text-[#D97706] dark:text-[#FBBF24]" />
        <span>{t('connectivity.offlineBanner')}</span>
      </div>
    </div>
  );
}
