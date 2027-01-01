import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import {
  fetchMyPartnerVerificationApi,
  type MyPartnerVerificationDto,
} from '../../../shared/api/verificationApi.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { SupportSection } from '../../../shared/components/SupportSection.tsx';
import { usePartnerSession } from '../../../shared/session/partnerSession.ts';
import { getActivePartnerToken } from '../../../shared/session/sessionManager.ts';
import { useToast } from '../../../shared/toast/toastContext.ts';
import { PartnerShellLayout } from '../components/PartnerShellLayout.tsx';

export function PartnerProfilePage() {
  const { t, i18n } = useTranslation(['portal', 'common']);
  const { user } = usePartnerSession();
  const { showToast } = useToast();

  const [verification, setVerification] =
    useState<MyPartnerVerificationDto | null>(null);
  const [copiedPhone, setCopiedPhone] = useState(false);

  useEffect(() => {
    const token = getActivePartnerToken();
    if (!token) return;
    let active = true;
    void fetchMyPartnerVerificationApi(token, i18n.language).then((res) => {
      if (active && res.ok && res.data) {
        setVerification(res.data);
      }
    });
    return () => {
      active = false;
    };
  }, [i18n.language]);

  const fullName =
    user?.fullName?.trim() ||
    [user?.firstName, user?.secondName, user?.thirdName, user?.lastName]
      .filter(Boolean)
      .join(' ') ||
    '—';
  const phoneDisplay = user
    ? `${user.countryCode ?? ''} ${user.phoneNumber ?? ''}`.trim()
    : '—';

  const handleCopyPhone = async () => {
    if (!phoneDisplay || phoneDisplay === '—') return;
    try {
      await navigator.clipboard.writeText(phoneDisplay);
      setCopiedPhone(true);
      showToast(t('common:actions.copied'), 'success');
      window.setTimeout(() => setCopiedPhone(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const verificationBadge = (() => {
    const expiry = verification?.expiryStatus;
    if (verification?.status === 'REJECTED' || user?.verificationStatus === 'REJECTED') {
      return {
        label: t('portal:screens.VerifyPartnerScreen.badges.rejected'),
        cls: 'border-danger-border bg-danger-soft text-danger-strong',
        needsUpdate: true,
      };
    }
    if (expiry === 'EXPIRED') {
      return {
        label: t('portal:screens.VerifyPartnerScreen.badges.expired'),
        cls: 'border-danger-border bg-danger-soft text-danger-strong',
        needsUpdate: true,
      };
    }
    if (expiry === 'EXPIRING_SOON') {
      return {
        label: t('portal:screens.VerifyPartnerScreen.badges.expiringSoon'),
        cls: 'border-warning-border bg-warning-soft text-warning-strong',
        needsUpdate: true,
      };
    }
    if (verification?.isAlreadyVerified || user?.verificationStatus === 'VERIFIED') {
      return {
        label: t('portal:screens.VerifyPartnerScreen.badges.approved'),
        cls: 'border-success-border bg-success-soft text-success-strong',
        needsUpdate: false,
      };
    }
    if (verification?.isLockedForReview || user?.verificationStatus === 'UNDER_REVIEW') {
      return {
        label: t('portal:screens.VerifyPartnerScreen.badges.underReview'),
        cls: 'border-info-border bg-info-soft text-info-strong',
        needsUpdate: false,
      };
    }
    return {
      label: t('portal:screens.VerifyPartnerScreen.badges.notSubmitted'),
      cls: 'border-line-subtle bg-surface-muted text-ink-secondary',
      needsUpdate: true,
    };
  })();

  const company = verification?.companyDraft;

  return (
    <PartnerShellLayout>
      <div className="space-y-6">
        <header>
          <h1 className="text-[22px] font-extrabold text-ink">
            {t('portal:screens.ProfileScreen.title')}
          </h1>
          <p className="mt-1 text-[13.5px] text-ink-muted">
            {t('portal:screens.ProfileScreen.subtitle')}
          </p>
        </header>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Identity & Account Card */}
          <section className="rounded-2xl border border-line-subtle bg-surface p-6 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[16px] font-extrabold text-ink">
                {t('portal:screens.ProfileScreen.identityCardTitle')}
              </h2>
              <span
                className={`rounded-full border px-3 py-0.5 text-[11px] font-bold ${verificationBadge.cls}`}
              >
                {verificationBadge.label}
              </span>
            </div>

            <dl className="mt-4 space-y-3 text-[13px]">
              <div className="flex items-center justify-between gap-4 border-b border-line-subtle pb-2.5">
                <dt className="text-ink-muted">
                  {t('portal:screens.ProfileScreen.fullNameLabel')}
                </dt>
                <dd className="font-bold text-ink">{fullName}</dd>
              </div>
              <div className="flex items-center justify-between gap-4 border-b border-line-subtle pb-2.5">
                <dt className="text-ink-muted">
                  {t('portal:screens.ProfileScreen.customerCodeLabel')}
                </dt>
                <dd dir="ltr" className="font-bold tabular-nums text-ink">
                  {user?.customerCode || '—'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 border-b border-line-subtle pb-2.5">
                <dt className="text-ink-muted">
                  {t('portal:screens.ProfileScreen.phoneLabel')}
                </dt>
                <dd className="flex items-center gap-2">
                  <span dir="ltr" className="font-bold tabular-nums text-ink">
                    {phoneDisplay}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyPhone()}
                    aria-label={t('common:actions.copy')}
                    className="inline-flex h-7 items-center gap-1 rounded-lg border border-line-subtle bg-surface-subtle px-2 text-[11px] font-bold text-ink-secondary hover:bg-surface-hover hover:text-ink"
                  >
                    <AppIcon name={copiedPhone ? 'check' : 'copy'} size="xs" />
                    <span>
                      {copiedPhone
                        ? t('common:actions.copied')
                        : t('common:actions.copy')}
                    </span>
                  </button>
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-ink-muted">
                  {t('portal:screens.ProfileScreen.roleLabel')}
                </dt>
                <dd className="font-bold text-ink">
                  {t('portal:screens.ProfileScreen.roleValue')}
                </dd>
              </div>
            </dl>
          </section>

          {/* Company & Documents Card */}
          <section className="flex flex-col justify-between rounded-2xl border border-line-subtle bg-surface p-6 shadow-2xs">
            <div>
              <h2 className="text-[16px] font-extrabold text-ink">
                {t('portal:screens.ProfileScreen.companyCardTitle')}
              </h2>

              <dl className="mt-4 space-y-3 text-[13px]">
                <div className="flex items-center justify-between gap-4 border-b border-line-subtle pb-2.5">
                  <dt className="text-ink-muted">
                    {t('portal:screens.ProfileScreen.enterpriseNameLabel')}
                  </dt>
                  <dd className="font-bold text-ink">
                    {company?.enterpriseName || '—'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 border-b border-line-subtle pb-2.5">
                  <dt className="text-ink-muted">
                    {t('portal:screens.ProfileScreen.crNumberLabel')}
                  </dt>
                  <dd dir="ltr" className="font-bold tabular-nums text-ink">
                    {company?.commercialRegistrationNumber || '—'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 border-b border-line-subtle pb-2.5">
                  <dt className="text-ink-muted">
                    {t('portal:screens.ProfileScreen.crExpiryLabel')}
                  </dt>
                  <dd dir="ltr" className="font-bold tabular-nums text-ink">
                    {company?.crExpiryDate || '—'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 border-b border-line-subtle pb-2.5">
                  <dt className="text-ink-muted">
                    {t('portal:screens.ProfileScreen.transportLicenseLabel')}
                  </dt>
                  <dd dir="ltr" className="font-bold tabular-nums text-ink">
                    {company?.transportLicenseNumber || '—'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-ink-muted">
                    {t('portal:screens.ProfileScreen.transportLicenseExpiryLabel')}
                  </dt>
                  <dd dir="ltr" className="font-bold tabular-nums text-ink">
                    {company?.transportLicenseExpiryDate || '—'}
                  </dd>
                </div>
              </dl>
            </div>

            {verificationBadge.needsUpdate && (
              <div className="mt-5">
                <Link
                  to="/verify-partner"
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-5 text-[13px] font-bold text-on-accent hover:bg-primary-hover"
                >
                  <AppIcon name="edit" size="xs" />
                  <span>{t('portal:screens.VerifyPartnerScreen.updateDocumentBtn')}</span>
                </Link>
              </div>
            )}
          </section>
        </div>

        {/* Privacy & Security Quick Links */}
        <section className="rounded-2xl border border-line-subtle bg-surface p-6 shadow-2xs">
          <h2 className="text-[16px] font-extrabold text-ink">
            {t('portal:screens.ProfileScreen.securityActionsTitle')}
          </h2>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Link
              to="/account/security"
              className="flex items-center justify-between rounded-xl border border-line-subtle bg-surface-subtle p-4 text-[13.5px] font-bold text-ink hover:bg-surface-hover"
            >
              <span className="flex items-center gap-2.5">
                <AppIcon name="shield-check" size="sm" className="text-primary-text" />
                {t('portal:screens.ProfileScreen.manageDevicesLink')}
              </span>
              <AppIcon name="chevronRight" size="xs" flipInRtl className="text-ink-faint" />
            </Link>

            <Link
              to="/account/security?tab=password"
              className="flex items-center justify-between rounded-xl border border-line-subtle bg-surface-subtle p-4 text-[13.5px] font-bold text-ink hover:bg-surface-hover"
            >
              <span className="flex items-center gap-2.5">
                <AppIcon name="key-round" size="sm" className="text-primary-text" />
                {t('portal:screens.ProfileScreen.changePasswordLink')}
              </span>
              <AppIcon name="chevronRight" size="xs" flipInRtl className="text-ink-faint" />
            </Link>

            <Link
              to="/account/security?tab=deletion"
              className="flex items-center justify-between rounded-xl border border-danger-border bg-danger-subtle p-4 text-[13.5px] font-bold text-danger-strong hover:opacity-90"
            >
              <span className="flex items-center gap-2.5">
                <AppIcon name="alert-triangle" size="sm" />
                {t('portal:screens.ProfileScreen.deleteAccountLink')}
              </span>
              <AppIcon name="chevronRight" size="xs" flipInRtl />
            </Link>
          </div>
        </section>

        <SupportSection />
      </div>
    </PartnerShellLayout>
  );
}
