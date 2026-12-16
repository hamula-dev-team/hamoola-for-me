import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { useShipperSession } from '../../../shared/session/shipperSession.ts';
import { ShipperShellLayout } from '../components/ShipperShellLayout.tsx';

export function DashboardPage() {
  const { t } = useTranslation('verification');
  const { user } = useShipperSession();

  const fullName =
    [user?.firstName, user?.secondName, user?.lastName]
      .filter(Boolean)
      .join(' ') || t('screens.DashboardScreen.defaultShipperName');

  const accountTypeLabel = user
    ? t(`screens.DashboardScreen.accountTypes.${user.accountType}`)
    : '';

  const verificationLabel = user
    ? t(
        `screens.DashboardScreen.verificationStatuses.${user.verificationStatus}`,
      )
    : '';

  const commercialStatusLabel =
    user?.company.status === 'NOT_SUBMITTED'
      ? t('screens.DashboardScreen.cards.notUpgradedYet')
      : t(`screens.ProfileDocumentsScreen.statuses.${user?.company.status}`);

  return (
    <ShipperShellLayout>
      <div className="space-y-6 text-start">
        <header className="space-y-1">
          <h1 className="text-[24px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            {t('screens.DashboardScreen.welcomeHeading', { name: fullName })}
          </h1>
          <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
            {t('screens.DashboardScreen.subtitle')}
          </p>
        </header>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {/* Account Type Card */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-[#293548] dark:bg-[#131C31]">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-bold text-[#64748B] dark:text-[#94A3B8]">
                {t('screens.DashboardScreen.accountTypeLabel')}
              </span>
              <AppIcon
                name="userCircle"
                size="md"
                className="text-[#0F4C81] dark:text-[#60A5FA]"
              />
            </div>
            <p className="mt-3 text-[20px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              {accountTypeLabel}
            </p>
            <Link
              to="/profile/documents"
              className="mt-4 inline-block text-[13px] font-bold text-[#0F4C81] hover:underline dark:text-[#60A5FA]"
            >
              {t('screens.DashboardScreen.cards.goToDocuments')}
            </Link>
          </div>

          {/* Identity Status Card */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-[#293548] dark:bg-[#131C31]">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-bold text-[#64748B] dark:text-[#94A3B8]">
                {t('screens.DashboardScreen.cards.identityStatusTitle')}
              </span>
              <AppIcon
                name={
                  user?.verificationStatus === 'VERIFIED'
                    ? 'shieldCheck'
                    : 'shieldAlert'
                }
                size="md"
                className={
                  user?.verificationStatus === 'VERIFIED'
                    ? 'text-[#15803D] dark:text-[#4ADE80]'
                    : 'text-[#F59E0B] dark:text-[#FBBF24]'
                }
              />
            </div>
            <p className="mt-3 text-[20px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              {verificationLabel}
            </p>
            <Link
              to={
                user?.verificationStatus === 'UNVERIFIED' ||
                user?.verificationStatus === 'REJECTED'
                  ? '/verify-identity'
                  : '/profile/documents'
              }
              className="mt-4 inline-block text-[13px] font-bold text-[#0F4C81] hover:underline dark:text-[#60A5FA]"
            >
              {user?.verificationStatus === 'UNVERIFIED' ||
              user?.verificationStatus === 'REJECTED'
                ? t('screens.DashboardScreen.cards.goToVerify')
                : t('screens.DashboardScreen.cards.goToDocuments')}
            </Link>
          </div>

          {/* Commercial Shipper Upgrade Card */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-[#293548] dark:bg-[#131C31]">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-bold text-[#64748B] dark:text-[#94A3B8]">
                {t('screens.DashboardScreen.cards.commercialStatusTitle')}
              </span>
              <AppIcon
                name="building"
                size="md"
                className="text-[#0F4C81] dark:text-[#60A5FA]"
              />
            </div>
            <p className="mt-3 text-[15px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              {commercialStatusLabel}
            </p>
            {user?.verificationStatus === 'VERIFIED' &&
              user?.company.status !== 'APPROVED' && (
                <Link
                  to="/upgrade-business"
                  className="mt-4 inline-block text-[13px] font-bold text-[#0F4C81] hover:underline dark:text-[#60A5FA]"
                >
                  {t('screens.DashboardScreen.cards.goToUpgrade')}
                </Link>
              )}
          </div>
        </div>

        {/* Active Shipments Overview */}
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs dark:border-[#293548] dark:bg-[#131C31]">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <AppIcon
                name="packageBox"
                size="md"
                className="text-[#0F4C81] dark:text-[#60A5FA]"
              />
              <h2 className="text-[17px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {t('screens.DashboardScreen.cards.activeShipmentsTitle')}
              </h2>
            </div>
          </div>
          <p className="mt-3 text-[14px] text-[#64748B] dark:text-[#94A3B8]">
            {t('screens.DashboardScreen.cards.activeShipmentsEmpty')}
          </p>
        </section>
      </div>
    </ShipperShellLayout>
  );
}
