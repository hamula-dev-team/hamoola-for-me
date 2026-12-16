import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { useShipperSession } from '../../../shared/session/shipperSession.ts';
import { ShipperShellLayout } from '../components/ShipperShellLayout.tsx';

export function ShipmentsPage() {
  const { t } = useTranslation('verification');
  const { user } = useShipperSession();

  const isVerified = user?.verificationStatus === 'VERIFIED';

  return (
    <ShipperShellLayout>
      <div className="space-y-6 text-start">
        <header className="space-y-1">
          <h1 className="text-[24px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            {t('screens.ShipmentsScreen.title')}
          </h1>
          <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
            {t('screens.ShipmentsScreen.subtitle')}
          </p>
        </header>

        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center shadow-xs dark:border-[#293548] dark:bg-[#131C31]">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EFF6FF] text-[#0F4C81] dark:bg-[#172554] dark:text-[#60A5FA]">
            <AppIcon
              name={isVerified ? 'packageBox' : 'shieldAlert'}
              size="lg"
            />
          </div>

          <h2 className="mt-4 text-[18px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            {t(
              isVerified
                ? 'screens.ShipmentsScreen.readyTitle'
                : 'screens.ShipmentsScreen.lockedTitle',
            )}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-[14px] text-[#64748B] dark:text-[#94A3B8]">
            {t(
              isVerified
                ? 'screens.ShipmentsScreen.readySubtitle'
                : 'screens.ShipmentsScreen.lockedSubtitle',
            )}
          </p>

          <div className="mt-6">
            {isVerified ? (
              <button
                type="button"
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#0F4C81] px-5 py-2.5 text-[14px] font-bold text-white shadow-xs hover:bg-[#0B3B64] dark:bg-[#1D4ED8] dark:hover:bg-[#2563EB]"
              >
                <AppIcon name="plusCircle" size="sm" />
                <span>{t('screens.ShipmentsScreen.createOrderButton')}</span>
              </button>
            ) : (
              <Link
                to="/verify-identity"
                className="inline-flex items-center gap-2 rounded-xl bg-[#0F4C81] px-5 py-2.5 text-[14px] font-bold text-white shadow-xs hover:bg-[#0B3B64] dark:bg-[#1D4ED8] dark:hover:bg-[#2563EB]"
              >
                <AppIcon name="shieldCheck" size="sm" />
                <span>{t('screens.ShipmentsScreen.verifyNowButton')}</span>
              </Link>
            )}
          </div>
        </section>
      </div>
    </ShipperShellLayout>
  );
}
