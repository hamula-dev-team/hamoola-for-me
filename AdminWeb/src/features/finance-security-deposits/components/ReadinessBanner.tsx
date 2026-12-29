import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import type {
  SecurityDepositReadinessStatusDto,
  SecurityDepositRoleCode,
} from '../types/securityDeposit.types.ts';

export interface ReadinessBannerProps {
  readiness: SecurityDepositReadinessStatusDto | null;
  loading?: boolean;
  isSuperAdmin: boolean;
  onConfigureRole: (role: SecurityDepositRoleCode, currency: string) => void;
  onGoToPolicies: () => void;
}

/** Displays policy readiness across all 4 actor roles per currency, keeping ready states visually calm. */
export function ReadinessBanner({
  readiness,
  loading = false,
  isSuperAdmin,
  onConfigureRole,
  onGoToPolicies,
}: ReadinessBannerProps) {
  const { t } = useTranslation(['securityDeposits']);

  if (loading && !readiness) {
    return (
      <div
        aria-hidden="true"
        className="hamoola-shimmer h-14 w-full rounded-[16px] border border-line-card"
      />
    );
  }

  if (!readiness) return null;

  if (readiness.isReady) {
    return (
      <section
        aria-label={t('securityDeposits:readiness.readyTitle', {
          currency: readiness.currencyCode,
        })}
        className="admin-surface-card card-stripe-success flex flex-wrap items-center justify-between gap-3 px-4 py-3"
      >
        <div className="flex items-center gap-3">
          <span className="icon-chip icon-chip--sm icon-chip--success">
            <AppIcon name="shieldCheck" size="xs" />
          </span>
          <p className="text-[13px] font-semibold text-ink">
            {t('securityDeposits:readiness.readyTitle', {
              currency: readiness.currencyCode,
            })}
          </p>
        </div>
        <StatusBadge
          label={t('securityDeposits:readiness.statusReady')}
          tone="success"
        />
      </section>
    );
  }

  const missingCount = readiness.roles.filter(
    (r) => !r.hasActivePolicy || !r.isSupportedInR1,
  ).length;

  return (
    <section
      role="status"
      aria-live="polite"
      className="admin-surface-card card-stripe-gold space-y-3 p-4"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="icon-chip icon-chip--gold">
            <AppIcon name="shieldWarning" size="sm" />
          </span>
          <div>
            <h2 className="text-[14px] font-bold text-ink">
              {t('securityDeposits:readiness.notReadyTitle', {
                currency: readiness.currencyCode,
                count: missingCount,
              })}
            </h2>
            <p className="mt-0.5 text-[12.5px] text-ink-secondary">
              {t('securityDeposits:readiness.notReadyDesc')}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onGoToPolicies}
          className="btn-gold-soft h-9 min-h-0 shrink-0 px-3.5 text-[12.5px]"
        >
          <AppIcon name="settings" size="xs" />
          <span>{t('securityDeposits:readiness.managePolicies')}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {readiness.roles.map((item) => {
          const isMissing = !item.hasActivePolicy;
          const isUnsupported = item.hasActivePolicy && !item.isSupportedInR1;
          const ok = item.hasActivePolicy && item.isSupportedInR1;

          return (
            <div
              key={item.actorRoleCode}
              className={`flex items-center justify-between gap-2 rounded-[12px] border px-3 py-2.5 ${
                ok
                  ? 'border-success-border bg-success-soft'
                  : isUnsupported
                    ? 'border-danger-border bg-danger-subtle'
                    : 'border-gold-border bg-gold-soft'
              }`}
            >
              <div className="min-w-0">
                <p className="truncate text-[12.5px] font-bold text-ink">
                  {t(`securityDeposits:roles.${item.actorRoleCode}`)}
                </p>
                <p
                  className={`mt-0.5 truncate text-[11.5px] font-semibold ${
                    ok
                      ? 'text-success-strong'
                      : isUnsupported
                        ? 'text-danger-strong'
                        : 'text-gold-strong'
                  }`}
                >
                  {ok && item.enforcementMode
                    ? t(`securityDeposits:modes.${item.enforcementMode}`)
                    : isUnsupported
                      ? t('securityDeposits:readiness.statusUnsupported')
                      : t('securityDeposits:readiness.statusMissing')}
                </p>
              </div>

              {isMissing || isUnsupported ? (
                isSuperAdmin ? (
                  <button
                    type="button"
                    onClick={() =>
                      onConfigureRole(item.actorRoleCode, readiness.currencyCode)
                    }
                    className="btn-secondary h-8 min-h-0 shrink-0 rounded-[8px] px-2.5 text-[11.5px]"
                  >
                    {t('securityDeposits:readiness.configureBtn')}
                  </button>
                ) : (
                  <span className="icon-chip icon-chip--sm icon-chip--gold">
                    <AppIcon name="clock" size="xs" />
                  </span>
                )
              ) : (
                <span className="icon-chip icon-chip--sm icon-chip--success">
                  <AppIcon name="check" size="xs" />
                </span>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
