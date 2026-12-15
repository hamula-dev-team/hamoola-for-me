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
      return 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]';
    case 'UNDER_REVIEW':
      return 'bg-[#EFF6FF] text-[#0F4C81] border-[#BFDBFE]';
    case 'EXPIRED':
      return 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]';
    case 'REJECTED':
      return 'bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]';
    default:
      return 'bg-slate-100 text-[#475569] border-[#E2E8F0]';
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
          <h1 className="text-[24px] font-bold text-[#0F172A]">
            {t('screens.ProfileDocumentsScreen.title')}
          </h1>
          <p className="text-[14px] text-[#64748B]">
            {t('screens.ProfileDocumentsScreen.subtitle')}
          </p>
        </header>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Card 1: National Identity */}
          <section className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-[17px] font-bold text-[#0F172A]">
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
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                  <dt className="font-semibold text-[#64748B]">
                    {t(
                      'screens.ProfileDocumentsScreen.identityCard.fullNameLabel',
                    )}
                  </dt>
                  <dd className="font-bold text-[#0F172A]">
                    {fullName || '—'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                  <dt className="font-semibold text-[#64748B]">
                    {t(
                      'screens.ProfileDocumentsScreen.identityCard.idNumberLabel',
                    )}
                  </dt>
                  <dd className="font-bold text-[#0F172A] tabular-nums">
                    {identity.idNumber || '—'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                  <dt className="font-semibold text-[#64748B]">
                    {t(
                      'screens.ProfileDocumentsScreen.identityCard.expiryLabel',
                    )}
                  </dt>
                  <dd className="font-bold text-[#0F172A] tabular-nums">
                    {identity.idExpiryDate || '—'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="font-semibold text-[#64748B]">
                    {t('screens.ProfileDocumentsScreen.identityCard.stateLabel')}
                  </dt>
                  <dd className="font-bold text-[#0F172A]">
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
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 text-[13px] font-bold text-[#0F4C81] transition-colors hover:bg-[#EFF6FF]"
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
          <section className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-[17px] font-bold text-[#0F172A]">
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
                <p className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-[13px] leading-relaxed text-[#475569]">
                  {t('screens.ProfileDocumentsScreen.companyCard.emptyNote')}
                </p>
              ) : (
                <dl className="space-y-2.5 text-[13px]">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                    <dt className="font-semibold text-[#64748B]">
                      {t(
                        'screens.ProfileDocumentsScreen.companyCard.enterpriseNameLabel',
                      )}
                    </dt>
                    <dd className="font-bold text-[#0F172A]">
                      {company.enterpriseName || '—'}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                    <dt className="font-semibold text-[#64748B]">
                      {t(
                        'screens.ProfileDocumentsScreen.companyCard.crNumberLabel',
                      )}
                    </dt>
                    <dd className="font-bold text-[#0F172A] tabular-nums">
                      {company.commercialRegistrationNumber || '—'}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                    <dt className="font-semibold text-[#64748B]">
                      {t(
                        'screens.ProfileDocumentsScreen.companyCard.crExpiryLabel',
                      )}
                    </dt>
                    <dd className="font-bold text-[#0F172A] tabular-nums">
                      {company.crExpiryDate || '—'}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="font-semibold text-[#64748B]">
                      {t(
                        'screens.ProfileDocumentsScreen.companyCard.attachmentsLabel',
                      )}
                    </dt>
                    <dd className="font-bold text-[#0F172A] tabular-nums">
                      {company.documents[0]?.fileName ?? '—'}
                    </dd>
                  </div>
                </dl>
              )}

              <p className="text-[12px] text-[#64748B]">
                {t(
                  'screens.ProfileDocumentsScreen.companyCard.independentNote',
                )}
              </p>
            </div>

            <div className="mt-5 pt-2">
              <Link
                to="/upgrade-business"
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 text-[13px] font-bold text-[#0F4C81] transition-colors hover:bg-[#EFF6FF]"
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
