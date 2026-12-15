import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import {
  type DocumentLifecycleStatus,
  useShipperSession,
} from '../../../shared/session/shipperSession.ts';
import { ShipperShellLayout } from '../components/ShipperShellLayout.tsx';

function statusBadgeStyle(status: DocumentLifecycleStatus): string {
  switch (status) {
    case 'APPROVED':
      return 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0] dark:bg-[#14532D]/40 dark:text-[#86EFAC] dark:border-[#22C55E]/35';
    case 'UNDER_REVIEW':
      return 'bg-[#EFF6FF] text-[#0F4C81] border-[#BFDBFE] dark:bg-[#172554]/50 dark:text-[#93C5FD] dark:border-[#1E40AF]';
    case 'EXPIRED':
      return 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A] dark:bg-[#2B200B] dark:text-[#FCD34D] dark:border-[#F59E0B]/35';
    case 'REJECTED':
      return 'bg-[#FEF2F2] text-[#DC2626] border-[#FECACA] dark:bg-[#7F1D1D]/30 dark:text-[#FCA5A5] dark:border-[#EF4444]/35';
    default:
      return 'bg-slate-100 text-[#475569] border-[#E2E8F0] dark:bg-[#1E293B] dark:text-[#CBD5E1] dark:border-[#334155]';
  }
}

export function ProfileDocumentsPage() {
  const { t } = useTranslation('verification');
  const { user } = useShipperSession();

  if (!user) return null;

  const { identity, company } = user;
  const fullName = [
    identity.firstName || user.firstName,
    identity.secondName || user.secondName,
    identity.thirdName || user.thirdName,
    identity.lastName || user.lastName,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <ShipperShellLayout>
      <div className="space-y-6 text-start">
        <header className="space-y-1">
          <h1 className="text-[24px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            {t('screens.ProfileDocumentsScreen.title')}
          </h1>
          <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
            {t('screens.ProfileDocumentsScreen.subtitle')}
          </p>
        </header>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Card 1: National Identity */}
          <section className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-[#293548] dark:bg-[#131C31]">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-[17px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  {t('screens.ProfileDocumentsScreen.identityCard.title')}
                </h2>
                <span
                  className={[
                    'rounded-full border px-3 py-1 text-[12px] font-bold',
                    statusBadgeStyle(identity.status),
                  ].join(' ')}
                >
                  {t(
                    `screens.ProfileDocumentsScreen.statuses.${identity.status}`,
                  )}
                </span>
              </div>

              <dl className="space-y-2.5 text-[13px]">
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2 dark:border-[#293548]">
                  <dt className="font-semibold text-[#64748B] dark:text-[#94A3B8]">
                    {t(
                      'screens.ProfileDocumentsScreen.identityCard.fullNameLabel',
                    )}
                  </dt>
                  <dd className="font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    {fullName || '—'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2 dark:border-[#293548]">
                  <dt className="font-semibold text-[#64748B] dark:text-[#94A3B8]">
                    {t(
                      'screens.ProfileDocumentsScreen.identityCard.idNumberLabel',
                    )}
                  </dt>
                  <dd className="font-bold text-[#0F172A] tabular-nums dark:text-[#F1F5F9]">
                    {identity.idNumber || '—'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2 dark:border-[#293548]">
                  <dt className="font-semibold text-[#64748B] dark:text-[#94A3B8]">
                    {t(
                      'screens.ProfileDocumentsScreen.identityCard.expiryLabel',
                    )}
                  </dt>
                  <dd className="font-bold text-[#0F172A] tabular-nums dark:text-[#F1F5F9]">
                    {identity.idExpiryDate || '—'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="font-semibold text-[#64748B] dark:text-[#94A3B8]">
                    {t('screens.ProfileDocumentsScreen.identityCard.stateLabel')}
                  </dt>
                  <dd className="font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    {identity.status === 'APPROVED'
                      ? t(
                          'screens.ProfileDocumentsScreen.identityCard.validStateText',
                        )
                      : t(
                          `screens.ProfileDocumentsScreen.statuses.${identity.status}`,
                        )}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="mt-5 pt-2">
              <Link
                to="/verify-identity"
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 text-[13px] font-bold text-[#0F4C81] transition-colors hover:bg-[#EFF6FF] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#60A5FA] dark:hover:bg-[#293548]"
              >
                <AppIcon name="pencil" size="xs" />
                <span>
                  {identity.status === 'NOT_SUBMITTED'
                    ? t(
                        'screens.ProfileDocumentsScreen.identityCard.startVerifyButton',
                      )
                    : t(
                        'screens.ProfileDocumentsScreen.identityCard.updateButton',
                      )}
                </span>
              </Link>
            </div>
          </section>

          {/* Card 2: Establishment & Commercial Register */}
          <section className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-[#293548] dark:bg-[#131C31]">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-[17px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  {t('screens.ProfileDocumentsScreen.companyCard.title')}
                </h2>
                <span
                  className={[
                    'rounded-full border px-3 py-1 text-[12px] font-bold',
                    statusBadgeStyle(company.status),
                  ].join(' ')}
                >
                  {t(
                    `screens.ProfileDocumentsScreen.statuses.${company.status}`,
                  )}
                </span>
              </div>

              {company.status === 'NOT_SUBMITTED' ? (
                <p className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-[13px] leading-relaxed text-[#475569] dark:border-[#293548] dark:bg-[#1E293B] dark:text-[#CBD5E1]">
                  {t('screens.ProfileDocumentsScreen.companyCard.emptyNote')}
                </p>
              ) : (
                <dl className="space-y-2.5 text-[13px]">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2 dark:border-[#293548]">
                    <dt className="font-semibold text-[#64748B] dark:text-[#94A3B8]">
                      {t(
                        'screens.ProfileDocumentsScreen.companyCard.enterpriseNameLabel',
                      )}
                    </dt>
                    <dd className="font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                      {company.enterpriseName || '—'}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2 dark:border-[#293548]">
                    <dt className="font-semibold text-[#64748B] dark:text-[#94A3B8]">
                      {t(
                        'screens.ProfileDocumentsScreen.companyCard.crNumberLabel',
                      )}
                    </dt>
                    <dd className="font-bold text-[#0F172A] tabular-nums dark:text-[#F1F5F9]">
                      {company.commercialRegistrationNumber || '—'}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2 dark:border-[#293548]">
                    <dt className="font-semibold text-[#64748B] dark:text-[#94A3B8]">
                      {t(
                        'screens.ProfileDocumentsScreen.companyCard.crExpiryLabel',
                      )}
                    </dt>
                    <dd className="font-bold text-[#0F172A] tabular-nums dark:text-[#F1F5F9]">
                      {company.crExpiryDate || '—'}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="font-semibold text-[#64748B] dark:text-[#94A3B8]">
                      {t(
                        'screens.ProfileDocumentsScreen.companyCard.attachmentsLabel',
                      )}
                    </dt>
                    <dd className="font-bold text-[#0F172A] tabular-nums dark:text-[#F1F5F9]">
                      {company.documents[0]?.fileName ?? '—'}
                    </dd>
                  </div>
                </dl>
              )}

              <p className="text-[12px] text-[#64748B] dark:text-[#94A3B8]">
                {t(
                  'screens.ProfileDocumentsScreen.companyCard.independentNote',
                )}
              </p>
            </div>

            <div className="mt-5 pt-2">
              <Link
                to="/upgrade-business"
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 text-[13px] font-bold text-[#0F4C81] transition-colors hover:bg-[#EFF6FF] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#60A5FA] dark:hover:bg-[#293548]"
              >
                <AppIcon name="building" size="xs" />
                <span>
                  {company.status === 'NOT_SUBMITTED'
                    ? t(
                        'screens.ProfileDocumentsScreen.companyCard.upgradeButton',
                      )
                    : t(
                        'screens.ProfileDocumentsScreen.companyCard.updateButton',
                      )}
                </span>
              </Link>
            </div>
          </section>
        </div>
      </div>
    </ShipperShellLayout>
  );
}
